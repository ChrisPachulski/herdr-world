// The Planet Express ship's own tests: that its rooms stand clear of one another, that every doorway of
// the main deck can be walked through both ways, that each area is given by one part file, and
// that the dark matter jump shows its coloured streaks, its star cloud and its glare when it
// should. The rest of the ship's behaviour is pinned in ships.test.mjs.
//
//   node --test world/ships/planetexpress/planetexpress.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The hull's lettering and the screens are drawn on a canvas; here one that draws nothing.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };

const { missedJoins } = await import('../testkit.mjs');
const { THREE } = await import('../../../storyboard/rig.js');
const { default: ship } = await import('../planetexpress.js');
const P = await import('./plan.js');
const { create, STAGE } = await import('./darkmatter.js');
const parts = {
  hold: await import('./hold.js'),
  stair: await import('./stair.js'),
  hatch: await import('./hatch.js'),
  corridor: await import('./corridor.js'),
  bridge: await import('./bridge.js'),
  helm: await import('./helm.js'),
  lounge: await import('./lounge.js'),
  galley: await import('./galley.js'),
  passage: await import('./passage.js'),
  quarters: await import('./quarters.js'),
  engine: await import('./engine.js'),
};

const plan = ship.interior.plan;

// The rooms are the show's, bigger than the hull (plan.js), so they are held to each other and not to
// it: no two of them share floor but where a doorway joins them.
test('no two rooms on a deck stand in one another: the only floor two share is the doorway between them', () => {
  const shared = [];
  for (const [i, a] of plan.areas.entries()) {
    for (const b of plan.areas.slice(i + 1)) {
      if ((a.id === 'hold') !== (b.id === 'hold')) continue;
      const door = plan.doorways.find(({ between }) => between.includes(a.id) && between.includes(b.id));
      const xs = a.shapes.flatMap((shape) => outline(shape).map(([x]) => x));
      const zs = a.shapes.flatMap((shape) => outline(shape).map(([, z]) => z));
      for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.1) {
        for (let z = Math.min(...zs); z <= Math.max(...zs); z += 0.1) {
          if (![a, b].every((area) => area.shapes.some((shape) => inPoly(outline(shape), x, z)))) continue;
          if (!door || Math.hypot(x - door.at[0], z - door.at[2]) > 2) shared.push(`${a.id} and ${b.id} at ${x.toFixed(2)}, ${z.toFixed(2)}`);
        }
      }
    }
  }
  assert.deepEqual(shared, []);
});

test('each area of the plan is given by exactly one part file, as plan.js OWN says', () => {
  const given = Object.entries(parts).flatMap(([name, part]) => part.AREAS.map((area) => [area.id, name]));
  const ids = given.map(([id]) => id);
  assert.equal(new Set(ids).size, ids.length, `an area is given twice: ${ids.join(', ')}`);
  assert.deepEqual([...ids].sort(), plan.areas.map((area) => area.id).sort());
  for (const [name, part] of Object.entries(parts)) {
    assert.deepEqual(part.AREAS.map((area) => area.id), P.OWN[name].areas.map((area) => area.id), `${name}.js gives its own areas`);
    assert.deepEqual(part.DOORWAYS.map((door) => door.id), P.OWN[name].doorways.map((door) => door.id), `${name}.js gives its own doorways`);
  }
});

test('the main deck has the source\'s rooms: bridge, hall, game room, galley, hatch room, passage, quarters, supply closet and engine room', () => {
  const ids = plan.areas.map((area) => area.id);
  for (const id of ['bridge', 'corridor', 'lounge', 'galley', 'hatch', 'passage', 'quarters', 'closet', 'engine', 'hold']) assert.ok(ids.includes(id), id);
});

test('every doorway on the main deck can be stridden through both ways, its doors open', () => {
  const joins = plan.doorways.filter((door) => door.at[1] === 0).map((door) => {
    const [x, , z] = door.at;
    const dx = -Math.sin(door.facing) * 0.5;
    const dz = -Math.cos(door.facing) * 0.5;
    return [door.id, plan, 0, [x + dx, z + dz], [x - dx, z - dz]];
  });
  assert.ok(joins.length >= 8, 'the main deck\'s doorways');
  assert.deepEqual(missedJoins(joins), []);
});

test('walking out of the hold through the open stair doors crosses the doorway at any stride a frame takes', async () => {
  const { standAt, walkStep } = await import('../../floorplan.js');
  const [x, y, z] = plan.threshold.room;
  const stuck = [];
  for (const stride of [0.05, 0.1, 0.2, 0.275]) {       // 5.5 m/s for up to the 0.05 s a frame is held to
    for (let k = 0; k < 20; k += 1) {
      const from = { x, y, z: z - (stride * k) / 20 };  // from the doorway itself to a stride short of it
      const feet = walkStep(from, 0, stride, (px, pz) => standAt(plan, px, pz, y, true), plan);
      if (!feet || feet.z <= z) stuck.push(`stride ${stride} from ${from.z.toFixed(3)}`);
    }
  }
  assert.deepEqual(stuck, []);
});

test('each doorway joins the two areas it names: one side of it is on each', () => {
  const area = (id) => plan.areas.find((a) => a.id === id);
  const on = (a, x, z) => a.shapes.some((shape) => {
    if (shape.kind === 'rect') return Math.abs(x - shape.at[0]) <= shape.half[0] && Math.abs(z - shape.at[1]) <= shape.half[1];
    if (shape.kind !== 'poly') return false;
    let inside = false;
    const pts = shape.points;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) {
      const [xi, zi] = pts[i];
      const [xj, zj] = pts[j];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  });
  for (const door of plan.doorways.filter((d) => d.at[1] === 0)) {
    const [x, , z] = door.at;
    const dx = -Math.sin(door.facing) * 0.45;
    const dz = -Math.cos(door.facing) * 0.45;
    assert.ok(on(area(door.between[0]), x + dx, z + dz), `${door.id}: ${door.between[0]} lies the way it faces`);
    assert.ok(on(area(door.between[1]), x - dx, z - dz), `${door.id}: ${door.between[1]} lies behind it`);
  }
});

test('the dark matter jump\'s streaks are coloured, not all white', () => {
  const burn = create({ outbound: true });
  let hues = null;
  burn.scene.traverse((thing) => {
    if (thing.geometry?.attributes?.hue) hues = thing.geometry.attributes.hue.array;
  });
  assert.ok(hues, 'the streaks carry a colour each');
  const seen = new Set();
  for (let i = 0; i < hues.length; i += 3) seen.add(`${hues[i].toFixed(2)},${hues[i + 1].toFixed(2)},${hues[i + 2].toFixed(2)}`);
  assert.ok(seen.size >= 4, `four colours of streak, saw ${seen.size}`);
  burn.dispose();
});

test('the jump\'s glare shows only in the flash, and its star cloud only while the universe moves', () => {
  const burn = create({ outbound: true });
  const fields = burn.scene.getObjectByName('pe-burn-fields');
  const shown = (p) => {
    burn.frame(p, null);
    const lit = [];
    burn.scene.traverse((thing) => {
      if (thing.isSprite && thing.visible && thing.material.opacity > 0.5 && thing.position.x === 0 && thing.position.y === 0) lit.push('sprite');
      if (thing.isPoints && thing.material.transparent && thing.visible) lit.push('cloud');
    });
    return lit;
  };
  const peak = shown(STAGE.flash[1]);
  assert.ok(peak.includes('sprite'), 'the glare at the flash\'s peak');
  assert.ok(fields?.visible, 'orange and magenta spill accompany ignition');
  assert.ok(Math.max(...burn.scene.background.toArray()) < 0.4, 'the sky stays dark around the white flare');
  assert.ok(!shown(0).includes('sprite') && !shown(0).includes('cloud'), 'nothing before the burn');
  assert.ok(shown((STAGE.move[0] + STAGE.move[1]) / 2).includes('cloud'), 'the cloud while it moves');
  assert.ok(fields.visible, 'the fields persist during the burn');
  assert.ok(!shown(0.99).includes('cloud'), 'no cloud once it stops');
  assert.equal(fields.visible, false, 'the fields clear for arrival');
  burn.dispose();
});

