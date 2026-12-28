// The Tug's own colours and materials and the fittings more than one of its files uses: rails,
// bars and tubes, flat plates, the deck's grating and chequer plate, hazard chevrons, stencils,
// lamps, window panes, and the merge that draws a fitting of many pieces in a few calls. Every
// file in this folder may use these; none changes them.
//
// The merge (gather, compact) is also where the rooms get their finish: a fitting merged aboard has
// its square edges eased, its round parts turned finer and its surfaces worn (see Finish). What is
// merged for the hull outside is left as it was built.
//
// blockout() is the stand-in a part's file builds until that part is built for real: a floor,
// a ceiling, corner posts and kerbs for each of its areas, and a lamp. It is not the ship.
import { THREE, std, basic, box, cyl, text, canvasTex } from '../../../storyboard/rig.js';
import { palette, smoothed, wear } from '../../../storyboard/shipkit.js';
import { LEVEL, cabCeiling, CAB } from './plan.js';

///////////////
// Colours
///////////////

// The hull: light grey cab and deckhouse, a darker grey for plates and structure, a near-black
// deck and running gear, and the furnace tank in the trim colour, orange unless a bay recolours it.
export const PAINT = { hull: '#B4BBC4', plate: '#88909B', dark: '#30353C', rough: 0.72, metal: 0.12 };
export const ACCENT = '#FF8A3A';

export const PAL = {
  yellow: '#E8B21C',                                // safety yellow: rails, stair stringers, nosings, chevrons
  hazard: '#15171A',                                // the black of the chevrons
  fender: '#17191C',                                // rubber: the fender belt, the tyre fenders, seals
  rust: '#7A4A2E',                                  // rust at the waterline of a working hull: skirts, shoes, the belly
  soot: '#1D1A18',                                  // soot round the forge and the nozzles
  heat: '#5A4A6E',                                  // heat-blued steel on the bells and round the furnace mouth
  forge: '#FF9A2E',                                 // the furnace's glow and the hot billet: the ship's one hot colour
  white: '#F2EDE2',                                 // white-hot at the billet's heart
  grate: '#4A4F56',                                 // the catwalk's and stair's open grating
  chequer: '#7C8189',                               // chequer plate floors and walk panels
  wall: '#9CA3AC',                                  // the cab's and the rooms' wall panels
  console: '#5C6672',                               // consoles and panel faces
  trim: '#2A2F35',                                  // frames, mullions, trim
  red: '#C8281E',                                   // the controls that matter, fire bottles
  lampRed: '#FF4B3E',
  lampGreen: '#52FF8A',
  amber: '#FFB627',
  cool: '#E8F0FF',                                  // work lights and tube lights
  warm: '#FFE2B8',                                  // the cab's and the rooms' lamps
  screen: '#7CFFB0',
  screenBack: '#06110C',
  ink: '#1A1C20',                                   // stencils on light paint
  paper: '#ECE8DE',                                 // stencils on dark paint
  pane: '#A8C8DC',                                  // glass seen from inside
};

export const FACE = '"Avenir Next Condensed", "Arial Narrow", Arial, sans-serif';

export const lit = (color) => basic(color, { fog: false });

///////////////
// Textures
///////////////

// The open grating of the catwalk and the stair treads: bearing bars and cross bars on black.
// Made once and shared; a texture is repeated with `repeat` on a material of its own.
let gratingPicture = null;
function gratingCanvas(pen, w, h) {
  pen.fillStyle = '#08090A';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#FFFFFF';
  for (let x = 0; x < w; x += w / 8) pen.fillRect(x, 0, w / 40, h);
  pen.fillStyle = '#C8C8C8';
  for (let y = 0; y < h; y += h / 2) pen.fillRect(0, y, w, h / 32);
}
export function grating(repeatX = 1, repeatY = 1) {
  gratingPicture ??= canvasTex(64, 64, gratingCanvas);
  const map = gratingPicture.clone();
  map.needsUpdate = true;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  return map;
}

