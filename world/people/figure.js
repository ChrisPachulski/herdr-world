// A rigged figure read from a .glb: a skinned mesh on a humanoid skeleton with its clips (README.md
// says what a file must be). It is read once and kept; each pilot is a copy that shares the
// geometry, the materials and the clips and has only its own skeleton and its own mixer, so a
// copy costs its bones and nothing more. The reader is three's own (GLTFLoader, with SkeletonUtils
// to copy a skinned tree), so a file is read the same whatever made it: a generator and an
// auto-rigger, Blender or a hand.
//
// Bones are known by their Mixamo names with any "mixamorig" prefix taken off, so a clip made for
// one figure is bound to another by name. The walk is measured as it is read (gait): how fast a
// planted foot goes back under the body is the pace the figure must be moved at for its feet to
// stay put, and how far a planted foot still drifts at that pace is the slide.
import { THREE } from '../../storyboard/rig.js';
import { GLTFLoader } from '../../vendor/three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../../vendor/three/addons/libs/meshopt_decoder.module.js';
import { clone } from '../../vendor/three/addons/utils/SkeletonUtils.js';
import { WAIT, digestOf, soundRoom, openRooms } from './reach.js';

export const CLIPS = ['idle', 'walk', 'look', 'work', 'salute', 'ease'];

// More clips a figure may carry beside those (README.md): other idles and looks (idle-2, look-2 ...),
// habits (habit-1, habit-2 ...: short gestures played once while idling) and greet (its own
// greeting, played once in place of the salute).
export const MORE = /^(idle-\d+|look-\d+|habit-\d+|greet)$/;

// The kind of a clip by its name: idle-2 is an idle, look-3 a look, habit-1 a habit; any other is
// its own.
export function kindOf(name) {
  const match = /^(idle|look|habit)(-\d+)?$/.exec(name);
  return match ? match[1] : name;
}

// A figure's clips of a kind, by name, the plain one (idle, look) first and the rest in number order.
export function clipsOfKind(clips, kind) {
  const number = (name) => Number(name.split('-')[1] ?? 0);
  return [...clips.keys()].filter((name) => kindOf(name) === kind).sort((a, b) => number(a) - number(b));
}

// A pilot faces the owner with the hall's light behind it, so its face read dark at arm's length:
// each of its maps is laid on again as a little light of its own (emissive), FILL of it. At 0.4 the
// face reads at arm's length and nothing glows from 10 m; a little under, so the astronaut does
// not look lit from inside.
export const FILL = 0.35;

// A figure's materials given the fill: one with a colour map shines that map; one painted by its
// vertices (the stand-in) is left, since an emissive colour is not tinted by them.
function filled(material) {
  if (!material.map || !material.emissive) return;
  material.emissiveMap = material.map;
  material.emissive.setRGB(1, 1, 1);
  material.emissiveIntensity = FILL;
  material.needsUpdate = true;
}
export const FEET = ['LeftFoot', 'RightFoot'];

// A bone's name as the page knows it: without Mixamo's prefix ("mixamorig:Hips", which three
// reads as "mixamorigHips", is Hips).
export function boneName(name) {
  return name.replace(/^mixamorig\d*[:_]?/i, '');
}

// A clip with its tracks bound by the page's bone names and its first key at nought, so it loops
// on its own length.
function settled(clip) {
  const start = Math.min(...clip.tracks.map((track) => track.times[0]));
  const tracks = clip.tracks.map((track) => {
    const out = track.clone();
    const dot = out.name.lastIndexOf('.');
    out.name = boneName(out.name.slice(0, dot)) + out.name.slice(dot);
    if (start > 0) out.shift(-start);
    return out;
  });
  return new THREE.AnimationClip(clip.name.toLowerCase(), -1, tracks);
}

