// A deck of the Rocinante modelled in Blender, put into the room: any deck's <deck>.glb is read here
// the same way. The model's nodes keep their names, so a couch, a door leaf or a screen is found by
// the name the model gives it. Its materials are drawn by theirs:
//   lamp*      a light source, in its own colour, lit by nothing and shaded by nothing
//   screen*    a display's glass and what is drawn on it, lit from behind the same way
//   *_map*     a baked picture and its relief under the material's own colour: the ones the .glb
//              carries, or for one that carries none (ops) blender/<deck>-*.jpg, a metre of surface
//              to a metre
//   the rest   the material's own colour, in one of the finishes below, or, laid with a picture the
//              .glb carries, as rough and as much a metal as the file says and its relief as deep
// They all shine a little with the room round them (surroundings), so an edge or a rail that no lamp
// stands over still shows its shape and its relief.
// All but the lamps and screens carry the shade Blender baked onto their corners, and so do the lamps a
// deck names (`falloff`), whose light dies away across them. The lamps that light the room are the
// deck's own (roomLamps), placed where the model has its fittings.
import { THREE, basic, canvasTex } from '../../../storyboard/rig.js';
import { parse } from '../glb.js';

export { read } from '../hullglb.js';

const ONDISK = new URL(import.meta.url).protocol === 'file:';  // under node there is nothing to load a picture with

// How each surface takes the light: [roughness, metalness].
const FINISH = { metal: [0.38, 0.55], enamel: [0.42, 0.1], glaze: [0.3, 0], cloth: [0.91, 0], dull: [0.72, 0.05] };
const FINISHES = {
  metal: ['steel', 'chrome', 'trim', 'grate', 'alloy', 'silver'],
  enamel: ['shellBlack', 'doorEntry', 'doorFar', 'red', 'case', 'pearl', 'porcelain', 'armor', 'glass'],
  glaze: ['ceramicGlaze', 'foodEnamel', 'tinIvory', 'tinGraphite', 'tinRed'],
  cloth: ['clothWeave', 'clothThread'],
};
const finishOf = (name) => Object.keys(FINISHES).find((finish) => FINISHES[finish].includes(name)) ?? 'dull';

// The room as a polished thing in it shows it, drawn all the way round and from overhead down to
// underfoot, the same for every deck: dark plating, the two white lamps of a ceiling, the lit strips
// up its frames, and a little warmth low down. `mirror` is how strongly a deck's surfaces show it.
let round = null;
function surroundings() {
  if (ONDISK) return null;
  if (round) return round;
  round = canvasTex(512, 256, (pen, w, h) => {
    const dark = pen.createLinearGradient(0, 0, 0, h);
    for (const [at, color] of [[0, '#46545F'], [0.3, '#26313A'], [0.5, '#151D23'], [0.72, '#0D1216'], [1, '#090C0F']]) dark.addColorStop(at, color);
    pen.fillStyle = dark;
    pen.fillRect(0, 0, w, h);
    const soft = (x, y, rx, ry, color) => {
      pen.save();
      pen.translate(w * x, h * y);
      pen.scale(w * rx, h * ry);
      const light = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
      light.addColorStop(0, color);
      light.addColorStop(1, 'rgba(0,0,0,0)');
      pen.fillStyle = light;
      pen.fillRect(-1, -1, 2, 2);
      pen.restore();
    };
    for (const x of [0.25, 0.75]) soft(x, 0.2, 0.11, 0.1, 'rgba(236,246,252,1)');
    for (const x of [0.02, 0.4, 0.55, 0.9]) soft(x, 0.46, 0.014, 0.26, 'rgba(150,214,236,0.95)');
    soft(0.3, 0.62, 0.09, 0.1, 'rgba(150,124,98,0.55)');
    soft(0.78, 0.6, 0.12, 0.08, 'rgba(96,128,150,0.6)');
  });
  round.mapping = THREE.EquirectangularReflectionMapping;
  return round;
}

const pictures = new Map();
function picture(name, tile, srgb) {
  if (ONDISK) return null;
  if (!pictures.has(name)) {
    const map = new THREE.TextureLoader().load(new URL(`./blender/${name}.jpg`, import.meta.url).href);
    map.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1 / tile, 1 / tile);
    map.anisotropy = 8;
    pictures.set(name, map);
  }
  return pictures.get(name);
}

