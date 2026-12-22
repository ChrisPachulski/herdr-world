// The hall's still meshes gathered for the curved glass's pass (warp.js, mirror.js drawWarp). That
// pass draws the hall once more, and what it costs is the number of things drawn: thousands of
// small meshes, most of them parts of ships standing in their berths. Here every plain mesh that
// stands still is laid, with the others of its root (a docked ship, or the hall) that are drawn
// alike, into one mesh, and the pass draws that instead: the same triangles in the same places,
// in a few hundred draws.
//
// Drawn alike: the same material; or materials the same in everything, which then share one of
// them; or (GATHER.share 'finish') materials the same in everything but colour, glow, roughness
// and metalness, which are then carried by each corner instead and read unblended (flat), so each
// face is shaded with the very values its own material had.
//
// What moves is left as it was: a mesh whose place changes while its root stands still is drawn
// by itself from then on, a root that moves (a ship towed or flying) is drawn mesh by mesh until
// it has stood GATHER.steady passes, and a material that changes takes its meshes out until it
// rests. Only the pass sees the gathered meshes; the hall itself is not touched.
//
// The owner's own view of the hall is drawn the same way (still.js), from a gatherer of its own
// with rules of its own (createGather's "rules": any of GATHER's values, and five more that only
// that view asks for: "tinted", "shine", "shadows", "culled" and "rigid", told where they are read).
import { THREE } from '../storyboard/rig.js';
import { LEAN } from './lean.js';

export const GATHER = {
  on: LEAN,                                         // off only to compare against the pass drawn mesh by mesh (?lean=0)
  share: 'finish',                                  // which materials share a draw: 'none' (each its own), 'same' (alike in everything), 'finish' (alike but for colour, glow and finish)
  sheer: true,                                      // see-through meshes are gathered too
  steady: 2,                                        // passes a set of meshes stands unchanged before it is gathered, doubled each time it is found changed, up to
  patience: 64,                                     // this many
  restless: 3,                                      // changes of place, its root standing still, after which a mesh is left out for good
  budget: 4,                                        // milliseconds of gathering in one pass (always at least one set)
  idle: 120,                                        // passes a set is kept without being asked for (looked for every so many passes)
  wide: 30,                                         // metres: a mesh of greater radius than this is laid in chunks, its faces sorted by where they stand, each chunk of
  cell: 12,                                         // this many metres square in plan (a drawing that shows only part of the hall then draws only those chunks of it)
};

const SKIP = new Set(['uuid', 'name', 'version', 'userData', '_listeners', 'onBeforeCompile', 'customProgramCacheKey']);
const FINISH = new Set(['color', 'emissive', 'emissiveIntensity', 'roughness', 'metalness']);
const CARRIED = ['position', 'normal', 'uv', 'uv1', 'uv2', 'uv3', 'tangent', 'color'];
const said = (v) => {
  if (v === null || v === undefined) return String(v);
  if (typeof v === 'function') return 'f';
  if (typeof v !== 'object') return String(v);
  if (v.isColor) return v.r + ',' + v.g + ',' + v.b;
  if (v.isTexture) return 't' + v.uuid;
  if (typeof v.toArray === 'function') return v.toArray().join(',');
  if (Array.isArray(v)) return '[' + v.map(said).join(' ') + ']';
  return '{' + Object.keys(v).sort().map((k) => k + ':' + said(v[k])).join(' ') + '}';
};

// Whether a material's colour, glow and finish can be carried by the corners instead: three's own
// lit and unlit materials, where each of them only multiplies.
export function carries(material) {
  return (material.isMeshStandardMaterial || material.isMeshBasicMaterial || material.isMeshLambertMaterial || material.isMeshPhongMaterial || material.isMeshToonMaterial) === true && material.vertexColors === false;
}
// The same for a material whose corners already carry a colour of their own (a Blender model's
// baked shade): that colour multiplies too, so the material's goes beside it (rules.tinted).
export function carriesTinted(material) {
  return (material.isMeshStandardMaterial || material.isMeshBasicMaterial || material.isMeshLambertMaterial || material.isMeshPhongMaterial || material.isMeshToonMaterial) === true;
}

