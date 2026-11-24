// The Tug's own colours and materials and the fittings more than one of its files uses: rails,
// bars and tubes, flat plates, the deck's grating and chequer plate, hazard chevrons, stencils,
// lamps, window panes, and the merge that draws a fitting of many pieces in a few calls. Every
// file in this folder may use these; none changes them.
//
// blockout() is the stand-in a part's file builds until that part is built for real: a floor,
// a ceiling, corner posts and kerbs for each of its areas, and a lamp. It is not the ship.
import { THREE, std, basic, box, cyl, text, canvasTex } from '../../../storyboard/rig.js';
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
// Merging
///////////////

// Everything under `from`, gathered by material into one mesh each and put in `into`, so a fitting
// of many pieces draws in a few calls. `from` is taken out of the scene.
export function gather(from, into) {
  into.updateMatrixWorld(true);
  from.updateMatrixWorld(true);
  const back = new THREE.Matrix4().copy(into.matrixWorld).invert();
  const lots = new Map();
  from.traverse((child) => {
    if (!child.isMesh || child.isInstancedMesh || child.userData.outside) return;
    const geometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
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
