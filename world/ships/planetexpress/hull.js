// The Planet Express airframe in hull metres. The belly stair, room line-up and flight pose use
// the same datum as shape.js. The skin, fin roots and nose lip follow the exterior reference frames.
import { THREE, std, basic, box, cyl, glow, sign, place, canvasTex, fitFont } from '../../../storyboard/rig.js';
import { between, hinge } from '../stock.js';
import { read, hull as hullglb, legs, grounded } from '../hullglb.js';
import { PAL, FACE, batch, ribbed, cel } from './kit.js';
import { pictures } from './model.js';
import { flash, SECONDS } from './darkmatter.js';

// The dark matter burn, the flight effect seen through the windows (interior.flight.create), and
// the light its flash throws into the rooms.
export { create, shine } from './darkmatter.js';

///////////////
// The shape
///////////////

// The shape (the profile, the decks, the stair, the doors, the window strip, the portholes, the
// hatch panel and the stance) is shape.js's; this file builds the hull on it.
export * from './shape.js';
import { LOW, STAIR, OPENING, SHAFT, DOOR, SLOT, lipAt, skinAt, sagAt, stripeY } from './shape.js';

const BERTHED = 8.71;                               // the height it is given a berth by (build)
const LEAF = { travel: 0.58, open: [0, 0.55] };
const TAU = 2 * Math.PI;

///////////////
// Shapes
///////////////

const V = (p) => new THREE.Vector3(...p);

const away = (p) => new THREE.Vector3(p[0], p[1] - stripeY(p[2]), 0);

// A skin through rows of points, as a geometry. Its faces turn toward `out(p)` (a sheet laid on the
// hull faces away from its middle), so rows may run either way. `normals`, rows like `rows`, gives
// each point's normal; without it they are worked out from the faces.
function sheet(rows, out = away, normals = null, omit = () => false) {
  const n = rows[0].length;
  const index = [];
  const a3 = new THREE.Vector3();
  const b3 = new THREE.Vector3();
  const c3 = new THREE.Vector3();
  const face = new THREE.Vector3();
  let lean = 0;
  for (let i = 0; i < rows.length - 1; i += 1) {
    if (omit(i)) continue;
    for (let j = 0; j < n - 1; j += 1) {
      const a = i * n + j;
      const c = a + n;
      index.push(a, a + 1, c, a + 1, c + 1, c);
      a3.set(...rows[i][j]);
      b3.set(...rows[i][j + 1]).sub(a3);
      c3.set(...rows[i + 1][j]).sub(a3);
      lean += face.crossVectors(b3, c3).dot(out(rows[i][j]));
    }
  }
  if (lean < 0) for (let k = 0; k < index.length; k += 3) [index[k + 1], index[k + 2]] = [index[k + 2], index[k + 1]];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3));
  geometry.setIndex(index);
  if (normals) geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals.flat(2), 3));
  else geometry.computeVertexNormals();
  return geometry;
}

///////////////
// The body
///////////////

// The stations along the slot in the belly, where the skin round it was measured (shape.js SLOT).
const stations = SLOT.z;

// The two tones of the skin's halves: a picture of theirs is one tone on the other, parted by one drawn edge.
const MINT = '#5CE482';
const KEEL = '#2F8D51';                             // the belly's along the keel
const GLINT = '#9EFF97';                            // the light on the crown

// The edge between two tones of a picture of the model's, as a mask: 1 where it is `on`, 0 where it is `off`.
// The picture's dots are 2 cm on the hull and its edge climbs them in steps; the mask is softened
// across `SOFT` dots, and drawn it is cut again at the half (paint), so the edge is one clean line from any
// distance.
const SOFT = 6;
const EDGES = new Map();
function softened(hard, w, h) {
  let dots = hard;
  // Three passes of a plain mean, along and up, are as good as a bell.
  for (const [step, count, lines, next] of [[1, w, h, w], [w, h, w, 1], [1, w, h, w], [w, h, w, 1], [1, w, h, w], [w, h, w, 1]]) {
    const soft = new Float32Array(w * h);
    const at = (line, k) => dots[line * next + Math.min(count - 1, Math.max(0, k)) * step];
    for (let line = 0; line < lines; line += 1) {
      let sum = 0;
      for (let k = -SOFT; k <= SOFT; k += 1) sum += at(line, k);
      for (let k = 0; k < count; k += 1) {
        soft[line * next + k * step] = sum / (2 * SOFT + 1);
        sum += at(line, k + SOFT + 1) - at(line, k - SOFT);
      }
    }
    dots = soft;
  }
  return dots;
}
function edgeOf(which, off, on, also = () => false) {
  if (EDGES.has(which)) return EDGES.get(which);
  const [r0, g0, b0] = new THREE.Color(off).getStyle().match(/\d+/g).map(Number);
  const [dr, dg, db] = new THREE.Color(on).getStyle().match(/\d+/g).map((v, k) => v - [r0, g0, b0][k]);
  const mask = new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat);
  EDGES.set(which, mask);
  mask.wrapS = mask.wrapT = THREE.RepeatWrapping;
  mask.magFilter = THREE.LinearFilter;
  mask.minFilter = THREE.LinearMipmapLinearFilter;
  mask.generateMipmaps = true;
  mask.anisotropy = 8;
  DRAWN.read(which, (image) => {
    const [w, h] = [image.width, image.height];
    const pen = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d');
    pen.drawImage(image, 0, 0);
    const { data } = pen.getImageData(0, 0, w, h);
    const dots = softened(Float32Array.from({ length: w * h }, (_, i) => (((data[4 * i] - r0) * dr + (data[4 * i + 1] - g0) * dg + (data[4 * i + 2] - b0) * db) / (dr * dr + dg * dg + db * db) > 0.5 || also(((i % w) + 0.5) / w, 1 - (Math.floor(i / w) + 0.5) / h) ? 1 : 0)), w, h);
    mask.image = { data: Uint8Array.from({ length: w * h }, (_, i) => Math.round(255 * dots[(h - 1 - Math.floor(i / w)) * w + (i % w)])), width: w, height: h };
    mask.dispose();                                 // its size has changed: a new one on the card
    mask.needsUpdate = true;
  });
  return mask;
}

