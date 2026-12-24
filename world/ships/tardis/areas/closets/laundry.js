// The laundry, behind its sonic door (kit.js has the room's coordinates): a warm old tiled room under
// a low vault, with washing machines of two ages, a copper boiler over its fire, a stone sink under a
// round-topped window with the morning in it, a mangle, an ironing board, and the wardrobe's washing
// hung overhead on a pulley airer.
import { THREE, std, basic, canvasTex, heap, lighting, shell, moulding, shadows, tiling, panel, vista, scatter, FRONT } from './kit.js';
import { gallifreyan, roundel } from '../../kit.js';
import { metal } from '../../worn.js';

const TAU = Math.PI * 2;
const TILED = 2.45;                                    // the wall's tiles stop here, under the vault's spring
const WINDOW = { r: 0.5, sill: 1.36, spring: 1.96 };   // the window over the sink: half its width, its sill, where its round head starts
const SUN = new THREE.Vector3(-0.85, 0.22, -0.5).normalize();   // toward the sun, low on the left: in through the window and across the mangle to the right-hand wall
const RAIL = 2.87;                                     // the airer's rails
const V = (x, y, z) => new THREE.Vector3(x, y, z);

///////////////
// Shapes
///////////////

// A grid of nu by nv faces through at(u, v), its uv from uv(u, v); `closed` joins its two sides smoothly.
function surface(nu, nv, at, { uv = (u, v) => [u, v], closed = false } = {}) {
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
function sweep(points, r, { sides = 6, bend = 0, steps = 2, wide = 1 } = {}) {
  const line = [];
  const thickest = typeof r === 'function' ? Math.max(r(0), r(0.5)) : r;
  sides = Math.min(sides, thickest < 0.0125 ? 4 : thickest < 0.03 ? 6 : 12);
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
const lathe = (points, sides = 16) => {
  const far = Math.max(...points.map(([r]) => r));
  return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), Math.min(sides, far < 0.04 ? 6 : far < 0.07 ? 9 : far < 0.21 ? 16 : 22));
};
// A turned thing lying with its axis along z, its first point at the back.
const facing = (points, sides) => lathe(points, sides).rotateX(Math.PI / 2);

// An outline cut out d thick with its edges bevelled by b, standing in x and y with its middle at z = 0.
function cut(shape, d, b = 0.008, { segs = 1, curve = 2 } = {}) {
  return new THREE.ExtrudeGeometry(shape, { depth: Math.max(d - 2 * b, 1e-3), bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: segs, curveSegments: curve }).translate(0, 0, -Math.max(d - 2 * b, 1e-3) / 2);
}
function rounded(w, h, r = 0) {
  const s = new THREE.Shape();
  const [x, y] = [w / 2, h / 2];
  if (!r) return s.moveTo(-x, -y).lineTo(x, -y).lineTo(x, y).lineTo(-x, y).closePath();
  s.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0).lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI).lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
// A bevelled block w by h by d about its middle.
const block = (w, h, d, b = 0.008) => cut(rounded(w, h), d, Math.min(b, d / 2.2));
const outline = (points) => {
  const s = new THREE.Shape();
  points.forEach(([x, y], k) => (k ? s.lineTo(x, y) : s.moveTo(x, y)));
  return s.closePath();
};

// The flat faces of a cut shape made to read round where they meet at less than `limit`.
function soften(made, limit = 0.75) {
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

// A heap that leaves out what no one can see: a one-sided face turned away from every place an eye
// can stand, from the corridor before the door to the sink (EYES, its corners with room to spare).
const EYES = [[-1.25, -3.75], [1.05, -3.75], [-1.25, -0.75], [1.05, -0.75], [-0.5, 1.5], [0.5, 1.5]].flatMap(([x, z]) => [1.35, 1.95].map((y) => [x, y, z]));
function seenHeap(parent) {
  const whole = heap(parent);
  const place = new THREE.Object3D();
  return {
    put(material, made, at, turn = [0, 0, 0], size = [1, 1, 1]) {
      const both = material.side !== THREE.FrontSide;
      place.position.set(...at);
      place.rotation.set(...turn);
      place.scale.set(...size);
      place.updateMatrix();
      const flat = (made.index ? made.toNonIndexed() : made.clone()).applyMatrix4(place.matrix);
      const p = flat.attributes.position.array;
      const kept = [];
      for (let i = 0; i < p.length; i += 9) {
        const ax = p[i], ay = p[i + 1], az = p[i + 2];
        const ux = p[i + 3] - ax, uy = p[i + 4] - ay, uz = p[i + 5] - az;
        const vx = p[i + 6] - ax, vy = p[i + 7] - ay, vz = p[i + 8] - az;
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        if (nx * nx + ny * ny + nz * nz < 4e-13) continue;                     // a sliver
        let seen = both;
        for (let e = 0; e < EYES.length && !seen; e += 1) seen = nx * (EYES[e][0] - ax) + ny * (EYES[e][1] - ay) + nz * (EYES[e][2] - az) > 0;
        if (seen) kept.push(i / 3);
      }
      if (!kept.length) return null;
      const out = new THREE.BufferGeometry();
      for (const [name, wide] of [['position', 3], ['normal', 3], ['uv', 2]]) {
        const from = flat.attributes[name]?.array;
        if (!from) continue;
        const to = new Float32Array(kept.length * 3 * wide);
        kept.forEach((at0, k) => to.set(from.subarray(at0 * wide, (at0 + 3) * wide), k * 3 * wide));
        out.setAttribute(name, new THREE.BufferAttribute(to, wide));
      }
      return whole.put(material, out, [0, 0, 0]);
    },
    done: () => whole.done(),
  };
}

// A heap set about a place and turn of its own: put as the heap's, in the thing's own measure.
function standing(pile, at, turn = 0, tilt = 0) {
  const base = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, turn, 0, 'YXZ')).setPosition(...at);
  const own = new THREE.Matrix4();
  const put = (material, made, spot = [0, 0, 0], spin = [0, 0, 0], size = [1, 1, 1]) => {
    own.compose(V(...spot), new THREE.Quaternion().setFromEuler(new THREE.Euler(...spin)), V(...size)).premultiply(base);
    pile.put(material, made.clone().applyMatrix4(own), [0, 0, 0]);
  };
  return Object.assign(put, { base });
}

///////////////
// Pictures
///////////////

const speck = (pen, w, h, count, inks, size = 1.4, seed = 1) => {
  for (let k = 0; k < count; k += 1) {
    pen.fillStyle = inks[k % inks.length];
    const s = 0.5 + scatter(k * 3.7 + seed) * size;
    pen.fillRect(scatter(k * 1.3 + seed) * w, scatter(k * 2.1 + seed + 4) * h, s, s);
  }
};
const shade = (hex, by) => '#' + new THREE.Color(hex).multiplyScalar(by).getHexString();
const blotch = (pen, w, h, count, ink, low, high, seed) => {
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

// The wall's glazed tiles, 1.28 m across and up to TILED: a bottle-green dado laid as bricks, a band
// of moulded tiles in amber and green, then cream to the vault. As its colour, or its height.
const WALL = { wide: 1.28, dado: 0.96, band: 0.16 };
function tileWall(high) {
  return (pen, w, h) => {
    const X = w / WALL.wide;
    const Y = h / TILED;
    pen.fillStyle = high ? '#303030' : '#8E8470';
    pen.fillRect(0, 0, w, h);
    if (!high) { pen.fillStyle = '#1A2420'; pen.fillRect(0, h - WALL.dado * Y, w, WALL.dado * Y); }
    const gap = 0.0035;
    const tile = (x, y, tw, th, color, seed) => {
      for (const dx of x + tw > WALL.wide + 1e-6 ? [0, -WALL.wide] : [0]) {
        const [l, t, a, b] = [(x + dx + gap / 2) * X, h - (y + th - gap / 2) * Y, (tw - gap) * X, (th - gap) * Y];
        const lean = (scatter(seed) - 0.5) * 2;
        const g = pen.createLinearGradient(l, t, l + a * (0.5 + 0.5 * lean), t + b);
        if (high) {
          const mid = 170 + 30 * scatter(seed + 5);
          const tip = 26 * (scatter(seed + 9) - 0.5);
          g.addColorStop(0, 'rgb(' + [0, 0, 0].map(() => Math.round(mid + tip)).join() + ')');
          g.addColorStop(1, 'rgb(' + [0, 0, 0].map(() => Math.round(mid - tip)).join() + ')');
          pen.fillStyle = '#7C7C7C';
          pen.fillRect(l, t, a, b);
          pen.fillStyle = g;
          const e = 0.0035;
          pen.fillRect(l + e * X, t + e * Y, a - 2 * e * X, b - 2 * e * Y);
        } else {
          const tone = 0.88 + 0.2 * scatter(seed + 3);
          g.addColorStop(0, shade(color, tone * 1.12));
          g.addColorStop(0.6, shade(color, tone));
          g.addColorStop(1, shade(color, tone * 0.8));
          pen.fillStyle = g;
          pen.fillRect(l, t, a, b);
          pen.strokeStyle = 'rgba(20,14,6,0.35)';                              // the glaze thin and dark at a tile's edge
          pen.lineWidth = 1.6;
          pen.strokeRect(l + 0.8, t + 0.8, a - 1.6, b - 1.6);
        }
      }
    };
    const greens = ['#1E5244', '#255C4A', '#1A483E', '#2C6450', '#1F4E40'];
    const creams = ['#E2DAC4', '#DCD2B8', '#E8E1CE', '#D9CFB6', '#E4DAC0'];
    let seed = 1;
    for (let row = 0; row < 12; row += 1) for (let k = 0; k < 8; k += 1) { seed += 1; tile(k * 0.16 + (row % 2) * 0.08, row * 0.08, 0.16, 0.08, greens[Math.floor(scatter(seed) * 5)], seed); }
    const up = WALL.dado + WALL.band;
    for (let row = 0; up + row * 0.1064 < TILED - 0.05; row += 1) for (let k = 0; k < 12; k += 1) {
      seed += 1;
      const line = row === 10;                                                 // one course of green runs round under the cornice
      tile(k * (WALL.wide / 12), up + row * 0.1064, WALL.wide / 12, 0.1064, line ? greens[k % 5] : creams[Math.floor(scatter(seed + 0.5) * 5)], seed);
    }
    // The moulded band: a round boss in each tile between two lips.
    for (let k = 0; k < 8; k += 1) {
      tile(k * 0.16, WALL.dado, 0.16, 0.16, k % 2 ? '#9A5A1E' : '#2A5E44', 700 + k);
      const [cx, cy] = [(k + 0.5) * 0.16 * X, h - (WALL.dado + 0.08) * Y];
      pen.save();
      pen.translate(cx, cy);
      pen.scale(X, Y);
      for (const [r, ink, tall] of [[0.058, k % 2 ? '#C88A3A' : '#C9A24C', '#E0E0E0'], [0.046, k % 2 ? '#5A2E10' : '#15382A', '#707070'], [0.03, k % 2 ? '#E8B45A' : '#E2C27A', '#FFFFFF'], [0.013, '#FFE6B0', '#D0D0D0']]) {
        pen.fillStyle = high ? tall : ink;
        pen.beginPath();
        pen.arc(0, 0, r, 0, TAU);
        pen.fill();
      }
      pen.restore();
      for (const y of [WALL.dado + 0.008, WALL.dado + 0.152]) {
        pen.fillStyle = high ? '#FFFFFF' : '#D8B468';
        pen.fillRect(k * 0.16 * X, h - (y + 0.006) * Y, 0.16 * X, 0.012 * Y);
      }
    }
    if (high) return;
    blotch(pen, w, h, 10, 'rgba(70,50,24,0.09)', 60, 190, 3);
    const damp = pen.createLinearGradient(0, h * 0.9, 0, h);
    damp.addColorStop(0, 'rgba(10,8,4,0)');
    damp.addColorStop(1, 'rgba(10,8,4,0.55)');
    pen.fillStyle = damp;
    pen.fillRect(0, h * 0.9, w, h * 0.1);
    pen.strokeStyle = 'rgba(50,30,12,0.5)';                                    // a few crazed tiles
    pen.lineWidth = 1;
    for (let k = 0; k < 9; k += 1) {
      let [x, y] = [scatter(k + 61) * w, scatter(k + 71) * h * 0.55];
      pen.beginPath();
      pen.moveTo(x, y);
      for (let s = 0; s < 5; s += 1) pen.lineTo(x += (scatter(k * 9 + s) - 0.5) * 60, y += scatter(k * 7 + s) * 34);
      pen.stroke();
    }
  };
}

// The floor's quarry tiles, oxblood and buff by turns, worn along the way through.
function quarry(high) {
  return (pen, w, h) => {
    const n = 6;
    const s = w / n;
    pen.fillStyle = high ? '#383838' : '#2A2018';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i += 1) for (let j = 0; j < n; j += 1) {
      const seed = i * 13.1 + j * 7.7;
      const [x, y] = [i * s + 2, j * s + 2];
      const g = pen.createLinearGradient(x, y, x + s * (scatter(seed) - 0.2), y + s);
      if (high) {
        const mid = 176 + 20 * scatter(seed + 2);
        const tip = 24 * (scatter(seed + 4) - 0.5);
        for (const [at, v] of [[0, mid + tip], [1, mid - tip]]) g.addColorStop(at, 'rgb(' + Math.round(v) + ',' + Math.round(v) + ',' + Math.round(v) + ')');
      } else {
        const color = (i + j) % 2 ? ['#6E3424', '#603026', '#7A3E2A'][Math.floor(scatter(seed + 1) * 3)] : ['#C4B08E', '#B8A27E', '#CEBC9C'][Math.floor(scatter(seed + 1) * 3)];
        const tone = 0.86 + 0.24 * scatter(seed + 6);
        g.addColorStop(0, shade(color, tone * 1.08));
        g.addColorStop(1, shade(color, tone * 0.86));
      }
      pen.fillStyle = g;
      pen.fillRect(x, y, s - 4, s - 4);
      if (!high && scatter(seed + 8) > 0.8) {
        pen.fillStyle = 'rgba(30,16,8,0.6)';                                   // a corner knocked off
        pen.beginPath();
        pen.moveTo(x, y);
        pen.lineTo(x + 16, y);
        pen.lineTo(x, y + 12);
        pen.fill();
      }
    }
    if (high) return blotch(pen, w, h, 26, 'rgba(90,90,90,0.4)', 14, 60, 11);
    blotch(pen, w, h, 12, 'rgba(24,12,6,0.12)', 60, 160, 5);
    speck(pen, w, h, 1600, ['rgba(30,16,8,0.35)', 'rgba(240,210,160,0.2)'], 2, 8);
    return null;
  };
}

