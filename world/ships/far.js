// The ships as they are seen from afar. Each Blender hull has a second, lighter model beside it
// (far.glb: the same scripts built with fewer sides, world/ships/blender/README.md, "Far versions"),
// and a docked ship further off than its SWAP is drawn as that. The craft is built and painted
// without knowing of it: the far model is read when a ship is first seen from afar, and each of its
// surfaces takes the paint the full surface of the same node and paint name has by then.
//
// createFar's tick merges what a ship far off shows and does not move (its far hull, and what its
// code built round it) into a few meshes, one for each kind of paint, standing on the berth beside
// the craft, and puts the full meshes on no layer, so nothing draws them while everything that asks
// the craft about itself (its box, the pilots' room, its nodes) still finds it as it is. What moves
// or changes on the ship is found by watching it, and goes on being drawn in full.
import { THREE } from '../../storyboard/rig.js';
import { bytesOf, modelOf } from '../blender/materials.js';

// Metres from which each ship's far version is drawn, on a view 1080 pixels high at the hall's
// field of view: where what it is off by is about a pixel (900 * FAR of its measures.py, 25 at the
// least). A ship not named has none.
export const SWAP = {
  anvil: 41,
  arwing: 54,
  bebop: 54,
  dodgers: 54,
  ebonhawk: 54,
  endurance: 54,
  enterprise: 54,
  hailmary: 54,
  halo: 54,
  heron: 54,
  invisiblejet: 41,
  irongiant: 54,
  kestrel: 25,
  lancer: 54,
  manta: 54,
  milano: 54,
  mule: 54,
  naboo: 41,
  planetexpress: 54,
  ranger: 54,
  razorcrest: 54,
  rocinante: 54,
  serenity: 54,
  slave1: 54,
  spindle: 25,
  tie: 54,
  trident: 41,
  tug: 54,
  twinhull: 54,
  wasp: 32,
};
const HALF = Math.tan((31 * Math.PI) / 180);        // half the hall's view, as a slope
const BACK = 0.94;                                  // a ship drawn from afar is drawn in full again this much nearer, so that it does not flicker between the two
const WATCH = 3;                                    // seconds a ship is watched for what moves before it is first merged
const LOOK = 0.25;                                  // seconds between two looks at a ship
const SHARE = 3;                                    // milliseconds a frame spent on merging, at the most a step over
const RESTLESS = 6;                                 // a ship that has to be merged again more often than this is left in full

///////////////
// The far hull
///////////////

const MODELS = new Map();                           // a ship's id -> its far hull's surfaces, or the promise of them

// The far hull's surfaces, { 'node|paint': geometry }: read once, when a ship is first far off.
function farHull(id) {
  if (!MODELS.has(id)) {
    const reading = bytesOf(new URL('./' + id + '/far.glb', import.meta.url)).then((bytes) => {
      const surfaces = new Map();
      const root = modelOf(bytes);
      root.traverse((child) => child.isMesh && surfaces.set(child.name + '|' + child.material.name, child.geometry));
      MODELS.set(id, surfaces);
      return surfaces;
    });
    reading.catch((error) => console.warn('No far version of ' + id + ': it is drawn in full.', error));
    MODELS.set(id, reading);
  }
  return MODELS.get(id);
}
export const readFar = async (id) => farHull(id);

// Whether a full surface's numbers of one kind are not those its model came with.
function altered(full, was, name) {
  const [a, b] = [full.attributes[name], was.attributes[name]];
  if (a === b) return false;
  if (!a || !b || a.count !== b.count) return true;
  const step = Math.max(1, Math.floor(a.count / 200));
  for (let i = 0; i < a.count; i += step) for (let k = 0; k < a.itemSize; k += 1) if (Math.abs(a.getComponent(i, k) - b.getComponent(i, k)) > 1e-4) return true;
  return false;
}

