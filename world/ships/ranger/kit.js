// The Ranger’s materials, fittings, panel lettering and static mesh batching.
import { THREE, std, basic, cyl, text, canvasTex } from '../../../storyboard/rig.js';
import { palette, relief, smoothed, wear } from '../../../storyboard/shipkit.js';
import { TILE } from './plan.js';

///////////////
// Colours
///////////////

// The hull: white over black heat tiles, as the Endurance's berthed Rangers have it.
export const PAINT = { hull: '#E6E8EA', plate: '#B4B9C0', dark: '#26292E', rough: 0.6 };
export const ACCENT = '#3A3F47';

export const PAL = {
  tiles: '#3A3D43',                                 // the belly's heat tiles
  seam: '#4E4E4E',                                  // the gaps between them
  stitch: '#D6D0C2',                                // the quilt's stitch lines, a warmer white
  black: '#15171A',                                 // the window band's surround and the hull's seams
  wall: '#D2D5D8',                                  // the cabin's padded white wall panels
  console: '#7D8289',                               // consoles and panel faces
  edge: '#43474D',                                  // a panel's plate edges
  deep: '#50555C',                                  // deep structure
  trim: '#2F3338',                                  // trim and frames
  floor: '#3B3F45',                                 // the non-slip floor
  cushion: '#A4AAB1',                               // seat cushions, mid-grey fabric
  shell: '#6B7179',                                 // the seats' moulded back shells
  strap: '#2B3644',                                 // harness webbing, dark blue-grey
  buckle: '#D7DADD',                                // and its buckles
  frame: '#C3C7CC',                                 // aluminium seat frames
  surround: '#1E2125',                              // the window surround inside
  gasket: '#0E0F11',                                // the rubber round each pane
  pane: '#B8D4E4',                                  // the glass
  tars: '#5F656D',                                  // TARS's gunmetal slabs
  joint: '#141619',                                 // and the joints between them
  bag: '#E4E1D8',                                   // white stowage bags and soft goods
  hazard: '#E8B21C',                                // hazard yellow
  fire: '#C8261C',                                  // the fire extinguisher's red
  green: '#6DFFA8',
  amber: '#FFB627',
  red: '#FF3B30',
  white: '#E6EEF8',
  screen: '#7CFFB0',                                // green screen type
  screenBack: '#07110C',
  ink: '#EDEDE6',                                   // stencils on the panels
  hullInk: '#1A1C20',                               // and on the hull
};

export const FACE = '"Helvetica Neue", "Arial Narrow", Arial, sans-serif';

export const lit = (color) => basic(color, { fog: false });

///////////////
// Finish
///////////////

// The dim light between the lamps, on what is worn: a cool roof above, a grey deck below.
palette('ranger', {
  sky: new THREE.Color('#C6CCD2').multiplyScalar(0.16),
  ground: new THREE.Color('#6A6864').multiplyScalar(0.10),
  ahead: new THREE.Color('#000000'),
});

// The photographed grain a surface wears (wear.js) over the colour it has: a working craft, kept
// clean, so a little grime at the edges and no rust.
const KEPT = { ship: 'ranger', room: 'room', ahead: 0, scale: 1.1, grime: 0.22, chips: 0, relief: 0.07, spread: 0.14, dirt: '#1D1B18' };
const GRAIN = {
  enamel: { set: 'plastic', setScale: 0.45, setStrength: [1, 2.6, 1.4] },
  metal: { set: 'metal', setScale: 0.35, setStrength: [0.8, 1.8, 1.2] },
  cloth: { set: 'canvas', setScale: 0.16, setStrength: [0.7, 1.5, 1] },
  leather: { set: 'leather', setScale: 0.3, setStrength: [0.7, 4.5, 1.4] },
  rubber: { set: 'grit', setScale: 0.5, setStrength: [0.5, 1.6, 1] },
};

const tagged = (thing, grain) => {
  thing.userData.grain = grain;
  return thing;
};

