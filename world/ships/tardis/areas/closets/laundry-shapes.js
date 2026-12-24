// What the laundry (laundry.js) is built from: turned, swept, cut and bevelled shapes, and the drawn
// skins of its brick, tile, stone, copper, wood and printed boxes.
import { THREE, canvasTex, scatter } from './kit.js';
import { gallifreyan } from '../../kit.js';
import { relief } from '../../../../../storyboard/shipkit.js';

export const TAU = Math.PI * 2;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

///////////////
// Shapes
///////////////

// A grid of nu by nv faces through at(u, v), its uv from uv(u, v); `closed` joins its two sides smoothly.
export function surface(nu, nv, at, { uv = (u, v) => [u, v], closed = false } = {}) {
  const position = [];
  const coords = [];
  const index = [];
  for (let j = 0; j <= nv; j += 1) for (let i = 0; i <= nu; i += 1) {
    position.push(...at(i / nu, j / nv));
    coords.push(...uv(i / nu, j / nv));
  }
  for (let j = 0; j < nv; j += 1) for (let i = 0; i < nu; i += 1) {
    const a = j * (nu + 1) + i;
    index.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1);
  }
  const made = new THREE.BufferGeometry();
  made.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  made.setAttribute('uv', new THREE.Float32BufferAttribute(coords, 2));
  made.setIndex(index);
  made.computeVertexNormals();
  if (closed) {
    const n = made.attributes.normal;
    const sum = V(0, 0, 0);
    for (let j = 0; j <= nv; j += 1) {
      const [a, b] = [j * (nu + 1), j * (nu + 1) + nu];
      sum.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, sum.x, sum.y, sum.z);
      n.setXYZ(b, sum.x, sum.y, sum.z);
    }
  }
  return made;
}

// A round bar swept along points [[x, y, z], ...], r thick or r(u) along it, its corners rounded
// off by `bend` metres.
export function sweep(points, r, { sides = 6, bend = 0, steps = 2, wide = 1 } = {}) {
  const line = [];
  const thickest = typeof r === 'function' ? Math.max(r(0), r(0.5)) : r;
  sides = Math.min(sides, thickest < 0.0125 ? 4 : thickest < 0.03 ? 6 : thickest < 0.1 ? 9 : 18);
  points.forEach((p, k) => {
    const at = V(...p);
    if (!bend || k === 0 || k === points.length - 1) return line.push(at);
    const before = V(...points[k - 1]).sub(at);
    const after = V(...points[k + 1]).sub(at);
    const a = at.clone().addScaledVector(before.clone().normalize(), Math.min(bend, before.length() / 2.1));
    const b = at.clone().addScaledVector(after.clone().normalize(), Math.min(bend, after.length() / 2.1));
    for (let s = 0; s <= steps; s += 1) {
      const u = s / steps;
      line.push(a.clone().multiplyScalar((1 - u) ** 2).addScaledVector(at, 2 * u * (1 - u)).addScaledVector(b, u * u));
    }
    return null;
  });
  const n = line.length - 1;
  const rings = [];
  let side = null;
  for (let k = 0; k <= n; k += 1) {
    const along = line[Math.min(n, k + 1)].clone().sub(line[Math.max(0, k - 1)]).normalize();
    if (!side) side = Math.abs(along.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
    side = side.clone().addScaledVector(along, -side.dot(along)).normalize();
    rings.push([line[k], side, along.clone().cross(side)]);
  }
  return surface(sides, n, (u, v) => {
    const [c, a, b] = rings[Math.round(v * n)];
    const thick = typeof r === 'function' ? r(v) : r;
    const p = c.clone().addScaledVector(a, Math.cos(u * TAU) * thick * wide).addScaledVector(b, Math.sin(u * TAU) * thick);
    return [p.x, p.y, p.z];
  }, { uv: (u, v) => [u, v * n], closed: true });
}

// Points [[r, y], ...] from the bottom up, turned.
export const lathe = (points, sides = 16) => {
  const far = Math.max(...points.map(([r]) => r));
  return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), Math.min(sides, far < 0.04 ? 6 : far < 0.07 ? 10 : far < 0.21 ? 16 : far < 0.7 ? 26 : 36));
};
// A turned thing lying with its axis along z, its first point at the back.
export const facing = (points, sides) => lathe(points, sides).rotateX(Math.PI / 2);

// An outline cut out d thick with its edges bevelled by b, standing in x and y with its middle at z = 0.
export function cut(shape, d, b = 0.008, { segs = 1, curve = 2 } = {}) {
  return new THREE.ExtrudeGeometry(shape, { depth: Math.max(d - 2 * b, 1e-3), bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: segs, curveSegments: curve }).translate(0, 0, -Math.max(d - 2 * b, 1e-3) / 2);
}
export function rounded(w, h, r = 0) {
  const s = new THREE.Shape();
  const [x, y] = [w / 2, h / 2];
  if (!r) return s.moveTo(-x, -y).lineTo(x, -y).lineTo(x, y).lineTo(-x, y).closePath();
  s.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0).lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI).lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
// A block w by h by d about its middle, bevelled by b, or square where b is too fine to see; its uv in metres.
export const block = (w, h, d, b = 0.008) => {
  if (b > 0.0101) return cut(rounded(w, h), d, Math.min(b, d / 2.2));
  const made = new THREE.BoxGeometry(w, h, d);
  const uv = made.attributes.uv;
  for (let i = 0; i < 24; i += 1) uv.setXY(i, uv.getX(i) * (i < 8 ? d : w), uv.getY(i) * (i < 8 || i >= 16 ? h : d));
  return made;
};
export const outline = (points) => {
  const s = new THREE.Shape();
  points.forEach(([x, y], k) => (k ? s.lineTo(x, y) : s.moveTo(x, y)));
  return s.closePath();
};

// The flat faces of a cut shape made to read round where they meet at less than `limit`.
export function soften(made, limit = 0.75) {
  const flat = made.index ? made.toNonIndexed() : made;
  const p = flat.attributes.position;
  const n = flat.attributes.normal;
  const at = new Map();
  const faces = [];
  const [a, b, c] = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
  const name = (i) => Math.round(p.getX(i) * 2000) + ',' + Math.round(p.getY(i) * 2000) + ',' + Math.round(p.getZ(i) * 2000);
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    const face = b.clone().sub(a).cross(c.clone().sub(a));
    const unit = face.clone().normalize();
    faces.push([face, unit]);
    for (let k = 0; k < 3; k += 1) {
      const key = name(i + k);
      if (!at.has(key)) at.set(key, []);
      at.get(key).push(faces.length - 1);
    }
  }
  const least = Math.cos(limit);
  for (let i = 0; i < p.count; i += 1) {
    const own = faces[Math.floor(i / 3)][1];
    a.set(0, 0, 0);
    for (const f of at.get(name(i))) if (faces[f][1].dot(own) > least) a.add(faces[f][0]);
    a.normalize();
    n.setXYZ(i, a.x, a.y, a.z);
  }
  return flat;
}

