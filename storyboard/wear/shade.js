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
import { WORK, cells, counter } from './shadecells.js';

const SLICE = 10;                                   // milliseconds of work on the page between frames
const PATIENCE = 60000;                             // milliseconds the worker is given for one room before the page does it
const ARRIVE = 3000;                                // milliseconds a room waits to be seen where the visitor stands, before the first that asked is taken
const FADE = 500;                                   // milliseconds the shade takes to come on once baked

const clock = () => globalThis.performance?.now?.() ?? 0;
// A generator worked through to its end.
const whole = (steps) => {
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
};

// The room's surroundings, baked: `zone` the room's group; `skip` the parts that move or come
// and go, left out; `cell` the grid's cell in metres; `reach` the farthest distance kept (all
// beyond reads as open). The page gathers the triangles (gathering), shadecells.js works out how
// far each cell lies from the nearest (cells), and textured() makes the one-channel 3D texture of
// them, with where it lies in the zone. bake() is all of it at once; null with nothing to bake.
export function bake(zone, how = {}) {
  const asked = whole(gathering(zone, how));
  return asked && textured(asked, whole(cells(asked)));
}

// What cells() is asked for a zone, in short steps, yielding between them; null with nothing to bake.
export function* gathering(zone, { skip = [], cell = 0.06, reach = 0.32, around = null } = {}) {
  const { pause, spent } = counter();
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
  return { tris, from: lo.toArray(), size, cell, reach, parts: parts.length, ms: spent() };
}

function textured({ from, size, cell, reach, parts, ms }, worked) {
  const texture = new THREE.Data3DTexture(worked.data, ...size);
  texture.format = THREE.RedFormat;
  texture.type = THREE.UnsignedByteType;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.ClampToEdgeWrapping;
  texture.unpackAlignment = 1;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return { texture, origin: new THREE.Vector3(...from), extent: new THREE.Vector3(...size).multiplyScalar(cell), size, reach, ms: ms + worked.ms, parts, bytes: worked.bytes };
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
      if (waiting.length) seen(...args);
      before.apply(this, args);
    };
  }
  follow();
  // The bake starts once the room is built, every part of the zone in it. zone.userData.shades says
  // how long each worked and how long each took from the asking.
  const begun = clock();
  zone.userData.shades = [...(zone.userData.shades ?? []), state];
  const land = (baked, by) => {
    shade.wearAoMap.value = baked.texture;
    shade.wearAoBox.value.set(baked.origin.x, baked.origin.y, baked.origin.z, baked.reach);
    shade.wearAoExtent.value.copy(baked.extent);
    shade.wearAoTune.value.x = shade.wearAoTune.value.y = 0;
    landed = clock();
    Object.assign(state, { done: true, by, ms: baked.ms, wall: landed - begun, size: baked.size, parts: baked.parts, bytes: baked.bytes });
  };
  waiting.push({ zone, how: { ...how, around }, around, land });
  if (!job) soon();
  return state;
}

///////////////
// The bakes waiting
///////////////

// One room at a time, the one the visitor stands in first and then the nearest, so each room's
// shade comes on as soon as its own bake is done and no more than one is held in memory. The page
// gathers a room's triangles, SLICE milliseconds between frames, and a worker (shadeworker.js) does
// the rest; the worker goes once no room is waiting. Where there can be no worker, or it fails, the
// page works the cells out too, SLICE milliseconds between frames.
const waiting = [];                                 // { zone, how, around, land }
let job = null;                                     // the one being baked: also { id, asked, late }
let due = null;
let since = null;                                   // when the first of those waiting could have been begun: the build holds the page till then
let ids = 0;
let worker = null;
let alone = false;                                  // no worker is to be had

// Where the visitor last looked from, of what is drawn straight to the screen (not a mirror's or a sky's view).
let eye = null;
function seen(renderer, scene, camera) {
  if (renderer?.getRenderTarget?.() === null) eye = { scene, camera };
}
const spot = new THREE.Vector3();
const inward = new THREE.Matrix4();
function distance({ zone, around }) {
  if (!eye) return Infinity;
  let root = zone;
  while (root.parent) root = root.parent;
  if (root !== eye.scene) return Infinity;
  return around.distanceToPoint(spot.setFromMatrixPosition(eye.camera.matrixWorld).applyMatrix4(inward.copy(zone.matrixWorld).invert()));
}

function soon(ms = 0) {
  clearTimeout(due);
  due = setTimeout(next, ms);
}
function next() {
  if (job) return;
  if (!waiting.length) {
    worker?.terminate();
    worker = eye = since = null;
    return;
  }
  let [pick, least] = [0, Infinity];
  waiting.forEach((entry, i) => {
    const d = distance(entry);
    if (d < least) [pick, least] = [i, d];          // of those as near, the first that asked
  });
  since ??= clock();
  if (least === Infinity && clock() - since < ARRIVE) {
    soon(50);
    return;
  }
  [job] = waiting.splice(pick, 1);
  job.id = ids += 1;
  work(gathering(job.zone, job.how), hand);
}
// Work through `steps` between frames, then call `then` with what they come to.
function work(steps, then) {
  const turn = () => {
    const until = clock() + SLICE;
    try {
      let step = steps.next();
      while (!step.done && clock() < until) step = steps.next();
      if (step.done) then(step.value);
      else setTimeout(turn, 0);
    } catch (error) {
      console.error('FAILED: a room is left without its shade.', error);
      done();
    }
  };
  setTimeout(turn, 0);
}
function done() {
  clearTimeout(job?.late);
  job = null;
  soon();
}
function finish(worked, by) {
  job.land(textured(job.asked, worked), by);
  done();
}
// What was gathered goes to the worker; its triangles are then the page's no more.
function hand(asked) {
  if (!asked) {
    done();
    return;
  }
  job.asked = asked;
  if (!hire()) {
    here();
    return;
  }
  const { tris, from, size, cell, reach } = asked;
  job.late = setTimeout(() => failed('no answer'), PATIENCE);
  try {
    worker.postMessage({ id: job.id, tris, from, size, cell, reach }, tris.map((list) => list.buffer));
  } catch (error) {
    failed(error);
  }
}
function here() {
  work(cells(job.asked), (worked) => finish(worked, 'page'));
}
function hire() {
  if (worker || alone) return worker;
  try {
    worker = new Worker(new URL('./shadeworker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      if (data.id !== job?.id) return;
      if (data.error) failed(data.error);
      else finish(data, 'worker');
    };
    worker.onerror = (event) => failed(event?.message || 'it did not start');
    worker.onmessageerror = () => failed('its answer could not be read');
  } catch {
    alone = true;
    worker = null;
  }
  return worker;
}
// The worker is given up for good, and the room it had, if any, is gathered again and done by the page.
function failed(why) {
  console.warn('Rooms take their shade from the page itself, as its worker failed:', why);
  alone = true;
  worker?.terminate();
  worker = null;
  if (!job?.late) return;
  clearTimeout(job.late);
  job.late = null;
  work(gathering(job.zone, job.how), (asked) => {
    job.asked = asked;
    if (asked) here();
    else done();
  });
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