// The grain a material takes: the one it or its picture names, else what its finish says it is.
function grainOf({ color, map, metalness, roughness, userData }) {
  const named = userData.grain ?? map?.userData.grain;
  if (named) return named;
  if (metalness >= 0.3) return 'metal';
  if (roughness < 0.87) return 'enamel';
  return roughness >= 0.95 || color.r + color.g + color.b > (roughness < 0.9 ? 0.25 : 0.5) ? 'cloth' : 'rubber';
}

// Every material that came flat-shaded and is smooth-shaded since.
const eases = new WeakSet();

// A room's material as its parts are gathered: smooth-shaded, so an eased edge rolls the light, and
// worn. One a room has worn itself, and one seen through, keep what they have.
function dressed(material) {
  if (material.flatShading) {
    eases.add(material);
    material.flatShading = false;
    material.needsUpdate = true;
  }
  if (material.userData.wear || material.transparent) return;
  const pads = material.map?.userData.pads;
  if (pads && !material.normalMap) {
    material.normalMap = pads;
    material.bumpMap = null;
  }
  wear(material, { ...KEPT, ...GRAIN[grainOf(material)], ...(material.metalness >= 0.3 && !material.envMap && { mirror: 0.45 }) });
}

// Whether `parent` is part of a room (its zone), not of the hull or of what flies beside it.
function aboard(parent) {
  for (let at = parent; at; at = at.parent) if (at.userData.zone) return true;
  return false;
}

const RING = [0, 1, 4, 2];                          // a box face's corners in turn, among its six loose ones

// A placed box of loose triangles (36 corners) with its edges and corners eased, the same size in
// the same place, its picture held to the faces. Slivers and long runs come back as they were.
function eased(box) {
  const { position, uv } = box.attributes;
  if (position.count !== 36) return box;
  const faces = [0, 1, 2, 3, 4, 5].map((f) => RING.map((i) => ({
    p: new THREE.Vector3().fromBufferAttribute(position, f * 6 + i),
    t: uv ? new THREE.Vector2().fromBufferAttribute(uv, f * 6 + i) : new THREE.Vector2(),
  })));
  const sides = faces.flatMap((ring) => [ring[0].p.distanceTo(ring[1].p), ring[1].p.distanceTo(ring[2].p)]);
  const thin = Math.min(...sides);
  if (thin < 0.013 || Math.max(...sides) > 2.6) return box;
  const r = Math.min(0.014, thin * 0.29);
  const key = (p) => p.toArray().map((c) => Math.round(c * 1e4)).join();
  const [positions, normals, uvs] = [[], [], []];
  const face = (...corners) => {
    for (const { p, n, t } of corners) {
      positions.push(...p);
      normals.push(...n);
      uvs.push(...t);
    }
  };
  const edges = new Map();
  const tips = new Map();
  for (const ring of faces) {
    const n = ring[1].p.clone().sub(ring[0].p).cross(ring[2].p.clone().sub(ring[0].p)).normalize();
    const inner = ring.map((at, i) => {
      const p = at.p.clone();
      const t = at.t.clone();
      for (const next of [ring[(i + 1) % 4], ring[(i + 3) % 4]]) {
        const share = r / at.p.distanceTo(next.p);
        p.addScaledVector(next.p.clone().sub(at.p), share);
        t.addScaledVector(next.t.clone().sub(at.t), share);
      }
      return { p, n, t };
    });
    face(inner[0], inner[1], inner[2], inner[0], inner[2], inner[3]);
    ring.forEach((at, i) => {
      const [from, to] = [key(at.p), key(ring[(i + 1) % 4].p)];
      edges.set(`${from}|${to}`, [inner[i], inner[(i + 1) % 4]]);
      if (!tips.has(from)) tips.set(from, []);
      tips.get(from).push(inner[i]);
    });
  }
  for (const [name, [a, b]] of edges) {
    const [from, to] = name.split('|');
    const across = edges.get(`${to}|${from}`);
    if (!across) return box;
    if (from > to) continue;
    // The strip takes the picture of the first face's border, so none is squeezed into it.
    const [c, d] = [{ ...across[1], t: a.t }, { ...across[0], t: b.t }];
    face(b, a, c, b, c, d);
  }
  for (const [a, b, c] of tips.values()) {
    const out = b.p.clone().sub(a.p).cross(c.p.clone().sub(a.p)).dot(a.n.clone().add(b.n).add(c.n)) > 0;
    face(a, ...(out ? [b, c] : [c, b]).map((corner) => ({ ...corner, t: a.t })));
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
}

// A cylinder of few sides made round; one a room has moved the points of is left alone.
function turned(geometry) {
  if (geometry.type !== 'CylinderGeometry') return geometry;
  const p = geometry.parameters;
  const sides = Math.max(p.radiusTop, p.radiusBottom) > 0.03 ? 18 : 8;
  if (p.radialSegments < 6 || p.radialSegments >= sides) return geometry;
  const made = (n) => new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, n, p.heightSegments, p.openEnded, p.thetaStart, p.thetaLength);
  const was = made(p.radialSegments).attributes.position.array;
  return geometry.attributes.position.array.every((v, i) => Math.abs(v - was[i]) < 1e-6) ? made(sides) : geometry;
}