// All that makes a material draw as it does, as text: every value it holds but its name and, with
// "finish" false, its colour, glow, roughness and metalness.
export function likeness(material, finish = true, shine = true) {
  let out = material.type;
  for (const key of Object.keys(material)) {
    if (SKIP.has(key) || (!finish && FINISH.has(key)) || (!shine && key === 'envMapIntensity')) continue;
    out += ';' + key + '=' + said(material[key]);
  }
  return out;
}

// What the corners carry for a material: its colour, its glow (as three gives it to the shader,
// already times its strength), its roughness and metalness.
export function finishOf(material) {
  const c = material.color;
  const e = material.emissive;
  const k = material.emissiveIntensity ?? 1;
  return [c ? c.r : 1, c ? c.g : 1, c ? c.b : 1, e ? e.r * k : 1, e ? e.g * k : 1, e ? e.b * k : 1, material.roughness ?? 1, material.metalness ?? 1];
}

// How brightly a material shows the hall in itself: carried by the corners too where rules.shine
// asks (a lit material that has a reflection map; any other is 1).
export const shineOf = (material) => (material.isMeshStandardMaterial && material.envMap ? material.envMapIntensity ?? 1 : 1);

// A material that draws as "like" does, but for the colour, glow and finish, which it takes from
// each corner (gatherTint, gatherGlow, gatherFinish), unblended across a face. With "shine" its
// reflection's strength comes from each corner as well (gatherShine). It is made upon
// "like" itself rather than copied: three draws solid things in the order of their materials'
// numbers, and where two faces lie at one depth the later one shows, so the twin must stand in
// that order where its like stands. All it does not set here it reads from its like.
export function carried(like, shine = false) {
  const twin = Object.create(like);
  twin._listeners = undefined;
  twin.version = like.version;
  twin.color = new THREE.Color(1, 1, 1);
  if (like.emissive) { twin.emissive = new THREE.Color(1, 1, 1); twin.emissiveIntensity = 1; }
  if (like.roughness !== undefined) { twin.roughness = 1; twin.metalness = 1; }
  if (shine) twin.envMapIntensity = 1;
  twin.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 gatherTint;\nattribute vec3 gatherGlow;\nattribute vec2 gatherFinish;\nflat varying vec3 vGatherTint;\nflat varying vec3 vGatherGlow;\nflat varying vec2 vGatherFinish;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvGatherTint = gatherTint;\n\tvGatherGlow = gatherGlow;\n\tvGatherFinish = gatherFinish;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nflat varying vec3 vGatherTint;\nflat varying vec3 vGatherGlow;\nflat varying vec2 vGatherFinish;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.rgb *= vGatherTint;')
      .replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = emissive * vGatherGlow;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n\troughnessFactor *= vGatherFinish.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n\tmetalnessFactor *= vGatherFinish.y;');
    if (!shine) return;
    // three reads the strength in one chunk only, where it lights by the reflection map.
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float gatherShine;\nflat varying float vGatherShine;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvGatherShine = gatherShine;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nflat varying float vGatherShine;')
      .replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replaceAll('envMapIntensity', '( envMapIntensity * vGatherShine )'));
  };
  twin.customProgramCacheKey = () => (shine ? 'gathered-shine' : 'gathered');
  twin.name = 'gathered';
  return twin;
}

// Which of a geometry's values the gathered mesh carries, as text: sets alike in this lie together.
const layouts = new WeakMap();
export function layoutOf(geometry) {
  let made = layouts.get(geometry);
  if (made === undefined) {
    made = '';
    for (const name of CARRIED) { const a = geometry.attributes[name]; if (a) made += name + a.itemSize; }
    layouts.set(geometry, made);
  }
  return made;
}

const RECORD = Symbol('gathered');                  // on each mesh taken: its set, and all that was so when it was laid there
const plainRender = THREE.Object3D.prototype.onBeforeRender;
const plainAfter = THREE.Object3D.prototype.onAfterRender;
const corner = new THREE.Vector3();
const normalTo = new THREE.Matrix3();

