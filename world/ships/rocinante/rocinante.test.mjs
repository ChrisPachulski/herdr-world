// The Rocinante's own tests: its floor plan joins up, its controls are whole, its burn is the same
// every time, and its airlock doors close the hull again.
//
//   node --test world/ships/rocinante/rocinante.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The hull's lettering and the displays are drawn on a canvas; here one that draws nothing.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };

const here = path.dirname(fileURLToPath(import.meta.url));
const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { standAt, walkStep, within, doorwayOf } = await import('../../floorplan.js');
const { missedJoins } = await import('../testkit.mjs');
const { default: rocinante } = await import('../rocinante.js');
const { DECKS, ORDER, LAYOUT } = await import('./plan.js');
const { stage } = await import('./burn.js');

const plan = rocinante.interior.plan;
const controls = rocinante.interior.controls;

// The plan with every door open: its door strips walked like any floor.
const opened = { ...plan, areas: plan.areas.map((area) => ({ ...area, shapes: area.shapes.map(({ door, ...shape }) => shape) })) };

test("Rocinante's airlock joins the doorway, the chamber and the locker room, and every deck's spawn joins its ladder and lift", () => {
  const { ladder: L, lift: F } = LAYOUT;
  const joins = [
    ['outer doorway to the chamber', opened, 0, [-4.05, 0], [-3.4, 0]],
    ['chamber through the inner doors to the lockers', opened, 0, [-2.7, 0], [-1.6, 0]],
  ];
  for (const area of plan.areas) {
    const [x, y, z] = area.spawn.at;
    joins.push([`${area.id} to its ladder`, plan, y, [x, z], [L.x, L.head]]);
    if (area.id !== 'cockpit') joins.push([`${area.id} to its lift`, plan, y, [x, z], [F.door, F.landing]]);
  }
  assert.deepEqual(missedJoins(joins), []);
});

test("Rocinante's airlock floor is not there while its doors are shut", () => {
  assert.equal(standAt(plan, -4.05, 0, 0), null);
  assert.equal(standAt(opened, -4.05, 0, 0)?.area, 'airlock');
});

test("Rocinante's plan has its six decks as areas, one to a zone", () => {
  assert.deepEqual(plan.areas.map((area) => area.zone), ORDER);
});

test('Rocinante has one helm seat, a depart and a home control, and no two controls share an id', () => {
  assert.equal(controls.filter((control) => control.act === 'sit' && control.seat?.helm).length, 1);
  assert.ok(controls.some((control) => control.act === 'depart'));
  assert.ok(controls.some((control) => control.act === 'home'));
  assert.equal(new Set(controls.map((control) => control.id)).size, controls.length);
});

test("Every one of Rocinante's ladders and lifts sets the owner down on a floor of the deck it goes to", () => {
  for (const control of controls.filter((control) => control.act === 'go')) {
    const [x, y, z] = control.to.at;
    assert.ok(standAt(plan, x, z, y), `${control.id} lands at ${control.to.at}`);
    assert.ok(Object.values(DECKS).includes(y), `${control.id} lands on a deck`);
  }
});

test("Rocinante's burn flips end over end only between the burns, and the drive is cut through the flip", () => {
  for (let p = 0; p <= 0.48; p += 0.01) assert.ok(Math.abs(stage(p).flip) < 1e-9, `flip at ${p}`);
  for (let p = 0.6; p <= 1; p += 0.01) assert.ok(Math.abs(stage(p).flip - Math.PI) < 1e-9, `flip at ${p}`);
  for (let p = 0.43; p <= 0.59; p += 0.01) assert.ok(stage(p).push < 1e-9, `push at ${p}`);
  assert.ok(stage(0.25).push > 0.99 && stage(0.75).push > 0.99);
  assert.ok(stage(0.42).speed > 0.99 && stage(1).speed < 1e-3);
  assert.deepEqual(stage(0.37), stage(0.37));
});

test("Rocinante's files draw nothing by chance or by the clock", () => {
  const files = ['../rocinante.js', ...readdirSync(here).filter((name) => name.endsWith('.js'))];
  for (const file of files) {
    const source = readFileSync(path.join(here, file), 'utf8');
    assert.ok(!/Math\.random|\bDate\b/.test(source), file);
  }
});

