// Shade that settles where surfaces crowd together: the dark creases where plates, ribs and boxes
// meet a wall, the soft dark behind and under pipes and cushions, and the corners and the join of
// wall and ceiling falling off into dark, which a room lit only by its lamps and an even fill
// lacks. It is worked out once for a room (occlude), from the room's own triangles: how far each
// point of the room lies from the nearest surface, in cells of a few centimetres. The wear shader
// (wear.js) reads it at two points off each surface along its normal, a few centimetres and a
// hand's breadth or two out; where the nearest surface there is nearer than the face itself, as
// in a crease, a corner, or behind a pipe, the fill and the room's reflections are dimmed fully
// and the lamps' own light partly. A flat wall, however much is fixed to it elsewhere, reads
// exactly open and keeps its light; what lies behind a face never darkens it.
//
// A room takes it with one call at the end of its build, occlude(zone), which bakes its
// surroundings and gives every worn material in the zone the shade; a zone much bigger than its
// rooms takes one call for each part of it (occlude's `only`). Nothing
// is done where there is no page (Node, the tests) or at the lowest graphics level, where nothing
// is worn.
import { THREE } from '../rig.js';
import { wear } from './wear.js';

const ROUNDS = 2;                                   // times round the three axes the nearest points are handed on
const SLICE = 10;                                   // milliseconds of bake between frames
const WORK = 40000;                                 // points laid or cells handed on between hand-backs
const CELLS = 2 ** 21;                             // most cells worked out at once (32 MB of floats), a big zone baked a block at a time
const FADE = 500;                                   // milliseconds the shade takes to come on once baked

// The room's surroundings, baked: `zone` the room's group; `skip` the parts that move or come
// and go, left out; `cell` the grid's cell in metres; `reach` the farthest distance kept (all
// beyond reads as open). Every triangle is laid into the grid as points under half a cell apart;
// each cell takes the point nearest its middle, then hands it on to its neighbours, along each
// axis both ways, twice over, each keeping the nearest it is handed. Returns the distances as a
// one-channel 3D texture of the cells and where it lies in the zone, or null with nothing to bake.
// bake() works it out at once; baking() is the same work in short steps, yielding between them.
export function bake(zone, how = {}) {
  const steps = baking(zone, how);
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}

const clock = () => globalThis.performance?.now?.() ?? 0;