// Meshes laid into one, each where it stands: "parts" are [geometry, matrixWorld, finish] (finish
// the eight values of finishOf, or null), "origin" the place the new mesh will stand, so its
// corners are kept near it. Corners are taken to the world, normals and tangents turned with them,
// faces turned back over where a mesh is mirrored; uvs and colours go as they are. The new
// geometry's userData.parts tells each mesh's own stretch of it: { n, start, count } in the index
// and "ball", its bounds in plan where it stands (x, z, radius for each), so a drawing that can
// show only some of the meshes draws only their stretches (mirror.js drawWarp). A mesh wider than
// GATHER.wide (a floor, a ring of the hall) gets a stretch for each square of GATHER.cell metres it
// has faces in, its faces sorted so; "chunk" false leaves its faces in their order (see-through
// faces are drawn in it).
export function lay(parts, origin = new THREE.Vector3(), chunk = true) {
  let corners = 0;
  let indices = 0;
  for (const [geometry] of parts) {
    corners += geometry.attributes.position.count;
    indices += geometry.index ? geometry.index.count : geometry.attributes.position.count;
  }
  const first = parts[0][0];
  const names = CARRIED.filter((name) => first.attributes[name]);
  const sizes = names.map((name) => first.attributes[name].itemSize);
  const data = names.map((name, k) => new Float32Array(corners * sizes[k]));
  const finished = parts.some(([, , finish]) => finish);
  const tint = finished ? new Float32Array(corners * 3) : null;
  const glow = finished ? new Float32Array(corners * 3) : null;
  const finishes = finished ? new Float32Array(corners * 2) : null;
  const shines = parts.some(([, , finish]) => finish && finish.length > 8) ? new Float32Array(corners) : null;
  const index = corners > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
  const starts = [];
  const counts = [];
  const balls = [];
  let at = 0;
  let put = 0;
  for (const [geometry, matrix, finish] of parts) {
    const count = geometry.attributes.position.count;
    const from = put;
    normalTo.getNormalMatrix(matrix);
    names.forEach((name, k) => {
      const a = geometry.attributes[name];
      const size = sizes[k];
      const out = data[k];
      const plain = !a.isInterleavedBufferAttribute && !a.normalized && a.array instanceof Float32Array;
      for (let v = 0; v < count; v += 1) {
        const o = (at + v) * size;
        if (name === 'position' || name === 'normal' || name === 'tangent') {
          if (plain) corner.set(a.array[v * size], a.array[v * size + 1], a.array[v * size + 2]);
          else corner.set(a.getX(v), a.getY(v), a.getZ(v));
          if (name === 'position') corner.applyMatrix4(matrix).sub(origin);
          else if (name === 'normal') corner.applyMatrix3(normalTo).normalize();
          else corner.transformDirection(matrix);
          out[o] = corner.x; out[o + 1] = corner.y; out[o + 2] = corner.z;
          if (size === 4) out[o + 3] = plain ? a.array[v * size + 3] : a.getW(v);
        } else if (plain) {
          for (let c = 0; c < size; c += 1) out[o + c] = a.array[v * size + c];
        } else {
          for (let c = 0; c < size; c += 1) out[o + c] = a.getComponent(v, c);
        }
      }
    });
    if (finished) {
      for (let v = at; v < at + count; v += 1) {
        tint[v * 3] = finish[0]; tint[v * 3 + 1] = finish[1]; tint[v * 3 + 2] = finish[2];
        glow[v * 3] = finish[3]; glow[v * 3 + 1] = finish[4]; glow[v * 3 + 2] = finish[5];
        finishes[v * 2] = finish[6]; finishes[v * 2 + 1] = finish[7];
        if (shines) shines[v] = finish[8] ?? 1;
      }
    }
    const turned = matrix.determinant() < 0;
    const own = geometry.index;
    const n = own ? own.count : count;
    for (let i = 0; i + 2 < n; i += 3) {
      const a = own ? own.getX(i) : i;
      const b = own ? own.getX(i + 1) : i + 1;
      const c = own ? own.getX(i + 2) : i + 2;
      index[put] = at + a;
      index[put + 1] = at + (turned ? c : b);
      index[put + 2] = at + (turned ? b : c);
      put += 3;
    }
    at += count;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    corner.copy(geometry.boundingSphere.center).applyMatrix4(matrix);
    const radius = geometry.boundingSphere.radius * matrix.getMaxScaleOnAxis();
    if (!chunk || radius <= GATHER.wide) {
      starts.push(from);
      counts.push(put - from);
      balls.push(corner.x, corner.z, radius);
      continue;
    }
    // Its faces by the square their middle stands in, then written back square by square.
    const place = data[names.indexOf('position')];
    const cells = new Map();
    for (let i = from; i < put; i += 3) {
      const a = index[i] * 3;
      const b = index[i + 1] * 3;
      const c = index[i + 2] * 3;
      const x = (place[a] + place[b] + place[c]) / 3 + origin.x;
      const z = (place[a + 2] + place[b + 2] + place[c + 2]) / 3 + origin.z;
      const key = (Math.floor(x / GATHER.cell) + 4096) * 8192 + Math.floor(z / GATHER.cell) + 4096;
      let list = cells.get(key);
      if (!list) cells.set(key, list = []);
      list.push(index[i], index[i + 1], index[i + 2]);
    }
    let next = from;
    for (const list of cells.values()) {
      let x0 = Infinity;
      let x1 = -Infinity;
      let z0 = Infinity;
      let z1 = -Infinity;
      for (let j = 0; j < list.length; j += 1) {
        const x = place[list[j] * 3] + origin.x;
        const z = place[list[j] * 3 + 2] + origin.z;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (z < z0) z0 = z;
        if (z > z1) z1 = z;
        index[next + j] = list[j];
      }
      starts.push(next);
      counts.push(list.length);
      balls.push((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2);
      next += list.length;
    }
  }
  const stretches = { n: starts.length, start: Uint32Array.from(starts), count: Uint32Array.from(counts), ball: Float32Array.from(balls) };
  const made = new THREE.BufferGeometry();
  names.forEach((name, k) => made.setAttribute(name, new THREE.BufferAttribute(data[k], sizes[k])));
  if (finished) {
    made.setAttribute('gatherTint', new THREE.BufferAttribute(tint, 3));
    made.setAttribute('gatherGlow', new THREE.BufferAttribute(glow, 3));
    made.setAttribute('gatherFinish', new THREE.BufferAttribute(finishes, 2));
    if (shines) made.setAttribute('gatherShine', new THREE.BufferAttribute(shines, 1));
  }
  made.setIndex(new THREE.BufferAttribute(put === index.length ? index : index.slice(0, put), 1));
  made.computeBoundingSphere();
  made.userData.parts = stretches;
  return made;
}

// The gatherer for one scene. "cutOf(object)" gives a mesh's geometry cut finer for the pass, or a
// falsy value when it needs none; "hook(material)" readies a material for the pass and gives
// whether it can draw there; "own(material)" whether it has a shader step of its own.
// "rules" are this gatherer's own in place of GATHER's (share, sheer, steady and the rest), and:
// tinted, materials whose corners carry a colour of their own share a draw too (carriesTinted);
// shine, a material's reflection strength is carried by the corners with its finish; shadows,
// meshes that cast a shadow are gathered apart from those that do not, and the gathered mesh casts
// as they did; culled, a gathered mesh is left out of a drawing its bounds are outside of, as
// three leaves any mesh out; rigid, a mesh is laid where it stands in its root's own frame (take
// is handed that place, "rel"), and the gathered mesh goes wherever its root goes, so a root that
// moves whole (a ship under tow or in flight, a droid's body) stays gathered and only what moves
// within it is drawn by itself.
export function createGather({ cutOf = () => null, hook = () => true, own = () => false, rules = null } = {}) {
  const rule = (key) => (rules !== null && key in rules ? rules[key] : GATHER[key]);
  const sharing = (material) => rule('share') === 'finish' && (carries(material) || (rule('tinted') === true && carriesTinted(material)));
  const likenessOf = (material) => likeness(material, !sharing(material), !(rule('shine') === true && sharing(material)));
  const finishHere = (material) => (rule('shine') === true ? [...finishOf(material), shineOf(material)] : finishOf(material));
  const rigid = () => rule('rigid') === true;
  const placed = new THREE.Matrix4();
  const group = new THREE.Group();                  // what the pass draws in place of the meshes gathered
  group.name = 'gathered';
  const orders = new Map();                         // a group of its own for each group order the meshes had
  const roots = new WeakMap();                      // each root: its number, where it stood last
  const restless = new WeakSet();                   // meshes left out for good
  const likes = new WeakMap();                      // each material: [version, its likeness as a number, whether shared]
  const numbers = new Map();                        // likeness text to number
  const sets = new Map();                           // key to set
  const touched = [];
  const shown = [];
  let pass = 0;
  let rootCount = 0;
  let alone = null;
  let checking = 0;
  let epoch = 0;
  // Of the last pass: sets asked for, those of them drawn gathered and shown, the meshes those stand
  // for, the meshes of sets not yet laid (drawn by themselves); sets laid since the start.
  const stats = { sets: 0, asked: 0, gathered: 0, shown: 0, hidden: 0, waiting: 0, builds: 0, ms: 0, triangles: 0 };

  // A material's likeness as a number: materials with the same one may share a draw. One that must
  // keep a draw of its own ("lonely") has a number no other has.
  function likeOf(material, lonely) {
    let known = likes.get(material);
    if (!known || known[0] !== material.version || known[3] !== rule('share') || known[4] !== lonely) {
      const shared = rule('share') !== 'none' && !lonely;
      const text = shared ? likenessOf(material) : 'm' + material.uuid;
      let number = numbers.get(text);
      if (number === undefined) { number = numbers.size; numbers.set(text, number); }
      known = [material.version, number, shared, rule('share'), lonely];
      likes.set(material, known);
    }
    return known;
  }

  // Why a thing cannot be gathered, or '' when it can: only a plain mesh with one of three's own
  // materials, drawn whole, with nothing done to it as it is drawn.
  function why(object) {
    if (!object.isMesh || object.isInstancedMesh || object.isSkinnedMesh || object.isBatchedMesh) return 'not a plain mesh';
    if (restless.has(object)) return 'moves';
    const material = object.material;
    const geometry = object.geometry;
    if (!geometry || !material || Array.isArray(material)) return 'several materials';
    if (material.isShaderMaterial) return 'a shader of its own';
    if (material.transmission > 0 || material.displacementMap) return 'glass or displaced';
    if (material.transparent && !rule('sheer')) return 'see-through';
    const position = geometry.attributes.position;
    if (!position || !position.count || geometry.morphAttributes.position?.length) return 'no corners, or morphs';
    if (geometry.drawRange.start !== 0 || geometry.drawRange.count !== Infinity) return 'drawn in part';
    if (object.onBeforeRender !== plainRender || object.onAfterRender !== plainAfter) return 'a step of its own when drawn';
    if (!hook(material)) return 'cannot be moved';
    if (own(material)) return 'a shader step of its own';
    return '';
  }

  // A root as the walk comes to it: its record, and whether it has moved since the last pass.
  function rootOf(object) {
    let root = roots.get(object);
    const e = object.matrixWorld.elements;
    if (!root) {
      rootCount += 1;
      root = { id: rootCount, object, at: Float64Array.from(e), moved: false, pass: 0, ids: new Map(), sorted: null, rev: 0 };
      roots.set(object, root);
    }
    if (root.pass !== pass) {
      root.pass = pass;
      root.moved = false;
      for (let i = 0; i < 16; i += 1) if (root.at[i] !== e[i]) { root.moved = true; root.at.set(e); break; }
    }
    return root;
  }

  // A solid material drawn under a root, for the order three draws them in (by their numbers):
  // "key" the set it is gathered in, '' for one drawn by itself. See runsOf.
  function note(root, material, key) {
    if (material.transparent === true) return;
    if (root.ids.get(material.id) === key) return;
    root.ids.set(material.id, key);
    root.sorted = null;
    root.rev += 1;
  }

  // A set's solid meshes, in the order of their materials' numbers, parted into runs: a run goes on
  // only while its materials are neighbours among all the solid materials drawn under the root.
  // three draws solid things in the order of those numbers, and where two faces lie at exactly one
  // depth the later one shows (a panel laid on a hull with the hull's own corners). A run drawn as
  // one, in that order, at the place of its first material, leaves every such pair as it was;
  // materials with another between them could not be drawn as one without passing it.
  function runsOf(set, members) {
    const root = set.root;
    if (members[0].material.transparent === true) return [members];
    if (!root.sorted) root.sorted = [...root.ids.keys()].sort((a, b) => a - b);
    const sorted = root.sorted;
    const runs = [];
    let run = null;
    let last = -1;
    let at = 0;
    for (const object of members) {
      const id = object.material.id;
      if (id !== last) {
        while (at < sorted.length && sorted[at] < id) at += 1;
        // The material before this one in the root's order is the run's last: it goes on.
        if (run === null || at === 0 || sorted[at - 1] !== last) { run = []; runs.push(run); }
        last = id;
      }
      run.push(object);
    }
    return runs;
  }

  function touch(set) {
    if (set.pass === pass) return;
    set.pass = pass;
    set.changed = false;
    set.reached.length = 0;
    touched.push(set);
  }

  // A mesh the walk has come to under "root" (rootOf), in group order "order": taken for its set
  // (true) or left to be drawn by itself (false). What becomes of a set is settled after the walk.
  // "rel" (rules.rigid) is the mesh's place in its root's own frame, a Matrix4; without it the
  // mesh's place in the world is what is watched and laid.
  function take(object, root, order, rel = null) {
    const material = object.material;
    if (object.isMesh !== true) {
      if (material !== undefined && material.isMaterial === true) note(root, material, '');
      return false;
    }
    const geometry = object.geometry;
    const framed = rel !== null && rigid();
    const e = framed ? rel.elements : object.matrixWorld.elements;
    const moved = framed ? false : root.moved;      // in its root's frame a mesh's place changes only when it moves by itself
    const lonely = alone !== null && alone.size > 0 && alone.has(material);
    let record = object[RECORD];
    if (record !== undefined && record.epoch !== epoch) record = undefined;
    if (record !== undefined) {
      const set = record.set;
      touch(set);
      // The quick look: all as it was when the mesh was laid in its set.
      if (record.root === root && record.geometry === geometry && record.material === material && record.version === material.version && record.laid === geometry.attributes.position.version
        && geometry.drawRange.count === Infinity && geometry.drawRange.start === 0 && object.onBeforeRender === plainRender && object.onAfterRender === plainAfter
        && record.shadow === object.receiveShadow && record.cast === object.castShadow && record.order === object.renderOrder && record.layers === object.layers.mask && record.group === order
        && record.lonely === lonely && record.share === rule('share') && (material.transparent !== true || rule('sheer'))) {
        const at = record.at;
        for (let i = 0; i < 16; i += 1) {
          if (at[i] === e[i]) continue;
          at.set(e);
          set.changed = true;
          if (!moved) {
            record.stirs += 1;
            if (record.stirs >= rule('restless')) {
              restless.add(object);
              object[RECORD] = undefined;
              return false;
            }
          }
          break;
        }
        set.reached.push(object);
        return true;
      }
      set.changed = true;                           // it leaves that set, or is laid in it anew
    }
    if (why(object) !== '') {
      if (record !== undefined) object[RECORD] = undefined;
      if (Array.isArray(material)) for (const each of material) note(root, each, '');
      else if (material) note(root, material, '');
      return false;
    }
    const like = likeOf(material, lonely);
    const key = root.id + '|' + like[1] + '|' + (object.receiveShadow ? 1 : 0) + (rule('shadows') === true && object.castShadow ? 'c' : '') + '|' + object.renderOrder + '|' + object.layers.mask + '|' + order + '|' + layoutOf(geometry);
    let set = sets.get(key);
    if (!set) {
      set = { key, root, members: [], reached: [], pass: 0, changed: false, steady: 0, need: rule('steady'), meshes: null, twins: [], materials: null, shared: like[2], order, asked: 0, rev: 0, runs: '' };
      sets.set(key, set);
    }
    note(root, material, key);
    touch(set);
    set.changed = true;
    object[RECORD] = { set, root, epoch, geometry, material, lonely, version: material.version, laid: geometry.attributes.position.version, shadow: object.receiveShadow, cast: object.castShadow, order: object.renderOrder, layers: object.layers.mask, group: order, share: rule('share'), at: Float64Array.from(e), stirs: record !== undefined ? record.stirs : 0 };
    set.reached.push(object);
    return true;
  }

  function drop(set) {
    if (!set.meshes) return;
    for (const mesh of set.meshes) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    for (const twin of set.twins) twin.dispose();
    set.twins.length = 0;
    set.meshes = null;
    set.materials = null;
  }

  // Whether the materials a built set shares still stand as they did when it was laid.
  function rested(set) {
    for (const [material, version, finish] of set.materials) {
      if (material.version !== version) return false;
      const c = material.color;
      const e = material.emissive;
      const k = material.emissiveIntensity ?? 1;
      if (c && (c.r !== finish[0] || c.g !== finish[1] || c.b !== finish[2])) return false;
      if (e && (e.r * k !== finish[3] || e.g * k !== finish[4] || e.b * k !== finish[5])) return false;
      if ((material.roughness ?? 1) !== finish[6] || (material.metalness ?? 1) !== finish[7]) return false;
      if (finish.length > 8 && shineOf(material) !== finish[8]) return false;
    }
    return true;
  }

  const firsts = (runs) => runs.map((run) => run[0].material.id + ':' + run.length).join(',');

  // A set laid: one mesh for each run of its members (runsOf).
  function build(set) {
    // In the order three would draw them: by their materials' numbers, and as the walk came to
    // them within one.
    const members = set.members.slice().sort((a, b) => a.material.id - b.material.id);
    const runs = runsOf(set, members);
    set.meshes = [];
    set.materials = [];
    set.rev = set.root.rev;
    set.runs = firsts(runs);
    let under = orders.get(set.order);
    if (!under) {
      under = new THREE.Group();
      under.renderOrder = set.order;
      orders.set(set.order, under);
      group.add(under);
    }
    for (const run of runs) {
      const parts = [];
      const origin = new THREE.Vector3();
      const used = new Map();
      // Where each stands: in the world, or (rules.rigid) in the root's own frame, as take last saw it.
      const stands = rigid() ? run.map((object) => new THREE.Matrix4().fromArray(object[RECORD].at)) : run.map((object) => object.matrixWorld);
      run.forEach((object, k) => {
        origin.add(corner.setFromMatrixPosition(stands[k]));
        if (!used.has(object.material)) used.set(object.material, finishHere(object.material));
      });
      origin.multiplyScalar(1 / run.length);
      const firstFinish = used.values().next().value;
      let differ = false;
      for (const finish of used.values()) for (let i = 0; i < finish.length; i += 1) if (finish[i] !== firstFinish[i]) differ = true;
      run.forEach((object, k) => parts.push([cutOf(object) || object.geometry, stands[k], differ ? used.get(object.material) : null]));
      const first = run[0];
      let material = first.material;                // the run's first in three's order: the run is drawn where it stood
      if (differ) {
        material = carried(first.material, rule('shine') === true);
        set.twins.push(material);
      }
      hook(material);
      const mesh = new THREE.Mesh(lay(parts, origin, !first.material.transparent), material);
      mesh.name = 'gathered';
      mesh.position.copy(origin);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      if (rigid()) mesh.matrixWorld.multiplyMatrices(set.root.object.matrixWorld, mesh.matrix);
      else mesh.matrixWorld.copy(mesh.matrix);
      mesh.frustumCulled = rule('culled') === true;
      mesh.visible = false;
      mesh.receiveShadow = first.receiveShadow;
      if (rule('shadows') === true) mesh.castShadow = first.castShadow;
      mesh.renderOrder = first.renderOrder;
      mesh.layers.mask = first.layers.mask;
      under.add(mesh);
      set.meshes.push(mesh);
      // Materials shared (one drawn for several, or their finish carried) are watched from now on.
      if (used.size > 1) for (const [m, finish] of used) set.materials.push([m, m.version, finish]);
    }
    if (!set.materials.length) set.materials = null;
    stats.builds += 1;
  }

  // Before the walk. "apart": materials that must each keep a draw of their own this pass (the
  // pass changes them one by one).
  function begin(apart = null) {
    pass += 1;
    alone = apart;
    touched.length = 0;
    for (const mesh of shown) mesh.visible = false;
    shown.length = 0;
  }

  // After the walk: each set asked for is either drawn gathered (its meshes added to "hidden", its
  // gathered mesh given to "show", which says whether the glass can show it) or left to "loose",
  // mesh by mesh, until it has stood still long enough to be laid.
  function settle(show, loose, hidden) {
    const t0 = performance.now();
    let built = 0;
    stats.asked = 0;
    stats.gathered = 0;
    stats.shown = 0;
    stats.hidden = 0;
    stats.waiting = 0;
    stats.triangles = 0;
    for (const set of touched) {
      set.asked = pass;
      const reached = set.reached;
      if (set.changed || reached.length !== set.members.length) {
        if (set.meshes) set.need = Math.min(rule('patience'), set.need * 2);
        drop(set);
        set.members = reached.slice();
        set.steady = 0;
      } else if (set.meshes && set.materials && !rested(set)) {
        set.need = Math.min(rule('patience'), set.need * 2);
        drop(set);
        set.steady = 0;
      } else if (set.steady < rule('patience')) set.steady += 1;
      // Another solid material has come to be drawn under the root: laid anew if it parts a run.
      if (set.meshes && set.rev !== set.root.rev) {
        set.rev = set.root.rev;
        if (firsts(runsOf(set, set.members.slice().sort((a, b) => a.material.id - b.material.id))) !== set.runs) drop(set);
      }
      if (!set.meshes && reached.length && set.steady >= set.need && (built === 0 || performance.now() - t0 < rule('budget'))) {
        build(set);
        built += 1;
      }
      if (reached.length) stats.asked += 1;
      if (set.meshes) {
        for (let i = 0; i < reached.length; i += 1) hidden.push(reached[i]);
        stats.gathered += 1;
        stats.hidden += reached.length;
        for (const mesh of set.meshes) {
          // Wherever its root stands now (rules.rigid): the mesh was laid in the root's own frame.
          if (rigid()) mesh.matrixWorld.multiplyMatrices(set.root.object.matrixWorld, mesh.matrix);
          if (!show(mesh)) continue;
          mesh.visible = true;
          shown.push(mesh);
          stats.shown += 1;
          stats.triangles += mesh.geometry.index.count / 3;
        }
      } else {
        for (const object of reached) loose(object);
        stats.waiting += reached.length;
      }
    }
    // One shared set a pass is read through again in full: a material changed in some way the
    // quick look does not see sends its meshes to be laid anew.
    if (sets.size) {
      checking = (checking + 1) % sets.size;
      let k = 0;
      for (const set of sets.values()) {
        if (k === checking) {
          if (set.meshes && set.shared) {
            const read = new Map();
            let stale = false;
            for (const object of set.members) {
              const material = object.material;
              const known = likes.get(material);
              if (!known) continue;
              if (!read.has(material)) read.set(material, numbers.get(likenessOf(material)) === known[1]);
              if (!read.get(material)) { object[RECORD] = undefined; stale = true; }
            }
            for (const [material, same] of read) if (!same) likes.delete(material);
            if (stale) { drop(set); set.members = []; set.steady = 0; }
          }
          break;
        }
        k += 1;
      }
    }
    // Sets no longer asked for (their meshes gone: a ship taken away, the hall laid out again) are let go.
    if (pass % rule('idle') === 0) for (const set of [...sets.values()]) if (pass - set.asked > rule('idle')) { drop(set); sets.delete(set.key); }
    stats.sets = sets.size;
    stats.ms = +(performance.now() - t0).toFixed(2);
  }

  // Everything gathered let go, to be laid anew from the next pass.
  function clear() {
    for (const set of sets.values()) drop(set);
    sets.clear();
    epoch += 1;
  }

  return { group, rootOf, take, why, begin, settle, clear, stats, sets };
}