// How a walk clip goes, played in place on the figure's own tree: { speed, slide, low } in the
// file's metres. speed is how fast a planted foot goes back (a foot counts as planted within 4 mm
// of its lowest); slide is the most a planted foot moves over the floor while the figure goes
// forward at that speed; low is how high the feet's bones stand over the floor when planted.
export function gait(root, clip, samples = 240) {
  const mixer = new THREE.AnimationMixer(root);
  const action = mixer.clipAction(clip);
  action.play();
  const bones = FEET.map((name) => root.getObjectByName(name));
  if (bones.some((bone) => !bone)) throw new Error('the figure has no ' + FEET.join(' and '));
  const at = new THREE.Vector3();
  const tracks = bones.map(() => []);
  for (let i = 0; i <= samples; i += 1) {
    const t = (clip.duration * i) / samples;
    mixer.setTime(t);
    root.updateMatrixWorld(true);
    bones.forEach((bone, k) => {
      bone.getWorldPosition(at);
      tracks[k].push({ t, x: at.x, y: at.y, z: at.z });
    });
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(root);
  const planted = (track) => {
    const low = Math.min(...track.map((p) => p.y));
    return track.map((p) => p.y < low + 0.004);
  };
  const rates = [];
  tracks.forEach((track) => {
    const down = planted(track);
    for (let i = 1; i < track.length; i += 1) if (down[i] && down[i - 1]) rates.push(-(track[i].z - track[i - 1].z) / (track[i].t - track[i - 1].t));
  });
  rates.sort((a, b) => a - b);
  const speed = rates.length ? rates[Math.floor(rates.length / 2)] : 0;
  // Each stretch a foot is down, with the body going forward at speed: how far the foot moves.
  let slide = 0;
  tracks.forEach((track) => {
    const down = planted(track);
    let from = null;
    for (let i = 0; i < track.length; i += 1) {
      if (!down[i]) {
        from = null;
        continue;
      }
      const x = track[i].x;
      const z = track[i].z + speed * track[i].t;
      if (!from) from = { x, z };
      slide = Math.max(slide, Math.hypot(x - from.x, z - from.z));
    }
  });
  const low = Math.min(...tracks.flat().map((p) => p.y));
  return { speed, slide, low };
}

// A figure from a .glb's bytes: its tree, its clips by name, how tall it stands, how many
// triangles it has, its walk (gait) and the digest of its bytes (digest). Its rooms kept from an
// earlier visit (reach.js) are asked for before the file is parsed and put on it as it is read
// (keptRooms), waiting for them WAIT milliseconds at the most.
export async function readFigure(bytes) {
  const digest = await digestOf(bytes).catch(() => null);
  const asked = digest ? askRooms(reachKey(digest)) : null;
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes, '');
  const root = gltf.scene;
  let triangles = 0;
  let skinned = 0;
  root.traverse((child) => {
    if (child.isBone) child.name = boneName(child.name);
    if (child.isMesh) {
      const geometry = child.geometry;
      triangles += (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
      if (child.isSkinnedMesh) skinned += 1;
      child.castShadow = false;                     // the deck's shadows are drawn only when a bay changes; a figure carries its own
      child.receiveShadow = true;
      [child.material].flat().forEach(filled);
    }
  });
  if (!skinned) throw new Error('the figure has no skinned mesh');
  const clips = new Map(gltf.animations.map((clip) => settled(clip)).map((clip) => [clip.name, clip]));
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const walk = clips.get('walk');
  const figure = { root, clips, height: box.max.y - box.min.y, triangles, gait: walk ? gait(root, walk) : { speed: 0, slide: 0 } };
  if (digest) figure.digest = digest;
  if (asked) await keptRooms(figure, asked);
  return figure;
}

// The room a figure takes, clip by clip, so a pilot plays a clip only where it fits beside its
// ship (pilots.js). Worked out from the figure's own posed skin: up to PICKS of its vertices, posed
// every ENVELOPE_STEP seconds through the clip (SkinnedMesh.getVertexPosition), each read as the
// level line from the figure's upright axis out to it. Per slab of SLAB metres from the floor up
// (solid.js, its last slab everything over 3.75 m), and per one of BINS bearings round the axis in
// the figure's own frame (0 its +z, where it faces), the furthest any such line reaches: so for a
// clip, how far the figure reaches by height at any heading (reach, the most over its bearings)
// and where it reaches at one heading (sectors). Both are in the hall's metres, at the scale a
// pilot is shown at.
//
// It is worked out lazily, a few poses at a time (workOnFigure), since a figure from a scan has
// 75,000 vertices and a dozen clips, and kept on the figure's tree for every copy of it: the clip
// itself is the key, so a clip made again (another figure, or a test's own) is worked out anew.
export const BINS = 120;
export const ENVELOPE_STEP = 0.05;
export const ENVELOPE_SLAB = 0.25;                  // metres: as solid.js SLAB
export const ENVELOPE_SLABS = 16;
const PICKS = 800;
const worked = new WeakMap();                       // a figure's tree -> its posed copy, the vertices it reads and each clip's room

// The version of how a room is worked out. Raise it with any change to what a room holds or how it
// is worked out (here, or in how three poses a skinned mesh), so rooms kept in a browser under the
// old one (reach.js) are never read again and are deleted. people.test.mjs pins it with a checksum
// of the committed figures' rooms.
export const REACH_VERSION = 1;

// The key a figure's rooms are kept under, from the digest of its file: the version, three's
// revision, the digest and everything a room is worked out with. A kept room is the key, its
// scale and its clip's name.
export const reachKey = (digest, version = REACH_VERSION) => ['reach', version, THREE.REVISION, digest, PICKS, ENVELOPE_STEP, ENVELOPE_SLAB, ENVELOPE_SLABS, BINS].join('|');

// Where rooms are kept: by default the IndexedDB store (reach.js openRooms), in a page that has
// IndexedDB, and none in node. keepRooms(store) gives another, a test's, and keepRooms(null) none;
// wait is how long a figure's reading waits for its kept rooms. With no store, nothing is asked
// for and nothing kept.
let store;
let wait = WAIT;
let slow = null;                                    // the store that last let a reading go on without its answer: the next ones do not wait for it
let warnedPut = false;
export function keepRooms(next, { wait: ms = WAIT } = {}) {
  store = next;
  wait = ms;
  slow = null;
  warnedPut = false;
}
function storeOf() {
  if (store === undefined) {
    try {
      store = openRooms(REACH_VERSION);
    } catch {
      store = null;
    }
  }
  return store;
}
const LATE = Symbol('late');

// A figure's kept rooms asked for: answer, every room kept under key (null for none, or for any
// error), and first, the answer or LATE when wait has gone by first. A store slow for one figure
// is not waited for again until it has answered.
function askRooms(key) {
  const keep = storeOf();
  if (!keep) return null;
  let answer;
  try {
    answer = Promise.resolve(keep.all(key));
  } catch {
    return null;
  }
  answer = answer.then((records) => {
    if (slow === keep) slow = null;
    return records;
  }, () => null);
  let timer;
  const late = new Promise((resolve) => {
    timer = setTimeout(resolve, slow === keep ? 0 : wait, LATE);
  });
  const first = Promise.race([answer, late]).then((got) => {
    clearTimeout(timer);
    if (got === LATE) slow = keep;
    return got;
  });
  return { key, answer, first };
}

// The kept rooms put on a figure as it is read: those that came in time at once, those that come
// late when they come, each only where that room is not finished by then.
async function keptRooms(figure, asked) {
  const got = await asked.first;
  if (got !== LATE) takeRooms(figure, asked.key, got);
  else asked.answer.then((records) => takeRooms(figure, asked.key, records));
}

// Kept rooms put on a figure as finished, once each is sound (reach.js soundRoom) and, once a clip,
// the figure posed in the middle of the clip lies within each of its rooms, to 1e-4 m. One room
// failing throws every kept room of the figure away: deleted from the store and worked out again.
// Nothing here fails the figure's reading: an error is taken for nothing kept.
function takeRooms(figure, key, records) {
  try {
    if (!Array.isArray(records) || !records.length) return;
    const found = new Map();                        // clip -> scale -> room
    let sound = true;
    for (const record of records) {
      const clip = figure.clips.get(record?.clip);
      const room = clip && record.figure === key && typeof record.scale === 'number' && record.scale > 0 ? soundRoom(record, ENVELOPE_SLABS, BINS) : null;
      if (!room) {
        sound = false;
        break;
      }
      if (!found.has(clip)) found.set(clip, new Map());
      found.get(clip).set(record.scale, { ...room, next: posesOf(clip), done: true, kept: true });
    }
    const state = sound ? stateOf(figure) : null;
    if (sound) for (const [clip, rooms] of found) if (!fitsKept(state, clip, rooms)) {
      sound = false;
      break;
    }
    if (!sound) {
      console.warn('The rooms kept for a pilot figure do not match it; they are thrown away and worked out again (' + key + ').');
      try {
        Promise.resolve(storeOf()?.delete(key)).catch(() => {});
      } catch {
        // deleted or not, they are not used
      }
      return;
    }
    for (const [clip, rooms] of found) {
      if (!state.clips.has(clip)) state.clips.set(clip, new Map());
      const own = state.clips.get(clip);
      for (const [scale, room] of rooms) {
        if (own.get(scale)?.done) continue;
        own.set(scale, room);
        state.kept += 1;
      }
    }
  } catch {
    // nothing kept
  }
}

// Whether the figure posed in the middle of a clip (at one of the times workOnFigure poses it) has
// every picked vertex within the clip's kept rooms, at each of their scales.
function fitsKept(state, clip, rooms) {
  let fits = true;
  const at = {};
  posed(state, clip, timeOf(clip, Math.floor((posesOf(clip) - 1) / 2)), (v) => {
    for (const [scale, room] of rooms) {
      placeOf(v, scale, at);
      if (at.far > room.sectors[at.at] + 1e-4 || at.far > room.reach[at.slab] + 1e-4) fits = false;
    }
  });
  state.checked += 1;
  return fits;
}

// A room finished for a figure read from a file, kept (fire and forget): an error is said once.
function keepRoom(figure, scale, clip, room) {
  const keep = figure.digest ? storeOf() : null;
  if (!keep) return;
  const said = (error) => {
    if (!warnedPut) console.warn('A pilot figure\'s room could not be kept; it is worked out again next time.', error);
    warnedPut = true;
  };
  const record = { figure: reachKey(figure.digest), version: REACH_VERSION, scale, clip, reach: room.reach.slice(), sectors: room.sectors.slice(), most: room.most };
  try {
    Promise.resolve(keep.put(record)).catch(said);
  } catch (error) {
    said(error);
  }
}

function stateOf(figure) {
  if (!worked.has(figure.root)) {
    const root = clone(figure.root);
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    root.scale.setScalar(1);
    const meshes = [];
    root.traverse((child) => child.isSkinnedMesh && meshes.push(child));
    const total = meshes.reduce((sum, mesh) => sum + mesh.geometry.attributes.position.count, 0);
    const picks = meshes.map((mesh) => {
      const count = mesh.geometry.attributes.position.count;
      const step = Math.max(1, Math.round(total / PICKS));
      const out = [];
      for (let i = 0; i < count; i += step) out.push(i);
      return out;
    });
    worked.set(figure.root, { root, mixer: new THREE.AnimationMixer(root), meshes, picks, clips: new Map(), playing: null, ms: 0, poses: 0, checked: 0, kept: 0, fades: 0, fadeMs: 0 });
  }
  return worked.get(figure.root);
}

// A clip's room at a scale, worked out to its end, or null while it is not.
export function envelopeOf(figure, name, scale) {
  const clip = figure.clips.get(name);
  if (!clip) return null;
  const room = worked.get(figure.root)?.clips.get(clip)?.get(scale);
  return room?.done ? room : null;
}

// How many poses a clip's room is worked out from, and the time of the kth.
const posesOf = (clip) => Math.max(1, Math.ceil(clip.duration / ENVELOPE_STEP)) + 1;
const timeOf = (clip, k, poses = posesOf(clip)) => Math.min(clip.duration, (clip.duration * k) / (poses - 1 || 1)) * 0.99999;

// The figure posed at a clip's time, each picked vertex given to visit in the figure's own frame.
function posed(state, clip, time, visit) {
  if (state.playing !== clip) {
    state.mixer.stopAllAction();
    state.mixer.clipAction(clip).reset().play();
    state.playing = clip;
  }
  state.mixer.setTime(time);
  state.root.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  state.meshes.forEach((mesh, m) => {
    for (const i of state.picks[m]) visit(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld));
  });
}