test('the arrival crescent covers the night side in a single pass after the streaks stop', () => {
  const burn = create({ outbound: true });
  const face = burn.scene.getObjectByName('pe-arrival-disc');
  const streaks = burn.scene.getObjectByName('pe-burn-streaks');
  burn.frame(0.43, null);
  assert.ok(streaks.visible && !face.parent.visible);
  burn.frame(0.94, null);
  assert.ok(!streaks.visible && face.parent.visible);
  assert.deepEqual(face.parent.children, [face]);
  assert.equal(face.material.blending, THREE.NormalBlending);
  assert.ok(face.material.map && face.scale.x > 0);
  burn.frame(0.94, null, false);
  assert.equal(face.parent.visible, false);
  burn.dispose();
});

///////////////
// The built rooms as the judges probe them
///////////////

const STEP = 0.1;                                   // the probe grid, metres
const FLOOR_TOL = 0.05;                             // how far a drawn floor may lie from the plan's height
const NEAR = 0.1;                                   // the camera's near plane (main.js)
const CLEAR = NEAR + 0.05;                          // how far the eye must stay from any drawn face
const WALL_REACH = 0.9;                             // a wall must be drawn this far past where the feet stop
const EYE_HIGH = 1.6;                               // the eye walking, a little under the plan's 1.7

// A geometry in metre squares of its floor, so that a ray is tried against the few triangles near it
// and not against a whole room's, which is one mesh.
function pieces(geometry) {
  const { position } = geometry.attributes;
  const index = geometry.index;
  const count = index ? index.count : position.count;
  if (count < 600) return [geometry];
  const squares = new Map();
  for (let i = 0; i < count; i += 3) {
    const three = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
    const key = [position.getX(three[0]), position.getZ(three[0])].map(Math.floor).join();
    if (!squares.has(key)) squares.set(key, []);
    squares.get(key).push(...three);
  }
  return [...squares.values()].map((corners) => new THREE.BufferGeometry().setAttribute('position', position).setIndex(corners)).map((made) => {
    // its own box, not that of every corner it shares
    const box = new THREE.Box3();
    const at = new THREE.Vector3();
    for (const k of made.index.array) box.expandByPoint(at.fromBufferAttribute(position, k));
    made.computeBoundingBox = () => { made.boundingBox = box; };
    made.computeBoundingSphere = () => { made.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); };
    return made;
  });
}

// Every mesh of the rooms that is drawn solid, seen from both sides (a wall is as much a wall from
// behind). Glass, the portals and the light shafts are left out: they are not faces to stand against.
function solids() {
  const scene = new THREE.Scene();
  ship.interior.build(scene, {});
  scene.updateMatrixWorld(true);
  const out = [];
  scene.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.geometry?.attributes?.position) return;
    const m = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (!m || m.visible === false || (m.transparent && m.opacity < 0.5) || m.blending === THREE.AdditiveBlending || mesh.userData.outside) return;
    for (const geometry of pieces(mesh.geometry)) {
      const probe = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      probe.matrixWorld.copy(mesh.matrixWorld);
      geometry.computeBoundingBox();
      probe.box = geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
      probe.leaf = /door/i.test(`${mesh.parent?.name}${mesh.parent?.parent?.name}${mesh.name}`);
      probe.src = `${mesh.name || '-'}/${mesh.parent?.name || '-'}/${mesh.parent?.parent?.name || '-'}`;
      out.push(probe);
    }
  });
  return out;
}

// The solids a ray from `at` along `dir` could strike within `reach`: those whose box it meets.
const nearby = (solid, at, dir, reach) => {
  const ray = new THREE.Ray(at, dir);
  const hit = new THREE.Vector3();
  return solid.filter((mesh) => {
    const box = mesh.box.clone().expandByScalar(0.02);
    return box.containsPoint(at) || (ray.intersectBox(box, hit) && hit.distanceTo(at) <= reach);
  });
};

const inPoly = (points, x, z) => {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, zi] = points[i];
    const [xj, zj] = points[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
};
const rectPoly = (shape) => {
  const [x, z] = shape.at;
  const [hx, hz] = shape.half;
  return [[x - hx, z - hz], [x + hx, z - hz], [x + hx, z + hz], [x - hx, z + hz]];
};
const outline = (shape) => (shape.kind === 'poly' ? shape.points : rectPoly(shape));
const heightOf = (shape, x, z) => (shape.floor ? shape.floor(x, z) : shape.y);
// A block fences the feet when the floor under them is within its heights (world/cabin.js `fenced`):
// a shut door is open as written, and a rail over a tread stops only the feet on the tread.
const blocked = (area, x, z, y) => area.blocks.some((b) => {
  if (b.low === Infinity || y < (b.low ?? -Infinity) || y > (b.high ?? Infinity)) return false;
  return b.r !== undefined ? Math.hypot(x - b.at[0], z - b.at[1]) < b.r : Math.abs(x - b.at[0]) <= b.half[0] && Math.abs(z - b.at[1]) <= b.half[1];
});
// Where the feet may stand: on a shape, off its holes and every block, with the plan's height.
const standing = (area, x, z) => {
  for (const shape of area.shapes) {
    if (!inPoly(outline(shape), x, z)) continue;
    if ((shape.holes ?? []).some((hole) => inPoly(outline(hole), x, z))) continue;
    const y = heightOf(shape, x, z);
    if (blocked(area, x, z, y)) continue;
    return y;
  }
  return null;
};
// The cells of the 10 cm grid the feet can reach in an area from where the owner spawns in it: a
// gap among blocks that no stride enters (the gap of a seat, where the seated eye is) is not one.
const reach = (area) => {
  const key = (i, k) => `${i},${k}`;
  const cells = new Map();
  const at = (i, k) => {
    const x = i * STEP;
    const z = k * STEP;
    const y = standing(area, x, z);
    return y === null ? null : { x, z, y };
  };
  const [sx, , sz] = area.spawn.at;
  let start = null;
  for (let r = 0; r < 8 && !start; r += 1) {
    for (let i = Math.round(sx / STEP) - r; i <= Math.round(sx / STEP) + r && !start; i += 1) {
      for (let k = Math.round(sz / STEP) - r; k <= Math.round(sz / STEP) + r && !start; k += 1) if (at(i, k)) start = [i, k];
    }
  }
  assert.ok(start, `${area.id}: the owner spawns on the floor`);
  const queue = [start];
  cells.set(key(...start), at(...start));
  while (queue.length) {
    const [i, k] = queue.pop();
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = at(i + di, k + dk);
      if (next && !cells.has(key(i + di, k + dk)) && Math.abs(next.y - cells.get(key(i, k)).y) <= plan.climb + 1e-6) {
        cells.set(key(i + di, k + dk), next);
        queue.push([i + di, k + dk]);
      }
    }
  }
  return [...cells.values()];
};
const anywhere = (x, z, y) => plan.areas.some((area) => {
  const h = standing(area, x, z);
  return h !== null && Math.abs(h - y) < 0.35;
});

test('a ray straight down from half a metre over every 10 cm of the plan\'s floor, doorways and stair heads too, strikes a drawn floor within 5 cm of its height', () => {
  const solid = solids();
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  const gaps = [];
  let probes = 0;
  for (const area of plan.areas) {
    for (const cell of reach(area)) {
      if (area.shapes.some((shape) => shape.door && inPoly(outline(shape), cell.x, cell.z))) continue;      // under the stair's doors, drawn shut here; the strip is the feet's only while they are open
      // across a riser the plan's height changes within a hair of the tread's edge: either side's will do
      const wants = [cell.y, ...area.shapes.filter((shape) => shape.floor && inPoly(outline(shape), cell.x, cell.z)).flatMap((shape) => [shape.floor(cell.x, cell.z - 0.03), shape.floor(cell.x, cell.z + 0.03)])];
      const at = new THREE.Vector3(cell.x, cell.y + 0.5, cell.z);
      ray.set(at, down);
      const hit = ray.intersectObjects(nearby(solid.filter((entry) => !entry.leaf), at, down, 3), false)[0];
      probes += 1;
      if (!hit || !wants.some((want) => Math.abs(hit.point.y - want) <= FLOOR_TOL)) gaps.push(`${area.id} ${cell.x.toFixed(2)}, ${cell.z.toFixed(2)}: floor ${cell.y.toFixed(2)}, drawn ${hit ? `${hit.point.y.toFixed(2)} by ${hit.object.src}` : 'none'}`);
    }
  }
  if (process.env.PROBE_DUMP) writeFileSync(`${process.env.PROBE_DUMP}.floor.json`, JSON.stringify(gaps));
  assert.ok(probes > 2000, `the grid covers the plan (${probes} probes)`);
  assert.deepEqual(gaps.slice(0, 40), [], `${gaps.length} gaps in the floor`);
});

