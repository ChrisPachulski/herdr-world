// What the observatory is made of: turned, curved and bound shapes in bearings about its drum, its
// and finishes.
import { THREE, std, canvasTex } from './kit.js';
import { TAU, hash, walnut, star } from './starry.js';

export const RAD = Math.PI / 180;

function shape(position, normal, uv, index) {
  const made = new THREE.BufferGeometry();
  made.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  made.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  made.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  made.setIndex(index);
  return made;
}

///////////////
// Shapes
///////////////

// Turned on a lathe, `segs` sides round: [[r, y], ...] from the bottom up faces out, from the top down
// faces in. Gentle bends are smooth and sharp ones sharp. `flutes` [how many, how deep, from y, to y]
// cuts hollows up it, as a column has. A small thing gets fewer sides, unless it is `fine`.
export function lathe(profile, segs = 32, { from = 0, arc = TAU, flutes = null, fine = false } = {}) {
  const position = [], normal = [], uv = [], index = [];
  if (arc === TAU && !flutes && !fine) segs = Math.min(segs, Math.ceil(Math.PI / Math.acos(1 - Math.min(0.5, 0.0025 / Math.max(...profile.map(([r]) => r))))));   // no more sides than its size can show
  const runs = profile.slice(1).map(([r1, y1], i) => { const [r0, y0] = profile[i], long = Math.hypot(r1 - r0, y1 - y0) || 1; return [(y1 - y0) / long, (r0 - r1) / long, long]; });
  const between = (a, b) => (a && b && a[0] * b[0] + a[1] * b[1] > 0.7 ? [a[0] + b[0], a[1] + b[1]] : null);
  const wide = Math.max(...profile.map(([r]) => r));
  let v = 0;
  runs.forEach((run, i) => {
    const ends = [between(runs[i - 1], run) ?? run, between(run, runs[i + 1]) ?? run];
    const start = position.length / 3;
    for (let e = 0; e < 2; e += 1) {
      const [r, y] = profile[i + e], size = Math.hypot(...ends[e]) || 1;
      const cut = flutes && y >= flutes[2] - 1e-6 && y <= flutes[3] + 1e-6 ? flutes : null;
      for (let k = 0; k <= segs; k += 1) {
        const a = from + (k / segs) * arc, w = cut ? cut[0] * a : 0;
        const q = cut ? r - cut[1] * (0.5 - 0.5 * Math.cos(w)) : r;
        const lean = cut ? a - Math.atan2(cut[1] * 0.5 * Math.sin(w) * cut[0], r) * -1 : a;
        position.push(q * Math.sin(a), y, q * Math.cos(a));
        normal.push((ends[e][0] / size) * Math.sin(lean), ends[e][1] / size, (ends[e][0] / size) * Math.cos(lean));
        uv.push((k / segs) * arc * wide, v + e * run[2]);
      }
    }
    v += run[2];
    for (let k = 0; k < segs; k += 1) {
      const a = start + k, b = a + segs + 1;
      if (profile[i][0] > 1e-5) index.push(a, a + 1, b + 1);
      if (profile[i + 1][0] > 1e-5) index.push(a, b + 1, b);
    }
  });
  return shape(position, normal, uv, index);
}

// A flat piece of a ring facing up (or down), from bearing a0 round to a1 in degrees: its uv in
// metres, up v the way the grain runs, out from the middle or round it.
export function sector(r0, r1, a0, a1, { segs = 1, rows = 1, y = 0, down = false, round = false } = {}) {
  const position = [], normal = [], uv = [], index = [];
  const mid = (r0 + r1) / 2;
  for (let i = 0; i <= rows; i += 1) for (let k = 0; k <= segs; k += 1) {
    const r = r0 + ((r1 - r0) * i) / rows, a = (a0 + ((a1 - a0) * k) / segs) * RAD, across = (a - ((a0 + a1) / 2) * RAD) * mid;
    position.push(r * Math.sin(a), y, r * Math.cos(a));
    normal.push(0, down ? -1 : 1, 0);
    uv.push(...(round ? [r, a * mid] : [across, r]));
    if (i && k) { const d = i * (segs + 1) + k, c = d - 1, b = d - segs - 1, e = b - 1; if (down) index.push(e, d, c, e, b, d); else index.push(e, c, d, e, d, b); }
  }
  return shape(position, normal, uv, index);
}