// A heap that leaves out what no one can see: a one-sided face turned away from every one of
// `eyes`, the corners of the places an eye can stand. Each material's pieces are drawn as one mesh.
export function seenHeap(parent, eyes) {
  const piles = new Map();
  const place = new THREE.Object3D();
  const turned = new THREE.Matrix3();
  return {
    // What is put from here on is seen from these places alone.
    seenFrom(list) { eyes = list; },
    put(material, made, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1], base = null) {
      const both = material.side !== THREE.FrontSide;
      place.position.set(...at);
      place.rotation.set(...turn);
      place.scale.set(...size);
      place.updateMatrix();
      const m = base ? place.matrix.premultiply(base) : place.matrix;
      const e = m.elements;
      const k = turned.getNormalMatrix(m).elements;
      const [p, n, uv, index] = [made.attributes.position.array, made.attributes.normal.array, made.attributes.uv?.array, made.index?.array];
      const count = p.length / 3;
      const moved = new Float32Array(p.length);
      for (let i = 0; i < p.length; i += 3) {
        const [x, y, z] = [p[i], p[i + 1], p[i + 2]];
        moved[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
        moved[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        moved[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      }
      const kept = [];
      const total = index ? index.length : count;
      for (let i = 0; i < total; i += 3) {
        const [a, b, c] = index ? [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3] : [i * 3, i * 3 + 3, i * 3 + 6];
        const ax = moved[a], ay = moved[a + 1], az = moved[a + 2];
        const ux = moved[b] - ax, uy = moved[b + 1] - ay, uz = moved[b + 2] - az;
        const vx = moved[c] - ax, vy = moved[c + 1] - ay, vz = moved[c + 2] - az;
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        if (nx * nx + ny * ny + nz * nz < 4e-13) continue;                     // a sliver
        let seen = both;
        for (let q = 0; q < eyes.length && !seen; q += 1) seen = nx * (eyes[q][0] - ax) + ny * (eyes[q][1] - ay) + nz * (eyes[q][2] - az) > 0;
        if (seen) kept.push(a, b, c);
      }
      if (!piles.has(material)) piles.set(material, []);
      const [position, normal, coords] = [new Float32Array(kept.length * 3), new Float32Array(kept.length * 3), new Float32Array(kept.length * 2)];
      kept.forEach((v, i) => {
        position[i * 3] = moved[v]; position[i * 3 + 1] = moved[v + 1]; position[i * 3 + 2] = moved[v + 2];
        const [x, y, z] = [n[v], n[v + 1], n[v + 2]];
        const [q, r, s] = [k[0] * x + k[3] * y + k[6] * z, k[1] * x + k[4] * y + k[7] * z, k[2] * x + k[5] * y + k[8] * z];
        const l = Math.sqrt(q * q + r * r + s * s) || 1;
        normal[i * 3] = q / l; normal[i * 3 + 1] = r / l; normal[i * 3 + 2] = s / l;
        if (uv) { coords[i * 2] = uv[(v / 3) * 2]; coords[i * 2 + 1] = uv[(v / 3) * 2 + 1]; }
      });
      piles.get(material).push([position, normal, coords]);
    },
    done() {
      for (const [material, pieces] of piles) {
        const made = new THREE.BufferGeometry();
        [['position', 3], ['normal', 3], ['uv', 2]].forEach(([name, size], w) => {
          const all = new Float32Array(pieces.reduce((sum, piece) => sum + piece[w].length, 0));
          let from = 0;
          for (const piece of pieces) { all.set(piece[w], from); from += piece[w].length; }
          made.setAttribute(name, new THREE.BufferAttribute(all, size));
        });
        parent.add(new THREE.Mesh(made, material));
      }
      piles.clear();
    },
  };
}

// A heap set about a place and turn of its own: put as the heap's, in the thing's own measure. It can
// stand on another such, and then in that one's measure.
export function standing(pile, at, turn = 0, tilt = 0) {
  const base = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, turn, 0, 'YXZ')).setPosition(...at);
  const under = typeof pile === 'function' ? pile : null;
  if (under) base.premultiply(under.base);
  const heap = under ? under.heap : pile;
  const put = (material, made, spot, spin, size) => heap.put(material, made, spot, spin, size, base);
  return Object.assign(put, { base, heap });
}

///////////////
// Pictures
///////////////