// One part for a room's mesh: its loose triangles placed, its edges eased.
function finished(child, placed) {
  const { material } = child;
  const round = turned(child.geometry);
  const loose = round.index ? round.toNonIndexed() : round.clone();
  loose.applyMatrix4(placed);
  if (child.geometry.type === 'BoxGeometry' && placed.determinant() > 0) {
    const box = eased(loose);
    if (box !== loose) return box;
  }
  // An extruded part comes faceted whatever its material asks.
  if (!eases.has(material) && loose.attributes.normal && child.geometry.type !== 'ExtrudeGeometry') return loose;
  return smoothed(loose, 0.8);
}

export function paneCorners(points, fraction) {
  const mix = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t);
  return points.flatMap((point, i) => {
    const a = mix(point, points[(i + points.length - 1) % points.length], fraction);
    const b = mix(point, points[(i + 1) % points.length], fraction);
    return [a, mix(mix(a, point, 0.5), mix(point, b, 0.5), 0.5), b];
  });
}

// The materials of the inside, made fresh for each room so each can be thrown away with it.
export function mats() {
  const floor = std(PAL.floor, { rough: 0.95 });
  floor.map = grid();
  const wall = std(PAL.wall, { rough: 0.9 });
  wall.map = padding();
  const cushion = std(PAL.cushion, { rough: 0.95, flat: false });
  cushion.map = fabric();
  const sheen = studio();
  const frame = std(PAL.frame, { rough: 0.3, metal: 0.8 });
  frame.envMap = sheen;
  return {
    wall,
    console: std(PAL.console, { rough: 0.8 }),
    edge: std(PAL.edge, { rough: 0.8 }),
    deep: std(PAL.deep, { rough: 0.85 }),
    trim: std(PAL.trim, { rough: 0.7 }),
    floor,
    cushion,
    shell: std(PAL.shell, { rough: 0.55 }),
    strap: std(PAL.strap, { rough: 0.9 }),
    buckle: Object.assign(std(PAL.buckle, { rough: 0.25, metal: 0.9 }), { envMap: sheen }),
    frame,
    surround: std(PAL.surround, { rough: 0.75 }),
    gasket: tagged(std(PAL.gasket, { rough: 0.95 }), 'rubber'),
    pane: basic(PAL.pane, { opacity: 0.1, fog: false }),
    joint: std(PAL.joint, { rough: 0.7 }),
    bag: std(PAL.bag, { rough: 0.95 }),
    hazard: std(PAL.hazard, { rough: 0.6 }),
    fire: std(PAL.fire, { rough: 0.35 }),
    sheen,
  };
}