// A sheet standing on a circle r about the drum's middle, from bearing a0 to a1, between two heights
// that may change with the bearing; it faces the middle, or away from it.
export function curtain(r, a0, a1, y0, y1, { segs = Math.max(1, Math.ceil(Math.abs(a1 - a0) / 5)), out = false } = {}) {
  const position = [], normal = [], uv = [], index = [];
  const at = (y, a) => (typeof y === 'function' ? y(a) : y);
  for (let k = 0; k <= segs; k += 1) {
    const deg = a0 + ((a1 - a0) * k) / segs, a = deg * RAD, s = out ? 1 : -1;
    for (const y of [at(y0, deg), at(y1, deg)]) { position.push(r * Math.sin(a), y, r * Math.cos(a)); normal.push(s * Math.sin(a), 0, s * Math.cos(a)); uv.push(-a * r, y); }
    if (k) { const i = k * 2 - 2; if (out) index.push(i, i + 2, i + 3, i, i + 3, i + 1); else index.push(i, i + 3, i + 2, i, i + 1, i + 3); }
  }
  return shape(position, normal, uv, index);
}

// The turn that takes +y to `up` and +z as near `face` as it goes, for a place's on().
export function aimed(up, face = [0, 0, 1]) {
  const y = new THREE.Vector3(...up).normalize(), z = new THREE.Vector3(...face);
  z.addScaledVector(y, -z.dot(y)).normalize();
  const e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
  return [e.x, e.y, e.z];
}

///////////////
// Finishes
///////////////