// A far surface with what the ship's code has laid on the full one: the picture's place (uv, uv1)
// and any tint on its corners (color). Each far corner takes what the full surface has at the
// nearest point that faces as its triangle does; where the three do not belong together (the
// picture is cut there: a side ends, a stripe turns), the triangle takes the whole of it from the
// one full triangle nearest its middle, carried on across its plane.
const LAID = new WeakMap();                         // a full surface's geometry -> the far one laid from it
function* laying(far, full, names) {
  if (LAID.has(full)) return LAID.get(full);
  const made = far.index ? far.toNonIndexed() : far.clone();
  const [P, N] = [full.attributes.position, full.attributes.normal];
  const count = (full.index ? full.index.count : P.count) / 3;
  const cornersOf = (t) => [0, 1, 2].map((k) => (full.index ? full.index.getX(t * 3 + k) : t * 3 + k));
  const tri = new THREE.Triangle();
  const point = new THREE.Vector3();
  const box = new THREE.Box3().setFromBufferAttribute(P);
  const cell = Math.max(0.15, box.getSize(point).length() / 40);
  const spots = new Map();                          // the full triangles that pass through each cell
  const at = (v) => Math.floor(v / cell) + 512;
  const keyOf = (x, y, z) => (x * 1024 + y) * 1024 + z;
  const faces = new Float32Array(count * 3);        // which way each full triangle faces
  const places = new Float32Array(count * 9);       // and its corners
  for (let t = 0; t < count; t += 1) {
    const [a, b, c] = cornersOf(t);
    tri.setFromAttributeAndIndices(P, a, b, c);
    tri.a.toArray(places, t * 9);
    tri.b.toArray(places, t * 9 + 3);
    tri.c.toArray(places, t * 9 + 6);
    for (const [k, get] of [[0, 'getX'], [1, 'getY'], [2, 'getZ']]) faces[t * 3 + k] = N[get](a) + N[get](b) + N[get](c);
    const long = Math.hypot(faces[t * 3], faces[t * 3 + 1], faces[t * 3 + 2]) || 1;
    for (let k = 0; k < 3; k += 1) faces[t * 3 + k] /= long;
    const [lo, hi] = [[], []];
    for (const k of ['x', 'y', 'z']) {
      lo.push(at(Math.min(tri.a[k], tri.b[k], tri.c[k])));
      hi.push(at(Math.max(tri.a[k], tri.b[k], tri.c[k])));
    }
    if (tri.getArea() > 1e-7) for (let x = lo[0]; x <= hi[0]; x += 1) for (let y = lo[1]; y <= hi[1]; y += 1) for (let z = lo[2]; z <= hi[2]; z += 1) {
      const key = keyOf(x, y, z);
      if (!spots.has(key)) spots.set(key, []);
      spots.get(key).push(t);
    }
    if (t % 128 === 0) yield;
  }
  // The full triangle nearest a point that faces as facing does, or -1.
  const close = new THREE.Vector3();
  const nearest = (p, facing) => {
    const [x, y, z] = [at(p.x), at(p.y), at(p.z)];
    const edge = Math.min(...[p.x, p.y, p.z].map((v) => v / cell - Math.floor(v / cell)).map((v) => Math.min(v, 1 - v))) * cell;
    let best = -1;
    let least = Infinity;
    // Cells round the point's own, a shell at a time, until no further one can hold a nearer triangle.
    for (let reach = 0; reach <= 4 && least > edge + (reach - 1) * cell; reach += 1) {
      for (let dx = -reach; dx <= reach; dx += 1) for (let dy = -reach; dy <= reach; dy += 1) {
        const step = Math.max(Math.abs(dx), Math.abs(dy)) === reach ? 1 : 2 * reach;
        for (let dz = -reach; dz <= reach; dz += step) {
          const here = spots.get(keyOf(x + dx, y + dy, z + dz));
          if (!here) continue;
          for (const t of here) {
            const turned = (1 - (faces[t * 3] * facing.x + faces[t * 3 + 1] * facing.y + faces[t * 3 + 2] * facing.z)) * cell;
            if (turned >= least) continue;
            const c = t * 9;
            tri.a.set(places[c], places[c + 1], places[c + 2]);
            tri.b.set(places[c + 3], places[c + 4], places[c + 5]);
            tri.c.set(places[c + 6], places[c + 7], places[c + 8]);
            const off = tri.closestPointToPoint(p, close).distanceTo(p) + turned;
            if (off < least) {
              least = off;
              best = t;
            }
          }
        }
      }
    }
    return best;
  };
  // What triangle t has at a point: in it (held to its edges), or carried on across its plane.
  const [e1, e2, away] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const layers = names.map((name) => full.attributes[name]);
  const wide = layers.map((layer) => Math.min(3, layer.itemSize));
  const read = (t, p, held) => {
    const ids = cornersOf(t);
    tri.setFromAttributeAndIndices(P, ...ids);
    if (held) p = tri.closestPointToPoint(p, close);
    e1.subVectors(tri.b, tri.a);
    e2.subVectors(tri.c, tri.a);
    away.subVectors(p, tri.a);
    const [d11, d12, d22, f1, f2] = [e1.dot(e1), e1.dot(e2), e2.dot(e2), away.dot(e1), away.dot(e2)];
    const whole = d11 * d22 - d12 * d12;
    const [u, v] = [(d22 * f1 - d12 * f2) / whole, (d11 * f2 - d12 * f1) / whole];
    return layers.map((layer, j) => ['getX', 'getY', 'getZ'].slice(0, wide[j]).map((get) => {
      const first = layer[get](ids[0]);
      return first + (layer[get](ids[1]) - first) * u + (layer[get](ids[2]) - first) * v;
    }));
  };
  const [p, n] = [made.attributes.position, made.attributes.normal];
  const out = wide.map((size) => new Float32Array(p.count * size));
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const middle = new THREE.Vector3();
  const facing = new THREE.Vector3();
  const known = new Map();                          // corners are shared: each is looked up once for each way it faces
  for (let i = 0; i < p.count; i += 3) {
    if (i % 12 === 0) yield;
    facing.set(0, 0, 0);
    corners.forEach((corner, k) => {
      corner.fromBufferAttribute(p, i + k);
      facing.add(point.fromBufferAttribute(n, i + k));
    });
    facing.normalize();
    middle.copy(corners[0]).add(corners[1]).add(corners[2]).divideScalar(3);
    const own = nearest(middle, facing);
    if (own < 0) continue;
    const turn = [facing.x, facing.y, facing.z].map((v) => Math.round(v * 6)).join();
    corners.forEach((corner, k) => {
      const carried = read(own, corner, false);
      const key = corner.x.toFixed(3) + ',' + corner.y.toFixed(3) + ',' + corner.z.toFixed(3) + ',' + turn;
      if (!known.has(key)) {
        const t = nearest(corner, facing);
        known.set(key, t < 0 ? null : read(t, corner, true));
      }
      const found = known.get(key);
      layers.forEach((layer, j) => {
        const together = found && (names[j] === 'color' || Math.hypot(...found[j].map((v, o) => v - carried[j][o])) < 0.06 * Math.max(1, corner.distanceTo(middle)));
        (together ? found[j] : carried[j]).forEach((v, o) => { out[j][(i + k) * wide[j] + o] = v; });
      });
    });
  }
  names.forEach((name, j) => made.setAttribute(name, new THREE.BufferAttribute(out[j], wide[j])));
  LAID.set(full, made);
  return made;
}