// The pictures a .glb carries inside it: `(texture, srgb)` gives a glTF texture's as one of three's,
// read from the file the first time it is asked for.
const carriers = new WeakMap();
function carried(bytes) {
  if (ONDISK) return () => null;
  if (!carriers.has(bytes)) {
    const long = new DataView(bytes.buffer, bytes.byteOffset).getUint32(12, true);  // the JSON's length, after the file's header; the pictures' chunk follows it
    const { textures, images, bufferViews } = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + long)));
    const made = new Map();
    carriers.set(bytes, ({ index }, srgb) => {
      const { source } = textures[index];
      if (!made.has(source)) {
        const { bufferView, mimeType } = images[source];
        const { byteOffset = 0, byteLength } = bufferViews[bufferView];
        const from = 28 + long + byteOffset;
        const url = URL.createObjectURL(new Blob([bytes.subarray(from, from + byteLength)], { type: mimeType }));
        const map = new THREE.TextureLoader().load(url, () => URL.revokeObjectURL(url));
        map.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        map.wrapS = map.wrapT = THREE.RepeatWrapping;
        map.anisotropy = 8;
        made.set(source, map);
      }
      return made.get(source);
    });
  }
  return carriers.get(bytes);
}

// The picture the model `bytes` lays on its material `name`, a lamp or a display, as deckModel has it
// there: one deck's displays shown on another's. Null under node.
export function pictureOn(bytes, name) {
  const long = new DataView(bytes.buffer, bytes.byteOffset).getUint32(12, true);
  const { materials } = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + long)));
  return carried(bytes)(materials.find((made) => made.name === name).emissiveTexture, true);
}

// The three material for a glTF one. `maps` says which pictures a mapped material is laid with, by
// the start of its name: { panel_map: ['ops-panel', 1.0], ... }, the file's name and metres a tile.
function painted(gltf, { maps, gain, tints, falloff, emits, paint }, inside) {
  const { name = '', pbrMetallicRoughness: pbr = {}, normalTexture, emissiveTexture, emissiveFactor = [1, 1, 1], extensions, alphaMode } = gltf;
  const [r, g, b, opacity] = pbr.baseColorFactor ?? [1, 1, 1, 1];
  const coat = paint[name];
  const color = coat?.color ? new THREE.Color(coat.color) : pbr.baseColorFactor ? new THREE.Color(r, g, b) : new THREE.Color(tints[name] ?? '#FFFFFF');
  const clear = alphaMode === 'BLEND';
  let made;
  if (/^(lamp|screen)/.test(name)) {
    made = basic('#FFFFFF', { fog: false, side: THREE.DoubleSide, additive: clear });
    if (emissiveTexture) {
      made.map = inside(emissiveTexture, true);
      color.setRGB(...emissiveFactor).multiplyScalar(extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1);
    } else if (!coat?.color && emits?.test(name)) {
      color.setRGB(...emissiveFactor);
    }
    made.color.copy(color).multiplyScalar(gain[name] ?? 1);
    made.vertexColors = !!falloff?.test(name);
  } else {
    const [roughness, metalness] = coat?.finish ? coat.finish : pbr.baseColorTexture ? [pbr.roughnessFactor ?? 1, pbr.metallicFactor ?? 1] : FINISH[finishOf(name)];
    made = new THREE.MeshStandardMaterial({ color, roughness, metalness, vertexColors: true, side: THREE.DoubleSide, transparent: clear, opacity: clear ? opacity : 1, depthWrite: !clear });
    const laid = Object.keys(maps).find((start) => name.startsWith(start));
    if (laid) {
      const [file, tile] = maps[laid];
      made.map = picture(`${file}-color`, tile, true);
      made.normalMap = picture(`${file}-normal`, tile, false);
    } else if (pbr.baseColorTexture && !coat?.bare) {
      made.map = inside(pbr.baseColorTexture, true);
      if (normalTexture) {
        made.normalMap = inside(normalTexture, false);
        made.normalScale.setScalar(coat?.relief ?? normalTexture.scale ?? 1);
      }
    }
    made.userData.laid = !!laid || !!pbr.baseColorTexture;
    made.userData.own = !!coat?.finish;
  }
  made.name = name;
  return made;
}

