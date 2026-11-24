// Spindle's own tests: its floor plan joins up, the lift carries the owner between the deck and
// the vestibule and not in flight, the pad's front edge is a way out only while it is down, the
// hull's pad follows the doors and the room's ride, the platters spin up in turn in the jump, and
// the jump is the same every time.
//
//   node --test world/ships/spindle/spindle.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

// The screens and lettering are drawn on a canvas; here one that draws nothing.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { standAt, walkStep, placeAt } = await import('../../floorplan.js');
const { missedJoins } = await import('../testkit.mjs');
const { kit } = await import('../../../storyboard/shipkit.js');
const { OPEN } = await import('./core.js');
const { default: spindle } = await import('../spindle.js');
const { F, CF, LAYOUT, STATE, PORCH, THRESHOLD, HULL, DROP } = await import('./plan.js');
const { levels, create, stage } = await import('./flight.js');

const plan = spindle.interior.plan;
const controls = spindle.interior.controls;
const [, PZ] = LAYOUT.pad.at;

test("Spindle's pad, vestibule, stair, flight deck, archive and core room join", () => {
  const joins = [
    ['the pad at the top to the vestibule aft of it', plan, F, [0, PZ], [0, 5.2]],
    ['the vestibule to the stair', plan, F, [0, 8.2], [0, 8.6]],
    ['the stair up a tread', plan, F + 0.4, [0, 8.6], [0, 8.95]],
    ['the stair to the flight deck', plan, CF, [0, 9.3], [0, 9.7]],
    ['the vestibule to the archive', plan, F, [0, 5.2], [0, 4.8]],
    ['the archive through the aft hatch', plan, F, [0, -7.7], [0, -8.1]],
    ['the aft hatch into the core room', plan, F, [0, -8.0], [0, -8.4]],
  ];
  assert.deepEqual(missedJoins(joins), []);
});

test("Spindle's plan has the lift, the vestibule, the cockpit, the archive and the core room, one to a zone", () => {
  assert.deepEqual(plan.areas.map((area) => area.id), ['lift', 'vestibule', 'cockpit', 'archive', 'core']);
  assert.deepEqual(plan.areas.map((area) => area.zone), ['lift', 'vestibule', 'cockpit', 'archive', 'core']);
});

test('Spindle has one helm seat, a depart and a home control, and no two controls share an id', () => {
  assert.equal(controls.filter((control) => control.act === 'sit' && control.seat?.helm).length, 1);
  assert.equal(controls.filter((control) => control.act === 'depart').length, 1);
  assert.equal(controls.filter((control) => control.act === 'home').length, 1);
  assert.equal(new Set(controls.map((control) => control.id)).size, controls.length);
});

test("Spindle's lift sets the owner down on the vestibule's floor and on the pad at the deck, and has no deck to go down to in flight", () => {
  const up = controls.find((control) => control.id === 'lift-up').to;
  const down = controls.find((control) => control.id === 'lift-down').to;
  assert.equal(standAt(plan, up.at[0], up.at[2], up.at[1], true)?.y, F);
  assert.equal(standAt(plan, down.at[0], down.at[2], down.at[1], true)?.y, 0);
  STATE.afloat = true;
  try {
    assert.equal(standAt(plan, down.at[0], down.at[2], 0, true), null);
    assert.notEqual(placeAt(plan, down.at[0], down.at[2], 0, true)?.y, 0, 'the deck is no floor to be carried down to');
  } finally {
    STATE.afloat = false;
  }
});

test("Spindle's pad can be walked off at its front edge only while it is down, a stride of any frame landing past the doorway", () => {
  const edge = THRESHOLD.room[2];
  assert.equal(standAt(plan, 0, edge + 0.002, 0, false), null);
  assert.equal(standAt(plan, 0, edge + 0.002, 0, true)?.area, 'lift');
  const standing = (x, z) => standAt(plan, x, z, 0, true);
  for (const stride of [0.01, 0.05, 0.1, 0.2, 0.35]) {
    const out = walkStep({ x: 0, y: 0, z: edge - stride / 2 }, 0, stride, standing, plan);
    assert.ok(out && out.z > edge, `a stride of ${stride} lands at z ${out?.z}, short of the doorway at ${edge}`);
  }
  assert.ok(['lift', 'vestibule'].includes(standAt(plan, 0, edge + 0.002, F, true)?.area), 'at the top of the lift the same spot is the vestibule, inside');
});