///////////////
// Merging
///////////////

const WHITE = new THREE.Color(1, 1, 1);
const PICTURES = ['normalMap', 'bumpMap', 'emissiveMap', 'lightMap', 'aoMap', 'metalnessMap', 'alphaMap'];
const isPlain = (m) => m.type === 'MeshStandardMaterial' && !m.alphaTest && !m.wireframe && (!m.map || !!m.userData.worn) && !PICTURES.some((name) => m[name])
  && Math.max(m.emissive.r, m.emissive.g, m.emissive.b) * m.emissiveIntensity < 0.12;
const mergeable = (o) => !o.isInstancedMesh && !o.isSkinnedMesh && !o.isBatchedMesh && !Array.isArray(o.material) && !o.morphTargetInfluences && !o.renderOrder && !o.customDepthMaterial
  && !o.material.transparent && !o.material.isShaderMaterial && !hasStep(o)
  && !o.geometry.attributes.position.isInterleavedBufferAttribute && o.geometry.drawRange.start === 0 && o.geometry.drawRange.count === Infinity;

// What is drawn alike: all paints with no picture, whose colour, glow and shine go on the corners;
// anything else by its own material.
function kindOf(mesh) {
  const m = mesh.material;
  const rest = [m.side, mesh.castShadow, mesh.receiveShadow].join();
  if (!isPlain(m)) return m.uuid + ',' + rest;
  return ['plain', Math.round(m.envMapIntensity * 20), m.envMap?.uuid, m.flatShading, m.fog, rest].join();
}