export function* baking(zone, { skip = [], cell = 0.06, reach = 0.32, around = null } = {}) {
  let spent = 0;
  let since = clock();
  // Hands back to the caller, keeping count of the time worked between hand-backs.
  const pause = function* pause() {
    spent += clock() - since;
    yield spent;
    since = clock();
  };
  zone.updateWorldMatrix(true, true);
  const into = zone.matrixWorld.clone().invert();
  const left = new Set([...skip, ...(zone.userData.shadeSkip ?? [])]);
  const parts = [];
  const visit = (o) => {
    if (left.has(o) || !o.visible) return;
    const m = o.material;
    if (o.isMesh && !o.isInstancedMesh && m && !Array.isArray(m) && !m.transparent && m.depthWrite !== false && m.colorWrite !== false) parts.push(o);
    o.children.forEach(visit);
  };
  zone.children.forEach(visit);
  // The triangles in the zone's metres, and the box round them.
  const lo = new THREE.Vector3(Infinity, Infinity, Infinity);
  const hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  const tris = [];
  const v = new THREE.Vector3();
  const m = new THREE.Matrix4();
  let read = 0;
  for (const part of parts) {
    read += part.geometry.attributes.position.count;
    if (read > WORK) {
      read = 0;
      yield* pause();
    }
    m.multiplyMatrices(into, part.matrixWorld);
    const pos = part.geometry.attributes.position;
    const index = part.geometry.index;
    const count = index ? index.count : pos.count;
    const at = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      v.fromBufferAttribute(pos, index ? index.getX(i) : i).applyMatrix4(m);
      at[i * 3] = v.x; at[i * 3 + 1] = v.y; at[i * 3 + 2] = v.z;
      lo.min(v); hi.max(v);
    }
    tris.push(at);
  }
  if (!tris.length) return null;
  yield* pause();
  lo.subScalar(cell * 1.5); hi.addScalar(cell * 1.5);
  // Only the cells about what is shaded (`around`, a box in the zone's metres), where given.
  if (around) {
    lo.max(around.min.clone().subScalar(reach));
    hi.min(around.max.clone().addScalar(reach));
  }
  // The cells on one lattice in the zone, whatever part of it is baked: a part reads as the whole.
  lo.divideScalar(cell).floor().multiplyScalar(cell);
  hi.divideScalar(cell).ceil().multiplyScalar(cell);
  const size = [Math.round((hi.x - lo.x) / cell), Math.round((hi.y - lo.y) / cell), Math.round((hi.z - lo.z) / cell)];
  const [nx, ny, nz] = size;
  const n = nx * ny * nz;
  const far = reach * reach;
  const data = new Uint8Array(n);
  const [ox, oy, oz] = [lo.x, lo.y, lo.z];
  const middles = [nx, ny, nz].map((count, a) => Float32Array.from({ length: count }, (_, i) => lo.getComponent(a) + (i + 0.5) * cell));
  // A big zone is baked a block of cells at a time, each worked out with a border of `margin`
  // cells round it, and only its own cells kept: a point farther off than the border lies beyond
  // `reach` and reads as open all the same. The working grid (four floats a cell) is then never
  // more than CELLS cells, however big the zone (Enterprise engineering is sixteen million).
  const margin = Math.ceil(reach / cell) + 1;
  const span = [...size];
  const most = () => span.reduce((p, s, a) => p * Math.min(size[a], s + 2 * margin), 1);
  while (most() > CELLS && Math.max(...span) > 1) {
    const a = span.indexOf(Math.max(...span));
    span[a] = Math.ceil(span[a] / 2);
  }
  const best = new Float32Array(most());
  const near = new Float32Array(best.length * 3);
  // Each triangle as points (the parallelogram on two of its sides, folded onto it).
  const step = cell * 0.45;
  // Hands back every WORK points or cells or so, however big one triangle or one row of the grid is.
  let laid = 0;
  // Each cell's nearest point handed on to the next along axis `a` (0 x, 1 y, 2 z), one way, in a
  // block `dims` cells big whose first cell is `base` in the whole grid.
  const hand = function* hand(dims, base, a, back) {
    const [b, c] = [(a + 1) % 3, (a + 2) % 3];
    const strides = [1, dims[0], dims[0] * dims[1]];
    const count = dims[a];
    const stride = back ? -strides[a] : strides[a];
    const along = middles[a];
    const from = base[a];
    let worked = 0;
    for (let kc = 0; kc < dims[c]; kc += 1) {
      const fc = middles[c][base[c] + kc];
      for (let kb = 0; kb < dims[b]; kb += 1) {
        const fb = middles[b][base[b] + kb];
        worked += count;
        if (worked > WORK) {
          worked = 0;
          yield* pause();
        }
        let j = kb * strides[b] + kc * strides[c] + (back ? (count - 1) * strides[a] : 0);
        for (let s = 1; s < count; s += 1) {
          const i = j + stride;
          if (best[j] < far) {
            const da = near[j * 3 + a] - along[from + (back ? count - 1 - s : s)];
            const db = near[j * 3 + b] - fb;
            const dc = near[j * 3 + c] - fc;
            const d = da * da + db * db + dc * dc;
            if (d < best[i]) { best[i] = d; near[i * 3] = near[j * 3]; near[i * 3 + 1] = near[j * 3 + 1]; near[i * 3 + 2] = near[j * 3 + 2]; }
          }
          j = i;
        }
      }
    }
  };
  for (let cz = 0; cz < nz; cz += span[2]) for (let cy = 0; cy < ny; cy += span[1]) for (let cx = 0; cx < nx; cx += span[0]) {
    const core = [[cx, Math.min(nx, cx + span[0])], [cy, Math.min(ny, cy + span[1])], [cz, Math.min(nz, cz + span[2])]];
    const base = core.map(([from]) => Math.max(0, from - margin));
    const dims = core.map(([, to], a) => Math.min(size[a], to + margin) - base[a]);
    const [mx, my, mz] = dims;
    const [bx, by, bz] = base;
    best.fill(far, 0, mx * my * mz);
    // The block with its border, in the zone's metres, for the triangles that reach it.
    const x0 = ox + bx * cell, x1 = ox + (bx + mx) * cell;
    const y0 = oy + by * cell, y1 = oy + (by + my) * cell;
    const z0 = oz + bz * cell, z1 = oz + (bz + mz) * cell;
    for (const at of tris) {
      for (let t = 0; t + 8 < at.length; t += 9) {
        laid += 9;
        if (laid > WORK) {
          laid = 0;
          yield* pause();
        }
        if (Math.max(at[t], at[t + 3], at[t + 6]) < x0 || Math.min(at[t], at[t + 3], at[t + 6]) > x1
          || Math.max(at[t + 1], at[t + 4], at[t + 7]) < y0 || Math.min(at[t + 1], at[t + 4], at[t + 7]) > y1
          || Math.max(at[t + 2], at[t + 5], at[t + 8]) < z0 || Math.min(at[t + 2], at[t + 5], at[t + 8]) > z1) continue;
        // From the corner facing the longest side, so a sliver is not sampled along two long sides.
        const e0 = (at[t + 3] - at[t + 6]) ** 2 + (at[t + 4] - at[t + 7]) ** 2 + (at[t + 5] - at[t + 8]) ** 2;
        const e1 = (at[t] - at[t + 6]) ** 2 + (at[t + 1] - at[t + 7]) ** 2 + (at[t + 2] - at[t + 8]) ** 2;
        const e2 = (at[t] - at[t + 3]) ** 2 + (at[t + 1] - at[t + 4]) ** 2 + (at[t + 2] - at[t + 5]) ** 2;
        const k0 = t + 3 * (e0 >= e1 && e0 >= e2 ? 0 : e1 >= e2 ? 1 : 2);
        const k1 = t + ((k0 - t + 3) % 9), k2 = t + ((k0 - t + 6) % 9);
        const ax = at[k0], ay = at[k0 + 1], az = at[k0 + 2];
        const ux = at[k1] - ax, uy = at[k1 + 1] - ay, uz = at[k1 + 2] - az;
        const wx = at[k2] - ax, wy = at[k2 + 1] - ay, wz = at[k2 + 2] - az;
        const su = Math.max(1, Math.ceil(Math.hypot(ux, uy, uz) / step));
        const sw = Math.max(1, Math.ceil(Math.hypot(wx, wy, wz) / step));
        for (let i = 0; i <= su; i += 1) {
          laid += sw + 1;
          if (laid > WORK) {
            laid = 0;
            yield* pause();
          }
          for (let j = 0; j <= sw; j += 1) {
            let a = i / su, b = j / sw;
            if (a + b > 1) { a = 1 - a; b = 1 - b; }
            const px = ax + a * ux + b * wx, py = ay + a * uy + b * wy, pz = az + a * uz + b * wz;
            const gx = Math.floor((px - ox) / cell), gy = Math.floor((py - oy) / cell), gz = Math.floor((pz - oz) / cell);
            const lx = gx - bx, ly = gy - by, lz = gz - bz;
            if (lx < 0 || ly < 0 || lz < 0 || lx >= mx || ly >= my || lz >= mz) continue;
            const k = (lz * my + ly) * mx + lx;
            const dx = px - (ox + (gx + 0.5) * cell), dy = py - (oy + (gy + 0.5) * cell), dz = pz - (oz + (gz + 0.5) * cell);
            const d = dx * dx + dy * dy + dz * dz;
            if (d < best[k]) { best[k] = d; near[k * 3] = px; near[k * 3 + 1] = py; near[k * 3 + 2] = pz; }
          }
        }
      }
    }
    for (let round = 0; round < ROUNDS; round += 1) for (const a of [0, 1, 2]) for (const back of [false, true]) yield* hand(dims, base, a, back);
    // The block's own cells kept, its border left to the blocks round it.
    let kept = 0;
    for (let gz = core[2][0]; gz < core[2][1]; gz += 1) {
      for (let gy = core[1][0]; gy < core[1][1]; gy += 1) {
        let k = ((gz - bz) * my + (gy - by)) * mx + (core[0][0] - bx);
        let i = (gz * ny + gy) * nx + core[0][0];
        for (let gx = core[0][0]; gx < core[0][1]; gx += 1, k += 1, i += 1) data[i] = Math.round(Math.sqrt(best[k]) / reach * 255);
        kept += core[0][1] - core[0][0];
        if (kept > WORK * 4) {
          kept = 0;
          yield* pause();
        }
      }
    }
  }
  const texture = new THREE.Data3DTexture(data, nx, ny, nz);
  texture.format = THREE.RedFormat;
  texture.type = THREE.UnsignedByteType;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.ClampToEdgeWrapping;
  texture.unpackAlignment = 1;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  const ms = spent + clock() - since;
  const bytes = data.byteLength + best.byteLength + near.byteLength + tris.reduce((sum, at) => sum + at.byteLength, 0);
  return { texture, origin: lo.clone(), extent: new THREE.Vector3(nx * cell, ny * cell, nz * cell), size, reach, ms, parts: parts.length, bytes };
}