test("Rocinante's airlock doors shut give back the whole hull, and both pairs inside meet", () => {
  const scene = new THREE.Scene();
  const room = rocinante.interior.build(scene, {});
  const hull = rocinante.build(new THREE.Group(), kit(rocinante.accent, rocinante.paint));
  rocinante.interior.doors(1, hull, room);
  assert.ok(hull.opened.visible && hull.crossing.every((mesh) => !mesh.visible));
  assert.ok(room.hatch.outer.every((leaf) => Math.abs(leaf.position.z) > 0.9));
  rocinante.interior.doors(0, hull, room);
  assert.ok(!hull.opened.visible && hull.crossing.every((mesh) => mesh.visible));
  for (const pair of [room.hatch.outer, room.hatch.inner]) {
    assert.ok(pair.every((leaf) => Math.abs(Math.abs(leaf.position.z) - Math.abs(leaf.userData.rest)) < 1e-9));
  }
});

test("Rocinante's suit lockers and gun locker swing open on one click and shut on the next, and the suit board follows", () => {
  const scene = new THREE.Scene();
  const room = rocinante.interior.build(scene, {});
  const own = room.lower;
  const press = (id, on) => controls.find((control) => control.id === id).move(1, room, { on, count: on ? 1 : 2 });
  for (const id of ['airlock-suit', 'airlock-suit-nagata', 'airlock-suit-kamal', 'airlock-suit-burton', 'airlock-guns']) {
    assert.ok(scene.getObjectByName(controls.find((control) => control.id === id).part), `${id} has its part in the room`);
  }
  press('airlock-suit', true);
  assert.ok(own.lockers.holden.hinge.rotation.y > 1.5 && own.lockers.nagata.hinge.rotation.y === 0);
  assert.deepEqual(own.open, [true, false, false, false]);
  press('airlock-suit', false);
  assert.equal(own.lockers.holden.hinge.rotation.y, 0);
  assert.deepEqual(own.open, [false, false, false, false]);
  press('airlock-guns', true);
  assert.ok(own.guns.every((leaf) => Math.abs(leaf.rotation.y) > 1.5));
  assert.ok(own.guns[0].rotation.y * own.guns[1].rotation.y < 0, 'the two leaves swing apart');
  press('airlock-guns', false);
  assert.ok(own.guns.every((leaf) => leaf.rotation.y === 0));
});

test("Rocinante's galley, crew deck and medical bay join their spawns to every fitting worked there", () => {
  const anchor = (id, name) => plan.areas.find((area) => area.id === id).anchors[name].at;
  const from = (id) => plan.areas.find((area) => area.id === id).spawn.at;
  const row = (label, id, to) => [label, plan, from(id)[1], [from(id)[0], from(id)[2]], [to[0], to[2]]];
  const stand = (id) => controls.find((c) => c.id === id).seat.stand;
  const door = [LAYOUT.holden.door[0] / 2 + LAYOUT.holden.door[1] / 2, DECKS.cabins, LAYOUT.hall.z[0] / 2 + LAYOUT.hall.z[1] / 2];  // the hall before Holden's door
  const inside = (label, to) => [label, plan, DECKS.cabins, [door[0], door[2]], [to[0], to[2]]];
  assert.deepEqual(missedJoins([
    row('galley to the coffee machine', 'galley', anchor('galley', 'coffee')),
    row('galley to the table', 'galley', anchor('galley', 'table')),
    row('galley to where the table stands the owner up', 'galley', stand('galley-table')),
    row("crew deck along the hall to Holden's door", 'cabins', door),
    inside("through Holden's door into his cabin", anchor('cabins', 'holden')),
    inside('through the door to where the bunk stands the owner up', stand('cabins-bunk')),
    row("crew deck to Kamal's door", 'cabins', anchor('cabins', 'kamal')),
    row("crew deck to Burton's door", 'cabins', anchor('cabins', 'burton')),
    row('medical bay to the autodoc', 'medbay', anchor('medbay', 'autodoc')),
    row('medical bay to where the bed stands the owner up', 'medbay', stand('medbay-bed')),
  ]), []);
});

test("Rocinante's galley, crew deck and medical bay controls each name a part in their own deck", () => {
  const scene = new THREE.Scene();
  rocinante.interior.build(scene, {});
  const decks = { galley: ['galley-coffee', 'galley-table'], cabins: ['cabins-kamal', 'cabins-burton', 'cabins-head', 'cabins-bunk'], medbay: ['medbay-autodoc', 'medbay-bed'] };
  for (const [zone, ids] of Object.entries(decks)) {
    for (const id of ids) {
      const control = controls.find((c) => c.id === id);
      assert.ok(control, `${id} is a control`);
      assert.ok(scene.getObjectByName(`zone:${zone}`).getObjectByName(control.part), `${id} has ${control.part} in ${zone}`);
    }
  }
});

