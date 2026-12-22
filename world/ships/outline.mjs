// How alike a ship's full hull and its far version look from the distance at which the page swaps
// them (far.js SWAP):
//
//   node world/ships/outline.mjs [ID ...]        every ship in SWAP unless named
//
// Both are drawn as the page draws them 1080 pixels high at the hall's field of view, each surface
// in its paint's own colour, from eight sides at eye height and four from above. outline is the
// least share of the two outlines that overlaps, colour the most their colours differ (0 to 1, the
// mean over 8 pixel blocks). A far version passes at 0.98 and over, and 0.015 and under.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { THREE } from '../../storyboard/rig.js';
import { parse } from './glb.js';
import { SWAP } from './far.js';

export const LEAST = { outline: 0.98, colour: 0.015 };
const PIXELS = 540 / Math.tan((31 * Math.PI) / 180);  // how many a metre takes up, a metre away
const EYE = 2.3;
const BLOCK = 8;
const HAIR = /seam|rivet/;                          // a far version has none: they count as what they lie on

// A model's triangles, nine numbers each, and each one's colour as its place in the model's own tones, from 1.
export function readTriangles(file) {
  const tones = [];
  const bytes = readFileSync(file);
  const { materials } = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString('utf8'));
  const toneOf = (name) => {
    const { baseColorFactor = [1, 1, 1] } = materials.find((one) => one.name === name).pbrMetallicRoughness ?? {};
    tones.push(baseColorFactor.slice(0, 3).map((v) => Math.min(1, v) ** (1 / 2.2)));
    return tones.length;
  };
  const root = new THREE.Group();
  root.add(...parse(new Uint8Array(bytes), ({ name }) => ({ name })));
  root.updateMatrixWorld(true);
  const [corners, inks, known] = [[], [], new Map()];
  const v = new THREE.Vector3();
  root.traverse(({ isMesh, material, geometry, matrixWorld }) => {
    if (!isMesh || HAIR.test(material.name)) return;
    if (!known.has(material.name)) known.set(material.name, toneOf(material.name));
    for (let i = 0; i < geometry.index.count; i += 1) {
      corners.push(...v.fromBufferAttribute(geometry.attributes.position, geometry.index.getX(i)).applyMatrix4(matrixWorld));
      if (i % 3 === 0) inks.push(known.get(material.name));
    }
  });
  return { corners: Float64Array.from(corners), inks, tones };
}

// Which tone each pixel of a square picture shows (0 for none), seen from eye toward middle.
function drawn({ corners, inks }, eye, middle, size) {
  const ahead = new THREE.Vector3().subVectors(middle, eye).normalize();
  const right = new THREE.Vector3(ahead.z, 0, -ahead.x).normalize();
  const up = new THREE.Vector3().crossVectors(ahead, right);
  const shown = new Uint8Array(size * size);
  const nearest = new Float32Array(size * size);    // one over the distance
  const [x, y, near] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const v = new THREE.Vector3();
  for (let t = 0; t < corners.length; t += 9) {
    let behind = false;
    for (let k = 0; k < 3; k += 1) {
      v.fromArray(corners, t + k * 3).sub(eye);
      const depth = v.dot(ahead);
      behind ||= depth < 0.1;
      near[k] = 1 / depth;
      x[k] = size / 2 + (PIXELS * v.dot(right)) / depth;
      y[k] = size / 2 + (PIXELS * v.dot(up)) / depth;
    }
    const whole = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2]);
    if (behind || Math.abs(whole) < 1e-9) continue;
    const from = (list) => Math.max(0, Math.ceil(Math.min(...list) - 0.5));
    const to = (list) => Math.min(size - 1, Math.floor(Math.max(...list) - 0.5));
    for (let row = from(y); row <= to(y); row += 1) for (let column = from(x); column <= to(x); column += 1) {
      const [dx, dy] = [column + 0.5 - x[2], row + 0.5 - y[2]];
      const a = ((y[1] - y[2]) * dx + (x[2] - x[1]) * dy) / whole;
      const b = ((y[2] - y[0]) * dx + (x[0] - x[2]) * dy) / whole;
      if (a < 0 || b < 0 || a + b > 1) continue;
      const here = a * near[0] + b * near[1] + (1 - a - b) * near[2];
      const at = row * size + column;
      if (here <= nearest[at]) continue;
      nearest[at] = here;
      shown[at] = inks[t / 9];
    }
  }
  return shown;
}

// { outline, colour } of two models seen from distance metres: the worst of the views.
export function compare(full, far, distance, views = 12) {
  const box = new THREE.Box3().setFromArray(full.corners);
  const middle = box.getCenter(new THREE.Vector3());
  const size = Math.min(2400, Math.ceil((1.3 * PIXELS * box.getSize(new THREE.Vector3()).length()) / distance) + 40);
  const wide = Math.ceil(size / BLOCK);
  const worst = { outline: 1, colour: 0 };
  for (let k = 0; k < views; k += 1) {
    const level = k < 8;
    const [turn, rise] = [(k / (level ? 8 : 4)) * Math.PI * 2 + 0.2, level ? 0 : 0.6];
    const eye = new THREE.Vector3(Math.sin(turn) * Math.cos(rise), Math.sin(rise), Math.cos(turn) * Math.cos(rise)).multiplyScalar(distance).add(middle);
    if (level) eye.y = EYE;
    const [p, q] = [drawn(full, eye, middle, size), drawn(far, eye, middle, size)];
    const blocks = new Float64Array(wide * wide * 3);
    let [both, either] = [0, 0];
    for (let i = 0; i < p.length; i += 1) {
      if (p[i] || q[i]) either += 1;
      if (!p[i] || !q[i]) continue;
      both += 1;
      const block = (Math.floor(Math.floor(i / size) / BLOCK) * wide + Math.floor((i % size) / BLOCK)) * 3;
      for (let c = 0; c < 3; c += 1) blocks[block + c] += full.tones[p[i] - 1][c] - far.tones[q[i] - 1][c];
    }
    worst.outline = Math.min(worst.outline, both / either);
    worst.colour = Math.max(worst.colour, blocks.reduce((sum, v) => sum + Math.abs(v), 0) / 3 / both);
  }
  return worst;
}

export function compareShip(id, views) {
  const [full, far] = ['hull', 'far'].map((name) => readTriangles(new URL('./' + id + '/' + name + '.glb', import.meta.url)));
  return { ...compare(full, far, SWAP[id], views), triangles: [full, far].map(({ inks }) => inks.length) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ids = process.argv.slice(2);
  let failed = 0;
  for (const id of ids.length ? ids : Object.keys(SWAP)) {
    const { outline, colour, triangles } = compareShip(id);
    const passes = outline >= LEAST.outline && colour <= LEAST.colour;
    failed += passes ? 0 : 1;
    console.log((passes ? 'PASS ' : 'FAIL ') + id.padEnd(14) + ' at ' + SWAP[id] + ' m, outline ' + outline.toFixed(4) + ', colour ' + colour.toFixed(4) + ', ' + triangles.join(' to ') + ' triangles');
  }
  if (failed) process.exitCode = 1;
}