// Where a posed vertex falls in a room at a scale, into out: far, how far its level line from the
// axis reaches, its slab and its sector (at).
function placeOf(v, scale, out) {
  const x = v.x * scale;
  const z = v.z * scale;
  out.far = Math.hypot(x, z);
  out.slab = Math.min(ENVELOPE_SLABS - 1, Math.max(0, Math.floor((v.y * scale) / ENVELOPE_SLAB)));
  const bin = Math.min(BINS - 1, Math.floor(((Math.atan2(x, z) + Math.PI) / (2 * Math.PI)) * BINS));
  out.at = out.slab * BINS + bin;
  return out;
}

// The figure posed at a clip's time, its picked vertices put into a room.
function poseInto(state, clip, time, room, scale) {
  const at = {};
  posed(state, clip, time, (v) => {
    placeOf(v, scale, at);
    if (at.far > room.sectors[at.at]) room.sectors[at.at] = at.far;
    if (at.far > room.reach[at.slab]) room.reach[at.slab] = at.far;
  });
  state.poses += 1;
}

// Works out up to budget poses of the figure's clips at a scale, the clips named in first before
// the rest (only those, given only); gives how many it worked out (0 when every clip is done). A
// room finished for a figure read from a file is kept (keepRoom).
export function workOnFigure(figure, scale, budget, first = [], { only = false } = {}) {
  const state = stateOf(figure);
  const names = [...first.filter((name) => figure.clips.has(name)), ...(only ? [] : [...figure.clips.keys()].filter((name) => !first.includes(name)))];
  let done = 0;
  const started = clock();
  for (const name of names) {
    const clip = figure.clips.get(name);
    if (!state.clips.has(clip)) state.clips.set(clip, new Map());
    const rooms = state.clips.get(clip);
    if (!rooms.has(scale)) rooms.set(scale, { reach: new Float32Array(ENVELOPE_SLABS), sectors: new Float32Array(ENVELOPE_SLABS * BINS), next: 0, done: false });
    const room = rooms.get(scale);
    const poses = posesOf(clip);
    while (!room.done && done < budget) {
      poseInto(state, clip, timeOf(clip, room.next, poses), room, scale);
      room.next += 1;
      done += 1;
      if (room.next >= poses) {
        room.done = true;
        room.most = Math.max(...room.reach);
        keepRoom(figure, scale, name, room);
      }
    }
    if (done >= budget) break;
  }
  state.ms += clock() - started;
  return done;
}