const tiled = (texture, per) => { texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(1 / per, 1 / per); return texture; };
const blots = (pen, w, h, many, seed, tone, r0, r1) => {
  for (let k = 0; k < many; k += 1) {
    const r = r0 + hash(k * 3.3 + seed) * (r1 - r0), x = hash(k * 5.9 + seed) * w, y = hash(k * 7.1 + seed) * h;
    for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
      if (x + dx < -r || x + dx > w + r || y + dy < -r || y + dy > h + r) continue;
      const g = pen.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r), t = tone(k);
      g.addColorStop(0, t); g.addColorStop(1, t.replace(/[\d.]+\)$/, '0)'));
      pen.fillStyle = g;
      pen.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
    }
  }
};
// Brass that hands have rubbed bright and years have browned, half a metre to the tile; its rubbed
// scratches run round what is turned.
const patina = () => tiled(canvasTex(512, 512, (pen, w, h) => {
  pen.fillStyle = '#EFE6D2';
  pen.fillRect(0, 0, w, h);
  blots(pen, w, h, 90, 1, (k) => (k % 3 ? 'rgba(84,46,16,0.09)' : 'rgba(255,250,226,0.12)'), 14, 100);
  blots(pen, w, h, 40, 9, () => 'rgba(40,52,30,0.1)', 4, 18);
  for (let k = 0; k < 420; k += 1) {
    pen.strokeStyle = k % 2 ? 'rgba(60,34,12,0.07)' : 'rgba(255,255,240,0.2)';
    pen.lineWidth = 0.5 + hash(k) * 0.4;
    const x = hash(k * 2.9) * w, y = hash(k * 4.7) * h;
    pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + 20 + hash(k * 8.3) * 90, y + (hash(k * 6.1) - 0.5) * 5); pen.stroke();
  }
  pen.fillStyle = 'rgba(30,16,6,0.22)';
  for (let k = 0; k < 200; k += 1) pen.fillRect(hash(k * 3.1) * w, hash(k * 9.7) * h, 1 + hash(k) * 1.6, 1 + hash(k * 2) * 1.6);
}), 0.5);
// The wall's hanging, a worn silk damask in sea green: tall leaves meeting in ogees round a gilt star,
// woven smoother than their ground, so that they shine where it is dull; 1.3 m to the tile.
const limed = () => tiled(canvasTex(832, 832, (pen, w0) => {
  const w = 1024, h = 1024;
  pen.scale(w0 / w, w0 / h);
  pen.fillStyle = '#8FA6AE';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 3400; k += 1) { pen.fillStyle = k % 2 ? 'rgba(20,34,44,0.05)' : 'rgba(235,240,232,0.05)'; pen.fillRect(hash(k * 3.7) * w, hash(k * 9.1) * h, 1 + hash(k) * 2, 20 + hash(k * 1.3) * 90); }
  // One half of the figure, drawn twice over: the ogee's band, the leaves within it, a flower on its point.
  const half = (s) => {
    const curve = (list, wide = 0) => { pen.beginPath(); pen.moveTo(s * list[0][0], list[0][1]); for (let k = 1; k < list.length; k += 1) pen.bezierCurveTo(...list[k].map((v, i) => (i % 2 ? v : s * v))); if (wide) { pen.lineWidth = wide; pen.stroke(); } else pen.fill(); };
    curve([[0, -250], [22, -170, 122, -140, 122, 0], [122, 140, 22, 170, 0, 250]], 15);
    curve([[0, -222], [16, -150, 98, -122, 98, 0], [98, 122, 16, 150, 0, 222]], 4);
    for (const [y, long, wide, lean] of [[96, 118, 34, 0.95], [58, 128, 32, 0.52], [44, 150, 30, 0.12]]) {
      const c = Math.cos(lean), d = Math.sin(lean), at = (u, v) => [u * c + v * d, y - v * c + u * d];
      curve([at(0, 0), [...at(wide, long * 0.3), ...at(wide * 0.9, long * 0.7), ...at(0, long)], [...at(-wide * 0.5, long * 0.6), ...at(-wide * 0.4, long * 0.25), ...at(0, 0)]]);
    }
    curve([[0, 176], [34, 160, 52, 128, 40, 104], [30, 128, 12, 140, 0, 142]]);
    curve([[0, -196], [20, -176, 26, -150, 0, -128]]);
    for (const [x, y, r] of [[60, -96, 9], [76, -66, 7], [44, -120, 7], [70, 112, 8], [52, 138, 6]]) { pen.beginPath(); pen.arc(s * x, y, r, 0, TAU); pen.fill(); }
  };
  for (let j = -1; j < 5; j += 1) for (let i = 0; i < 5; i += 1) {
    pen.save();
    pen.translate((i + (j % 2 ? 0.5 : 0)) * (w / 4), (j + 0.5) * (h / 4));
    pen.fillStyle = pen.strokeStyle = 'rgba(66,92,98,0.36)';
    half(1); half(-1);
    pen.restore();
  }
  // Threads across it, and where years have rubbed it.
  for (let k = 0; k < 900; k += 1) { pen.fillStyle = k % 2 ? 'rgba(20,34,44,0.05)' : 'rgba(235,240,232,0.06)'; pen.fillRect(hash(k * 4.3) * w, hash(k * 8.7) * h, 40 + hash(k) * 120, 1); }
  for (let j = 0; j < 8; j += 1) for (let i = 0; i < 4; i += 1) {
    if (j % 2) continue;
    const x = ((i + (j % 4 ? 0.5 : 0) + 0.001) / 4) * w, y = ((j / 2 + 0.5) / 4) * h, own = hash(i * 7 + j * 13);
    pen.globalAlpha = 0.5 + own * 0.45;
    pen.fillStyle = '#D9A94E';
    star(pen, x, y, 19, 8, 0);
    pen.globalAlpha = 1;
  }
  blots(pen, w, h, 40, 11, () => 'rgba(143,166,174,0.5)', 6, 26);
  blots(pen, w, h, 16, 7, () => 'rgba(120,96,66,0.13)', 8, 36);
  pen.strokeStyle = 'rgba(20,28,34,0.35)';
  for (let k = 0; k < 2; k += 1) { let x = hash(k * 3.9 + 1) * w, y = hash(k * 6.3) * h; pen.lineWidth = 1; pen.beginPath(); pen.moveTo(x, y); for (let j = 0; j < 18; j += 1) { x += (hash(k * 7 + j) - 0.45) * 26; y += 5 + hash(k * 5 + j) * 18; pen.lineTo(x, y); } pen.stroke(); }
}), 1.3);
// Enamel paint on iron: brushed on by hand, chipped here and there to the red under it.
const coated = () => tiled(canvasTex(256, 256, (pen, w, h) => {
  pen.fillStyle = '#E8ECE6';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 500; k += 1) { pen.fillStyle = k % 2 ? 'rgba(30,50,40,0.05)' : 'rgba(255,255,255,0.09)'; pen.fillRect(hash(k * 3.7) * w, hash(k * 9.1) * h, 1.5, 14 + hash(k * 1.3) * 60); }
  for (let k = 0; k < 16; k += 1) { const x = hash(k * 5.3) * w, y = hash(k * 8.9) * h; for (const [tone, r] of [['rgba(255,255,255,0.35)', 2.0], ['#8A7466', 1.3]]) { pen.fillStyle = tone; pen.beginPath(); for (let j = 0; j < 7; j += 1) { const a = (j / 7) * TAU, q = r * (0.5 + hash(k * 3 + j)); pen.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } pen.fill(); } }
}), 0.6);