// The plain surfaces of one node joined into a mesh for each finish, each one's colour carried on
// its corners, so a deck is drawn in a few calls.
function plain(plains, finish) {
  if (!plains.has(finish)) {
    const [roughness, metalness] = FINISH[finish];
    plains.set(finish, new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness, metalness, vertexColors: true, side: THREE.DoubleSide }));
  }
  return plains.get(finish);
}
function join(node, plains) {
  const heaps = new Map();
  for (const mesh of [...node.children]) {
    const { material: m, geometry: g } = mesh;
    if (!mesh.isMesh || !m.isMeshStandardMaterial || m.userData.laid || m.userData.own || m.transparent || !g.attributes.color) continue;
    const finish = finishOf(m.name);
    if (!heaps.has(finish)) heaps.set(finish, []);
    heaps.get(finish).push(mesh);
  }
  for (const [finish, meshes] of heaps) {
    const count = meshes.reduce((sum, { geometry: g }) => sum + g.attributes.position.count, 0);
    const [position, normal, color, index] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 3), []];
    let at = 0;
    for (const { geometry: g, material: m } of meshes) {
      const n = g.attributes.position.count;
      const paint = m.color.toArray();
      for (let i = 0; i < n; i += 1) {
        for (let k = 0; k < 3; k += 1) {
          position[(at + i) * 3 + k] = g.attributes.position.getComponent(i, k);
          normal[(at + i) * 3 + k] = g.attributes.normal.getComponent(i, k);
          color[(at + i) * 3 + k] = g.attributes.color.getComponent(i, k) * paint[k];
        }
      }
      for (let i = 0; i < (g.index?.count ?? n); i += 1) index.push(at + (g.index ? g.index.getX(i) : i));
      at += n;
    }
    for (const mesh of meshes) {
      node.remove(mesh);
      mesh.geometry.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    for (const [name, array] of Object.entries({ position, normal, color })) geometry.setAttribute(name, new THREE.BufferAttribute(array, 3));
    geometry.setIndex(index);
    const joined = new THREE.Mesh(geometry, plain(plains, finish));
    joined.name = `${node.name}-${finish}`;
    node.add(joined);
  }
}

// The model `bytes` in `parent`, its origin at `at` in the room and turned by `turn`. Gives
// { root, nodes, materials, shining }: the nodes by their names, the materials by theirs, and those
// that shine with the room round them, `mirror` strong. Blender's shade on a corner comes down to
// `least` and no further: some files shade a tucked corner to nothing, which is black in any light.
// `gain` makes a lamp brighter or dimmer than its own colour, by name; `tints` colours a pictured
// surface the file gives no colour of its own; `paint` gives a surface or a lamp another
// colour than the file's, by name, and with `finish` its own [roughness, metalness], with `relief` the
// depth of its picture's relief, where 1 is all of it, or `bare` with no picture at all. The lamps whose names `falloff` matches take
// their light at each corner from the file; those `emits` matches shine with the light the file has
// them give off, where the rest shine in their surface's colour.
export function deckModel(parent, bytes, { at, turn = 0, maps = {}, gain = {}, tints = {}, falloff = null, emits = null, paint = {}, mirror = 2.5, least = 0.08 }) {
  const root = new THREE.Group();
  root.position.set(...at);
  root.rotation.y = turn;
  const inside = carried(bytes);
  const materials = {};
  root.add(...parse(bytes, (gltf) => {
    const made = painted(gltf, { maps, gain, tints, falloff, emits, paint }, inside);
    materials[made.name] = made;
    return made;
  }));
  const shading = new Set();
  root.traverse(({ material, geometry }) => {
    if (material?.isMeshStandardMaterial && geometry.attributes.color) shading.add(geometry.attributes.color);
  });
  for (const shade of shading) {
    for (let i = 0; i < shade.count; i += 1) for (let k = 0; k < 3; k += 1) shade.setComponent(i, k, least + (1 - least) * shade.getComponent(i, k));
  }
  const nodes = {};
  const plains = new Map();
  for (const node of root.children) {
    nodes[node.name] = node;
    // A node of several materials names its meshes after itself; only the node keeps the name.
    for (const child of node.children) child.name = `${node.name}-${child.material.name}`;
    join(node, plains);
  }
  const shining = [...Object.values(materials), ...plains.values()].filter((material) => material.isMeshStandardMaterial);
  for (const material of shining) Object.assign(material, { envMap: surroundings(), envMapIntensity: mirror });
  parent.add(root);
  return { root, nodes, materials, shining: shining.map((material) => ({ material, rest: mirror })) };
}