// A studio's light as a metal sees it: a bright strip lamp overhead, a cool window ahead, the
// pale cabin round it and a dark floor. Metals take it as their environment so they catch light.
export function studio() {
  const map = canvasTex(256, 128, (pen, w, h) => {
    const sky = pen.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#F4F6F8');
    sky.addColorStop(0.3, '#9AA2AA');
    sky.addColorStop(0.5, '#6E767E');
    sky.addColorStop(0.62, '#2A2E33');
    sky.addColorStop(1, '#0C0D0F');
    pen.fillStyle = sky;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(0, h * 0.08, w, h * 0.06);
    for (const x of [0.1, 0.42, 0.74]) {
      pen.fillStyle = 'rgba(220, 234, 248, 0.9)';
      pen.fillRect(w * x, h * 0.28, w * 0.12, h * 0.16);
    }
  });
  map.mapping = THREE.EquirectangularReflectionMapping;
  return map;
}

// The padded lining of the cabin's walls and roof: white quilted panels about 0.6 m across, each
// sewn into four soft cushions, a seam between panels and a snap at each corner. One sheet
// covers TILE metres.
export function padding() {
  const map = canvasTex(256, 256, (pen, w, h) => {
    const cells = 4;
    const cell = w / cells;
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < cells * 2; i += 1) {
      for (let j = 0; j < cells * 2; j += 1) {
        const s = cell / 2;
        const [x, y] = [i * s, j * s];
        const g = pen.createRadialGradient(x + s * 0.45, y + s * 0.4, s * 0.05, x + s / 2, y + s / 2, s * 0.78);
        const edge = 198 - ((i * 3 + j * 5) % 3) * 5;
        g.addColorStop(0, 'rgb(255,255,255)');
        g.addColorStop(1, `rgb(${edge},${edge},${edge + 2})`);
        pen.fillStyle = g;
        pen.fillRect(x, y, s, s);
      }
    }
    pen.strokeStyle = '#B5B5B0';
    pen.lineWidth = 1;
    pen.setLineDash?.([3, 2]);
    for (let i = 0; i <= cells * 2; i += 1) {
      pen.beginPath();
      pen.moveTo((i * cell) / 2, 0);
      pen.lineTo((i * cell) / 2, h);
      pen.moveTo(0, (i * cell) / 2);
      pen.lineTo(w, (i * cell) / 2);
      pen.stroke();
    }
    pen.setLineDash?.([]);
    pen.strokeStyle = '#8E8E8A';
    pen.lineWidth = 3;
    for (let i = 0; i <= cells; i += 1) {
      pen.beginPath();
      pen.moveTo(i * cell, 0);
      pen.lineTo(i * cell, h);
      pen.moveTo(0, i * cell);
      pen.lineTo(w, i * cell);
      pen.stroke();
    }
    pen.fillStyle = '#6E6E6E';
    for (let i = 0; i <= cells; i += 1) {
      for (let j = 0; j <= cells; j += 1) {
        pen.beginPath();
        pen.arc(i * cell, j * cell, 3, 0, Math.PI * 2);
        pen.fill();
      }
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.userData.pads = stuffing();
  return tagged(map, 'cloth');
}

// The stuffing of that lining as relief: every cushion puffed between its seams, the panel seams
// cut deeper than the stitched ones.
function stuffing() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const pen = canvas.getContext('2d');
  const pixels = pen.createImageData?.(size, size);
  if (!pixels?.data) return null;
  const pillow = (at, wide) => Math.min(1, Math.sin(Math.PI * ((at % wide) / wide)) * 1.15) ** 0.45;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const high = 0.7 * pillow(x + 0.5, 32) * pillow(y + 0.5, 32) + 0.3 * pillow(x + 0.5, 64) * pillow(y + 0.5, 64);
      const i = (y * size + x) * 4;
      pixels.data.fill(255 * high, i, i + 3);
      pixels.data[i + 3] = 255;
    }
  }
  pen.putImageData(pixels, 0, 0);
  const map = relief(canvas, { strength: 5, wrap: true });
  if (map) map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