// Chequer plate: raised diagonal lozenges in alternating rows.
let chequerPicture = null;
function chequerCanvas(pen, w, h) {
  pen.fillStyle = '#B8B8B8';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#FFFFFF';
  const n = 4;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const cx = ((i + 0.5) * w) / n;
      const cy = ((j + 0.5) * h) / n;
      pen.save();
      pen.translate(cx, cy);
      pen.rotate((i + j) % 2 ? Math.PI / 4 : -Math.PI / 4);
      pen.fillRect(-w / n / 2.6, -h / n / 10, w / n / 1.3, h / n / 5);
      pen.restore();
    }
  }
}
export function chequer(repeatX = 1, repeatY = 1) {
  chequerPicture ??= canvasTex(64, 64, chequerCanvas);
  const map = chequerPicture.clone();
  map.needsUpdate = true;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  return map;
}

// Yellow-and-black diagonal hazard chevrons across a w x h canvas, `stripe` pixels wide, leaning
// one way or the other (`lean` 1 or -1).
export function chevrons(pen, w, h, { stripe = Math.max(8, Math.round(h * 0.5)), lean = 1 } = {}) {
  pen.fillStyle = PAL.yellow;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = PAL.hazard;
  for (let x = -h - stripe * 2; x < w + h; x += stripe * 2) {
    pen.beginPath();
    pen.moveTo(x, lean > 0 ? h : 0);
    pen.lineTo(x + stripe, lean > 0 ? h : 0);
    pen.lineTo(x + stripe + h, lean > 0 ? 0 : h);
    pen.lineTo(x + h, lean > 0 ? 0 : h);
    pen.closePath();
    pen.fill();
  }
}

// Words stencilled at (x, y), at most `wide` across.
export function stencil(pen, words, x, y, size, color = PAL.ink, align = 'center', wide = Infinity) {
  let px = Math.round(size);
  pen.font = `700 ${px}px ${FACE}`;
  const measured = pen.measureText(words)?.width ?? 0;
  if (measured > wide && measured > 0) px = Math.max(6, Math.floor((px * wide) / measured));
  text(pen, words, x, y, { font: `700 ${px}px ${FACE}`, color, align, base: 'middle', track: `${Math.round(px * 0.08)}px` });
}

///////////////
// Shapes
///////////////

// A box from a to b, t thick and `deep` across, in the parent's own coordinates.
export function bar(parent, a, b, t, material, deep = t) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const mesh = box(parent, t, deep, from.distanceTo(to), material, 0, 0, 0, false);
  mesh.position.copy(from).lerp(to, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), to.clone().sub(from).normalize());
  return mesh;
}

// A round tube from a to b, r in radius, `sides` faceted.
export function tube(parent, a, b, r, material, sides = 6) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const mesh = cyl(parent, r, r, from.distanceTo(to), material, 0, 0, 0, sides, false);
  mesh.position.copy(from).lerp(to, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  return mesh;
}