test("Rocinante's cabin doors slide open on one click and back shut on the next", () => {
  const room = rocinante.interior.build(new THREE.Scene(), {});
  for (const name of ['kamal', 'burton', 'head']) {
    const leaf = room.mid.doors[name];
    const rest = leaf.userData.rest;
    const control = controls.find((c) => c.id === `cabins-${name}`);
    control.move(1, room, { on: true, count: 1 });
    assert.ok(Math.abs(Math.abs(leaf.position.x - rest) - 0.8) < 1e-9, `${name} opens 0.8 m`);
    control.move(1, room, { on: false, count: 2 });
    assert.equal(leaf.position.x, rest, `${name} shuts`);
  }
});

test("Rocinante's coffee machine pours into the cup and leaves it full, the stream run dry", () => {
  const room = rocinante.interior.build(new THREE.Scene(), {});
  const pour = controls.find((c) => c.id === 'galley-coffee');
  const coffee = room.mid.coffee;
  assert.ok(!coffee.cup.visible && !coffee.stream.visible);
  pour.move(0.5, room, { on: true, count: 1 });
  assert.ok(coffee.cup.visible && coffee.stream.visible && coffee.surface.visible);
  pour.move(1, room, { on: true, count: 1 });
  assert.ok(coffee.cup.visible && coffee.surface.visible && !coffee.stream.visible && !coffee.steam.visible);
  assert.ok(coffee.surface.position.y > 0.07, 'the cup is full');
});

test("Rocinante's autodoc runs its head along the bed to the far end and back to rest", () => {
  const room = rocinante.interior.build(new THREE.Scene(), {});
  const run = controls.find((c) => c.id === 'medbay-autodoc');
  const head = room.mid.autodoc.head;
  const rest = head.position.x;
  run.move(0.52, room, { on: true, count: 1 });
  assert.ok(rest - head.position.x > 1.0, 'the head runs the length of the bed');
  run.move(1, room, { on: true, count: 1 });
  assert.ok(Math.abs(head.position.x - rest) < 1e-9);
});

///////////////
// The floors and walls as drawn
///////////////

const NEAR = 0.1;                                   // the camera's near plane
const CLEAR = NEAR + 0.05;                          // how far the eye keeps from any drawn face
const STRIDE = 0.05;                                // one step of the probe's walk
const CELL = 0.5;                                   // the size of the cells the drawn faces are sorted into