// The two lower fins lie in one corner of the picture they share with the roundel (blender/exterior.py enamel), at
// 1 cm a dot: their shadow and the light on their leading edge are cut from masks in the same way, red and green.
const WING = { wide: 1152 / 4096, high: 474 / 2048, tone: '#077C4F', shadow: '#044940', light: '#0CBA7D' };
let wings = null;
function wingEdges(which) {
  if (wings) return wings;
  wings = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat);
  wings.magFilter = THREE.LinearFilter;
  wings.minFilter = THREE.LinearMipmapLinearFilter;
  wings.generateMipmaps = true;
  wings.anisotropy = 8;
  DRAWN.read(which, (image) => {
    const [w, h] = [Math.round(image.width * WING.wide), Math.round(image.height * WING.high)];
    const pen = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d');
    pen.drawImage(image, 0, h - image.height);      // its foot
    const { data } = pen.getImageData(0, 0, w, h);
    const [dark, bright] = [(green) => green < 99, (green) => green > 155].map((is) => softened(Float32Array.from({ length: w * h }, (_, i) => (is(data[4 * i + 1]) ? 1 : 0)), w, h));
    const dots = new Uint8Array(4 * w * h).fill(255);
    for (let i = 0; i < w * h; i += 1) {
      const from = (h - 1 - Math.floor(i / w)) * w + (i % w);
      dots[4 * i] = Math.round(255 * dark[from]);
      dots[4 * i + 1] = Math.round(255 * bright[from]);
    }
    wings.image = { data: dots, width: w, height: h };
    wings.dispose();
    wings.needsUpdate = true;
  });
  return wings;
}

// The light on the crown is an ellipse in the model's picture, and its fore end cut across the nose in a curve. In 05
// and 13 it runs on over the whole nose to the tip: so ahead of its middle all above its axis is lit too. The picture
// is laid on the flank in metres, 18 along from z -6.5 and 7 up; the axis is the one it was drawn round (exterior.py
// painted_cel).
function litNose(u, v) {
  const z = 18 * u - 6.5;
  return z > 4.93 && 7 * v > 5.22 - 0.172 * (z - 4) - 0.04 * (z - 4) ** 2;
}