// A flat plate through the given corners (a fan from the first), seen from both sides unless the
// material says otherwise. uv runs 0 to 1 across the first edge and up the last.
export function plate(parent, corners, material) {
  const points = [];
  const uvs = [];
  const [o] = corners;
  const ax = new THREE.Vector3(...corners[1]).sub(new THREE.Vector3(...o));
  const ay = new THREE.Vector3(...corners[corners.length - 1]).sub(new THREE.Vector3(...o));
  const uvOf = (p) => {
    const d = new THREE.Vector3(...p).sub(new THREE.Vector3(...o));
    return [d.dot(ax) / (ax.lengthSq() || 1), d.dot(ay) / (ay.lengthSq() || 1)];
  };
  for (let i = 1; i < corners.length - 1; i += 1) {
    for (const p of [o, corners[i], corners[i + 1]]) {
      points.push(...p);
      uvs.push(...uvOf(p));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

// A railing along a run of floor points [x, y, z]: a post at each point and every `every` metres
// between, the handrail at `high` over the floor, a mid-rail at `mid`, and a toe board if asked.
// Posts and rails are square bars, `t` thick. Returns the meshes, for merging.
export function rail(parent, points, material, { high = 1.0, mid = 0.5, every = 1.4, t = 0.045, toe = null } = {}) {
  const made = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    const run = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const n = Math.max(1, Math.ceil(run / every));
    for (let k = i === 0 ? 0 : 1; k <= n; k += 1) {
      const p = a.map((v, j) => v + ((b[j] - v) * k) / n);
      made.push(box(parent, t, high, t, material, p[0], p[1] + high / 2, p[2], false));
    }
    for (const up of [high, mid]) made.push(bar(parent, [a[0], a[1] + up, a[2]], [b[0], b[1] + up, b[2]], t, material));
    if (toe) made.push(bar(parent, [a[0], a[1] + 0.05, a[2]], [b[0], b[1] + 0.05, b[2]], 0.012, toe, 0.1));
  }
  return made;
}

// A point lamp, for a room's zone.
export function lamp(parent, color, power, reach, at, decay = 1.6) {
  const light = new THREE.PointLight(color, power, reach, decay);
  light.position.set(...at);
  parent.add(light);
  return light;
}

// A pane of a window, seen from inside: clear glass the room marks as a window, so it shows what
// lies outside (world/outside.js).
export function pane(parent, corners) {
  const mesh = plate(parent, corners, basic(PAL.pane, { opacity: 0.12, side: THREE.DoubleSide, fog: false }));
  mesh.userData.outside = 'window';
  return mesh;
}

///////////////
// Finish
///////////////

// The light that fills the rooms between their lamps, in place of any glow of the surfaces' own.
palette('tug', {
  sky: new THREE.Color('#A9AFB8').multiplyScalar(0.5),
  ground: new THREE.Color('#6A5A48').multiplyScalar(0.4),
  ahead: new THREE.Color('#000000'),
});

// How each kind of surface aboard is worn: a photographed set laid over its own colour, and how
// soiled and how chipped it is. She is a working tug: paint is grimed and knocked to the metal at
// its edges, steel is scuffed, and what is written on stays readable.
const WORN = { ship: 'tug', room: 'room', ahead: 0, dirt: '#3A2E22', bare: '#8E9296', scale: 1.6, contrast: 1.3 };
const GRAINS = {
  paint: { set: 'plastic', setScale: 0.6, setStrength: [0.9, 3, 1.4], grime: 0.4, chips: 0.014, relief: 0.25, mirror: 0.25 },
  sheet: { set: 'plastic', setScale: 0.6, setStrength: [0.6, 2, 1.2], grime: 0.15, chips: 0, relief: 0.1, mirror: 0.2 },
  lining: { set: 'steel', setScale: 1.6, setStrength: [0.35, 1.1, 0.7], grime: 0.4, chips: 0.008, relief: 0.3, mirror: 0.15 },
  metal: { set: 'metal', setScale: 0.4, setStrength: [1.4, 2.2, 1.2], grime: 0.3, chips: 0, relief: 0.15, mirror: 0.6 },
  tread: { set: 'plate', setScale: 1.1, setStrength: [1.6, 2.6, 1], grime: 0.5, chips: 0, relief: 0.2, mirror: 0.35 },
  hide: { set: 'leather', setScale: 0.5, setStrength: [0.9, 6, 3], grime: 0.2, chips: 0, relief: 0.1, mirror: 0.3 },
  cloth: { set: 'canvas', setScale: 0.3, setStrength: [0.9, 1.8, 0.8], grime: 0.3, chips: 0, relief: 0 },
  wood: { set: 'veneer', setScale: 0.9, setStrength: [5, 1.4, 1.6], grime: 0.4, chips: 0, relief: 0.15, mirror: 0.15 },
  rubber: { set: 'rubber', setScale: 1.8, setStrength: [0.8, 1.2, 0.8], grime: 0.3, chips: 0, relief: 0.1 },
};
// The colours of the room files that are not paint; one not listed goes by its finish.
const GRAIN_OF = new Map(Object.entries({
  hide: '#1F2125 #3E5468',
  cloth: '#55657A #ECE9E0 #CFC7B2 #E8741F #CDBB8E #8A7C5C',
  wood: '#6E3B22 #8A6A44',
  rubber: '#141618 #1C1E21 #222528 #1E2124 #1E2D4A',
}).flatMap(([grain, colours]) => colours.split(' ').map((colour) => [new THREE.Color(colour).getHex(), grain])));

function grainOf(material) {
  if (material.map) return material.map.wrapS === THREE.RepeatWrapping ? 'lining' : 'sheet';
  return GRAIN_OF.get(material.color.getHex()) ?? (material.metalness >= 0.35 ? 'metal' : 'paint');
}

// The worn copy of a room's material. The cab wears the trim colour with the hull's own material,
// which must stay as it is outside, so a copy is worn; one whose glow a room file turns up and down
// (a hot plate, a dome over the fire) is worn itself, and keeps that glow. A painted picture that
// lit itself gives that up to the lamps and the fill. A room file that wears its own is left alone.
const worn = new WeakMap();
function finished(material) {
  if (!material.isMeshStandardMaterial || material.transparent || material.userData.wearWith) return material;
  if (worn.has(material)) return worn.get(material);
  const picture = !!material.emissiveMap && material.emissiveMap === material.map;
  const own = !picture && material.emissive.getHex() !== 0;
  const made = own ? material : material.clone();
  if (picture) {
    made.emissive.setHex(0);
    made.emissiveMap = null;
  }
  // Every part merged here carries the normals it is meant to be lit by.
  made.flatShading = false;
  let grain = grainOf(made);
  // Drawn chequer plate gives way to photographed plate, as dark as the drawing made it.
  if (made.map && chequerPicture && made.map.source === chequerPicture.source) {
    grain = 'tread';
    made.map = null;
    made.color.multiplyScalar(0.55);
  }
  wear(made, { ...WORN, ...GRAINS[grain] });
  worn.set(material, made);
  worn.set(made, made);
  return made;
}

// Whether a group is in one of the ship's rooms, which stand in the zones of its plan.
function aboard(group) {
  for (let at = group; at; at = at.parent) if (at.userData.zone) return true;
  return false;
}

// Whether a geometry still has the points it was made with, so it can be made again another way.
function untouched(geometry, again) {
  const [a, b] = [geometry.attributes.position.array, again.attributes.position.array];
  return a.length === b.length && a.every((value, i) => Math.abs(value - b[i]) < 1e-6);
}

// A box with its edges eased inside its size: a slim bar by over half its half thickness, so it
// reads as rolled, a stout part by two and a half centimetres at most. The narrow faces carry the
// normals of the faces they join, so the light rolls round them, and the
// picture's edge from the broader of them. Null for a sliver.
function easedBox(geometry) {
  const { width, height, depth } = geometry.parameters;
  const half = [width / 2, height / 2, depth / 2];
  const [thin, mid] = [...half].sort((a, b) => a - b);
  if (thin < 0.006) return null;
  const r = Math.min(0.025, thin * (mid < thin * 1.3 ? 0.55 : 0.36));
  const position = [];
  const normal = [];
  const uv = [];
  const [points, pictured] = [geometry.attributes.position, geometry.attributes.uv];
  const axis = (d, s) => [0, 1, 2].map((k) => (k === d ? s : 0));
  // The corner of face d nearest the box's corner `signs`.
  const at = (d, signs) => signs.map((s, k) => s * (half[k] - (k === d ? 0 : r)));
  // What the box's own picture shows at that corner: BoxGeometry gives each side four points in a
  // row, +x, -x, +y, -y, +z, -z, the second a step along the side from the first, the third a step down.
  const shows = (d, signs) => {
    const first = (d * 2 + (signs[d] > 0 ? 0 : 1)) * 4;
    const [o, a, b] = [0, 1, 2].map((i) => new THREE.Vector3().fromBufferAttribute(points, first + i));
    const [uo, ua, ub] = [0, 1, 2].map((i) => new THREE.Vector2().fromBufferAttribute(pictured, first + i));
    const from = new THREE.Vector3(...at(d, signs)).sub(o);
    const [along, down] = [a.sub(o), b.sub(o)].map((side) => from.dot(side) / side.lengthSq());
    return uo.clone().addScaledVector(ua.sub(uo), along).addScaledVector(ub.sub(uo), down).toArray();
  };
  const face = (points, normals, pictures, out) => {
    const [a, b, c] = points.map((p) => new THREE.Vector3(...p));
    const turned = b.clone().sub(a).cross(c.clone().sub(a)).dot(new THREE.Vector3(...out)) < 0;
    for (let i = 1; i < points.length - 1; i += 1) {
      for (const k of turned ? [0, i + 1, i] : [0, i, i + 1]) {
        position.push(...points[k]);
        normal.push(...normals[k]);
        uv.push(...pictures[k]);
      }
    }
  };
  for (const [d, e, f] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) {
    const signs = (sd, se, sf) => [0, 1, 2].map((k) => (k === d ? sd : k === e ? se : sf));
    for (const s of [-1, 1]) {
      const n = axis(d, s);
      const round = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => signs(s, i, j));
      face(round.map((corner) => at(d, corner)), [n, n, n, n], round.map((corner) => shows(d, corner)), n);
      for (const q of [-1, 1]) {
        const o = axis(e, q);
        const [low, high] = [signs(s, q, -1), signs(s, q, 1)];
        const broad = half[d] < half[e] ? d : e;
        const [from, to] = [shows(broad, low), shows(broad, high)];
        face([at(d, low), at(d, high), at(e, high), at(e, low)], [n, n, o, o], [from, to, to, from], n.map((v, k) => v + o[k]));
      }
    }
  }
  for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) {
    const corner = [i, j, k];
    const picture = shows(half.indexOf(thin), corner);
    face([0, 1, 2].map((d) => at(d, corner)), corner.map((s, d) => axis(d, s)), [picture, picture, picture], corner);
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
}

// How many sides a round part of radius r needs to read as turned.
const sidesOf = (r) => (r >= 0.08 ? 20 : r >= 0.025 ? 14 : 10);

// The finer make of a piece about to be merged aboard, in the same size and place, or the piece's
// own geometry where there is none: boxes eased, round bars and drums turned finer, cut outlines
// lit smoothly round their bevels. A box in a picture that repeats is a wall or a floor laid edge to
// edge with the next, and stays square.
function finer(geometry, material) {
  if (!material.isMeshStandardMaterial) return geometry;
  const { type, parameters: p } = geometry;
  if (type === 'BoxGeometry' && material.map?.wrapS !== THREE.RepeatWrapping && untouched(geometry, new THREE.BoxGeometry(p.width, p.height, p.depth))) return easedBox(geometry) ?? geometry;
  if (type === 'CylinderGeometry' && p.radialSegments > 4) {
    const sides = sidesOf(Math.max(p.radiusTop, p.radiusBottom));
    const make = (n) => new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, n, p.heightSegments, p.openEnded, p.thetaStart, p.thetaLength);
    if (sides > p.radialSegments && untouched(geometry, make(p.radialSegments))) return make(sides);
  }
  if (material.flatShading && (type === 'ExtrudeGeometry' || type === 'LatheGeometry' || (type === 'CylinderGeometry' && p.radialSegments <= 4))) return smoothed(geometry.clone(), 0.7);
  return geometry;
}