// Every drawn triangle under `root` in world space, with the side it is drawn from, sorted into
// cells; and what can be asked of them: the nearest within a quarter metre of a point, the first
// one a short line passes through, and the floor a ray straight down meets.
function drawn(root) {
  root.updateMatrixWorld(true);
  const shown = (object) => {
    for (let at = object; at; at = at.parent) if (!at.visible) return false;
    return true;
  };
  const cells = new Map();
  const box = new THREE.Box3();
  root.traverse((object) => {
    const materials = [object.material].flat();
    // Hit boxes for pointing at controls are there but not drawn.
    if (!object.isMesh || !shown(object) || materials.every((m) => !m || m.visible === false || (m.transparent && m.opacity === 0))) return;
    const side = materials[0].side ?? THREE.FrontSide;
    const position = object.geometry.attributes.position;
    const index = object.geometry.index;
    const corner = (i) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(object.matrixWorld);
    const flip = object.matrixWorld.determinant() < 0;
    for (let i = 0; i + 2 < (index ? index.count : position.count); i += 3) {
      const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)];
      const face = { t: flip ? new THREE.Triangle(a, c, b) : new THREE.Triangle(a, b, c), side };
      box.setFromPoints([a, b, c]).expandByScalar(0.26);
      for (let x = Math.floor(box.min.x / CELL); x <= Math.floor(box.max.x / CELL); x += 1) {
        for (let y = Math.floor(box.min.y / CELL); y <= Math.floor(box.max.y / CELL); y += 1) {
          for (let z = Math.floor(box.min.z / CELL); z <= Math.floor(box.max.z / CELL); z += 1) {
            const key = `${x},${y},${z}`;
            if (!cells.has(key)) cells.set(key, []);
            cells.get(key).push(face);
          }
        }
      }
    }
  });
  const cellAt = (x, y, z) => cells.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)},${Math.floor(z / CELL)}`) ?? [];
  const spare = new THREE.Vector3();
  const ray = new THREE.Ray();
  const hit = (face, origin, way, far) => {
    ray.set(origin, way);
    let at = face.side !== THREE.BackSide ? ray.intersectTriangle(face.t.a, face.t.b, face.t.c, true, spare) : null;
    if (!at && face.side !== THREE.FrontSide) at = ray.intersectTriangle(face.t.c, face.t.b, face.t.a, true, spare);
    const d = at ? at.distanceTo(origin) : Infinity;
    return d <= far ? d : null;
  };
  return {
    nearest(p) {
      let best = Infinity;
      for (const face of cellAt(p.x, p.y, p.z)) best = Math.min(best, face.t.closestPointToPoint(p, spare).distanceTo(p));
      return best;
    },
    through(a, b) {
      const way = b.clone().sub(a);
      const far = way.length();
      const mid = a.clone().add(b).multiplyScalar(0.5);
      return far > 1e-6 && cellAt(mid.x, mid.y, mid.z).some((face) => hit(face, a, way.clone().normalize(), far) !== null);
    },
    floor(x, y, z) {
      const origin = new THREE.Vector3(x, y + 0.5, z);
      const down = new THREE.Vector3(0, -1, 0);
      let best = Infinity;
      for (let level = y + 0.5; level >= y - 0.5 - CELL; level -= CELL) {
        for (const face of cellAt(x, level, z)) best = Math.min(best, hit(face, origin, down, 1.0) ?? Infinity);
      }
      return best === Infinity ? null : y + 0.5 - best;
    },
  };
}

// Walk from `start` in sixteen headings until stopped or `steps` strides on, by the engine's own
// step; every place the eye comes too near a drawn face, or the line of the feet or the eye passes
// through one, is put in `bad`.
function probeWalks(start, { faces, standing, eyeAt, bound, steps, bad, where }) {
  for (let h = 0; h < 16; h += 1) {
    const a = (h / 16) * 2 * Math.PI;
    const feet = { x: start[0], y: start[1], z: start[2] };
    let eye = eyeAt(feet);
    for (let i = 0; i < steps; i += 1) {
      const next = walkStep(feet, Math.sin(a) * STRIDE, Math.cos(a) * STRIDE, (x, z) => standing(x, z, feet.y), bound);
      if (!next || Math.hypot(next.x - feet.x, next.z - feet.z) < 1e-4) break;
      const knee = [new THREE.Vector3(feet.x, feet.y + 0.4, feet.z), new THREE.Vector3(next.x, next.y + 0.4, next.z)];
      [feet.x, feet.y, feet.z] = [next.x, next.y, next.z];
      const was = eye;
      eye = eyeAt(feet);
      const at = `${where} ${[feet.x, feet.y, feet.z].map((v) => v.toFixed(2))}`;
      if (faces.through(...knee) || faces.through(was, eye)) bad.push(`${at}: walks through a drawn face`);
      const d = faces.nearest(eye);
      if (d < CLEAR) bad.push(`${at}: the eye comes ${d.toFixed(3)} m from a drawn face`);
    }
  }
}

// The plan's floor points on a grid `step` apart that the feet reach by walking, from the spawns,
// where every ladder and lift sets the owner down, where every seat stands them up, and the doorway.
function walkedTo(step) {
  const seeds = [...plan.areas.map((area) => area.spawn.at), ...controls.flatMap((c) => [c.to?.at, c.seat?.stand]).filter(Boolean), plan.threshold.room];
  const key = (i, j, y) => `${i},${j},${Math.round(y * 100)}`;
  const seen = new Set();
  const queue = [];
  for (const [x, y, z] of seeds) {
    const [i, j] = [Math.round(x / step), Math.round(z / step)];
    const at = standAt(plan, i * step, j * step, y, true);
    if (at && !seen.has(key(i, j, at.y))) {
      seen.add(key(i, j, at.y));
      queue.push([i, j, at.y]);
    }
  }
  while (queue.length) {
    const [i, j, y] = queue.pop();
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const next = walkStep({ x: i * step, y, z: j * step }, di * step, dj * step, (x, z) => standAt(plan, x, z, y, true), plan);
      if (!next || Math.abs(next.x - (i + di) * step) > 1e-6 || Math.abs(next.z - (j + dj) * step) > 1e-6 || seen.has(key(i + di, j + dj, next.y))) continue;
      seen.add(key(i + di, j + dj, next.y));
      queue.push([i + di, j + dj, next.y]);
    }
  }
  return (i, j, y) => seen.has(key(i, j, y));
}

test("Every floor of Rocinante's rooms the feet reach is drawn under them, and walking never takes the eye into a wall", () => {
  const scene = new THREE.Scene();
  const room = rocinante.interior.build(scene, {});
  rocinante.interior.doors(1, rocinante.build(new THREE.Group(), kit(rocinante.accent, rocinante.paint)), room);
  const faces = drawn(scene);
  const { threshold } = plan;
  // The eye over the feet, grown by the room's scale just inside the doorway as the cabin grows it.
  const eyeAt = ({ x, y, z }) => {
    const d = doorwayOf(threshold.room, threshold.out + (threshold.turn ?? 0), x, z);
    const near = Math.abs(d.across) <= threshold.half * threshold.scale + 1 && d.out >= -2.5 && d.out <= 0.1 && Math.abs(y - threshold.room[1]) < threshold.high * threshold.scale;
    const k = Math.min(1, Math.max(0, -d.out) / 2.5);
    return new THREE.Vector3(x, y + plan.eye * (near ? threshold.scale + (1 - threshold.scale) * k * k * (3 - 2 * k) : 1), z);
  };
  const step = 0.1;
  const reached = walkedTo(step);
  const bad = [];
  for (const area of plan.areas) {
    for (const shape of area.shapes) {
      const corners = shape.points ?? [[shape.at[0] - shape.half[0], shape.at[1] - shape.half[1]], [shape.at[0] + shape.half[0], shape.at[1] + shape.half[1]]];
      const [xs, zs] = [corners.map((p) => p[0]), corners.map((p) => p[1])];
      for (let i = Math.ceil(Math.min(...xs) / step); i * step <= Math.max(...xs); i += 1) {
        for (let j = Math.ceil(Math.min(...zs) / step); j * step <= Math.max(...zs); j += 1) {
          const [x, z, y] = [i * step, j * step, shape.y];
          if (!reached(i, j, y)) continue;
          const at = standAt(plan, x, z, y, true);
          if (!at || at.y !== y) continue;
          const floor = faces.floor(x, y, z);
          if (floor === null || Math.abs(floor - y) > 0.05) bad.push(`${area.id} ${[x, y, z].map((v) => v.toFixed(2))}: the drawn floor is ${floor === null ? 'missing' : `${(floor - y).toFixed(3)} m off`}`);
          if (i % 5 === 0 && j % 5 === 0) probeWalks([x, y, z], { faces, standing: (sx, sz, from) => standAt(plan, sx, sz, from, true), eyeAt, bound: plan, steps: 60, bad, where: area.id });
        }
      }
    }
  }
  assert.deepEqual([...new Set(bad)].slice(0, 20), []);
});

test("The gantry's stair and platform are drawn under the feet, and climbing them never takes the eye into the hull, a rail or a lamp", () => {
  const group = new THREE.Group();
  const hull = rocinante.build(group, kit(rocinante.accent, rocinante.paint));
  rocinante.interior.doors(1, hull, {});
  const faces = drawn(group);
  const { porch, threshold } = plan;
  const fenced = (x, z, y) => porch.blocks.some((b) => y >= (b.low ?? -Infinity) && y <= (b.high ?? Infinity) && within(b, x, z));
  // On the porch's own rule, the doors open; through the doorway the room's measure takes over.
  const standing = (x, z, from) => {
    const y = x > threshold.ship[0] ? null : porch.floor(x, z, 1);
    return y === null || Math.abs(y - from) > plan.climb + 1e-6 || fenced(x, z, y) ? null : { y };
  };
  const eyeAt = ({ x, y, z }) => new THREE.Vector3(x, y + plan.eye, z);
  const bad = [];
  let points = 0;
  for (let i = -56; i <= -22; i += 1) {
    for (let j = -13; j <= 70; j += 1) {
      const [x, z] = [i / 10, j / 10];
      const y = porch.floor(x, z, 1);
      if (y === null || y < 0.01 || x > threshold.ship[0] || fenced(x, z, y)) continue;
      points += 1;
      const floor = faces.floor(x, y, z);
      if (floor === null || Math.abs(floor - y) > 0.05) bad.push(`${[x, y, z].map((v) => v.toFixed(2))}: the drawn floor is ${floor === null ? 'missing' : `${(floor - y).toFixed(3)} m off`}`);
      if (i % 3 === 0 && j % 3 === 0) probeWalks([x, y, z], { faces, standing, eyeAt, bound: null, steps: 60, bad, where: 'porch' });
    }
  }
  assert.ok(points > 400, `the stair and platform are walked (${points} points)`);
  assert.deepEqual([...new Set(bad)].slice(0, 20), []);
});
