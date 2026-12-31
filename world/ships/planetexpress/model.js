// The ship's rooms as Blender models them (blender/<room>.py, <room>.glb), put into the ship the way
// the show draws them: flat colour, lit by nothing. A model's colours are the stills' own, the shade
// is baked onto its corners and its seams are drawn in it, so a room is drawn in the colours it has,
// at any hour and with no lamp, and costs one draw call for all that stands still in it and one for
// each thing that moves.
//
//   const BYTES = await read(new URL('./hall.glb', import.meta.url));
//   const hall = roomModel(zones.corridor, BYTES, { place: PLACES.hall, apart: ['lamp'], cut: [box] });
//   hall.nodes.door_aft.position.x = 1.2;        // a node of the model by its name, in the model's metres
//   hall.paint.color.setScalar(0.5);             // the whole room dimmed or tinted at once
//   hall.lamps.lamp.color.set('#FF0000');        // a material kept apart, by its name
//
// place   { at: [x, y, z], turn }, where the model's origin stands in the ship and its turn about y
// apart   the materials that change by themselves (a lamp that flickers), each drawn on its own
// cut     boxes [[x0, x1], [y0, y1], [z0, z1]] in the model's metres cut clean out of its fixed parts,
//         for a doorway the still does not show
// loose   { name: box }: what of the model lies wholly in the box becomes a node of that name, for a
//         lever or a lamp the game moves that the model has among its fixed parts; or { box, of: [material
//         names] }, where something else stands in the box; or with `on`, a test of a corner, too
// shaded  the screens and lamps that keep the fall of light baked on them all the same
// without the nodes left out; only, the nodes taken
//
// A material with a picture in the file (the ink of a panel's seams and screws, a key's face) is drawn
// with it, under its colour and its shade: one draw call more for each picture. The relief maps beside
// them are left in the file: a room is lit by nothing, so there is no light for them to turn.
//
// What the game itself adds to a room (a door's jambs, a ladder, a button) is drawn the same way with
// `sketch`.
import { THREE, basic } from '../../../storyboard/rig.js';
import { parse } from '../glb.js';

export { read } from '../hullglb.js';

// The paint of a room: every colour carried on the corners.
export const flatPaint = () => new THREE.MeshBasicMaterial({ color: '#FFFFFF', vertexColors: true, side: THREE.DoubleSide, fog: false, toneMapped: false });

// A lamp and a screen glow in their own colour, but for the `shaded`; the rest take the baked shade.
const GLOWS = /^(lamp|screen)/;

///////////////
// Joining and cutting
///////////////

// Corners gathered as they are to be drawn, three to a triangle: [x, y, z, r, g, b] each, and its place
// [u, v] in its picture after them where it has one.
function corners(geometry, colour, shaded, pictured) {
  const { position, color, uv } = geometry.attributes;
  const { index } = geometry;
  const [r, g, b] = [colour.r, colour.g, colour.b];
  return Array.from({ length: index ? index.count : position.count }, (_, i) => {
    const k = index ? index.getX(i) : i;
    const shade = shaded && color ? [color.getX(k), color.getY(k), color.getZ(k)] : [1, 1, 1];
    return [position.getX(k), position.getY(k), position.getZ(k), r * shade[0], g * shade[1], b * shade[2], ...(pictured ? [uv.getX(k), uv.getY(k)] : [])];
  });
}

// The corners as a geometry, those alike drawn once.
function gathered(list) {
  const [position, color, uv, index] = [[], [], [], []];
  const seen = new Map();
  for (const corner of list) {
    const key = corner.map((v) => Math.round(v * 65535)).join();
    if (!seen.has(key)) {
      seen.set(key, position.length / 3);
      position.push(corner[0], corner[1], corner[2]);
      color.push(...corner.slice(3, 6).map((v) => Math.round(Math.min(1, Math.max(0, v)) * 65535)));
      uv.push(...corner.slice(6));
    }
    index.push(seen.get(key));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Uint16Array(color), 3, true));
  if (uv.length) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

// A polygon's part on each side of the plane `axis` = at: [below, above].
function parted(polygon, axis, at) {
  const sides = [[], []];
  polygon.forEach((a, i) => {
    const b = polygon[(i + 1) % polygon.length];
    const [da, db] = [a[axis] - at, b[axis] - at];
    if (da <= 0) sides[0].push(a);
    if (da >= 0) sides[1].push(a);
    if (da * db < 0) {
      const k = da / (da - db);
      const mid = a.map((v, n) => v + (b[n] - v) * k);
      sides[0].push(mid);
      sides[1].push(mid);
    }
  });
  return sides.map((side) => (side.length > 2 ? side : null));
}