export function finishes(light, plain) {
  const grain = walnut(plain ? 512 : 1024), dull = patina(), lime = limed(), coat = coated();
  const made = (color, { rough, metal = 0, own = '#000000', map = null, bump = 0, deep, mirror, dim, side, sheen }) => {
    const m = std(color, { rough, metal, flat: false, emissive: own, side });
    m.vertexColors = true;
    if (map) m.map = map;
    if (bump) { m.bumpMap = map; m.bumpScale = bump; }
    if (sheen) m.roughnessMap = map;
    return light(m, { deep, mirror, dim });
  };
  const wood = { map: grain, bump: 0.7 };
  return {
    grain, dull, made,
    walnut: made('#8C7056', { ...wood, rough: 0.3 }),
    dark: made('#64503F', { ...wood, rough: 0.34 }),
    boards: (mirror) => made('#8C7258', { ...wood, rough: 0.27, mirror }),
    inside: (deep) => made('#6A4A34', { ...wood, rough: 0.6, deep }),
    brass: made('#D9A652', { map: dull, rough: 0.17, metal: 1, own: '#0A0502' }),
    worn: made('#A9793C', { map: dull, rough: 0.34, metal: 1, own: '#080402' }),
    bronze: made('#7A4E2E', { map: dull, rough: 0.3, metal: 0.9, own: '#060302' }),
    barrel: made('#35282A', { map: dull, rough: 0.3, metal: 0.55 }),   // the telescope's tube, dark between its brass bands
    iron: made('#2E3036', { map: dull, rough: 0.42, metal: 0.75 }),
    enamel: made('#322C22', { map: coat, rough: 0.16 }),
    lime: made('#4A7078', { map: lime, bump: 0.08, rough: 0.94, sheen: true, dim: 0.35 }),
    night: made('#1C2C62', { map: lime, rough: 0.6 }),
    hide: made('#D8CCC0', { map: dull, rough: 0.52 }),
    glaze: made('#FFFFFF', { rough: 0.14 }),
    paper: made('#E4D2A8', { rough: 0.85, own: '#0C0804' }),
  };
}