// The model's own paint, drawn as the show draws it: its colour or its picture as they are in the file,
// lit by nothing in the hangar and toned by nothing. A plain colour falls to `shade` of itself in one step
// where its face turns from the light overhead (the pictures have that step drawn in them). The shade Blender
// baked onto the corners goes over the fittings at `worn` of its strength, and over none of the skin,
// where it would show each face of the mesh as a panel. With `edge` (edgeOf) it is `color` and `tone`, parted
// by that edge; with `wing` (wingEdges) the lower fins' part of the picture is drawn from its masks. A `line` is
// one of the model's drawn outlines: where a dot of the screen covers more of it than the line is wide, from afar or
// along a grazing face, it goes half way to the green round it, or it would break into dashes that crawl.
const KEY = 'normalize(vec3(0.21, 0.88, 0.42))';
function paint({ color = '#FFFFFF', map = null, edge = null, tone = null, shade = 0.66, worn = 0.4, wing = null, line = false }) {
  const material = new THREE.MeshBasicMaterial({ color, map: edge ?? map, vertexColors: worn > 0, toneMapped: false, side: THREE.DoubleSide });
  const step = material.map ? 1 : shade;
  material.onBeforeCompile = (shader) => {
    if (edge) {
      shader.uniforms.tone = { value: new THREE.Color(tone) };
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'uniform vec3 tone;\nvoid main() {')
        .replace('#include <map_fragment>', `
          float over = texture2D(map, vMapUv).r - 0.5;
          float wide = max(fwidth(over), 0.002);
          diffuseColor.rgb = mix(diffuseColor.rgb, tone, smoothstep(-wide, wide, over));`);
    }
    if (wing) {
      Object.assign(shader.uniforms, { wings: { value: wing }, wingTones: { value: [WING.tone, WING.shadow, WING.light].map((c) => new THREE.Color(c)) } });
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'uniform sampler2D wings;\nuniform vec3 wingTones[3];\nvoid main() {')
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec2 onWing = vMapUv / vec2(${WING.wide.toFixed(6)}, ${WING.high.toFixed(6)});
          vec2 cut = texture2D(wings, onWing).rg - 0.5;
          vec2 broad = max(fwidth(cut), vec2(0.002));
          cut = smoothstep(-broad, broad, cut);
          if (onWing.x < 1.0 && onWing.y < 1.0) diffuseColor.rgb = mix(mix(wingTones[0], wingTones[1], cut.r), wingTones[2], cut.g);`);
    }
    if (line) {
      shader.uniforms.greenRound = { value: new THREE.Color(KEEL) };
      shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec3 vSpot;\nvoid main() {\nvSpot = position;');
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'varying vec3 vSpot;\nuniform vec3 greenRound;\nvoid main() {')
        .replace('#include <color_fragment>', `
          float dotWide = max(length(dFdx(vSpot)), length(dFdy(vSpot)));   // metres of the line under one dot
          diffuseColor.rgb = mix(diffuseColor.rgb, greenRound, 0.5 * smoothstep(0.025, 0.09, dotWide));
          #include <color_fragment>`);
    }
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vFacing;\nvoid main() {\nvFacing = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'varying vec3 vFacing;\nvoid main() {')
      .replace('#include <color_fragment>', `
        ${worn > 0 ? `diffuseColor.rgb *= mix(1.0, vColor.r, ${worn.toFixed(2)});` : ''}
        float toLight = dot(normalize(vFacing), ${KEY});
        diffuseColor.rgb *= mix(${step.toFixed(3)}, 1.0, smoothstep(-0.16, -0.10, toLight));
      `);
  };
  material.customProgramCacheKey = () => ['pe-paint', step, worn, edge !== null, wing !== null, line].join();
  return material;
}

function pilotLight(g, x, y, z) {
  sign(g, 0.25, 0.155, (pen, w, h) => {
    pen.fillStyle = '#282943';
    pen.fillRect(w * 0.04, h * 0.61, w * 0.92, h * 0.34);
    pen.fillStyle = '#E4E1B7';
    pen.font = fitFont(pen, 'PILOT LIGHT', w * 0.84, h * 0.23, FACE, 800);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText('PILOT LIGHT', w / 2, h * 0.78);
    pen.fillStyle = '#2E67F9';
    pen.beginPath();
    pen.moveTo(w * 0.5, h * 0.05);
    pen.bezierCurveTo(w * 0.85, h * 0.56, w * 0.49, h * 0.72, w * 0.36, h * 0.48);
    pen.quadraticCurveTo(w * 0.29, h * 0.33, w * 0.5, h * 0.05);
    pen.fill();
    pen.fillStyle = '#A4E5FF';
    pen.beginPath();
    pen.ellipse(w * 0.51, h * 0.43, w * 0.063, h * 0.12, 0, 0, TAU);
    pen.fill();
  }, { x, y, z, ry: Math.PI, transparent: true, ppm: 640 });
}

// The nozzles' mouths as the model has them: each bore's middle and half its width and height, at its
// after end. The face leans, so each stands at its own z.
export function mouthsOf(root, bore) {
  const mouths = [];
  const spot = new THREE.Vector3();
  root.traverse((child) => {
    if (!child.isMesh || child.material !== bore) return;
    const { position } = child.geometry.attributes;
    for (const list of piecesOf(child.geometry)) {
      const around = new THREE.Box3();
      for (const k of list) around.expandByPoint(spot.fromBufferAttribute(position, k));
      const [half, middle] = [around.getSize(new THREE.Vector3()).multiplyScalar(0.5), around.getCenter(new THREE.Vector3())];
      mouths.push({ x: middle.x, y: middle.y, z: around.min.z, wide: half.x, high: half.y });
    }
  });
  return mouths;
}