export const speck = (pen, w, h, count, inks, size = 1.4, seed = 1) => {
  for (let k = 0; k < count; k += 1) {
    pen.fillStyle = inks[k % inks.length];
    const s = 0.5 + scatter(k * 3.7 + seed) * size;
    pen.fillRect(scatter(k * 1.3 + seed) * w, scatter(k * 2.1 + seed + 4) * h, s, s);
  }
};
export const shade = (hex, by) => '#' + new THREE.Color(hex).multiplyScalar(by).getHexString();
export const blotch = (pen, w, h, count, ink, low, high, seed) => {
  for (let k = 0; k < count; k += 1) {
    const [x, y, r] = [scatter(k * 3.1 + seed) * w, scatter(k * 5.3 + seed) * h, low + scatter(k * 7.7 + seed) * (high - low)];
    for (const dx of [-w, 0, w]) {
      const g = pen.createRadialGradient(x + dx, y, 0, x + dx, y, r);
      g.addColorStop(0, ink);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      pen.fillStyle = g;
      pen.fillRect(x + dx - r, y - r, r * 2, r * 2);
    }
  }
};
// What is printed: soap boxes, dials, a clock, bell plates and jar fillings, sixteen to a picture.
export const PRINT = 768;
export const print = (k) => (u, v) => [((k % 4) * 192 + 2 + u * 188) / PRINT, 1 - (Math.floor(k / 4) * 192 + 2 + v * 188) / PRINT];
export function prints(pen) {
  const on = (k, draw) => {
    pen.save();
    pen.translate((k % 4) * 192, Math.floor(k / 4) * 192);
    pen.beginPath();
    pen.rect(0, 0, 192, 192);
    pen.clip();
    draw();
    pen.restore();
  };
  const fill = (ink) => { pen.fillStyle = ink; pen.fillRect(0, 0, 192, 192); };
  const round = (x, y, r, ink) => { pen.fillStyle = ink; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill(); };
  const say = (words, y, size, ink, face = 'Georgia, serif', x = 96) => { pen.fillStyle = ink; pen.font = '700 ' + size + 'px ' + face; pen.textAlign = 'center'; pen.fillText(words, x, y); };
  const rays = (x, y, n, r, a, b) => { for (let i = 0; i < n; i += 1) { pen.fillStyle = i % 2 ? a : b; pen.beginPath(); pen.moveTo(x, y); pen.arc(x, y, r, (i / n) * TAU, ((i + 1) / n) * TAU); pen.fill(); } };
  on(0, () => { fill('#E8B030'); rays(96, 150, 28, 220, '#E8B030', '#F4D27A'); round(96, 150, 52, '#C2331E'); say('SUDS', 76, 58, '#7A1810'); say('for all weathers', 176, 16, '#FBE8B8'); });
  on(1, () => {                                                                // a tall blue box with two lit windows and six panels
    fill('#1C3E78');
    pen.fillStyle = '#102650';
    pen.fillRect(0, 0, 192, 12);
    pen.fillStyle = '#0B1630';
    pen.fillRect(16, 18, 160, 22);
    say('SOAP POWDER BOX', 34, 14, '#F2F0E0', 'Helvetica, Arial, sans-serif');
    for (const x of [22, 102]) for (let r = 0; r < 4; r += 1) {
      pen.fillStyle = r ? '#16336A' : '#F4E6B4';
      pen.fillRect(x, 48 + r * 35, 68, 29);
      pen.strokeStyle = '#0C1C3E';
      pen.lineWidth = 3;
      pen.strokeRect(x, 48 + r * 35, 68, 29);
      if (!r) { for (const i of [23, 45]) { pen.fillStyle = '#16336A'; pen.fillRect(x + i, 48, 3, 29); } pen.fillRect(x, 61, 68, 3); }
    }
  });
  on(2, () => { fill('#1E5A48'); round(122, 78, 44, '#F0E6C4'); round(138, 68, 38, '#1E5A48'); for (let k = 0; k < 16; k += 1) round(16 + scatter(k) * 160, 12 + scatter(k + 40) * 110, 1.6 + scatter(k + 9) * 2, '#F0E6C4'); say('MOON', 150, 38, '#F0E6C4'); say('FLAKES', 178, 24, '#E0B860'); });
  on(3, () => { fill('#A8281E'); round(96, 82, 58, '#F2E4C4'); pen.fillStyle = '#A8281E'; pen.beginPath(); for (let i = 0; i < 16; i += 1) { const r = i % 2 ? 18 : 50; pen.lineTo(96 + Math.sin((i / 16) * TAU) * r, 82 - Math.cos((i / 16) * TAU) * r); } pen.fill(); say('STARCH', 174, 38, '#F2E4C4'); });
  on(4, () => { fill('#EFE4C6'); pen.fillStyle = '#2C5C8E'; for (let y = 0; y < 192; y += 24) pen.fillRect(0, y, 192, 9); pen.fillStyle = '#EFE4C6'; pen.fillRect(20, 52, 152, 88); pen.strokeStyle = '#2C5C8E'; pen.lineWidth = 4; pen.strokeRect(26, 58, 140, 76); say('WASHING', 92, 25, '#2C5C8E'); say('SODA', 124, 32, '#2C5C8E'); });
  on(5, () => { fill('#D86A24'); for (let k = 0; k < 22; k += 1) { const [x, y, r] = [scatter(k + 3) * 192, scatter(k + 23) * 192, 6 + scatter(k + 53) * 18]; round(x, y, r, 'rgba(255,240,206,0.35)'); round(x - r * 0.3, y - r * 0.3, r * 0.25, 'rgba(255,255,255,0.8)'); } round(96, 96, 46, '#FBF0D0'); say('No. 9', 107, 30, '#8A2E10'); });
  on(6, () => {                                                                // a pressure gauge
    fill('#B08A46');
    round(96, 96, 92, '#F0E4C4');
    pen.lineWidth = 9;
    for (const [a, b, ink] of [[0.75, 1.65, '#3E7A4A'], [1.65, 2.0, '#D09A2C'], [2.0, 2.25, '#B02A1C']]) { pen.strokeStyle = ink; pen.beginPath(); pen.arc(96, 96, 76, a * Math.PI, b * Math.PI); pen.stroke(); }
    pen.strokeStyle = '#2A1E12';
    pen.lineWidth = 3;
    for (let k = 0; k <= 12; k += 1) { const a = (0.75 + (k / 12) * 1.5) * Math.PI; pen.beginPath(); pen.moveTo(96 + Math.cos(a) * (k % 3 ? 62 : 54), 96 + Math.sin(a) * (k % 3 ? 62 : 54)); pen.lineTo(96 + Math.cos(a) * 71, 96 + Math.sin(a) * 71); pen.stroke(); }
    say('LB', 146, 20, '#2A1E12');
  });
  on(7, () => { fill('#D8B468'); round(96, 96, 94, '#F2E8CC'); gallifreyan(pen, 96, 96, 82, '#5A3A1A', 5); });
  on(8, () => {                                                                // a washing machine's programme dial
    fill('#E8DCBC');
    round(96, 96, 90, '#F8F0D8');
    for (let k = 0; k < 12; k += 1) { const a = (k / 12) * TAU; round(96 + Math.cos(a) * 74, 96 + Math.sin(a) * 74, 7, ['#B02A1C', '#D09A2C', '#2C5C8E', '#3E7A4A'][Math.floor(k / 3)]); }
    round(96, 96, 52, '#E0D0A8');
  });
  on(9, () => {                                                                // the bell board's plates
    ['CONSOLE', 'LIBRARY', 'POOL', 'WARDROBE', 'CLOISTER', 'ZERO', 'ATTIC', '?'].forEach((name, k) => {
      const [x, y] = [(k % 2) * 96, Math.floor(k / 2) * 48];
      pen.fillStyle = '#F2EAD2';
      pen.fillRect(x, y, 96, 48);
      pen.strokeStyle = '#2A1E12';
      pen.lineWidth = 2;
      pen.strokeRect(x + 4, y + 4, 88, 40);
      say(name, y + 30, name.length > 7 ? 12.5 : 15, '#1E1610', 'Georgia, serif', x + 48);
    });
  });
  on(10, () => { fill('#EFEAE0'); speck(pen, 192, 192, 900, ['rgba(120,110,100,0.35)', '#FFFFFF'], 4, 3); });
  on(11, () => { fill('#2C62A8'); speck(pen, 192, 192, 900, ['#6EA4DC', '#16407A', '#A8CCEE'], 7, 5); });
  on(12, () => { fill('#7A5024'); for (let k = 0; k < 60; k += 1) { pen.save(); pen.translate(scatter(k) * 192, scatter(k + 80) * 192); pen.rotate(scatter(k + 7) * 3); pen.fillStyle = k % 3 ? '#D8AE6C' : '#B88444'; pen.fillRect(-26, -5, 52, 10); pen.fillStyle = '#4A2C10'; pen.fillRect(-26, -1, 34, 2); pen.restore(); } });
  on(13, () => { fill('#5A2E16'); speck(pen, 192, 192, 300, ['#3E1E0E', '#7A4422'], 8, 9); });
  on(14, () => { fill('#F4EEE0'); pen.fillStyle = '#D8CDB4'; for (let x = 0; x < 192; x += 16) pen.fillRect(x, 0, 3, 192); for (let k = 0; k < 26; k += 1) round(16 + scatter(k) * 160, scatter(k + 5) * 46, 13, ['#C0281E', '#E09A24', '#3E8A3A', '#8A2A6A', '#E8D040'][k % 5]); });
  on(15, () => { fill('#EADFC2'); pen.strokeStyle = '#6A4A24'; pen.lineWidth = 5; pen.strokeRect(12, 40, 168, 112); say('PEGS', 112, 46, '#4A2E14'); });
}