// The walk's own look at the feet against what is drawn (its through), which reads this checkout through LANE.
process.env.LANE ??= fileURLToPath(new URL('../../../', import.meta.url));
const { through, BODY } = await import('../../../.claude/walks/w-planetexpress.mjs');

// 2026-12-31: the blue room's floor ran to 0.17 m from what is drawn on its console wall, 8 cm nearer than a
// body's half width. The walk keeps to the middle of the way before that wall and found it only in a run slow
// enough to swing wide of a corner, as far as the floor's edge.
test("a body standing anywhere on the blue room's floor, along its edge too, is in nothing drawn in the room", () => {
  const lounge = plan.areas.find((area) => area.id === 'lounge');
  const own = outline(lounge.shapes[0]);            // the room's own floor: the strip through its doorway lies between the jambs
  const feet = reach(lounge).filter((cell) => inPoly(own, cell.x, cell.z)).map((cell) => [cell.x, cell.z]);
  // and its edge, walked in 10 cm steps a centimetre in from it
  let edge = 0;
  own.forEach(([ax, az], i) => {
    const [bx, bz] = own[(i + 1) % own.length];
    const length = Math.hypot(bx - ax, bz - az);
    let [nx, nz] = [(bz - az) / length, -(bx - ax) / length];
    if (!inPoly(own, (ax + bx) / 2 + nx * 0.02, (az + bz) / 2 + nz * 0.02)) [nx, nz] = [-nx, -nz];
    for (let d = 0; d <= length; d += STEP) {
      const [x, z] = [ax + ((bx - ax) * d) / length + nx * 0.01, az + ((bz - az) * d) / length + nz * 0.01];
      if (standing(lounge, x, z) === null) continue;
      feet.push([x, z]);
      edge += 1;
    }
  });
  const met = through(feet);
  assert.ok(met.steps > 1000 && edge > 100, `the grid covers the floor (${met.steps} places, ${edge} of them along its edge)`);
  assert.deepEqual(met.hits.slice(0, 12), [], `${met.hits.length} places where a body ${BODY.r} m round is in something drawn, the nearest ${met.near} m off`);
});

test('walking at every wall and doorway jamb of the plan, the eye stops clear of any drawn face and the feet stop before undrawn space', () => {
  const solid = solids();
  const ray = new THREE.Raycaster();
  const faults = [];
  const detail = [];
  let probes = 0;
  const aim = (x, y, z, dx, dz) => {
    const at = new THREE.Vector3(x, y, z);
    const dir = new THREE.Vector3(dx, 0, dz);
    ray.set(at, dir);
    return ray.intersectObjects(nearby(solid, at, dir, 3), false)[0]?.distance ?? Infinity;
  };
  for (const area of plan.areas) {
    for (const [si, shape] of area.shapes.entries()) {
      if (shape.door || shape.fixed) continue;
      if (plan.areas.some((other) => other !== area && other.shapes.includes(shape))) continue;      // the strip through a doorway, given to both its rooms: its sides are the way through
      const box = outline(shape);
      // each edge of the floor, and each hole, walked along in 10 cm steps: the walker leaves at the edge's outward side
      const loops = [{ pts: box, out: 1 }, ...(shape.holes ?? []).map((hole) => ({ pts: outline(hole), out: -1 }))];
      for (const [li, { pts, out }] of loops.entries()) {
        for (let i = 0; i < pts.length; i += 1) {
          const [ax, az] = pts[i];
          const [bx, bz] = pts[(i + 1) % pts.length];
          const length = Math.hypot(bx - ax, bz - az);
          if (length < 1e-6) continue;
          let nx = (bz - az) / length;
          let nz = -(bx - ax) / length;
          if (!inPoly(pts, (ax + bx) / 2 - nx * 0.02, (az + bz) / 2 - nz * 0.02)) { nx = -nx; nz = -nz; }
          nx *= out;
          nz *= out;
          for (let d = 0; d <= length; d += STEP) {
            const x = ax + ((bx - ax) * d) / length - nx * 0.01 * out;
            const z = az + ((bz - az) * d) / length - nz * 0.01 * out;
            const y = standing(area, x - nx * 0.05, z - nz * 0.05);
            if (y === null) continue;
            if ([0, -0.3, 0.3].some((s) => anywhere(x + nx * 0.25 - nz * s, z + nz * 0.25 + nx * s, y))) continue;   // a doorway or an edge that goes on into another area, or the hand's breadth beside one
            if ([0.03, 0.06, 0.09, 0.12, 0.2, 0.3].some((d) => blocked(area, x + nx * d, z + nz * d, y))) continue;   // a rail or a fitting stops the feet first
            probes += 1;
            const eye = aim(x, y + EYE_HIGH, z, nx, nz);
            const body = Math.min(...[0.05, 0.1, 0.15, 0.3, 0.6, 0.77, 1, 1.15, 1.3, 1.45].map((up) => aim(x, y + up, z, nx, nz)));
            if (eye < CLEAR) { faults.push(`${area.id} ${x.toFixed(2)}, ${z.toFixed(2)}: a face ${eye.toFixed(2)} m from the eye`); detail.push({ area: area.id, si, li, i, x, z, eye, d: eye, kind: 'near' }); }
            else if (out > 0 && shape.sill === undefined && ![0.2, 0.4, 0.6, 0.8, 1.0].some((d) => blocked(area, x + nx * d, z + nz * d, y)) && eye > WALL_REACH && body > WALL_REACH) { faults.push(`${area.id} ${x.toFixed(2)}, ${z.toFixed(2)}: nothing drawn within ${WALL_REACH} m past the feet`); detail.push({ area: area.id, si, li, i, x, z, d: Infinity, kind: 'void' }); }
          }
        }
      }
    }
  }
  if (process.env.PROBE_DUMP) writeFileSync(`${process.env.PROBE_DUMP}.wall.json`, JSON.stringify(detail));
  assert.ok(probes > 500, `the walls are covered (${probes} probes)`);
  assert.deepEqual(faults.slice(0, 40), [], `${faults.length} faults at the walls`);
});

test('every area of the plan can be walked to on foot from the stair\'s doors, the stair\'s head and the hold\'s stripe included', async () => {
  const { standAt } = await import('../../floorplan.js');
  const STEP = 0.05;
  const key = (x, z, y) => `${Math.round(x / STEP)},${Math.round(z / STEP)},${Math.round(y * 20)}`;
  const start = P.inRoom('hold', [0, 0, 5]);
  const seen = new Map([[key(start[0], start[2], start[1]), start]]);
  const queue = [start];
  // The companionway is climbed by its ladder: its head is reached from its foot.
  const { from, at: top } = P.LADDER.up;
  const perArea = new Map();
  while (queue.length) {
    const [x, y, z] = queue.pop();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx * STEP;
      const nz = z + dz * STEP;
      const at = standAt(plan, nx, nz, y, true);
      if (!at) continue;
      const k = key(nx, nz, at.y);
      if (seen.has(k)) continue;
      seen.set(k, [nx, at.y, nz]);
      perArea.set(at.area, (perArea.get(at.area) ?? 0) + 1);
      queue.push([nx, at.y, nz]);
      if (at.y < -1 && Math.hypot(nx - from[0], nz - from[2]) < STEP && !seen.has(key(top[0], top[2], top[1]))) {
        seen.set(key(top[0], top[2], top[1]), top);
        queue.push([...top]);
      }
    }
  }
  const missed = plan.areas.map((area) => area.id).filter((id) => (perArea.get(id) ?? 0) < 20);
  assert.deepEqual(missed, [], `areas the feet cannot reach from the hold: ${missed.join(', ')}`);
  for (const [name, [x, y, z]] of Object.entries({ helm: P.HELM.stand, bench: P.COUCH.stand, ...Object.fromEntries(P.CREW.map(({ id, stand }) => [id, stand])), ladder: P.LADDER.down.from })) {
    assert.ok([...seen.values()].some(([a, b, c]) => Math.hypot(a - x, b - y, c - z) < 2 * STEP), `${name} at ${x}, ${z} is reachable`);
  }
});