test("Spindle's porch has no floor under the pad while it moves, the pad's top once it rests, and the deck while it is stowed", () => {
  const [x, z] = [0, HULL.pad.z];
  assert.equal(PORCH.floor(x, z, 0), 0);
  assert.equal(PORCH.floor(x, z, 0.5), null);
  assert.equal(PORCH.floor(x, z, 1), HULL.pad.sill);
  assert.equal(PORCH.floor(4, 6, 0.5), 0);
});

test("Spindle's hull pad rests stowed with the doors shut, on the deck with them open, and rides up with the room's pad", () => {
  const g = new THREE.Group();
  const parts = spindle.build(g, kit(spindle.accent, spindle.paint));
  const room = { lift: { pad: new THREE.Group() } };
  spindle.interior.doors(0, parts, room);
  assert.ok(Math.abs(parts.lift.position.y - HULL.pad.stow) < 1e-9);
  spindle.interior.doors(1, parts, room);
  assert.ok(Math.abs(parts.lift.position.y - (HULL.pad.stow - DROP)) < 1e-9);
  assert.ok(parts.threads.every((line) => line.visible));
  room.lift.pad.position.y = F;
  spindle.idle(0, parts, {}, room, { phase: 'docked' });
  assert.ok(Math.abs(parts.lift.position.y - HULL.pad.stow) < 1e-9, 'with the owner up in the ship the hull pad is stowed');
  spindle.interior.doors(0, parts, room);
});