// One geometry of several, each moved by its matrix.
function together(items, plain) {
  const lengthOf = (geometry) => (geometry.index ? geometry.index.count : geometry.attributes.position.count);
  const corners = items.reduce((sum, { geometry }) => sum + geometry.attributes.position.count, 0);
  const position = new Float32Array(corners * 3);
  const normal = new Float32Array(corners * 3);
  const names = plain ? [] : ['uv', 'uv1'].filter((name) => items.some(({ geometry }) => geometry.attributes[name]));
  const uvs = names.map(() => new Float32Array(corners * 2));
  const tinted = plain || items[0].material.vertexColors;
  const color = tinted ? new Uint16Array(corners * 3) : null;
  const glow = plain ? new Uint8Array(corners * 4) : null;
  const shine = plain ? new Uint8Array(corners * 4) : null;
  const index = new (corners > 65535 ? Uint32Array : Uint16Array)(items.reduce((sum, { geometry }) => sum + lengthOf(geometry), 0));
  const v = new THREE.Vector3();
  const turn = new THREE.Matrix3();
  let at = 0;
  let to = 0;
  for (const { geometry, matrix, material } of items) {
    const p = geometry.attributes.position;
    const n = geometry.attributes.normal;
    const shade = material.vertexColors ? geometry.attributes.color : null;
    const tint = plain ? material.color : WHITE;
    const lit = plain ? [material.emissive.r, material.emissive.g, material.emissive.b].map((v) => Math.min(255, Math.round(v * material.emissiveIntensity * GLOWS * 255))) : null;
    const worn = plain && material.userData.worn ? 0.92 : 1;   // the wear's shine averages 0.92 (hullglb.js skin)
    const sheen = plain ? [material.roughness * worn, material.metalness].map((v) => Math.round(v * 255)) : null;
    turn.getNormalMatrix(matrix);
    for (let i = 0; i < p.count; i += 1) {
      const k = (at + i) * 3;
      if (plain) {
        glow.set(lit, (at + i) * 4);
        shine.set(sheen, (at + i) * 4);
      }
      v.fromBufferAttribute(p, i).applyMatrix4(matrix).toArray(position, k);
      if (n) v.fromBufferAttribute(n, i).applyMatrix3(turn).normalize().toArray(normal, k);
      if (!color) continue;
      color[k] = Math.min(1, tint.r * (shade ? shade.getX(i) : 1)) * 65535;
      color[k + 1] = Math.min(1, tint.g * (shade ? shade.getY(i) : 1)) * 65535;
      color[k + 2] = Math.min(1, tint.b * (shade ? shade.getZ(i) : 1)) * 65535;
    }
    names.forEach((name, j) => {
      const uv = geometry.attributes[name];
      if (uv) for (let i = 0; i < p.count; i += 1) uvs[j].set([uv.getX(i), uv.getY(i)], (at + i) * 2);
    });
    const mirrored = matrix.determinant() < 0;        // a mirrored part's faces are wound the other way
    const length = lengthOf(geometry);
    for (let i = 0; i < length; i += 1) {
      const j = mirrored ? i - (i % 3) + (2 - (i % 3)) : i;
      index[to + i] = at + (geometry.index ? geometry.index.getX(j) : j);
    }
    at += p.count;
    to += length;
  }
  const made = new THREE.BufferGeometry();
  made.setAttribute('position', new THREE.BufferAttribute(position, 3));
  made.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  names.forEach((name, j) => made.setAttribute(name, new THREE.BufferAttribute(uvs[j], 2)));
  if (color) made.setAttribute('color', new THREE.BufferAttribute(color, 3, true));
  if (plain) {
    made.setAttribute('glow', new THREE.BufferAttribute(glow, 4, true));
    made.setAttribute('shine', new THREE.BufferAttribute(shine, 4, true));
  }
  made.setIndex(new THREE.BufferAttribute(index, 1));
  return made;
}