// The lamps that light the deck, each { at: [x, y, z] in the model, color, power, reach }: point
// lights in `zone`, resting at their own colour and power as spine.js's idle reads them.
export function roomLamps(zone, origin, list) {
  return list.map(({ at, color, power, reach }) => {
    const light = new THREE.PointLight(color, power, reach, 1.6);
    light.position.set(...at.map((v, d) => v + origin[d]));
    light.userData = { rest: new THREE.Color(color), power };
    zone.add(light);
    return light;
  });
}

// What lies through an opening of the model: four dark walls `half` either side of `at` [x, z] from
// height `y0` at its mouth to `y1`, and the end closed, seen from inside only.
const PIT = new THREE.MeshStandardMaterial({ color: '#0B1116', roughness: 0.8, metalness: 0.1, side: THREE.DoubleSide });
export function shaft(parent, { at: [x, z], half: [w, l] }, y0, y1) {
  const made = new THREE.Mesh(new THREE.BoxGeometry(w * 2, Math.abs(y1 - y0), l * 2), PIT);
  // The box's faces come in the order +x, -x, +y, -y, +z, -z, six corners each: the mouth's is left out.
  const mouth = (y1 < y0 ? 2 : 3) * 6;
  made.geometry.setIndex([...made.geometry.index.array].filter((_, i) => i < mouth || i >= mouth + 6));
  made.geometry.clearGroups();
  made.position.set(x, (y0 + y1) / 2, z);
  made.name = 'roci-shaft';
  parent.add(made);
  return made;
}

// A lift's call plate on a wall, its two arrows lit, facing `turn` (0 toward +z) with its back at `at`.
let plate = null;
export function callPanel(parent, at, turn = 0) {
  plate ??= {
    body: new THREE.BoxGeometry(0.085, 0.21, 0.018).translate(0, 0, 0.009),
    arrows: new THREE.ShapeGeometry([1, -1].map((way) => new THREE.Shape([[-0.02, 0.018], [0.02, 0.018], [0, 0.052]].map(([x, y]) => new THREE.Vector2(x, y * way)))), 1).translate(0, 0, 0.0195),
    glow: basic('#A9F2FF', { fog: false, side: THREE.DoubleSide }),
  };
  const made = new THREE.Group();
  made.position.set(...at);
  made.rotation.y = turn;
  made.add(new THREE.Mesh(plate.body, PIT), new THREE.Mesh(plate.arrows, plate.glow));
  parent.add(made);
  return made;
}