test('the berth cradle pitches the ship after stowing the stair and the ship lands level', async () => {
  const { buildShip, leaveGround, setGear, stanceOf } = await import('../index.js');
  const craft = buildShip('planetexpress');
  const parts = craft.userData.parts;
  const berth = new THREE.Group();
  berth.add(craft);
  const [ground] = stanceOf(craft).ground;
  assert.ok(ground, 'there is ground equipment on the berth');
  leaveGround(craft, berth);
  assert.equal(ground.object.parent, berth);

  const launch = ship.interior.flight.hangar;
  launch(parts, 0, { state: 'winding', progress: 0.2 });
  assert.ok(Math.abs(parts.frame.rotation.x) < 1e-6);
  craft.position.y = 0.28;
  launch(parts, 1, { state: 'winding', progress: 0.95 });
  assert.ok(Math.abs(parts.frame.rotation.x + 50 * Math.PI / 180) < 1e-6);
  const pivot = parts.frame.localToWorld(new THREE.Vector3(...P.PIVOT));
  assert.ok(Math.abs(pivot.y) < 1e-6, 'the airframe stays on the berth pivot through ignition');
  assert.equal(parts.stair.visible, false);
  assert.ok(parts.door.every((leaf) => Math.abs(leaf.position.x) === P.DOOR.half / 2));

  launch(parts, 1, { state: 'lifting', progress: 0.2 });
  assert.ok(parts.frame.rotation.x < -0.8, 'hold the pitch through release');
  launch(parts, 1, { state: 'lifting', progress: 1 });
  assert.ok(Math.abs(parts.frame.rotation.x) < 1e-6);
  setGear(craft, 0.5);
  launch(parts, 0.2, { state: 'landing', progress: 0.5 });
  assert.ok(Math.abs(parts.frame.rotation.x) < 1e-6, 'land level');
  setGear(craft, 0);
  launch(parts, 0, { state: 'docked' });
  assert.equal(parts.stair.visible, true);
  assert.equal(ground.object.parent, berth, 'the equipment stayed on the berth throughout the sortie');
});

test('the top bubble hatch is open on the berth and shuts before the hull tips', async () => {
  const { buildShip, setGear } = await import('../index.js');
  const craft = buildShip('planetexpress');
  const { parts } = craft.userData;
  assert.ok(parts.hatch.rotation.x < -Math.PI / 3);
  ship.interior.flight.hangar(parts, 0, { state: 'winding', progress: 0.25 });
  assert.ok(Math.abs(parts.hatch.rotation.x) < 1e-6);
  assert.ok(Math.abs(parts.frame.rotation.x) < 1e-6);
  setGear(craft, 1);
  assert.ok(Math.abs(parts.hatch.rotation.x) < 1e-6);
  setGear(craft, 0);
  ship.interior.flight.hangar(parts, 0, { state: 'docked' });
  assert.ok(parts.hatch.rotation.x < -Math.PI / 3);
});

// The engine's light, the shaft's lining and the portholes' glass are laid on the model: each where its
// part of the model is, whatever round of the hull is in the file.
test('a burn disc and a plume stand in each of the hull\'s twenty nozzles, and the pilot light in the topmost', async () => {
  const { buildShip } = await import('../index.js');
  const { parts } = buildShip('planetexpress').userData;
  const [x, y] = [0, 1].map((axis) => Array.from({ length: parts.burn.geometry.attributes.position.count }, (_, i) => parts.burn.geometry.attributes.position.getComponent(i, axis)));
  const centres = [[0.0019, 3.5361], [0.118, 3.9933], [-0.3155, 3.8631], [0.0021, 4.4895], [-0.2062, 2.8602], [0.8539, 3.6353]];   // from the model's survey: the middle one, two of the inner ring, three of the outer
  for (const [cx, cy] of centres) {
    const near = x.map((v, i) => Math.hypot(v - cx, y[i] - cy)).filter((d) => d < 0.17);
    assert.ok(near.length >= 24 && Math.min(...near) < 0.02, `a disc in the nozzle at ${cx}, ${cy}`);
  }
  const { position } = parts.pilot.children[0];
  assert.ok(Math.hypot(position.x, position.y - 4.4895) < 0.03, `the pilot light at ${position.x}, ${position.y}`);
});

test('nothing of the lit shaft hangs below the hull round the stair, and in flight the belly\'s leaves close it flush', async () => {
  const { buildShip, setGear } = await import('../index.js');
  const { SLOT, lipAt, skinAt, sagAt } = await import('./shape.js');
  const craft = buildShip('planetexpress');
  const { parts } = craft.userData;
  craft.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const under = (objects, x, z) => {
    ray.set(new THREE.Vector3(x, 0, z), new THREE.Vector3(0, 1, 0));
    return ray.intersectObjects(objects, true)[0]?.point.y ?? null;
  };
  const skin = [];
  craft.traverse((part) => { if (part.userData.surface?.node === 'body') skin.push(part); });
  for (const z of SLOT.z.slice(1, -1)) for (const side of [-1, 1]) {
    assert.ok(Math.abs(under(skin, side * 0.7, z) - lipAt(z)) < 0.02, `the slot's edge at ${side * 0.7}, ${z}`);
    assert.ok(Math.abs(under(skin, side * 0.74, z) - skinAt(z)) < 0.02, `the skin at ${side * 0.74}, ${z}`);
    const foot = under([parts.lining], side * (P.SHAFT.half - 0.001), z);
    assert.ok(foot === null || foot >= lipAt(z), `the shaft's wall ends inside the hull at ${side}, ${z}`);
  }
  // Up the stair, the doors at its head are the first thing met, from sill to header and jamb to jamb, and
  // with them apart nothing of the hull stands across the doorway.
  const ahead = (objects, x, y) => {
    ray.set(new THREE.Vector3(x, y, 6.9), new THREE.Vector3(0, 0, -1));
    return ray.intersectObjects(objects, true)[0];
  };
  const { DOOR, LOW } = P;
  for (const x of [-0.55, -0.3, -0.05, 0.05, 0.3, 0.55]) for (const y of [LOW + 0.1, LOW + 1, LOW + 1.85]) {
    const hit = ahead([...parts.door, ...skin], x, y);
    assert.ok(hit && hit.point.z > DOOR.z - 0.05 && !skin.includes(hit.object), `the door is seen at ${x}, ${y}`);
    const beyond = ahead(skin, x, y);
    assert.ok(!beyond || beyond.point.z < DOOR.z - 0.3, `no hull across the doorway at ${x}, ${y}`);
  }
  for (const z of [5.6, 6.5, 7.5]) for (const x of [-0.6, 0, 0.6]) {
    ray.set(new THREE.Vector3(x, P.LOW + 1, z), new THREE.Vector3(0, 1, 0));
    const over = ray.intersectObjects(skin, true)[0];
    assert.ok(!over || over.point.y > P.SHAFT.top, `no hull under the shaft's ceiling at ${x}, ${z}`);
  }
  assert.ok(parts.leaves.every((leaf) => !leaf.visible) && parts.lining.visible, 'on the berth the leaves are out of the shaft');
  setGear(craft, 1);
  craft.updateMatrixWorld(true);
  assert.ok(parts.leaves.every((leaf) => leaf.visible) && !parts.lining.visible, 'in flight nothing of the shaft is left under them');
  for (const z of SLOT.z.slice(1, -1)) for (const x of [-0.6, -0.1, 0.1, 0.6]) {
    const y = under(parts.leaves, x, z);
    assert.ok(y !== null && y <= skinAt(z) && y >= skinAt(z) - sagAt(z), `the slot closed at ${x}, ${z} (${y})`);
  }
  // and flush with the belly it was cut in, just aft of it and just forward, all across
  for (const x of [-0.6, 0, 0.6]) for (const [inside, beyond] of [[5.32, 5.24], [7.95, 8.02]]) {
    const [leaf, belly] = [under(parts.leaves, x, inside), under(skin, x, beyond)];
    assert.ok(Math.abs(leaf - belly) < 0.04, `a step at the slot's end at ${x}, ${beyond} (${leaf}, ${belly})`);
  }
});