// Early morning somewhere far off: a low gold sun and its small companion in thin cloud, ranges of
// hills going back into haze, red grass, silver trees and a city under glass on the skyline.
export function morning(pen, w, whole) {
  const h = whole / 1.2;                                                       // the scene, with the near grass running on below it
  pen.fillStyle = '#5E1C12';
  pen.fillRect(0, h * 0.95, w, whole);
  const air = pen.createLinearGradient(0, 0, 0, h * 0.7);
  for (const [at, ink] of [[0, '#5C7C9C'], [0.28, '#98A4A8'], [0.52, '#E0B98C'], [0.76, '#FFCB80'], [1, '#FFE6B4']]) air.addColorStop(at, ink);
  pen.fillStyle = air;
  pen.fillRect(0, 0, w, h);
  const puff = (x, y, r, flat, ink) => {
    pen.save();
    pen.translate(x, y);
    pen.scale(1, flat);
    const g = pen.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, ink);
    g.addColorStop(0.5, ink.replace(/[\d.]+\)$/, (a) => (parseFloat(a) * 0.45).toFixed(3) + ')'));
    g.addColorStop(1, ink.replace(/[\d.]+\)$/, '0)'));
    pen.fillStyle = g;
    pen.fillRect(-r, -r, r * 2, r * 2);
    pen.restore();
  };
  const [sx, sy] = [w * 0.4, h * 0.53];
  puff(sx, sy, h * 0.75, 1, 'rgba(255,226,160,0.85)');
  for (let k = 0; k < 90; k += 1) {                                            // cloud in long bars, violet above and lit gold beneath
    const [x, y, r] = [scatter(k + 3) * w, h * (0.04 + 0.44 * scatter(k * 1.7 + 13)), 26 + 90 * scatter(k * 2.3 + 23)];
    puff(x, y, r, 0.16 + 0.1 * scatter(k), 'rgba(122,104,120,0.34)');
    puff(x + 5, y + r * 0.09, r * 0.94, 0.08, 'rgba(255,212,150,0.6)');
  }
  puff(sx, sy, h * 0.3, 1, 'rgba(255,240,200,0.9)');
  for (const [x, y, r] of [[sx, sy, 24], [w * 0.52, h * 0.47, 7]]) { puff(x, y, r * 2.2, 1, 'rgba(255,250,228,0.95)'); pen.fillStyle = '#FFFDF0'; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill(); }
  const lift = (u, seed, rough) => { let v = 0; for (let o = 1; o < 7; o += 1) v += (Math.abs(Math.sin(u * 1.35 * 2 ** o * 0.5 + seed * o)) * (rough ? 1 : 0.4) + (rough ? 0 : 0.3 * Math.sin(u * 1.1 * o + seed))) / 2 ** o; return v; };
  const ridge = (base, high, top, low, seed, rough) => {
    const g = pen.createLinearGradient(0, h * (base - high), 0, h * (base + 0.05));
    g.addColorStop(0, top);
    g.addColorStop(1, low);
    pen.fillStyle = g;
    pen.beginPath();
    pen.moveTo(0, whole);
    for (let x = 0; x <= w; x += 2) pen.lineTo(x, h * (base - high * lift((x / w) * 7, seed, rough)));
    pen.lineTo(w, whole);
    pen.fill();
  };
  ridge(0.7, 0.24, '#A99AA6', '#F4CF9C', 1.3, true);
  ridge(0.71, 0.17, '#A07F80', '#F2C288', 3.1, true);
  // The city: spires under a dome, small and pale.
  const [cx, cy] = [w * 0.64, h * 0.685];
  for (let k = -5; k <= 5; k += 1) {
    const t = 50 - Math.abs(k) * 7 + 12 * scatter(k + 9);
    const g = pen.createLinearGradient(cx + k * 7 - 3, 0, cx + k * 7 + 3, 0);
    g.addColorStop(0, '#FFE8BC');
    g.addColorStop(1, '#A4745C');
    pen.fillStyle = g;
    pen.beginPath(); pen.moveTo(cx + k * 7 - 3, cy); pen.lineTo(cx + k * 7, cy - t); pen.lineTo(cx + k * 7 + 3, cy); pen.fill();
  }
  const dome = pen.createRadialGradient(cx - 24, cy - 30, 2, cx, cy, 58);
  dome.addColorStop(0, 'rgba(255,255,240,0.85)');
  dome.addColorStop(0.4, 'rgba(255,240,206,0.22)');
  dome.addColorStop(1, 'rgba(255,244,214,0.5)');
  pen.fillStyle = dome;
  pen.beginPath(); pen.arc(cx, cy, 57, Math.PI, 0); pen.fill();
  pen.strokeStyle = 'rgba(255,252,236,0.8)';
  pen.lineWidth = 1.2;
  pen.stroke();
  for (let k = 0; k < 26; k += 1) puff(scatter(k + 60) * w, h * 0.7, 120, 0.12, 'rgba(255,222,170,0.5)');   // mist lying before it
  ridge(0.76, 0.08, '#B9704A', '#E0A06A', 5.2, false);
  for (let k = 0; k < 20; k += 1) puff(scatter(k + 90) * w, h * 0.765, 100, 0.09, 'rgba(255,214,156,0.4)');
  ridge(0.83, 0.1, '#A04A2C', '#C46E42', 2.4, false);
  ridge(0.9, 0.09, '#8C3220', '#6E2216', 7.7, false);
  for (let k = 0; k < 3800; k += 1) {                                          // the grass, blade by blade, lit at its tips toward the sun
    const y = h * 0.8 + (whole * 1.03 - h * 0.8) * (k / 3800);
    const near = ((k / 3800) * 1.9) ** 1.1;
    const x = scatter(k * 2.9) * w;
    const lit = Math.max(0, 1 - Math.abs(x - sx) / (w * 0.4));
    pen.strokeStyle = k % 3 === 0 ? 'rgba(255,' + Math.round(150 + 60 * lit) + ',' + Math.round(80 + 50 * lit) + ',' + (0.3 + 0.4 * lit).toFixed(2) + ')' : ['rgba(150,48,28,0.6)', 'rgba(86,22,16,0.6)'][k % 2];
    pen.lineWidth = 0.6 + 0.9 * near;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.quadraticCurveTo(x + 1, y - 4 - 10 * near, x + 3 + 5 * scatter(k), y - 5 - 15 * near);
    pen.stroke();
  }
  for (const [x, y, s] of [[0.27, 0.875, 1.35], [0.33, 0.79, 0.55], [0.58, 0.9, 1.6], [0.5, 0.775, 0.4], [0.76, 0.8, 0.7]]) {   // silver trees, dark to one side and bright to the sun's
    const [tx, ty] = [x * w, y * h];
    pen.strokeStyle = '#5E4A44';
    for (const [dx, dy, t] of [[2, -44, 3.6], [-14, -58, 1.8], [16, -62, 1.8]]) { pen.lineWidth = t * s; pen.beginPath(); pen.moveTo(tx, ty); pen.quadraticCurveTo(tx + 1, ty - 28 * s, tx + dx * s, ty + dy * s); pen.stroke(); }
    const toSun = x * w > sx ? -1 : 1;
    for (let k = 0; k < 320; k += 1) {
      const clump = k % 7;
      const [cx0, cy0] = [Math.cos(clump * 0.9 + x * 9) * 20 * (clump ? 1 : 0), Math.sin(clump * 0.9 + x * 9) * 15 * (clump ? 1 : 0)];
      const a = scatter(k * 3 + x) * TAU;
      const r = 17 * Math.sqrt(scatter(k * 5 + y));
      const face = Math.cos(a) * toSun * 0.7 - Math.sin(a) * 0.6 + (cx0 * toSun) / 40;
      pen.fillStyle = face > 0.25 ? 'rgba(255,248,224,0.85)' : face > -0.3 ? 'rgba(186,186,180,0.8)' : 'rgba(104,104,112,0.8)';
      pen.beginPath(); pen.arc(tx + (cx0 + Math.cos(a) * r) * s, ty + (-68 + cy0 + Math.sin(a) * r) * s, (1.1 + 1.5 * scatter(k)) * s, 0, TAU); pen.fill();
    }
  }
  puff(sx, sy, h * 0.6, 1, 'rgba(255,220,150,0.3)');                          // the sun's glow over it all
}