// The room a cross-fade takes, as three plays it on a copy (figure.js copyOf play): from (a clip's
// name, its time and the rate it plays at) fading out from full weight while to fades in from
// nought, each weight going straight to the other over fade seconds and each clip's time going on
// at its rate, posed every ENVELOPE_STEP seconds of the fade and at its end and put into a room as a
// clip's poses are. A mixed pose is not either clip's: the Doctor, its walk fading out at a spot by
// the TARDIS where its walk and its idle each fit, put a foot 3.5 cm into the hull with the two
// half and half (2026-12-12). So a pilot crosses from one clip to another only where this room fits
// (pilots.js crossable).
export function fadeRoomOf(figure, scale, from, to, fade) {
  const state = stateOf(figure);
  const room = { reach: new Float32Array(ENVELOPE_SLABS), sectors: new Float32Array(ENVELOPE_SLABS * BINS) };
  const clips = [from, to].map((side) => figure.clips.get(side.name));
  if (clips.some((clip) => !clip)) return null;
  state.mixer.stopAllAction();
  state.playing = null;
  const actions = clips.map((clip) => state.mixer.clipAction(clip).reset().play());
  const steps = Math.max(1, Math.ceil(fade / ENVELOPE_STEP));
  const at = {};
  const v = new THREE.Vector3();
  const started = clock();
  for (let k = 0; k <= steps; k += 1) {
    const t = (fade * k) / steps;
    [from, to].forEach((side, i) => {
      const length = clips[i].duration || 1;
      actions[i].time = (((side.time + side.rate * t) % length) + length) % length;
      actions[i].setEffectiveWeight(i ? k / steps : 1 - k / steps);
    });
    state.mixer.update(0);
    state.root.updateMatrixWorld(true);
    state.meshes.forEach((mesh, m) => {
      for (const i of state.picks[m]) {
        mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
        placeOf(v, scale, at);
        if (at.far > room.sectors[at.at]) room.sectors[at.at] = at.far;
        if (at.far > room.reach[at.slab]) room.reach[at.slab] = at.far;
      }
    });
  }
  for (const action of actions) action.setEffectiveWeight(1);   // as every other posing of this copy plays a clip alone
  state.mixer.stopAllAction();
  state.fades += 1;
  state.fadeMs += clock() - started;
  room.most = Math.max(...room.reach);
  return room;
}