// The show draws the hull in flat tones: no seams, no rivets, none of the mesh's faces to be told apart.
test('the skin is drawn smooth, in its flat tones alone', async () => {
  const { buildShip } = await import('../index.js');
  const seen = new Set();
  buildShip('planetexpress').getObjectByName('pe-hull-body').traverse(({ material, userData }) => {
    const { paint } = userData.surface ?? {};
    if (!['hull', 'belly', 'fin', 'stripe', 'stripe_under'].includes(paint)) return;
    seen.add(paint);
    assert.ok(material.isMeshBasicMaterial, `${paint} is lit by nothing`);
    assert.equal(material.vertexColors, false, `${paint} carries no shade of the mesh's corners`);
    assert.match(material.customProgramCacheKey(), /^pe-paint,1,/, `${paint} takes no step where a face turns`);
  });
  assert.equal(seen.size, 5);
});

// The side doors: a green leaf with a shorter cream plate over it, its window in the plate. Inside the plate's
// own edge the leaf is nowhere what is seen: the plate lies over it all the way, either side of the window too.
test('the side doors\' leaf nowhere shows through the cream plate over it', async () => {
  const { buildShip } = await import('../index.js');
  const craft = buildShip('planetexpress');
  craft.updateMatrixWorld(true);
  const parts = [];
  craft.getObjectByName('pe-hull-body').traverseVisible((part) => part.isMesh && part.userData.surface?.paint && parts.push(part));
  const ray = new THREE.Raycaster();
  let plate = 0;
  for (const side of [-1, 1]) {
    for (let y = 4.75; y <= 5.5001; y += 0.05) for (let z = -0.45; z <= 0.0501; z += 0.05) {
      ray.set(new THREE.Vector3(side * 4, y + 0.4, z), new THREE.Vector3(-side, -0.25, 0).normalize());
      const paint = ray.intersectObjects(parts, false)[0]?.object.userData.surface.paint;
      assert.notEqual(paint, 'door', `the leaf shows through the plate at ${side}, ${y.toFixed(2)}, ${z.toFixed(2)}`);
      if (paint === 'cream') plate += 1;
    }
  }
  assert.ok(plate > 200, `the plate is what is seen there (${plate} of 352 looks)`);
});

test('from outside, every porthole shows its own glass across, no skin before it', async () => {
  const { buildShip } = await import('../index.js');
  const craft = buildShip('planetexpress');
  craft.updateMatrixWorld(true);
  const body = craft.getObjectByName('pe-hull-body');
  const ray = new THREE.Raycaster();
  P.PORTS.at.forEach((_, i) => {
    for (const side of [-1, 1]) {
      const at = new THREE.Vector3(...P.portAt(i, side));
      const out = new THREE.Vector3(at.x, at.y - P.stripeY(at.z), 0).normalize();
      for (const off of [-0.15, 0, 0.15]) {
        const from = at.clone().addScaledVector(out, 1).add(new THREE.Vector3(0, 0, 1).cross(out).multiplyScalar(off));
        ray.set(from, out.clone().negate());
        assert.equal(ray.intersectObject(body, true)[0]?.object.userData.surface?.paint, 'glass', `port ${i}, ${side}, ${off}`);
      }
    }
  });
});

test('the powered nozzles still emit a compact plume at cruise', async () => {
  const { buildShip, setGear } = await import('../index.js');
  const craft = buildShip('planetexpress');
  const { parts } = craft.userData;
  assert.equal(parts.plumes.visible, false);
  assert.equal(parts.pilot.visible, true);
  setGear(craft, 1);
  assert.equal(parts.pilot.visible, false);
  assert.equal(parts.plumes.visible, true);
  assert.ok(parts.plumes.scale.z > 0.1 && parts.plumes.scale.z < 0.6);
  assert.ok(parts.burn.material.color.b > parts.face.emissive.b);
});

test('the galley\'s window keeps the live outside material through flight', async () => {
  const { createWindows } = await import('../../outside.js');
  const scene = new THREE.Scene();
  const room = ship.interior.build(scene);
  const panes = scene.getObjectByName('pe-galley-ports').children;
  assert.equal(panes.length, 2, 'the window\'s two lights');
  assert.ok(panes.every((pane) => pane.userData.outside === 'window'));
  const windows = createWindows(scene);
  const glass = panes.map((pane) => pane.material);
  parts.galley.idle(1, room.galley, { zone: 'galley', outside: 'orbit' });
  assert.ok(panes.every((pane, i) => pane.material === glass[i]));
  windows.dispose();
});

// Each opening the models leave in a wall to the outside has its live window: the hall's three
// portholes, the galley's two lights and the bridge's great window. From in the room a ray out
// through the middle of each strikes the glass before anything else.
test('every window of the rooms is a live one, with nothing drawn in front of it', () => {
  const scene = new THREE.Scene();
  ship.interior.build(scene);
  scene.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const middle = (pane) => new THREE.Box3().setFromObject(pane).getCenter(new THREE.Vector3());
  const seen = (zone, from, pane, to) => {
    const at = new THREE.Vector3(...from);
    ray.set(at, to.clone().sub(at).normalize());
    return ray.intersectObject(scene.getObjectByName(`zone:${zone}`), true)[0]?.object === pane;
  };
  const hall = scene.getObjectByName('pe-hall-ports').children;
  assert.equal(hall.length, 3);
  for (const pane of hall) {
    const to = middle(pane);
    assert.ok(seen('corridor', [-1.5, 1.6, to.z], pane, to), `the hall's at z ${to.z.toFixed(1)}`);
  }
  const galley = scene.getObjectByName('pe-galley-ports').children;
  for (const pane of galley) assert.ok(seen('galley', P.inRoom('galley', [1.6, 1.65, 5.2]), pane, middle(pane)), 'the galley\'s');
  const great = scene.getObjectByName('pe-window');
  assert.ok(seen('bridge', P.HELM.eye, great, new THREE.Vector3(...P.HELM.look)), 'the bridge\'s, from the captain\'s chair');
  for (const pane of [...hall, ...galley, great]) assert.equal(pane.userData.outside, 'window');
});

// The windows look out from the hull's own, not from where the rooms' stand (lookout.js).
test('each room\'s windows look out from a window of the hull', async () => {
  const { hullFromRoom } = await import('./lookout.js');
  const at = (name, point) => new THREE.Vector3(...point).applyMatrix4(hullFromRoom(P.LOOKOUTS[name]));
  const off = (a, b) => a.distanceTo(new THREE.Vector3(...b));
  const [aft, middle, fore] = P.LAYOUT.hall.ports.map((port) => at('pe-hall-ports', port));
  assert.ok(off(middle, P.portAt(1, -1)) < 1e-6, 'the hall\'s middle porthole is the hull\'s second');
  assert.ok(fore.z > P.PORTS.z[0] && fore.z < P.WIN.head, 'the forward one between the row and the strip on the nose');
  assert.ok(Math.abs(aft.z + 0.183) < 0.1, 'the after one abreast of the light in the side door');
  const eye = at('pe-window', P.HELM.eye);
  assert.ok(P.within(eye.toArray()), 'the captain\'s eye is inside the hull');
  assert.ok(eye.z < P.WIN.head && eye.z > P.WIN.head - 3, 'and just behind the strip on the nose');
  assert.ok(P.within(at('pe-galley-ports', P.inRoom('galley', [0, 1.2, 1.1])).toArray()), 'the galley\'s table too');
});