// One material for several paints: colour, glow, roughness and metal are each corner's own.
const GLOWS = 8;                                    // a plain paint glows under 0.12 (isPlain): eight times that fills a byte
function paintOf([{ material: first }]) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: first.side, flatShading: first.flatShading, fog: first.fog, envMap: first.envMap, envMapIntensity: first.envMapIntensity, roughness: 1, metalness: 1 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 glow;\nattribute vec4 shine;\nvarying vec3 vGlow;\nvarying vec2 vShine;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow.rgb / ' + GLOWS + '.0;\nvShine = shine.xy;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlow;\nvarying vec2 vShine;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= vShine.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= vShine.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow;');
  };
  material.customProgramCacheKey = () => 'far paint';
  return material;
}

// A mesh drawn with a step of its own is left as it is, unless the step undoes itself once the mesh
// is drawn: those leave a hull out of pictures taken from inside it, where nobody far off stands.
const hasStep = (o) => o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender && o.onAfterRender === THREE.Object3D.prototype.onAfterRender;

// The meshes that stand for a craft seen from afar, and the full ones they stand for:
// { group, hidden }. far is its far hull's surfaces (readFar); live holds what moves: it and all
// under it are left as they are. merging works it out a share at a time, since a
// ship takes tens of milliseconds.
export function merged(...given) {
  const steps = merging(...given);
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}
function* merging(craft, far, live = new Set()) {
  craft.updateWorldMatrix(true, true);
  const home = craft.parent ? craft.parent.matrixWorld.clone().invert() : new THREE.Matrix4();
  const hidden = [];
  const kinds = new Map();
  const add = (mesh, geometry) => {
    const key = kindOf(mesh);
    if (!kinds.has(key)) kinds.set(key, []);
    kinds.get(key).push({ mesh, geometry, material: mesh.material, matrix: home.clone().multiply(mesh.matrixWorld) });
  };
  // What a mesh is drawn as: a surface of the hull still in its model's shape as the far one, none
  // for a surface too small to have one; anything else as it is.
  function* seen({ geometry, material, userData: { surface } }) {
    if (!surface || altered(geometry, surface.geometry, 'position') || altered(geometry, surface.geometry, 'normal')) return geometry;
    const lighter = far.get(surface.node + '|' + surface.paint);
    if (!lighter) return null;
    const names = isPlain(material) ? [] : ['uv', 'uv1'].filter((name) => geometry.attributes[name]);
    if (material.vertexColors && geometry.attributes.color && altered(geometry, surface.geometry, 'color')) names.push('color');
    return names.length ? yield* laying(lighter, geometry, names) : lighter;
  }
  const visit = (object) => {
    if (!object.visible || live.has(object)) return;
    if (object.isMesh && object.layers.mask === 1 && mergeable(object)) {   // what is on a layer of its own, or see-through, is drawn as it is
      hidden.push(object);
    }
    for (const child of object.children) visit(child);
  };
  visit(craft);
  for (const mesh of hidden) {
    const geometry = yield* seen(mesh);
    if (geometry) add(mesh, geometry);
  }
  const group = new THREE.Group();
  group.name = 'far';
  for (const [key, items] of kinds) {
    yield;
    const plain = key.startsWith('plain');
    const mesh = new THREE.Mesh(together(items, plain), plain ? paintOf(items) : items[0].material);
    mesh.userData.plain = plain;
    mesh.castShadow = items[0].mesh.castShadow;
    mesh.receiveShadow = items[0].mesh.receiveShadow;
    group.add(mesh);
  }
  return { group, hidden };
}

///////////////
// Which is drawn
///////////////