// Wood along v, stone, bricks, basketwork, the vault's boards, suds: each a small tiled picture.
export function grain(pen, w, h) {
  pen.fillStyle = '#B8936A';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 150; k += 1) {
    const x = scatter(k * 1.7) * w;
    pen.strokeStyle = k % 3 ? 'rgba(84,48,18,' + (0.06 + 0.15 * scatter(k)) + ')' : 'rgba(240,214,170,0.16)';
    pen.lineWidth = 0.6 + 2.4 * scatter(k + 5);
    for (const dx of [-w, 0, w]) {
      pen.beginPath();
      for (let y = 0; y <= h; y += 16) pen.lineTo(x + dx + Math.sin((y / h) * TAU + k) * 5 * scatter(k + 2), y);
      pen.stroke();
    }
  }
  for (let k = 0; k < 3; k += 1) for (let r = 9; r > 1; r -= 2) { pen.strokeStyle = 'rgba(70,36,12,0.22)'; pen.beginPath(); pen.ellipse?.(40 + k * 80, 50 + scatter(k) * 150, r * 0.6, r * 1.3, 0, 0, TAU); pen.stroke(); }
}
export function sandstone(pen, w, h) {
  pen.fillStyle = '#C2B8A4';
  pen.fillRect(0, 0, w, h);
  blotch(pen, w, h, 18, 'rgba(110,98,76,0.16)', 24, 90, 2);
  blotch(pen, w, h, 16, 'rgba(240,232,212,0.25)', 16, 60, 9);
  speck(pen, w, h, 2200, ['rgba(90,78,58,0.22)', 'rgba(250,244,228,0.3)', 'rgba(130,118,94,0.25)'], 1.4, 4);
}
export function bricks(pen, w, h) {
  pen.fillStyle = '#8A7A62';
  pen.fillRect(0, 0, w, h);
  for (let row = 0; row < 8; row += 1) for (let k = 0; k < 4; k += 1) {
    const [tall, long] = [h / 8, w / 4];
    const seed = row * 5 + k;
    for (const dx of k === 3 && row % 2 ? [0, -w] : [0]) {
      pen.fillStyle = shade(['#94624A', '#86543E', '#A07058', '#74483A'][Math.floor(scatter(seed) * 4)], 0.85 + 0.35 * scatter(seed + 3));
      pen.fillRect(k * long + (row % 2) * long * 0.5 + 2 + dx, row * tall + 2, long - 4, tall - 4);
    }
  }
  blotch(pen, w, h, 12, 'rgba(16,8,4,0.4)', 16, 60, 6);
  speck(pen, w, h, 1500, ['rgba(30,12,6,0.4)', 'rgba(232,180,140,0.25)'], 2, 12);
}
export function weave(pen, w, h) {
  pen.fillStyle = '#3A2410';
  pen.fillRect(0, 0, w, h);
  const n = 8;
  const s = w / n;
  for (let j = 0; j < n * 2; j += 1) for (let i = 0; i < n; i += 1) {
    const over = (i + j) % 2;
    const [x, y] = [i * s, (j * s) / 2];
    const g = pen.createLinearGradient(x, 0, x + s, 0);
    const base = ['#C08C4C', '#AE7A3E', '#CC9C5C', '#A06C34'][Math.floor(scatter(i * 7 + j) * 4)];
    g.addColorStop(0, shade(base, over ? 0.55 : 0.28));
    g.addColorStop(0.5, shade(base, over ? 1.15 : 0.45));
    g.addColorStop(1, shade(base, over ? 0.55 : 0.28));
    pen.fillStyle = g;
    pen.fillRect(x, y + 1.5, s, s / 2 - 3);
  }
}
export function boards(pen, w, h) {
  pen.fillStyle = '#A8926C';
  pen.fillRect(0, 0, w, h);
  const n = 8;
  for (let k = 0; k < n; k += 1) {
    const y = (k * h) / n;
    pen.fillStyle = shade('#C4AE88', 0.84 + 0.26 * scatter(k * 3.3 + 1));
    pen.fillRect(0, y + 2, w, h / n - 4);
    pen.fillStyle = 'rgba(255,238,200,0.5)';
    pen.fillRect(0, y + 3, w, 2);
    pen.fillStyle = 'rgba(40,22,8,0.75)';
    pen.fillRect(0, y - 1, w, 3);
  }
  blotch(pen, w, h, 14, 'rgba(84,50,18,0.14)', 50, 150, 15);
  blotch(pen, w, h, 6, 'rgba(70,110,84,0.14)', 30, 90, 35);
  speck(pen, w, h, 1400, ['rgba(70,40,14,0.35)', 'rgba(255,236,196,0.3)'], 2.4, 31);
}
export function suds(clear) {
  return (pen, w, h) => {
    if (clear) pen.clearRect(0, 0, w, h);
    else { pen.fillStyle = '#DCE6E4'; pen.fillRect(0, 0, w, h); }
    for (let k = 0; k < 420; k += 1) {
      const a = scatter(k * 3.1) * TAU;
      const far = clear ? (0.62 + 0.38 * Math.sqrt(scatter(k * 1.9 + 2))) * (w / 2) : 0;
      const [x, y] = clear ? [w / 2 + Math.cos(a) * far, h / 2 + Math.sin(a) * far] : [scatter(k) * w, scatter(k + 77) * h];
      const r = 2 + (clear ? 15 : 9) * scatter(k * 7.7) ** 2;
      if (clear && Math.hypot(x - w / 2, y - h / 2) + r > w / 2 - 1) continue;
      const g = pen.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.55, 'rgba(228,240,240,0.55)');
      g.addColorStop(0.9, 'rgba(250,255,255,0.9)');
      g.addColorStop(1, 'rgba(150,180,184,0)');
      pen.fillStyle = g;
      pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill();
    }
  };
}
// What a domed glass shows of the room: the window's bright round head, a lamp, a pale rim.
export function glint(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.save();
  pen.translate(w * 0.66, h * 0.33);
  pen.rotate(0.35);
  pen.fillStyle = 'rgba(255,246,222,0.85)';
  for (const s of [-1, 1]) for (const [y, t] of [[-20, 17], [0, 20]]) pen.fillRect(s > 0 ? 1.5 : -13.5, y, 12, t);
  pen.restore();
  const low = pen.createRadialGradient(w * 0.5, h * 0.5, w * 0.36, w * 0.5, h * 0.5, w * 0.5);
  low.addColorStop(0, 'rgba(255,220,160,0)');
  low.addColorStop(0.75, 'rgba(255,226,176,0.34)');
  low.addColorStop(1, 'rgba(255,240,210,0.1)');
  pen.fillStyle = low;
  pen.beginPath(); pen.arc(w / 2, h / 2, w / 2, 0, TAU); pen.fill();
  pen.strokeStyle = 'rgba(255,214,150,0.6)';
  pen.lineWidth = 5;
  pen.beginPath(); pen.arc(w / 2, h / 2, w * 0.4, 2.1, 2.9); pen.stroke();
}
export function embers(pen, w, h) {
  const g = pen.createRadialGradient(w / 2, h * 0.75, 0, w / 2, h * 0.7, w * 0.62);
  g.addColorStop(0, '#FFF2B8');
  g.addColorStop(0.35, '#FFB040');
  g.addColorStop(0.7, '#D8501A');
  g.addColorStop(1, '#3A0E04');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 40; k += 1) { pen.fillStyle = k % 2 ? 'rgba(60,14,4,0.7)' : 'rgba(255,210,110,0.7)'; pen.beginPath(); pen.arc(scatter(k) * w, h * (0.6 + 0.4 * scatter(k + 9)), 2 + 5 * scatter(k + 3), 0, TAU); pen.fill(); }
}