test("Spindle's platters spin up in turn in the jump, the first ahead of the last, and the core runs white", () => {
  levels({ phase: 'docked' }, 100);
  let now = null;
  for (let t = 100; t <= 100.6 + 1e-9; t += 1 / 30) now = levels({ phase: 'jump', flight: 1 }, t);
  const a = levels({ phase: 'jump', flight: 1 }, 100.7);
  const b = levels({ phase: 'jump', flight: 1 }, 100.7 + 1 / 30);
  const turned = (i) => (((b.spin[i] - a.spin[i]) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  assert.ok(turned(0) > turned(4), `platter I turns ${turned(0)} a frame, V ${turned(4)}`);
  for (let t = 100.7; t <= 102.5; t += 1 / 30) now = levels({ phase: 'jump', flight: 1 }, t);
  assert.ok(now.core > 0.99, `the core is at ${now.core}`);
  assert.equal(now.engines, 1);
  levels({ phase: 'docked' }, 200);
});

test("Spindle's jump is the same every time and snaps once, near its end", () => {
  const one = create();
  const two = create();
  const camera = new THREE.PerspectiveCamera();
  for (const p of [0, 0.3, 0.6, 0.83, 1]) {
    one.frame(p, camera);
    two.frame(p, camera);
    const pick = (e) => e.scene.children[0].children.map((child) => [child.position.z, child.material.opacity ?? 0]);
    assert.deepEqual(pick(one), pick(two));
  }
  const snaps = [];
  for (let p = 0; p <= 1; p += 0.005) if (stage(p).snap > 0.9) snaps.push(p);
  assert.ok(snaps.length > 0 && snaps.every((p) => p > 0.8 && p < 0.88), `the snap is at ${snaps[0]} to ${snaps[snaps.length - 1]}`);
  one.dispose();
  two.dispose();
});

///////////////
// What is drawn under the owner's feet and round their eye
///////////////

// Everything drawn of the rooms (the hull is left out: the owner never walks in it) and the hangar
// deck the world draws under the pad, as triangles in a grid of 0.25 m cells over the whole inside.
const NEAR = 0.1;                                   // the camera's near plane (world/main.js)
const CELL = 0.25;
const REACH = { x: [-2, 2], y: [-0.5, 9.5], z: [-13, 10] };
const drawnAboard = (ajar) => {
  const m = kit(spindle.accent, spindle.paint);
  const scene = new THREE.Scene();
  const room = spindle.interior.build(scene, m);
  const shell = new THREE.Group();
  const parts = spindle.build(shell, m);
  spindle.interior.doors(ajar, parts, room);
  // The aft hatch's leaf stands open whenever the owner is at its sill (core.js idle), so it is
  // walked past open, swung aft into the core room.
  if (room.core?.leaf) room.core.leaf.rotation.y = OPEN;
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial());
  deck.position.set(0, 0, 6);
  scene.add(deck);
  scene.traverse((child) => { if (child.userData.zone) child.visible = true; });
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

const grid = (x0, x1, z0, z1, visit) => {
  for (let i = Math.ceil(x0 * 10 - 1e-9); i <= Math.floor(x1 * 10 + 1e-9); i += 1) {
    for (let j = Math.ceil(z0 * 10 - 1e-9); j <= Math.floor(z1 * 10 + 1e-9); j += 1) visit(i / 10, j / 10);
  }
};

// Every 10 cm of floor of every walkable polygon, its doorways included, with the doors at `ajar`,
// and whether the feet can walk to it from where each area is entered.
const footing = (ajar) => {
  const open = ajar > 0.6;
  const points = [];
  for (const area of plan.areas) {
    for (const shape of area.shapes) {
      if (shape.door && !open) continue;
      const [hx, hz] = shape.half ?? [shape.r, shape.r];
      grid(shape.at[0] - hx, shape.at[0] + hx, shape.at[1] - hz, shape.at[1] + hz, (x, z) => {
        const at = standAt(plan, x, z, shape.y ?? shape.floor?.(x, z), open);
        if (at) points.push({ x, y: at.y, z, where: area.id, standing: (px, pz) => standAt(plan, px, pz, at.y, open) });
      });
    }
  }
  const key = (x, z, y) => `${Math.round(x * 10)},${Math.round(z * 10)},${y.toFixed(2)}`;
  const byKey = new Map(points.map((point) => [key(point.x, point.z, point.y), point]));
  const queue = [];
  for (const area of plan.areas) {
    const [sx, , sz] = area.spawn.at;
    const near = points.find((point) => !point.reached && point.where === area.id && Math.hypot(point.x - sx, point.z - sz) < 0.08);
    if (near) { near.reached = true; queue.push(near); }
  }
  while (queue.length) {
    const from = queue.pop();
    for (const [dx, dz] of [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]]) {
      const step = walkStep({ x: from.x, y: from.y, z: from.z }, dx, dz, from.standing, plan);
      if (!step || Math.hypot(step.x - from.x - dx, step.z - from.z - dz) > 1e-6) continue;
      const to = byKey.get(key(step.x, step.z, step.y));
      if (to && !to.reached) { to.reached = true; queue.push(to); }
    }
  }
  return points;
};

// From each point a stride of 12 cm in each of eight ways, as walkStep takes it: where the feet
// stop against a wall or a jamb, or where they get to.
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

for (const ajar of [0, 1]) {
  const state = ajar ? 'down' : 'stowed';
  const drawn = drawnAboard(ajar);
  const points = footing(ajar);

  test(`with Spindle's pad ${state}, a drawn floor lies within 5 cm under every 10 cm of floor the plan walks`, () => {
    assert.ok(points.length > 1000, `${points.length} points`);
    assert.ok(points.filter((point) => point.reached).length > 0.9 * points.length, 'nearly all of it is walked to');
    const missed = [];
    for (const { x, y, z, where } of points) {
      const at = drawn.floor(x, y, z);
      if (at === null || Math.abs(at - y) > 0.05) missed.push(`${where} (${x.toFixed(1)}, ${z.toFixed(1)}) floor ${y.toFixed(2)}: ${at === null ? 'nothing drawn' : `drawn at ${at.toFixed(3)}`}`);
    }
    if (process.env.PROBE) { const g = {}; for (const t of missed) { const k = t.split(' (')[0] + ' ' + t.split(': ')[1].replace(/[\d.]+$/, ''); (g[k] ??= []).push(t); } for (const [k, v] of Object.entries(g)) console.log('FLOOR', k, v.length, v[0], v[v.length - 1]); }
    assert.deepEqual(missed.slice(0, 40), [], `${missed.length} places with no drawn floor`);
  });

  test(`with Spindle's pad ${state}, walking at every wall and jamb keeps the eye past the near plane and the feet on drawn floor`, () => {
    const tight = [];
    const through = [];
    for (const point of points) {
      for (const end of [point, ...strides(point)]) {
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
    if (process.env.PROBE) { const g = {}; for (const t of tight) { const k = t.replace(/\(.*?\)/, '').replace(/[\d.]+ m from the eye/, ''); (g[k] ??= []).push(t); } for (const [k, v] of Object.entries(g)) console.log('TIGHT', k, v.length, v[0]); const h = {}; for (const t of through) { const k = t.replace(/\(.*?\) to \(.*?\)/, '').replace(/\(.*?\)/g, ''); (h[k] ??= []).push(t); } for (const [k, v] of Object.entries(h)) console.log('THROUGH', k, v.length, v[0]); }
    assert.deepEqual(tight.slice(0, 20), [], `${tight.length} places too near the eye`);
    assert.deepEqual(through.slice(0, 40), [], `${through.length} strides past a wall`);
  });
}
