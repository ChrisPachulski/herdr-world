// Checks on the crew gallery as bays.js builds it over the storyboard's layout: nothing it puts
// below head height stands on floor the owner may walk (bowl.js walkPlan), so the walk that
// c7f8604 opened (walker.test.mjs) is never walked through anything. And its glass: one smooth
// sheet along glassLine, its pieces meeting with no step and no facet, facing the plaza (and the
// lane, along the lane ends); every sheet the mirror reads carrying its outer material, its
// normals the line's own; and nothing of the gallery standing proud of the glass on the plaza's
// side, under head height, so the face has no frames or mullions.
//
//   node --test world/bays.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

// The gallery's lettering and textures are drawn on canvases; here stand-ins that do nothing.
const pen = new Proxy({}, {
  get: (kept, key) => {
    if (key === 'measureText') return (words) => ({ width: String(words).length * 50 });
    if (key === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
    if (key in kept) return kept[key];
    return () => ({ addColorStop() {} });
  },
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => pen }), addEventListener() {} };
globalThis.window = { addEventListener() {}, innerWidth: 1280, innerHeight: 800, location: { search: '' } };
const { THREE } = await import('../storyboard/rig.js');
const { buildShip } = await import('./ships/index.js');
const B = await import('./bowl.js');
const { baysOf } = B;
const { standAt } = await import('./floorplan.js');
const { buildBays, glassLine, tickBays, bayShown } = await import('./bays.js');
const { mirrorReport, mirrorMaterials } = await import('./mirror.js');

// The storyboard's machines and the ships docked on 2026-11-21, as world/walker.test.mjs has them.
const STORYBOARD = {
  hub: ['dodgers', 'invisiblejet'],
  'far-left': ['ranger', 'falcon'],
  'near-left': ['tardis', 'enterprise', 'endurance', 'razorcrest'],
  'far-right': ['tie'],
  'near-right': ['irongiant', 'bebop', 'rocinante', 'hailmary', 'ebonhawk'],
};
const feet = new Map();
for (const id of Object.values(STORYBOARD).flat()) {
  const craft = buildShip(id);
  craft.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(craft);
  feet.set(id, { minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z, top: box.max.y, below: Math.max(0, -box.min.y) });
}
const plan = B.planBowl(Object.entries(STORYBOARD).map(([slot, ships]) => ({ id: slot, slot, ships })), (id) => feet.get(id));
const walk = B.walkPlan(plan);
const root = buildBays(plan, []);
root.updateMatrixWorld(true);