// A seat's fabric: one pad of it, a piped edge, three sewn channels down it and a fine weave.
export function fabric() {
  return tagged(canvasTex(128, 128, (pen, w, h) => {
    pen.fillStyle = '#E2E4E6';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i += 1) {
      const g = pen.createLinearGradient(i * (w / 4), 0, (i + 1) * (w / 4), 0);
      g.addColorStop(0, '#B4B8BC');
      g.addColorStop(0.5, '#F2F3F4');
      g.addColorStop(1, '#B4B8BC');
      pen.fillStyle = g;
      pen.fillRect(i * (w / 4), 6, w / 4, h - 12);
    }
    pen.fillStyle = 'rgba(0, 0, 0, 0.05)';
    for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
    pen.strokeStyle = '#6E7277';
    pen.lineWidth = 6;
    pen.strokeRect(3, 3, w - 6, h - 6);
  }), 'cloth');
}

// Everything under `from`, gathered by material into one mesh each and put in `into`, so a fitting
// of many pieces draws in a few calls. `from` is taken out of the scene. In a room every part comes
// out finished: its edges eased and its material worn.
export function gather(from, into) {
  const inside = aboard(into);
  into.updateMatrixWorld(true);
  from.updateMatrixWorld(true);
  const back = new THREE.Matrix4().copy(into.matrixWorld).invert();
  const lots = new Map();
  from.traverse((child) => {
    if (!child.isMesh || child.isInstancedMesh) return;
    const placed = new THREE.Matrix4().multiplyMatrices(back, child.matrixWorld);
    let geometry;
    if (inside && child.material.isMeshStandardMaterial) {
      dressed(child.material);
      geometry = finished(child, placed);
    } else {
      geometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
      if (!geometry.attributes.normal) geometry.computeVertexNormals();
      geometry.applyMatrix4(placed);
    }
    if (!lots.has(child.material)) lots.set(child.material, []);
    lots.get(child.material).push(geometry);
  });
  from.removeFromParent();
  const made = [];
  for (const [material, list] of lots) {
    const mesh = new THREE.Mesh(joined(list), material);
    into.add(mesh);
    made.push(mesh);
  }
  return made;
}
// A group's own pieces merged by material in place, for a part that moves as one.
export function compact(group) {
  const temp = new THREE.Group();
  for (const child of group.children.slice()) temp.add(child);
  group.add(temp);
  return gather(temp, group);
}
function joined(list) {
  const count = list.reduce((sum, g) => sum + g.attributes.position.count, 0);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  let at = 0;
  for (const g of list) {
    position.set(g.attributes.position.array, at * 3);
    normal.set(g.attributes.normal.array, at * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, at * 2);
    at += g.attributes.position.count;
    g.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.computeBoundingSphere();
  return geometry;
}

// The non-slip floor's fine grid.
function grid() {
  const map = canvasTex(128, 128, (pen, w, h) => {
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#B8B8B8';
    pen.lineWidth = 2;
    for (let i = 0; i <= 8; i += 1) {
      pen.beginPath();
      pen.moveTo(i * 16, 0);
      pen.lineTo(i * 16, h);
      pen.moveTo(0, i * 16);
      pen.lineTo(w, i * 16);
      pen.stroke();
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  return tagged(map, 'rubber');
}

// One triangle into a set, turned so its face looks along `want`.
export function tri(sets, key, material, a, b, c, want, uv) {
  const e1 = a.map((v, j) => b[j] - v);
  const e2 = a.map((v, j) => c[j] - v);
  const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  const order = n[0] * want[0] + n[1] * want[1] + n[2] * want[2] < 0 ? [a, c, b] : [a, b, c];
  if (!sets.has(key)) sets.set(key, { material, points: [], uvs: [] });
  const set = sets.get(key);
  for (const p of order) {
    set.points.push(...p);
    set.uvs.push(...uv(p));
  }
}

// Each set of triangles made into one mesh; the meshes are returned.
export function meshes(parent, sets, shadow) {
  const made = [];
  for (const { material, points, uvs } of sets.values()) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    parent.add(mesh);
    made.push(mesh);
  }
  return made;
}

export const flatUv = (p) => [p[0] / TILE, p[2] / TILE];
export const sideUv = (p) => [p[1] / TILE, p[2] / TILE];
export const capUv = (p) => [p[0] / TILE, p[1] / TILE];
// A straight bar of square section from a to b.
export function bar(parent, a, b, t, material) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(t, t, from.distanceTo(to)), material);
  mesh.position.copy(from).lerp(to, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), to.clone().sub(from).normalize());
  parent.add(mesh);
  return mesh;
}