// The triangles with a box taken clean out of them.
function carved(list, box) {
  const out = [];
  for (let i = 0; i < list.length; i += 3) {
    let inside = list.slice(i, i + 3);
    if (box.some(([low, high], axis) => inside.every((c) => c[axis] <= low) || inside.every((c) => c[axis] >= high))) {
      out.push(...inside);
      continue;
    }
    box.forEach(([low, high], axis) => {
      for (const [at, keep] of [[low, 0], [high, 1]]) {
        if (!inside) return;
        const sides = parted(inside, axis, at);
        const rest = sides[keep];
        if (rest) for (let k = 1; k < rest.length - 1; k += 1) out.push(rest[0], rest[k], rest[k + 1]);
        inside = sides[1 - keep];
      }
    });
  }
  return out;
}

// The triangles that lie wholly in a box, and the rest.
function apartFrom(list, box, on = () => true) {
  const [inside, rest] = [[], []];
  for (let i = 0; i < list.length; i += 3) {
    const three = list.slice(i, i + 3);
    (three.every((c) => box.every(([low, high], axis) => c[axis] >= low && c[axis] <= high) && on(c)) ? inside : rest).push(...three);
  }
  return [inside, rest];
}

///////////////
// The pictures a model carries
///////////////

const ONDISK = new URL(import.meta.url).protocol === 'file:';  // under node there is nothing to load a picture with

// The pictures in a .glb's bytes, for the rooms and the hull: `materials` is the file's own list, `of(material)`
// gives which picture one is laid with and `reliefOf(material)` which its relief is, null for none, and
// `map(which)` that picture, read from the file the first time (null under node); a relief's numbers are
// not colours, and are asked for with THREE.NoColorSpace.
export function pictures(bytes) {
  const long = new DataView(bytes.buffer, bytes.byteOffset).getUint32(12, true);  // the JSON's length; the file's header is before it, the pictures' chunk after
  const { materials, textures, images, bufferViews } = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + long)));
  const made = new Map();
  return {
    materials,
    of: ({ pbrMetallicRoughness: pbr = {} }) => (pbr.baseColorTexture ? textures[pbr.baseColorTexture.index].source : null),
    reliefOf: ({ normalTexture }) => (normalTexture ? textures[normalTexture.index].source : null),
    map(which, colours = THREE.SRGBColorSpace) {
      if (ONDISK) return null;
      if (!made.has(which)) {
        const { bufferView, mimeType } = images[which];
        const { byteOffset = 0, byteLength } = bufferViews[bufferView];
        const from = 28 + long + byteOffset;
        const url = URL.createObjectURL(new Blob([bytes.subarray(from, from + byteLength)], { type: mimeType }));
        const map = new THREE.TextureLoader().load(url, () => URL.revokeObjectURL(url));
        map.colorSpace = colours;
        map.wrapS = map.wrapT = THREE.RepeatWrapping;
        map.anisotropy = 8;
        made.set(which, map);
      }
      return made.get(which);
    },
  };
}

///////////////
// The room's model
///////////////

export function roomModel(parent, bytes, { place, name = 'room', apart = [], cut = [], loose = {}, shaded = [], without = [], only = null }) {
  const root = new THREE.Group();
  root.name = `model:${name}`;
  root.position.set(...place.at);
  root.rotation.y = place.turn;
  const paint = flatPaint();
  const lamps = {};
  const nodes = {};
  const inside = pictures(bytes);
  const printed = {};
  const parsed = parse(bytes, (gltf) => {
    const { name: called = '', pbrMetallicRoughness: pbr = {} } = gltf;
    const material = new THREE.MeshBasicMaterial();
    material.name = called;
    material.color.fromArray(pbr.baseColorFactor ?? [1, 1, 1]);
    material.userData.picture = inside.of(gltf);
    return material;
  });
  // A loose node stands even where the model has nothing in its box, so what moves it always finds it.
  const taken = Object.entries(loose).map(([called, one]) => [called, Array.isArray(one) ? { box: one } : one]);
  for (const [called] of taken) nodes[called] = Object.assign(new THREE.Group(), { name: called });
  for (const node of parsed) {
    if (without.includes(node.name) || (only && !only.includes(node.name))) continue;
    const heaps = new Map([['', []]]);
    const pieces = new Map();
    for (const { geometry, material } of node.isMesh ? [node] : node.children) {
      const { picture } = material.userData;
      const lamp = apart.includes(material.name);
      const own = lamp ? material.name : picture === null ? '' : `picture-${picture}`;
      if (!heaps.has(own)) heaps.set(own, []);
      let list = corners(geometry, lamp ? new THREE.Color(1, 1, 1) : material.color, !GLOWS.test(material.name) || shaded.includes(material.name), !lamp && picture !== null);
      for (const [called, { box, of = null, on }] of taken) {
        if (of && !of.includes(material.name)) continue;
        const [inside, rest] = apartFrom(list, box, on);
        if (!inside.length) continue;
        const key = `${called}|${own}`;
        if (!pieces.has(key)) pieces.set(key, []);
        for (const corner of inside) pieces.get(key).push(corner);
        list = rest;
      }
      const heap = heaps.get(own);
      for (const corner of list) heap.push(corner);
      // A pictured paint shares the room's own colour, to dim and tint with it.
      if (!lamp && own) printed[own] ??= Object.assign(flatPaint(), { name: own, map: inside.map(picture), color: paint.color });
      if (lamp) lamps[own] ??= Object.assign(basic('#FFFFFF', { fog: false, side: THREE.DoubleSide }), { name: own, color: material.color.clone(), vertexColors: true });
    }
    const drawn = (called, own, list) => {
      if (!list.length) return;
      nodes[called] ??= Object.assign(new THREE.Group(), { name: called });
      const mesh = new THREE.Mesh(gathered(list), lamps[own] ?? printed[own] ?? paint);
      mesh.name = `${called}-${own || 'paint'}`;
      nodes[called].add(mesh);
      root.add(nodes[called]);
    };
    for (const [own, heap] of heaps) drawn(node.name, own, cut.reduce(carved, heap));
    for (const [key, list] of pieces) drawn(...key.split('|'), list);
  }
  parent.add(root);
  return { root, nodes, paint, lamps };
}

