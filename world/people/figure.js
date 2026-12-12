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
import { clone } from '../../vendor/three/addons/utils/SkeletonUtils.js';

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
// triangles it has and its walk (gait).
export async function readFigure(bytes) {
  const gltf = await new GLTFLoader().parseAsync(bytes, '');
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
  return { root, clips, height: box.max.y - box.min.y, triangles, gait: walk ? gait(root, walk) : { speed: 0, slide: 0 } };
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
    worked.set(figure.root, { root, mixer: new THREE.AnimationMixer(root), meshes, picks, clips: new Map(), playing: null, ms: 0 });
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

// The figure posed at a clip's time, its picked vertices put into a room.
function poseInto(state, clip, time, room, scale) {
  if (state.playing !== clip) {
    state.mixer.stopAllAction();
    state.mixer.clipAction(clip).reset().play();
    state.playing = clip;
  }
  state.mixer.setTime(time);
  state.root.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  state.meshes.forEach((mesh, m) => {
    for (const i of state.picks[m]) {
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
      const x = v.x * scale;
      const z = v.z * scale;
      const far = Math.hypot(x, z);
      const slab = Math.min(ENVELOPE_SLABS - 1, Math.max(0, Math.floor((v.y * scale) / ENVELOPE_SLAB)));
      const bin = Math.min(BINS - 1, Math.floor(((Math.atan2(x, z) + Math.PI) / (2 * Math.PI)) * BINS));
      const at = slab * BINS + bin;
      if (far > room.sectors[at]) room.sectors[at] = far;
      if (far > room.reach[slab]) room.reach[slab] = far;
    }
  });
}

// Works out up to budget poses of the figure's clips at a scale, the clips named in first before
// the rest (only those, given only); gives how many it worked out (0 when every clip is done).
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
    const poses = Math.max(1, Math.ceil(clip.duration / ENVELOPE_STEP)) + 1;
    while (!room.done && done < budget) {
      poseInto(state, clip, Math.min(clip.duration, (clip.duration * room.next) / (poses - 1 || 1)) * 0.99999, room, scale);
      room.next += 1;
      done += 1;
      if (room.next >= poses) {
        room.done = true;
        room.most = Math.max(...room.reach);
      }
    }
    if (done >= budget) break;
  }
  state.ms += clock() - started;
  return done;
}

// How long a figure's rooms have taken to work out so far, in milliseconds.
export const figureWork = (figure) => worked.get(figure.root)?.ms ?? 0;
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