///////////////
// Merging
///////////////

// Everything under `from`, gathered by material into one mesh each and put in `into`, so a fitting
// of many pieces draws in a few calls. `from` is taken out of the scene. Aboard, the pieces and
// their materials get their finish on the way.
export function gather(from, into) {
  const inside = aboard(into);
  into.updateMatrixWorld(true);
  from.updateMatrixWorld(true);
  const back = new THREE.Matrix4().copy(into.matrixWorld).invert();
  const lots = new Map();
  from.traverse((child) => {
    if (!child.isMesh || child.isInstancedMesh || child.userData.outside) return;
    const shape = inside ? finer(child.geometry, child.material) : child.geometry;
    const geometry = shape.index ? shape.toNonIndexed() : shape.clone();
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(back, child.matrixWorld));
    if (!lots.has(child.material)) lots.set(child.material, []);
    lots.get(child.material).push(geometry);
  });
  const kept = [];
  from.traverse((child) => {
    if (child !== from && (child.userData.outside || child.isLight || child.isSprite)) kept.push(child);
  });
  for (const child of kept) {
    const world = child.matrixWorld.clone();
    child.removeFromParent();
    child.matrix.multiplyMatrices(back, world).decompose(child.position, child.quaternion, child.scale);
    into.add(child);
  }
  from.removeFromParent();
  const made = [];
  for (const [material, list] of lots) {
    const mesh = new THREE.Mesh(joined(list), material);
    into.add(mesh);
    made.push(mesh);
  }
  // What was built beside the merged pieces, to move by itself, wears the same.
  if (inside) into.traverse((child) => {
    if (child.isMesh) child.material = finished(child.material);
  });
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