const HEAD = 2.4;                                   // metres: the owner's eye is at 2.3, so nothing under this may be in the way
const PAINT = 0.06;                                 // what lies lower than this on the floor is paint, a plate or a lamp's pool
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} is not within ${tol} of ${b}`);

// Points along every triangle of every mesh under root, in the world: its corners, its middle
// and every "step" metres along its edges.
function* pointsOf(object, step = 0.15, keep = () => true) {
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const along = new THREE.Vector3();
  for (const mesh of object.children.flatMap(function all(o) { return [o, ...o.children.flatMap(all)]; })) {
    if (!mesh.isMesh || !keep(mesh)) continue;
    const position = mesh.geometry.attributes.position;
    const index = mesh.geometry.index;
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i += 3) {
      const at = (k) => (index ? index.getX(i + k) : i + k);
      a.fromBufferAttribute(position, at(0)).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(position, at(1)).applyMatrix4(mesh.matrixWorld);
      c.fromBufferAttribute(position, at(2)).applyMatrix4(mesh.matrixWorld);
      if (Math.max(a.y, b.y, c.y) < PAINT || Math.min(a.y, b.y, c.y) > HEAD) continue;
      yield { mesh, p: a.clone().add(b).add(c).divideScalar(3) };
      for (const [p, q] of [[a, b], [b, c], [c, a]]) {
        const n = Math.max(1, Math.ceil(p.distanceTo(q) / step));
        for (let k = 0; k < n; k += 1) yield { mesh, p: along.lerpVectors(p, q, k / n).clone() };
      }
    }
  }
}

test('nothing in the crew gallery under head height stands on floor the owner may walk', () => {
  const found = [];
  let looked = 0;
  for (const { mesh, p } of pointsOf(root)) {
    if (p.y < PAINT || p.y > HEAD) continue;
    looked += 1;
    // Doors shut: a doorway's floor is walked only through open doors, whose leaves slide aside.
    if (standAt(walk, p.x, p.z, 0, false)) found.push({ what: mesh.material?.color?.getHexString?.() ?? '?', at: [p.x, p.y, p.z].map((v) => v.toFixed(2)).join(', ') });
  }
  assert.ok(looked > 10000, `only ${looked} points looked at: the gallery was not built`);
  const spots = [...new Set(found.map((f) => f.at.split(', ').filter((_, i) => i !== 1).join(', ')))];
  assert.deepEqual(spots.slice(0, 12), [], `${found.length} points of the gallery, at ${spots.length} places, stand where the owner walks`);
});

const line = glassLine(plan);
const hall = [0, B.CZ];  // the hall's middle in plan, on the plaza's side of all the glass
const degrees = (a, b) => (Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1]) / Math.hypot(...a) / Math.hypot(...b)))) * 180) / Math.PI;

test('the glass is one smooth line: its pieces meet with no step and no turn, and nowhere along it does it turn a corner', () => {
  assert.equal(line.pieces.length, 5, 'a lane end, a corner, the face, a corner, a lane end');
  near(line.pieces.reduce((sum, piece) => sum + piece.long, 0), line.length, 1e-9, 'its length');
  for (let i = 0; i + 1 < line.pieces.length; i += 1) {
    const [x0, z0, nx0, nz0] = line.pieces[i].at(line.pieces[i].long);
    const [x1, z1, nx1, nz1] = line.pieces[i + 1].at(0);
    assert.ok(Math.hypot(x1 - x0, z1 - z0) < 0.001, `pieces ${i} and ${i + 1} meet ${(Math.hypot(x1 - x0, z1 - z0) * 1000).toFixed(2)} mm apart`);
    assert.ok(degrees([nx0, nz0], [nx1, nz1]) < 0.5, `pieces ${i} and ${i + 1} meet at a corner of ${degrees([nx0, nz0], [nx1, nz1]).toFixed(2)} degrees`);
    near(line.pieces[i + 1].s0, line.pieces[i].s0 + line.pieces[i].long, 1e-9, 'where a piece begins along the line');
  }
  // Every 5 mm along the whole line: each step as long as asked (no jump), its normal level, of
  // unit length and square to the way the line runs, turning less than half a degree a step.
  const step = 0.005;
  let [px, pz, pnx, pnz] = line.at(0);
  for (let s = step; s <= line.length + 1e-9; s += step) {
    const [x, z, nx, nz] = line.at(s);
    const long = Math.hypot(x - px, z - pz);
    assert.ok(Math.abs(long - step) < 1e-4, `a step of ${(long * 1000).toFixed(2)} mm at ${s.toFixed(3)} m`);
    near(Math.hypot(nx, nz), 1, 1e-9, 'its normal\'s length');
    assert.ok(Math.abs(((x - px) * nx + (z - pz) * nz) / long) < 0.005, `the normal is not square to the line at ${s.toFixed(3)} m`);
    assert.ok(degrees([pnx, pnz], [nx, nz]) < 0.5, `the glass turns ${degrees([pnx, pnz], [nx, nz]).toFixed(2)} degrees in 5 mm at ${s.toFixed(3)} m`);
    [px, pz, pnx, pnz] = [x, z, nx, nz];
  }
});

test('the glass faces the plaza all along the face and round the corners, and the lane along the lane ends', () => {
  const { r0 } = B.galleryOf(plan);
  near(line.R, r0 + 0.2, 1e-9, 'the face stands 20 cm past the plaza\'s edge');
  const n = Math.ceil(line.length / 0.1);
  for (let i = 0; i <= n; i += 1) {
    const s = (line.length * i) / n;
    const [x, z, nx, nz] = line.at(s);
    const piece = line.pieces.findIndex((item) => s <= item.s0 + item.long + 1e-9);
    // The side the mirror takes for the eye's (mirror.js planProbes: the eye in front of the
    // glass's normal): the hall's middle is on it everywhere.
    assert.ok((hall[0] - x) * nx + (hall[1] - z) * nz > 0, `the glass ${s.toFixed(1)} m along faces away from the hall`);
    if (piece === 2) {
      assert.ok(degrees([nx, nz], [hall[0] - x, hall[1] - z]) < 0.01, `the face ${s.toFixed(1)} m along does not face the hall's middle`);
      near(Math.hypot(x - hall[0], z - hall[1]), line.R, 1e-6, 'the face\'s radius');
    } else if (piece === 0 || piece === 4) {
      assert.ok(Math.abs(nx) === 1 && nz === 0 && nx * x < 0, `a lane end ${s.toFixed(1)} m along does not face across the lane`);
      assert.ok(Math.abs(Math.abs(x) - B.STREET) < 1, 'a lane end stands away from the lane\'s side');
    }
  }
});