// A picture's height as the way its surface leans, for a material's normalMap: light raised, dark sunk.
export function leaning(w, h, draw, strength = 2.4) {
  const texture = relief(canvasTex(w, h, draw).image, { strength, wrap: true });
  if (texture) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Glazed brick laid in courses, 1.28 m square to tile: 'cream' to the vault, 'green' for the dado,
// whose top two courses are a band of moulded bosses. The glaze pools dark at each brick's edge, runs
// thin at its arris, and is crazed, chipped and stained as old wash-house walls are.
export const COURSE = 1.28;
export function glazedBrick(kind, high) {
  const green = kind === 'green';
  return (pen, w, h) => {
    const S = w / COURSE;
    pen.fillStyle = high ? '#1E1E1E' : green ? '#0E1613' : '#5C5140';
    pen.fillRect(0, 0, w, h);
    const inks = green ? ['#1C5547', '#24604C', '#174A3D', '#2C6A52', '#1D5140', '#123F36'] : ['#DDD0B2', '#D3C4A2', '#E6DBC2', '#CBB992', '#DACBAA', '#E2D3B0'];
    const gap = 0.005 * S;
    const rows = green ? 14 : 16;
    for (let row = 0; row < rows; row += 1) for (let k = 0; k < 8; k += 1) {
      const seed = row * 8 + k + (green ? 500 : 1);
      const [x, y, a, b] = [(k * 0.16 + (row % 2) * 0.08) * S + gap / 2, h - (row + 1) * 0.08 * S + gap / 2, 0.16 * S - gap, 0.08 * S - gap];
      for (const dx of k === 7 && row % 2 ? [0, -w] : [0]) {
        if (high) {
          // A pillowed face: its edges fall away in steps, and it leans a little its own way.
          const lean = 20 * (scatter(seed + 9) - 0.5);
          for (let e = 0; e < 5; e += 1) {
            const v = Math.round(70 + 36 * e);
            const i = e * S * 0.0026;
            const g = pen.createLinearGradient(x + dx, y, x + dx + a, y + b * scatter(seed + 2));
            g.addColorStop(0, 'rgb(' + [v + lean, v + lean, v + lean].map((n) => Math.round(Math.max(0, Math.min(255, n)))).join() + ')');
            g.addColorStop(1, 'rgb(' + [v - lean, v - lean, v - lean].map((n) => Math.round(Math.max(0, Math.min(255, n)))).join() + ')');
            pen.fillStyle = g;
            pen.fillRect(x + dx + i, y + i, a - 2 * i, b - 2 * i);
          }
        } else {
          const tone = 0.78 + 0.32 * scatter(seed + 3);
          const ink = inks[Math.floor(scatter(seed) * 6)];
          const g = pen.createLinearGradient(x + dx, y, x + dx + a * scatter(seed + 7), y + b);
          g.addColorStop(0, shade(ink, tone * 1.1));
          g.addColorStop(1, shade(ink, tone * 0.82));
          pen.fillStyle = g;
          pen.fillRect(x + dx, y, a, b);
          pen.strokeStyle = green ? 'rgba(4,14,10,0.5)' : 'rgba(92,62,26,0.38)';
          pen.lineWidth = S * 0.004;
          pen.strokeRect(x + dx + S * 0.002, y + S * 0.002, a - S * 0.004, b - S * 0.004);
          if (scatter(seed + 21) > 0.93) {                                   // a corner gone, to the biscuit
            pen.fillStyle = 'rgba(150,96,60,0.9)';
            pen.beginPath(); pen.moveTo(x + dx, y); pen.lineTo(x + dx + 13, y); pen.lineTo(x + dx + 5, y + 6); pen.lineTo(x + dx, y + 10); pen.fill();
          }
        }
      }
    }
    if (green) for (let k = 0; k < 8; k += 1) {
      const [x, y, s] = [k * 0.16 * S, 0, 0.16 * S];
      pen.fillStyle = high ? '#6A6A6A' : k % 2 ? '#8E4E18' : '#26594A';
      pen.fillRect(x + 1.5, y + 1.5, s - 3, s - 3);
      const g = pen.createRadialGradient(x + s * 0.44, y + s * 0.4, 0, x + s / 2, y + s / 2, s * 0.4);
      for (const [at, c, v] of k % 2 ? [[0, '#F0C070', 255], [0.3, '#D08C38', 240], [0.36, '#6A360E', 90], [0.62, '#C07C2C', 210], [0.7, '#5A2C0C', 80], [1, '#8E4E18', 106]] : [[0, '#E6CC8C', 255], [0.3, '#C8A050', 240], [0.36, '#103024', 90], [0.62, '#B89244', 210], [0.7, '#0E2A20', 80], [1, '#26594A', 106]]) g.addColorStop(at, high ? 'rgb(' + v + ',' + v + ',' + v + ')' : c);
      pen.fillStyle = g;
      pen.beginPath(); pen.arc(x + s / 2, y + s / 2, s * 0.4, 0, TAU); pen.fill();
    }
    if (high) return;
    blotch(pen, w, h, 16, green ? 'rgba(6,10,6,0.28)' : 'rgba(84,54,20,0.17)', 60, 230, green ? 5 : 3);
    pen.lineWidth = 0.8;
    for (let k = 0; k < 60; k += 1) {                                        // crazing
      let [x, y] = [scatter(k + 61) * w, scatter(k + 71) * h];
      pen.strokeStyle = green ? 'rgba(180,220,190,0.16)' : 'rgba(84,50,20,0.3)';
      pen.beginPath(); pen.moveTo(x, y);
      for (let s = 0; s < 5; s += 1) pen.lineTo(x += (scatter(k * 9 + s) - 0.5) * 34, y += (scatter(k * 7 + s) - 0.4) * 26);
      pen.stroke();
    }
    for (let k = 0; k < 14; k += 1) {                                        // drips, the lime and rust in them
      const [x, y, t] = [scatter(k + 31) * w, scatter(k + 41) * h * 0.6, (0.1 + 0.3 * scatter(k + 51)) * h];
      const g = pen.createLinearGradient(0, y, 0, y + t);
      const ink = k % 3 ? '236,228,206' : '120,66,24';
      g.addColorStop(0, 'rgba(' + ink + ',0)'); g.addColorStop(0.3, 'rgba(' + ink + ',0.22)'); g.addColorStop(1, 'rgba(' + ink + ',0)');
      pen.fillStyle = g;
      pen.fillRect(x, y, 3 + 9 * scatter(k), t);
    }
  };
}

// The vaults' thin tiles, glazed cream and honey, laid in a herringbone: 1 m square to tile.
export function herring(high) {
  return (pen, w, h) => {
    const u = w / 12;
    pen.fillStyle = high ? '#202020' : '#5A4630';
    pen.fillRect(0, 0, w, h);
    const inks = ['#E0CDA2', '#D6BE8E', '#E8D8B4', '#C9AC78', '#DCC698', '#C09A64', '#E4D2A8'];
    const lay = (x, y, a, b, seed) => {
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
        if (x + dx + a < 0 || x + dx > w || y + dy + b < 0 || y + dy > h) continue;
        if (high) for (let e = 0; e < 4; e += 1) { const v = 84 + 44 * e + 16 * (scatter(seed + 4) - 0.5); pen.fillStyle = 'rgb(' + [v, v, v].map(Math.round).join() + ')'; pen.fillRect(x + dx + 1 + e, y + dy + 1 + e, a - 2 - 2 * e, b - 2 - 2 * e); }
        else {
          const tone = 0.8 + 0.3 * scatter(seed + 3);
          const g = pen.createLinearGradient(x + dx, y + dy, x + dx + a, y + dy + b);
          const ink = inks[Math.floor(scatter(seed) * 7)];
          g.addColorStop(0, shade(ink, tone * 1.08)); g.addColorStop(1, shade(ink, tone * 0.86));
          pen.fillStyle = g;
          pen.fillRect(x + dx + 1.5, y + dy + 1.5, a - 3, b - 3);
        }
      }
    };
    for (let t = 0; t < 12; t += 1) for (let r = 0; r < 2; r += 1) {
      lay(((t + r * 6) % 12) * u, t * u, 3 * u, u, t * 5 + r * 71 + 1);
      lay(((t + 3 + r * 6) % 12) * u, (t - 2) * u, u, 3 * u, t * 7 + r * 53 + 2);
    }
    if (high) return;
    blotch(pen, w, h, 10, 'rgba(50,30,12,0.2)', 60, 200, 8);
    speck(pen, w, h, 500, ['rgba(60,36,12,0.3)', 'rgba(255,244,214,0.3)'], 2, 5);
  };
}