// How long a figure's rooms have taken to work out so far, in milliseconds.
export const figureWork = (figure) => worked.get(figure.root)?.ms ?? 0;
// How many poses of a figure have been worked out (poses), posed to check its kept rooms (checked),
// how many of its rooms were put on it from those kept (kept), and how many cross-fades have been
// fitted (fades, fadeRoomOf) and in how many milliseconds (fadeMs).
export const figurePoses = (figure) => {
  const state = worked.get(figure.root);
  return { poses: state?.poses ?? 0, checked: state?.checked ?? 0, kept: state?.kept ?? 0, fades: state?.fades ?? 0, fadeMs: state?.fadeMs ?? 0 };
};
const clock = () => globalThis.performance?.now() ?? Date.now();

// The figure at url; when that file is not there (the generated figure withheld), the stand-in
// beside this file, said in the console as a warning.
export const STANDIN = new URL('./standin.glb', import.meta.url);

// The ships' own pilots: cast/cast.json beside this file, when it is there, names for a ship (by
// its id) one or two figure files in that folder, { "<ship>": ["<file>.glb", "<file>.glb"] }. The
// folder is kept out of git (.gitignore here), so a checkout without it has the one figure by the
// original-design ships and nobody by the guest ships (pilots.js crewOf). Each of the ship's figures keeps its own height, clips and walk.
export const CAST = new URL('./cast/cast.json', import.meta.url);