// The cloths, all on one picture 1024 by 1280: four garments (each its body, front half then back,
// over a strip for its sleeves), then ten plain and patterned cloths along the bottom.
const CLOTH = [1024, 1280];
const cell = (x, y, w, h) => (u, v) => [(x + 3 + u * (w - 6)) / CLOTH[0], 1 - (y + 3 + v * (h - 6)) / CLOTH[1]];
const GARMENT = ['pullover', 'shirt', 'jacket', 'cricket'];
const bodyOf = (name) => { const k = GARMENT.indexOf(name); return cell((k % 2) * 512, Math.floor(k / 2) * 512, 512, 384); };
const sleeveOf = (name) => { const k = GARMENT.indexOf(name); return (u, v) => cell((k % 2) * 512, Math.floor(k / 2) * 512 + 384, 512, 128)(v, u); };
const PLAIN = ['white', 'ticking', 'gingham', 'sage', 'butter', 'indigo', 'pinstripe', 'rose', 'camel', 'moss'];
const cloth = (name) => cell(PLAIN.indexOf(name) * 102, 1024, 102, 256);
function clothes(pen) {
  const wool = (x, y, w, h, ink, step = 7) => {                                // knitted: rows of small vees
    pen.fillStyle = ink;
    pen.fillRect(x, y, w, h);
    pen.lineWidth = 1.3;
    for (let j = 0; j < h; j += step) for (const [off, tone] of [[0, 'rgba(0,0,0,0.16)'], [2, 'rgba(255,255,255,0.13)']]) {
      pen.strokeStyle = tone;
      pen.beginPath();
      for (let i = 0; i <= w; i += step / 2) pen.lineTo(x + i, y + j + off + (Math.round(i / (step / 2)) % 2 ? step * 0.45 : 0));
      pen.stroke();
    }
  };
  const inside = (k, draw) => {
    pen.save();
    pen.translate((k % 2) * 512, Math.floor(k / 2) * 512);
    pen.beginPath();
    pen.rect(0, 0, 512, 512);
    pen.clip();
    draw();
    pen.restore();
  };
  // The pullover: fawn, with zigzags in red and teal and question marks between them.
  inside(0, () => {
    wool(0, 0, 512, 512, '#D2B27C');
    const zig = (y, ink, wide, end = 384) => {
      pen.strokeStyle = ink;
      pen.lineWidth = wide;
      pen.beginPath();
      for (let x = 0; x <= 512; x += 16) pen.lineTo(x, y + ((x / 16) % 2 ? 9 : -9));
      if (y < end) pen.stroke();
    };
    for (let y = 84; y < 350; y += 78) {
      zig(y, '#9A2A20', 6);
      zig(y + 13, '#2F6E6A', 5);
      pen.fillStyle = '#A03024';
      pen.font = '700 46px Georgia, serif';
      pen.textAlign = 'center';
      for (let x = 22; x < 512; x += 43) pen.fillText('?', x + ((y / 78) % 2) * 6, y + 58);
    }
    pen.fillStyle = '#7A2A20';
    pen.fillRect(0, 356, 512, 28);
    for (let x = 0; x < 512; x += 6) { pen.fillStyle = 'rgba(0,0,0,0.25)'; pen.fillRect(x, 356, 2, 28); }
    pen.strokeStyle = '#7A2A20';                                               // the vee of its neck
    pen.lineWidth = 13;
    pen.beginPath();
    pen.moveTo(86, 0);
    pen.lineTo(128, 118);
    pen.lineTo(170, 0);
    pen.stroke();
    pen.fillStyle = '#7A2A20';
    pen.fillRect(478, 384, 34, 128);
    for (const x of [110, 250, 390]) for (let y = 384; y < 512; y += 32) { pen.fillStyle = '#A03024'; pen.fillText('?', x, y + 34); }
  });
  // The frilled shirt: white lawn, tucked down its front, a deep frill either side of the buttons.
  inside(1, () => {
    pen.fillStyle = '#F2ECE0';
    pen.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 11; k += 1) for (const s of [-1, 1]) {
      const x = 128 + s * (12 + k * 5.5);
      pen.strokeStyle = k % 2 ? 'rgba(130,110,90,0.5)' : 'rgba(255,255,255,0.9)';
      pen.lineWidth = 3;
      pen.beginPath();
      for (let y = 18; y < 300; y += 7) pen.lineTo(x + s * (4 + k * 0.7) * Math.sin(y * 0.22 + k), y);
      pen.stroke();
    }
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(121, 10, 14, 374);
    pen.fillStyle = '#8A7A66';
    for (let y = 40; y < 380; y += 46) { pen.beginPath(); pen.arc(128, y, 4, 0, TAU); pen.fill(); }
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(452, 384, 60, 128);
    pen.strokeStyle = 'rgba(140,120,100,0.6)';
    pen.lineWidth = 3;
    for (let y = 384; y < 512; y += 8) { pen.beginPath(); pen.moveTo(452, y); pen.lineTo(512, y + 5); pen.stroke(); }
  });
  // The jacket: brown with a blue pinstripe, its lapels, buttons and pockets.
  inside(2, () => {
    pen.fillStyle = '#4C3324';
    pen.fillRect(0, 0, 512, 512);
    for (let x = 4; x < 512; x += 13) { pen.fillStyle = 'rgba(128,158,196,0.75)'; pen.fillRect(x, 0, 2, 384); }
    for (let y = 390; y < 512; y += 13) { pen.fillStyle = 'rgba(128,158,196,0.75)'; pen.fillRect(0, y, 512, 2); }
    pen.fillStyle = '#C9D4DE';                                                 // the shirt left inside it
    pen.beginPath(); pen.moveTo(92, 0); pen.lineTo(128, 190); pen.lineTo(164, 0); pen.fill();
    pen.fillStyle = '#7A2A34';
    pen.beginPath(); pen.moveTo(120, 14); pen.lineTo(136, 14); pen.lineTo(141, 140); pen.lineTo(128, 160); pen.lineTo(115, 140); pen.fill();
    for (const s of [-1, 1]) {
      pen.fillStyle = '#553A28';
      pen.strokeStyle = '#22150C';
      pen.lineWidth = 4;
      pen.beginPath();
      pen.moveTo(128 + s * 30, 0);
      pen.lineTo(128 + s * 62, 60);
      pen.lineTo(128 + s * 44, 74);
      pen.lineTo(128 + s * 56, 88);
      pen.lineTo(128, 196);
      pen.closePath();
      pen.fill();
      pen.stroke();
      pen.fillRect(128 + s * 72 - 30, 284, 60, 16);
      pen.strokeRect(128 + s * 72 - 30, 284, 60, 16);
    }
    pen.beginPath(); pen.moveTo(128, 196); pen.lineTo(134, 384); pen.stroke();
    pen.fillStyle = '#1C110A';
    for (const y of [206, 246, 286, 326]) { pen.beginPath(); pen.arc(122, y, 6, 0, TAU); pen.fill(); }
    pen.beginPath(); pen.moveTo(384, 200); pen.lineTo(384, 384); pen.stroke();
  });
  // The cricket jumper: cream cable knit, its neck and hem banded red and black.
  inside(3, () => {
    wool(0, 0, 512, 512, '#EADFC2', 6);
    for (let x = 20; x < 512; x += 43) for (const [ink, wide] of [['rgba(120,100,64,0.75)', 11], ['#F6ECD2', 7]]) for (const p of [0, Math.PI]) {
      pen.strokeStyle = ink;
      pen.lineWidth = wide;
      pen.beginPath();
      for (let y = 0; y <= 384; y += 4) pen.lineTo(x + Math.sin(y * 0.12 + p) * 7, y);
      pen.stroke();
    }
    for (const [ink, wide, drop] of [['#EADFC2', 40, 0], ['#8E1C1C', 11, 4], ['#1E1A1A', 7, 14]]) {
      pen.strokeStyle = ink;
      pen.lineWidth = wide;
      pen.beginPath(); pen.moveTo(80 - drop, 0); pen.lineTo(128, 146 + drop * 1.4); pen.lineTo(176 + drop, 0); pen.stroke();
    }
    for (const [y, ink, d] of [[326, '#8E1C1C', 14], [344, '#1E1A1A', 9]]) { pen.fillStyle = ink; pen.fillRect(0, y, 512, d); }
    for (const [x, ink, d] of [[450, '#8E1C1C', 14], [468, '#1E1A1A', 9]]) { pen.fillStyle = ink; pen.fillRect(x, 384, d, 128); }
  });
  // The plain cloths.
  const plain = (name, draw) => {
    pen.save();
    pen.translate(PLAIN.indexOf(name) * 102, 1024);
    pen.beginPath();
    pen.rect(0, 0, 102, 256);
    pen.clip();
    draw();
    pen.restore();
  };
  const fill = (ink) => { pen.fillStyle = ink; pen.fillRect(0, 0, 128, 256); };
  plain('white', () => fill('#F4EEE2'));
  plain('ticking', () => { fill('#EFE6D2'); for (let x = 4; x < 128; x += 16) { pen.fillStyle = '#3E5E86'; pen.fillRect(x, 0, 5, 256); pen.fillRect(x + 8, 0, 1.5, 256); } });
  plain('gingham', () => {
    fill('#F2EAD8');
    pen.fillStyle = 'rgba(176,40,34,0.55)';
    for (let x = 0; x < 128; x += 16) pen.fillRect(x, 0, 8, 256);
    for (let y = 0; y < 256; y += 16) pen.fillRect(0, y, 128, 8);
  });
  plain('sage', () => fill('#8FA583'));
  plain('butter', () => { fill('#E3C27A'); pen.fillStyle = 'rgba(255,246,214,0.6)'; for (let y = 6; y < 256; y += 22) pen.fillRect(0, y, 128, 4); });
  plain('indigo', () => { fill('#2E4468'); pen.fillStyle = '#C8D2DC'; for (let y = 8; y < 256; y += 18) for (let x = (y / 18) % 2 < 1 ? 6 : 15; x < 128; x += 18) { pen.beginPath(); pen.arc(x, y, 2.4, 0, TAU); pen.fill(); } });
  plain('pinstripe', () => { fill('#4C3324'); pen.fillStyle = 'rgba(128,158,196,0.8)'; for (let x = 5; x < 128; x += 12) pen.fillRect(x, 0, 1.8, 256); });
  plain('rose', () => { fill('#B4604E'); pen.fillStyle = '#EAD2B4'; for (const y of [18, 28, 226, 236]) pen.fillRect(0, y, 128, 5); });
  plain('camel', () => { fill('#7E5C40'); pen.fillStyle = '#442C1C'; pen.fillRect(49, 0, 3, 256); for (let y = 30; y < 160; y += 34) { pen.beginPath(); pen.arc(43, y, 3.4, 0, TAU); pen.fill(); } });
  plain('moss', () => fill('#5E6A44'));
  // The weave, and creases, over them all.
  speck(pen, ...CLOTH, 9000, ['rgba(40,26,14,0.07)', 'rgba(255,250,236,0.08)'], 1.2, 21);
}

// The scarf: knitted bands of uneven widths in seven muddy colours, no two the same side by side.
function scarf(pen, w, h) {
  const inks = ['#7A2230', '#C08A2E', '#6E6A5A', '#B0522A', '#5E6432', '#D0B07A', '#4E3048'];
  let y = 0;
  let last = -1;
  for (let k = 0; y < h; k += 1) {
    let ink = Math.floor(scatter(k * 3.3 + 2) * 7);
    if (ink === last) ink = (ink + 3) % 7;
    last = ink;
    const tall = 14 + Math.floor(scatter(k * 5.9 + 1) * 6) * 9;
    pen.fillStyle = inks[ink];
    pen.fillRect(0, y, w, tall);
    y += tall;
  }
  for (let j = 0; j < h; j += 5) for (let i = 0; i < w; i += 6) {
    pen.fillStyle = 'rgba(0,0,0,0.22)';
    pen.fillRect(i, j + ((i / 6) % 2) * 2, 1.6, 4);
    pen.fillStyle = 'rgba(255,240,210,0.13)';
    pen.fillRect(i + 3, j + ((i / 6) % 2) * 2, 1.4, 3);
  }
}