///////////////
// The stand-in
///////////////

// The materials a stand-in is built of.
export function standInMats() {
  return {
    floor: std('#5A6068', { rough: 0.9 }),
    ceiling: std('#3A3F46', { rough: 0.9, side: THREE.DoubleSide }),
    post: std('#787F88', { rough: 0.8 }),
    kerb: std(PAL.yellow, { rough: 0.7 }),
  };
}

// The height of an area's ceiling over a point: the cab's sloping roof, the deckhouse's, or the
// deck plate over the lower rooms.
export function ceilingAt(y, z) {
  if (y < LEVEL.deck) return LEVEL.ceiling;
  return z >= CAB.z0 ? cabCeiling(z) : 7.65;
}

// A floor, a ceiling, four corner posts and four kerbs for each floor rectangle of an area, and
// a fill light and a lamp in its zone. Stairs (shapes with a floor function) get their treads.
export function blockout(zone, area, m = standInMats()) {
  if (!zone.userData.filled) {
    zone.add(new THREE.HemisphereLight('#C8D2DE', '#3A3F46', 0.6));
    zone.userData.filled = true;
  }
  for (const shape of area.shapes) {
    if (shape.kind !== 'rect') continue;
    const [cx, cz] = shape.at;
    const [hx, hz] = shape.half;
    if (shape.floor) {
      const steps = Math.max(1, Math.round((hz * 2) / 0.25));
      for (let i = 0; i < steps; i += 1) {
        const z = cz - hz + (i + 0.5) * ((hz * 2) / steps);
        const y = shape.floor(cx, z);
        box(zone, hx * 2, 0.04, (hz * 2) / steps - 0.02, m.floor, cx, y - 0.02, z, false);
      }
      continue;
    }
    const y = shape.y ?? 0;
    const top = ceilingAt(y, cz);
    box(zone, hx * 2, 0.05, hz * 2, m.floor, cx, y - 0.025, cz, false);
    box(zone, hx * 2, 0.04, hz * 2, m.ceiling, cx, top + 0.02, cz, false);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(zone, 0.06, top - y, 0.06, m.post, cx + sx * hx, (top + y) / 2, cz + sz * hz, false);
    for (const s of [-1, 1]) {
      box(zone, hx * 2, 0.08, 0.04, m.kerb, cx, y + 0.04, cz + s * hz, false);
      box(zone, 0.04, 0.08, hz * 2, m.kerb, cx + s * hx, y + 0.04, cz, false);
    }
  }
  const [sx, sy, sz] = area.spawn.at;
  if (area.lights > 0) lamp(zone, PAL.warm, 1.6, 7, [sx, Math.min(ceilingAt(sy, sz) - 0.2, sy + 2.0), sz]);
}