export async function fetchFigure(url) {
  const response = await fetch(url);
  if (!response.ok) throw Object.assign(new Error('the figure ' + url + ' did not load (' + response.status + ')'), { status: response.status });
  return readFigure(await response.arrayBuffer());
}

// The cast from its manifest, each file read with load(url): a Map of ship id to its figures, at
// most two. A file that does not load is said in the console once and left out; a ship named here
// keeps its entry even with none left, so it has nobody, never the one figure (pilots.js crewOf).
export async function readCast(manifest, load, base = CAST) {
  const out = new Map();
  for (const [ship, files] of Object.entries(manifest ?? {})) {
    const figures = [];
    for (const name of [files].flat().slice(0, 2)) {
      try {
        figures.push(await load(new URL(name, base)));
      } catch (error) {
        console.warn('The pilot ' + name + ' for ' + ship + ' did not load; it is left out.', error);
      }
    }
    out.set(ship, figures);
  }
  return out;
}

// Read the manifest once. The people named in it come out with their ship,
// including a ship towed in later. Cache the promise so paired ships can
// share one file even if they arrive in the same frame.
export function createCast(manifest, fetch = fetchFigure) {
  const figures = new Map(Object.keys(manifest).map((id) => [id, []]));
  const files = new Map();
  const ships = new Map();
  const once = (url) => {
    if (!files.has(url.href)) files.set(url.href, fetch(url));
    return files.get(url.href);
  };
  function load(id) {
    if (!figures.has(id)) return;
    if (!ships.has(id)) {
      const pending = readCast({ [id]: manifest[id] }, once).then((cast) => {
        figures.set(id, cast.get(id));
      });
      ships.set(id, pending);
    }
    return ships.get(id);
  }
  return { figures, load };
}

// The one figure every ship's pilot is, with the ships' own cast on it (figure.cast).
export async function loadFigure(url, fallback = STANDIN) {
  let figure;
  try {
    figure = await fetchFigure(url);
  } catch (error) {
    if (error.status !== 404 || !fallback || String(fallback) === String(url)) throw error;
    console.warn('The figure ' + url + ' is not there; the stand-in is read instead.');
    figure = await fetchFigure(fallback);
  }
  const response = await fetch(CAST).catch(() => null);
  const manifest = response?.ok ? await response.json().catch(() => null) : null;
  // The cast is kept out of the repository (cast/.gitignore): a fresh checkout has none, and said nothing.
  if (!manifest) console.warn("The ships' own pilots and crew are not on this machine (world/people/cast): every ship has the astronaut, and nobody is aboard.");
  const cast = createCast(manifest ?? {});
  figure.cast = cast.figures;
  figure.loadCast = cast.load;
  return figure;
}

// A copy of a figure to pose on its own: its root, its mixer and an action for each clip. play()
// fades from what it plays to a clip, from at (a share of the clip's length) into it; start() puts
// it in a clip at once, from at, whatever it played before.
export function copyOf(figure) {
  const root = clone(figure.root);
  const mixer = new THREE.AnimationMixer(root);
  const actions = new Map([...figure.clips].map(([name, clip]) => [name, mixer.clipAction(clip)]));
  const feet = FEET.map((name) => root.getObjectByName(name));
  let now = null;
  return {
    root,
    mixer,
    actions,
    feet,
    playing: () => now,
    play(name, fade = 0.35, at = 0) {
      const next = actions.get(name) ?? actions.get('idle');
      if (!next || next === actions.get(now)) return;
      next.reset();
      next.time = at * next.getClip().duration;
      next.setEffectiveWeight(1);
      next.play();
      const was = actions.get(now);
      if (was) was.crossFadeTo(next, fade, false);
      now = actions.get(name) ? name : 'idle';
    },
    start(name, at = 0) {
      mixer.stopAllAction();
      now = null;
      this.play(name, 0, at);
    },
  };
}