// What is printed: soap boxes, dials, a clock, bell plates and jar fillings, sixteen to a picture.
const PRINT = 768;
const print = (k) => (u, v) => [((k % 4) * 192 + 2 + u * 188) / PRINT, 1 - (Math.floor(k / 4) * 192 + 2 + v * 188) / PRINT];
function prints(pen) {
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
function morning(pen, w, whole) {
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
function grain(pen, w, h) {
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
function sandstone(pen, w, h) {
  pen.fillStyle = '#C2B8A4';
  pen.fillRect(0, 0, w, h);
  blotch(pen, w, h, 18, 'rgba(110,98,76,0.16)', 24, 90, 2);
  blotch(pen, w, h, 16, 'rgba(240,232,212,0.25)', 16, 60, 9);
  speck(pen, w, h, 2200, ['rgba(90,78,58,0.22)', 'rgba(250,244,228,0.3)', 'rgba(130,118,94,0.25)'], 1.4, 4);
}
function bricks(pen, w, h) {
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
function weave(pen, w, h) {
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
function boards(pen, w, h) {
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
function suds(clear) {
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
function glint(pen, w, h) {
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
function embers(pen, w, h) {
  const g = pen.createRadialGradient(w / 2, h * 0.75, 0, w / 2, h * 0.7, w * 0.62);
  g.addColorStop(0, '#FFF2B8');
  g.addColorStop(0.35, '#FFB040');
  g.addColorStop(0.7, '#D8501A');
  g.addColorStop(1, '#3A0E04');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 40; k += 1) { pen.fillStyle = k % 2 ? 'rgba(60,14,4,0.7)' : 'rgba(255,210,110,0.7)'; pen.beginPath(); pen.arc(scatter(k) * w, h * (0.6 + 0.4 * scatter(k + 9)), 2 + 5 * scatter(k + 3), 0, TAU); pen.fill(); }
}

///////////////
// The morning light
///////////////

// The sun through the window falls where it would on whatever stands in its way, bars and all;
// cloth lets the window through from behind; and polished things (`mirror`) show the room back:
// its walls' green and cream, the vault, the lamps and the window, worked out where the look falls.
function daylight(ctx) {
  const shared = {
    sunWay: { value: SUN },
    sunTint: { value: new THREE.Color('#FFD694').multiplyScalar(4.4) },
    dayTint: { value: new THREE.Color('#FFF0D0').multiplyScalar(1.5) },
    breath: { value: 0 },
  };
  const f = (n) => n.toFixed(4);
  const HEAD = 'uniform vec3 sunWay;\nuniform vec3 sunTint;\nuniform vec3 dayTint;\nfloat throughWindow(vec2 p, float soft) {\n'
    + '  float d = p.y > ' + f(WINDOW.spring) + ' ? length(p - vec2(0.0, ' + f(WINDOW.spring) + ')) - ' + f(WINDOW.r - 0.03) + ' : max(abs(p.x) - ' + f(WINDOW.r - 0.03) + ', ' + f(WINDOW.sill + 0.03) + ' - p.y);\n'
    + '  float g = 1.0 - smoothstep(-soft, soft, d);\n'
    + '  float bar = min(abs(p.x), min(abs(p.y - ' + f(WINDOW.spring) + '), abs(p.y - ' + f((WINDOW.spring + WINDOW.sill) / 2) + ')));\n'
    + '  return g * mix(smoothstep(0.004, 0.026 + soft * 0.7, bar), 1.0, clamp(soft * 3.0 - 0.1, 0.0, 0.7));\n}\n'
    + [
      'vec3 roomSeen(vec3 p, vec3 way, float blur) {',
      '  vec3 d = way + vec3(1e-4);',
      '  vec3 t3 = max((mix(roomLow, roomHigh, step(vec3(0.0), d)) - p) / d, 0.0);',
      '  float t = min(min(t3.x, t3.y), t3.z);',
      '  vec3 hit = p + d * t;',
      '  vec3 c;',
      '  if (t == t3.y) c = d.y < 0.0 ? vec3(0.2, 0.1, 0.06) : vec3(0.36, 0.24, 0.12);',
      '  else {',
      '    c = mix(vec3(0.015, 0.07, 0.045), vec3(0.7, 0.62, 0.46), smoothstep(0.94 - blur * 0.4, 1.1 + blur * 0.4, hit.y));',
      '    c = mix(vec3(0.34, 0.17, 0.06), c, smoothstep(0.02, 0.1 + blur * 0.3, abs(hit.y - 1.03)));',
      '    c = mix(c, vec3(0.16, 0.09, 0.045), smoothstep(2.38 - blur * 0.3, 2.5 + blur * 0.3, hit.y));',
      '  }',
      '  vec3 got = vec3(0.05);',
      '  for (int i = 0; i < 4; i++) { float far = distance(lampAt[i], hit) / lampReach[i]; got += lampTint[i] / (1.0 + far * far * 3.0) * 0.6; }',
      '  c *= got;',
      '  for (int i = 1; i < 4; i += 2) {',
      '    vec3 to = lampAt[i] - p;',
      '    float off = length(cross(way, to)) / (0.5 + 0.5 * length(to));',
      '    if (dot(to, way) > 0.0) c += lampTint[i] * 2.4 * (1.0 - smoothstep(0.03, 0.09 + blur * 0.5, off)) / (1.0 + blur * 9.0);',
      '  }',
      '  if (way.z < -0.02) c += dayTint * 1.5 * throughWindow(p.xy + way.xy * (roomLow.z - p.z) / way.z, 0.02 + blur * 0.35);',
      '  return c;',
      '}',
      '',
    ].join('\n');
  return (material, { through = 0, mirror = 0, sway = false } = {}) => {
    const was = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    const BODY = '{\n  vec3 nR = normalize(mat3(toRoom) * inverseTransformDirection(normal, viewMatrix));\n'
      + '  vec3 seen = normalize((toRoom * vec4(cameraPosition, 1.0)).xyz - vInRoom);\n'
      + '  float go = (vInRoom.z + ' + f(ctx.deep) + ') / max(-sunWay.z, 1e-3);\n'
      + '  float lit = throughWindow(vInRoom.xy + sunWay.xy * go, 0.008 + 0.02 * go);\n'
      + '  float facingSun = max(dot(nR, sunWay), 0.0);\n'
      + '  outgoingLight += sunTint * lit * facingSun * (diffuseColor.rgb * (1.0 - 0.5 * metalnessFactor) + 0.5 * pow(max(dot(nR, normalize(sunWay + seen)), 0.0), 40.0) * (1.0 - roughnessFactor));\n'
      + (through ? '  vec3 toDay = vec3(0.0, 1.95, ' + f(-ctx.deep) + ') - vInRoom;\n  float farDay = length(toDay);\n  outgoingLight += diffuseColor.rgb * dayTint * ' + f(through) + ' * max(dot(-nR, toDay / farDay), 0.0) / (0.6 + farDay * farDay * 0.5);\n' : '')
      + (mirror ? '  vec3 shown = mix(vec3(0.045), diffuseColor.rgb, metalnessFactor);\n  float gloss = 1.0 - clamp(roughnessFactor, 0.0, 1.0);\n  shown += (1.0 - shown) * pow(1.0 - max(dot(nR, seen), 0.0), 5.0) * gloss * 0.8;\n  outgoingLight += roomSeen(vInRoom, reflect(-seen, nR), roughnessFactor) * shown * gloss * ' + f(mirror) + ';\n' : '')
      + '}\n#include <opaque_fragment>';
    material.onBeforeCompile = (shader, renderer) => {
      was?.call(material, shader, renderer);
      Object.assign(shader.uniforms, shared);
      shader.fragmentShader = HEAD + shader.fragmentShader.replace('#include <opaque_fragment>', BODY);
      if (sway) shader.vertexShader = 'uniform float breath;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float hung = max(' + f(RAIL - 0.08) + ' - position.y, 0.0) * step(2.02, position.y) * step(-3.8, position.z) * step(position.z, -2.4); transformed.z += hung * 0.05 * sin(breath * 1.1 + position.x * 2.3 + position.z * 1.7); transformed.x += hung * 0.02 * sin(breath * 0.8 + position.z * 5.0); }');
    };
    material.customProgramCacheKey = () => 'laundry-day ' + through + ' ' + mirror + ' ' + sway + ' ' + key;
    return Object.assign(material, { day: shared });
  };
}

///////////////
// The room
///////////////

export function build(ctx) {
  const { room, half, tall, deep, mats, plain } = ctx;
  const light = lighting(ctx, {
    sky: '#2F2D2B',
    bounce: '#261D18',
    lamps: [
      { at: [0, 1.95, -deep + 0.35], color: '#FFF2DC', power: 1.6, reach: 1.55 },       // the window
      { at: [-0.95, 2.3, -1.75], color: '#FFC786', power: 2.4, reach: 1.15 },           // the lamp over the machines
      { at: [-1.15, 0.42, -3.1], color: '#FF7A30', power: 2.0, reach: 0.75 },           // the boiler's fire
      { at: [1.86, 2.2, -2.95], color: '#FFBE78', power: 2.1, reach: 1.05 },            // the globe over the ironing board
    ],
  });
  const day = daylight(ctx);
  const lit = (material, how) => light(day(material, how));
  const skin = (w, h, draw, { map = true, bump = 0, per = 0, up = per } = {}) => {
    const picture = canvasTex(w, h, draw);
    return (material) => {
      if (map) material.map = picture;
      if (bump) { material.bumpMap = picture; material.bumpScale = bump; }
      if (per) tiling(picture, per, up);
      return material;
    };
  };
  const BOTH = { side: THREE.DoubleSide };

  // What it is made of.
  const glaze = std('#FFFFFF', { rough: 0.2, flat: false });
  glaze.map = tiling(canvasTex(1024, 1536, tileWall(false)), WALL.wide, TILED);
  if (!plain) { glaze.bumpMap = tiling(canvasTex(512, 768, tileWall(true)), WALL.wide, TILED); glaze.bumpScale = 1.6; }
  lit(glaze, { mirror: 1.3 });
  const ground = std('#FFFFFF', { rough: 0.24, flat: false });
  ground.map = tiling(canvasTex(768, 768, quarry(false)), 1.02);
  ground.map.rotation = Math.PI / 4;
  if (!plain) { ground.bumpMap = tiling(canvasTex(384, 384, quarry(true)), 1.02); ground.bumpMap.rotation = Math.PI / 4; ground.bumpScale = 1.2; }
  lit(ground, { mirror: 2.2 });
  const vault = lit(skin(512, 512, boards, { bump: 1.2, per: 1.1 })(std('#FFFFFF', { rough: 0.6, flat: false, ...BOTH })));
  const wood = lit(skin(256, 256, grain, { bump: 0.5, per: 0.5 })(std('#FFFFFF', { rough: 0.55, flat: false })));
  const dark = std('#7C6250', { rough: 0.36, flat: false });
  dark.map = wood.map;
  lit(dark, { mirror: 0.8 });
  const stone = lit(skin(256, 256, sandstone, { bump: 1, per: 0.6 })(std('#FFFFFF', { rough: 0.6, flat: false, ...BOTH })), { mirror: 0.6 });
  stone.color.multiplyScalar(1.2);
  const brick = lit(skin(256, 256, bricks, { bump: 1.6, per: 0.9, up: 0.6 })(std('#FFFFFF', { rough: 0.85, flat: false })));
  const wicker = lit(skin(256, 256, weave, { bump: 2 })(std('#FFFFFF', { rough: 0.6, flat: false, ...BOTH })));
  wicker.map.wrapS = wicker.map.wrapT = THREE.RepeatWrapping;
  const fabric = lit(skin(...CLOTH, clothes, { bump: 0.5 })(std('#FFFFFF', { rough: 0.92, flat: false, ...BOTH })), { through: 0.9, sway: true });
  const linen = std('#FFFFFF', { rough: 0.92, flat: false });                 // the same cloth, seen from outside only
  linen.map = linen.bumpMap = fabric.map;
  linen.bumpScale = 0.5;
  lit(linen);
  const knit = lit(skin(128, 1024, scarf, { bump: 0.7 })(std('#FFFFFF', { rough: 0.95, flat: false, ...BOTH })), { through: 0.7, sway: true });
  knit.map.wrapT = THREE.RepeatWrapping;
  const printed = lit(skin(PRINT, PRINT, prints)(std('#FFFFFF', { rough: 0.5, flat: false })));
  const brass = lit(metal(std('#D2AE68', { rough: 0.2, metal: 0.9, flat: false, emissive: '#0C0702' }), { bare: '#F4DCA0', grime: 0.4 }), { mirror: 2.6 });
  const copper = lit(metal(std('#D08E6C', { rough: 0.17, metal: 0.92, flat: false, emissive: '#0C0402' }), { bare: '#F4C0A0', grime: 0.3 }), { mirror: 2.8 });
  const iron = lit(std('#2E2A28', { rough: 0.4, metal: 0.4, flat: false, emissive: '#060504' }), { mirror: 1.4 });
  const green = lit(metal(std('#2C5844', { rough: 0.35, metal: 0.1, flat: false, emissive: '#04100A' }), { bare: '#8A7A5A', grime: 0.4 }), { mirror: 1.2 });
  const cream = lit(metal(std('#E6DAB8', { rough: 0.24, flat: false }), { bare: '#6A5A44', grime: 0.35 }), { mirror: 1.4 });
  const teal = lit(metal(std('#4E8A80', { rough: 0.24, flat: false, emissive: '#04100E' }), { bare: '#7A6A50', grime: 0.35 }), { mirror: 1.4 });
  const steel = lit(std('#B8BAB4', { rough: 0.24, metal: 0.85, flat: false, emissive: '#0A0908' }), { mirror: 2.2 });
  const rope = lit(std('#B89A68', { rough: 0.9, flat: false }));
  const milk = lit(std('#F0EADC', { rough: 0.18, flat: false }), { mirror: 1.2 });
  const bronze = lit(std('#806040', { rough: 0.36, metal: 0.6, flat: false, emissive: '#0E0804' }), { mirror: 1.8 });
  const limb = std('#DEE4EC', { rough: 0.85, flat: false, emissive: '#0A0908' });
  limb.map = limb.bumpMap = mats.coral.map;
  limb.bumpScale = 0.8;
  limb.color.multiplyScalar(1.35);
  lit(limb);
  const fins = std('#FFFFFF', { rough: 0.5, metal: 0.4, flat: false, emissive: '#4A3218' });
  fins.map = fins.bumpMap = fins.emissiveMap = mats.fins.map;
  fins.bumpScale = 3;
  lit(fins);
  const canvasRed = lit(std('#B4281E', { rough: 0.85, flat: false, emissive: '#200604', ...BOTH }));
  const glass = lit(std('#9CC4B0', { rough: 0.05, flat: false, opacity: 0.34 }), { mirror: 5 });
  glass.depthWrite = false;

  const pile = seenHeap(room);
  const put = standing(pile, [0, 0, 0]);
  const dark2 = shadows(room);
  const dress = (made, name, wide = 0.5) => {                                  // a cloth laid on a solid from whichever way each face looks
    const at = cloth(name);
    const flat = made.index ? made.toNonIndexed() : made;
    const p = flat.attributes.position;
    const n = flat.attributes.normal;
    const uv = flat.attributes.uv;
    const turn = (x) => Math.abs((((x / wide) % 2) + 2) % 2 - 1);
    for (let i = 0; i < p.count; i += 1) {
      const [x, y, z] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
      const [a, b] = y > x && y > z ? [p.getX(i), p.getZ(i)] : x > z ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
      uv.setXY(i, ...at(turn(a), turn(b)));
    }
    return flat;
  };

  // The shell, tiled; the vault over it on bronze ribs, with roundels let in between them.
  shell(ctx, { floor: ground, ceiling: null, sides: glaze });
  moulding(ctx, pile, dark, 0.05, 0.1, 0.03);
  const spring = TILED + 0.06;
  const rise = tall - 0.015 - spring;
  const round = (half * half + rise * rise) / (2 * rise);
  const span = Math.asin(half / round);
  const over = (a, r = round) => [Math.sin(a) * r, tall - 0.015 - round + Math.cos(a) * r];
  pile.put(vault, surface(18, 1, (u, v) => { const [x, y] = over((u * 2 - 1) * span); return [x, y, -FRONT - v * (deep - FRONT)]; }, { uv: (u, v) => [v * (deep - FRONT), (u * 2 - 1) * span * round] }), [0, 0, 0]);
  for (const [z, turn] of [[-deep + 0.008, 0], [-FRONT - 0.008, Math.PI]]) pile.put(vault, panel(half * 2, tall - TILED), [0, (tall + TILED) / 2, z], [0, turn, 0]);
  const lunette = panel(ctx.c.w + 0.02, TILED - ctx.c.t);
  pile.put(vault, lunette, [0, (TILED + ctx.c.t) / 2, -FRONT - 0.007], [0, Math.PI, 0]);
  for (const [y, high, proud, m] of [[TILED + 0.045, 0.09, 0.07, bronze], [TILED - 0.015, 0.03, 0.045, brass]]) moulding(ctx, pile, m, y, high, proud);
  const bays = [-FRONT - 0.05, -1.55, -2.56, -3.57, -deep + 0.05];
  // Its ribs are the ship's coral, thick at the wall where they grow from it and slimmer at the crown.
  bays.forEach((z, k) => {
    const foot = 2.02 + 0.1 * scatter(k * 3);
    const line = [[-half + 0.01, foot, z], [-half + 0.03, 2.32, z], ...Array.from({ length: 9 }, (_, i) => { const a = ((i / 8) * 2 - 1) * span * 0.985; const [x, y] = over(a, round - 0.02); return [x, y, z]; }), [half - 0.03, 2.32, z], [half - 0.01, foot - 0.06, z]];
    const thick = (v) => { const e = Math.abs(v * 2 - 1); return (0.045 + 0.05 * Math.max(0, e - 0.35) - 0.07 * Math.max(0, e - 0.86) * 5) * (1 + 0.12 * Math.sin(v * 47 + k * 2)); };
    pile.put(limb, sweep(line, (v) => Math.max(0.012, thick(v)), { sides: 5, wide: 1.1 }), [0, 0, 0]);
  });
  const { frame, lens } = roundel(0.2, 0.03);
  const inset = (x, y, z, look, size = 1) => {
    const place = new THREE.Object3D();
    place.position.set(x, y, z);
    place.lookAt(x + look[0], y + look[1], z + look[2]);
    place.scale.setScalar(size);
    place.updateMatrix();
    pile.put(fins, frame.clone().applyMatrix4(place.matrix), [0, 0, 0]);
    pile.put(mats.lens, lens.clone().applyMatrix4(place.matrix), [0, 0, 0]);
  };
  for (let k = 0; k < 4; k += 1) for (const a of [-0.62, 0, 0.62]) {
    const [x, y] = over(a * span, round - 0.004);
    inset(x, y, (bays[k] + bays[k + 1]) / 2, [-Math.sin(a * span), -Math.cos(a * span), 0], a ? 1.05 : 0.85);
  }
  for (const x of [-1.05, 1.05]) inset(x, 2.68, -deep + 0.012, [0, 0, 1], 0.95);
  // The soft dark on the walls behind what stands or hangs before them: [x, y, z, across, high, turn].
  const dusk = basic('#FFFFFF', { opacity: 1, depthWrite: false });
  dusk.map = canvasTex(64, 64, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h / 2, w * 0.12, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(16,10,5,0.52)');
    g.addColorStop(0.55, 'rgba(16,10,5,0.26)');
    g.addColorStop(1, 'rgba(16,10,5,0)');
    pen.clearRect(0, 0, w, h);
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  });
  const [l0, r0, b0, f0] = [-half + 0.006, half - 0.006, -deep + 0.006, -FRONT - 0.006];
  for (const [x, y, z, w, h, turn] of [
    [-1.35, 0.85, b0, 1.9, 2.3, 0], [0, 0.72, b0, 1.9, 1.3, 0], [1.3, 0.8, b0, 1.5, 2.0, 0],
    [l0, 0.9, -3.95, 1.7, 2.3, 1], [l0, 0.8, -2.28, 2.4, 1.1, 1], [l0, 1.32, -2.3, 2.1, 0.55, 1], [l0, 1.73, -2.3, 2.1, 0.5, 1], [l0, 1.7, -3.18, 0.5, 1.9, 1],
    [r0, 1.27, -1.95, 1.9, 0.55, -1], [r0, 1.7, -1.95, 1.9, 0.5, -1], [r0, 0.75, -3.75, 1.7, 1.9, -1], [r0, 0.5, -1.9, 2.2, 1.0, -1],
    [1.42, 1.0, f0, 2.1, 2.8, 2], [-1.2, 1.25, f0, 1.0, 1.8, 2], [0, 2.32, f0, 1.9, 0.5, 2],
  ]) pile.put(dusk, new THREE.PlaneGeometry(w, h), [x, y, z], [0, (turn * Math.PI) / 2, 0]);

  // The window: a deep stone surround, its bars, the morning, and what stands on the sill.
  const arch = (r, low) => {
    const s = new THREE.Shape();
    s.moveTo(-r, low).lineTo(r, low).lineTo(r, WINDOW.spring).absarc(0, WINDOW.spring, r, 0, Math.PI).lineTo(-r, low);
    return s;
  };
  const lip = [[0, 0.0], [0, 0.13], [0.02, 0.15], [0.06, 0.145], [0.115, 0.125], [0.13, 0]];   // the surround's section: out from the opening, and forward of the wall
  const way = [[-1, WINDOW.sill - 0.02], ...Array.from({ length: 15 }, (_, k) => k), [1, WINDOW.sill - 0.02]];
  put(stone, surface(lip.length - 1, way.length - 1, (u, v) => {
    const [out, on] = lip[Math.round(u * (lip.length - 1))];
    const at = way[Math.round(v * (way.length - 1))];
    if (Array.isArray(at)) return [at[0] * (WINDOW.r + out), at[1], -deep + on];
    const a = Math.PI * (1 - at / 14);
    return [Math.cos(a) * (WINDOW.r + out), WINDOW.spring + Math.sin(a) * (WINDOW.r + out), -deep + on];
  }, { uv: (u, v) => [v * 2.6, u * 0.3] }));
  put(stone, block(WINDOW.r * 2 + 0.44, 0.07, 0.24, 0.016), [0, WINDOW.sill - 0.05, -deep + 0.12]);
  put(stone, cut(outline([[-0.07, -0.1], [0.07, -0.1], [0.1, 0.1], [-0.1, 0.1]]), 0.19, 0.012), [0, WINDOW.spring + WINDOW.r + 0.085, -deep + 0.1]);
  const [midY, high] = [(WINDOW.sill + WINDOW.spring + WINDOW.r) / 2, WINDOW.spring + WINDOW.r - WINDOW.sill];
  const view = vista(WINDOW.r * 2, high, canvasTex(1024, 768, morning), { beyond: 7, size: [8.2, 6.15], at: [0.55, 0.31], tint: '#FFFFFF' });
  view.geometry = new THREE.ShapeGeometry(arch(WINDOW.r + 0.004, WINDOW.sill), 14).translate(0, -midY, 0);
  view.position.set(0, midY, -deep + 0.02);
  view.material.uniforms.tint.value.multiplyScalar(1.15);
  room.add(view);
  const pane = -deep + 0.04;
  for (const y of [WINDOW.spring, (WINDOW.sill + WINDOW.spring) / 2]) put(brass, sweep([[-WINDOW.r, y, pane], [WINDOW.r, y, pane]], 0.011, { sides: 6 }));
  put(brass, sweep([[0, WINDOW.sill, pane], [0, WINDOW.spring + WINDOW.r, pane]], 0.013, { sides: 6 }));
  put(brass, sweep(Array.from({ length: 13 }, (_, k) => [Math.cos((k / 12) * Math.PI) * 0.24, WINDOW.spring + Math.sin((k / 12) * Math.PI) * 0.24, pane]), 0.009, { sides: 5 }));

  const ledge = WINDOW.sill - 0.012;
  const bottle = (x, y, z, s, m, fat = 1) => put(m, lathe([[0.034 * fat, 0.004], [0.034 * fat, 0.1], [0.012, 0.135], [0.012, 0.166], [0.017, 0.172], [0.001, 0.18]], 9), [x, y, z], [0, 0, 0], [s, s, s]);
  const blue = lit(std('#2A5CB0', { rough: 0.08, flat: false, emissive: '#0C2A66' }), { mirror: 1.6 });
  const amber = lit(std('#A85A14', { rough: 0.1, flat: false, emissive: '#5A2A04' }), { mirror: 1.6 });
  bottle(-0.4, ledge, -deep + 0.15, 1.0, blue);
  bottle(-0.31, ledge, -deep + 0.13, 0.74, amber, 1.3);
  // A stick of celery in a glass of water.
  put(glass, lathe([[0.001, 0], [0.032, 0.001], [0.038, 0.12], [0.036, 0.12], [0.03, 0.01], [0.001, 0.01]], 10), [0.36, ledge, -deep + 0.15]);
  const leaf = lit(std('#8EB450', { rough: 0.6, flat: false, emissive: '#1C2A08', ...BOTH }));
  for (const [dx, lean] of [[-0.008, -0.12], [0.01, 0.2]]) put(leaf, sweep([[0, 0, 0], [lean * 0.08, 0.1, 0], [lean * 0.24, 0.2, 0.01]], (u) => 0.011 - 0.006 * u, { sides: 5 }), [0.36 + dx, ledge + 0.01, -deep + 0.15]);
  for (let k = 0; k < 7; k += 1) put(leaf, new THREE.CircleGeometry(0.026, 5), [0.36 + (scatter(k) - 0.4) * 0.09, ledge + 0.2 + scatter(k + 5) * 0.05, -deep + 0.155 + (scatter(k + 3) - 0.5) * 0.04], [scatter(k + 7) - 0.5, scatter(k + 2) * 2, k]);

  // What moves, and what only the moving things are made of.
  const turningDrums = [];
  const glowing = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.2), basic('#FFFFFF'));
  glowing.material.map = canvasTex(64, 64, embers);
  const wheel = new THREE.Group();
  const needle = new THREE.Group();
  const ringing = new THREE.Group();
  room.add(glowing, wheel, needle, ringing);
  const pilot = [basic('#FF9A3C'), basic('#6CF0A0')];
  const bulb = basic('#FFF0CC');
  const enamel = lit(std('#1E5A44', { rough: 0.16, flat: false, emissive: '#04120C' }), { mirror: 1.4 });
  const pierced = lit(skin(128, 128, (pen, w, h) => {
    pen.fillStyle = '#7C7C74';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i += 1) for (let j = 0; j < 8; j += 1) { pen.fillStyle = '#1C1E1E'; pen.beginPath(); pen.arc((i + (j % 2) * 0.5 + 0.25) * 16, (j + 0.5) * 16, 4, 0, TAU); pen.fill(); }
  })(std('#FFFFFF', { rough: 0.3, metal: 0.5, flat: false, emissive: '#2E2418', side: THREE.DoubleSide })));
  pierced.emissiveMap = pierced.map;
  pierced.map.wrapS = pierced.map.wrapT = THREE.RepeatWrapping;
  pierced.map.repeat.set(3, 1);
  const washing = lit(std('#8FC4C4', { rough: 0.05, flat: false, emissive: '#1C3C40', opacity: 0.5, ...BOTH }));
  washing.depthWrite = false;
  const froth = lit(skin(256, 256, suds(true))(std('#FFFFFF', { rough: 0.3, flat: false, emissive: '#2C2C28', opacity: 0.75 })));
  froth.depthWrite = false;
  const shine = basic('#FFFFFF', { opacity: 1, depthWrite: false });
  shine.map = canvasTex(256, 256, glint);

  sinks(); boiler(); machines(); mangle(); ironing(); airer(); front(); pipes(); baskets(); lamps();

  ///////////////
  // Small things
  ///////////////

  // A printed round face r across, from picture k.
  function disc(r, k, sides) {
    const made = new THREE.CircleGeometry(r, sides);
    const uv = made.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, ...print(k)(uv.getX(i), 1 - uv.getY(i)));
    return made;
  }
  // The part of a round window under water, `up` of its height, its top a little uneven.
  function segment(r, up) {
    const y = -r + 2 * r * up;
    const a = Math.asin(y / r);
    const s = new THREE.Shape();
    s.moveTo(Math.cos(a) * r, y);
    for (let k = 1; k < 8; k += 1) s.lineTo(Math.cos(a) * r * (1 - k / 4), y + 0.008 * Math.sin(k * 2));
    s.lineTo(-Math.cos(a) * r, y).absarc(0, 0, r, Math.PI - a, TAU + a, false);
    return new THREE.ShapeGeometry(s, 16);
  }
  // Washing dropped in a heap r across and `high`, all ridges and folds.
  function tumble(r, high, seed, name = 'white') {
    return surface(15, 4, (u, v) => {
      const a = u * TAU;
      const crease = Math.abs(Math.sin(a * 2.5 + seed + v * 4)) * 0.6 + Math.abs(Math.sin(a * 4 - v * 7 + seed * 2)) * 0.4;
      const far = r * v * (0.94 + 0.06 * crease);
      return [Math.cos(a) * far, high * (1 - v * v) + high * 0.75 * (crease - 0.4) * Math.min(1, v * 3) * (1.1 - v), Math.sin(a) * far];
    }, { uv: (u, v) => cloth(name)(0.5 + 0.48 * v * Math.cos(u * TAU), 0.5 + 0.3 * v * Math.sin(u * TAU)), closed: true });
  }
  // A wad of wet washing.
  function tumbled(r, seed, uv) {
    return surface(8, 5, (u, v) => {
      const [a, b] = [u * TAU, v * Math.PI];
      const k = r * (1 + 0.28 * Math.sin(a * 2 + seed + v * 3) * Math.sin(b * 2 + seed) + 0.16 * Math.sin(a * 5 + v * 6 + seed));
      return [Math.cos(a) * Math.sin(b) * k * 1.15, Math.cos(b) * k * 0.8, Math.sin(a) * Math.sin(b) * k];
    }, { uv, closed: true });
  }
  // A printed carton standing on (x, y, z), its picture on its front.
  function carton(x, y, z, w, h, d, k, turn) {
    const made = new THREE.BoxGeometry(w, h, d);
    const uv = made.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, ...print(k)(i >= 16 && i < 20 ? uv.getX(i) : 0.02 + uv.getX(i) * 0.05, 1 - uv.getY(i)));
    put(printed, made, [x, y + h / 2, z], [0, turn, 0]);
  }
  // A glass jar with something in it, under a brass lid.
  function jarAt(s, x, y, z, r, h, k) {
    const fill = lathe([[r * 0.88, 0.004], [r * 0.88, h * 0.68], [0.001, h * 0.73]], 7);
    const uv = fill.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, ...print(k)(uv.getX(i), 1 - uv.getY(i)));
    s(printed, fill, [x, y, z]);
    s(glass, lathe([[r, 0.003], [r, h * 0.82], [r * 0.8, h * 0.94]], 8), [x, y, z]);
    s(brass, lathe([[r * 0.88, h * 0.93], [r * 0.88, h * 1.01], [0.001, h * 1.04]], 8), [x, y, z]);
  }
  function jar(x, y, z, r, h, k) { jarAt(put, x, y, z, r, h, k); }
  // Folded linen in a pile, each piece's fold to the front, none quite square on the last.
  function stackAt(s, x, y, z, names, w, d) {
    let up = y;
    names.forEach((name, k) => {
      const thick = 0.044 + 0.024 * scatter(k * 3 + x * 7 + y);
      const wide = w * (0.9 + 0.12 * scatter(k * 5 + x));
      const b = thick / 2;
      const side = Array.from({ length: 4 }, (_, i) => { const a = (i / 3 - 0.5) * Math.PI; return [d / 2 - b + Math.cos(a) * b, Math.sin(a) * b]; });
      const lap = [[-d / 2, -b], ...side, [-d / 2, b]];
      const at = [x + (scatter(k + y) - 0.5) * 0.02, up + b, z + (scatter(k * 7 + x) - 0.5) * 0.016];
      const turn = [0, (scatter(k * 11 + y) - 0.5) * 0.09, 0];
      s(linen, dress(surface(5, 1, (u, v) => { const [n, h] = lap[Math.round(u * 5)]; return [(0.5 - v) * wide, h, n]; }), name, 0.3), at, turn);
      for (const e of [-1, 1]) s(linen, dress(new THREE.ShapeGeometry(outline(lap.map(([n, h]) => [-e * n, h]))).rotateY((e * Math.PI) / 2), name, 0.3), [at[0] + (e * wide * Math.cos(turn[1])) / 2, at[1], at[2] - (e * wide * Math.sin(turn[1])) / 2], turn);
      up += thick * 0.94;
    });
  }
  function stack(x, y, z, turn, names, w, d) { stackAt(standing(pile, [x, y, z], Math.PI / 2 + turn), 0, 0, 0, names, w, d); }
  // A paper bag, open at the top and crumpled.
  function bag(w, h, d, uv) {
    return surface(16, 5, (u, v) => {
      const a = u * TAU;
      const sq = (c) => Math.sign(c) * Math.abs(c) ** 0.45;
      const k = 1 + 0.07 * Math.sin(a * 7 + v * 5) * v + 0.1 * v;
      return [sq(Math.cos(a)) * (w / 2) * k, v * h + 0.008 * Math.sin(a * 6) * v, sq(Math.sin(a)) * (d / 2) * k];
    }, { uv: (u, v) => uv((u * 2) % 1, 0.98 - v * 0.7), closed: true });
  }
  // A canvas shoe, red with a white rubber sole and toe.
  function shoe(x, y, z, turn) {
    const s = standing(pile, [x, y, z], turn);
    const foot = (k) => { const m = new THREE.Shape(); m.moveTo(-0.03 * k, -0.12).bezierCurveTo(-0.05 * k, -0.04, -0.05 * k, 0.08, -0.03 * k, 0.12).bezierCurveTo(-0.01, 0.145, 0.02, 0.145, 0.036 * k, 0.115).bezierCurveTo(0.052 * k, 0.07, 0.03 * k, -0.03, 0.032 * k, -0.12).bezierCurveTo(0.02, -0.14, -0.02, -0.14, -0.03 * k, -0.12); return m; };
    s(milk, soften(cut(foot(1), 0.026, 0.005)), [0, 0.013, 0], [Math.PI / 2, 0, 0]);
    s(canvasRed, surface(7, 5, (u, v) => {
      const a = u * Math.PI;
      const z = -0.115 + v * 0.215;
      const up = v < 0.45 ? 0.085 : 0.085 - (v - 0.45) * 0.1;
      const w = 0.034 + 0.012 * Math.sin(v * 2.6);
      const open = v < 0.42 ? 0.55 : 1;                                        // the ankle open at the back
      const p = v < 0.42 ? (u < 0.5 ? u * open : 1 - (1 - u) * open) * Math.PI : a;
      return [Math.cos(p) * w, 0.024 + Math.sin(p) * up, z];
    }), [0, 0, 0]);
    s(milk, new THREE.SphereGeometry(0.042, 7, 3, 0, TAU, 0, Math.PI / 2), [0.002, 0.02, 0.09], [0, 0, 0], [0.95, 0.8, 1.05]);
    for (let k = 0; k < 3; k += 1) s(milk, sweep([[-0.022, 0.1 - k * 0.011, 0.0 + k * 0.022], [0.022, 0.1 - k * 0.011, 0.008 + k * 0.022]], 0.0035, { sides: 4 }));
  }
  // A wicker basket at (x, z), r across its floor and h tall, heaped with washing.
  function basket(x, z, r, h, seed, names, plump = 1) {
    const s = standing(pile, [x, 0, z], seed);
    const at = (v) => r * (0.86 + 0.22 * v + 0.05 * Math.sin(v * 3));
    s(wicker, surface(16, 3, (u, v) => { const a = u * TAU; const k = at(v); return [Math.cos(a) * k * 1.16, 0.01 + v * h, Math.sin(a) * k * 0.92]; }, { uv: (u, v) => [u * 4, v * h * 3], closed: true }));
    for (const [v, t] of [[1, 0.02]]) s(wicker, sweep(Array.from({ length: 15 }, (_, k) => { const a = (k / 14) * TAU; return [Math.cos(a) * at(v) * 1.16, 0.01 + v * h, Math.sin(a) * at(v) * 0.92]; }), t, { sides: 3 }), [0, 0, 0]);
    for (const side of [-1, 1]) s(wicker, sweep([[side * at(1) * 1.14, h, -0.08], [side * at(1) * 1.2, h + 0.08, -0.045], [side * at(1) * 1.2, h + 0.08, 0.045], [side * at(1) * 1.14, h, 0.08]], 0.014, { sides: 3 }));
    s(fabric, tumble(at(1) * 0.98, 0.1 * plump, seed, names[0]), [0, h - 0.03, 0], [0, 0, 0], [1.12, 1, 0.9]);
    names.slice(1).forEach((name, k) => {                                      // and a corner or two hung out over the rim
      const turn = seed * 1.7 + k * 2.4;
      s(fabric, surface(7, 5, (u, v) => {
        const far = at(1) * (0.5 + Math.min(1, v * 1.7) * 0.6);
        const y = v < 0.5 ? h + 0.05 + 0.05 * Math.sin(v * 5) : h + 0.075 - (v - 0.5) * (0.3 + 0.12 * Math.sin(u * 3.1));
        const a = (u - 0.5) * (0.95 - 0.25 * v);
        const fold = 0.014 * Math.sin(u * 15 + k + v * 2) * (0.4 + v);
        return [Math.sin(a) * (far + fold) * 1.05, y + 0.012 * Math.sin(u * 11 + v * 6), Math.cos(a) * (far + fold + 0.012)];
      }, { uv: cloth(name) }), [0, 0, 0], [0, turn, 0]);
    });
    dark2.put(x, z, r * 4.4, r * 4);
  }

  ///////////////
  // Along the back
  ///////////////

  // The double sink: two stone troughs in one block on brick piers, its lip worn, with brass taps.
  function sinks() {
    const s = standing(pile, [0, 0, -deep + 0.31]);
    const [w, d, top, low] = [1.12, 0.6, 0.9, 0.5];
    const rim = rounded(w, d, 0.05);
    for (const x of [-1, 1]) {
      const hole = new THREE.Path();
      const [hw, hd, r] = [0.215, 0.215, 0.07];
      const cx = x * 0.262;
      hole.moveTo(cx - hw + r, -hd).lineTo(cx + hw - r, -hd).absarc(cx + hw - r, -hd + r, r, -Math.PI / 2, 0).lineTo(cx + hw, hd - r).absarc(cx + hw - r, hd - r, r, 0, Math.PI / 2);
      hole.lineTo(cx - hw + r, hd).absarc(cx - hw + r, hd - r, r, Math.PI / 2, Math.PI).lineTo(cx - hw, -hd + r).absarc(cx - hw + r, -hd + r, r, Math.PI, Math.PI * 1.5);
      rim.holes.push(hole);
    }
    s(stone, soften(cut(rim, top - low, 0.02, { curve: 1 })), [0, (top + low) / 2, 0], [-Math.PI / 2, 0, 0]);
    s(stone, block(w - 0.06, 0.03, d - 0.06, 0.005), [0, low + 0.02, 0]);
    for (const x of [-0.45, 0, 0.45]) s(brick, block(0.13, low - 0.01, d - 0.12, 0.006), [x, low / 2, 0]);
    s(wood, block(0.78, 0.03, d - 0.2, 0.006), [0, 0.14, 0]);
    const water = lit(std('#7FA8A0', { rough: 0.04, flat: false, emissive: '#0C1C1A' }), { mirror: 2 });
    s(water, new THREE.PlaneGeometry(0.43, 0.43).rotateX(-Math.PI / 2), [-0.262, 0.76, 0]);
    s(water, new THREE.PlaneGeometry(0.43, 0.43).rotateX(-Math.PI / 2), [0.262, 0.72, 0]);
    const foam = lit(skin(256, 256, suds(false), { bump: 1.5 })(std('#FFFFFF', { rough: 0.35, flat: false, ...BOTH })));
    s(foam, surface(8, 7, (u, v) => {                                        // suds heaped in the right-hand trough
      const [x, z] = [(u - 0.5) * 0.43, (v - 0.5) * 0.43];
      const edge = Math.min(1, 6 * Math.min(u, 1 - u, v, 1 - v));
      return [x, 0.05 * edge + 0.06 * edge * Math.abs(Math.sin(u * 9 + 1) * Math.sin(v * 8)) + 0.05 * Math.exp(-((x + 0.05) ** 2 + z * z) / 0.012), z];
    }), [0.262, 0.745, 0]);
    // Its taps: a bridge of brass with a swan's neck over each trough and cross handles.
    const wall = -0.29;
    s(brass, sweep([[-0.44, 1.12, wall + 0.05], [0.44, 1.12, wall + 0.05]], 0.017, { sides: 8 }));
    for (const x of [-0.262, 0.262]) {
      s(brass, facing([[0.045, 0], [0.045, 0.012], [0.026, 0.02], [0.024, 0.05]], 12), [x, 1.12, wall]);
      s(brass, sweep([[x, 1.12, wall + 0.05], [x, 1.26, wall + 0.07], [x, 1.29, wall + 0.17], [x, 1.23, wall + 0.25], [x, 1.14, wall + 0.255]], (u) => 0.017 - 0.004 * u, { bend: 0.05, steps: 2, sides: 6 }));
      s(brass, lathe([[0.014, 0], [0.019, 0.004], [0.019, 0.02], [0.013, 0.028]], 10), [x, 1.13, wall + 0.255]);
      for (const [k, dx] of [-0.13, 0.13].entries()) {
        s(brass, lathe([[0.024, -0.02], [0.026, 0.004], [0.012, 0.035], [0.02, 0.055], [0.001, 0.07]], 7), [x + dx, 1.13, wall + 0.05]);
        for (const a of [0, Math.PI / 2]) s(brass, new THREE.BoxGeometry(0.013, 0.011, 0.084), [x + dx, 1.187, wall + 0.05], [0, a + k * 0.5 + x, 0]);
      }
    }
    // A washboard leaning in the left trough, a cloth over the lip, soap in a dish.
    const board = standing(pile, [-0.29, 0.72, -deep + 0.36], 0.12, -0.34);
    for (const x of [-0.12, 0.12]) board(wood, block(0.025, 0.52, 0.025, 0.005), [x, 0.2, 0]);
    for (const y of [0.43, 0.02]) board(wood, block(0.24, 0.05, 0.02, 0.005), [0, y, 0]);
    board(steel, surface(1, 30, (u, v) => [(u - 0.5) * 0.22, 0.05 + v * 0.34, 0.006 * Math.sin(v * 7.5 * TAU)]), [0, 0, 0]);
    s(fabric, surface(10, 6, (u, v) => {
      const y = v < 0.35 ? top + 0.012 : top + 0.012 - (v - 0.35) * 0.62;
      const z = v < 0.34 ? 0.2 + v * 0.3 : 0.312 + 0.012 * Math.sin(u * 14) * (v - 0.35) * 3;
      return [0.12 + (u - 0.5) * (0.3 - 0.05 * v), y + 0.006 * Math.sin(u * 14), z];
    }, { uv: cloth('gingham') }));
    s(milk, lathe([[0.05, 0.002], [0.06, 0.018], [0.05, 0.012], [0.001, 0.01]], 10), [-0.02, top + 0.002, 0.23], [0, 0, 0], [0.8, 1, 0.7]);
    s(leaf, block(0.05, 0.034, 0.022, 0.007), [-0.02, top + 0.022, 0.23], [-Math.PI / 2, 0, 0.3]);
    dark2.put(0, -deep + 0.33, 1.5, 0.95);
  }

  // The copper: a great riveted boiler sunk in a brick hearth, its fire behind an iron door.
  function boiler() {
    const s = standing(pile, [-1.42, 0, -3.93], 0.42);
    const base = lathe([[0.47, 0], [0.47, 0.59]], 24);
    for (let i = 0; i < base.attributes.uv.count; i += 1) base.attributes.uv.setXY(i, base.attributes.uv.getX(i) * 2.7, base.attributes.position.getY(i));
    s(brick, base);
    s(stone, lathe([[0.47, 0.578], [0.505, 0.586], [0.5, 0.642], [0.36, 0.66]], 24));
    s(stone, lathe([[0.51, 0.0], [0.47, 0.065]], 24));
    s(copper, lathe([[0.38, 0.63], [0.42, 0.78], [0.43, 1.0], [0.42, 1.2], [0.4, 1.27], [0.43, 1.29], [0.42, 1.325], [0.39, 1.34], [0.33, 1.42], [0.22, 1.5], [0.08, 1.56]], 24));
    for (const [y, r] of [[0.72, 0.415], [1.17, 0.427]]) {
      s(brass, lathe([[r + 0.004, -0.026], [r + 0.014, 0.012], [r, 0.026]], 24), [0, y, 0]);
      for (let k = 0; k < 11; k += 1) { const a = (k / 20 - 0.25) * TAU; s(brass, new THREE.ConeGeometry(0.012, 0.012, 5, 1, true).rotateX(Math.PI / 2), [Math.sin(a) * (r + 0.017), y, Math.cos(a) * (r + 0.017)], [0, a, 0]); }
    }
    for (let k = 0; k < 5; k += 1) { const a = -1.0 + k * 0.45; s(copper, sweep([[Math.sin(a) * 0.428, 0.76, Math.cos(a) * 0.428], [Math.sin(a) * 0.436, 1.0, Math.cos(a) * 0.436], [Math.sin(a) * 0.428, 1.14, Math.cos(a) * 0.428]], 0.006, { sides: 4 })); }
    // The flue, collared, up through the vault; the lid's vent beside it.
    s(copper, sweep([[0, 1.56, 0], [0, 2.05, 0], [-0.12, 2.35, -0.1], [-0.12, 3.05, -0.1]], 0.078, { sides: 10, bend: 0.12, steps: 3 }));
    for (const y of [1.62, 1.98]) s(brass, lathe([[0.086, -0.022], [0.1, 0.01], [0.08, 0.022]], 14), [0, y, 0]);
    s(brass, lathe([[0.08, -0.03], [0.11, -0.01], [0.13, 0.03]], 14), [-0.12, 2.82, -0.1]);
    s(brass, lathe([[0.03, 0], [0.034, 0.03], [0.022, 0.04], [0.022, 0.07], [0.034, 0.08], [0.02, 0.1], [0.001, 0.105]], 10), [0.18, 1.47, 0.14]);
    // The gauge, the tap and the filling cock.
    const dial = standing(pile, [-1.42, 0, -3.93], 0.42);
    dial(brass, facing([[0.075, 0], [0.085, 0.02], [0.07, 0.034]], 18), [0.1, 1.02, 0.45], [0, 0.2, 0]);
    dial(printed, disc(0.072, 6, 18), [0.1 + 0.03 * Math.sin(0.2), 1.02, 0.45 + 0.03 * Math.cos(0.2)], [0, 0.2, 0]);
    s(brass, sweep([[-0.12, 0.74, 0.4], [-0.12, 0.74, 0.53], [-0.12, 0.69, 0.55]], 0.017, { bend: 0.03, sides: 8 }));
    s(brass, lathe([[0.01, 0], [0.01, 0.04], [0.004, 0.044]], 8), [-0.12, 0.75, 0.49]);
    s(brass, block(0.09, 0.012, 0.016, 0.004), [-0.12, 0.8, 0.49], [0, 0.5, 0]);
    // The fire's door, ajar on its glow, with bars across.
    const fire = standing(pile, [-1.42, 0, -3.93], 0.42);
    const mouth = outline([[-0.16, 0], [0.16, 0], [0.16, 0.17], [0.11, 0.23], [0, 0.26], [-0.11, 0.23], [-0.16, 0.17]]);
    const port = outline([[-0.115, 0.04], [-0.115, 0.155], [-0.08, 0.195], [0, 0.215], [0.08, 0.195], [0.115, 0.155], [0.115, 0.04]]);
    mouth.holes.push(port);
    fire(iron, cut(mouth, 0.07, 0.01), [0, 0.17, 0.47]);
    glowing.position.set(-1.42 + Math.sin(0.42) * 0.468, 0.3, -3.93 + Math.cos(0.42) * 0.468);
    glowing.rotation.y = 0.42;
    for (const x of [-0.07, -0.023, 0.023, 0.07]) fire(iron, sweep([[x, 0.2, 0.488], [x, 0.385, 0.488]], 0.008, { sides: 5 }));
    fire(iron, block(0.42, 0.03, 0.12, 0.008), [0, 0.13, 0.5]);
    fire(brass, facing([[0.012, 0], [0.012, 0.02], [0.02, 0.028], [0.016, 0.045], [0.001, 0.048]], 8), [0.135, 0.3, 0.5]);
    dark2.put(-1.42, -3.9, 1.5, 1.4);
    // Coal in a brass scuttle beside it.
    const can = standing(pile, [-0.9, 0, -3.45], -0.5);
    can(brass, lathe([[0.095, 0.01], [0.12, 0.17], [0.15, 0.24], [0.145, 0.24], [0.112, 0.16]], 14));
    can(brass, sweep([[-0.13, 0.22, 0], [-0.13, 0.36, 0], [0.13, 0.36, 0], [0.13, 0.22, 0]], 0.007, { bend: 0.1, sides: 5, steps: 4 }), [0, 0, 0], [0.5, 0, 0]);
    for (let k = 0; k < 9; k += 1) can(iron, new THREE.OctahedronGeometry(0.044 + 0.016 * scatter(k), 0), [(scatter(k + 1) - 0.5) * 0.13, 0.205 + scatter(k + 9) * 0.035, (scatter(k + 5) - 0.5) * 0.13], [k, k * 2, 0]);
    dark2.put(-0.9, -3.45, 0.5, 0.5);
  }

  // The mangle: cast-iron sides, two wooden rollers, a great spoked wheel, a sheet going through.
  function mangle() {
    const s = standing(pile, [1.4, 0, -3.95], -0.42);
    const wide = 0.62;
    const side = outline([[-0.24, 0], [-0.14, 0], [-0.1, 0.12], [0.1, 0.12], [0.14, 0], [0.24, 0], [0.2, 0.1], [0.12, 0.5], [0.09, 0.78], [0.1, 1.24], [0.06, 1.32], [-0.06, 1.32], [-0.1, 1.24], [-0.09, 0.78], [-0.12, 0.5], [-0.2, 0.1]]);
    side.holes.push(outline([[-0.1, 0.22], [-0.05, 0.6], [0.05, 0.6], [0.1, 0.22]]), outline([[-0.045, 0.72], [-0.045, 1.22], [0.045, 1.22], [0.045, 0.72]]));
    for (const x of [-1, 1]) {
      s(green, cut(side, 0.045, 0.01), [x * (wide / 2 + 0.05), 0, 0], [0, Math.PI / 2, 0]);
      s(brass, facing([[0.03, -0.034], [0.03, 0.03], [0.001, 0.036]], 8), [x * (wide / 2 + 0.05), 0.8, 0], [0, Math.PI / 2, 0]);
      s(brass, facing([[0.03, -0.034], [0.03, 0.03], [0.001, 0.036]], 8), [x * (wide / 2 + 0.05), 0.985, 0], [0, Math.PI / 2, 0]);
      s(steel, sweep(Array.from({ length: 15 }, (_, k) => [x * (wide / 2 + 0.05) + Math.cos(k * 1.57) * 0.03, 1.03 + k * 0.0124, Math.sin(k * 1.57) * 0.03]), 0.006, { sides: 3 }));
    }
    for (const y of [0.32, 1.28]) s(green, sweep([[-wide / 2 - 0.05, y, 0], [wide / 2 + 0.05, y, 0]], 0.026, { sides: 8 }));
    s(brass, lathe([[0.02, 0], [0.02, 0.1], [0.03, 0.11], [0.014, 0.14]], 8), [0, 1.29, 0]);
    s(brass, new THREE.TorusGeometry(0.085, 0.01, 4, 14).rotateX(Math.PI / 2), [0, 1.42, 0]);
    for (const a of [0, Math.PI / 2]) s(brass, sweep([[-0.085, 0, 0], [0.085, 0, 0]], 0.007, { sides: 5 }), [0, 1.42, 0], [0, a, 0]);
    for (const y of [0.8, 0.985]) {
      const roller = facing([[0.02, -0.314], [0.084, -0.312], [0.09, -0.3], [0.088, 0], [0.09, 0.3], [0.084, 0.312], [0.02, 0.314]], 13);
      for (let i = 0; i < roller.attributes.uv.count; i += 1) roller.attributes.uv.setXY(i, roller.attributes.uv.getX(i) * 0.56, roller.attributes.position.getZ(i));
      s(wood, roller, [0, y, 0], [0, Math.PI / 2, 0]);
    }
    // Its wheel on the near side, five curved spokes and a turned handle, and the small gears.
    wheel.position.set(...V(-wide / 2 - 0.13, 0.985, 0).applyMatrix4(s.base).toArray());
    wheel.rotation.y = -0.42 - Math.PI / 2;
    const spun = heap(wheel);
    spun.put(green, new THREE.TorusGeometry(0.27, 0.021, 5, 22), [0, 0, 0]);
    for (let k = 0; k < 5; k += 1) spun.put(green, sweep([[0.03, 0, 0], [0.1, 0.04, 0], [0.18, 0.04, 0], [0.265, 0, 0]], 0.012, { sides: 4 }), [0, 0, 0], [0, 0, (k / 5) * TAU]);
    spun.put(brass, facing([[0.001, -0.03], [0.045, -0.03], [0.05, 0], [0.04, 0.02], [0.02, 0.035], [0.001, 0.035]], 14), [0, 0, 0]);
    spun.put(wood, facing([[0.01, 0], [0.02, 0.01], [0.017, 0.05], [0.022, 0.09], [0.018, 0.11], [0.001, 0.115]], 9), [0.19, 0.19, 0.01]);
    spun.done();
    for (const [y, r, n] of [[0.985, 0.095, 9]]) {
      const cog = new THREE.Shape();
      for (let k = 0; k < n * 4; k += 1) { const a = (k / (n * 4)) * TAU; const at = k % 4 < 2 ? r + 0.012 : r; cog[k ? 'lineTo' : 'moveTo'](Math.cos(a) * at, Math.sin(a) * at); }
      s(iron, cut(cog, 0.026, 0), [wide / 2 + 0.105, y, 0], [0, Math.PI / 2, 0]);
    }
    // The board either side of the rollers, the sheet over it, and the tub it falls in.
    s(wood, block(wide - 0.02, 0.022, 0.26, 0.006), [0, 0.86, -0.21], [0.12, 0, 0]);
    s(wood, block(wide - 0.02, 0.022, 0.24, 0.006), [0, 0.83, 0.2], [0.34, 0, 0]);
    const run = [[-0.36, 0.86], [-0.3, 0.9], [-0.1, 0.897], [0, 0.893], [0.09, 0.885], [0.22, 0.845], [0.33, 0.79], [0.37, 0.68], [0.365, 0.52], [0.36, 0.38], [0.33, 0.3]];
    s(fabric, surface(10, 10, (u, v) => {
      const [z, y] = run[Math.round(v * 10)];
      const loose = Math.max(0, v - 0.55) * 2.2 + Math.max(0, 0.15 - v) * 3;
      return [(u - 0.5) * (0.5 - 0.1 * Math.max(0, v - 0.6)), y + (v > 0.95 ? 0.02 * Math.sin(u * 17) : 0.004), z + loose * (0.022 * Math.sin(u * 19) + 0.012 * Math.sin(u * 31 + 1))];
    }, { uv: cloth('ticking') }));
    s(steel, lathe([[0.205, 0.012], [0.25, 0.3], [0.262, 0.31], [0.245, 0.316], [0.235, 0.24]], 20), [0, 0, 0.4]);
    s(fabric, tumble(0.215, 0.09, 5), [0, 0.24, 0.4]);
    dark2.put(1.42, -3.75, 1.2, 1.3, -0.42);
  }

  ///////////////
  // Down the left
  ///////////////

  // Two machines side by side: a cream one with a brass porthole and a sea-green one older still,
  // under a deep beech counter; shelves over them.
  function machines() {
    const [w, h, d] = [0.74, 0.86, 0.6];
    const fronts = [[-1.88, cream, 0], [-2.67, teal, 1]];
    for (const [z, paint, k] of fronts) {
      const at = [-half + d / 2 + 0.02, 0, z];
      const s = standing(pile, at, Math.PI / 2);
      const face = rounded(w, h, 0.07);
      const hole = new THREE.Path();
      for (let b = 0; b < 16; b += 1) hole[b ? 'lineTo' : 'moveTo'](Math.cos((b / 16) * TAU) * 0.205, -0.07 + Math.sin((b / 16) * TAU) * 0.205);
      face.holes.push(hole);
      s(paint, soften(cut(face, d, 0.022, { curve: 1 })), [0, h / 2 + 0.05, 0]);
      for (const x of [-0.28, 0.28]) s(iron, lathe([[0.034, 0.004], [0.02, 0.02], [0.02, 0.055]], 8), [x, 0, 0.22]);
      const cy = h / 2 - 0.02;
      // The door: a thick turned ring, bolts, a hinge and a latch, the glass bulging out of it.
      const f = d / 2;
      const ring = k ? copper : brass;
      s(ring, facing([[0.268, 0], [0.262, 0.03], [0.232, 0.038], [0.216, 0.054], [0.188, 0.034]], 18), [0, cy, f]);
      for (let b = 0; b < 8; b += 1) { const a = ((b + 0.5) / 8) * TAU; s(iron, new THREE.ConeGeometry(0.012, 0.01, 5, 1, true).rotateX(Math.PI / 2), [Math.cos(a) * 0.251, cy + Math.sin(a) * 0.251, f + 0.036]); }
      s(ring, block(0.05, 0.15, 0.035, 0.01), [-0.28, cy, f + 0.012]);
      s(ring, sweep([[0.25, cy + 0.03, f + 0.02], [0.3, cy + 0.02, f + 0.055], [0.31, cy - 0.09, f + 0.05]], (u) => 0.014 - 0.003 * u, { bend: 0.03, sides: 7 }));
      const domed = Array.from({ length: 4 }, (_, i) => { const a = (i / 3) * 1.12; return [Math.sin(a) * 0.222, Math.cos(a) * 0.222 - 0.05]; }).reverse();
      const shown = facing(domed, 16);
      const uv = shown.attributes.uv;
      for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.5 + shown.attributes.position.getX(i) / 0.41, 0.5 + shown.attributes.position.getY(i) / 0.41);
      s(shine, shown, [0, cy, f - 0.03]);
      // Above it: the soap drawer, a dial, a lamp and two switches.
      const py = h - 0.055;
      s(k ? copper : steel, soften(cut(rounded(w - 0.09, 0.115, 0.02), 0.02, 0.005, { curve: 1 })), [0, py, f + 0.004]);
      s(paint, soften(cut(rounded(0.2, 0.075), 0.024, 0.008)), [-0.2, py, f + 0.016]);
      s(brass, sweep([[-0.25, py - 0.005, f + 0.03], [-0.25, py - 0.005, f + 0.05], [-0.15, py - 0.005, f + 0.05], [-0.15, py - 0.005, f + 0.03]], 0.006, { bend: 0.012, sides: 5, steps: 2 }));
      s(brass, facing([[0.052, 0], [0.056, 0.01], [0.05, 0.018]], 18), [0.21, py, f + 0.012]);
      s(printed, disc(0.05, k ? 6 : 8, 18), [0.21, py, f + 0.029]);
      s(k ? brass : iron, facing([[0.022, 0], [0.024, 0.016], [0.014, 0.024], [0.001, 0.025]], 10), [0.21, py, f + 0.03]);
      s(brass, block(0.008, 0.04, 0.01, 0.002), [0.21, py + 0.01, f + 0.055], [0, 0, k ? 0.7 : -0.5]);
      for (const x of [0, 0.055]) { s(milk, sweep([[x, py, f + 0.02], [x, py + (x ? 0.018 : -0.018), f + 0.05]], (u) => 0.005 + 0.004 * u, { sides: 6 })); }
      s(pilot[k], facing([[0.014, 0], [0.012, 0.008], [0.001, 0.014]], 8), [0.115, py + 0.01, f + 0.013]);
      s(brass, facing([[0.019, 0], [0.019, 0.008], [0.014, 0.01]], 10), [0.115, py + 0.01, f + 0.011]);
      // Inside: a pierced drum turning, its load, the water and the suds.
      const drum = new THREE.Group();
      drum.position.set(-half + d / 2 + 0.02, cy, z);
      drum.rotation.y = Math.PI / 2;
      room.add(drum);
      const turning = new THREE.Group();
      drum.add(turning);
      const inside = heap(turning);
      inside.put(pierced, new THREE.CylinderGeometry(0.2, 0.2, 0.34, 20, 1, true).rotateX(Math.PI / 2), [0, 0, 0.13]);
      inside.put(pierced, new THREE.CircleGeometry(0.2, 20), [0, 0, -0.04]);
      for (let b = 0; b < 3; b += 1) inside.put(steel, block(0.05, 0.035, 0.3, 0.012), [Math.cos((b / 3) * TAU) * 0.185, Math.sin((b / 3) * TAU) * 0.185, 0.12], [0, 0, (b / 3) * TAU + Math.PI / 2]);
      inside.done();
      const load = [];
      for (const [i, name] of (k ? ['indigo', 'butter', 'rose'] : ['gingham', 'white', 'sage']).entries()) {
        const wad = new THREE.Mesh(tumbled(0.098 + 0.02 * scatter(i + k), i + k * 5, cloth(name)), fabric);
        drum.add(wad);
        load.push(wad);
      }
      const pool = new THREE.Mesh(segment(0.198, k ? 0.36 : 0.42), washing);
      pool.position.z = 0.235;
      drum.add(pool);
      const scum = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), froth);
      scum.position.z = 0.25;
      scum.renderOrder = 1;
      drum.add(scum);
      turningDrums.push({ turning, load, pool, scum, k });
      dark2.put(-half + 0.36, z, 1.0, 0.95);
    }
    // The counter over both, and what is on it.
    const top = h + 0.075;
    const c = standing(pile, [-half + 0.32, top, -2.275], Math.PI / 2);
    c(wood, block(1.66, 0.64, 0.045, 0.012), [0, 0.022, 0], [Math.PI / 2, 0, 0]);
    const y = top + 0.045;
    stack(-1.9, y, -2.88, 0, ['white', 'rose', 'sage', 'white'], 0.32, 0.24);
    // A paper bag of sweets, left open; a jar of pegs; a pair of red canvas shoes put by to dry.
    put(printed, bag(0.1, 0.14, 0.06, print(14)), [-1.78, y, -2.42], [0, 1.25, 0]);
    for (let k = 0; k < 7; k += 1) put([canvasRed, amber, leaf, blue, canvasRed, leaf, amber][k], new THREE.OctahedronGeometry(0.014, 0), [-1.78 + (scatter(k) - 0.5) * 0.045, y + 0.125 + 0.012 * scatter(k + 3), -2.42 + (scatter(k + 6) - 0.5) * 0.075], [k, k, 0]);
    jar(-1.95, y, -2.62, 0.065, 0.16, 12);
    for (const [k, z] of [-1.62, -1.75].entries()) shoe(-1.86, y, z, 1.35 + k * 0.28);
    carton(-1.98, y, -2.1, 0.13, 0.21, 0.06, 0, 1.35);
    // Shelves over it on iron brackets, with soap boxes and jars, no two alike beside each other.
    for (const [up, long] of [[1.47, 1.5], [1.86, 1.5]]) {
      const shelf = standing(pile, [-half + 0.13, up, -2.25], Math.PI / 2);
      shelf(dark, block(long, 0.028, 0.24, 0.007), [0, 0, 0]);
      for (const x of [-0.6, 0.6]) shelf(iron, sweep([[x, -0.2, -0.115], [x, -0.12, -0.075], [x, -0.05, 0.01], [x, -0.016, 0.09]], 0.009, { sides: 4 }));
    }
    const along = (up, items) => { let z = -1.56; for (const make of items) z -= make(up + 0.014, z); };
    const box = (k, w2, h2, turn = 0) => (up, z) => { carton(-half + 0.12, up, z - w2 / 2, w2, h2, 0.075, k, Math.PI / 2 + turn); return w2 + 0.025; };
    const pot = (k, r, h2) => (up, z) => { jar(-half + 0.12, up, z - r, r, h2, k); return r * 2 + 0.03; };
    const linen = (names) => (up, z) => { stack(-half + 0.13, up, z - 0.16, 0, names, 0.3, 0.2); return 0.34; };
    along(1.47, [box(1, 0.12, 0.2, 0.1), box(0, 0.15, 0.21, -0.06), pot(11, 0.055, 0.15), box(2, 0.14, 0.2, 0.05), box(3, 0.13, 0.17, -0.12), pot(10, 0.062, 0.19), box(5, 0.14, 0.14), box(4, 0.13, 0.2, 0.09), box(0, 0.11, 0.16, 0.2)]);
    along(1.86, [linen(['butter', 'white', 'indigo']), box(4, 0.14, 0.19, -0.1), box(5, 0.12, 0.2, 0.12), linen(['white', 'gingham', 'white', 'sage']), pot(13, 0.055, 0.16), box(2, 0.12, 0.18, 0.05), box(3, 0.13, 0.2, -0.05)]);
  }

  ///////////////
  // Down the right
  ///////////////

  // The ironing board on its crossed legs, a flat iron standing on it, a sheet half done.
  function ironing() {
    const s = standing(pile, [1.52, 0, -2.0], 0.06);
    const y = 0.88;
    const top = new THREE.Shape();
    top.moveTo(-0.18, 0.66).lineTo(0.18, 0.66).lineTo(0.18, -0.2).bezierCurveTo(0.17, -0.5, 0.1, -0.7, 0, -0.7).bezierCurveTo(-0.1, -0.7, -0.17, -0.5, -0.18, -0.2).closePath();
    s(fabric, dress(soften(cut(top, 0.045, 0.016, { curve: 6 })), 'butter', 0.4), [0, y, 0], [Math.PI / 2, 0, 0]);
    
    for (const [a, w] of [[1, 0.13], [-1, 0.09]]) for (const x of [-w, w]) s(wood, sweep([[x, 0.01, a * 0.45], [x, y - 0.04, -a * 0.36]], 0.016, { sides: 6 }));
    for (const [z, up, w] of [[0.4, 0.06, 0.15], [-0.4, 0.06, 0.11]]) s(wood, sweep([[-w, up, z], [w, up, z]], 0.013, { sides: 6 }));
    s(iron, sweep([[-0.14, 0.46, 0.02], [0.14, 0.46, 0.02]], 0.008, { sides: 5 }));
    s(fabric, surface(12, 9, (u, v) => {                                      // the sheet: smooth over the board, in folds where it hangs
      const x = 0.62 * (v - 0.42);
      const z = -0.12 + (u - 0.5) * 0.62;
      const edge = 0.19;
      const past = Math.max(0, Math.abs(x) - edge);
      const fold = past * (0.16 * Math.sin(u * 17 + 1) + 0.1 * Math.sin(u * 29));
      return [Math.sign(x) * Math.min(Math.abs(x), edge) + Math.sign(x) * (Math.min(past, 0.02) + fold * 0.5), y + 0.026 - Math.max(0, past - 0.012) * 1.35, z + fold * 0.3];
    }, { uv: cloth('white') }));
    // The flat iron.
    const sole = new THREE.Shape();
    sole.moveTo(-0.055, -0.08).lineTo(0.055, -0.08).lineTo(0.055, 0).bezierCurveTo(0.05, 0.06, 0.02, 0.1, 0, 0.115).bezierCurveTo(-0.02, 0.1, -0.05, 0.06, -0.055, 0).closePath();
    const p = standing(pile, [1.49, y + 0.024, -1.6], 2.7);
    p(iron, soften(cut(sole, 0.045, 0.006, { curve: 5 })), [0, 0.026, 0], [-Math.PI / 2, 0, 0]);
    p(steel, cut(sole, 0.008, 0.001, { curve: 3 }), [0, 0.004, 0], [-Math.PI / 2, 0, 0], [1.03, 1.03, 1]);
    p(iron, sweep([[0, 0.045, 0.06], [0, 0.115, 0.06], [0, 0.115, -0.06], [0, 0.045, -0.06]], 0.007, { bend: 0.03, sides: 6 }));
    p(wood, facing([[0.008, -0.05], [0.016, -0.04], [0.019, 0], [0.016, 0.04], [0.008, 0.05]], 10), [0, 0.115, 0]);
    dark2.put(1.52, -2.0, 0.8, 1.7);
    // On the wall beside it: a rack of flat irons heating, folded sheets, a water sprinkler.
    const r = standing(pile, [half - 0.13, 1.42, -1.95], -Math.PI / 2);
    r(dark, block(1.35, 0.028, 0.25, 0.007), [0, 0, 0]);
    r(dark, block(1.35, 0.028, 0.25, 0.007), [0, 0.42, 0]);
    for (const x of [-0.6, 0.6]) for (const up of [0, 0.42]) r(iron, sweep([[x, up - 0.2, -0.115], [x, up - 0.12, -0.075], [x, up - 0.05, 0.01], [x, up - 0.016, 0.09]], 0.009, { sides: 4 }));
    for (const [k, x] of [-0.55, -0.4, -0.24].entries()) {
      const size = 0.8 + 0.16 * k;
      r(iron, cut(sole, 0.04, 0.005), [x, 0.12 * size + 0.02, -0.03], [-0.16, 0, 0], [size, size, 1]);
      r(iron, sweep([[0, 0.05, 0.02], [0, 0.05, 0.075], [0, -0.05, 0.075], [0, -0.05, 0.02]], 0.007, { sides: 3 }), [x, 0.12 * size + 0.02, -0.03], [-0.16, 0, 0], [size, size, size]);
    }
    for (const [x, up, names] of [[0.02, 0.014, ['white', 'white', 'ticking', 'white', 'rose']], [0.42, 0.014, ['sage', 'white', 'butter']], [-0.44, 0.434, ['white', 'indigo', 'white']], [-0.05, 0.434, ['ticking', 'white', 'gingham', 'white']]]) stackAt(r, x, up, 0.01, names, 0.33, 0.21);
    const spray = [half - 0.13, 1.854, -1.46];
    bottle(...spray, 1.15, blue, 1.4);
  }

  ///////////////
  // Overhead
  ///////////////

  // The airer: four long rails through iron ends, hung on ropes over pulleys and tied off at the
  // wall, with the wardrobe's washing on it.
  function airer() {
    const rails = [-2.72, -2.98, -3.24, -3.5];
    const reach = 1.18;
    for (const z of rails) put(wood, sweep([[-reach, RAIL, z], [reach, RAIL, z]], 0.017, { sides: 7 }));
    for (const x of [-reach + 0.12, reach - 0.12]) {
      put(iron, sweep([[x, RAIL - 0.005, rails[0] + 0.03], [x, RAIL + 0.05, -2.98], [x, RAIL + 0.05, -3.24], [x, RAIL - 0.005, rails[3] - 0.03]], 0.011, { sides: 6, bend: 0.12 }));
      const [px, py] = [x, 3.0];
      put(brass, facing([[0.026, -0.011], [0.019, 0], [0.026, 0.011]], 12), [px, py, -3.11]);
      put(rope, sweep([[x, RAIL + 0.05, -3.11], [px, py, -3.11]], 0.006, { sides: 5 }));
    }
    // Its rope runs over to the right wall and down to a cleat, the slack in a hank.
    put(rope, sweep([[-reach + 0.12, 3.02, -3.11], [reach - 0.12, 3.02, -3.11], [2.1, 2.62, -3.11], [2.15, 1.35, -2.96]], 0.006, { sides: 5, bend: 0.05 }));
    put(brass, sweep([[2.15, 1.42, -2.96], [2.13, 1.34, -2.96], [2.15, 1.26, -2.96]], 0.011, { sides: 6 }));
    for (let k = 0; k < 2; k += 1) put(rope, sweep(Array.from({ length: 10 }, (_, i) => { const a = (i / 9) * TAU; return [2.14 - 0.012 * k, 1.2 - 0.13 * Math.cos(a) + 0.12 - 0.02 * k, -2.96 + (0.05 + 0.012 * k) * Math.sin(a)]; }), 0.006, { sides: 3 }));

    garment('jacket', -0.5, rails[0], 0.1, 2, { wide: 1.02 });
    garment('pullover', 0.13, rails[0], -0.06, 1);
    garment('shirt', 0.76, rails[0], 0.08, 3, { frill: true });
    garment('cricket', 0.44, rails[2], -0.05, 4, { wide: 1.08 });
    // The suit's trousers folded over a rail, a towel, a sheet.
    draped(-0.12, rails[2], 0.2, 0.62, 'pinstripe', 5, 0.05);
    draped(-0.86, rails[1], 0.3, 0.6, 'ticking', 6);
    draped(0.98, rails[3], 0.32, 0.6, 'rose', 7);
    // A bow tie on two pegs.
    const tie = lit(std('#8A1C2A', { rough: 0.7, flat: false, emissive: '#1C0406' }));
    for (const s of [-1, 1]) put(tie, cut(outline([[0, -0.012], [s * 0.055, -0.034], [s * 0.05, 0], [s * 0.055, 0.034], [0, 0.012]].slice()[s > 0 ? 'slice' : 'reverse']()), 0.016, 0.005), [1.07, RAIL - 0.055, rails[0] + 0.012], [0, 0, 0.12]);
    put(tie, block(0.022, 0.03, 0.022, 0.006), [1.07, RAIL - 0.055, rails[0] + 0.014], [0, 0, 0.12]);
    for (const x of [1.03, 1.11]) put(wood, block(0.012, 0.075, 0.014, 0.003), [x, RAIL - 0.018, rails[0] + 0.018], [0, 0, (x - 1.07) * 2]);

    // The scarf, very long: over the front rail in swags, across to a hook on the wall, down beside
    // the machines and into the basket there.
    const swags = [[0.42, RAIL + 0.03, -2.7], [-0.16, 0.13], [-0.92, RAIL + 0.03, -2.7], [-1.4, 0.34], [-2.08, 2.38, -3.2]];
    const path = [];
    for (let k = 0; k + 2 < swags.length; k += 2) {
      const [a, [, sag], b] = [swags[k], swags[k + 1], swags[k + 2]];
      for (let i = k ? 1 : 0; i <= 11; i += 1) { const u = i / 11; path.push([[a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u], u]); }
    }
    let gone = 0;
    const far = path.map(([p], k) => (gone += k ? V(...p).distanceTo(V(...path[k - 1][0])) : 0));
    put(knit, surface(4, path.length - 1, (u, v) => {
      const k = Math.round(v * (path.length - 1));
      const [p, at] = path[k];
      const open = k <= 11 ? 0.03 + 0.03 * Math.sin(at * Math.PI) : 0.045 + 0.085 * Math.sin(at * Math.PI) ** 0.7;                // gathered over the rail, open in the swag
      const s = (u - 0.5) * 2;
      return [p[0], p[1] + s * open, p[2] + 0.03 * Math.cos(s * 3 + k * 0.2) + (1 - Math.sin(at * Math.PI)) * 0.02 * Math.sin(s * 7)];
    }, { uv: (u, v) => [u, far[Math.round(v * (path.length - 1))] / 1.7] }));
    const drop = (x, z, from, to, seed, turn) => {
      const long = from - to;
      put(knit, surface(4, 10, (u, v) => {
        const wide = 0.05 + 0.06 * Math.min(1, v * 4);
        return [0.022 * Math.sin(u * 7 + v * 3 + seed) + 0.01, -v * long, (u - 0.5) * 2 * wide + 0.02 * Math.sin(v * 5 + seed)];
      }, { uv: (u, v) => [u, (v * long) / 1.7 + seed * 0.3] }), [x, from, z], [0, turn, 0]);
      for (let k = 0; k < 6; k += 1) put(knit, sweep([[0, 0, 0], [0, -0.1 - 0.02 * scatter(k), 0]], (u) => 0.009 - 0.004 * u, { sides: 3 }), [x + 0.012, to + 0.004, z - 0.09 + k * 0.036], [0, turn, (scatter(k) - 0.5) * 0.3]);
    };
    drop(-2.1, -3.2, 2.4, 0.95, 1, 0);
    drop(-2.06, -3.22, 2.38, 1.35, 4, 0.2);
    put(brass, sweep([[-2.19, 2.4, -3.2], [-2.05, 2.38, -3.2], [-2.03, 2.44, -3.2]], 0.01, { sides: 6, bend: 0.03 }));
  }

  // A garment on a hanger from the rail: its body and sleeves are hollow cloth in folds.
  function garment(name, x, z, turn, seed, { wide = 1, frill = false } = {}) {
    const s = standing(pile, [x, RAIL, z], turn);
    put(steel, sweep([[x, RAIL - 0.09, z], [x, RAIL - 0.03, z], [x + 0.025, RAIL + 0.005, z], [x, RAIL + 0.028, z], [x - 0.022, RAIL + 0.012, z]], 0.004, { sides: 3 }));
    s(wood, sweep([[-0.2, -0.135, 0], [0, -0.075, 0], [0.2, -0.135, 0]], 0.012, { sides: 4 }));
    const rows = [[-0.075, 0.062, 0.05], [-0.082, 0.09, 0.056], [-0.1, 0.14, 0.062], [-0.125, 0.195, 0.064], [-0.17, 0.215, 0.07], [-0.3, 0.206, 0.086], [-0.5, 0.203, 0.082], [-0.735, 0.216, 0.084]];
    const pow = (c, p) => Math.sign(c) * Math.abs(c) ** p;
    s(fabric, surface(15, rows.length - 1, (u, v) => {
      const [y, w, d] = rows[Math.round(v * (rows.length - 1))];
      const a = Math.PI - u * TAU;
      const fold = 0.026 * v * (Math.sin(a * 5 + seed) + 0.7 * Math.sin(a * 8 + seed * 2.3 + v * 2)) + 0.008 * Math.sin(v * 9 + a * 2 + seed);
      return [pow(Math.cos(a), 0.85) * (w * wide + fold * 0.5), y - 0.012 * v * Math.sin(a * 3 + seed), pow(Math.sin(a), 0.8) * (d + fold) + 0.01 * v * Math.sin(seed)];
    }, { uv: (u, v) => bodyOf(name)(u, (rows[0][0] - rows[Math.round(v * (rows.length - 1))][0]) / (rows[0][0] - rows[rows.length - 1][0])), closed: true }));
    for (const side of [-1, 1]) {
      const bend = 0.02 * Math.sin(seed * 3 + side);
      const line = Array.from({ length: 5 }, (_, k) => { const u = k / 4; return [side * (0.17 + 0.09 * Math.min(1, u * 3) + 0.045 * u) * wide, -0.15 - 0.52 * u, 0.015 + 0.05 * Math.sin(u * 2.2) + bend * u]; });
      s(fabric, surface(7, 4, (u, v) => {
        const k = Math.round(v * 4);
        const a = u * TAU;
        const r = (0.074 - 0.026 * v) * (1 + 0.13 * Math.sin(a * 3 + v * 5 + seed) + 0.1 * Math.sin(v * 15 + seed + a));
        return [line[k][0] + Math.cos(a) * r * 0.72, line[k][1] + Math.cos(a) * -side * 0.02, line[k][2] + Math.sin(a) * r];
      }, { uv: sleeveOf(name), closed: true }));
      if (frill) s(fabric, surface(14, 1, (u, v) => { const a = u * TAU; const r = 0.05 + v * (0.018 + 0.014 * Math.sin(a * 6)); return [line[4][0] + Math.cos(a) * r, line[4][1] - 0.045 * v, line[4][2] + Math.sin(a) * r]; }, { uv: cloth('white') }));
    }
    if (frill) for (const side of [-1, 1]) for (const k of [0, 1]) s(fabric, surface(1, 19, (u, v) => {      // the frill itself, standing off its front
      return [side * (0.008 + 0.024 * k + u * 0.05), -0.13 - v * 0.42, 0.066 + 0.024 * v + 0.012 * k + u * (0.026 + 0.022 * Math.sin(v * 19 * 1.9 + k * 2 + side))];
    }, { uv: cloth('white') }));
  }

  // A cloth hung over a rail, long down its front and shorter behind.
  function draped(x, z, wide, long, name, seed, lean = 0) {
    put(fabric, surface(8, 7, (u, v) => {
      const down = [1, 0.66, 0.33, 0.04, -0.04, -0.35, -0.7, -1][Math.round(v * 7)];               // from the front hem up over the rail and down behind
      const y = Math.abs(down) < 0.04 ? 0.02 : 0.02 - Math.abs(down) * (down > 0 ? long : long * 0.72);
      const fold = (0.012 + 0.03 * Math.abs(down)) * (Math.sin(u * 13 + seed) + 0.5 * Math.sin(u * 23 + seed * 3));
      return [(u - 0.5) * wide * (1 - 0.06 * Math.abs(down)) + lean * Math.abs(down), y, Math.max(-1, Math.min(1, down * 12)) * 0.024 + fold * 0.55 + down * 0.012];
    }, { uv: (u, v) => cloth(name)(u, Math.abs([1, 0.66, 0.33, 0, 0, 0.35, 0.7, 1][Math.round(v * 7)])) }), [x, RAIL, z]);
  }

  ///////////////
  // Round the door
  ///////////////

  // Looking back: a linen press of open shelves to one side, a row of pegs to the other, and over the
  // door the bells that ring from the other rooms.
  function front() {
    const p = standing(pile, [1.42, 0, -FRONT - 0.13], Math.PI);
    const [w, h, d] = [1.3, 2.06, 0.25];
    for (const x of [-w / 2, 0.02, w / 2]) p(dark, block(0.035, h, d, 0.006), [x, h / 2, 0]);
    p(dark, block(w + 0.08, 0.05, d + 0.05, 0.012), [0, h, 0.01]);
    p(dark, block(w + 0.04, 0.1, d + 0.02, 0.012), [0, 0.05, 0]);
    p(dark, panel(w, h), [-0, h / 2, -d / 2 + 0.01], [0, 0, 0]);
    const ups = [0.12, 0.58, 0.98, 1.36, 1.72];
    for (const y of ups) p(dark, block(w, 0.024, d - 0.02, 0.005), [0, y, 0]);
    const kinds = ['white', 'butter', 'sage', 'white', 'ticking', 'indigo', 'gingham', 'white', 'rose'];
    ups.forEach((y, r) => [-0.32, 0.33].forEach((x, k) => {
      const n = r === 0 ? 4 : 2 + Math.floor(scatter(r * 3 + k) * 2.6);
      if (r === 1 && k === 1) { [0.18, 0.31, 0.46].forEach((dx, i) => jarAt(p, dx, y + 0.012, 0, 0.05 + 0.008 * i, 0.15 + 0.04 * i, [11, 10, 12][i])); return; }
      stackAt(p, x, y + 0.012, 0.01, Array.from({ length: n }, (_, i) => kinds[(i * 2 + r * 3 + k * 5) % 9]), 0.44, 0.19);
    }));
    // The bells on their coiled springs, each over its name.
    const b = standing(pile, [0, 2.44, -FRONT - 0.03], Math.PI);
    b(dark, block(1.5, 0.3, 0.035, 0.01), [0, 0.02, 0]);
    for (const y of [-0.13, 0.17]) b(brass, block(1.5, 0.016, 0.045, 0.004), [0, y, 0]);
    for (let k = 0; k < 6; k += 1) {
      const x = -0.61 + k * 0.244;
      const [c, r] = [k % 2, Math.floor(k / 2)];
      const plate = new THREE.PlaneGeometry(0.17, 0.062);
      const at = print(9);
      for (let i = 0; i < 4; i += 1) plate.attributes.uv.setXY(i, ...at((c + plate.attributes.uv.getX(i)) / 2, (r + 1 - plate.attributes.uv.getY(i)) / 4));
      b(printed, plate, [x, -0.075, 0.0195]);
      b(steel, sweep(Array.from({ length: 6 }, (_, i) => { const a = i * 1.5; const q = 0.012 + i * 0.004; return [x + Math.cos(a) * q, 0.1 + Math.sin(a) * q, 0.03]; }), 0.003, { sides: 3 }));
      const bell = lathe([[0.036, 0], [0.027, 0.016], [0.022, 0.038], [0.004, 0.056]], 9);
      if (k === 0) { ringing.position.set(...V(x, 0.075, 0.05).applyMatrix4(b.base).toArray()); ringing.add(new THREE.Mesh(bell.translate(0, -0.07, 0), brass)); } else b(brass, bell, [x, 0.005, 0.05], [0, 0, (scatter(k) - 0.5) * 0.16]);
    }
    inset(0, 2.86, -FRONT - 0.012, [0, 0, -1], 1.15);
    // The pegs: a long brown coat, an apron and a bag; under them a bucket, a mop and a broom.
    const q = standing(pile, [-1.36, 0, -FRONT], Math.PI);
    q(dark, block(1.5, 0.09, 0.025, 0.008), [0, 1.86, 0.014]);
    for (const x of [-0.6, -0.2, 0.2, 0.6]) q(brass, sweep([[x, 1.86, 0.025], [x, 1.84, 0.08], [x, 1.9, 0.1]], (u) => 0.009 + 0.004 * u, { sides: 4 }));
    const hung = (x, long, wide, name, seed, deep2 = 0.07) => q(fabric, surface(11, 5, (u, v) => {
      const open = Math.min(1, 0.16 + v * 3.2);
      const a = (u - 0.5) * Math.PI;
      return [x + Math.sin(a) * wide * open * (1 + 0.1 * v), 1.87 - v * long - 0.02 * Math.abs(Math.sin(a)) * open, 0.05 + Math.cos(a) * deep2 * (0.7 + 0.5 * v) + v * 0.02 * Math.sin(u * 19 + seed) + 0.012 * Math.sin(u * 31 + seed + v * 2)];
    }, { uv: cloth(name) }));
    hung(-0.2, 1.42, 0.22, 'camel', 2, 0.1);
    for (const side of [-1, 1]) q(fabric, surface(6, 4, (u, v) => {             // the coat's sleeves, and its collar turned up
      const a = u * TAU;
      const r = (0.062 - 0.016 * v) * (1 + 0.12 * Math.sin(v * 13 + a * 2));
      return [-0.2 + side * (0.12 + 0.13 * Math.min(1, v * 2.4) + 0.02 * v) + Math.cos(a) * r * 0.8, 1.72 - v * 0.62, 0.1 + 0.03 * Math.sin(v * 3) + Math.sin(a) * r];
    }, { uv: (u, v) => cloth('camel')(0.1 + 0.3 * u, 0.7 + 0.28 * v), closed: true }));
    q(fabric, surface(8, 2, (u, v) => { const a = (u - 0.5) * 3.6; return [-0.2 + Math.sin(a) * (0.05 + 0.04 * v), 1.88 - v * 0.09, 0.07 + Math.cos(a) * (0.05 + 0.05 * v)]; }, { uv: (u, v) => cloth('camel')(0.1 + 0.3 * u, 0.8 + 0.1 * v) }));
    hung(0.24, 0.86, 0.17, 'gingham', 5);
    hung(0.6, 0.5, 0.12, 'moss', 3, 0.09);
    const m = standing(pile, [-1.86, 0, -0.86], 0.3);
    m(steel, lathe([[0.107, 0.012], [0.14, 0.27], [0.148, 0.278], [0.134, 0.28], [0.125, 0.2]], 16));
    m(steel, sweep([[-0.14, 0.25, 0], [-0.13, 0.1, 0.09], [0.13, 0.1, 0.09], [0.14, 0.25, 0]], 0.005, { sides: 5, bend: 0.06 }));
    m(wood, sweep([[0.02, 0.12, 0.02], [-0.1, 1.5, -0.14]], 0.013, { sides: 7 }));
    for (let k = 0; k < 7; k += 1) { const a = (k / 7) * TAU; m(fabric, sweep([[0.02, 0.3, 0.02], [0.02 + Math.cos(a) * 0.05, 0.3, 0.02 + Math.sin(a) * 0.05], [0.02 + Math.cos(a) * 0.06, 0.2, 0.02 + Math.sin(a) * 0.06]], (u) => 0.012 + 0.012 * u, { sides: 4 })); }
    dark2.put(-1.86, -0.86, 0.6, 0.6);
    dark2.put(1.42, -0.62, 1.7, 0.6);
  }

  ///////////////
  // Pipes, baskets and lamps
  ///////////////

  function pipes() {
    const run = (points, r = 0.02) => {
      put(copper, sweep(points, r, { sides: 6, bend: 0.07 }));
    };
    const collar = (at, turn = [0, 0, 0], r = 0.02) => put(brass, lathe([[r * 1.45, -0.02], [r * 1.5, 0.018], [r, 0.022]], 8), at, turn);
    const valve = (x, y, z, turn) => {
      const s = standing(pile, [x, y, z], turn);
      s(brass, facing([[0.022, 0], [0.022, 0.03], [0.008, 0.075]], 8));
      s(bronze, new THREE.TorusGeometry(0.042, 0.007, 3, 8), [0, 0, 0.075]);
      for (const a of [0, 1.57]) s(bronze, sweep([[-0.04, 0, 0], [0.04, 0, 0]], 0.005, { sides: 3 }), [0, 0, 0.075], [0, 0, a]);
    };
    const l = -half + 0.05;
    run([[-1.72, 1.12, -3.7], [l, 1.12, -3.52], [l, 2.28, -3.5], [l, 2.28, -0.75], [l, 0.2, -0.72]], 0.024);
    run([[-1.5, 1.05, -4.35], [-1.5, 1.05, -deep + 0.05], [-0.9, 1.05, -deep + 0.05], [-0.72, 1.12, -deep + 0.05], [-0.4, 1.12, -deep + 0.06]], 0.018);
    for (const z of [-1.56, -3.0]) { run([[l, 2.28, z], [l, 0.99, z]], 0.014); collar([l, 2.28, z], [Math.PI / 2, 0, 0], 0.024); valve(l + 0.014, 1.22, z, Math.PI / 2); }
    const r = half - 0.05;
    run([[r, 0.1, -3.2], [r, 2.3, -3.2], [r, 2.3, -0.92], [half + 0.06, 2.3, -0.86]], 0.024);
    run([[r - 0.006, 0.1, -3.1], [r, 2.2, -3.1], [r, 2.2, -1.12], [half + 0.06, 2.2, -1.06]], 0.015);
    for (const y of [0.7, 1.9]) collar([r, y, -3.2], [0, 0, 0], 0.024);
    for (const z of [-2.5, -1.4]) { collar([r, 2.3, z], [Math.PI / 2, 0, 0], 0.024); collar([l, 2.28, z - 0.3], [Math.PI / 2, 0, 0], 0.024); }
    valve(r - 0.02, 1.08, -3.2, -Math.PI / 2);
    const g = standing(pile, [half - 0.09, 1.62, -3.2], -Math.PI / 2);
    g(brass, facing([[0.068, -0.02], [0.074, 0.018], [0.06, 0.03]], 16));
    g(printed, disc(0.062, 6, 16), [0, 0, 0.026]);
    needle.position.set(...V(0, 0, 0.032).applyMatrix4(g.base).toArray());
    needle.rotation.y = -Math.PI / 2;
    needle.add(new THREE.Mesh(cut(outline([[-0.004, -0.014], [0.004, -0.014], [0.0015, 0.05], [-0.0015, 0.05]]), 0.004, 0), iron));
  }

  function baskets() {
    basket(0.86, -3.42 - 0.62, 0.21, 0.36, 2, ['white', 'gingham'], 0.9);
    basket(1.82, -2.62, 0.2, 0.3, 5, ['indigo', 'white', 'rose'], 1.15, 0.0);
  }

  function lamps() {
    // A green enamelled shade on its flex over the machines, a brass bracket with a milky globe over
    // the board.
    const [x, z] = [-0.95, -1.75];
    put(iron, sweep([[x, 3.0, z], [x, 2.62, z]], 0.006, { sides: 5 }));
    put(brass, lathe([[0.03, 0], [0.034, 0.03], [0.02, 0.05], [0.012, 0.08]], 10), [x, 2.55, z]);
    put(enamel, lathe([[0.196, 0], [0.15, 0.06], [0.08, 0.1], [0.034, 0.125], [0.03, 0.15]], 20), [x, 2.41, z]);
    put(milk, lathe([[0.192, 0.0], [0.13, 0.066], [0.001, 0.1]].reverse(), 20), [x, 2.41, z]);
    put(bulb, new THREE.SphereGeometry(0.042, 8, 5), [x, 2.45, z]);
    const g = [1.86, 2.18, -2.95];
    put(brass, sweep([[half - 0.02, 2.02, g[2]], [2.02, 2.0, g[2]], [g[0], 2.02, g[2]], [g[0], 2.1, g[2]]], 0.011, { sides: 7, bend: 0.06 }));
    put(brass, facing([[0.05, 0], [0.052, 0.012], [0.02, 0.03]], 14), [half - 0.005, 2.02, g[2]], [0, -Math.PI / 2, 0]);
    put(brass, lathe([[0.012, -0.02], [0.05, 0], [0.056, 0.02], [0.05, 0.024]], 14), [g[0], 2.095, g[2]]);
    put(bulb, new THREE.SphereGeometry(0.085, 11, 7), [g[0], g[1], g[2]]);
  }

  pile.done();
  dark2.done();

  ///////////////
  // Moving
  ///////////////

  // Steam off the copper's lid, a drop at the left tap.
  const wisps = [];
  if (!plain) {
    const soft = canvasTex(64, 64, (pen, w, h) => {
      const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,252,244,0.95)');
      g.addColorStop(0.45, 'rgba(255,250,240,0.42)');
      g.addColorStop(1, 'rgba(255,236,206,0)');
      pen.clearRect(0, 0, w, h);
      pen.fillStyle = g;
      pen.fillRect(0, 0, w, h);
    });
    for (let k = 0; k < 7; k += 1) {
      const wisp = Object.assign(new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0 })), { raycast() {} });           // nothing to point at
      room.add(wisp);
      wisps.push(wisp);
    }
  }
  const drip = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 5), milk);
  room.add(drip);
  const vent = V(0.12, 1.56, 0.2).applyAxisAngle(V(0, 1, 0), 0.42).add(V(-1.42, 0, -3.93));
  const fireTint = light.lamps[2].clone();

  const idle = (t) => {
    glaze.day.breath.value = t;
    for (const { turning, load, pool, scum, k } of turningDrums) {
      const spin = k ? t * 1.7 : 5 * Math.sin(t * 0.32) + t * 0.5;
      turning.rotation.z = -spin;
      pool.rotation.z = 0.09 * Math.sin(t * 2.1 + k * 2);
      scum.rotation.z = -spin * 0.35 + k;
      load.forEach((wad, i) => {                                               // carried up the side, then falling back through the water
        const p = (((spin * 0.17 + i / load.length) % 1) + 1) % 1;
        const up = Math.min(1, p / 0.66);
        const fall = Math.max(0, (p - 0.66) / 0.34);
        const a = -Math.PI / 2 - up * 2.35;
        const [x0, y0] = [Math.cos(a) * 0.105, Math.sin(a) * 0.105];
        wad.position.set(x0 * (1 - fall), y0 + (-0.105 - y0) * fall * fall, 0.1 + 0.05 * Math.sin(i * 2.4 + t * 0.3));
        wad.rotation.set(spin * 0.7 + i, i * 2, -spin * 1.1 + i);
      });
    }
    const flick = 0.82 + 0.12 * Math.sin(t * 7.3) + 0.08 * Math.sin(t * 17.1 + 1) + 0.06 * Math.sin(t * 2.3);
    light.lamps[2].copy(fireTint).multiplyScalar(flick);
    glowing.material.color.setScalar(0.75 + 0.35 * flick);
    wisps.forEach((wisp, k) => {
      const p = (t * 0.13 + k / 7) % 1;
      wisp.position.set(vent.x + 0.1 * Math.sin(p * 4 + k * 2) * p - 0.06 * p, vent.y + 0.02 + p * 1.05, vent.z + 0.08 * Math.sin(p * 3 + k) * p);
      const s = 0.07 + 0.42 * p;
      wisp.scale.set(s, s * 1.25, 1);
      wisp.material.rotation = k + p * 1.4;
      wisp.material.opacity = 0.85 * Math.min(1, p * 6) * (1 - p) ** 1.4;
    });
    const beat = (t % 2.6) / 2.6;
    drip.visible = beat < 0.9;
    const hang = Math.min(1, beat / 0.8);
    const falls = Math.max(0, (beat - 0.8) * 2.6);
    drip.position.set(-0.262, 1.127 - 4.9 * falls * falls, -deep + 0.275);
    drip.scale.setScalar(0.3 + 0.7 * hang);
    if (drip.position.y < 0.765) drip.visible = false;
    const ring = t % 23;
    ringing.rotation.z = ring < 2.6 ? 0.4 * Math.sin(ring * 26) * Math.exp(-ring * 1.4) : 0;
    needle.rotation.x = 0.5 + 0.05 * Math.sin(t * 3.1) + 0.12 * Math.sin(t * 0.37);
    pilot[0].color.setScalar(0.85 + 0.15 * Math.sin(t * 2));
  };
  idle(0);
  return { idle };
}