// A toggle switch at (x, y, z) on a face tipped `rx` from upright: its round boss, and the bat on
// a pivot whose rotation.x throws it.
export function toggle(parent, x, y, z, rx, m) {
  const mount = new THREE.Group();
  mount.position.set(x, y, z);
  mount.rotation.x = rx;
  parent.add(mount);
  cyl(mount, 0.012, 0.012, 0.012, m.trim, 0, 0, 0.006, 16, false).rotation.x = Math.PI / 2;
  const pivot = new THREE.Group();
  pivot.position.z = 0.012;
  mount.add(pivot);
  const bat = cyl(pivot, 0.004, 0.006, 0.045, m.frame, 0, 0, 0.022, 10, false);
  bat.rotation.x = Math.PI / 2;
  pivot.rotation.x = 0.35;
  return pivot;
}

///////////////
// Panel faces
///////////////

// The width `words` take on `pen` at a letter size, with the tracking stencil() gives them.
function measure(pen, words, size) {
  pen.font = `600 ${Math.round(size)}px ${FACE}`;
  pen.letterSpacing = '1px';
  const got = pen.measureText?.(words)?.width;
  pen.letterSpacing = '0px';
  return typeof got === 'number' && Number.isFinite(got) ? got : words.length * (0.66 * size + 1);
}

// The largest letter size, up to `most`, at which `words` fit `wide` pixels on this pen.
export function fits(pen, words, wide, most) {
  let size = most;
  while (size > 6 && measure(pen, words, size) > wide) size *= 0.92;
  return size;
}

// A stencilled label on a canvas; with `wide`, no wider than that, the letters made smaller to
// fit.
export function stencil(pen, words, x, y, size, color = PAL.ink, align = 'center', wide = Infinity) {
  const fitted = Number.isFinite(wide) ? fits(pen, words, wide, size) : size;
  text(pen, words, x, y, { font: `600 ${Math.round(fitted)}px ${FACE}`, color, align, base: 'middle', track: '1px' });
}

// A plate drawn on a canvas: its tone, a lit top edge and a shadowed bottom edge, its outline and
// a screw in each corner, so a flat face reads as a plate fixed on.
export function plateOn(pen, x0, y0, x1, y1, tone, screw = 3) {
  const [l, t, r, b] = [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)];
  pen.fillStyle = tone;
  pen.fillRect(l, t, r - l, b - t);
  pen.fillStyle = 'rgba(255, 255, 255, 0.16)';
  pen.fillRect(l, t, r - l, Math.max(2, screw * 0.7));
  pen.fillStyle = 'rgba(0, 0, 0, 0.32)';
  pen.fillRect(l, b - Math.max(3, screw), r - l, Math.max(3, screw));
  pen.strokeStyle = PAL.edge;
  pen.lineWidth = Math.max(2, screw * 0.8);
  pen.strokeRect(l, t, r - l, b - t);
  pen.fillStyle = '#5A5F66';
  const k = screw * 2.4;
  for (const [x, y] of [[l + k, t + k], [r - k, t + k], [l + k, b - k], [r - k, b - k]]) {
    pen.beginPath();
    pen.arc(x, y, screw, 0, Math.PI * 2);
    pen.fill();
  }
}