test('a window\'s picture is cut off at the window, whole beyond it and only as large as the window', async () => {
  const { fitLens } = await import('./lookout.js');
  const camera = new THREE.PerspectiveCamera(60, 2, 0.1, 100);
  camera.updateMatrixWorld(true);
  const eye = new THREE.PerspectiveCamera();
  const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, -5));
  const lens = { near: 0.1, far: 4000, rect: [50, 25, 100, 50], w: 200, h: 100 };
  const drawn = (point) => new THREE.Vector3(...point).applyMatrix4(eye.projectionMatrix);
  fitLens(eye, camera, { ...lens, plane });
  assert.ok(drawn([0, 0, -4.9]).z < -1, 'before the window: not drawn');
  for (const far of [-5.1, -60, -3000]) assert.ok(Math.abs(drawn([0, 0, far]).z) <= 1, `${-far} m off: drawn`);
  const whole = new THREE.Vector3(1, 0.5, -10).applyMatrix4(camera.projectionMatrix);
  const part = drawn([1, 0.5, -10]);
  assert.ok(Math.abs(part.x - 2 * whole.x) < 1e-6 && Math.abs(part.y - 2 * whole.y) < 1e-6, 'the middle half of the view, twice as large');
  // With the eye past the plane, as in the captain's chair, nothing but the near distance cuts it.
  fitLens(eye, camera, { ...lens, plane: plane.clone().setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, 1)) });
  assert.ok(Math.abs(drawn([0, 0, -0.2]).z) <= 1);
});

test('the windows in view are drawn once a frame, without the hull, and put back after', () => {
  const scene = new THREE.Scene();
  ship.interior.build(scene, {});
  scene.updateMatrixWorld(true);
  const craft = new THREE.Group();
  craft.userData.hull = new THREE.Group();
  const outside = { scene: new THREE.Scene().add(craft), craft };
  const view = new THREE.PerspectiveCamera(60, 1.6, 0.05, 100);
  const pictures = [];
  let into = null;
  const renderer = {
    getDrawingBufferSize: (size) => size.set(160, 100),
    getRenderTarget: () => into,
    setRenderTarget: (target) => { into = target; },
    clear() {},
    render: (drawn, eye) => pictures.push({ drawn, hull: craft.userData.hull.visible, at: new THREE.Vector3().setFromMatrixPosition(eye.matrixWorld) }),
  };
  const look = (from, to) => {
    pictures.length = 0;
    view.position.set(...from);
    view.lookAt(...to);
    view.updateMatrixWorld(true);
    return ship.interior.prepareWindows(outside, { renderer, view });
  };
  const ports = scene.getObjectByName('pe-hall-ports').children;
  const putBack = look([-1, 1.7, 7], P.LAYOUT.hall.ports[1]);
  assert.equal(pictures.length, 1, 'the portholes and nothing else');
  assert.equal(pictures[0].drawn, outside.scene);
  assert.equal(pictures[0].hull, false);
  assert.ok(P.within(pictures[0].at.toArray()), 'from inside the hull');
  assert.equal(into, null);
  assert.equal(craft.userData.hull.visible, true);
  assert.ok(ports.every((pane) => !pane.visible), 'left out of the shared drawing');
  putBack();
  assert.ok(ports.every((pane) => pane.visible));
  look([-1, 1.7, 7], [3, 1.7, 7])();
  assert.equal(pictures.length, 0, 'nothing with the back to them');
});

// The portholes' glass lies across the bore: nowhere does it stand out into the hall past the rim.
test('the hall\'s round glass stays behind its rims', () => {
  const scene = new THREE.Scene();
  ship.interior.build(scene, {});
  scene.updateMatrixWorld(true);
  const wall = scene.getObjectByName('model:hall');
  const ray = new THREE.Raycaster();
  for (const pane of scene.getObjectByName('pe-hall-ports').children) {
    const { position } = pane.geometry.attributes;
    for (let i = position.count / 2; i < position.count; i += 4) {
      const edge = new THREE.Vector3().fromBufferAttribute(position, i);
      ray.set(edge.clone().add(new THREE.Vector3(0.6, 0, 0)), new THREE.Vector3(-1, 0, 0));
      const [hit] = ray.intersectObject(wall, true);
      assert.ok(hit && hit.distance < 0.6, `the rim covers the glass's edge at ${edge.toArray().map((v) => v.toFixed(2))}`);
    }
  }
});

// No door block in the plan stands where no door drives it: each is one a door's idle shuts and opens.
test('every door block of the plan is driven by a door the rooms build', () => {
  const room = ship.interior.build(new THREE.Scene(), {});
  const driven = new Set();
  const seen = new Set();
  const look = (value, depth) => {
    if (!value || typeof value !== 'object' || value.isObject3D || value.isMaterial || value.isBufferGeometry || seen.has(value) || depth > 4) return;
    seen.add(value);
    if ('ajar' in value && value.block) driven.add(value.block);
    for (const next of Array.isArray(value) ? value : Object.values(value)) look(next, depth + 1);
  };
  look(room, 0);
  const stray = Object.entries(P.DOOR_BLOCKS).filter(([, block]) => !driven.has(block)).map(([id]) => id);
  assert.deepEqual(stray, [], 'no blocker without its door');
  assert.equal(room.bridge.door.block, P.DOOR_BLOCKS.bridge, 'the bridge door drives the bridge\'s');
});

// Test the actual camera and drawn instruments together.
test('both seated crew see out through the glass and can read their own instruments', () => {
  const scene = new THREE.Scene();
  ship.interior.build(scene, {});
  scene.updateMatrixWorld(true);
  const bridge = scene.getObjectByName('zone:bridge');
  const ray = new THREE.Raycaster();
  for (const [side, part] of [['port', 'screen_radar'], ['stbd', 'pe-status']]) {
    const { seat } = ship.interior.controls.find((c) => c.id === `bridge-seat-${side}`);
    const from = new THREE.Vector3(...seat.eye);
    const first = (to) => {
      ray.set(from, to.sub(from).normalize());
      const hit = ray.intersectObject(bridge, true).find(({ object }) => object.isMesh && object.material.visible && object.name !== 'pe-radar-sweep')?.object;
      return [hit?.name, hit?.parent?.name];
    };
    assert.ok(first(new THREE.Vector3(seat.eye[0], seat.eye[1] + 0.4, seat.eye[2] + 4)).includes('pe-window'), `${side}: out over the console`);
    const display = new THREE.Box3().setFromObject(scene.getObjectByName(part)).getCenter(new THREE.Vector3());
    assert.ok(first(display).includes(part), `${side}: ${first(display)}`);
  }
});

test('both furnaces\' slots burn up with the drive, the valve turns and the pilot light stands taller when it is turned up', () => {
  const scene = new THREE.Scene();
  const room = ship.interior.build(scene, {});
  const { engine } = room;
  const slots = [];
  scene.getObjectByName('zone:engine').traverse((part) => { if (part.material === engine.slots) slots.push(...part.geometry.attributes.position.array.filter((_, i) => i % 3 === 0)); });
  assert.ok(slots.some((x) => x > 1) && slots.some((x) => x < -1), 'one paint for the slots of both');
  const frame = (t, phase) => parts.engine.idle(t, engine, { zone: 'engine', phase, flight: 1 });
  frame(1, 'docked');
  const [cold, rest] = [engine.slots.color.g, engine.flame.scale.y];
  frame(1.01, 'lift');
  assert.ok(engine.slots.color.g > cold, 'brighter as she lifts');
  const turn = (id) => ship.interior.controls.find((c) => c.id === id).move(0.5, room);
  turn('engine-valve');
  turn('engine-pilot');
  assert.ok(Math.abs(engine.wheel.rotation.x) > 3);
  frame(1.02, 'docked');
  assert.ok(engine.flame.scale.y > rest + 0.5);
});