// The engine's light, laid in the model's nozzles: the burn disc in each of the twenty bores, the
// PILOT LIGHT sign in the topmost (49), the cores, the halo and the plumes. The bell, its face and the
// nozzles themselves are the model's (hull.glb).
function engineLight(g, mouths) {
  const middle = (key) => mouths.reduce((sum, mouth) => sum + mouth[key], 0) / mouths.length;
  const [midY, end] = [middle('y'), middle('z')];
  const burner = batch();
  const burnMat = basic('#111422', { fog: false });
  burnMat.map = canvasTex(64, 64, (pen, w, h) => {
    const light = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    light.addColorStop(0, '#FFFFFF');
    light.addColorStop(0.43, '#E7F4FF');
    light.addColorStop(0.66, '#365CC8');
    light.addColorStop(1, '#171823');
    pen.fillStyle = light;
    pen.fillRect(0, 0, w, h);
  });
  for (const { x, y, z, wide, high } of mouths) burner.add(new THREE.CircleGeometry(0.97, 24).rotateY(Math.PI).scale(wide, high, 1), burnMat, x, y, z + 0.05);
  const top = mouths.reduce((best, mouth) => (mouth.y > best.y ? mouth : best));
  const pilot = new THREE.Group();
  pilot.name = 'pe-nozzle-pilot-light';
  g.add(pilot);
  pilotLight(pilot, top.x, top.y, top.z + 0.03);
  const [burn] = burner.done(g);
  const halo = glow(g, '#6D91FF', 3.65, 0, midY, end - 0.18, 0);
  const cores = batch();
  const mouthGlow = basic('#94C8FF', { additive: true, opacity: 0, fog: false });
  mouthGlow.map = halo.material.map;
  for (const { x, y, z } of mouths) {
    cores.add(new THREE.PlaneGeometry(0.55, 0.55).rotateY(Math.PI), mouthGlow, x, y, z - 0.014);
  }
  const [jets] = cores.done(g);
  const plumes = new THREE.Group();
  plumes.position.z = end;
  g.add(plumes);
  const flame = batch();
  const plumeMat = basic('#6C9CFF', { additive: true, opacity: 0.55, fog: false, side: THREE.DoubleSide });
  plumeMat.map = canvasTex(64, 128, (pen, w, h) => {
    const falloff = pen.createRadialGradient(w / 2, h * 0.77, 0, w / 2, h * 0.77, w * 0.49);
    falloff.addColorStop(0, '#FFFFFF');
    falloff.addColorStop(0.35, '#B1E3FF');
    falloff.addColorStop(0.78, 'rgba(56, 100, 255, 0.55)');
    falloff.addColorStop(1, 'rgba(18, 38, 255, 0)');
    pen.translate(0, h * 0.77);
    pen.scale(1, 3.4);
    pen.translate(0, -h * 0.77);
    pen.fillStyle = falloff;
    pen.fillRect(0, 0, w, h);
  });
  for (const { x, y, z } of mouths) {
    for (const rx of [0, Math.PI / 2]) {
      const blade = new THREE.PlaneGeometry(0.43, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
      flame.add(blade.rotateZ(rx), plumeMat, x, y, z - end);
    }
  }
  flame.done(plumes);
  return { burn, pilot, plumes, jets, glow: halo };
}

function portGlass() {
  const glass = basic('#FFFFFF');
  glass.map = canvasTex(64, 64, (pen, w, h) => {
    const dark = pen.createLinearGradient(0, 0, w * 0.7, h);
    dark.addColorStop(0, '#5F8895');
    dark.addColorStop(0.52, '#253C46');
    dark.addColorStop(1, '#122833');
    pen.fillStyle = dark;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#192F39';
    pen.lineWidth = w * 0.082;
    pen.beginPath();
    pen.arc(w / 2, h / 2, w * 0.466, 0, TAU);
    pen.stroke();
    pen.fillStyle = 'rgba(186,222,229,0.53)';
    pen.beginPath();
    pen.ellipse(w * 0.37, h * 0.35, w * 0.18, h * 0.045, -0.54, 0, TAU);
    pen.fill();
  });
  return glass;
}

// A geometry's pieces, the corners of the faces joined to one another: a list of corners each.
function piecesOf(geometry) {
  const pos = geometry.attributes.position;
  const count = pos.count;
  const index = geometry.index ? geometry.index.array : Array.from({ length: count }, (_, k) => k);
  const keys = new Map();
  const weld = Array.from({ length: count }, (_, k) => {
    const key = [pos.getX(k), pos.getY(k), pos.getZ(k)].map((v) => Math.round(v * 1e4)).join(',');
    if (!keys.has(key)) keys.set(key, keys.size);
    return keys.get(key);
  });
  const parent = Array.from({ length: keys.size }, (_, k) => k);
  const root = (k) => (parent[k] === k ? k : (parent[k] = root(parent[k])));
  for (let t = 0; t < index.length; t += 3) {
    const a = root(weld[index[t]]);
    parent[root(weld[index[t + 1]])] = a;
    parent[root(weld[index[t + 2]])] = a;
  }
  const pieces = new Map();
  for (let k = 0; k < count; k += 1) {
    const r = root(weld[k]);
    if (!pieces.has(r)) pieces.set(r, []);
    pieces.get(r).push(k);
  }
  return [...pieces.values()];
}

// The model's uvs run in metres over the whole hull; a porthole's drawn ring and highlight need each
// piece of glass to span the whole picture. Lays each piece flat on the plane it faces and fits it to
// the square. The panes down the sides are also brought out `PROUD` and lean out at the foot (`LEAN` a metre)
// as the skin does: as they are in the model its curve comes up to 5 cm through their feet, inside the rims. And they
// are `FULL` as wide, to go under the rims all round.
const PROUD = 0.012;
const FULL = 1.27;
const LEAN = 0.06;
const FITTED = new WeakSet();
function fitGlass(geometry) {
  if (FITTED.has(geometry)) return;
  FITTED.add(geometry);
  const pos = geometry.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  const p = new THREE.Vector3();
  for (const list of piecesOf(geometry)) {
    const mid = new THREE.Vector3();
    for (const k of list) mid.add(p.fromBufferAttribute(pos, k));
    mid.divideScalar(list.length);
    // The way the piece faces: out from the hull's long axis, toward the nose ahead of the visor.
    const n = new THREE.Vector3(mid.x, mid.y - stripeY(mid.z), Math.max(0, mid.z - 9.6) * 2.2).normalize();
    const up = new THREE.Vector3(-n.y, n.x, 0).multiplyScalar(Math.sign(n.x) || 1);   // up the skin, square to n
    if (mid.z < 9) for (const k of list) pos.setXYZ(k, ...p.fromBufferAttribute(pos, k).sub(mid).multiplyScalar(FULL).add(mid).addScaledVector(n, PROUD - LEAN * p.clone().sub(mid).dot(up)));
    const u = Math.abs(n.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0).cross(n).normalize();
    const v = new THREE.Vector3().crossVectors(n, u);
    const flat = list.map((k) => [k, p.fromBufferAttribute(pos, k).dot(u), p.dot(v)]);
    const [u0, u1] = [Math.min(...flat.map((f) => f[1])), Math.max(...flat.map((f) => f[1]))];
    const [v0, v1] = [Math.min(...flat.map((f) => f[2])), Math.max(...flat.map((f) => f[2]))];
    for (const [k, fu, fv] of flat) {
      uv[2 * k] = (fu - u0) / Math.max(1e-6, u1 - u0);
      uv[2 * k + 1] = (fv - v0) / Math.max(1e-6, v1 - v0);
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export function setTopHatch(parts, open) {
  if (parts?.hatch) parts.hatch.rotation.x = -between(open, 0, 1) * (87 * Math.PI / 180);
}

// The lit shaft over the stair. Its walls end `HEM` above the edge of the slot in the belly, so none of
// it hangs below the hull.
const HEM = 0.006;
function shaft(parent) {
  const g = new THREE.Group();
  g.name = 'pe-hull-shaft';
  parent.add(g);
  const lining = std('#FFFFFF', { rough: 0.75, side: THREE.DoubleSide, emissive: '#2E4A3C' });
  lining.map = canvasTex(256, 256, ribbed);
  lining.map.wrapS = THREE.RepeatWrapping;
  lining.map.wrapT = THREE.RepeatWrapping;
  const end = std('#7FB495', { rough: 0.75, side: THREE.DoubleSide, emissive: '#2E4A3C' });
  const { z0, z1 } = OPENING;
  const ceiling = SHAFT.top;
  const x = SHAFT.half;
  // The side walls, each from the slot's edge up, the ribs running up it. Their feet turn out over the skin inside,
  // so no light comes in between.
  for (const side of [-1, 1]) {
    const rows = stations.map((z) => [[side * (x + 0.06), skinAt(z) + 0.02, z], [side * x, lipAt(z) + HEM, z], [side * x, ceiling, z]]);
    const geometry = sheet(rows);
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(rows.flat().flatMap(([, y, z]) => [z / 1.2, y / 1.2]), 2));
    place(g, new THREE.Mesh(geometry, lining), 0, 0, 0, false);
  }
  // The forward wall and the after bulkhead, their feet on the slot's edge; the bulkhead has the
  // doorway in it.
  const across = (z, door) => {
    const shape = new THREE.Shape();
    const foot = lipAt(z) + HEM;
    shape.moveTo(-x, foot);
    shape.lineTo(x, foot);
    shape.lineTo(x, ceiling);
    shape.lineTo(-x, ceiling);
    if (door) {
      const hole = new THREE.Path();
      hole.moveTo(-DOOR.half, LOW);
      hole.lineTo(-DOOR.half, LOW + DOOR.high);
      hole.lineTo(DOOR.half, LOW + DOOR.high);
      hole.lineTo(DOOR.half, LOW);
      shape.holes.push(hole);
    }
    return place(g, new THREE.Mesh(new THREE.ShapeGeometry(shape), end), 0, 0, z, false);
  };
  across(z1, false);
  across(z0 + 0.002, true);
  box(g, 2 * x, 0.04, z1 - z0, end, 0, ceiling + 0.02, (z0 + z1) / 2, false);
  for (const side of [-1, 1]) box(g, 0.08, 0.03, z1 - z0 - 0.3, basic('#FFE6C0', { fog: false }), side * (x - 0.12), ceiling - 0.02, (z0 + z1) / 2, false);
  // The doorway's frame: jambs, a header and the sill's edge.
  const frame = std(PAL.trim, { rough: 0.6 });
  for (const side of [-1, 1]) box(g, 0.05, DOOR.high, 0.06, frame, side * (DOOR.half + 0.025), LOW + DOOR.high / 2, z0 + 0.03, false);
  box(g, 2 * DOOR.half + 0.1, 0.05, 0.12, frame, 0, LOW + DOOR.high + 0.025, z0 + 0.06, false);   // out over the top tread, so whoever jumps in passes under it
  // behind the header, over the open doorway: dark, where the inside of the hull would show from the stair's foot
  box(g, 2 * DOOR.half + 0.1, 0.24, 0.01, basic('#1B2B25'), 0, LOW + DOOR.high + 0.125, z0 - 0.055, false);
  box(g, 2 * DOOR.half + 0.035, 0.065, 0.435, std('#9AA0A4', { rough: 0.7 }), 0, LOW - 0.0325, z0 - 0.0875, false);
  return g;
}

// The doors at the stair's head, seen from the shaft: two green leaves, each with a round window,
// which slide apart into the bulkhead (doors).
function doorLeaves(g) {
  const leafMat = std('#6E9483', { rough: 0.6 });
  const pane = std('#1C2A30', { rough: 0.2, metal: 0.4 });
  const gap = basic('#1B2B25');
  const leaves = [-1, 1].map((side) => {
    const leaf = new THREE.Group();
    leaf.position.set(side * (DOOR.half / 2), LOW, DOOR.z - 0.03);
    g.add(leaf);
    box(leaf, DOOR.half - 0.005, DOOR.high - 0.01, 0.04, leafMat, 0, DOOR.high / 2, 0, false);
    const window = cyl(leaf, 0.11, 0.11, 0.05, pane, -side * 0.06, DOOR.high * 0.68, 0.005, 14, false);
    window.rotation.x = Math.PI / 2;
    box(leaf, 0.03, 0.18, 0.05, std(PAL.trim, { rough: 0.6 }), -side * (DOOR.half / 2 - 0.05), DOOR.high * 0.5, 0.01, false);
    // A dark flange behind it, past its edges, so nothing in the hull shows through the gaps.
    box(leaf, DOOR.half + 0.05, DOOR.high + 0.05, 0.008, gap, 0, DOOR.high / 2 + 0.025, -0.03, false);
    leaf.userData.side = side;
    return leaf;
  });
  return leaves;
}

// The leaves that close the belly in flight, hinged along the slot's long sides, just outside its edge
// and flush with the skin there. Docked they are folded up behind the shaft's walls and not drawn
// (flight.js); in flight they lie across the slot, a little lower along the middle as the belly is.
const REACH = 0.74;                                 // from the middle to the hinge: 5 cm past the slot's edge, on the skin's inside
function bellyLeaves(g, shell) {
  const [z0, z1] = [stations[0], stations.at(-1)];
  const zMid = (z0 + z1) / 2;
  const [start, end] = [skinAt(z0), skinAt(z1)];
  const tilt = Math.atan2(end - start, z1 - z0);
  return [-1, 1].map((side) => {
    const x = side * REACH;
    const y = (start + end) / 2;
    const pivot = hinge(g, x, y, zMid);
    pivot.rotation.x = -tilt;
    // each comes 4 mm past the middle and 3 cm under the belly aft, so no light shows along their edges
    const rows = stations.map((z) => [-0.004, REACH / 2, REACH].map((u) => [side * u, skinAt(z) - sagAt(z) * (1 - (u / REACH) ** 2), z === z0 ? z - 0.03 : z]));
    const geometry = sheet(rows).translate(-x, -y, -zMid).rotateX(tilt);
    place(pivot, new THREE.Mesh(geometry, shell), 0, 0, 0, false);
    pivot.userData.side = side;
    pivot.rotation.z = (-side * Math.PI) / 2;
    return pivot;
  });
}

///////////////
// The hull
///////////////

// The hull as Blender models it (blender/ beside this file writes hull.glb), read once as the
// module loads.
const BYTES = await read(new URL('./hull.glb', import.meta.url));

// The paints of the model's materials, by name: every colour and picture is the file's own (blender/
// measures.py PAINTS and exterior.py enamel), but for the glass, the face the burn lights up and the skin's
// tones, which are the pictures' own said again (MINT, KEEL, GLINT).
const DRAWN = pictures(BYTES);
const SMOOTH = { shade: 1, worn: 0 };
const HOW = {
  hull: { ...SMOOTH, color: MINT, tone: GLINT, also: litNose },
  belly: { ...SMOOTH, color: MINT, tone: KEEL },
  fin: SMOOTH,
  door: { ...SMOOTH, color: MINT },                 // the skin comes through it in patches: one tone, and its seam drawn round it
  hull2: { ...SMOOTH, color: MINT },
  stripe: SMOOTH,
  stripe_under: SMOOTH,
  ink: { ...SMOOTH, line: true },
  dark: { line: true },
  seam: SMOOTH,
  nozzle_bore: { shade: 1, worn: 0 },
  visor_glass: { worn: 0 },
};
function paintsOf() {
  const lid = std('#8FD8F5', { rough: 0.18, metal: 0.08, emissive: '#387085', flat: false, side: THREE.DoubleSide });
  lid.transparent = true;
  lid.opacity = 0.67;
  lid.depthWrite = false;
  return {
    ...Object.fromEntries(DRAWN.materials.map((material) => {
      const { baseColorFactor = [1, 1, 1] } = material.pbrMetallicRoughness;
      const picture = DRAWN.of(material);
      const { tone = null, also, ...how } = HOW[material.name] ?? {};
      return [material.name, paint({
        color: new THREE.Color(...baseColorFactor.slice(0, 3)),
        ...(tone ? { tone, edge: edgeOf(picture, how.color, tone, also) } : { map: picture === null ? null : DRAWN.map(picture) }),
        ...how,
        ...(material.name === 'fin' ? { wing: wingEdges(picture) } : {}),
      })];
    })),
    glass: portGlass(),
    lid_glass: lid,
    nozzle_face: cel('#514D38', { floor: 0.33 }),
  };
}

// The model closes its stair well with walls and a ceiling of its own, across the doorway and inside the
// lit shaft built here (shaft), and each half of its shell with a flat cap, at y 3.52, whose edge comes
// 2 cm into the shaft and over the doorway: the skin without them, the same corners with those faces
// left out, so the far hull still knows the surface (world/ships/far.js).
function openWell({ attributes, index }) {
  const { position } = attributes;
  const kept = [];
  for (let t = 0; t < index.count; t += 3) {
    const face = [0, 1, 2].map((k) => index.getX(t + k));
    const inWell = face.every((i) => Math.abs(position.getX(i)) < 0.75 && position.getY(i) < SHAFT.top + 0.05 && position.getZ(i) > OPENING.z0 - 0.05 && position.getZ(i) < OPENING.z1 + 0.35);
    const wall = inWell && face.some((i) => position.getY(i) > skinAt(position.getZ(i)) + 0.2);
    const cap = face.every((i) => Math.abs(position.getY(i) - 3.52) < 0.08 && Math.abs(position.getZ(i) - 6.85) < 2.05) && face.some((i) => Math.abs(position.getX(i)) < 0.7);
    if (!wall && !cap) kept.push(...face);
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute);
  geometry.setIndex(kept);
  return geometry;
}

// Each group is named so the hull, engine and moving gear can be counted.
const PIECES = ['body', 'engine', 'gear'];

export function build(g, m) {
  // The airframe moves independently of the berth's ground equipment.
  const frame = new THREE.Group();
  frame.name = 'pe-hull-frame';
  g.add(frame);
  const piece = Object.fromEntries(PIECES.map((name) => {
    const group = new THREE.Group();
    group.name = `pe-hull-${name}`;
    frame.add(group);
    return [name, group];
  }));
  const paints = paintsOf();
  const keel = paint({ color: KEEL, ...SMOOTH });
  const spring = paint({ color: MINT, ...SMOOTH });
  const made = hullglb(piece.body, BYTES, paints, { wear: 'none' });
  made.root.traverse((child) => {
    if (!child.isMesh) return;
    // Each porthole spans its own picture, so the ring drawn on it shows.
    if (child.material === paints.glass) fitGlass(child.geometry);
    if ([paints.hull, paints.belly].includes(child.material) && child.parent === made.nodes.body) child.geometry = openWell(child.geometry);
    // The ski's spring is not charted on the hull's picture: it takes its plain tone.
    if (child.material === paints.hull && child.parent === made.nodes.lips) child.material = spring;
    if (child.material.isMeshBasicMaterial) child.castShadow = true;   // drawn in its own light, it still shades the deck
  });
  // What stays on the berth hangs off g beside flight.js groundRig()'s base, never off the frame.
  for (const group of Object.values(grounded(made, ['ground']))) g.add(group);
  const hatch = made.nodes.hatch;
  hatch.name = 'pe-bubble-hatch';
  // The hall seats each bay's shorter ships on its floor and the taller on its terrace, by the height of their
  // boxes at rest (world/bowl.js). Tipped up on its cradle this one is 16 m tall and swings its tail 4 m
  // aft, which strikes the terrace's rail from a floor berth: it goes on being berthed by the height it
  // always has been, 34 cm over its fin, by a mark nothing draws.
  const mark = box(g, 0.02, 0.02, 0.02, paints.dark, 0, BERTHED - 0.01, -5.2, false);
  mark.name = 'pe-berthed-height';
  mark.visible = false;
  const { burn, pilot, plumes, jets, glow: flare } = engineLight(piece.engine, mouthsOf(made.root, paints.nozzle_bore));

  // The gear: the stair and the one curved ski it comes down over (the model's node for it is `lips`), both on
  // the hinge at the stair's head, folding together into the belly as the ship lifts. The model keeps the nodes of
  // the two struts it had, each with a 4 cm cube inside the hull that marks its place: they are no legs, and not drawn.
  const legsOf = legs(made, { stair: [0, LOW, STAIR.head], lips: [0, LOW, STAIR.head] });
  for (const name of ['strut_aft', 'strut_fore']) made.nodes[name].visible = false;
  // The ski's toe lies on the deck in the way to the stair, at the feet. It is no part of the hull overhead, so a ray
  // up from the deck there (check.mjs, for the room over the owner's eye) goes by it.
  made.nodes.lips.traverse((part) => { part.raycast = () => {}; });
  const stair = legsOf.stair;
  // The way in: the lit shaft the stair climbs into, the doors at its head and the leaves that
  // close the belly in flight.
  const lining = shaft(piece.gear);
  const well = glow(piece.gear, '#FFC88A', 2.2, 0, 2.35, 5.6, 0.3);
  const door = doorLeaves(piece.gear);
  const leaves = bellyLeaves(piece.gear, keel);

  const gear = [stair, legsOf.lips];
  const parts = { stair, gear, leaves, lining, burn, face: paints.nozzle_face, pilot, plumes, jets, glow: flare, door, hatch, well, frame, jumpAt: null };
  doors(0, parts);
  setTopHatch(parts, 0);
  engine(parts);
  return parts;
}

// The doors at the stair's head, as they open (ajar 0 shut to 1 open): the two leaves slide apart
// into the bulkhead, fully open before the feet may pass at 0.6.
export function doors(ajar, parts) {
  const k = between(ajar, ...LEAF.open);
  for (const leaf of parts?.door ?? []) leaf.position.x = leaf.userData.side * (DOOR.half / 2 + LEAF.travel * k);
}

const DIM = new THREE.Color('#111422');             // the nozzles on the berth, the engine cold
const BLUE = new THREE.Color('#CFE2FF');            // full burn, blue-white
const VIOLET = new THREE.Color(PAL.darkMatter);     // the dark matter flash
const HALO = new THREE.Color('#6F96FF');            // the glow round the face at full burn
const FACE_BASE = new THREE.Color('#393326');
const FACE_COLD = new THREE.Color('#16140F');       // the face's own light, cold
const FACE_HOT = new THREE.Color('#283666');       // spill around the bright nozzle mouths (07)
const burning = new THREE.Color();

// The nozzles are dim on the berth. They burn blue at cruise and plume as the ship lifts.
// The dark matter flash adds a brief violet-white peak.
export function engine(parts, drive = {}) {
  if (!parts?.burn) return;
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  const t = drive.t ?? 0;
  if (phase === 'jump') parts.jumpAt ??= t;
  else parts.jumpAt = null;
  const level = phase === 'docked' ? 0 : phase === 'lift' || phase === 'land' ? flight : 1;
  const bright = parts.jumpAt === null ? 0 : flash((t - parts.jumpAt) / SECONDS.out);
  burning.copy(DIM).lerp(BLUE, level).lerp(VIOLET, bright);
  parts.burn.material.color.copy(burning);
  parts.face.color.copy(FACE_BASE).lerp(FACE_HOT, 0.45 * level);
  parts.face.emissive.copy(FACE_COLD).lerp(FACE_HOT, level).lerp(VIOLET, 0.45 * bright);
  parts.pilot.visible = level < 0.22;
  parts.jets.visible = level > 0.01;
  parts.jets.material.opacity = 0.92 * level;
  parts.glow.material.color.copy(DIM).lerp(HALO, level).lerp(VIOLET, bright);
  parts.glow.material.opacity = 0.24 * level + 0.28 * bright;
  parts.glow.scale.setScalar(3.45 + 1.8 * bright);
  if (parts.plumes) {
    const thrust = phase === 'orbit' ? 0.35 : 0.88;
    const reach = (thrust + 0.35 * bright) * between(level, 0.30, 1);
    parts.plumes.visible = reach > 0.01;
    parts.plumes.scale.set(1, 1, Math.max(1e-3, reach));
    parts.plumes.children[0].material.opacity = 0.76 * level;
  }
}