// The line sampled every centimetre, kept by the half-metre square of plan it falls in, and the
// nearest of those samples to a point in plan (null if none within half a metre).
const CELL = 0.5;
const samples = new Map();
for (let i = 0, n = Math.ceil(line.length / 0.01); i <= n; i += 1) {
  const s = (line.length * i) / n;
  const [x, z, nx, nz] = line.at(s);
  const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  if (!samples.has(key)) samples.set(key, []);
  samples.get(key).push({ s, x, z, nx, nz });
}
function nearest(x, z) {
  let best = null;
  let far = CELL;
  const [cx, cz] = [Math.floor(x / CELL), Math.floor(z / CELL)];
  for (let i = -1; i <= 1; i += 1) {
    for (let j = -1; j <= 1; j += 1) {
      for (const q of samples.get(`${cx + i},${cz + j}`) ?? []) {
        const d = Math.hypot(q.x - x, q.z - z);
        if (d < far) [best, far] = [q, d];
      }
    }
  }
  return best;
}
const { outer, inner } = mirrorMaterials(null);
const materialsOf = (mesh) => [].concat(mesh.material);
const sheets = [];
root.traverse((object) => {
  if (object.isMesh && materialsOf(object).includes(outer)) sheets.push(object);
});

test('every sheet the mirror reads carries its outer material and stands on the glass\'s line, its normals the line\'s own there', () => {
  const doors = baysOf(plan).length + 2;
  assert.equal(sheets.length, 1 + 2 * doors, 'the sheet and two leaves for each door');
  assert.equal(mirrorReport().glass, sheets.length, 'the mirror was given other sheets than those built with its material');
  assert.equal(mirrorReport().length, line.length, 'the mirror was given another line');
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const turn = new THREE.Matrix3();
  let looked = 0;
  for (const sheet of sheets) {
    assert.ok(materialsOf(sheet).every((material) => material === outer), 'a sheet the mirror reads has another material too');
    turn.getNormalMatrix(sheet.matrixWorld);
    const { position, normal } = sheet.geometry.attributes;
    for (let i = 0; i < position.count; i += 1) {
      p.fromBufferAttribute(position, i).applyMatrix4(sheet.matrixWorld);
      n.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize();
      const q = nearest(p.x, p.z);
      assert.ok(q, `a vertex of the glass at ${p.x.toFixed(2)}, ${p.z.toFixed(2)} is off its line`);
      // The sheet on the line; the doors' leaves 3 cm behind it, so they slide behind it.
      const behind = -((p.x - q.x) * q.nx + (p.z - q.z) * q.nz);
      assert.ok(Math.abs(behind) < 0.006 || Math.abs(behind - 0.03) < 0.006, `a vertex of the glass stands ${(behind * 100).toFixed(1)} cm behind its line`);
      assert.ok(Math.abs(n.y) < 1e-6 && degrees([n.x, n.z], [q.nx, q.nz]) < 0.5, `a vertex's normal is ${degrees([n.x, n.z], [q.nx, q.nz]).toFixed(2)} degrees off the line's at ${q.s.toFixed(2)} m`);
      looked += 1;
    }
  }
  assert.ok(looked > 1000, `only ${looked} vertices of glass`);
});