// One locker door's face: a raised panel with a lit edge and a shadowed one, its stencil in a
// label plate across the top, a recessed latch, two hinges and a vent.
export function lockerDoor(pen, x0, y0, x1, y1, name, tone = '#8D9299') {
  const [w, h] = [x1 - x0, y1 - y0];
  plateOn(pen, x0, y0, x1, y1, tone, Math.max(2, w * 0.025));
  pen.fillStyle = '#E2E4E2';
  pen.fillRect(x0 + w * 0.1, y0 + h * 0.07, w * 0.8, h * 0.16);
  pen.strokeStyle = '#3F4349';
  pen.lineWidth = 1.5;
  pen.strokeRect(x0 + w * 0.1, y0 + h * 0.07, w * 0.8, h * 0.16);
  stencil(pen, name, x0 + w / 2, y0 + h * 0.155, h * 0.11, '#1E2125', 'center', w * 0.74);
  pen.fillStyle = '#1A1C1F';
  pen.fillRect(x1 - w * 0.17, y0 + h * 0.45, w * 0.09, h * 0.2);
  pen.fillStyle = '#A9AEB4';
  pen.fillRect(x1 - w * 0.155, y0 + h * 0.47, w * 0.06, h * 0.16);
  pen.fillStyle = '#4A4E54';
  for (const fy of [0.32, 0.8]) pen.fillRect(x0 + 2, y0 + h * fy, w * 0.05, h * 0.08);
  pen.fillStyle = 'rgba(20, 22, 25, 0.55)';
  for (let k = 0; k < 4; k += 1) pen.fillRect(x0 + w * 0.2, y0 + h * (0.72 + k * 0.05), w * 0.46, h * 0.018);
}

///////////////
// Stern-entry materials and frames
///////////////

export const FINISH = {
  ceramic: '#D9D2C3',
  belly: '#888982',
  weave: '#6D6C65',
  edge: '#292C2D',
  gasket: '#171B1C',
  frame: '#B5ADA0',
  steel: '#777C7A',
  cabin: '#343739',
  upholstery: '#512D36',
  screen: '#75D3E9',
  key: '#FFBB65',
  pack: '#B14A31',
};

export function wedgeMaterials() {
  const weave = std(FINISH.weave, { rough: 0.93, metal: 0.04 });
  weave.map = fabric();
  const upholstery = tagged(std(FINISH.upholstery, { rough: 0.88, flat: false }), 'leather');
  upholstery.map = fabric();
  const edge = std(FINISH.edge, { rough: 0.46, metal: 0.58 });
  edge.envMap = studio();
  return {
    ceramic: std(FINISH.ceramic, { rough: 0.72, metal: 0.14 }),
    belly: std(FINISH.belly, { rough: 0.78, metal: 0.14 }),
    weave,
    edge,
    rubber: tagged(std(FINISH.gasket, { rough: 0.94 }), 'rubber'),
    trim: std(FINISH.frame, { rough: 0.58, metal: 0.35 }),
    steel: std(FINISH.steel, { rough: 0.44, metal: 0.52 }),
    handle: std(PAL.hazard, { rough: 0.58, metal: 0.12 }),
    cabin: std(FINISH.cabin, { rough: 0.79 }),
    upholstery,
  };
}

function roundedOutline(path, half, height, bottom, radius) {
  const top = bottom + height;
  path.moveTo(-half + radius, bottom);
  path.lineTo(half - radius, bottom);
  path.quadraticCurveTo(half, bottom, half, bottom + radius);
  path.lineTo(half, top - radius);
  path.quadraticCurveTo(half, top, half - radius, top);
  path.lineTo(-half + radius, top);
  path.quadraticCurveTo(-half, top, -half, top - radius);
  path.lineTo(-half, bottom + radius);
  path.quadraticCurveTo(-half, bottom, -half + radius, bottom);
  path.closePath();
  return path;
}

// An extruded rounded jamb, local +z into its depth, with a clear opening at y 0, its rims eased.
export function roundedJamb(parent, wide, tall, border, depth, material) {
  const shape = roundedOutline(new THREE.Shape(), wide / 2 + border, tall + 2 * border, -border, 0.14 + border);
  shape.holes.push(roundedOutline(new THREE.Path(), wide / 2, tall, 0, 0.14));
  const ease = Math.min(0.012, depth * 0.28, border * 0.28);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: depth - 2 * ease, bevelEnabled: true, bevelThickness: ease, bevelSize: ease, bevelOffset: -ease, bevelSegments: 1, curveSegments: 7,
  });
  const mesh = new THREE.Mesh(smoothed(geometry.translate(0, 0, ease), 0.8), material);
  parent.add(mesh);
  return mesh;
}