// The soft light a lit strip throws on the deck beside it: a level pane from x0, by the strip, to x1,
// where it has died away, z0 to z1 along it, at height y in the model; added over what lies there.
let fading = null;
export function spill(parent, material, [x0, x1], y, [z0, z1]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geometry.setIndex(x1 > x0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();
  const made = new THREE.Mesh(geometry, material);
  parent.add(made);
  return made;
}
export function spillLight(color, opacity) {
  const material = basic(color, { opacity, additive: true, fog: false });
  fading ??= canvasTex(64, 4, (pen, w, h) => {
    const light = pen.createLinearGradient(0, 0, w, 0);
    for (const [at, k] of [[0, 1], [0.2, 0.55], [0.5, 0.2], [1, 0]]) light.addColorStop(at, `rgb(${[k, k, k].map((v) => Math.round(v * 255)).join()})`);
    pen.fillStyle = light;
    pen.fillRect(0, 0, w, h);
  });
  material.map = fading;
  return material;
}

// The glass of a modelled display, flat or bowed, as a surface to draw on: the mesh's own upper and
// lower edges, followed along z. `point(u, v)` is the place u of the way across it from the left as
// it is read from the middle of the room (x = 0), and v of the way up.
export function glassOf(node, material = 'screen') {
  const mesh = node.children.find((child) => child.material.name === material) ?? node;
  const { position } = mesh.geometry.attributes;
  const edges = new Map();
  for (let i = 0; i < position.count; i += 1) {
    const p = [position.getX(i), position.getY(i), position.getZ(i)];
    const key = Math.round(p[2] * 200);
    const [low, high] = edges.get(key) ?? [p, p];
    edges.set(key, [p[1] < low[1] ? p : low, p[1] > high[1] ? p : high]);
  }
  const side = Math.sign(position.getX(0));
  const columns = [...edges.keys()].sort((a, b) => (a - b) * side).map((key) => edges.get(key));
  const mix = (a, b, k) => a.map((v, d) => v + (b[d] - v) * k);
  const point = (u, v) => {
    const along = Math.min(columns.length - 1.000001, Math.max(0, u * (columns.length - 1)));
    const i = Math.floor(along);
    const [low, high] = [0, 1].map((k) => mix(columns[i][k], columns[i + 1][k], along - i));
    return mix(low, high, v);
  };
  return { point, out: [-side, 0, 0], columns: columns.length - 1 };
}

// The glass of a flat display, whichever way it faces: its corners told apart by the picture laid on
// them (parse gives v from the foot up), and `point(u, v)` as above.
export function flatGlass(node, material) {
  const mesh = [node, ...node.children].find((made) => made.material?.name === material);
  const { position, uv } = mesh.geometry.attributes;
  const places = Array.from({ length: position.count }, (_, i) => ({ p: [position.getX(i), position.getY(i), position.getZ(i)], u: uv.getX(i), v: uv.getY(i) }));
  const corner = (su, sv) => places.reduce((best, at) => (su * at.u + sv * at.v > su * best.u + sv * best.v ? at : best)).p;
  const [low, lowRight, high, highRight] = [corner(-1, -1), corner(1, -1), corner(-1, 1), corner(1, 1)];
  const mix = (a, b, k) => a.map((v, d) => v + (b[d] - v) * k);
  const point = (u, v) => mix(mix(low, lowRight, u), mix(high, highRight, u), v);
  const [across, up] = [lowRight, high].map((to) => new THREE.Vector3(...to).sub(new THREE.Vector3(...low)));
  return { point, out: across.cross(up).normalize().toArray(), columns: 1 };
}

// A piece of that glass from u0 to u1 across and v0 to v1 up, `off` metres in front of it, its uv
// running once over it, in `material`.
export function pane(parent, glass, material, { u0 = 0, u1 = 1, v0 = 0, v1 = 1, off = 0.004 } = {}) {
  const steps = Math.max(1, Math.round(glass.columns * (u1 - u0)));
  const [position, uv, index] = [[], [], []];
  for (let i = 0; i <= steps; i += 1) {
    for (const k of [0, 1]) {
      const at = glass.point(u0 + ((u1 - u0) * i) / steps, v0 + (v1 - v0) * k);
      position.push(...at.map((v, d) => v + glass.out[d] * off));
      uv.push(i / steps, k);
    }
    if (i < steps) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const made = new THREE.Mesh(geometry, material);
  parent.add(made);
  return made;
}

// A live face on a piece of that glass, drawn by `draw(pen, width, height)` as sign() has it.
export function livePane(parent, glass, draw, { ppm = 520, transparent = false, ...where } = {}) {
  const { u0 = 0, u1 = 1, v0 = 0, v1 = 1 } = where;
  const span = (a, b) => Math.hypot(...a.map((v, d) => v - b[d]));
  const size = [span(glass.point(u0, 0.5), glass.point(u1, 0.5)), span(glass.point(0.5, v0), glass.point(0.5, v1))];
  const material = basic('#FFFFFF', { fog: false });
  material.map = canvasTex(Math.round(size[0] * ppm), Math.round(size[1] * ppm), draw);
  material.transparent = transparent;
  material.depthWrite = !transparent;
  return pane(parent, glass, material, where);
}

// Put away what the model draws on a display, for one that is given a live face instead.
export function blank(node) {
  for (const child of node.children) if (/^screen./.test(child.material.name)) child.visible = false;
}