// The room's shade on what is worn in it: bakes the zone (bake, with `how`) and shades each worn
// material drawn in it. It is read `near` and `wide` metres off each face; `strength` and `spread`
// how dark each makes it where the nearest surface there is nearest the face; `floor` the darkest
// it goes; `direct` how much of it the lamps' light takes (the fill and reflections take it all).
// `skip` the parts that move or come and go: neither baked (in any of the zone's shades) nor
// shaded. `only`, where given, picks the meshes this shade is for, so that a zone far bigger than
// its rooms (a ring round the ship) takes a shade for each part, each baked only about its own
// meshes. A material no other shade has is shaded as it is, so what changes its colour or glow
// later still changes what is drawn; one another shade has already is copied for this one.
// Returns the shade's state (null where nothing is worn, as under Node or at the lowest level).
const owners = new WeakMap();
export function occlude(zone, { near = 0.06, wide = 0.22, strength = 1, spread = 0.8, floor = 0.08, direct = 0.9, only = null, ...how } = {}) {
  if (typeof globalThis.document?.createElementNS !== 'function') return null;
  const left = new Set(how.skip ?? []);
  zone.userData.shadeSkip = [...(zone.userData.shadeSkip ?? []), ...left];
  const meshes = [];
  const visit = (o) => {
    if (left.has(o)) return;
    if (o.isMesh && o.material?.userData?.wear && !Array.isArray(o.material) && !o.userData.shaded && (!only || only(o))) meshes.push(o);
    o.children.forEach(visit);
  };
  zone.children.forEach(visit);
  if (!meshes.length) return null;
  // Where the shaded meshes lie, in the zone's metres: the bake covers that and a little round it.
  zone.updateWorldMatrix(true, true);
  const into = zone.matrixWorld.clone().invert();
  const around = new THREE.Box3();
  for (const mesh of meshes) around.union(new THREE.Box3().setFromObject(mesh).applyMatrix4(into));
  const frame = { value: new THREE.Matrix4() };
  // Until the bake is done the shade reads open everywhere: one cell at the farthest distance.
  const shade = {
    wearAoMap: { value: open() },
    wearAoFrame: frame,
    wearAoBox: { value: new THREE.Vector4(0, 0, 0, 1) },
    wearAoExtent: { value: new THREE.Vector3(1, 1, 1) },
    wearAoReach: { value: new THREE.Vector2(near, wide) },
    wearAoTune: { value: new THREE.Vector4(strength, spread, floor, direct) },
  };
  const state = { uniforms: shade, materials: [], done: false };
  const shaded = new Map();
  // The zone's frame as it stands when it is drawn (the room can move with the ship), and the
  // shade brought up over FADE milliseconds once the bake is in, rather than all at once.
  let landed = -1;
  const follow = () => {
    frame.value.copy(zone.matrixWorld).invert();
    if (landed < 0) return;
    const k = Math.min(1, (clock() - landed) / FADE);
    shade.wearAoTune.value.x = strength * k;
    shade.wearAoTune.value.y = spread * k;
    if (k === 1) landed = -1;
  };
  const take = (material) => {
    material.defines = { ...material.defines, WEAR_AO: '' };
    Object.assign(material.userData.wear, shade);
    owners.set(material, state);
    material.needsUpdate = true;
    state.materials.push(material);
    return material;
  };
  for (const mesh of meshes) {
    const was = mesh.material;
    if (!shaded.has(was)) {
      const owner = owners.get(was);
      if (!owner) shaded.set(was, take(was));
      else if (owner === state) shaded.set(was, was);
      else {
        // A copy without the other shade's uniforms (a material's copy serialises what it carries).
        const kept = was.userData;
        was.userData = {};
        const copy = was.clone();
        was.userData = kept;
        copy.userData = { ...kept, wear: undefined };
        shaded.set(was, take(wear(copy, kept.wearWith)));
      }
    }
    mesh.material = shaded.get(was);
    mesh.userData.shaded = true;
    const before = mesh.onBeforeRender;
    mesh.onBeforeRender = function onBeforeRender(...args) {
      follow();
      before.apply(this, args);
    };
  }
  follow();
  // The bake, a few milliseconds at a time between frames, so boarding is not held up; it starts
  // once the room is built, every part of the zone in it. zone.userData.shades says how long each
  // worked and how long each took.
  const begun = clock();
  let steps = null;
  zone.userData.shades = [...(zone.userData.shades ?? []), state];
  // Worked through SLICE milliseconds at a time; true once done.
  const slice = (until) => {
    steps ??= baking(zone, { ...how, around });
    let step = steps.next();
    while (!step.done && clock() < until) step = steps.next();
    if (!step.done) return false;
    const baked = step.value;
    if (!baked) return true;
    shade.wearAoMap.value = baked.texture;
    shade.wearAoBox.value.set(baked.origin.x, baked.origin.y, baked.origin.z, baked.reach);
    shade.wearAoExtent.value.copy(baked.extent);
    shade.wearAoTune.value.x = shade.wearAoTune.value.y = 0;
    landed = clock();
    Object.assign(state, { done: true, ms: baked.ms, wall: clock() - begun, size: baked.size, parts: baked.parts, bytes: baked.bytes });
    return true;
  };
  queue.push(slice);
  if (queue.length === 1) setTimeout(pump, 0);
  return state;
}

// The bakes waiting, done one after another in the order the rooms asked, SLICE milliseconds
// between frames, so each room's shade comes on as soon as its own bake is done.
const queue = [];
function pump() {
  const until = clock() + SLICE;
  while (queue.length && clock() < until) if (queue[0](until)) queue.shift();
  if (queue.length) setTimeout(pump, 0);
}

// The shade before a bake is done: one cell, as far from everything as the shade looks.
let opened = null;
function open() {
  if (opened) return opened;
  opened = new THREE.Data3DTexture(new Uint8Array([255]), 1, 1, 1);
  opened.format = THREE.RedFormat;
  opened.type = THREE.UnsignedByteType;
  opened.unpackAlignment = 1;
  opened.needsUpdate = true;
  return opened;
}