// ships() gives the ships docked now ({ key, craft }, each craft on its berth's group), held() the
// key of the one the owner is aboard or null, height() how many pixels high the view is drawn.
// settled() says when the far hulls may be fetched: not while the hall still waits for full ones.
export function createFar(camera, { ships, held, height, settled = () => true }) {
  const states = new Map();                         // craft -> what is known of it
  const spot = new THREE.Vector3();
  const eye = new THREE.Vector3();
  let last = 0;                                     // when the frame before this one was

  function show(state) {
    state.craft.parent.add(state.merged.group);
    for (const mesh of state.merged.hidden) mesh.layers.mask = 0;
    state.shown = true;
  }
  function hide(state) {
    if (!state.shown) return;
    state.merged.group.removeFromParent();
    for (const mesh of state.merged.hidden) mesh.layers.mask = 1;
    state.shown = false;
  }
  function drop(state) {
    hide(state);
    for (const mesh of state.merged?.group.children ?? []) {
      mesh.geometry.dispose();
      if (mesh.userData.plain) mesh.material.dispose();
    }
    state.merged = null;
    state.steps = null;
  }

  // Looks a craft over: the topmost objects that are not as they were at the last look.
  function look(state) {
    const changed = [];
    const visit = (object) => {
      if (state.live.has(object)) return;
      const { position: p, quaternion: q, scale: s, material } = object;
      const now = [p.x, p.y, p.z, q.x, q.y, q.z, q.w, s.x, s.y, s.z, object.visible ? 1 : 0, material?.id ?? 0, object.geometry?.id ?? 0, material?.color?.getHex() ?? 0, object.children.length];
      const was = state.was.get(object);
      state.was.set(object, now);
      if (was && was.some((value, i) => Math.abs(value - now[i]) > 1e-5)) changed.push(object);
      else if (object.visible) for (const child of object.children) visit(child);
    };
    visit(state.craft);
    return changed;
  }

  function isFar(state, craft, key) {
    if (held() === key || craft.userData.dark) return false;   // a dark ship's lights are out on the full one only
    const swap = SWAP[craft.userData.spec.id] * (height() / 1080) * (HALF / Math.tan((camera.fov * Math.PI) / 360));
    return craft.parent.getWorldPosition(spot).distanceTo(eye) > swap * (state?.shown ? BACK : 1);
  }

  return {
    // Every frame, once the ships and the owner are in their places. inside: the owner is in a room,
    // where the camera stands in the room's own measure, so the ship they are aboard is the eye.
    tick(seconds, inside = false) {
      const list = ships().filter((ship) => ship.craft.userData.spec.id in SWAP);
      const here = new Set(list.map((ship) => ship.craft));
      for (const [craft, state] of states) if (!here.has(craft)) {
        drop(state);
        states.delete(craft);
      }
      const aboard = inside ? ships().find((ship) => ship.key === held()) : null;
      if (inside && !aboard) return;
      if (aboard) aboard.craft.parent.getWorldPosition(eye);
      else camera.getWorldPosition(eye);
      let busy = false;                             // one ship at a time is merged
      list.forEach(({ craft, key }, i) => {
        let state = states.get(craft);
        if (!isFar(state, craft, key)) {
          if (state) hide(state);
          return;
        }
        if (!state) states.set(craft, (state = { craft, since: seconds, next: 0, was: new WeakMap(), live: new Set(), steps: null, merged: null, shown: false, again: 0 }));
        if (seconds >= state.next) {
          state.next = seconds + LOOK * (0.8 + ((i * 7) % 5) / 10);   // not all in one frame
          const changed = look(state);
          for (const object of changed) state.live.add(object);
          if (changed.length && (state.merged || state.steps)) {
            drop(state);
            state.again += 1;
          }
        }
        if (state.live.has(craft) || state.again > RESTLESS) return;
        if (!state.merged) {
          if (!settled()) return;
          const far = farHull(craft.userData.spec.id);
          if (busy || !(far instanceof Map) || seconds - state.since < WATCH) return;
          busy = true;
          state.steps ??= merging(craft, far, state.live);
          const until = performance.now() + Math.min(4 * SHARE, Math.max(SHARE, (seconds - last) * 100));   // or a tenth of a slow frame
          let step = null;
          do step = state.steps.next(); while (!step.done && performance.now() < until);
          if (!step.done) return;
          state.steps = null;
          state.merged = step.value;
        }
        if (!state.shown) show(state);
      });
      last = seconds;
    },
    // For checks: each ship's state.
    peek: () => [...states.values()].map((state) => ({ id: state.craft.userData.spec.id, shown: state.shown, live: [...state.live].map((object) => object.name || object.type), meshes: state.merged?.group.children.length ?? 0, again: state.again })),
    // Every ship in full again.
    clear() {
      for (const state of states.values()) drop(state);
      states.clear();
    },
  };
}