test('nothing of the gallery stands proud of the glass on the plaza\'s side under head height: no frames, posts or mullions on its face', () => {
  // What may lie in front of the glass: the lettering over each door, laid 2 cm out on the glass
  // (doorSign, well over head height, so it is not looked at here), the floor and the paint and
  // hazard plates on it (under PAINT), and nothing else. The doors' leaves, jambs, heads, rails and
  // the sill all stand behind it; where the gallery's floor and shell are cut at the lane they stand
  // behind the lane ends' glass too.
  const outside = root.children[1];
  const proud = [];
  let looked = 0;
  for (const { mesh, p } of pointsOf(root, 0.1, (mesh) => !materialsOf(mesh).some((material) => material === outer || material === inner))) {
    if (p.y < PAINT || p.y > HEAD) continue;
    let up = mesh;
    while (up && up !== outside) up = up.parent;
    if (up === outside) continue;
    const q = nearest(p.x, p.z);
    if (!q) continue;
    looked += 1;
    const out = (p.x - q.x) * q.nx + (p.z - q.z) * q.nz;
    // A point past either end of the line is beside the glass, not in front of it.
    const along = Math.abs((p.x - q.x) * q.nz - (p.z - q.z) * q.nx);
    if (out > 1e-4 && out <= 0.05 && along < 0.02) proud.push(`${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)} (${(out * 100).toFixed(1)} cm out, ${q.s.toFixed(1)} m along)`);
  }
  assert.ok(looked > 1000, `only ${looked} points near the glass looked at`);
  assert.deepEqual(proud.slice(0, 12), [], `${proud.length} points of the gallery stand proud of the glass`);
});

// A bay's things are drawn only when they can be seen (bays.js seeBays): never left out where any
// of them can be seen. From every eye along the gallery, a bay any corner of whose things a straight
// line reaches without crossing the glass must be drawn; from the plaza's middle, every door shut,
// none is; near a doorway, or with its door opened by a droid, its bay is.
test("a bay's things are drawn wherever any of them can be seen, and not from the plaza with the doors shut", () => {
  const { r1 } = B.galleryOf(plan);
  const glassR = glassLine(plan).R;
  const bays = baysOf(plan);
  const cornersOf = (bay) => bay.parts.flatMap((part) => [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([su, sv]) => B.inBay(bay, part.u + su * part.hu, part.v + sv * part.hv)));
  const corners = new Map(bays.map((bay) => [bay.machine, cornersOf(bay)]));
  const clear = (ax, az, bx, bz) => {                // the line between stays outside the glass's circle
    const [px, pz, dx, dz] = [ax, az - B.CZ, bx - ax, bz - az];
    const t = Math.max(0, Math.min(1, -(px * dx + pz * dz) / (dx * dx + dz * dz)));
    return Math.hypot(px + dx * t, pz + dz * t) > glassR;
  };
  const shown = () => new Map(bayShown().map((item) => [item.machine, item.shown]));
  let seen = 0;
  let hidden = 0;
  for (let k = 0; k < 720; k += 1) {
    for (const r of [glassR + 0.4, (glassR + r1) / 2, r1 - 0.6]) {
      const [x, z] = B.at((k / 720) * Math.PI * 2, r);
      tickBays(0, { owner: { x, y: 2.3, z } });
      const now = shown();
      for (const bay of bays) {
        if (!now.get(bay.machine)) hidden += 1;
        if (!corners.get(bay.machine).some(([px, pz]) => clear(x, z, px, pz))) continue;
        seen += 1;
        assert.ok(now.get(bay.machine), `${bay.machine}'s things can be seen from (${x.toFixed(1)}, ${z.toFixed(1)}) and are not drawn`);
      }
    }
  }
  assert.ok(seen > 0 && hidden > 0, 'every eye saw some bay, and some bay was out of sight somewhere');
  tickBays(0, { owner: { x: 0, y: 1.7, z: B.CZ } });
  assert.deepEqual(bayShown().filter((item) => item.shown).map((item) => item.machine), [], "from the plaza's middle, every door shut, no bay is drawn");
  for (const bay of bays) {
    const [x, z] = B.inBay(bay, 0, -6);
    tickBays(0, { owner: { x, y: 1.7, z } });
    assert.ok(shown().get(bay.machine), `6 m out from ${bay.machine}'s doorway its things are drawn before the door opens`);
  }
  const [bay] = bays;
  const [dx, dz] = B.inBay(bay, 0, 0.5);
  tickBays(0.1, { owner: { x: 0, y: 1.7, z: B.CZ }, crew: [{ x: dx, z: dz }] });
  assert.ok(shown().get(bay.machine), `a droid opening ${bay.machine}'s door shows its things`);
});