// Turn a node of a model `angle` about `axis` ('x', 'y' or 'z') through the point `pivot`: the models'
// nodes have their corners in the room's own metres, so a turn about anything else swings them away.
export function turnAbout(node, pivot, axis, angle) {
  node.rotation.set(0, 0, 0);
  node.rotation[axis] = angle;
  const at = new THREE.Vector3(...pivot);
  node.position.copy(at).sub(at.clone().applyEuler(node.rotation));
}

///////////////
// What the game adds, drawn the same way
///////////////

// Parts in flat colours gathered into one mesh. A box's faces are shaded as the models' are: the top
// lightest, the underside darkest.
const FACES = [0.9, 0.9, 1.06, 0.62, 1, 1];          // a box's faces, +x -x +y -y +z -z
export function sketch() {
  const list = [];
  const own = {
    // A geometry in `color`, moved by `matrix`; `shade(normal)` gives how light each corner is.
    put(geometry, color, matrix = null, shade = () => 1) {
      const made = matrix ? geometry.clone().applyMatrix4(matrix) : geometry;
      const { position, normal } = made.attributes;
      const tint = new THREE.Color(color);
      const n = new THREE.Vector3();
      for (let i = 0; i < (made.index ? made.index.count : position.count); i += 1) {
        const k = made.index ? made.index.getX(i) : i;
        const light = shade(n.fromBufferAttribute(normal, k));
        list.push([position.getX(k), position.getY(k), position.getZ(k), tint.r * light, tint.g * light, tint.b * light]);
      }
      return own;
    },
    // A box from [x0, y0, z0] to [x1, y1, z1].
    box([x0, y0, z0], [x1, y1, z1], color) {
      const side = (n) => FACES[Math.abs(n.x) > 0.5 ? (n.x > 0 ? 0 : 1) : Math.abs(n.y) > 0.5 ? (n.y > 0 ? 2 : 3) : 4];
      const geometry = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      return own.put(geometry, color, null, side);
    },
    // A round rod of radius r from a to b.
    rod(a, b, r, color, sides = 12) {
      const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
      const along = to.clone().sub(from);
      const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize());
      const matrix = new THREE.Matrix4().compose(from.add(to).multiplyScalar(0.5), turn, new THREE.Vector3(1, 1, 1));
      return own.put(new THREE.CylinderGeometry(r, r, along.length(), sides), color, matrix, (n) => 0.86 + 0.18 * n.y);
    },
    done(parent, name, paint) {
      const mesh = new THREE.Mesh(gathered(list), paint);
      mesh.name = name;
      parent.add(mesh);
      return mesh;
    },
  };
  return own;
}

// A box nothing is drawn of, for the pointer to find a control by.
const UNSEEN = new THREE.MeshBasicMaterial({ visible: false });
const REACH = new THREE.BoxGeometry(1, 1, 1);
export function hitBox(parent, name, [w, h, d], [x, y, z], turn = 0) {
  const made = new THREE.Mesh(REACH, UNSEEN);
  made.scale.set(w, h, d);
  made.position.set(x, y, z);
  made.rotation.y = turn;
  made.name = name;
  parent.add(made);
  return made;
}

// A pane that shows the world outside (outside.js), through `points` [x, y, z] in rows of the same
// length, the first row its foot.
export function windowPane(parent, name, rows) {
  const wide = rows[0].length;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3));
  const index = [];
  for (let j = 0; j < rows.length - 1; j += 1) {
    for (let i = 0; i < wide - 1; i += 1) {
      const a = j * wide + i;
      index.push(a, a + 1, a + wide, a + 1, a + wide + 1, a + wide);
    }
  }
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const pane = new THREE.Mesh(geometry, basic('#CFEFFF', { opacity: 0.1, side: THREE.DoubleSide, fog: false }));
  pane.name = name;
  pane.userData.outside = 'window';
  parent.add(pane);
  return pane;
}