// The models stand still in the room's own metres: what moves is turned about its own hinge.
test('the helm\'s levers and the hammocks move about their pivots and come back to rest', () => {
  const room = ship.interior.build(new THREE.Scene(), {});
  const { levers, lever } = room.helm;
  const where = ({ node, pivot }) => new THREE.Vector3(...pivot).applyEuler(node.rotation).add(node.position).toArray();
  const throttle = ship.interior.controls.find((c) => c.id === 'bridge-throttle');
  const before = levers.map(({ node }) => node.rotation.x);
  throttle.move(1, room);
  assert.ok(lever.pushed > 0 && levers.every(({ node }, i) => node.rotation.x > before[i]), 'pushed, they lean forward');
  for (const one of levers) where(one).forEach((v, k) => assert.ok(Math.abs(v - one.pivot[k]) < 1e-9, one.node.name));
  parts.quarters.idle(1, room.quarters, { zone: 'quarters', shake: 1 });
  for (const one of room.quarters.hammocks) where(one).forEach((v, k) => assert.ok(Math.abs(v - one.pivot[k]) < 1e-9, one.node.name));
});

test('the game monitor follows the board through a deal, a final lap and a reset', () => {
  const scene = new THREE.Scene();
  const room = ship.interior.build(scene, {});
  const control = ship.interior.controls.find((c) => c.id === 'lounge-tv');
  const glass = scene.getObjectByName('pe-game-monitor');
  const board = scene.getObjectByName('lounge-game-board');
  const blue = glass.material;
  assert.ok(blue.color.b > blue.color.r && !blue.map, 'the model\'s blue screen');
  for (const count of [1, 2, 3]) {
    control.move(1, room, { count });
    assert.equal(room.lounge.tv.channel, count % 3);
    assert.equal(glass.material === (count === 3 ? blue : board.material), true);
  }
});

test('the underside shows a green trapezoid with a continuous dark joint inside its rim (12)', async () => {
  const { buildShip, setGear } = await import('../index.js');
  const craft = buildShip('planetexpress');
  setGear(craft, 1);
  craft.updateMatrixWorld(true);
  const body = craft.getObjectByName('pe-hull-body');
  const ray = new THREE.Raycaster();
  const below = (x, z) => {
    ray.set(new THREE.Vector3(x, 0, z), new THREE.Vector3(0, 1, 0));
    return ray.intersectObject(body, true)[0]?.object.userData.surface?.paint;
  };
  for (const z of [-1, 0, 1, 2, 3]) {
    assert.equal(below(0, z), 'bay', `skin covers the panel at ${z}`);
    for (const side of [-1, 1]) {
      const edge = Array.from({ length: 41 }, (_, k) => below(side * (0.65 + k * 0.02), z));
      assert.ok(edge.includes('dark'), `missing side seam at ${side}, ${z}`);
      assert.ok(!edge.includes('cream'), 'the raised surround shows through');
    }
  }
});

// The ship stands as the show has it (05, 06): on one curved ski forward and a foot pad under the heel of each lower fin.
// The ski comes down with the stair over it, on the same hinge, and nothing else is let down.
test('landed, the ship stands on its ski and its two foot pads, the fins clear of the deck, and has no other leg', async () => {
  const { buildShip, setGear } = await import('../index.js');
  const { SKI, TIPS, PADS, PAD } = await import('./shape.js');
  const craft = buildShip('planetexpress');
  const { parts } = craft.userData;
  craft.updateMatrixWorld(true);
  assert.deepEqual(parts.gear.map(({ name }) => name), ['leg:stair', 'leg:lips']);
  const [stair, ski] = parts.gear;
  const point = new THREE.Vector3();
  const down = (root, under) => {                   // the corners of what is drawn that lie under a height
    const found = [];
    root.traverseVisible((part) => {
      const position = part.isMesh && part.geometry.attributes.position;
      for (let i = 0; i < (position?.count ?? 0); i += 1) if (part.localToWorld(point.fromBufferAttribute(position, i)).y < under) found.push(point.toArray());
    });
    return found;
  };
  const sole = down(ski, 0.002);
  assert.ok(sole.every(([, y]) => y > -0.002), 'the ski is not sunk in the deck');
  for (const [axis, low, high] of [[0, -SKI.half, SKI.half], [2, SKI.z0, SKI.z1]]) {
    const along = sole.map((at) => at[axis]);
    assert.ok(Math.abs(Math.min(...along) - low) < 0.01 && Math.abs(Math.max(...along) - high) < 0.01, 'the whole sole bears');
  }
  // The pads: each a round sole flat on the deck where the plan has it, going up into the fin over it.
  const { feet } = parts;
  assert.equal(feet.name, 'leg:feet');
  const soles = down(feet, 0.002);
  assert.ok(soles.length > 20 && soles.every(([, y]) => y > -0.002), 'the pads are not sunk in the deck');
  for (const [x, z] of PADS) {
    const mine = soles.filter((at) => Math.sign(at[0]) === Math.sign(x));
    const far = mine.map((at) => Math.hypot(at[0] - x, at[2] - z));
    assert.ok(Math.abs(Math.max(...far) - PAD.r) < 0.02, `the sole at ${x}, ${z} is ${PAD.r} m in radius (${Math.max(...far).toFixed(3)})`);
  }
  const tall = new THREE.Box3().setFromObject(feet);
  assert.ok(Math.abs(tall.max.y - PAD.top) < 0.02, `the pads go up to ${PAD.top} (${tall.max.y.toFixed(3)})`);
  // The hull itself: aft of the ski nothing of it within 25 cm of the deck, its lowest the fins' lower edges,
  // and the red tips where the plan has them.
  const body = craft.getObjectByName('pe-hull-body');
  const hullOnly = (under) => { const found = []; body.traverseVisible((part) => { let up = part; while (up && up !== body) { if (up === feet) return; up = up.parent; } const position = part.isMesh && part.geometry.attributes.position; for (let i = 0; i < (position?.count ?? 0); i += 1) if (part.localToWorld(point.fromBufferAttribute(position, i)).y < under) found.push(point.toArray()); }); return found; };
  assert.deepEqual(hullOnly(0.25).filter(([, , z]) => z < 4), [], 'aft of the ski nothing of the hull comes within 25 cm of the deck');
  const low = hullOnly(0.4).filter(([, , z]) => z < 4);
  assert.ok(low.length > 0 && low.every(([x]) => Math.abs(x) > 3), 'and what is lowest is the fins');
  for (const [x, z] of TIPS) assert.ok(low.some((at) => Math.hypot(at[0] - x, at[2] - z) < 0.02 && Math.abs(at[1] - 0.346) < 0.02), `the red tip at ${x}, ${z} is 35 cm over the deck`);
  for (const up of [0.1, 0.25, 0.6, 1]) {
    setGear(craft, up);
    assert.ok(ski.visible === stair.visible && ski.scale.equals(stair.scale) && ski.quaternion.equals(stair.quaternion) && ski.position.equals(stair.position), `the ski moves with the stair at ${up}`);
    // The pads fold as far as the ski has, straight up in the hull: their tops stay where they were, their soles rise.
    const folded = 1 - ski.scale.y;
    assert.ok(feet.visible === ski.visible && Math.abs(feet.scale.y - Math.max(0.001, 1 - folded)) < 1e-6 && feet.scale.x === 1 && feet.scale.z === 1, `the pads fold with the ski at ${up}`);
    assert.ok(Math.abs(feet.position.y - PAD.top * folded) < 1e-3 && feet.position.x === 0 && feet.position.z === 0, `and draw up at ${up} (${feet.position.y.toFixed(3)})`);
  }
  assert.equal(ski.visible, false, 'and is put away in flight');
  assert.equal(feet.visible, false, 'as the pads are');
});