// The hall's floor: great worn flags, 2.4 m square to tile, dished along their middles, their joints
// packed with a century's dirt.
export const FLAG = 2.4;
export function flags(high) {
  return (pen, w, h) => {
    pen.fillStyle = high ? '#141414' : '#14100C';
    pen.fillRect(0, 0, w, h);
    const S = w / FLAG;
    let y = 0;
    [0.5, 0.42, 0.56, 0.44, 0.48].forEach((tall, r) => {
      const cuts = [[0.7, 0.96, 0.74], [0.9, 0.62, 0.88], [0.66, 0.84, 0.9], [1.0, 0.72, 0.68], [0.78, 0.7, 0.92]][r];
      let x = [0, 0.34, 0.12, 0.46, 0.22][r];
      cuts.forEach((long, k) => {
        const seed = r * 7 + k * 3 + 1;
        for (const dx of [0, -FLAG]) {
          const [l, t, a, b] = [(x + dx) * S + 3, y * S + 3, long * S - 6, tall * S - 6];
          if (l + a < 0) continue;
          if (high) {
            for (let e = 0; e < 5; e += 1) { const v = Math.round(90 + 26 * e + 14 * (scatter(seed) - 0.5)); pen.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; pen.beginPath(); pen.roundRect?.(l + e * 1.6, t + e * 1.6, a - 3.2 * e, b - 3.2 * e, 9 - e); pen.fill(); }
            const g = pen.createRadialGradient(l + a / 2, t + b / 2, 0, l + a / 2, t + b / 2, a * 0.5);
            g.addColorStop(0, 'rgba(120,120,120,0.55)'); g.addColorStop(1, 'rgba(180,180,180,0)');
            pen.fillStyle = g;
            pen.fillRect(l + 8, t + 8, a - 16, b - 16);
          } else {
            const tone = 0.74 + 0.42 * scatter(seed + 2);
            const g = pen.createLinearGradient(l, t, l + a * scatter(seed), t + b);
            const ink = ['#6E6252', '#645A4E', '#766650', '#5C5448', '#6A5C4A'][Math.floor(scatter(seed + 5) * 5)];
            g.addColorStop(0, shade(ink, tone * 1.1)); g.addColorStop(1, shade(ink, tone * 0.85));
            pen.fillStyle = g;
            pen.beginPath(); pen.roundRect?.(l, t, a, b, 9); pen.fill();
          }
        }
        x += long;
      });
      y += tall;
    });
    speck(pen, w, h, 5200, high ? ['rgba(60,60,60,0.4)', 'rgba(220,220,220,0.3)'] : ['rgba(20,14,8,0.35)', 'rgba(196,178,146,0.22)'], 2.6, 8);
    if (high) return;
    blotch(pen, w, h, 26, 'rgba(14,10,6,0.3)', 40, 190, 5);
    blotch(pen, w, h, 12, 'rgba(176,150,110,0.12)', 60, 220, 25);
  };
}