// Landed, the ship stands on gear alone (05, 06): the ski and the stair forward, a foot pad under each lower fin.
// With it up nothing of the hull is near the deck, so the file names no rests and the contract's check has
// nothing to warn of.
test('the Planet Express ship stands on its gear alone: with it up, nothing of the hull reaches the deck', async () => {
  const { buildShip, stanceOf, setGear } = await import('../index.js');
  const { lowPoints } = await import('../lowest.mjs');
  const { PADS, PAD } = await import('./shape.js');
  assert.equal(ship.rests, undefined, 'the ship names no rests');
  const craft = buildShip('planetexpress');
  const { hull } = craft.userData;
  const stance = stanceOf(craft);
  assert.deepEqual(stance.gear.map(({ object }) => object.name).sort(), ['leg:feet', 'leg:lips', 'leg:stair']);
  setGear(craft, 1);
  for (const item of stance.ground) item.object.visible = false;
  assert.equal(lowPoints(THREE, hull, []).stray, null, 'gear up, nothing reaches the deck');
  // Gear down, a rest named under each pad finds it, and off them the ski and the stair are found.
  setGear(craft, 0);
  const landed = lowPoints(THREE, hull, PADS.map((at) => ({ at, r: PAD.r + 0.05 })));
  landed.rests.forEach((y, i) => assert.ok(y !== null && y < 0.05, `the pad at ${PADS[i]} is on the deck (${y})`));
  assert.ok(landed.stray && landed.stray.y < 0.05 && landed.stray.at[1] > 4, `and off the pads, the ski and the stair (${JSON.stringify(landed.stray)})`);
});

// On the porch nobody walks into the hull: wherever it hangs lower than a head over the deck, belly or fin, the
// deck is fenced for feet on it (shape.js UNDER, the pads, the tips, the stair's own fence), and a pace clear of
// the ship the deck is open. The ski's toe before the stair's foot is a step, where the model has it.
test('the deck under the hull is fenced wherever it hangs lower than a head, and the ski\'s toe is a step', async () => {
  const { buildShip } = await import('../index.js');
  const { porchAt } = await import('../../floorplan.js');
  const { TOE, STAIR } = P;
  const craft = buildShip('planetexpress');
  craft.updateMatrixWorld(true);
  const solid = [];
  craft.getObjectByName('pe-hull-body').traverseVisible((part) => part.isMesh && solid.push(part));
  const ray = new THREE.Raycaster();
  ray.far = 1.9;                                                   // a head
  const up = new THREE.Vector3(0, 1, 0);
  let low = 0;
  const open = [];
  for (let x = -4.5; x <= 4.5; x += 0.25) for (let z = -9; z <= 10.5; z += 0.25) {
    if (plan.porch.floor(x, z, 1) !== 0) continue;                 // the stair, the toe, the doors' strip: not the deck
    ray.set(new THREE.Vector3(x, 0.02, z), up);
    if (!ray.intersectObjects(solid, false).length) continue;
    low += 1;
    if (porchAt(plan, x, z, 0, true, 1)) open.push([x, z]);
  }
  assert.ok(low > 300, `the hull hangs low over ${low} places`);
  assert.deepEqual(open, [], 'no deck under the low hull is open');
  for (const [x, z] of [[0, 9.4], [4.8, -3], [-4.8, -3], [2.5, -3], [0, -6.5], [3, 3]]) assert.ok(porchAt(plan, x, z, 0, true, 1), `the deck at ${x}, ${z} is open`);
  assert.equal(porchAt(plan, 0, STAIR.foot + 0.3, 0, true, 1)?.y, TOE.high, 'the toe is a step up from the deck');
  assert.ok(porchAt(plan, 0, STAIR.foot - 0.1, TOE.high, true, 1)?.y > TOE.high, 'and from it the first tread');
  const point = new THREE.Vector3();
  const reach = { x: 0, y: 0, z: 0 };
  craft.userData.parts.gear.find((gear) => gear.name === 'leg:lips').traverse((part) => {
    const position = part.isMesh && part.geometry.attributes.position;
    for (let i = 0; i < (position?.count ?? 0); i += 1) {
      part.localToWorld(point.fromBufferAttribute(position, i));
      if (point.z <= STAIR.foot) continue;
      reach.x = Math.max(reach.x, Math.abs(point.x));
      reach.y = Math.max(reach.y, point.y);
      reach.z = Math.max(reach.z, point.z);
    }
  });
  assert.ok(Math.abs(reach.x - TOE.half) < 0.03 && Math.abs(reach.z - TOE.z1) < 0.03 && Math.abs(reach.y - TOE.high) < 0.05, `the toe is where the model has it (${JSON.stringify(reach)})`);
});

// The crew at their stations (plan.js STATIONS), in the rooms as built with every door shut: for ten minutes
// each keeps to floor with a body's room round it, out of every block, doorway and shut door, within the
// half metre it may stray, in its own room and off the others. The figures themselves are not in the
// repository: a stand-in goes by each one's name.
test('each of the crew stands at its station on clear floor, out of the doorways and off the others', async () => {
  const { readFileSync } = await import('node:fs');
  const { readFigure, envelopeOf } = await import('../../people/figure.js');
  const { createAboard, withDoors, clearAt, nearDoorway, meet, BODY, STAND, CLOSE, KEEP, PREP } = await import('../../people/aboard.js');
  const { within } = await import('../../floorplan.js');
  const figure = await readFigure(new Uint8Array(readFileSync(new URL('../../people/standin.glb', import.meta.url))).buffer);
  const files = Object.keys(P.STATIONS);
  const scene = new THREE.Scene();
  ship.interior.build(scene, {});
  scene.updateMatrixWorld(true);
  const shut = withDoors(plan, true);
  const blocks = shut.areas.filter((area) => area.id !== 'hold').flatMap((area) => area.blocks);
  const zones = new Map(plan.areas.map(({ zone }) => [zone, scene.getObjectByName(`zone:${zone}`)]));
  // The spots are worked out off a clock of the test's own, 32 steps to each of the crew's shares
  // (people/aboard.test.mjs paced): a busy machine has the crew aboard at the same tick as an idle one.
  let clock = 0;
  const crew = createAboard({ scene, zones, plan: shut, ship: ship.id, figures: files.map((file) => ({ ...figure, file })), now: () => (clock += PREP / 32) });
  let t = 0;
  for (; t < 120 && crew.where().length < files.length; t += 0.05) crew.tick(0.05, t, null);
  const off = (m) => Math.hypot(m.x - P.STATIONS[m.file].at[0], m.z - P.STATIONS[m.file].at[1]);
  const first = crew.where();
  assert.deepEqual(first.map((m) => m.file).sort(), [...files].sort(), 'all of them are aboard');
  for (const m of first) {
    const { room, at, facing } = P.STATIONS[m.file];
    assert.ok(off(m) < 0.01, `${m.file} begins at its station, not at ${m.x}, ${m.z}`);
    assert.ok(Math.abs(Math.sin((m.heading - facing - Math.PI) / 2)) < 0.01, `${m.file} faces as its station has it`);
    assert.equal(clearAt(shut, ...at, STAND), room, `${m.file}'s station has room round it`);
    for (const area of plan.areas) if (area.zone === room) assert.ok(Math.hypot(at[0] - area.spawn.at[0], at[1] - area.spawn.at[2]) >= KEEP, `${m.file} is off where the owner is set down`);
  }
  const strayed = new Map();
  for (const end = t + 600; t < end; t += 0.05) {
    crew.tick(0.05, t, null);
    const where = crew.where();
    where.forEach((m, i) => {
      const here = `${m.file} at ${m.x}, ${m.z}`;
      assert.equal(clearAt(shut, m.x, m.z, BODY - 0.021), P.STATIONS[m.file].room, `${here}: on its room's floor`);
      assert.ok(!blocks.some((block) => within(block, m.x, m.z)), `${here}: in no block`);
      assert.ok(!nearDoorway(plan, m.x, m.z, 0.1, 0.8), `${here}: in no doorway`);
      strayed.set(m.file, Math.max(strayed.get(m.file) ?? 0, off(m)));
      for (const o of where.slice(i + 1)) {
        assert.ok(Math.hypot(o.x - m.x, o.z - m.z) >= CLOSE - 0.02, `${here} and ${o.file} at ${o.x}, ${o.z}`);
        const [a, b] = [m, o].map((one) => ({ ...one, room: envelopeOf(figure, one.clip, 1) }));
        if (m.state === 'stand' && o.state === 'stand') assert.ok(!meet(a, b, -0.02), `${here}, ${m.clip}, reaches into ${o.file} at ${o.x}, ${o.z}, ${o.clip}`);
      }
    });
  }
  for (const [file, far] of strayed) assert.ok(far > 0.1 && far <= 0.51, `${file} strays ${far.toFixed(2)} m`);
  crew.dispose();
});