// The landing's encaustic tiles, 0.8 m square to tile: buff, oxblood and slate about a small star.
export function encaustic(high) {
  return (pen, w, h) => {
    const s = w / 4;
    pen.fillStyle = high ? '#262626' : '#1C140E';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 4; j += 1) {
      const seed = i * 5 + j * 11 + 3;
      const [x, y] = [i * s + 1.5, j * s + 1.5];
      const tone = 0.8 + 0.34 * scatter(seed);
      if (high) { for (let e = 0; e < 4; e += 1) { const v = 110 + 34 * e + Math.round(18 * (scatter(seed + 1) - 0.5)); pen.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; pen.fillRect(x + e, y + e, s - 3 - 2 * e, s - 3 - 2 * e); } continue; }
      const plainTile = (i + j) % 2;
      pen.fillStyle = shade(plainTile ? '#6A2C20' : '#B69C74', tone);
      pen.fillRect(x, y, s - 3, s - 3);
      if (plainTile) continue;
      pen.save();
      pen.translate(x + s / 2 - 1.5, y + s / 2 - 1.5);
      for (const [r, r2, n, ink] of [[0.46, 0.3, 4, '#33404A'], [0.36, 0.16, 8, '#74301F'], [0.13, 0.13, 8, '#D8C49A']]) {
        pen.fillStyle = shade(ink, tone);
        pen.beginPath();
        for (let k = 0; k < n * 2; k += 1) { const a = (k / (n * 2)) * TAU; const q = (k % 2 ? r2 : r) * s; pen.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
        pen.fill();
      }
      pen.restore();
    }
    if (high) return;
    blotch(pen, w, h, 14, 'rgba(24,14,6,0.26)', 30, 130, 5);
    speck(pen, w, h, 1500, ['rgba(20,12,6,0.4)', 'rgba(240,220,180,0.2)'], 2, 9);
  };
}

// Old copper: rosy where it is rubbed, brown where it is not, burnt violet and straw toward the fire at
// its foot, and run down with verdigris under every seam. It wraps round and does not tile upward.
export function patina(pen, w, h) {
  pen.fillStyle = '#DDB09A';
  pen.fillRect(0, 0, w, h);
  blotch(pen, w, h, 40, 'rgba(134,88,68,0.28)', 30, 130, 4);
  blotch(pen, w, h, 34, 'rgba(250,196,164,0.4)', 16, 80, 14);
  for (const [y0, y1, ink, a] of [[1, 0.82, '84,44,60', 0.8], [0.92, 0.74, '196,150,70', 0.45], [0.0, 0.2, '96,52,36', 0.45]]) {
    const g = pen.createLinearGradient(0, h * y0, 0, h * y1);
    g.addColorStop(0, 'rgba(' + ink + ',' + a + ')'); g.addColorStop(1, 'rgba(' + ink + ',0)');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  }
  for (let k = 0; k < 260; k += 1) {                                         // hammer marks
    const [x, y, r] = [scatter(k * 1.7 + 3) * w, scatter(k * 2.9 + 5) * h, 5 + 7 * scatter(k + 8)];
    const g = pen.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
    g.addColorStop(0, 'rgba(246,186,150,0.16)'); g.addColorStop(0.7, 'rgba(60,24,12,0.1)'); g.addColorStop(1, 'rgba(60,24,12,0)');
    pen.fillStyle = g;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let k = 0; k < 60; k += 1) {                                          // tarnish run down it in broad brown streaks
    const [x, y, t, wide] = [scatter(k * 2.7 + 9) * w, scatter(k * 3.9 + 2) * h * 0.8, h * (0.12 + 0.34 * scatter(k + 6)), 10 + 34 * scatter(k + 12)];
    const g = pen.createLinearGradient(0, y, 0, y + t);
    g.addColorStop(0, 'rgba(82,50,36,0)'); g.addColorStop(0.25, 'rgba(82,50,36,0.3)'); g.addColorStop(1, 'rgba(82,50,36,0)');
    pen.fillStyle = g;
    for (const dx of [-w, 0]) for (let i = 0; i < 4; i += 1) pen.fillRect(x + dx + i * wide * 0.12, y, wide * (1 - i * 0.24), t);
  }
  for (const seam of [0.05, 0.34, 0.62, 0.84]) {
    for (let k = 0; k < 170; k += 1) {                                       // verdigris creeping from under each seam
      const clump = Math.floor(scatter(k * 1.3 + seam * 31) * 9);
      const x = (scatter(clump * 7.7 + seam * 53) + (scatter(k * 3.1 + seam) - 0.5) * 0.11) * w;
      const y = seam * h + h * 0.07 * scatter(k * 5.9 + seam * 7) ** 2.2;
      const r = 2 + 9 * scatter(k * 2.3 + 1) ** 2;
      for (const dx of [-w, 0, w]) {
        const g = pen.createRadialGradient(x + dx, y, 0, x + dx, y, r);
        const ink = ['104,160,140', '128,178,156', '84,136,122'][k % 3];
        g.addColorStop(0, 'rgba(' + ink + ',0.7)'); g.addColorStop(0.6, 'rgba(' + ink + ',0.4)'); g.addColorStop(1, 'rgba(' + ink + ',0)');
        pen.fillStyle = g;
        pen.fillRect(x + dx - r, y - r, r * 2, r * 2);
      }
    }
    for (let k = 0; k < 16; k += 1) {
      const clump = Math.floor(scatter(k * 1.9 + seam * 31) * 9);
      const x = (scatter(clump * 7.7 + seam * 53) + (scatter(k * 4.1 + seam) - 0.5) * 0.09) * w;
      const t = h * (0.05 + 0.13 * scatter(k * 5.1 + seam * 40));
      const g = pen.createLinearGradient(0, seam * h, 0, seam * h + t);
      g.addColorStop(0, 'rgba(110,164,144,0.55)'); g.addColorStop(1, 'rgba(110,164,144,0)');
      pen.fillStyle = g;
      pen.fillRect(x, seam * h, 1.5 + 3 * scatter(k + 5), t);
    }
  }
  speck(pen, w, h, 1500, ['rgba(50,20,10,0.35)', 'rgba(130,196,170,0.4)', 'rgba(255,214,180,0.3)'], 2.4, 19);
}

// Cast iron treads, chequered: 0.24 m square to tile, as height and colour alike.
export function chequer(pen, w, h) {
  pen.fillStyle = '#3A3836';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i += 1) for (let j = 0; j < 8; j += 1) {
    pen.save();
    pen.translate((i + 0.5) * (w / 8), (j + 0.5) * (h / 8));
    pen.rotate((i + j) % 2 ? Math.PI / 4 : -Math.PI / 4);
    const g = pen.createLinearGradient(0, -w / 44, 0, w / 44);
    g.addColorStop(0, '#C8C0B4'); g.addColorStop(1, '#6E6860');
    pen.fillStyle = g;
    pen.beginPath(); pen.ellipse?.(0, 0, w / 19, w / 60, 0, 0, TAU); pen.fill();
    pen.restore();
  }
}
