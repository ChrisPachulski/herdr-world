// The sick bay, behind its sonic door (kit.js has the room's coordinates): a ward by night. One comes in
// under a tiled vault, the Moon's plain and the Earth in a great window, a bed in a pool of lamplight
// on a brass seal, a scanner that travels it on rails, a curtained bay, a tank where a cutting of the
// ship's coral grows; and at the far end the dispensary, two storeys of lit bottles with a stair.
import { THREE, std, basic, canvasTex, shadows, vista, FLOOR_UP, FRONT } from './kit.js';
import { clock, round } from './orbits.js';
import { gallifreyan, ring, disc, roundel } from '../../kit.js';
import { moulding, plump, crew, thrown, drawWalnut, hash, sheet, block } from '../../props/bedroom-kit.js';
import { TAU, LOW, PAGE, skin, grey, cloth, arch, swept, mirrored, clear, front as fascia } from './glazed.js';
import { bone as pitted } from '../../worn.js';
import { night, copied, juice, filled, relief, glaze, lathe, rod, knob, loop, vessel, draped, creased, growth, lit, clamp, mix, ease } from './ward.js';

const smooth = ease;

const LEFT = -8;                                    // the walls: the dispensary's end, the clock's end
const RIGHT = 2;
const BACK = 7.25;                                  // the back wall's face; the window's glass stands behind it
const SPRING = 4;                                   // where the vault leaves the walls, and how far it rises
const RISE = 2;
const DADO = 1;
const WINDOW = { x: -2.35, half: 1.45, sill: 1, spring: 3.75, glass: 7.46 };
const DORMER = { half: 1.74, rise: 1.46 };          // the vault's own bay over the window
const BED = { x: -2.35, head: 5.62, long: 2.02, half: 0.46, top: 0.66 };
const BAY = { x: 1.42, head: 7.16, long: 1.96, half: 0.43, top: 0.62 };
const STAIR = { foot: -2.35, head: -6.15, steps: 14, edge: 1.9 };
const DECK = 2.65;                                  // the gallery's floor, and its edge over the ward
const EDGE = -6.2;
const TANK = { x: -5.2, d: 6.35 };
const climb = (x) => DECK * clamp((STAIR.foot - x) / (STAIR.foot - STAIR.head));

///////////////
// Drawings
///////////////

// The Earth's whole face, laid out flat as a map: seas, land by its height and its latitude, ice at
// the poles, and weather drawn out along the winds.
function drawWorld(pen, w, h) {
  if (!('createImageData' in pen)) { pen.fillStyle = '#2A62AC'; pen.fillRect(0, 0, w, h); return; }
  const image = pen.createImageData(w, h);
  const lattice = Float32Array.from({ length: 4096 }, (_, k) => hash(k * 1.37 + 5));
  const noise = (x, y, z) => { const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)]; const [a, b, c] = [smooth(x - i), smooth(y - j), smooth(z - k)]; const at = (p, q, s) => lattice[(p & 15) | ((q & 15) << 4) | ((s & 15) << 8)]; return mix(mix(mix(at(i, j, k), at(i + 1, j, k), a), mix(at(i, j + 1, k), at(i + 1, j + 1, k), a), b), mix(mix(at(i, j, k + 1), at(i + 1, j, k + 1), a), mix(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), a), b), c); };
  const many = (x, y, z, o) => { let [sum, k] = [0, 0.5]; for (let q = 0; q < o; q += 1) { sum += k * noise(x, y, z); x = x * 2.03 + 3.1; y = y * 2.03 + 1.7; z = z * 2.03 + 2.3; k *= 0.5; } return sum; };
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
    const [a, b] = [((i + 0.5) / w) * TAU, (0.5 - (j + 0.5) / h) * Math.PI];
    const [x, y, z] = [Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)];
    const lat = Math.abs(y);
    const land = many(x * 1.7 + 6.2, y * 1.7 + 4.4, z * 1.7 + 8.1, 5) - 0.485;
    const veer = many(x * 2.2 + 3, y * 2.2, z * 2.2, 2) * 3;
    const cloud = clamp((many(x * 2.6 + veer + 9, y * 5.6 + veer * 0.6, z * 2.6 + 2, 5) - 0.47) * 5.5);
    let c = land > 0 ? (lat > 0.62 ? [96, 104, 84] : lat > 0.3 ? [mix(66, 120, clamp(land * 7)), mix(98, 104, clamp(land * 7)), 52] : [mix(158, 122, clamp(land * 5)), mix(128, 92, clamp(land * 5)), 74]) : [mix(34, 12, clamp(-land * 9)), mix(104, 44, clamp(-land * 9)), mix(150, 108, clamp(-land * 9))];
    if (lat > 0.83 + 0.1 * (land + 0.1)) c = [236, 242, 246];
    for (let k = 0; k < 3; k += 1) image.data[(j * w + i) * 4 + k] = mix(c[k], 250, cloud * 0.94);
    image.data[(j * w + i) * 4 + 3] = 255;
  }
  pen.putImageData(image, 0, 0);
}

// The Earth over the plain, in the glass's own light: turning on its axis, lit from the side the plain
// is, with its air round it and one bright station going round. From the Moon it keeps its place in the
// sky, since the Moon keeps one face to it.
const EARTH = `
  vec2 q = (hit - earthAt.xy) / earthAt.z;
  float d = length(q);
  vec3 lamp = normalize(vec3(-0.62, 0.40, 0.42));
  float px = max(fwidth(d), 1e-4);
  if (d < 1.0 + px) {
    vec3 n = vec3(q, sqrt(max(1.0 - d * d, 0.0)));
    vec3 g = vec3(n.x * 0.921 + n.y * 0.39, n.y * 0.921 - n.x * 0.39, n.z);        // its axis leans
    vec2 map2 = vec2(atan(g.x, g.z) / 6.2831853 - turned, asin(clamp(g.y, -1.0, 1.0)) / 3.1415927 + 0.5);
    vec3 skin = textureGrad(earth, map2, dFdx(q) * 0.2, dFdy(q) * 0.2).rgb;
    float day = smoothstep(-0.10, 0.55, dot(n, lamp));
    vec3 globe = mix(skin, vec3(0.19, 0.42, 0.86), 0.5 * pow(1.0 - n.z, 2.2)) * (1.0 - 0.42 * pow(1.0 - n.z, 2.0)) * day + vec3(0.0, 0.001, 0.004);
    seen = mix(globe, seen, smoothstep(1.0 - px, 1.0 + px, d));
  }
  seen += vec3(0.16, 0.42, 1.0) * 0.5 * exp(-max(d - 1.0, 0.0) * 14.0) * smoothstep(1.0 - px, 1.0 + px, d) * smoothstep(-0.7, 0.8, dot(q / max(d, 1e-3), normalize(lamp.xy)));
  vec2 far = vec2(cos(passing) * 1.32, sin(passing) * 0.34 + cos(passing) * 0.42);
  float before = sin(passing) < 0.0 ? 1.0 : smoothstep(0.99, 1.02, length(far));
  seen += vec3(1.0, 0.96, 0.88) * 1.6 * exp(-dot(q - far, q - far) / max(px * px * 3.0, 0.00012)) * before;`;

// The view: the Moon's plain in hard sunlight under the Earth, three tall ships standing far off on it.
const VIEW = { size: [70, 52], horizon: 0.38, earth: [-8.4, 10.4, 4.6] };
function drawMoon(pen, w, h) {
  const m = w / VIEW.size[0];
  const hy = h * (1 - VIEW.horizon);
  pen.fillStyle = '#010206';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 1100; k += 1) { const s = (0.5 + 1.6 * hash(k * 7.1) ** 6) * (w / 1500); pen.fillStyle = `hsla(${hash(k) > 0.5 ? 214 : 36},70%,${80 + 18 * hash(k * 3)}%,${0.15 + 0.75 * hash(k * 5.3) ** 2})`; pen.fillRect(hash(k * 1.7) * w, hash(k * 2.9) * hy, s, s); }
  // Far hills, their flanks lit or dark as they lean, then the plain with its craters, larger as they come near.
  const rough = (q, seed) => { let [sum, k, f] = [0, 0.5, 6]; for (let o = 0; o < 6; o += 1) { const i = Math.floor(q * f); const t = ease(q * f - i); sum += k * mix(hash(i * 1.7 + seed + o * 13), hash((i + 1) * 1.7 + seed + o * 13), t); k *= 0.5; f *= 2.1; } return sum; };
  const lumps = (u, v, seed) => { let [sum, k] = [0, 0.6]; for (let o = 0; o < 3; o += 1) { const [i, j] = [Math.floor(u), Math.floor(v)]; const [s, t] = [ease(u - i), ease(v - j)]; const n = (a, b) => hash(a * 1.7 + b * 31.3 + seed + o * 13); sum += k * mix(mix(n(i, j), n(i + 1, j), s), mix(n(i, j + 1), n(i + 1, j + 1), s), t); k *= 0.5; u = u * 2.1 + v * 0.4; v = v * 2.1 - u * 0.1; } return sum; };
  for (const [base, high, seed, level0, pale] of [[0, 0.1, 2, 0.36, 0.78], [0.006, 0.055, 7, 0.4, 1]]) for (let i = 0; i < w; i += 2) {
    const y = (q) => high * h * Math.max(0, rough(q, seed) - level0) ** 1.3 * 2.2;
    const top = y(i / w);
    if (top < 1) continue;
    const foot = hy + base * h;
    const lean = (rough(i / w + 0.0035, seed) - rough(i / w - 0.0035, seed)) * 7;
    for (let j = 0; j < 14; j += 1) {
      const [u, v] = [(i / w) * 70, ((base * h - top * (1 - j / 14)) / w) * 110];
      const g = Math.round(255 * pale * clamp(0.3 + lean * 0.8 * (1 - 0.6 * j / 14) + (lumps(u + 0.22, v, seed) - lumps(u - 0.22, v, seed)) * 0.75 - j * 0.006, 0.03, 0.66));
      pen.fillStyle = `rgb(${g},${g},${Math.min(255, g + 5)})`;
      pen.fillRect(i, foot - top + (top * j) / 14, 2, top / 14 + 1);
    }
  }
  for (const [x, tall] of [[0.335, 3.4], [0.35, 3], [0.366, 3.7]]) {
    const g = pen.createLinearGradient(w * x, 0, w * x + 0.9 * m, 0);
    g.addColorStop(0, '#B8B2A4'); g.addColorStop(0.35, '#5A5650'); g.addColorStop(1, '#0C0C0E');
    pen.fillStyle = g;
    pen.fillRect(w * x, hy - tall * m, 0.9 * m, tall * m);
    pen.beginPath(); pen.moveTo(w * x, hy - tall * m); pen.quadraticCurveTo(w * x + 0.45 * m, hy - (tall + 1) * m, w * x + 0.9 * m, hy - tall * m); pen.fill();
    pen.fillStyle = 'rgba(255,196,110,0.8)';
    for (let k = 0; k < 4; k += 1) pen.fillRect(w * x + (0.2 + 0.16 * (k % 2)) * m, hy - (tall * 0.4 + k * 0.5) * m, 0.07 * m, 0.07 * m);
  }
  const ground = pen.createLinearGradient(0, hy, 0, h);
  ground.addColorStop(0, '#8A8A8E'); ground.addColorStop(0.2, '#66666B'); ground.addColorStop(1, '#3A3A40');
  pen.fillStyle = ground;
  pen.fillRect(0, hy + 0.003 * h, w, h);
  for (let k = 0; k < 260; k += 1) { const d = hash(k * 2.7 + 4) ** 1.6; const [x, y, r] = [hash(k * 4.9) * w, hy + d * (h - hy), (12 + 150 * d) * (w / 2048)]; pen.save(); pen.translate(x, y); pen.scale(1, 0.1 + 0.22 * d); const g = pen.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, k % 2 ? 'rgba(190,190,192,0.2)' : 'rgba(14,14,20,0.3)'); g.addColorStop(1, 'rgba(100,100,104,0)'); pen.fillStyle = g; pen.fillRect(-r, -r, 2 * r, 2 * r); pen.restore(); }
  // Far ones first. Each is a bowl: its near wall in shade, its far wall lit, a bright lip.
  const all = Array.from({ length: 1500 }, (_, k) => [hash(k * 3.7) ** 2, k]).sort((a, b) => a[0] - b[0]);
  for (const [d, k] of all) {
    const y = hy + 0.005 * h + d * (h * 0.9 - hy);
    const s = (0.8 + 58 * d * hash(k * 5.9) ** 3.4 + 4 * d) * (w / 2048);
    const x = hash(k * 1.3) * w;
    if (x < 2.6 * s + 12 || x > w - 2.6 * s - 12) continue;
    const flat = 0.12 + 0.26 * d;
    const g = pen.createLinearGradient(x - s, y, x + s, y + s * flat * 0.4);
    g.addColorStop(0, 'rgba(8,8,12,0.95)'); g.addColorStop(0.5, 'rgba(34,34,42,0.75)'); g.addColorStop(1, 'rgba(196,196,194,0.8)');
    pen.fillStyle = g;
    pen.beginPath(); pen.ellipse(x, y, s, s * flat, 0, 0, TAU); pen.fill();
    pen.strokeStyle = 'rgba(214,212,208,0.55)';
    pen.lineWidth = Math.max(0.5, s * 0.09);
    pen.beginPath(); pen.ellipse(x, y, s * 1.04, s * flat * 1.08, 0, Math.PI * 0.55, Math.PI * 1.35); pen.stroke();
    if (k % 5 === 0) { const q = Math.max(1, 5 * d * (w / 2048)); pen.fillStyle = '#0C0C10'; pen.beginPath(); pen.ellipse(x + s * 1.4 + q * 1.6, y, q * 2.6, q * 0.5, 0, 0, TAU); pen.fill(); pen.fillStyle = '#A8A8A8'; pen.beginPath(); pen.ellipse(x + s * 1.4, y - q * 0.4, q, q * 0.8, 0, 0, TAU); pen.fill(); }
  }
  // Its edges are bare, as the window shows more of the sky than is drawn.
  pen.fillStyle = '#010206';
  pen.fillRect(0, 0, w, 5);
  pen.fillStyle = '#3A3A40';
  pen.fillRect(0, h - 6, w, 6);
  pen.fillStyle = '#010206';
  for (const x of [0, w - 5]) pen.fillRect(x, 0, 5, hy - 0.06 * h);
}

// The window's bars, as its light and its image in a floor both have them; m pixels to the metre.
const PANES = { across: [-0.5, 0.5], up: [0.92, 1.84, 2.75] };
const HIGH = WINDOW.spring - WINDOW.sill + WINDOW.half;
function drawBars(pen, w, h) {
  const m = w / (2 * WINDOW.half);
  pen.fillStyle = '#000000';
  for (const x of PANES.across) pen.fillRect(w / 2 + (x - 0.035) * m, 0, 0.07 * m, h);
  for (const y of PANES.up) pen.fillRect(0, h - (y + 0.03) * m, w, 0.06 * m);
  pen.globalCompositeOperation = 'destination-in';
  pen.beginPath();
  arch(2 * WINDOW.half - 0.08, HIGH - 0.04, 30).forEach(([x, y]) => pen.lineTo(w / 2 + x * m, h - y * m));
  pen.fill();
  pen.globalCompositeOperation = 'destination-over';
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'source-over';
}
function drawLights(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#A9C6F6'); g.addColorStop(1, '#C6D6EE');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  drawBars(pen, w, h);
}
function drawPane(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0C1626'); g.addColorStop(0.7, '#1A2840'); g.addColorStop(0.78, '#8E98A8'); g.addColorStop(1, '#5A616E');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  const e = pen.createRadialGradient(w * 0.44, h * 0.4, 0, w * 0.44, h * 0.4, w * 0.26);
  e.addColorStop(0, '#BFE0FF'); e.addColorStop(0.7, '#4E8CE0'); e.addColorStop(1, 'rgba(30,60,120,0)');
  pen.fillStyle = e;
  pen.fillRect(0, 0, w, h);
  drawBars(pen, w, h);
}

// The lit backs of the dispensary's shelves: a strip of light under each board, warm and falling away,
// and the shapes of more bottles standing deep in the shelf. "bays" across, "tiers" up.
function drawBacks(pen, w, h, bays, tiers, seed) {
  const [bw, th] = [w / bays, h / tiers];
  const tints = ['40,110,70', '170,84,20', '140,26,24', '40,70,150', '180,126,30', '120,60,24', '70,110,40', '40,110,120', '150,96,30', '96,40,16'];
  for (let j = 0; j < tiers; j += 1) {
    const g = pen.createLinearGradient(0, j * th, 0, (j + 1) * th);
    g.addColorStop(0, '#FFDCA0'); g.addColorStop(0.1, '#F8B458'); g.addColorStop(0.45, '#A8601E'); g.addColorStop(1, '#3E1E08');
    pen.fillStyle = g;
    pen.fillRect(0, j * th, w, th);
    for (const [row, soft] of [[0, 5], [1, 2.2]]) {
      if ('filter' in pen) pen.filter = `blur(${soft * (w / 1280)}px)`;
      for (let i = 0; i < bays; i += 1) for (let k = 0; k < 8 - row; k += 1) {
        const n = i * 37 + j * 101 + k * 7 + seed + row * 53;
        const [x, foot] = [(i + 0.07 + (k + 0.7 * hash(n)) * 0.115) * bw, (j + 1) * th];
        const [a, b] = [bw * (0.026 + 0.034 * hash(n * 1.3)), th * (0.36 + 0.42 * hash(n * 2.1)) * (row ? 0.86 : 1)];
        const ink = tints[Math.floor(hash(n * 3.7) * tints.length)];
        const neck = 0.28 + 0.2 * hash(n * 5.1);
        const shoulder = 0.55 + 0.25 * hash(n * 6.3);
        const silhouette = () => { pen.beginPath(); pen.moveTo(x - a, foot); pen.lineTo(x - a, foot - b * shoulder); pen.quadraticCurveTo(x - a, foot - b * (shoulder + 0.13), x - a * neck, foot - b * (shoulder + 0.17)); pen.lineTo(x - a * neck, foot - b); pen.lineTo(x + a * neck, foot - b); pen.lineTo(x + a * neck, foot - b * (shoulder + 0.17)); pen.quadraticCurveTo(x + a, foot - b * (shoulder + 0.13), x + a, foot - b * shoulder); pen.lineTo(x + a, foot); };
        const c = pen.createLinearGradient(x - a, 0, x + a, 0);
        c.addColorStop(0, 'rgba(14,6,2,0.85)'); c.addColorStop(0.25, `rgba(${ink},0.35)`); c.addColorStop(0.55, `rgba(${ink},0.22)`); c.addColorStop(1, 'rgba(14,6,2,0.85)');
        pen.fillStyle = c;
        silhouette(); pen.fill();
        // What is left in it.
        const lev = b * shoulder * (0.3 + 0.7 * hash(n * 7.9));
        const f = pen.createLinearGradient(x - a, 0, x + a, 0);
        f.addColorStop(0, 'rgba(10,3,1,0.95)'); f.addColorStop(0.5, `rgba(${ink},0.85)`); f.addColorStop(1, 'rgba(10,3,1,0.95)');
        pen.fillStyle = f;
        pen.fillRect(x - a * 0.92, foot - lev, a * 1.84, lev);
        if (hash(n * 8.3) > 0.5) { pen.fillStyle = 'rgba(196,170,120,0.55)'; pen.fillRect(x - a * 0.6, foot - b * 0.42, a * 1.2, b * 0.2); }
        pen.fillStyle = 'rgba(255,236,190,0.4)';
        pen.fillRect(x - a * 0.62, foot - b * shoulder * 0.94, a * 0.1, b * shoulder * 0.8);
        pen.fillStyle = hash(n) > 0.4 ? 'rgba(60,30,12,0.95)' : 'rgba(150,100,40,0.9)';
        pen.fillRect(x - a * neck * 1.1, foot - b - 3, a * neck * 2.2, th * 0.03);
      }
      if ('filter' in pen) pen.filter = 'none';
    }
  }
  for (let i = 0; i < bays; i += 1) { const g = pen.createLinearGradient(i * bw, 0, (i + 1) * bw, 0); g.addColorStop(0, 'rgba(12,4,0,0.85)'); g.addColorStop(0.16, 'rgba(12,4,0,0.1)'); g.addColorStop(0.84, 'rgba(12,4,0,0.1)'); g.addColorStop(1, 'rgba(12,4,0,0.85)'); pen.fillStyle = g; pen.fillRect(i * bw, 0, bw, h); }
}

// Brass let into the floor: the seal the bed stands on.
function drawSeal(pen, w) {
  const c = w / 2;
  pen.clearRect(0, 0, w, w);
  pen.strokeStyle = pen.fillStyle = '#FFFFFF';
  gallifreyan(pen, c, c, w * 0.33, '#FFFFFF', 4);
  for (const [r, t] of [[0.488, 0.007], [0.47, 0.0025], [0.405, 0.0025], [0.39, 0.006], [0.352, 0.002]]) { pen.lineWidth = w * t; ring(pen, c, c, w * r); }
  for (let k = 0; k < 120; k += 1) { const a = (k / 120) * TAU; pen.lineWidth = w * (k % 5 ? 0.0016 : 0.004); const r0 = k % 5 ? 0.45 : 0.43; pen.beginPath(); pen.moveTo(c + Math.cos(a) * w * r0, c + Math.sin(a) * w * r0); pen.lineTo(c + Math.cos(a) * w * 0.468, c + Math.sin(a) * w * 0.468); pen.stroke(); }
  for (let k = 0; k < 24; k += 1) { const a = ((k + 0.5) / 24) * TAU; gallifreyan(pen, c + Math.cos(a) * w * 0.4215, c + Math.sin(a) * w * 0.4215, w * 0.0125, '#FFFFFF', k + 2); }
}

// The ward clock's dial: opal glass, the hours in the round hand.
function drawDial(pen, w) {
  const c = w / 2;
  const g = pen.createRadialGradient(c, c, 0, c, c, c);
  g.addColorStop(0, '#FFF0CC'); g.addColorStop(0.7, '#F6D79C'); g.addColorStop(1, '#C08A48');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, w);
  pen.strokeStyle = '#20140A';
  for (const [r, t] of [[0.47, 0.006], [0.45, 0.003], [0.29, 0.003]]) { pen.lineWidth = w * t; ring(pen, c, c, w * r); }
  for (let k = 0; k < 60; k += 1) { const a = (k / 60) * TAU; pen.lineWidth = w * (k % 5 ? 0.0035 : 0.011); pen.beginPath(); pen.moveTo(c + Math.cos(a) * w * 0.45, c + Math.sin(a) * w * 0.45); pen.lineTo(c + Math.cos(a) * w * 0.47, c + Math.sin(a) * w * 0.47); pen.stroke(); }
  for (let k = 0; k < 12; k += 1) { const a = (k / 12) * TAU; for (const o of [0, 1.2]) gallifreyan(pen, c + Math.cos(a) * w * 0.37 + o, c + Math.sin(a) * w * 0.37, w * 0.058, '#20140A', k * 3 + 1); }
  gallifreyan(pen, c, c, w * 0.12, 'rgba(120,60,20,0.65)', 9);
}

// The great lamp's lenses: rings of ground glass round a white heart.
function drawLens(pen, w) {
  const c = w / 2;
  const g = pen.createRadialGradient(c, c, 0, c, c, c);
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.3, '#FFF4DC'); g.addColorStop(0.7, '#FFD79A'); g.addColorStop(1, '#A8642A');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, w);
  for (let k = 2; k < 12; k += 1) { pen.strokeStyle = k % 2 ? 'rgba(120,64,20,0.4)' : 'rgba(255,255,255,0.5)'; pen.lineWidth = w * 0.012; ring(pen, c, c, (k / 24) * w); }
}

// Old white enamel: yellowed in clouds, chipped to black iron where it has been knocked, rust run from the chips.
function drawEnamel(pen, w, h, what) {
  const c = what === 'colour';
  pen.fillStyle = c ? '#D8D0BC' : grey(0.6);
  pen.fillRect(0, 0, w, h);
  if (c) for (let k = 0; k < 46; k += 1) { const [x, y, r] = [hash(k * 3.1) * w, hash(k * 5.3) * h, w * (0.05 + 0.16 * hash(k * 7.1))]; const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, k % 2 ? 'rgba(140,112,66,0.14)' : 'rgba(255,252,240,0.16)'); g.addColorStop(1, 'rgba(200,190,160,0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let k = 0; k < 26; k += 1) {
    const [x, y, r] = [hash(k * 2.1) * w, hash(k * 3.3) * h, w * (0.002 + 0.013 * hash(k * 6.1) ** 4)];
    if (c && r > w * 0.005) { const g = pen.createLinearGradient(0, y, 0, y + h * 0.1); g.addColorStop(0, 'rgba(120,58,20,0.5)'); g.addColorStop(1, 'rgba(120,58,20,0)'); pen.fillStyle = g; pen.fillRect(x - r * 0.5, y, r, h * 0.1); }
    pen.fillStyle = c ? '#1E1812' : grey(0.2);
    pen.beginPath();
    for (let q = 0; q < 8; q += 1) { const a = (q / 8) * TAU; const e = r * (0.6 + 0.8 * hash(k * 7 + q)); pen.lineTo(x + Math.cos(a) * e, y + Math.sin(a) * e); }
    pen.fill();
  }
  if (c) for (let k = 0; k < 60; k += 1) { pen.strokeStyle = `rgba(90,72,44,${0.06 + 0.16 * hash(k)})`; pen.lineWidth = 1; const [x, y, a] = [hash(k * 8.1) * w, hash(k * 9.7) * h, hash(k * 3) * TAU]; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + Math.cos(a) * 34 * hash(k), y + Math.sin(a) * 34 * hash(k)); pen.stroke(); }
}

// Four old plates for the wall by the door: an eye cut through, a hand's bones, a fern, a head mapped out.
function drawPlates(pen, w, h) {
  const q = w / 4;
  for (let k = 0; k < 4; k += 1) {
    pen.save();
    pen.translate(k * q, 0);
    pen.beginPath(); pen.rect(0, 0, q, h); pen.clip();
    const g = pen.createRadialGradient(q / 2, h / 2, 0, q / 2, h / 2, h * 0.62);
    g.addColorStop(0, '#E8DBB8'); g.addColorStop(0.75, '#D2BC8C'); g.addColorStop(1, '#9A7A48');
    pen.fillStyle = g; pen.fillRect(0, 0, q, h);
    pen.strokeStyle = '#3A2412'; pen.lineCap = 'round'; pen.lineJoin = 'round';
    pen.lineWidth = 2; pen.strokeRect(q * 0.06, h * 0.045, q * 0.88, h * 0.91);
    const [x, y] = [q / 2, h * 0.46];
    const path = (wide, points, ink = '#3A2412') => { pen.strokeStyle = ink; pen.lineWidth = wide; pen.beginPath(); points.forEach(([a, b], i) => (i ? pen.lineTo(a, b) : pen.moveTo(a, b))); pen.stroke(); };
    if (k === 0) {
      const r = q * 0.29;
      for (const [f, ink] of [[1, '#E9D9B4'], [0.93, '#8E2A18'], [0.87, '#EBDDBC']]) { pen.fillStyle = ink; disc(pen, x, y, r * f); }
      pen.lineWidth = 2.5; pen.strokeStyle = '#3A2412'; ring(pen, x, y, r);
      pen.fillStyle = '#5A7A8A'; pen.beginPath(); pen.ellipse(x - r * 0.62, y, r * 0.16, r * 0.42, 0, 0, TAU); pen.fill(); pen.stroke();
      pen.beginPath(); pen.arc(x - r * 0.72, y, r * 0.5, Math.PI * 0.62, Math.PI * 1.38); pen.stroke();
      for (let i = 0; i < 26; i += 1) { const a = (hash(i) - 0.5) * 1.9; path(1, [[x + r, y], [x + r * 0.9 * Math.cos(a), y + r * 0.9 * Math.sin(a)]], 'rgba(130,30,18,0.7)'); }
      path(9, [[x + r * 0.98, y], [x + r * 1.42, y + r * 0.2]], '#C8A860'); path(1.5, [[x + r * 0.98, y - 5], [x + r * 1.44, y + r * 0.2 - 5]]); path(1.5, [[x + r * 0.96, y + 5], [x + r * 1.4, y + r * 0.2 + 5]]);
    } else if (k === 1) {
      const bone2 = (a, b, t) => { path(t + 2.6, [a, b]); path(t, [a, b], '#EFE3C4'); for (const p of [a, b]) { pen.fillStyle = '#EFE3C4'; disc(pen, ...p, t * 0.72); pen.strokeStyle = '#3A2412'; pen.lineWidth = 1.2; ring(pen, ...p, t * 0.74); } };
      for (let i = 0; i < 5; i += 1) { const a = -Math.PI / 2 + (i - 2.1) * 0.24 - (i === 0 ? 0.36 : 0); const long = [0.5, 0.86, 0.94, 0.86, 0.7][i] * h * 0.4; let p = [x + (i - 2.1) * q * 0.045, y + h * 0.2]; for (const f of i ? [0.42, 0.28, 0.18, 0.12] : [0.44, 0.34, 0.22]) { const n = [p[0] + Math.cos(a) * long * f * 0.92, p[1] + Math.sin(a) * long * f * 0.92]; bone2(p, n, 7.5 - f * 4); p = [p[0] + Math.cos(a) * long * f * 1.05, p[1] + Math.sin(a) * long * f * 1.05]; } }
      for (let i = 0; i < 8; i += 1) { pen.fillStyle = '#EFE3C4'; const p = [x + ((i % 4) - 1.5) * q * 0.062, y + h * (0.235 + 0.035 * Math.floor(i / 4))]; disc(pen, ...p, 7); pen.lineWidth = 1.4; ring(pen, ...p, 7); }
      for (const o of [-0.05, 0.06]) bone2([x + q * o, y + h * 0.31], [x + q * o * 0.9, y + h * 0.42], 8);
    } else if (k === 2) {
      path(3, Array.from({ length: 20 }, (_, i) => [x + Math.sin(i * 0.12) * 16, y + h * 0.33 - i * h * 0.037]), '#2E4A22');
      for (let i = 1; i < 19; i += 1) for (const s of [-1, 1]) { const [a, b] = [x + Math.sin(i * 0.12) * 16, y + h * 0.33 - i * h * 0.037]; const long = q * 0.34 * Math.sin((i / 20) * Math.PI) ** 0.7; for (let j = 0; j < 9; j += 1) { const f = j / 9; pen.fillStyle = `rgb(${50 + 20 * hash(i + j)},${84 + 24 * hash(i * 2 + j)},${40})`; pen.beginPath(); pen.ellipse(a + s * long * f, b - long * f * 0.36, 7 * (1 - f * 0.7), 3, s * (0.9 - f * 0.4), 0, TAU); pen.fill(); } }
    } else {
      pen.fillStyle = '#EADBB6'; pen.strokeStyle = '#3A2412'; pen.lineWidth = 2.5;
      pen.beginPath(); pen.moveTo(x - q * 0.02, y + h * 0.33); pen.lineTo(x - q * 0.04, y + h * 0.2); pen.bezierCurveTo(x - q * 0.2, y + h * 0.21, x - q * 0.24, y + h * 0.16, x - q * 0.23, y + h * 0.1); pen.lineTo(x - q * 0.3, y + h * 0.06); pen.lineTo(x - q * 0.24, y - h * 0.03); pen.bezierCurveTo(x - q * 0.3, y - h * 0.24, x + q * 0.02, y - h * 0.31, x + q * 0.2, y - h * 0.18); pen.bezierCurveTo(x + q * 0.34, y - h * 0.04, x + q * 0.24, y + h * 0.08, x + q * 0.2, y + h * 0.14); pen.lineTo(x + q * 0.24, y + h * 0.33); pen.closePath(); pen.fill(); pen.stroke();
      pen.save(); pen.clip();
      const tints = ['#B88A5A', '#8AA08A', '#C8A860', '#A86A5A', '#7A90A0', '#C0A080', '#98885A'];
      for (let i = 0; i < 11; i += 1) { const a = (i / 11) * TAU; pen.fillStyle = tints[i % 7]; pen.globalAlpha = 0.55; pen.beginPath(); pen.moveTo(x, y - h * 0.09); pen.arc(x, y - h * 0.09, h * (0.13 + 0.03 * (i % 3)), a, a + TAU / 11); pen.fill(); pen.globalAlpha = 1; pen.lineWidth = 1.4; pen.stroke(); }
      pen.restore();
    }
    for (let i = 0; i < 3; i += 1) gallifreyan(pen, q * (0.3 + 0.2 * i), h * 0.89, q * 0.045, '#3A2412', k * 5 + i + 1);
    for (let i = 0; i < 5; i += 1) { const [a, b] = [q * (0.12 + 0.76 * hash(k * 9 + i)), h * (0.1 + 0.68 * hash(k * 7 + i * 3))]; gallifreyan(pen, a, b, q * 0.022, 'rgba(58,36,18,0.75)', i + k); }
    pen.restore();
  }
}

// The scanner's shell: cream enamel in riveted plates, a line of the ship's writing engraved round it,
// chipped to the iron at its seams and yellowed in its corners. It runs round the arch and along it.
function drawShell(pen, w, h, what) {
  const c = what === 'colour';
  pen.fillStyle = c ? '#D2C8B0' : grey(0.6);
  pen.fillRect(0, 0, w, h);
  if (c) for (let k = 0; k < 60; k += 1) { const [x, y, r] = [hash(k * 3.1) * w, hash(k * 5.3) * h, w * (0.04 + 0.12 * hash(k * 7.1))]; const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, k % 2 ? 'rgba(150,120,70,0.16)' : 'rgba(255,250,232,0.16)'); g.addColorStop(1, 'rgba(200,190,160,0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, 2 * r, 2 * r); }
  // The plates' seams, across the arch and along its shoulders.
  for (const y of [0, 0.5]) { pen.fillStyle = c ? '#3A2E1E' : grey(0.05); pen.fillRect(0, y * h, w, h * 0.009); if (c) { const g = pen.createLinearGradient(0, y * h, 0, y * h + h * 0.06); g.addColorStop(0, 'rgba(70,50,24,0.5)'); g.addColorStop(1, 'rgba(70,50,24,0)'); pen.fillStyle = g; pen.fillRect(0, y * h, w, h * 0.06); } }
  for (const x of [0.2, 0.72]) { pen.fillStyle = c ? '#4A3C28' : grey(0.12); pen.fillRect(x * w, 0, w * 0.007, h); }
  for (const y of [0.03, 0.47, 0.53, 0.97]) for (let k = 0; k < 14; k += 1) { const x = ((k + 0.5) / 14) * w; pen.fillStyle = c ? '#8A6430' : grey(0.95); disc(pen, x, y * h, w * 0.0085); if (c) { pen.fillStyle = '#E8C888'; disc(pen, x - w * 0.002, y * h - w * 0.002, w * 0.004); } }
  // The writing, in the middle of its outer face.
  for (let k = 0; k < 4; k += 1) for (const o of c ? [0] : [0, 1]) gallifreyan(pen, w * 0.46 + o, h * (0.125 + k * 0.25), w * 0.085, c ? 'rgba(74,52,24,0.9)' : grey(0.2), k * 3 + 2);
  for (const x of [0.345, 0.575]) { pen.fillStyle = c ? 'rgba(90,64,30,0.8)' : grey(0.25); pen.fillRect(x * w, 0, w * 0.004, h); }
  // Chips and scratches.
  for (let k = 0; k < 46; k += 1) { const near = k % 3; const [x, y] = [near === 2 ? (hash(k * 2.1) > 0.5 ? 0.2 : 0.725) * w + (hash(k * 9) - 0.5) * 12 : hash(k * 2.1) * w, near === 2 ? hash(k * 3.3) * h : (near ? 0.5 : 0.006) * h + (hash(k * 4.7) - 0.4) * h * 0.03]; const r = w * (0.002 + 0.008 * hash(k * 6.1) ** 3); pen.fillStyle = c ? '#2A2018' : grey(0.25); pen.beginPath(); for (let q = 0; q < 7; q += 1) { const a = (q / 7) * TAU; const e = r * (0.6 + 0.8 * hash(k * 7 + q)); pen.lineTo(x + Math.cos(a) * e, y + Math.sin(a) * e); } pen.fill(); }
  if (c) for (let k = 0; k < 50; k += 1) { pen.strokeStyle = `rgba(90,70,40,${0.08 + 0.2 * hash(k)})`; pen.lineWidth = 1; const [x, y, a] = [hash(k * 8.1) * w, hash(k * 9.7) * h, hash(k * 3) * TAU]; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + Math.cos(a) * 30 * hash(k), y + Math.sin(a) * 30 * hash(k)); pen.stroke(); }
}

// Ticking, striped both ways about its seams.
const ticking = cloth('#D9CFB8', [['#34507A', 9, 0.02], ['#34507A', 9, 0.008, 0.44]]);
// A dressing gown's stripes.
const gown = cloth('#5A2A22', [['#C8A060', 7, 0.012], ['#1E1A2C', 7, 0.03, 0.55], ['#8A4A34', 14, 0.012, 0.2]]);

// The chart by the dispensary: a chest opened on old linen, its ribs, its two hearts and the
// vessels between, with notes in the round hand.
function drawAnatomy(pen, w, h) {
  const g = pen.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h / 2, h * 0.62);
  g.addColorStop(0, '#EFE3C6'); g.addColorStop(0.75, '#DCC79C'); g.addColorStop(1, '#A88A58');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  const [x, y] = [w / 2, h * 0.42];
  const line = (ink, wide, path) => { pen.strokeStyle = ink; pen.lineWidth = wide * (w / 384); pen.lineCap = 'round'; pen.beginPath(); path(); pen.stroke(); };
  // The figure: head, neck, shoulders and the trunk down to the hips.
  const half = (s) => { pen.moveTo(x, h * 0.06); pen.bezierCurveTo(x + s * w * 0.12, h * 0.06, x + s * w * 0.11, h * 0.19, x + s * w * 0.055, h * 0.205); pen.lineTo(x + s * w * 0.06, h * 0.245); pen.bezierCurveTo(x + s * w * 0.2, h * 0.265, x + s * w * 0.3, h * 0.27, x + s * w * 0.33, h * 0.36); pen.lineTo(x + s * w * 0.37, h * 0.6); pen.moveTo(x + s * w * 0.255, h * 0.4); pen.bezierCurveTo(x + s * w * 0.25, h * 0.52, x + s * w * 0.18, h * 0.6, x + s * w * 0.23, h * 0.74); };
  for (const s of [-1, 1]) { line('rgba(70,40,24,0.9)', 3, () => half(s)); line('rgba(190,120,80,0.25)', 11, () => half(s)); }
  // The collar bones, the breastbone and nine pairs of ribs.
  for (const s of [-1, 1]) line('rgba(110,80,50,0.8)', 4, () => { pen.moveTo(x + s * w * 0.02, h * 0.285); pen.quadraticCurveTo(x + s * w * 0.12, h * 0.265, x + s * w * 0.23, h * 0.29); });
  line('rgba(120,92,60,0.7)', 7, () => { pen.moveTo(x, h * 0.29); pen.lineTo(x, h * 0.5); });
  for (let k = 0; k < 9; k += 1) for (const s of [-1, 1]) line(`rgba(120,92,60,${0.62 - k * 0.03})`, 3.4, () => { const t = h * (0.3 + k * 0.03); const wide = w * (0.13 + 0.09 * Math.sin((k / 9) * 2.4)); pen.moveTo(x + s * w * 0.015, t + h * 0.012); pen.bezierCurveTo(x + s * wide * 0.8, t - h * 0.02, x + s * wide * 1.25, t + h * 0.02, x + s * wide, t + h * 0.052); });
  // The vessels, a red and a blue, from each heart up to the neck, across, and down.
  const hearts = [[-0.105, 0.4], [0.105, 0.4]];
  for (const [i, ink] of [[0, '#A81E1A'], [1, '#2A4A8A']]) for (const [hx, hy] of hearts) {
    const [px, py] = [x + hx * w + (i ? 7 : -5), h * hy];
    line(ink, 5, () => { pen.moveTo(px, py - h * 0.03); pen.bezierCurveTo(px, h * 0.31, x + (i ? 6 : -6), h * 0.35, x + (i ? 6 : -6), h * 0.21); });
    line(ink, 3.4, () => { pen.moveTo(px, py - h * 0.035); pen.bezierCurveTo(px, h * 0.29, px + Math.sign(hx) * w * 0.1, h * 0.29, x + Math.sign(hx) * w * 0.32, h * 0.42); pen.lineTo(x + Math.sign(hx) * w * 0.35, h * 0.58); });
    line(ink, 4, () => { pen.moveTo(px, py + h * 0.03); pen.bezierCurveTo(px, h * 0.52, x + (i ? 5 : -5), h * 0.5, x + (i ? 5 : -5), h * 0.62); pen.lineTo(x + Math.sign(hx) * w * 0.1 + i * 5, h * 0.75); });
  }
  for (const [hx, hy] of hearts) {
    const [px, py, s] = [x + hx * w, h * hy, h * 0.052];
    const m = Math.sign(hx);
    pen.save();
    pen.translate(px, py);
    pen.rotate(-m * 0.3);
    const red = pen.createRadialGradient(-s * 0.3, -s * 0.3, 0, 0, 0, s * 1.3);
    red.addColorStop(0, '#EA6A50'); red.addColorStop(0.5, '#B8241C'); red.addColorStop(1, '#5A0E10');
    pen.fillStyle = red;
    pen.beginPath(); pen.moveTo(0, s * 1.1); pen.bezierCurveTo(-s * 1.4, s * 0.1, -s * 0.9, -s * 1.1, 0, -s * 0.5); pen.bezierCurveTo(s * 0.9, -s * 1.1, s * 1.4, s * 0.1, 0, s * 1.1); pen.fill();
    pen.strokeStyle = 'rgba(60,8,8,0.9)'; pen.lineWidth = 1.5; pen.stroke();
    pen.strokeStyle = 'rgba(255,190,160,0.6)'; pen.beginPath(); pen.moveTo(-s * 0.1, -s * 0.4); pen.quadraticCurveTo(-s * 0.4, s * 0.2, 0, s * 0.8); pen.stroke();
    pen.restore();
    line('rgba(60,34,20,0.7)', 1.2, () => { pen.moveTo(px + m * s * 0.8, py + s * 0.2); pen.lineTo(x + m * w * 0.4, py + h * 0.02); });
    gallifreyan(pen, x + m * w * 0.42, py + h * 0.02, w * 0.045, 'rgba(120,34,20,0.9)', m > 0 ? 3 : 6);
  }
  for (const [px, py, r, k] of [[0.12, 0.12, 0.075, 2], [0.88, 0.13, 0.06, 5], [0.5, 0.875, 0.1, 7], [0.15, 0.85, 0.055, 9], [0.85, 0.85, 0.055, 4]]) gallifreyan(pen, w * px, h * py, w * r, 'rgba(70,40,24,0.85)', k);
  pen.strokeStyle = 'rgba(70,40,24,0.75)';
  pen.lineWidth = 2.4;
  pen.strokeRect(w * 0.03, h * 0.02, w * 0.94, h * 0.96);
}

// The sight chart: rounds of writing, smaller row by row.
function drawSight(pen, w, h) {
  const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, h * 0.6);
  g.addColorStop(0, '#FFFBEA'); g.addColorStop(1, '#E8D8A8');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  let y = h * 0.2;
  [1, 2, 3, 4, 5, 6].forEach((many, row) => { const r = w * [0.24, 0.135, 0.09, 0.062, 0.045, 0.033][row]; for (let i = 0; i < many; i += 1) for (const o of [0, 1, 2]) gallifreyan(pen, w * (0.5 + (i - (many - 1) / 2) * (0.76 / Math.max(3.1, many))) + (o % 2) * 1.2, y + (o > 1 ? 1.2 : 0), r, '#17120E', row * 3 + i + 1); y += r + w * [0, 0.2, 0.14, 0.105, 0.08, 0.06][Math.min(5, row + 1)] + w * 0.012; });
  pen.fillStyle = '#B02A1C';
  pen.fillRect(w * 0.12, h * 0.955, w * 0.76, h * 0.008);
}

// Red wool, felted, with two cream bands near an end.
function drawWool(pen, w, h, what) {
  pen.fillStyle = what === 'colour' ? '#5C1712' : grey(0.45);
  pen.fillRect(0, 0, w, h);
  if (what === 'colour') for (const [x, t] of [[0.72, 0.07], [0.84, 0.03]]) { pen.fillStyle = '#E8D8B4'; pen.fillRect(w * x, 0, w * t, h); }
  for (let k = 0; k < 1500; k += 1) { pen.strokeStyle = what === 'colour' ? (k % 2 ? 'rgba(255,200,170,0.09)' : 'rgba(30,0,0,0.13)') : k % 2 ? 'rgba(220,220,220,0.35)' : 'rgba(30,30,30,0.35)'; pen.lineWidth = 1; const [x, y, a] = [hash(k * 1.9) * w, hash(k * 2.9) * h, hash(k) * TAU]; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); pen.stroke(); }
}

///////////////
// The screen
///////////////

// Two hearts, a beat apart, run across a green tube behind their own writing point.
const screenMaterial = () => new THREE.ShaderMaterial({
  uniforms: { time: { value: 0 } },
  vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float time; varying vec2 vAt;
    float bump(float x, float at, float wide) { float d = (x - at) / wide; return exp(-d * d); }
    float beat(float t) { float p = fract(t); return 0.12 * bump(p, 0.2, 0.03) - 0.16 * bump(p, 0.285, 0.011) + 1.0 * bump(p, 0.31, 0.013) - 0.3 * bump(p, 0.34, 0.013) + 0.24 * bump(p, 0.52, 0.045); }
    float trace(vec2 q, float base, float shift, float high) {
      float t = q.x * 2.4 + shift;
      float y = base + high * beat(t);
      float s = high * (beat(t + 0.004) - beat(t - 0.004)) / 0.008 * 2.4;
      return abs(q.y - y) / sqrt(1.0 + s * s * 0.45);
    }
    void main() {
      vec2 c = (vAt - 0.5) * 2.0;
      c *= 1.0 + 0.05 * dot(c, c);
      vec2 q = c * 0.5 + 0.5;
      float head = fract(time * 0.22);
      float turn = floor(time * 0.22) - step(head, q.x);
      float age = fract(head - q.x);
      float seen = smoothstep(0.0, 0.05, 1.0 - age) * exp(-age * 1.5);
      vec3 got = vec3(0.004, 0.03, 0.026);
      vec2 g = abs(fract(q * vec2(16.0, 10.0)) - 0.5);
      got += vec3(0.01, 0.1, 0.075) * smoothstep(0.47, 0.5, max(g.x, g.y));
      float a = trace(q, 0.63, turn * 0.37, 0.24);
      float b = trace(q, 0.24, turn * 0.37 + 0.45, 0.2);
      got += vec3(0.25, 1.5, 0.75) * (smoothstep(0.012, 0.003, a) + 0.3 * exp(-a * 42.0)) * seen;
      got += vec3(1.6, 0.85, 0.2) * (smoothstep(0.012, 0.003, b) + 0.3 * exp(-b * 42.0)) * seen;
      got += vec3(0.5, 1.3, 0.9) * exp(-abs(q.x - head) * 160.0) * 0.4;
      vec2 r = (q - vec2(0.9, 0.88)) * vec2(1.6, 1.0);
      float p = 0.045 + 0.012 * beat(time * 1.1);
      got += vec3(1.5, 0.35, 0.2) * smoothstep(0.008, 0.0, abs(length(r) - p));
      got += vec3(1.5, 0.35, 0.2) * smoothstep(0.008, 0.0, abs(length(r - vec2(0.0, -0.13)) - 0.045 - 0.012 * beat(time * 1.1 + 0.45)));
      got *= 0.86 + 0.14 * sin(vAt.y * 520.0);
      got *= 1.0 - 0.5 * dot(c, c) * 0.5;
      got += vec3(0.05, 0.07, 0.07) * smoothstep(0.7, 0.0, length(c - vec2(-0.55, 0.6)));
      gl_FragColor = vec4(got * 1.5, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

///////////////
// Bottles
///////////////

// Seven shapes of bottle, each its outline [share of its width, share of its height], how wide it is for
// its height, and how high it may be filled.
const SHAPES = [
  { r: 0.36, fill: 0.5, p: [[0.9, 0], [1, 0.03], [0.96, 0.1], [0.3, 0.64], [0.25, 0.72], [0.25, 0.92], [0.38, 0.95]] },     // a cone
  { r: 0.42, fill: 0.46, p: [[0.42, 0], [0.8, 0.07], [1, 0.27], [0.8, 0.49], [0.3, 0.62], [0.24, 0.92], [0.36, 0.95]] },    // a round flask
  { r: 0.23, fill: 0.72, p: [[0.92, 0], [1, 0.03], [1, 0.74], [0.8, 0.83], [0.5, 0.87], [0.5, 0.94], [0.64, 0.96]] },       // a tall jar
  { r: 0.33, fill: 0.56, p: [[0.92, 0], [1, 0.04], [1, 0.58], [0.72, 0.69], [0.36, 0.74], [0.32, 0.91], [0.5, 0.95]] },     // a shouldered bottle
  { r: 0.36, fill: 0.36, p: [[0.62, 0], [1, 0.14], [0.94, 0.27], [0.4, 0.43], [0.64, 0.55], [0.26, 0.74], [0.32, 0.95]] },  // a gourd
  { r: 0.42, fill: 0.68, p: [[0.92, 0], [1, 0.04], [1, 0.72], [0.9, 0.8], [0.8, 0.84], [0.8, 0.9], [0.9, 0.93]] },          // a wide jar
  { r: 0.32, fill: 0.6, p: [[0.6, 0], [0.62, 0.03], [0.16, 0.12], [0.7, 0.24], [1, 0.42], [0.96, 0.7], [0.7, 0.92]] },      // a goblet jar
];
const INKS = ['#0A7A50', '#C8580A', '#8E0A14', '#1840B0', '#C88C0C', '#4A1478', '#2C7414', '#8A3A08', '#0C6A8C', '#7A2E06', '#6A8A0C', '#0C2A78'];

// Every bottle of one shape is one drawing repeated: its glass with what it holds, and its stopper.
function cellar(room, m) {
  const kept = SHAPES.map(() => []);
  const sides = LOW ? 6 : 19;
  const spin = new THREE.Object3D();
  return {
    put(at, high, k, { shape = Math.floor(hash(k * 7.3) * SHAPES.length), ink = Math.floor(hash(k * 3.9) * INKS.length) } = {}) { kept[shape % SHAPES.length].push([at, high, k, ink]); return SHAPES[shape % SHAPES.length].r * high * 0.5; },
    done() {
      kept.forEach((all, i) => {
        if (!all.length) return;
        const { r, fill, p } = SHAPES[i];
        const wide = r / 2;
        const top = p.at(-1)[0] * wide;
        const bare = (g) => g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
        const body = lathe([[0, 0], ...p.map(([a, b]) => [a * wide, b])], sides, 0.02);
        body.setAttribute('level', new THREE.BufferAttribute(new Float32Array(body.attributes.position.count).fill(fill), 1));
        const parts = [[m.flask, body], [i % 2 ? m.cork : m.stopper, i % 2 ? lathe([[top * 0.8, 0.9], [top * 0.98, 1], [0, 1.005]], 6) : lathe([[top * 0.7, 0.95], [top * 1.1, 0.99], [top * 0.8, 1.05], [0, 1.07]], 6, 0.002)]];
        for (const [material, shape] of parts) {
          const mesh = new THREE.InstancedMesh(bare(shape), material, all.length);
          all.forEach(([at, high, k, ink], n) => {
            spin.position.set(...at);
            spin.rotation.set(0, hash(k) * TAU, 0);
            spin.scale.set(high * (0.92 + 0.16 * hash(k * 2.3)), high, high * (0.92 + 0.16 * hash(k * 2.3)));
            spin.updateMatrix();
            mesh.setMatrixAt(n, spin.matrix);
            if (material === m.flask) mesh.setColorAt(n, new THREE.Color(INKS[ink]).multiplyScalar(0.8 + 0.5 * hash(k * 5.7)));
          });
          mesh.frustumCulled = false;
          mesh.renderOrder = material === m.flask ? 1 : material === m.glass ? 2 : 0;
          room.add(mesh);
        }
      });
    },
  };
}

export function build(ctx) {
  const { room, tall, mats } = ctx;
  room.userData.closet = true;
  const { w: dw, t: dt } = ctx.c;

  ///////////////
  // Light
  ///////////////
  const headZ = -BED.head;
  const px = (n) => (LOW ? n / 2 : n);
  const backs = [canvasTex(px(1280), px(448), (pen, w, h) => drawBacks(pen, w, h, 5, 3, 1)), canvasTex(px(1280), px(512), (pen, w, h) => drawBacks(pen, w, h, 5, 4, 5))];
  const shelfLight = canvasTex(256, 128, (pen, w, h) => {
    pen.fillStyle = '#050302';
    pen.fillRect(0, 0, w, h);
    const Y = (y) => h * (1 - y / 5);
    for (const [y0, y1, map] of [[1.0, 2.38, backs[0]], [2.75, 4.72, backs[1]]]) if (map.image?.width) pen.drawImage(map.image, 0, Y(y1), w, Y(y0) - Y(y1));
  });
  const light = night(ctx, {
    low: [LEFT, 0, -BACK], high: [RIGHT, 7, -FRONT],
    sky: '#0E1626', bounce: '#0B0A0C',
    lamps: [
      { at: [BED.x, 2.5, -4.5], color: '#FFD9A0', power: 15, range: 7, size: 0.4, aim: [0, -1, 0], cone: [50, 33] },          // the great lamp over the bed
      { at: [-7.35, 1.75, -1.9], run: [0, 0, -5], color: '#FF9438', power: 0.9, range: 3.8, size: 0.25 },                         // the dispensary below
      { at: [-7.3, 3.9, -1.3], run: [0, 0, -5.4], color: '#FF9438', power: 0.85, range: 4.2, size: 0.3 },                         // and above
      { at: [WINDOW.x, 3.1, -7.0], color: '#5484E0', power: 5, range: 8.5, size: 0.9 },                                       // the sky and the Earth
      { at: [0.72, 1.16, -6.92], color: '#FFB260', power: 1.2, range: 3.2, size: 0.1 },                                        // the lamp by the bay's bed
      { at: [1.62, 1.86, -1.75], run: [0, 0, -1.0], color: '#FFD9A8', power: 0.95, range: 3.4, size: 0.09 },                     // the globes over the trough
      { at: [BED.x, 1.0, -4.5], color: '#2EE6D0', power: 0.55, range: 1.6, size: 0.05 },                                        // the scanner, wherever it is
      { at: [TANK.x, 0.8, -TANK.d], run: [0, 1.3, 0], color: '#36E0A0', power: 0.75, range: 3.2, size: 0.4 },                   // the tank
    ],
    boxes: [
      [[BED.x - 0.5, 0.36, headZ + 0.02], [BED.x + 0.5, 0.7, headZ + BED.long]],
      [[-1.24, 0.78, -3.25], [-0.6, 0.86, -2.85]],
      [[-5.5, 0.42, -3.87], [-4.95, 0.95, -3.37]],
      [[BAY.x - 0.45, 0.35, -BAY.head], [BAY.x + 0.45, 0.66, -BAY.head + BAY.long]],
      [[TANK.x - 0.42, 0, -TANK.d - 0.42], [TANK.x + 0.42, 2.6, -TANK.d + 0.42]],
    ],
    window: { x: WINDOW.x, at: [WINDOW.x - WINDOW.half, WINDOW.sill], wide: 2 * WINDOW.half, high: HIGH, z: -BACK, way: [0.72, 0.9, -1], tint: '#86AAF0', power: 2.6, shine: 1.3, map: canvasTex(256, 384, drawLights), pane: canvasTex(128, 192, drawPane) },
    shelves: { x: -7.7, d: 2, long: 5, high: 5, map: shelfLight, shine: 0.8 },
  });
  // What the metal mirrors, seen from the ward's middle.
  const seen = mirrored(ctx, (x, y, z) => {
    const k = 0.5 + 0.5 * y;
    const got = [mix(0.012, 0.05, k), mix(0.012, 0.055, k), mix(0.012, 0.07, k)];
    const add = (d, tint) => { for (let i = 0; i < 3; i += 1) got[i] += d * tint[i]; };
    if (z < 0) { const [u, v] = [x / -z, y / -z]; if (Math.abs(u) < 0.45 && v > -0.16 && v < 1.0 - 1.1 * u * u && Math.abs(Math.abs(u) - 0.15) > 0.014 && Math.abs(v - 0.2) > 0.012 && Math.abs(v - 0.5) > 0.012) add(1, v < 0 ? [0.8, 0.9, 1.1] : [0.32, 0.5, 0.95]); }
    if (x < 0) { const [u, v] = [z / -x, y / -x]; if (Math.abs(u) < 0.6 && ((v > -0.14 && v < 0.12) || (v > 0.18 && v < 0.55))) add(0.4 + 0.6 * ((v * 9.3) % 1 + 1) % 1, [1.5, 0.75, 0.24]); }
    const d = (lx, ly, lz) => 1 - (x * lx + y * ly + z * lz) / Math.hypot(lx, ly, lz);
    add(9 * Math.exp(-Math.max(0, d(0.05, 1, -0.1)) / 0.045), [1, 0.82, 0.55]);
    add(5 * Math.exp(-Math.max(0, d(1, 0.1, 0.35)) / 0.012), [1, 0.72, 0.4]);
    add(1.2 * Math.exp(-(((y - 0.02) / 0.05) ** 2)), [0.1, 0.08, 0.06]);
    return got;
  });
  const own = (material, wear = 0.3, shines = 0) => {
    if (shines && seen) { material.envMap = seen; material.envMapIntensity = shines; }
    material.vertexColors = true;
    return light(material, wear);
  };
  const plain = (color, rough, metal = 0, wear = 0.3, shines = metal > 0.4 ? 1 : 0.25, side = THREE.FrontSide) => own(std(color, { rough, metal: LOW ? metal * 0.35 : metal, flat: false, side }), wear, shines);

  ///////////////
  // What things are made of
  ///////////////
  // Two walls of the same bricks, bottle green below and cream above, and the vault's.
  const [cols, rows, per] = [8, 16, [1.28, 1.28]];
  const bricks = relief({ size: [640, 640], cols, rows, shift: 0.5, per, edge: 0.2, steep: 1.05, tilt: 0.075, wave: 0.035, rough: 0.1 });
  const tiled = (ink, grout, wear, how = {}) => {
    const material = new THREE.MeshStandardMaterial({ roughness: LOW ? 0.25 : 1, metalness: 0 });
    material.map = glaze({ size: [896, 896], cols, rows, shift: 0.5, per, grout, ink, pool: 0.07, ...how });
    material.normalMap = bricks.normal;
    material.roughnessMap = bricks.gloss;
    return own(material, wear);
  };
  const slabs = relief({ size: [384, 384], cols: 4, rows: 4, gap: 0.006, edge: 0.018, tilt: 0.012, wave: 0.004, steep: 0.5, rough: 0.13, per: [2, 2] });
  const stone = new THREE.MeshStandardMaterial({ roughness: LOW ? 0.3 : 1, metalness: 0 });
  stone.map = canvasTex(px(1024), px(1024), (pen, w) => {
    const s = w / 4;
    for (let j = 0; j < 4; j += 1) for (let i = 0; i < 4; i += 1) {
      const k = i + j * 4;
      const dark = (i + j) % 2;
      pen.save();
      pen.beginPath(); pen.rect(i * s, j * s, s, s); pen.clip();
      pen.fillStyle = dark ? `hsl(${156 + 10 * hash(k)},26%,${11 + 4 * hash(k * 3)}%)` : `hsl(${44 + 10 * hash(k)},12%,${47 + 8 * hash(k * 3)}%)`;
      pen.fillRect(i * s, j * s, s, s);
      for (let v = 0; v < 34; v += 1) {
        let [x, y, a] = [(i + hash(k * 7 + v)) * s, (j + hash(k * 11 + v * 3)) * s, hash(k * 5) * TAU + (hash(v * 3 + k) - 0.5)];
        pen.strokeStyle = dark ? `rgba(${v % 3 ? '130,170,146' : '4,14,10'},${0.05 + 0.3 * hash(v + k * 2) ** 2})` : `rgba(${v % 3 ? '92,84,66' : '250,244,226'},${0.05 + 0.3 * hash(v + k * 2) ** 2})`;
        pen.lineWidth = (0.5 + 7 * hash(v * 5 + k) ** 4) * (w / 1024);
        pen.beginPath();
        for (let q = 0; q < 14; q += 1) { pen.lineTo(x, y); a += (hash(v * 13 + q + k) - 0.5) * 0.9; x += Math.cos(a) * s * 0.07; y += Math.sin(a) * s * 0.07; }
        pen.stroke();
      }
      pen.restore();
      pen.strokeStyle = '#2A2016';
      pen.lineWidth = 2 * (w / 1024);
      pen.strokeRect(i * s, j * s, s, s);
    }
    // Years of beds wheeled over it.
    for (let k = 0; k < 90; k += 1) { pen.strokeStyle = k % 2 ? 'rgba(255,250,235,0.07)' : 'rgba(10,8,4,0.12)'; pen.lineWidth = 1 + 2 * hash(k); const [x, y, a, l] = [hash(k * 1.9) * w, hash(k * 2.9) * w, hash(k * 3.1) * TAU, 30 + 160 * hash(k * 4.7)]; pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 8, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); pen.stroke(); }
  });
  stone.map.wrapS = stone.map.wrapT = THREE.RepeatWrapping;
  stone.map.repeat.set(0.5, 0.5);
  for (const map of [stone.map, slabs.normal, slabs.gloss]) if (map) map.rotation = Math.PI / 4;      // laid cornerwise
  stone.map.anisotropy = 8;
  stone.normalMap = slabs.normal;
  stone.roughnessMap = slabs.gloss;

  const m = {
    floor: own(stone, 0.55),
    green: tiled((k) => [158 + 12 * hash(k * 1.7), 48 + 14 * hash(k * 2.9), 19 + 10 * hash(k * 4.3)], '#0B1410', 0.35, { pool: 0.25 }),
    cream: tiled((k) => [48 + 12 * hash(k * 1.7), 11 + 8 * hash(k * 2.9), 63 + 13 * hash(k * 4.3)], '#322E28', 0.45),
    vault: tiled((k) => ([44 + 10 * hash(k * 2.7), 15 + 8 * hash(k * 1.9), 52 + 14 * hash(k * 5.3)]), '#262420', 0.5),
    trim: plain('#0E3A2C', 0.12, 0, 0.3, 0.5),
    brass: plain('#C08C3C', 0.24, 0.95, 0.5, 1.2),
    old: plain('#7A5224', 0.4, 0.9, 0.7, 1),
    chrome: plain('#D4D8DA', 0.1, 1, 0.15, 1.5),
    steel: plain('#A4ACB0', 0.3, 0.95, 0.4, 1.1),
    shell: own(skin(drawShell, { size: [768, 768], relief: [512, 512], per: [0.8, 0.8], rough: 0.16, strength: 1.6, side: THREE.DoubleSide }), 0.35, 0.6),
    gauge: own(std('#FFFFFF', { rough: 0.25, flat: false }), 0.1, 0.3),
    enamel: own(skin(drawEnamel, { size: [512, 512], relief: [256, 256], per: [0.9, 0.9], rough: 0.14, strength: 1.4, side: THREE.DoubleSide }), 0.3, 0.5),
    clay: plain('#E2DCCB', 0.08, 0, 0.3, 0.6, THREE.DoubleSide),
    paint: plain('#1E4A3A', 0.2, 0, 0.5, 0.5),
    marble: plain('#CFC6B2', 0.12, 0, 0.5, 0.5),
    walnut: own(skin(drawWalnut, { size: [384, 384], per: [0.7, 0.7], rough: 0.32, strength: 1.2, bump: 0.5 }), 0.4, 0.4),
    linen: own(skin(cloth('#CDC6B4'), { size: [256, 256], relief: [256, 256], per: [0.6, 0.6], rough: 0.92, strength: 2, side: THREE.DoubleSide }), 0.12, 0.4),
    pillow: own(skin(cloth('#D2CBB9', [['#4E7A68', 1, 0.012, 0.05], ['#4E7A68', 1, 0.012, 0.938]]), { size: [256, 256], per: [1, 1], rough: 0.92, strength: 2.2 }), 0.1, 0.4),
    spread: own(skin(cloth('#5C8A76', [['#C9C2AC', 6, 0.02]]), { size: [256, 256], relief: [256, 256], per: [0.6, 0.6], rough: 0.9, strength: 1.8, side: THREE.DoubleSide }), 0.15, 0.4),
    curtain: own(skin(cloth('#B9B49E', [['#5E8A76', 5, 0.05], ['#5E8A76', 5, 0.012, 0.4]]), { size: [256, 128], per: [0.6, 0.6], rough: 0.9, strength: 1, side: THREE.DoubleSide }), 0.25, 0.4),
    ticking: own(skin(ticking, { size: [256, 128], per: [0.6, 0.6], rough: 0.92, strength: 1, side: THREE.DoubleSide }), 0.3, 0.4),
    gown: own(skin(gown, { size: [256, 128], per: [0.5, 0.5], rough: 0.85, strength: 1, side: THREE.DoubleSide }), 0.1, 0.4),
    wool: own(skin(drawWool, { size: [384, 384], relief: [256, 256], per: [1, 1], rough: 0.98, strength: 2.5, side: THREE.DoubleSide }), 0.1, 0.4),
    cane: own(skin((pen, w, h, what) => { const c = what === 'colour'; pen.fillStyle = c ? '#3A2614' : grey(0.1); pen.fillRect(0, 0, w, h); for (let k = 0; k < 8; k += 1) for (const q of [0, 1]) for (let i = -1; i < 9; i += 1) { if ((i + k + q + 2) % 2) continue; pen.fillStyle = c ? `hsl(36,48%,${38 + 14 * hash(k * 3 + ((i + 8) % 8) + q * 9)}%)` : grey(0.8); if (q) pen.fillRect((k + 0.12) * (w / 8), i * (h / 8) - 3, w / 8 * 0.76, h / 8 + 6); else pen.fillRect(i * (w / 8) - 3, (k + 0.12) * (h / 8), w / 8 + 6, h / 8 * 0.76); } }, { size: [128, 128], relief: [128, 128], per: [0.16, 0.16], rough: 0.6, strength: 2, side: THREE.DoubleSide }), 0.5),
    glass: own(clear(std('#9CC4BC', { rough: 0.06, flat: false, opacity: 0.22 })), 0, 1),
    pane: own(clear(std('#A8C0BC', { rough: 0.05, flat: false, opacity: 0.04 })), 0.1, 0.7),
    flask: own(filled(std('#FFFFFF', { rough: 0.07, flat: false })), 0, 0.9),
    cork: plain('#7E5830', 0.9, 0, 0.3, 0),
    rubber: plain('#141312', 0.45, 0, 0.4, 0.2),
    hose: plain('#5E1E14', 0.45, 0, 0.3, 0.2),
    leather: plain('#3A1C10', 0.42, 0, 0.6, 0.3, THREE.DoubleSide),
    dark: plain('#0C0A08', 0.8, 0, 0, 0, THREE.DoubleSide),
    paper: plain('#EADFBE', 0.9, 0, 0.3, 0.4, THREE.DoubleSide),
    fruit: own(std('#E06A08', { rough: 0.45, flat: false, emissive: '#2A0C00' }), 0.1, 0.2),
  };
  m.stopper = m.glass;
  m.gauge.map = canvasTex(128, 128, (pen, w) => { const q = w / 2; pen.fillStyle = '#E8DEC4'; pen.fillRect(0, 0, w, w); pen.strokeStyle = '#1A120A'; pen.lineWidth = 2; ring(pen, q, q, w * 0.46); for (let k = 0; k <= 20; k += 1) { const a = Math.PI * (0.75 + (k / 20) * 1.5); pen.lineWidth = k % 5 ? 1.5 : 4; pen.strokeStyle = k > 16 ? '#9A1C10' : '#1A120A'; pen.beginPath(); pen.moveTo(q + Math.cos(a) * w * (k % 5 ? 0.37 : 0.32), q + Math.sin(a) * w * (k % 5 ? 0.37 : 0.32)); pen.lineTo(q + Math.cos(a) * w * 0.43, q + Math.sin(a) * w * 0.43); pen.stroke(); } gallifreyan(pen, q, q * 1.45, w * 0.1, '#1A120A', 3); });
  m.walnut.color.set('#A58E74');
  if (m.wool.normalScale) m.wool.normalScale.set(0.35, 0.35);
  const bone = copied(mats.coral);
  bone.color.setRGB(2.3, 2.5, 2.75);
  bone.emissive = new THREE.Color('#000000');
  bone.bumpScale = 3.4;
  if (!LOW) pitted(bone, { relief: 2, grime: 0.35 });
  bone.vertexColors = true;
  light(bone, 0.3);

  const pile = crew(room);
  const under = shadows(room);
  const store = cellar(room, m);
  const face = (w, h) => { const p = new THREE.PlaneGeometry(w, h); const uv = p.attributes.uv; for (let i = 0; i < 4; i += 1) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h); return p; };
  const shape = (points, holes = []) => { const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))); for (const hole of holes) s.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y)))); return new THREE.ShapeGeometry(s, 1); };
  const IN = [0, Math.PI, 0];                       // a wall that faces away from the door's side, as the front one does
  const EAST = [0, -Math.PI / 2, 0];                // the clock's end, facing in
  const WEST = [0, Math.PI / 2, 0];                 // the dispensary's

  ///////////////
  // Floor and walls
  ///////////////
  const width = RIGHT - LEFT;
  const midX = (LEFT + RIGHT) / 2;
  const run = BACK - FRONT;
  const midZ = -(BACK + FRONT) / 2;
  pile.put(m.floor, face(width, run), [midX, FLOOR_UP, midZ], [-Math.PI / 2, 0, 0]);
  pile.put(m.floor, face(dw, FRONT), [0, FLOOR_UP, -FRONT / 2], [-Math.PI / 2, 0, 0]);
  // The back wall, open where the window is.
  const jamb = [WINDOW.x - WINDOW.half, WINDOW.x + WINDOW.half];
  const head = arch(2 * WINDOW.half, HIGH, LOW ? 16 : 30).map(([x, y]) => [x + WINDOW.x, y + WINDOW.sill]);
  const lunette = Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI; return [WINDOW.x + Math.cos(a) * DORMER.half, SPRING + DORMER.rise * Math.sin(a)]; });
  pile.put(m.green, face(width, DADO), [midX, DADO / 2, -BACK]);
  pile.put(m.cream, shape([[LEFT, DADO], ...head, [RIGHT, DADO], [RIGHT, SPRING + 0.8], [WINDOW.x + DORMER.half, SPRING + 0.8], ...lunette, [WINDOW.x - DORMER.half, SPRING + 0.8], [LEFT, SPRING + 0.8]]), [0, 0, -BACK]);
  // The front wall, round the doorway.
  pile.put(m.green, face(-dw / 2 - LEFT, DADO), [(LEFT - dw / 2) / 2, DADO / 2, -FRONT], IN);
  pile.put(m.green, face(RIGHT - dw / 2, DADO), [(RIGHT + dw / 2) / 2, DADO / 2, -FRONT], IN);
  pile.put(m.cream, shape([[-RIGHT, DADO], [-dw / 2, DADO], [-dw / 2, dt], [dw / 2, dt], [dw / 2, DADO], [-LEFT, DADO], [-LEFT, SPRING + 0.1], [-RIGHT, SPRING + 0.1]]), [0, 0, -FRONT], IN);
  for (const s of [-1, 1]) {
    pile.put(m.green, face(FRONT, DADO), [(s * dw) / 2, DADO / 2, -FRONT / 2], [0, (-s * Math.PI) / 2, 0]);
    pile.put(m.cream, face(FRONT, dt - DADO), [(s * dw) / 2, (dt + DADO) / 2, -FRONT / 2], [0, (-s * Math.PI) / 2, 0]);
  }
  pile.put(m.cream, face(dw, FRONT), [0, dt, -FRONT / 2], [Math.PI / 2, 0, 0]);
  // The two ends, up under the vault.
  for (const [x, turn] of [[RIGHT, EAST], [LEFT, WEST]]) { pile.put(m.green, face(run, DADO), [x, DADO / 2, midZ], turn); pile.put(m.cream, face(run, tall - DADO + 0.05), [x, (tall + DADO) / 2, midZ], turn); }
  // Skirting, the glazed cap of the green tiles, and the cornice the vault springs from.
  const skirt = [[0.028, 0], [0.028, 0.1], [0.022, 0.125], [0.01, 0.14], [0, 0.145]];
  const cap = [[0, -0.075], [0.012, -0.072], [0.016, -0.05], [0.012, -0.03], [0.022, -0.02], [0.034, 0], [0.034, 0.012], [0.026, 0.026], [0.012, 0.034], [0, 0.036]];
  const cornice = [[0, -0.2], [0.018, -0.195], [0.024, -0.15], [0.05, -0.11], [0.06, -0.06], [0.09, -0.045], [0.1, -0.01], [0.085, 0.02], [0, 0.05]];
  const along = (material, section, y, { gap = null } = {}) => {
    for (const [x, turn] of [[RIGHT, EAST]]) pile.put(material, moulding(section, run), [x, y, midZ], turn);
    const wall = (x0, x1, z, turn) => pile.put(material, moulding(section, x1 - x0), [(x0 + x1) / 2, y, z], turn);
    if (gap) { wall(LEFT, gap[0], -BACK, [0, 0, 0]); wall(gap[1], RIGHT, -BACK, [0, 0, 0]); } else wall(LEFT, RIGHT, -BACK, [0, 0, 0]);
    if (y < dt) { const flat = moulding(section.map(([out, up]) => [out * 0.3, up]), 1); for (const [x0, x1] of [[LEFT, -dw / 2], [dw / 2, RIGHT]]) pile.put(material, flat, [(x0 + x1) / 2, y, -FRONT], IN, [x1 - x0, 1, 1]); } else wall(LEFT, RIGHT, -FRONT, IN);
  };
  along(m.trim, skirt, 0);
  along(m.trim, cap, DADO, { gap: jamb });
  along(m.old, cornice, SPRING, { gap: [WINDOW.x - DORMER.half + 0.06, WINDOW.x + DORMER.half - 0.06] });
  // A frieze under it: the ship's rounds in raised green and amber glaze, one to a tile.
  const frieze = new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0 });
  const band = (pen, w, h, what) => {
    const colour = what === 'colour';
    pen.fillStyle = colour ? '#0E1210' : grey(0.05); pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 4; k += 1) {
      const [x, y, r] = [(k + 0.5) * (w / 4), h / 2, h * 0.36];
      for (let s2 = 0; s2 < 5; s2 += 1) { const o = 3 + s2 * 2; pen.fillStyle = colour ? `hsl(${156 + 8 * hash(k)},52%,${10 + 3 * hash(k * 3) + s2 * 0.8}%)` : grey(0.2 + 0.06 * s2); pen.fillRect(x - w / 8 + o, o, w / 4 - 2 * o, h - 2 * o); }
      const hex = (q, ink) => { pen.fillStyle = ink; pen.beginPath(); for (let c = 0; c < 6; c += 1) pen.lineTo(x + Math.cos((c * Math.PI) / 3) * q, y + Math.sin((c * Math.PI) / 3) * q); pen.fill(); };
      hex(r, colour ? '#9A8A62' : grey(0.8)); hex(r * 0.84, colour ? '#0A2A20' : grey(0.4));
      const g = pen.createRadialGradient(x, y, 0, x, y, r * 0.62);
      if (colour) { g.addColorStop(0, '#E0A04A'); g.addColorStop(0.7, '#A85E18'); g.addColorStop(1, '#5A2C0A'); } else { g.addColorStop(0, grey(1)); g.addColorStop(0.6, grey(0.85)); g.addColorStop(1, grey(0.45)); }
      pen.fillStyle = g; disc(pen, x, y, r * 0.62);
    }
  };
  Object.assign(frieze, (() => { const made = skin(band, { size: [512, 128], relief: [512, 128], per: [1.04, 0.26], rough: 0.1, strength: 4 }); return { map: made.map, normalMap: made.normalMap }; })());
  own(frieze, 0.3);
  const course = (x0, x1, z, turn) => pile.put(frieze, face(x1 - x0, 0.26), [(x0 + x1) / 2, 3.62, z], turn);
  course(EDGE + 0.02, WINDOW.x - WINDOW.half - 0.16, -BACK + 0.004, [0, 0, 0]);
  course(WINDOW.x + WINDOW.half + 0.16, RIGHT, -BACK + 0.004, [0, 0, 0]);
  course(LEFT, RIGHT, -FRONT - 0.004, IN);
  pile.put(frieze, face(run, 0.26), [RIGHT - 0.004, 3.62, midZ], EAST);
  // Bronze round the doorway.
  pile.put(m.old, swept([[-dw / 2, 0], [-dw / 2, dt], [dw / 2, dt], [dw / 2, 0]], [[-0.004, 0], [-0.004, 0.02], [0.02, 0.034], [0.05, 0.036], [0.066, 0.026], [0.085, 0.03], [0.1, 0.018], [0.1, 0]]), [0, 0, -FRONT], IN);
  // The seal, let into the floor under the bed.
  const inlay = own(std('#C8923E', { rough: 0.26, metal: LOW ? 0.3 : 0.92, flat: false, opacity: 1 }), 0.5, 1);
  inlay.map = canvasTex(px(1024), px(1024), drawSeal);
  inlay.depthWrite = false;
  inlay.transparent = true;
  pile.put(inlay, new THREE.CircleGeometry(1.95, LOW ? 24 : 48), [BED.x, FLOOR_UP + 0.002, -4.35], [-Math.PI / 2, 0, 0]);

  ///////////////
  // The vault
  ///////////////
  // From the back wall over its crown to the front, t running 0 to 1; the window's own bay cuts through it.
  const over = (t) => [SPRING + RISE * Math.sin(t * Math.PI), -(4 + 3.5 * Math.cos(t * Math.PI))];
  const far = Array.from({ length: 65 }, (_, i) => over(i / 64)).reduce((all, p, i, list) => { all.push(i ? all[i - 1] + Math.hypot(p[0] - list[i - 1][0], p[1] - list[i - 1][1]) : 0); return all; }, []);
  const arcAt = (t) => { const k = clamp(t * 64, 0, 63.999); return mix(far[Math.floor(k)], far[Math.floor(k) + 1], k % 1); };
  const barrel = (x0, x1) => sheet(1, LOW ? 14 : 26, (u, v) => { const [y, z] = over(v); return [mix(x0, x1, u), y, z]; }, (u, v) => [mix(x0, x1, u), arcAt(v)]);
  const [d0, d1] = [WINDOW.x - DORMER.half, WINDOW.x + DORMER.half];
  pile.put(m.vault, barrel(LEFT, d0));
  pile.put(m.vault, barrel(d1, RIGHT));
  const rises = (u) => { const a = Math.PI * (1 - u); return [WINDOW.x + Math.cos(a) * DORMER.half, SPRING + DORMER.rise * Math.sin(a)]; };
  const meets = (y) => Math.asin(clamp((y - SPRING) / RISE)) / Math.PI;
  const c = LOW ? 12 : 20;
  pile.put(m.vault, sheet(c, LOW ? 7 : 9, (u, v) => { const [x, h] = rises(u); const [y, z] = over(mix(meets(h), 1, v)); return [x, y, z]; }, (u, v) => { const [x, h] = rises(u); return [x, arcAt(mix(meets(h), 1, v))]; }));
  pile.put(m.vault, sheet(c, 1, (u, v) => { const [x, h] = rises(u); return [x, h, mix(-4 - 3.5, over(meets(h))[1], v)]; }, (u, v) => { const [, h] = rises(u); return [DORMER.half * 1.25 * Math.PI * u * 0.9, mix(0, over(meets(h))[1] + 7.5, v)]; }));
  // Where the two vaults meet, a bronze bead.
  pile.put(m.old, rod(Array.from({ length: 25 }, (_, i) => { const [x, h] = rises(clamp(i / 24, 0.004, 0.996)); return [x, h - 0.01, over(meets(h))[1]]; }), 0.034, 40, 7));
  // Ribs of glazed green over it, brass at their edges.
  const rib = (x, wide = 0.13) => {
    const edge = [[-wide, 0], [-wide * 0.8, 0.1], [wide * 0.8, 0.1], [wide, 0]];
    const at = (t, out) => { const [y, z] = over(t); const a = t * Math.PI; const n = [Math.sin(a) / RISE, Math.cos(a) / 3.5]; const l = Math.hypot(...n); return [y - (n[0] / l) * out, z + (n[1] / l) * out]; };
    const g = sheet(edge.length - 1, LOW ? 12 : 17, (u, v) => { const [across, out] = edge[Math.round(u * (edge.length - 1))]; const [y, z] = at(v, out); return [x + across, y, Math.max(z, -BACK + out * 0.8)]; }, (u, v) => [u, v * 8]);
    pile.put(m.trim, g);
    for (const s of [-1, 1]) pile.put(m.brass, sheet(1, LOW ? 12 : 17, (u, v) => { const [y, z] = at(v, 0.093); return [x + s * wide * 0.78 + (u - 0.5) * 0.03, y - 0.012 * Math.sin(v * Math.PI), Math.max(z, -BACK + 0.09)]; }));
  };
  for (const x of [LEFT + 0.1, EDGE, d0 - 0.16, d1 + 0.16, RIGHT - 0.1]) rib(x);

  // The ship's roundels, let into the vault, the clock's wall and the dispensary's end; some are out.
  const fins = light(copied(mats.fins), 0.3);
  fins.emissiveIntensity = 0.35;
  const rounds = crew(room);
  const rose = roundel(0.3, 0.035);
  const small = roundel(0.17, 0.02);
  const halo = basic('#FF9A3A', { opacity: 1, depthWrite: false });
  halo.map = canvasTex(64, 64, (pen, w) => { const g = pen.createRadialGradient(w / 2, w / 2, w * 0.2, w / 2, w / 2, w / 2); g.addColorStop(0, '#8A5A28'); g.addColorStop(0.35, '#30200E'); g.addColorStop(1, '#000000'); pen.fillStyle = g; pen.fillRect(0, 0, w, w); });
  halo.blending = THREE.AdditiveBlending;
  halo.transparent = true;
  halo.polygonOffset = true;
  halo.polygonOffsetFactor = -2;
  const place = (at, turn, on = true, kind = rose, size = 0.3) => { rounds.put(fins, kind.frame, at, turn); rounds.put(on ? mats.lens : mats.plate, kind.lens, at, turn); if (on && !LOW) rounds.put(halo, new THREE.PlaneGeometry(size * 3, size * 3), at, turn); };
  const CLOCK = [RIGHT - 0.004, 3.45, -3.9];
  for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU + Math.PI / 6; place([RIGHT - 0.004, CLOCK[1] + Math.sin(a) * 1.18, CLOCK[2] + Math.cos(a) * 1.18], EAST, k !== 1); }
  for (const [y, z, on] of [[5.2, -4, true], [5.0, -3.1, false], [5.0, -4.9, true]]) place([LEFT + 0.004, y, z], WEST, on);
  for (const [x, t, on] of [[-7.1, 0.3, true], [-5.15, 0.3, false], [-5.15, 0.7, true], [-2.35, 0.7, true], [0.65, 0.3, true], [0.65, 0.7, false]]) { const [y, z] = over(t); const a = t * Math.PI; place([x, y - 0.008, z], [Math.atan2(Math.sin(a) / RISE, Math.cos(a) / 3.5), 0, 0], on); }

  ///////////////
  // The window
  ///////////////
  const outline = arch(2 * WINDOW.half, HIGH, LOW ? 16 : 30);
  const deepIn = -WINDOW.glass;
  const view = vista(1, 1, canvasTex(px(1792), px(1332), drawMoon), { beyond: 30, size: VIEW.size, at: [0, 0.7 + (0.5 - VIEW.horizon) * VIEW.size[1]], tint: '#D8DEEC' });
  const globe = canvasTex(px(512), px(256), drawWorld);
  globe.wrapS = THREE.RepeatWrapping;
  const heavens = Object.assign(view.material.uniforms, { earth: { value: globe }, earthAt: { value: new THREE.Vector3(VIEW.earth[0], 0.7 + VIEW.earth[1], VIEW.earth[2]) }, turned: { value: 0 }, passing: { value: 0 } });
  view.material.fragmentShader = 'uniform sampler2D earth; uniform vec3 earthAt; uniform float turned; uniform float passing;\n' + view.material.fragmentShader.replace('gl_FragColor = vec4(texture2D(map, uv).rgb * tint, 1.0);', () => 'vec3 seen = texture2D(map, uv).rgb;' + EARTH + '\n        gl_FragColor = vec4(seen * tint, 1.0);');
  view.geometry = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), 1);
  view.position.set(WINDOW.x, WINDOW.sill, deepIn);
  room.add(view);
  const on = (x, y, z = 0) => [WINDOW.x + x, WINDOW.sill + y, deepIn + z];
  // Its thickness, glazed cream, and the bronze round it.
  pile.put(m.cream, swept(outline, [[0, 0], [0, WINDOW.glass - BACK]]), on(0, 0));
  pile.put(m.old, swept(outline, [[-0.05, 0], [-0.05, 0.05], [-0.03, 0.07], [0, 0.07]]), on(0, 0));
  pile.put(m.trim, swept(outline, [[-0.012, -0.01], [-0.012, 0.03], [0.03, 0.055], [0.1, 0.036], [0.135, 0.044], [0.155, 0]]), on(0, 0, WINDOW.glass - BACK));
  const headY = (x) => HIGH - WINDOW.half + Math.sqrt(Math.max(0, WINDOW.half ** 2 - x * x));
  for (const x of PANES.across) pile.put(m.old, rod([[x, 0, 0.035], [x, headY(x), 0.035]], 0.026), on(0, 0));
  for (const y of PANES.up) { pile.put(m.old, rod([[-WINDOW.half, y, 0.035], [WINDOW.half, y, 0.035]], 0.02), on(0, 0)); for (const x of PANES.across) pile.put(m.brass, new THREE.SphereGeometry(0.042, 9, 4), on(x, y, 0.05)); }
  // A roundel in its head, as the ship has everywhere.
  const rosette = [0, 3.36, 0.03];
  for (const [r, t] of [[0.56, 0.022], [0.3, 0.014]]) pile.put(m.old, new THREE.TorusGeometry(r, t, 4, LOW ? 14 : 26), on(...rosette));
  for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU; pile.put(m.old, rod([[Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0], [Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0]], 0.011), on(...rosette)); }
  // The sill, and what has been left on it.
  pile.put(m.marble, block(2 * WINDOW.half + 0.34, 0.05, 0.34, 0.014), [WINDOW.x, WINDOW.sill - 0.012, -BACK + 0.01]);

  ///////////////
  // Coral
  ///////////////
  // It has come up through the floor either side of the window and gone over with the vault's ribs.
  const climbs = (x, side, seed) => {
    const vaulted = (t, out) => { const [y, z] = over(t); const a = t * Math.PI; return [y - Math.sin(a) * out, z + Math.cos(a) * out]; };
    const limb = (list, w, d, end, segs, sides, s, flare) => pile.put(bone, growth(list, w, d, end, segs, sides, s, flare));
    const [a, b, e] = [vaulted(0.2, 0.06), vaulted(0.36, 0.05), vaulted(0.56, 0.02)];
    limb([[x, -0.12, -BACK + 0.02], [x + side * 0.02, 0.7, -BACK + 0.05], [x - side * 0.03, 1.7, -BACK + 0.03], [x + side * 0.02, 2.9, -BACK + 0.06], [x, 3.9, -BACK + 0.12], [x + side * 0.02, a[0], a[1]], [x + side * 0.08, b[0], b[1]], [x + side * 0.2, e[0], e[1]]], 0.2, 0.17, 0.3, 54, 16, seed, 0.75);
    limb([[x + side * 0.02, 2.5, -BACK + 0.06], [x + side * 0.16, 3.3, -BACK + 0.1], [x + side * 0.5, 4.1, -BACK + 0.16], [x + side * 0.95, vaulted(0.16, 0.04)[0], vaulted(0.16, 0.04)[1]], [x + side * 1.35, vaulted(0.3, 0)[0], vaulted(0.3, 0)[1]]], 0.11, 0.1, 0.3, 24, 10, seed + 3, 0.25);
    limb([[x, 0.5, -BACK + 0.05], [x + side * 0.2, 0.32, -BACK + 0.07], [x + side * 0.42, 0.06, -BACK + 0.08], [x + side * 0.62, -0.1, -BACK + 0.05]], 0.09, 0.09, 0.5, 12, 9, seed + 5, 0.2);
  };
  climbs(-4.3, -1, 2);
  climbs(-0.44, 1, 6);

  ///////////////
  // Warmth under the window
  ///////////////
  {
    const [n, y0] = [LOW ? 9 : 14, 0.1];
    const rib2 = lathe([[0.046, 0], [0.05, 0.63], [0.034, 0.7], [0, 0.72]], 13);
    for (let k = 0; k < n; k += 1) pile.put(m.paint, rib2, [WINDOW.x + (k - (n - 1) / 2) * (LOW ? 0.2 : 0.118), y0, -BACK + 0.13], [0, 0, 0], [1, 1, 1.5]);
    for (const s of [-1, 1]) for (const q of [0.05, 0.62]) pile.put(m.paint, rod([[WINDOW.x - 0.95, y0 + q, -BACK + 0.13], [WINDOW.x + 0.95, y0 + q, -BACK + 0.13]], 0.02), [0, 0, 0]);
    pile.put(m.brass, rod([[WINDOW.x + 0.95, y0 + 0.05, -BACK + 0.13], [WINDOW.x + 1.08, y0 + 0.05, -BACK + 0.13], [WINDOW.x + 1.1, y0 - 0.12, -BACK + 0.13]], 0.016, 10));
    pile.put(m.brass, lathe([[0.02, 0], [0.028, 0.01], [0.028, 0.03], [0.012, 0.045], [0.012, 0.07], [0, 0.07]]), [WINDOW.x + 1.06, y0 + 0.06, -BACK + 0.13]);
    pile.put(m.walnut, lathe([[0.03, 0], [0.036, 0.008], [0.03, 0.018], [0, 0.02]]), [WINDOW.x + 1.06, y0 + 0.13, -BACK + 0.13]);
    under.put(WINDOW.x, -BACK + 0.15, 2.4, 0.7);
  }
  // Left on the sill: gold motes adrift in a stoppered jar, a pot of aspidistra's worth of nothing but a trowel, a book.
  const motesAt = [WINDOW.x + 0.72, WINDOW.sill + 0.014, -BACK + 0.03];
  pile.put(m.glass, lathe([[0.07, 0], [0.085, 0.01], [0.088, 0.03], [0.088, 0.2], [0.075, 0.235], [0.05, 0.25], [0.05, 0.275], [0.058, 0.28]], 28), motesAt);
  pile.put(m.brass, lathe([[0.056, 0.268], [0.062, 0.272], [0.062, 0.3], [0.05, 0.31], [0.012, 0.316], [0.018, 0.335], [0, 0.345]], 28), motesAt);
  pile.put(m.leather, new THREE.BoxGeometry(0.17, 0.035, 0.24), [WINDOW.x - 0.8, WINDOW.sill + 0.032, -BACK + 0.02], [0, 0.5, 0]);
  pile.put(m.paper, new THREE.BoxGeometry(0.17, 0.026, 0.232), [WINDOW.x - 0.795, WINDOW.sill + 0.032, -BACK + 0.022], [0, 0.5, 0]);

  ///////////////
  // The gallery and its stair
  ///////////////
  const gw = EDGE - LEFT;
  const gx = (EDGE + LEFT) / 2;
  pile.put(m.walnut, face(gw, run), [gx, DECK - 0.004, midZ], [-Math.PI / 2, 0, 0]);
  pile.put(m.walnut, face(gw, run), [gx, DECK - 0.2, midZ], [Math.PI / 2, 0, 0]);
  for (let k = 1; k < 7; k += 1) pile.put(m.walnut, new THREE.BoxGeometry(gw - 0.1, 0.09, 0.08), [gx, DECK - 0.24, -FRONT - (k * run) / 7]);
  const fascia2 = [[0, -0.27], [0.02, -0.265], [0.03, -0.23], [0.016, -0.2], [0.016, -0.08], [0.036, -0.06], [0.05, -0.02], [0.05, 0.012], [-0.06, 0.012]];
  pile.put(m.walnut, moulding(fascia2, run), [EDGE, DECK, midZ], WEST);
  pile.put(m.brass, moulding([[0.018, -0.15], [0.024, -0.147], [0.024, -0.135], [0.018, -0.132]], run), [EDGE, DECK, midZ], WEST);
  for (let k = 0; k < 3; k += 1) place([EDGE + 0.017, DECK - 0.14, -2.8 - k * 1.8], WEST, k !== 1, small, 0.12);
  // Its posts: slender iron, fluted, with leafed heads.
  for (const d of [3.7, 5.5]) { pile.put(m.paint, lathe([[0.085, 0], [0.085, 0.05], [0.055, 0.13], [0.04, 0.5], [0.056, 0.54], [0.038, 0.6], [0.036, 1.95], [0.05, 2.0], [0.04, 2.05], [0.055, 2.2], [0.09, 2.36], [0.09, 2.45]], 12), [EDGE + 0.0, 0, -d]); pile.put(m.brass, loop(0.056, 0.008), [EDGE, 0.54, -d], [Math.PI / 2, 0, 0]); pile.put(m.brass, loop(0.051, 0.008), [EDGE, 2.0, -d], [Math.PI / 2, 0, 0]); under.put(EDGE, -d, 0.5, 0.5); }
  // The railing: brass over iron, the ship's rounds between its uprights.
  const railX = EDGE - 0.02;
  const stops = [1.95, 3.0, 4.05, 5.1, 6.15, 7.2];
  pile.put(m.brass, rod([[railX, DECK + 1.0, -1.9], [railX, DECK + 1.0, -7.2]], 0.024));
  pile.put(m.paint, rod([[railX, DECK + 0.9, -1.9], [railX, DECK + 0.9, -7.2]], 0.01));
  pile.put(m.paint, rod([[railX, DECK + 0.1, -1.9], [railX, DECK + 0.1, -7.2]], 0.01));
  stops.forEach((d, k) => {
    pile.put(m.paint, rod([[railX, DECK, -d], [railX, DECK + 1.0, -d]], 0.017, 1, 6)); pile.put(m.brass, lathe([[0.018, 0], [0.03, 0.02], [0.018, 0.04]], 6), [railX, DECK + 0.48, -d]);
    pile.put(m.brass, new THREE.SphereGeometry(0.038, 7, 4), [railX, DECK + 1.03, -d]);
    if (!k) return;
    const mid = (d + stops[k - 1]) / 2;
    for (const s of [-1, 1]) { pile.put(m.paint, loop(0.25, 0.008, 20), [railX, DECK + 0.5, -mid + s * 0.26], EAST); pile.put(m.paint, rod([[railX, DECK + 0.1, -mid + s * 0.26], [railX, DECK + 0.25, -mid + s * 0.26]], 0.007), [0, 0, 0]); pile.put(m.paint, rod([[railX, DECK + 0.75, -mid + s * 0.26], [railX, DECK + 0.9, -mid + s * 0.26]], 0.007), [0, 0, 0]); }
    pile.put(m.brass, new THREE.OctahedronGeometry(0.024), [railX, DECK + 0.5, -mid]);
  });
  // The stair along the front wall: stone treads nosed in brass, a tiled side.
  const go = (STAIR.foot - STAIR.head) / STAIR.steps;
  const lift = DECK / STAIR.steps;
  const wide = STAIR.edge - FRONT;
  const zs = -(FRONT + STAIR.edge) / 2;
  for (let k = 0; k < STAIR.steps; k += 1) {
    const x = STAIR.foot - k * go;
    if (k < STAIR.steps - 1) pile.put(m.marble, new THREE.BoxGeometry(go + 0.03, 0.04, wide), [x - go / 2 + 0.012, (k + 1) * lift - 0.028, zs]);
    pile.put(m.green, face(wide, lift), [x, (k + 0.5) * lift - 0.02, zs], WEST);
    if (k < STAIR.steps - 1) pile.put(m.brass, rod([[x + 0.012, (k + 1) * lift - 0.016, -FRONT - 0.02], [x + 0.012, (k + 1) * lift - 0.016, -STAIR.edge + 0.06]], 0.009), [0, 0, 0]);
  }
  const niche = { x0: -6.0, x1: -5.0, tall: 1.5, deep: 0.8 };
  const flip = ([x, y]) => [-x, y];
  const xAt = (y) => STAIR.foot - ((y + 0.1) / DECK) * (STAIR.foot - STAIR.head);
  // In pieces round the recess, so that nothing crosses its mouth.
  const side = (material, points) => pile.put(material, shape(points.map(flip)), [0, 0, -STAIR.edge], IN);
  const below = (x) => climb(x) - 0.1;
  side(m.green, [[LEFT, 0], [niche.x0, 0], [niche.x0, DADO], [LEFT, DADO]]);
  side(m.green, [[niche.x1, 0], [xAt(0), 0], [xAt(DADO), DADO], [niche.x1, DADO]]);
  side(m.cream, [[LEFT, DADO], [niche.x0, DADO], [niche.x0, below(niche.x0)], [LEFT, DECK - 0.2]]);
  side(m.cream, [[niche.x0, niche.tall], [niche.x1, niche.tall], [niche.x1, below(niche.x1)], [niche.x0, below(niche.x0)]]);
  side(m.cream, [[niche.x1, DADO], [xAt(DADO), DADO], [niche.x1, below(niche.x1)]]);
  const slope = Math.atan2(DECK, STAIR.foot - STAIR.head);
  const hyp = Math.hypot(DECK, STAIR.foot - STAIR.head);
  pile.put(m.walnut, block(hyp + 0.1, 0.27, 0.05, 0.014, 3), [(STAIR.foot + STAIR.head) / 2, DECK / 2 - 0.04, -STAIR.edge - 0.01], [0, 0, -slope]);
  pile.put(m.brass, rod([[STAIR.foot + 0.03, 0.05, -STAIR.edge - 0.036], [STAIR.head + 0.03, DECK + 0.05, -STAIR.edge - 0.036]], 0.008));
  pile.put(m.trim, moulding(cap, Math.abs(LEFT + 6.0)), [(LEFT - 6.0) / 2, DADO, -STAIR.edge], IN);
  pile.put(m.trim, moulding(cap, 5.0 - 3.93), [-(5.0 + 3.93) / 2, DADO, -STAIR.edge], IN);
  pile.put(m.trim, moulding(skirt, Math.abs(LEFT + 6.0)), [(LEFT - 6.0) / 2, 0, -STAIR.edge], IN);
  pile.put(m.trim, moulding(skirt, 5.0 - 2.4), [-(5.0 + 2.4) / 2, 0, -STAIR.edge], IN);
  // Newel, handrails and twisted balusters.
  const newel = [STAIR.foot - 0.07, 0, -1.87];
  pile.put(m.walnut, lathe([[0.07, 0], [0.07, 0.2], [0.055, 0.22], [0.045, 0.3], [0.05, 0.5], [0.036, 0.75], [0.055, 0.8], [0.055, 0.98], [0.065, 1.0], [0.065, 1.03], [0.03, 1.05]], 24), newel);
  pile.put(m.brass, new THREE.SphereGeometry(0.062, 14, 9), [newel[0], 1.1, newel[2]]);
  pile.put(m.walnut, rod([[newel[0], 0.98, -1.87], [newel[0] - 0.12, 1.02, -1.87], [STAIR.head + 0.2, DECK + 0.86, -1.87], [railX, DECK + 1.0, -1.9]], (t) => 0.03, 24, 10));
  for (let k = 1; k < STAIR.steps * 2 - 1; k += 1) { const x = STAIR.foot - 0.1 - k * go * 0.5; pile.put(m.paint, rod([[x, climb(x) + 0.03, -1.87], [x, climb(x) + 0.92, -1.87]], 0.0095, 1, 4)); if (k % 2) pile.put(m.brass, new THREE.OctahedronGeometry(0.022), [x, climb(x) + 0.5, -1.87]); }
  pile.put(m.brass, rod([[STAIR.foot - 0.42, climb(STAIR.foot - 0.42) + 0.92, -FRONT - 0.034], [STAIR.head, DECK + 0.92, -FRONT - 0.034]], 0.014));
  for (const q of [0.14, 0.4, 0.68, 0.95]) { const x = mix(STAIR.foot, STAIR.head, q); pile.put(m.brass, rod([[x, climb(x) + 0.86, -FRONT], [x, climb(x) + 0.86, -FRONT - 0.028], [x, climb(x) + 0.91, -FRONT - 0.032]], 0.007, 6)); }
  under.put(-4.3, -STAIR.edge - 0.12, 4.2, 0.6);

  // The gas bottles in their recess under the stair, a rope across them.
  {
    const z0 = -STAIR.edge;
    const z1 = z0 + niche.deep;
    const mx = (niche.x0 + niche.x1) / 2;
    const w = niche.x1 - niche.x0;
    pile.put(m.green, face(w, niche.tall), [mx, niche.tall / 2, z1], IN);
    for (const [x, turn] of [[niche.x0, WEST], [niche.x1, EAST]]) pile.put(m.green, face(niche.deep, niche.tall), [x, niche.tall / 2, (z0 + z1) / 2], turn);
    pile.put(m.cream, face(w, niche.deep), [mx, niche.tall, (z0 + z1) / 2], [Math.PI / 2, 0, 0]);
    pile.put(m.old, swept([[-w / 2, 0], [-w / 2, niche.tall], [w / 2, niche.tall], [w / 2, 0]], [[-0.004, 0], [-0.004, 0.02], [0.03, 0.03], [0.05, 0.02], [0.05, 0]]), [mx, 0, z0], IN);
    [['#1C4A38', '#D8CFB8', 1.14], ['#16305C', '#C09A3A', 1.28], ['#6A1C12', '#D8CFB8', 1.05]].forEach(([body, neck, h], k) => {
      const [x, z] = [mx - 0.31 + k * 0.31, z0 + 0.2 + 0.05 * (k % 2)];
      pile.put(plain(body, 0.3, 0.1, 0.9, 0.3), lathe([[0.121, 0], [0.121, h * 0.8]], 24), [x, 0.01, z]);
      pile.put(plain(neck, 0.32, 0, 0.8, 0.3), lathe([[0.121, h * 0.8], [0.12, h * 0.83], [0.108, h * 0.885], [0.08, h * 0.935], [0.045, h * 0.965], [0.034, h]], 24, 0.001), [x, 0.01, z]);
      pile.put(m.brass, lathe([[0.026, 0], [0.02, 0.07], [0.03, 0.08], [0, 0.1]], 8), [x, h, z]);
      pile.put(m.brass, lathe([[0.04, 0], [0.04, 0.022], [0.033, 0.022]], 14), [x, h + 0.05, z - 0.045], [-Math.PI / 2, 0, 0]);
      pile.put(m.gauge, new THREE.CircleGeometry(0.033, 14), [x, h + 0.05, z - 0.069], IN);
      pile.put(m.hose, rod([[x + 0.02, h + 0.04, z], [x + 0.1, h + 0.06, z - 0.04], [x + 0.13, h - 0.25, z - 0.1], [x + 0.05, 0.7 - 0.1 * k, z - 0.13], [x - 0.02, 0.9 - 0.08 * k, z - 0.14]], 0.011, 26));
    });
    pile.put(m.wool, rod([[niche.x0 - 0.02, 0.92, z0 - 0.03], [mix(niche.x0, niche.x1, 0.25), 0.8, z0 - 0.035], [mx, 0.75, z0 - 0.035], [mix(niche.x0, niche.x1, 0.75), 0.8, z0 - 0.035], [niche.x1 + 0.02, 0.92, z0 - 0.03]], 0.017, 10, 9, 0.12));
    for (const x of [niche.x0 - 0.02, niche.x1 + 0.02]) pile.put(m.brass, knob(0.028), [x, 0.925, z0 - 0.03]);
    under.put(mx, z0 + 0.25, 1.2, 0.7);
  }

  ///////////////
  // The dispensary
  ///////////////
  const tags = own(std('#FFFFFF', { rough: 0.6, flat: false }), 0.3);
  tags.map = canvasTex(256, 128, (pen, w, h) => { pen.fillStyle = '#D9CCA6'; pen.fillRect(0, 0, w, h); for (let k = 0; k < 8; k += 1) { const [x, y] = [(k % 4) * 64, Math.floor(k / 4) * 64]; pen.fillStyle = `rgba(110,80,40,${0.1 + 0.3 * hash(k)})`; pen.fillRect(x, y, 64, 64); pen.strokeStyle = '#3A2A18'; pen.lineWidth = 3; pen.strokeRect(x + 3, y + 3, 58, 58); gallifreyan(pen, x + 32, y + 32, 22, k % 3 ? '#2A1C12' : '#8A2418', k + 2); } });
  const tag = (s, k) => { const g = new THREE.PlaneGeometry(s, s); const uv = g.attributes.uv; for (let e = 0; e < 4; e += 1) uv.setXY(e, (uv.getX(e) + (k % 4)) / 4, (uv.getY(e) + (Math.floor(k / 4) % 2)) / 2); return g; };
  const wall = (z, y, out) => [LEFT + out, y, z];        // a point of the dispensary's wall
  const [near, last] = [-2.0, -7.2];
  const span = near - last;
  const mz = (near + last) / 2;
  {
    // Counter: drawers fronted in bottle green, brass cups and cards on them, a worn marble top.
    const [deep, high] = [0.46, 0.92];
    pile.put(m.paint, new THREE.BoxGeometry(span, high - 0.13, deep - 0.02), wall(mz, (high + 0.1) / 2, deep / 2), WEST);
    pile.put(m.dark, new THREE.BoxGeometry(span, 0.1, deep - 0.08), wall(mz, 0.05, deep / 2 - 0.03), WEST);
    pile.put(m.marble, block(span + 0.02, 0.04, deep + 0.05, 0.014), wall(mz, high, deep / 2 + 0.02), WEST);
    const cup = new THREE.SphereGeometry(0.0155, 6, 4).translate(0, 0, 0.012);
    const across = 10;
    for (let i = 0; i < across; i += 1) for (let j = 0; j < 4; j += 1) {
      const w = span / across;
      const z = near - (i + 0.5) * w;
      const out = hash(i * 7 + j * 3) > 0.95 ? 0.07 : 0;                   // one or two not quite shut
      const y = 0.21 + j * 0.185;
      pile.put(m.paint, out ? block(w - 0.022, 0.166, 0.1, 0.008) : fascia(w - 0.022, 0.166, 0.018, 0.011), wall(z, y, deep - 0.01 + (out ? 0.03 : 0)), WEST);
      pile.put(tags, tag(0.05, (i * 3 + j * 5) % 8), wall(z, y + 0.035, deep + 0.0095 + (out ? 0.064 : 0)), WEST);
      pile.put(m.brass, cup, wall(z, y - 0.03, deep + 0.008 + (out ? 0.064 : 0)), WEST);
    }
    under.put(LEFT + 0.36, mz, 1.0, span + 0.4);
  }
  // Shelves over it and over the gallery: walnut, arched at their heads, lit from under each board.
  const casework = (y0, y1, tiers, deep, map, from, to, seed) => {
    const long = from - to;
    const bays = 5;
    const w = long / bays;
    const th = (y1 - y0) / tiers;
    const backing = own(std('#3A2210', { rough: 0.7, flat: false, emissive: '#FFFFFF', ei: 1.15 }), 0.1);
    backing.emissiveMap = map;
    pile.put(backing, new THREE.PlaneGeometry(long, y1 - y0), wall((from + to) / 2, (y0 + y1) / 2, 0.04), WEST);
    for (let i = 0; i <= bays; i += 1) pile.put(m.walnut, new THREE.BoxGeometry(0.045, y1 - y0 + 0.02, deep), wall(from - i * w, (y0 + y1) / 2, deep / 2), WEST);
    for (let j = 0; j < tiers; j += 1) { if (j) pile.put(m.walnut, new THREE.BoxGeometry(long, 0.026, deep - 0.03), wall((from + to) / 2, y0 + j * th, deep / 2), WEST); pile.put(m.brass, rod([[LEFT + deep - 0.03, y0 + j * th + 0.045, from - 0.02], [LEFT + deep - 0.03, y0 + j * th + 0.045, to + 0.02]], 0.0045, 1, 5), [0, 0, 0]); }
    // The arched heads.
    for (let i = 0; i < bays; i += 1) {
      const [a, h] = [w / 2 - 0.02, 0.15];
      const curve = Array.from({ length: 13 }, (_, k) => { const t = Math.PI * (k / 12); return [Math.cos(t) * a, -h + Math.sin(t) * h * 0.82]; });
      pile.put(m.walnut, shape([[a, 0], [-a, 0], [-a, -h], ...curve.slice().reverse().slice(1, -1), [a, -h]]), wall(from - (i + 0.5) * w, y1, deep - 0.012), WEST);
      if (tiers > 3) pile.put(m.brass, rod(curve.map(([x, y]) => [x, y, 0]), 0.0055, 6, 3), wall(from - (i + 0.5) * w, y1, deep - 0.008), WEST);
    }
    pile.put(m.walnut, moulding([[0, -0.07], [0.01, -0.065], [0.016, -0.02], [0.045, 0.02], [0.055, 0.05], [0.055, 0.065], [-deep, 0.065]], long + 0.06), wall((from + to) / 2, y1 + 0.02, deep), WEST);
    // What is kept there.
    let n = seed * 100;
    for (let i = 0; i < bays; i += 1) for (let j = 0; j < tiers; j += 1) {
      const y = y0 + j * th + 0.014;
      const most = (th - (j === tiers - 1 ? 0.17 : 0.06)) * (0.96 - 0.03 * j);
      let z = 0.09 + 0.05 * hash(n * 3);
      let k = 0;
      while (z < w - 0.1 && k < (tiers > 3 ? 2 : 3)) {
        n += 1; k += 1;
        const kind = (n * 3 + j * 2 + i) % SHAPES.length;
        const high = Math.min(most, 0.35) * (0.66 + 0.34 * hash(n * 2.7));
        const r = SHAPES[kind].r * high * 0.5;
        const at = [LEFT + deep - 0.09 - r * 0.4 - 0.05 * hash(n * 4.1), y, from - i * w - z - r];
        if (hash(n * 9.1) > 0.24) { store.put(at, high, n, { shape: kind }); if (hash(n * 1.7) > 0.45 && ![0, 1, 4].includes(kind)) pile.put(tags, tag(r * 0.8, n % 8), [at[0] + r * 1.09, y + high * 0.3, at[2]], [0, Math.PI / 2 + (hash(n) - 0.5) * 0.16, 0]); }
        z += r * 2 + 0.11 + 0.36 * hash(n * 6.1);
      }
    }
  };
  casework(0.95, 2.36, 3, 0.25, backs[0], near, last, 1);
  casework(DECK + 0.02, 4.72, 4, 0.27, backs[1], -1.3, -6.6, 2);
  // On the counter: a balance, a mortar, a spirit flask left out, a ledger open.
  {
    const top = 0.94;
    const o = wall(-3.35, top, 0.33);
    pile.put(m.walnut, block(0.34, 0.03, 0.17, 0.008), [o[0], top + 0.015, o[2]], WEST);
    pile.put(m.brass, lathe([[0.045, 0], [0.045, 0.01], [0.018, 0.022], [0.011, 0.05], [0.014, 0.14], [0.008, 0.16], [0.008, 0.29], [0.014, 0.3], [0, 0.32]], 18), [o[0], top + 0.03, o[2]]);
    pile.put(m.brass, rod([[o[0], top + 0.315, o[2] - 0.13], [o[0], top + 0.335, o[2]], [o[0], top + 0.3, o[2] + 0.13]], (t) => 0.004 + 0.003 * Math.sin(t * Math.PI), 10, 6));
    for (const [s, drop] of [[-1, 0.02], [1, 0]]) { const p = [o[0], top + 0.1 + drop * (s < 0 ? 1 : 0), o[2] + s * 0.13]; for (let k = 0; k < 3; k += 1) { const a = (k / 3) * TAU; pile.put(m.brass, rod([[p[0], top + (s < 0 ? 0.315 : 0.3), p[2]], [p[0] + Math.cos(a) * 0.05, p[1] + 0.008, p[2] + Math.sin(a) * 0.05]], 0.0014, 1, 3)); } pile.put(m.brass, lathe([[0, 0], [0.03, 0.001], [0.052, 0.01], [0.054, 0.012], [0.05, 0.012], [0.028, 0.004], [0, 0.003]], 24), p); }
    const g = wall(-4.05, top, 0.3);
    pile.put(m.clay, lathe([[0.045, 0], [0.05, 0.01], [0.04, 0.025], [0.07, 0.07], [0.085, 0.11], [0.09, 0.115], [0.08, 0.11], [0.06, 0.06], [0, 0.035]], 28), g);
    pile.put(m.clay, rod([[g[0] + 0.02, top + 0.05, g[2]], [g[0] - 0.05, top + 0.2, g[2] - 0.05]], (t) => 0.02 - 0.012 * Math.min(1, t * 2.4) + 0.006 * t, 8, 10));
    const book = wall(-5.0, top, 0.27);
    for (const s of [-1, 1]) pile.put(m.paper, draped(8, 1, (u, v) => { const x = s > 0 ? u : 1 - u; return [s * x * 0.17, 0.012 + 0.03 * Math.sin(Math.min(1, x * 1.4) * Math.PI) ** 0.7 * (1 - 0.4 * x), (v - 0.5) * -0.24]; }, (u, v) => [u, v], (u) => 0.55 + 0.5 * (s > 0 ? u : 1 - u)), book, [0, Math.PI / 2 + 0.15, 0]);
    pile.put(m.leather, block(0.36, 0.01, 0.255, 0.003), [book[0], top + 0.006, book[2]], [0, Math.PI / 2 + 0.15, 0]);
    pile.put(m.dark, rod([[book[0] + 0.02, top + 0.05, book[2] - 0.02], [book[0] + 0.12, top + 0.056, book[2] - 0.1]], (t) => 0.0055 - 0.003 * t, 4, 7));
    for (const [z, out, high, k, kind, ink] of [[-3.72, 0.32, 0.17, 901, 0, 1], [-4.35, 0.36, 0.12, 902, 3, 11], [-4.45, 0.29, 0.2, 903, 1, 0], [-5.4, 0.34, 0.15, 904, 5, 4], [-5.55, 0.27, 0.24, 905, 2, 2], [-6.2, 0.3, 0.22, 906, 4, 5]]) store.put(wall(z, top, out), high, k, { shape: kind, ink });
  }
  // The chart of two hearts, on its rollers at the dispensary's end.
  const chart = own(std('#FFFFFF', { rough: 0.85, flat: false }), 0.4);
  chart.map = canvasTex(px(512), px(768), drawAnatomy);
  {
    const [x, y, z] = [-6.95, 1.52, -STAIR.edge - 0.025];
    pile.put(chart, sheet(1, 14, (u, v) => [(0.5 - u) * -0.74, 0.55 - 1.1 * v, 0.012 * Math.sin(v * 5.5) + 0.004], (u, v) => [u, 1 - v]), [x, y, z], [0, Math.PI, 0]);
    for (const s of [-1, 1]) { pile.put(m.walnut, rod([[x - 0.41, y + s * 0.56, z - 0.012], [x + 0.41, y + s * 0.56, z - 0.012]], 0.016)); for (const q of [-1, 1]) pile.put(m.brass, new THREE.SphereGeometry(0.022, 6, 4), [x + q * 0.42, y + s * 0.56, z - 0.012]); }
    pile.put(m.hose, rod([[x - 0.3, y + 0.56, z - 0.012], [x, y + 0.74, z + 0.01], [x + 0.3, y + 0.56, z - 0.012]], 0.003, 8, 4));
  }

  ///////////////
  // The beds
  ///////////////
  // An iron bed about x, its head at z = -head: enamelled tube, brass at its joints, wheels to run on.
  const rolled = (b) => 0.32 * ease(clamp((0.78 - b) / 0.62));              // how far the bed's back is raised, b from its head
  const bedstead = ({ x, head: hz, long, half, top }, raise, fine) => {
    const at = (a, y, b) => [x + a, y, -hz + b];
    for (const [b, high, low] of [[0, 1.3, 0.62], [long, 0.94, 0.4]]) {
      const w = half + 0.03;
      const crown = (a) => high + 0.075 * (1 - (a / w) ** 2);
      // One tube bent up and over, as such beds are made.
      pile.put(m.enamel, rod([[-w, 0.16, 0], [-w, 0.5, 0], [-w, high - 0.14, 0], [-w + 0.035, high - 0.03, 0], [-w + 0.13, crown(-w + 0.13), 0], [0, crown(0), 0], [w - 0.13, crown(w - 0.13), 0], [w - 0.035, high - 0.03, 0], [w, high - 0.14, 0], [w, 0.5, 0], [w, 0.16, 0]], 0.019, 30, fine ? 13 : 6, fine ? 0.17 : 0.24), at(0, 0, b));
      pile.put(m.enamel, rod([[-w, low, 0], [w, low, 0]], 0.014), at(0, 0, b));
      pile.put(m.enamel, rod([[-w, high - 0.2, 0], [w, high - 0.2, 0]], 0.011), at(0, 0, b));
      for (let k = 0; k < 6; k += 1) { const a = (k - 2.5) * (w / 3.1); pile.put(m.enamel, rod([[a, low, 0], [a, k % 5 === 0 ? crown(a) - 0.01 : high - 0.2, 0]], 0.0075, 1, 6), at(0, 0, b)); pile.put(m.brass, new THREE.OctahedronGeometry(0.018), at(a, high - 0.2, b)); }
      for (const s of [-1, 1]) {
        pile.put(m.brass, lathe([[0.02, 0], [0.028, 0.018], [0.02, 0.036]], 9), at(s * w, 0.48, b));
        // A wheel with a rubber tyre in its fork.
        if (fine) pile.put(m.rubber, loop(0.062, 0.014, 18), at(s * w, 0.076, b), [0, 0.35 * s + b, 0]); else pile.put(m.rubber, lathe([[0.052, -0.012], [0.076, 0], [0.052, 0.012]], 16), at(s * w, 0.076, b), [Math.PI / 2, 0.35 * s + b, 0, 'YXZ']);
        pile.put(m.chrome, lathe([[0, -0.012], [0.05, -0.006], [0.05, 0.006], [0, 0.012]], 13), at(s * w, 0.076, b), [Math.PI / 2, 0.35 * s + b, 0, 'YXZ']);
        pile.put(m.steel, lathe([[0.024, 0], [0.012, 0.04]], 8), at(s * w, 0.142, b));
      }
    }
    for (const s of [-1, 1]) pile.put(m.enamel, new THREE.BoxGeometry(0.028, 0.055, long), at(s * (half + 0.012), 0.42, long / 2));
    // The mattress: ticking over horsehair, its edge rolled.
    const [n, r] = LOW ? [10, 7] : fine ? [14, 9] : [10, 7];
    pile.put(m.ticking, sheet(n, r, (u, v) => {
      const b = mix(0.04, long - 0.04, clamp((v - 0.06) / 0.88));
      const in2 = v < 0.06 ? v / 0.06 : v > 0.94 ? (1 - v) / 0.06 : 1;
      const t = -u * TAU;
      const [cx, sy] = [Math.cos(t), Math.sin(t)];
      const k = (Math.abs(cx) ** 7 + Math.abs(sy) ** 7) ** (-1 / 7) * (0.86 + 0.14 * Math.sqrt(in2));
      return [cx * k * (half - 0.015), top - 0.1 + sy * k * 0.095 + (raise ? rolled(b) : 0), b];
    }, (u, v) => [v * long, u * 2.2], true), at(0, 0, 0));
    // Cloth over it, from b0 to b1 down the bed, hanging "drop" at its sides.
    const cover = (material, { b0, b1, drop, lift: up, folds = 15, wave = 0.05, seed = 1, cols: cs = 44, rows: rs = 26, crease = 0.014, slew = 0, per: tile = 1, band = false, tuck = 0 }) => {
      const turn = 0.055;
      const reach = half - turn + (turn * Math.PI) / 2 + drop;
      const lie = (u, v) => {
        const a = (u * 2 - 1) * reach;
        const b = mix(b0, b1, v) + slew * a * (1 - v);
        const past = Math.max(0, Math.abs(a) - (half - turn));
        const q = past / turn;
        let [out, down, hang] = [Math.min(Math.abs(a), half - turn), 0, 0];
        if (q > 0 && q < Math.PI / 2) { out += turn * Math.sin(q); down = turn * (1 - Math.cos(q)); }
        else if (q > 0) { const h = past - (turn * Math.PI) / 2; hang = h / Math.max(0.01, drop); out += turn; down = turn + h; }
        const f = 0.5 + 0.5 * Math.sin(b * folds + seed + 0.9 * Math.sin(b * 3.1 + seed * 2) + Math.sign(a));
        const c3 = creased(a, b, seed) * (1 - hang * 0.6);
        out += hang * wave * (f + 0.25) * (1 - tuck) + up;
        const toe = Math.max(0, b - (long - 0.1)) / 0.1;
        return { p: [Math.sign(a) * out, top - 0.005 + up + (raise ? rolled(b) : 0) + crease * c3 * (1 - hang) + 0.02 * (1 - (a / reach) ** 2) - down - 0.05 * toe ** 2 + 0.012 * hang * Math.sin(b * folds * 0.7 + seed), b], shade: mix(0.8 + 0.24 * c3, 0.34 + 0.62 * f - 0.12 * hang, Math.min(1, hang * 1.6)), a, b };
      };
      pile.put(material, draped(cs, rs, (u, v) => lie(u, v).p, (u, v) => { const e = lie(u, v); return band ? [v, e.a / tile] : [e.a / tile, e.b / tile]; }, (u, v) => lie(u, v).shade), at(0, 0, 0));
    };
    under.put(x, -hz + long / 2, half * 2 + 0.75, long + 0.6);
    under.put(x, -hz + long / 2, half * 2 + 0.25, long + 0.15);
    return { at, over: cover };
  };
  const bed = bedstead(BED, true, true);
  bed.over(m.linen, { b0: 0.03, b1: 1.3, drop: 0.12, lift: 0.004, seed: 1, cols: 30, rows: 19, crease: 0.02, tuck: 1 });
  bed.over(m.spread, { b0: 0.98, b1: 1.6, drop: 0.24, lift: 0.014, seed: 3, folds: 17, wave: 0.045, slew: 0.34, cols: 32, rows: 12 });
  // Thrown back by whoever got up: the sheet's edge over the blanket, the blanket pushed down in a heap.
  bed.over(m.linen, { b0: 0.92, b1: 1.2, drop: 0.2, lift: 0.027, seed: 4, folds: 17, wave: 0.05, slew: 0.34, cols: 40, rows: 8, crease: 0.03 });
  bed.over(m.wool, { b0: 1.3, b1: 2.0, drop: 0.27, lift: 0.03, seed: 6, folds: 15, wave: 0.07, slew: 0.2, cols: 46, rows: 26, crease: 0.075, band: true });
  pile.put(m.pillow, plump(0.72, 0.46, 0.2, LOW ? 6 : 10, 1), bed.at(-0.03, 1.06, 0.17), [-1.0, 0.03, 0.02]);
  pile.put(m.pillow, plump(0.66, 0.42, 0.18, LOW ? 6 : 7, 4), bed.at(0.06, 1.12, 0.33), [-0.8, -0.14, 0.08]);
  const spare = bedstead(BAY, false, false);
  spare.over(m.linen, { b0: 0.03, b1: 0.72, drop: 0.12, lift: 0.004, seed: 11, cols: 20, rows: 9, crease: 0.008, tuck: 1 });
  spare.over(m.spread, { b0: 0.62, b1: 1.95, drop: 0.24, lift: 0.014, seed: 13, folds: 16, wave: 0.035, cols: 30, rows: 18, crease: 0.011 });
  spare.over(m.linen, { b0: 0.5, b1: 0.74, drop: 0.2, lift: 0.024, seed: 14, folds: 16, wave: 0.035, cols: 28, rows: 6, crease: 0.01 });
  pile.put(m.pillow, plump(0.68, 0.44, 0.19, LOW ? 6 : 9, 7), spare.at(0, 0.755, 0.26), [-1.42, 0.02, 0]);
  // A striped dressing gown over its foot rail.
  pile.put(m.gown, thrown([[0.2, 0.36], [0.15, 0.62], [0.06, 0.93], [0.0, 1.045], [-0.06, 0.94], [-0.09, 0.66], [-0.1, 0.4]], 0.5, { cols: 18, rows: 12, wave: 0.022, folds: 3, seed: 3, from: 0.5 }), spare.at(0.06, 0, BAY.long), [0, Math.PI / 2, 0]);

  ///////////////
  // The scanner
  ///////////////
  // An enamelled arch as thick as an arm is long, that runs over the bed on rails let into the floor.
  const scanner = new THREE.Group();
  room.add(scanner);
  const scan = lit('#4CF0DC', 1.5);
  {
    const arm = crew(scanner);
    const [R, y0] = [0.8, 0.98];
    const path = [[-R, 0.1, 0], [-R, 0.6, 0]];
    const n = LOW ? 14 : 26;
    for (let i = 0; i <= n; i += 1) { const a = Math.PI * (1 - i / n); path.push([Math.cos(a) * R, y0 + Math.sin(a) * R, 0]); }
    path.push([R, 0.6, 0], [R, 0.1, 0]);
    const flat = path.map(([x, y]) => [x, y]);
    // Its section: a hollow face toward the bed, a full rounded back.
    const section = [[-0.055, -0.03], [-0.076, -0.048], [-0.08, -0.115], [-0.062, -0.142], [-0.02, -0.152], [0.04, -0.138], [0.078, -0.09], [0.088, 0], [0.078, 0.09], [0.04, 0.138], [-0.02, 0.152], [-0.062, 0.142], [-0.08, 0.115], [-0.076, 0.048], [-0.055, 0.03]];
    arm.put(m.shell, swept(flat, section));
    arm.put(m.dark, swept(flat, [[-0.05, 0.036], [-0.05, -0.036]].reverse()));
    arm.put(scan, swept(flat, [[-0.053, -0.011], [-0.062, 0], [-0.053, 0.011]]));
    for (const z of [-0.1, 0.1]) arm.put(m.chrome, swept(flat, [[0.062, z - 0.014], [0.083, z], [0.062, z + 0.014]]));
    // Little lenses round its near face, and one behind.
    for (let i = 0; i < 9; i += 1) { const a = Math.PI * (0.04 + (i / 8) * 0.92); for (const f of [1]) { const p = [Math.cos(a) * (R + 0.005), y0 + Math.sin(a) * (R + 0.005), f * 0.148]; arm.put(m.brass, lathe([[0.026, 0], [0.024, 0.01], [0.017, 0.007]], 12, 0.001), p, [(f * Math.PI) / 2, 0, 0]); arm.put(i % 4 === 2 ? scan : mats.lens, new THREE.CircleGeometry(0.018, 9), [p[0], p[1], p[2] + f * 0.008], [0, f > 0 ? 0 : Math.PI, 0]); } }
    for (const s of [-1, 1]) {
      arm.put(m.paint, vessel([[0.12, 0.2, 0.03, 6], [0.125, 0.205, 0.05, 6], [0.125, 0.205, 0.15, 6], [0.1, 0.17, 0.2, 5], [0, 0, 0.2, 5]], 28), [s * R, 0, 0]);
      arm.put(m.brass, vessel([[0.127, 0.207, 0.1, 6], [0.132, 0.212, 0.112, 6], [0.127, 0.207, 0.125, 6]], 28), [s * R, 0, 0]);
      for (const z of [-0.13, 0.13]) arm.put(m.steel, lathe([[0, -0.02], [0.034, -0.02], [0.034, 0.02], [0, 0.02]], 9), [s * R, 0.036, z], [0, 0, Math.PI / 2]);
    }
    // A dial and a hand wheel on its shoulder, a cable looped from its crown.
    arm.put(m.brass, lathe([[0.075, 0], [0.075, 0.03], [0.066, 0.04], [0.064, 0.03], [0, 0.03]], 30), [0.62, y0 + 0.62, 0.13], [Math.PI / 2, 0, 0]);
    arm.put(m.gauge, new THREE.CircleGeometry(0.063, 24), [0.62, y0 + 0.62, 0.162]);
    arm.put(m.hose, block(0.004, 0.05, 0.002, 0.0005), [0.63, y0 + 0.635, 0.164], [0, 0, -0.7]);
    arm.put(m.brass, loop(0.07, 0.008), [R + 0.13, 0.82, 0], [0, Math.PI / 2, 0]);
    for (let k = 0; k < 3; k += 1) { const a = (k / 3) * Math.PI; arm.put(m.brass, rod([[R + 0.13, 0.82 + Math.cos(a) * 0.07, Math.sin(a) * 0.07], [R + 0.13, 0.82 - Math.cos(a) * 0.07, -Math.sin(a) * 0.07]], 0.005), [0, 0, 0]); }
    arm.put(m.steel, rod([[R + 0.07, 0.82, 0], [R + 0.14, 0.82, 0]], 0.012));
    arm.put(m.rubber, rod([[-R - 0.08, 0.5, -0.08], [-R - 0.14, 0.4, -0.12], [-R - 0.12, 0.12, -0.2], [-R - 0.1, 0.03, -0.34], [-R - 0.02, 0.03, -0.62]], 0.014, 22));
    arm.done();
  }
  for (const s of [-1, 1]) { pile.put(m.steel, block(0.045, 0.014, 2.3, 0.004), [BED.x + s * 0.8, 0.009, headZ + 1.02]); under.put(BED.x + s * 0.8, headZ + 1.0, 0.36, 2.4); }
  // The line it draws over whoever lies there.
  const beam = new THREE.Mesh(sheet(24, 1, (u, v) => { const x = mix(-0.52, 0.52, u); const e = Math.max(0, Math.abs(x) - 0.4); return [x, BED.top + 0.115 - e * e * 14, (0.5 - v) * 0.05]; }), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vAt; void main() { float d = abs(vAt.y - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.2, 0.9, 0.8) * (smoothstep(0.24, 0.05, d) + 0.3 * (1.0 - d)) * smoothstep(0.0, 0.08, vAt.x) * smoothstep(1.0, 0.92, vAt.x), 1.0); }' }));
  beam.renderOrder = 3;
  room.add(beam);

  ///////////////
  // The great lamp
  ///////////////
  // Seven lenses in one bronze dish, on a jointed arm from the vault's crown with a weight to balance it.
  {
    const [cx, cz] = [BED.x + 0.62, -3.62];
    pile.put(m.old, lathe([[0, 0], [0.03, 0], [0.04, 0.02], [0.05, 0.12], [0.1, 0.16], [0.16, 0.17], [0.2, 0.2], [0.21, 0.24]], 32), [cx, tall - 0.245, cz]);
    pile.put(m.brass, rod([[cx, tall - 0.2, cz], [cx, 3.72, cz]], 0.028));
    const joint = (p, turn, r = 0.06) => { pile.put(m.brass, lathe([[0, -0.055], [r * 0.7, -0.055], [r, -0.035], [r, 0.035], [r * 0.7, 0.055], [0, 0.055]], 18), p, turn); };
    const flatTurn = [Math.PI / 2, 0, 0];
    joint([cx, 3.72, cz], [0, 0, 0], 0.07);
    const elbow = [BED.x + 0.16, 3.62, -4.22];
    for (const o of [-0.03, 0.03]) pile.put(m.old, rod([[cx, 3.72 + o, cz], [elbow[0], elbow[1] + o, elbow[2]]], 0.013));
    const away = [cx + 0.55, 3.84, cz + 0.72];
    pile.put(m.old, rod([[cx, 3.72, cz], away], 0.016));
    pile.put(m.steel, lathe([[0, -0.11], [0.07, -0.11], [0.085, -0.09], [0.085, 0.09], [0.07, 0.11], [0, 0.11]], 26), away, [0, 0.65, Math.PI / 2, 'YXZ']);
    joint(elbow, [0, 0, 0]);
    const hub = [BED.x, 2.86, -4.42];
    pile.put(m.old, rod([elbow, [elbow[0] - 0.02, 3.3, elbow[2] - 0.02], [hub[0], 3.05, hub[2]], hub], 0.02, 14));
    joint(hub, flatTurn, 0.05);
    const dish = new THREE.Group();
    dish.position.set(BED.x, 2.62, -4.46);
    dish.rotation.set(0.24, 0, -0.1);
    room.add(dish);
    const p = crew(dish);
    p.put(m.paint, lathe([[0.555, -0.07], [0.562, -0.03], [0.53, 0.01], [0.42, 0.09], [0.28, 0.14], [0.12, 0.17], [0.09, 0.24], [0, 0.25]], LOW ? 26 : 52));
    p.put(m.brass, lathe([[0.54, -0.085], [0.556, -0.092], [0.575, -0.08], [0.575, -0.055], [0.56, -0.045]], LOW ? 26 : 52));
    p.put(m.brass, lathe([[0.425, 0.088], [0.432, 0.1], [0.414, 0.106], [0.406, 0.094]], LOW ? 20 : 40));
    p.put(m.steel, lathe([[0, -0.038], [0.5, -0.045], [0.548, -0.075]], LOW ? 24 : 44));
    const lens = lit('#FFFFFF', 2.6);
    lens.map = canvasTex(128, 128, drawLens);
    for (let k = 0; k < 7; k += 1) { const a = (k / 6) * TAU; const r = k < 6 ? 0.335 : 0; p.put(lens, new THREE.CircleGeometry(0.13, 20).rotateX(Math.PI / 2), [Math.cos(a) * r, -0.052, Math.sin(a) * r]); p.put(m.brass, lathe([[0.126, -0.012], [0.14, -0.024], [0.152, 0.008]], 27, 0.001), [Math.cos(a) * r, -0.05, Math.sin(a) * r]); }
    p.put(m.chrome, rod([[0, -0.07, 0.0], [0, -0.17, 0]], (t) => 0.013 + 0.008 * t, 5, 12));
    for (const s of [-1, 1]) p.put(m.brass, rod([[s * 0.55, -0.02, 0], [s * 0.64, -0.01, 0], [s * 0.64, 0.0, 0.16], [s * 0.53, -0.02, 0.17]], 0.011, 14));
    p.done();
  }

  ///////////////
  // Two hearts, watched
  ///////////////
  const screen = screenMaterial();
  {
    const g = new THREE.Group();
    g.position.set(BED.x - 0.86, 0, -5.52);
    g.rotation.set(0, 0.42, 0);
    room.add(g);
    const p = crew(g);
    for (let k = 0; k < 4; k += 1) { const a = (k / 4) * TAU + 0.3; p.put(m.steel, rod([[0, 0.16, 0], [Math.sin(a) * 0.14, 0.13, Math.cos(a) * 0.14], [Math.sin(a) * 0.25, 0.085, Math.cos(a) * 0.25]], (t) => 0.017 - 0.006 * t, 3)); p.put(m.rubber, loop(0.026, 0.01, 9), [Math.sin(a) * 0.25, 0.04, Math.cos(a) * 0.25], [0, a + 0.6, 0]); }
    p.put(m.chrome, rod([[0, 0.12, 0], [0, 1.26, 0]], 0.019));
    p.put(m.brass, lathe([[0.02, 0], [0.036, 0.01], [0.036, 0.05], [0.02, 0.06]], 20), [0, 0.86, 0]);
    // Its case: walnut-brown bakelite, round-shouldered, the tube bulging from a brass mouth.
    const lay = [Math.PI / 2, 0, 0];
    p.put(m.leather, vessel([[0, 0, -0.2, 5], [0.16, 0.13, -0.2, 5], [0.22, 0.17, -0.17, 5], [0.27, 0.22, -0.06, 5], [0.285, 0.235, 0.06, 5], [0.285, 0.235, 0.1, 5], [0.27, 0.22, 0.118, 5], [0.225, 0.172, 0.118, 5]], 44), [0, 1.5, 0], lay);
    p.put(m.brass, vessel([[0.228, 0.176, 0.112, 5], [0.228, 0.176, 0.128, 5], [0.216, 0.164, 0.132, 5], [0.204, 0.152, 0.118, 5], [0.2, 0.148, 0.1, 5]], 44), [0, 1.5, 0], lay);
    const tube = sheet(14, 10, (u, v) => { const [x, y] = [u * 2 - 1, v * 2 - 1]; return [x * 0.206 * (1 - 0.03 * y * y), y * 0.154 * (1 - 0.03 * x * x), 0.098 + 0.03 * (1 - x * x) * (1 - y * y) + 0.008]; });
    const glassy = new THREE.Mesh(tube, screen);
    glassy.position.set(0, 1.5, 0);
    g.add(glassy);
    for (let k = 0; k < 4; k += 1) p.put(k === 1 ? m.hose : m.brass, lathe([[0.018, 0], [0.016, 0.017], [0, 0.019]], 13), [-0.12 + k * 0.08, 1.3, 0.113], lay);
    p.put(m.brass, rod([[-0.1, 1.735, 0], [-0.09, 1.79, 0], [0.09, 1.79, 0], [0.1, 1.735, 0]], 0.009, 14));
    p.done();
    under.put(BED.x - 0.86, -5.52, 0.75, 0.75);
    pile.put(m.rubber, rod([[BED.x - 0.75, 1.32, -5.48], [BED.x - 0.62, 0.98, -5.4], [BED.x - 0.5, 0.86, -5.2], [BED.x - 0.36, 0.86, -5.0], [BED.x - 0.24, 0.8, -4.86]], 0.006, 26));
  }
  // The bottles hung beside it: thick glass, bright things in them, a fine tube from each.
  const drips = [];
  {
    const [sx, sz] = [BED.x + 0.84, -5.42];
    for (let k = 0; k < 4; k += 1) { const a = (k / 4) * TAU; pile.put(m.steel, rod([[sx, 0.14, sz], [sx + Math.sin(a) * 0.14, 0.12, sz + Math.cos(a) * 0.14], [sx + Math.sin(a) * 0.24, 0.075, sz + Math.cos(a) * 0.24]], 0.011, 3)); pile.put(m.rubber, new THREE.SphereGeometry(0.026, 7, 4), [sx + Math.sin(a) * 0.24, 0.036, sz + Math.cos(a) * 0.24]); }
    pile.put(m.chrome, rod([[sx, 0.1, sz], [sx, 2.12, sz]], 0.013));
    pile.put(m.brass, lathe([[0.014, 0], [0.026, 0.008], [0.026, 0.04], [0.014, 0.05]], 18), [sx, 1.1, sz]);
    [['#D8620A', 1, 0], ['#1FA05A', 0.86, 2.1], ['#6E1EC0', 0.94, 4.2]].forEach(([ink, s, a], k) => {
      const [x, z] = [sx + Math.sin(a) * 0.13, sz + Math.cos(a) * 0.13];
      pile.put(m.chrome, rod([[sx, 2.1, sz], [mix(sx, x, 0.5), 2.17, mix(sz, z, 0.5)], [x, 2.13, z], [x, 2.08, z]], 0.006, 12));
      const y = 2.07;
      pile.put(m.glass, lathe([[0.008, -0.27 * s], [0.018, -0.245 * s], [0.052, -0.2 * s], [0.055, -0.17 * s], [0.055, -0.04], [0.044, -0.015], [0.02, 0.012]], 18), [x, y, z]);
      const fluid = own(juice(std(ink, { rough: 0.15, flat: false }), 0.9), 0, 0.3);
      pile.put(fluid, lathe([[0, -0.255 * s], [0.015, -0.242 * s], [0.048, -0.198 * s], [0.0505, -0.17 * s], [0.0505, -0.08 - 0.03 * k], [0, -0.08 - 0.03 * k]], 20), [x, y, z]);
      pile.put(fluid, rod([[x, y - 0.27 * s, z], [x - 0.02, 1.5, z + 0.03], [sx - 0.16 - 0.04 * k, 1.12 - 0.05 * k, sz + 0.12], [BED.x + 0.5, 0.95, sz + 0.24 + 0.05 * k], [BED.x + 0.3, 0.82, sz + 0.5 + 0.05 * k]], 0.0036, 30, 5));
      drips.push([x, y - 0.255 * s, z]);
    });
    under.put(sx, sz, 0.7, 0.7);
  }

  ///////////////
  // The trolley
  ///////////////
  {
    const g = new THREE.Group();
    g.position.set(-0.92, 0, -3.05);
    g.rotation.y = 0.16;
    room.add(g);
    const p = crew(g);
    const tray = (y, n) => { p.put(m.enamel, vessel([[0.29, 0.175, y, 7], [0.31, 0.195, y + 0.004, 7], [0.322, 0.207, y + 0.03, 7], [0.33, 0.215, y + 0.034, 7], [0.33, 0.215, y + 0.028, 7], [0.318, 0.202, y + 0.024, 7], [0.304, 0.188, y + 0.012, 7], [0, 0, y + 0.012, 7]], n)); };
    tray(0.8, 38); tray(0.28, 24);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      p.put(m.chrome, rod([[sx * 0.3, 0.1, sz * 0.186], [sx * 0.3, 0.9, sz * 0.186]], 0.0115));
      p.put(m.chrome, new THREE.SphereGeometry(0.018, 6, 3), [sx * 0.3, 0.9, sz * 0.186]);
      p.put(m.rubber, loop(0.036, 0.013, 13), [sx * 0.3, 0.05, sz * 0.186], [0, 0.5 * sx + sz * 0.7, 0]);
      p.put(m.steel, lathe([[0, -0.01], [0.03, -0.006], [0.03, 0.006], [0, 0.01]].reverse(), 9), [sx * 0.3, 0.05, sz * 0.186], [Math.PI / 2, 0.5 * sx + sz * 0.7, 0, 'YXZ']);
    }
    for (const z of [-0.186, 0.186]) p.put(m.chrome, rod([[-0.3, 0.88, z], [0.3, 0.88, z]], 0.006));
    p.put(m.chrome, rod([[0.3, 0.9, -0.186], [0.4, 0.95, -0.17], [0.41, 0.95, 0], [0.4, 0.95, 0.17], [0.3, 0.9, 0.186]], 0.011, 24));
    // A cloth laid over it and hanging at one side, instruments set out in a row.
    p.put(m.linen, draped(20, 20, (u, v) => { const b = 0.16 - v * 0.52; const x = -0.265 + u * 0.33 + 0.02 * v; const past = Math.max(0, -0.195 - b); const c2 = creased(x * 1.4, b, 21); return [x + past * 0.1 * Math.sin(u * 9), 0.818 + 0.007 * c2 + (past > 0 ? 0.03 - past * 0.9 : 0.03 * ease(clamp((-b - 0.13) / 0.065))), past > 0 ? -0.228 - 0.016 * (0.5 + 0.5 * Math.sin(u * 17)) : b]; }, (u, v) => [u * 0.4, v * 0.52], (u, v) => 0.75 + 0.3 * creased(-0.265 + u * 0.33, 0.16 - v * 0.52, 21) - 0.3 * Math.max(0, v - 0.75)));
    const laid = (x, make, turn = 0) => make([x, 0.832, 0.01], turn);
    // Scissors and two forceps, their ring handles toward one.
    [[-0.225, 0.05, 0.15, 0.1], [-0.13, -0.06, 0.17, 0.05]].forEach(([x, turn, long, open]) => laid(x, (at, t) => {
      for (const s of [-1, 1]) { p.put(m.chrome, rod([[s * 0.017, 0, 0.09], [s * (0.006 + open * 0.05), 0.003, 0.03], [-s * open * 0.03, 0.003, -0.02], [-s * open * 0.1, 0.002, -long + 0.05]], (q) => 0.0042 - 0.0024 * q * q, 10, 6), at, [0, t, 0]); p.put(m.chrome, loop(0.0145, 0.0034, 16), [at[0] + (s * 0.02) * Math.cos(t) + 0.104 * Math.sin(t), at[1], at[2] + 0.104 * Math.cos(t) - s * 0.02 * Math.sin(t)], [Math.PI / 2, 0, 0]); }
      p.put(m.steel, knob(0.0055), [at[0], at[1] + 0.004, at[2]]);
    }, turn));
    // Scalpels.
    for (const [x, turn] of [[-0.06, 0.02], [-0.03, -0.05]]) { p.put(m.steel, block(0.007, 0.004, 0.11, 0.0015), [x, 0.836, 0.03], [0, turn, 0]); p.put(m.chrome, sheet(1, 6, (u, v) => [(u - 0.5) * 0.011 * (1 - v ** 3), 0, -v * 0.045]), [x, 0.837, -0.024], [0, turn, 0]); p.put(m.chrome, sheet(1, 6, (u, v) => [(0.5 - u) * 0.011 * (1 - v ** 3), 0, -v * 0.045]), [x, 0.836, -0.024], [0, turn, 0]); }
    // A glass syringe in a kidney dish, a paper bag of sweets that has split, a beaker of thermometers.
    const kidney = sheet(LOW ? 14 : 20, 5, (u, v) => { const a = u * TAU; const [s, y] = [[0.0, 0.004], [0.8, 0.005], [0.93, 0.024], [1.05, 0.028], [0.95, 0.02], [0.8, 0]][Math.round(v * 5)]; const r = 1 - 0.36 * Math.exp(-(((a - Math.PI / 2) / 0.62) ** 2)); return [Math.cos(a) * 0.115 * s * r, y, Math.sin(a) * 0.068 * s * r]; }, (u, v) => [u, v], true);
    const bright = plain('#C8D0D2', 0.12, 1, 0.1, 1.5, THREE.DoubleSide);
    p.put(bright, kidney, [0.19, 0.813, 0.095], [0, 0.35, 0]);
    p.put(m.glass, rod([[0.13, 0.827, 0.09], [0.22, 0.829, 0.115]], 0.011, 1, 14)); p.put(m.chrome, rod([[0.22, 0.829, 0.115], [0.262, 0.83, 0.127]], 0.004)); p.put(m.chrome, rod([[0.13, 0.827, 0.09], [0.075, 0.825, 0.075]], 0.0016, 1, 5));
    p.put(m.paper, draped(24, 5, (u, v) => { const a = u * TAU; const s = 1 + 0.08 * Math.sin(a * 5 + v * 9) * v; const r = Math.min(1, 0.6 + v * 6); return [Math.cos(a) * 0.044 * s * r * (1 + 0.14 * v), v * 0.12 + 0.008 * Math.sin(a * 6 + 1) * v, Math.sin(a) * 0.03 * s * r * (1 + 0.3 * v)]; }, (u, v) => [u, v], (u, v) => 0.6 + 0.35 * Math.sin(u * TAU * 5 + v * 9) * v + 0.2 * v), [0.18, 0.814, -0.1], [0, 0.7, 0.06]);
    ['#C8580A', '#8E0A14', '#2C7414', '#C88C0C', '#4A1478', '#C8407A'].forEach((ink, k) => { const at = k < 5 ? [0.18 + 0.017 * Math.cos(k * 2.2), 0.915 + 0.005 * (k % 3), -0.1 + 0.014 * Math.sin(k * 2.2)] : [0.09 + 0.028 * (k - 5), 0.822, -0.13 + 0.04 * hash(k)]; const sweet = plain(ink, 0.4, 0, 0, 0.1); p.put(sweet, lathe([[0, 0], [0.0095, 0.004], [0.0065, 0.013], [0.0085, 0.018], [0, 0.026]], 6, 0.0005), at, [k < 5 ? 0.4 : 1.5, k * 1.7, 0.3]); });
    // Below: a drum of dressings and folded towels.
    p.put(m.chrome, lathe([[0.1, 0], [0.108, 0.006], [0.108, 0.13], [0.115, 0.135], [0.115, 0.155], [0.105, 0.168], [0.014, 0.182], [0.012, 0.2], [0.022, 0.21], [0, 0.224]], 30), [-0.16, 0.293, 0]);
    for (let k = 0; k < 2; k += 1) p.put(m.linen, block(0.21 - k * 0.012, 0.036, 0.27 - 0.01 * k, 0.016, k), [0.12, 0.314 + k * 0.038, 0.0], [0, 0.05 * (k - 1), 0]);
    p.done();
    under.put(-0.92, -3.05, 1.05, 0.8, 0.16);
    under.put(-0.92, -3.05, 0.75, 0.55, 0.16);
  }

  ///////////////
  // Along the clock's wall
  ///////////////
  const east = (z, y, out) => [RIGHT - out, y, z];
  // A fireclay trough to scrub at: two basins, swan-necked taps with long levers, two globes over it.
  const taps = [];
  {
    const cz = -2.25;
    const [half, y0] = [0.86, 0.62];
    // A vessel's own x runs along the wall here.
    const turnV = [0, Math.PI / 2, 0];
    pile.put(m.clay, vessel([[half - 0.04, 0.19, y0, 9], [half - 0.01, 0.225, y0 + 0.02, 9], [half, 0.24, y0 + 0.06, 9], [half, 0.24, y0 + 0.22, 9], [half + 0.014, 0.254, y0 + 0.245, 9], [half, 0.24, y0 + 0.275, 9], [half - 0.045, 0.2, y0 + 0.275, 9], [half - 0.075, 0.17, y0 + 0.14, 8], [half - 0.12, 0.13, y0 + 0.09, 6], [0, 0, y0 + 0.082, 6]], 60), east(cz, 0, 0.25), turnV);
    pile.put(m.clay, block(0.05, 0.16, 0.36, 0.016), east(cz, y0 + 0.17, 0.25), [0, 0, 0]);
    pile.put(m.clay, block(2 * half + 0.02, 0.32, 0.03, 0.012), east(cz, y0 + 0.4, 0.02), EAST);
    // Bandy iron legs, waste and trap.
    for (const s of [-1, 1]) for (const o of LOW ? [0.42] : [0.1, 0.42]) pile.put(m.paint, rod([east(cz + s * 0.66, 0.64, o), east(cz + s * 0.7, 0.42, o + (o > 0.2 ? 0.04 : 0)), east(cz + s * 0.66, 0.14, o), east(cz + s * 0.7, 0.02, o + (o > 0.2 ? 0.03 : 0))], (t) => 0.028 - 0.01 * Math.sin(t * Math.PI), 14, 10));
    for (const s of [-1, 1]) { pile.put(m.brass, rod([east(cz + s * 0.43, 0.63, 0.25), east(cz + s * 0.43, 0.38, 0.25), east(cz + s * 0.43, 0.3, 0.21), east(cz + s * 0.43, 0.36, 0.15), east(cz + s * 0.43, 0.38, 0.0)], 0.022, 20)); pile.put(m.brass, lathe([[0.03, 0], [0.034, 0.006], [0.034, 0.03], [0.026, 0.04]], 18), east(cz + s * 0.43, 0.5, 0.25)); pile.put(m.chrome, lathe([[0.036, 0], [0.012, 0.002], [0, 0.002]], 14), east(cz + s * 0.43, y0 + 0.088, 0.25)); }
    pile.put(m.chrome, rod([east(cz - 0.75, 1.2, 0.055), east(cz + 0.75, 1.2, 0.055)], 0.014));
    for (const s of [-1, 1]) {
      const z = cz + s * 0.43;
      for (const o of [-0.09, 0.09]) {
        pile.put(m.chrome, lathe([[0.03, 0], [0.018, 0.02], [0.018, 0.05]], 12), east(z + o, 1.2, 0.0), [0, 0, Math.PI / 2]);
        pile.put(m.chrome, lathe([[0.02, -0.02], [0.027, 0.0], [0.024, 0.026], [0, 0.038]], 12), east(z + o, 1.2, 0.055), [0, 0, Math.PI / 2]);
        pile.put(m.chrome, rod([east(z + o, 1.2, 0.09), east(z + o * 1.35, 1.196, 0.17), east(z + o * 1.5, 1.21 + 0.03 * (o > 0), 0.27)], (t) => 0.006 + 0.005 * t ** 3, 10));
        pile.put(o > 0 ? m.hose : m.trim, new THREE.CircleGeometry(0.01, 12), east(z + o, 1.2, 0.0945), EAST);
      }
      pile.put(m.chrome, rod([east(z, 1.2, 0.055), east(z, 1.36, 0.06), east(z, 1.44, 0.12), east(z, 1.42, 0.2), east(z, 1.33, 0.225)], 0.013, 26));
      pile.put(m.chrome, lathe([[0.016, 0], [0.019, 0.004], [0.019, 0.02], [0.014, 0.026]], 16), east(z, 1.318, 0.2255));
      taps.push(east(z, 1.31, 0.226));
      
    }
    // Soap worn thin on its dish, a nail brush, a towel on a brass rail.
    pile.put(m.clay, vessel([[0.05, 0.035, 0, 3], [0.07, 0.05, 0.008, 3], [0.076, 0.055, 0.018, 3], [0.068, 0.047, 0.012, 3], [0, 0, 0.008, 3]], 26), east(cz, y0 + 0.277, 0.36), turnV);
    pile.put(plain('#A89A62', 0.35, 0, 0.1, 0.2), vessel([[0.02, 0.016, 0, 3], [0.036, 0.024, 0.006, 3], [0.036, 0.024, 0.014, 3], [0.024, 0.014, 0.022, 3], [0, 0, 0.022, 3]], 20), east(cz + 0.004, y0 + 0.287, 0.36), [0, 1.2, 0]);
    pile.put(m.walnut, block(0.1, 0.02, 0.04, 0.008), east(cz - 0.4, y0 + 0.292, 0.06), [0, Math.PI / 2 + 0.2, 0]);
    pile.put(m.linen, thrown([[0.0, -0.42], [0.006, -0.1], [0.018, 0.0], [0.034, -0.03], [0.04, -0.3], [0.036, -0.55]], 0.34, { cols: 11, rows: 9, wave: 0.014, folds: 2, seed: 9, from: 0.4 }), east(-3.42, 1.2, 0.09), [0, Math.PI, 0]);
    pile.put(m.brass, rod([east(-3.66, 1.2, 0.02), east(-3.66, 1.2, 0.072), east(-3.18, 1.2, 0.072), east(-3.18, 1.2, 0.02)], 0.009, 40, 9));
    // The globes on their brackets.
    const globe = own(std('#FFF1D8', { rough: 0.2, flat: false, emissive: '#FFB45C', ei: 1.5 }), 0, 0.3);
    for (const s of [-1, 1]) {
      const z = cz + s * 0.5;
      pile.put(m.brass, lathe([[0.055, 0], [0.055, 0.008], [0.04, 0.018], [0.018, 0.026], [0.014, 0.04]], 24), east(z, 1.74, 0), [0, 0, Math.PI / 2]);
      pile.put(m.brass, rod([east(z, 1.74, 0.03), east(z, 1.7, 0.1), east(z, 1.72, 0.17), east(z, 1.79, 0.18)], 0.01, 18));
      pile.put(m.brass, lathe([[0.012, 0], [0.034, 0.012], [0.052, 0.024], [0.054, 0.034], [0.046, 0.034]], 24), east(z, 1.775, 0.18));
      pile.put(globe, new THREE.SphereGeometry(0.1, LOW ? 12 : 20, LOW ? 8 : 10), east(z, 1.895, 0.18));
    }
    under.put(RIGHT - 0.28, cz, 0.85, 2.1);
  }
  // The cabinet of instruments: white enamelled steel, glass on three sides, chrome laid out on its shelves.
  {
    const [cz, w, d, y0, y1] = [-4.1, 1.16, 0.4, 0.72, 1.98];
    pile.put(m.enamel, block(w, y0 - 0.14, d, 0.016), east(cz, (y0 + 0.14) / 2, d / 2 + 0.01), EAST);
    for (const s of [-1, 1]) for (const o of [0.05, d - 0.03]) pile.put(m.chrome, lathe([[0.014, 0], [0.024, 0.14]], 9), east(cz + s * (w / 2 - 0.05), 0, o));
    for (const s of [-1, 1]) { pile.put(m.enamel, fascia(w / 2 - 0.03, y0 - 0.2, 0.014, 0.01), east(cz + s * w / 4, (y0 + 0.14) / 2, d + 0.01), EAST); pile.put(m.chrome, rod([east(cz + s * 0.05, 0.5, d + 0.02), east(cz + s * 0.05, 0.5, d + 0.045), east(cz + s * 0.05, 0.38, d + 0.045), east(cz + s * 0.05, 0.38, d + 0.02)], 0.006, 16)); }
    const backlight = own(std('#4A4436', { rough: 0.5, flat: false, emissive: '#FFFFFF', ei: 0.62 }), 0.1);
    backlight.emissiveMap = canvasTex(256, 256, (pen, w2, h) => { for (let k = 0; k < 4; k += 1) { const g = pen.createLinearGradient(0, (k * h) / 4, 0, ((k + 1) * h) / 4); g.addColorStop(0, '#FFE8BC'); g.addColorStop(0.16, '#B0905C'); g.addColorStop(1, '#241A10'); pen.fillStyle = g; pen.fillRect(0, (k * h) / 4, w2, h / 4 + 1); } if ('filter' in pen) pen.filter = 'blur(1.2px)'; for (let k = 0; k < 4; k += 1) for (let i = 0; i < 15; i += 1) { const x = (i + 0.5) * (w2 / 15); const [y, l] = [(k * h) / 4 + 6, 20 + 26 * hash(i * 3 + k * 7)]; pen.strokeStyle = 'rgba(30,22,14,0.8)'; pen.lineWidth = 1.6; pen.beginPath(); pen.moveTo(x - 2, y); pen.lineTo(x + 1.6, y + l); pen.moveTo(x + 2, y); pen.lineTo(x - 1.6, y + l); pen.stroke(); ring(pen, x - 2.5, y + l + 2, 2.4); ring(pen, x + 2.5, y + l + 2, 2.4); } if ('filter' in pen) pen.filter = 'none'; });
    pile.put(backlight, new THREE.PlaneGeometry(w - 0.04, y1 - y0), east(cz, (y0 + y1) / 2, 0.03), EAST);
    for (const s of [-1, 1]) for (const o of [0.03, d - 0.01]) pile.put(m.enamel, new THREE.BoxGeometry(0.034, y1 - y0, 0.034), east(cz + s * (w / 2 - 0.017), (y0 + y1) / 2, o), EAST);
    pile.put(m.enamel, new THREE.BoxGeometry(0.03, y1 - y0, 0.026), east(cz, (y0 + y1) / 2, d - 0.006), EAST);
    pile.put(m.enamel, vessel([[w / 2, d / 2 + 0.01, 0, 12], [w / 2 + 0.03, d / 2 + 0.035, 0.02, 12], [w / 2 + 0.03, d / 2 + 0.035, 0.05, 12], [w / 2, d / 2, 0.08, 10], [w / 2 - 0.14, d / 2 - 0.1, 0.12, 8], [0, 0, 0.13, 8]], 40), east(cz, y1 - 0.01, d / 2), [0, Math.PI / 2, 0]);
    for (const s of [-1, 1]) { pile.put(m.pane, face(w / 2 - 0.05, y1 - y0 - 0.02), east(cz + s * w / 4, (y0 + y1) / 2, d - 0.004), EAST); pile.put(m.pane, face(d - 0.06, y1 - y0 - 0.02), east(cz + s * (w / 2 - 0.012), (y0 + y1) / 2, d / 2), [0, s > 0 ? 0 : Math.PI, 0]); pile.put(m.chrome, lathe([[0.008, 0], [0.008, 0.014], [0.015, 0.02], [0.012, 0.03], [0, 0.032]], 14), east(cz + s * 0.03, 1.3, d + 0.004), [0, 0, Math.PI / 2]); }
    const shelfGap = (y1 - y0) / 4;
    for (let j = 1; j < 4; j += 1) pile.put(m.glass, block(w - 0.06, 0.008, d - 0.06, 0.002), east(cz, y0 + j * shelfGap, d / 2), EAST);
    // Rows of forceps and shears stood in racks, a bone saw.
    const rack = (z, y, k) => { const lean = 0.05 * (hash(k) - 0.5); const h = 0.15 + 0.07 * hash(k * 3); for (const s of [-1, 1]) { pile.put(m.chrome, rod([east(z + s * 0.016, y + 0.02, 0.2), east(z + s * (0.004 + 0.01 * hash(k * 5)), y + h * 0.55, 0.2 + lean), east(z - s * 0.006 * hash(k), y + h, 0.2 + lean * 2)], 0.0042, 1, 4)); pile.put(m.chrome, loop(0.015, 0.0034, 9), east(z + s * 0.018, y + 0.012, 0.2), EAST); } };
    for (let k = 0; k < 4; k += 1) rack(cz - 0.42 + k * 0.24, y0 + 2 * shelfGap + 0.012, k + 40);
    pile.put(m.chrome, lathe([[0.075, 0], [0.09, 0.008], [0.095, 0.05], [0.1, 0.052], [0.092, 0.046], [0.084, 0.012], [0, 0.008]], 32), east(cz + 0.2, y0 + 3 * shelfGap + 0.005, 0.2));
    pile.put(m.chrome, lathe([[0.05, 0], [0.056, 0.006], [0.056, 0.1], [0.06, 0.104], [0.06, 0.12], [0.01, 0.13], [0.015, 0.145], [0, 0.15]], 26), east(cz + 0.42, y0 + 3 * shelfGap + 0.005, 0.18));
    for (const [z, h, k, kind, ink] of [[-0.06, 0.2, 920, 5, 8], [0.12, 0.16, 921, 3, 4], [0.28, 0.22, 922, 0, 9], [0.45, 0.18, 923, 1, 7]]) store.put(east(cz + z, y0 + shelfGap + 0.005, 0.2), h, k, { shape: kind, ink });
    pile.put(m.steel, sheet(1, 1, (u, v) => [(u - 0.5) * 0.3, v * 0.07 * (1 - 0.4 * u), 0]), east(cz - 0.1, y0 + 0.02, 0.18), EAST);
    pile.put(m.walnut, rod([east(cz + 0.05, y0 + 0.05, 0.18), east(cz + 0.16, y0 + 0.06, 0.18), east(cz + 0.2, y0 + 0.03, 0.18)], 0.013, 10));
    for (let k = 0; k < 2; k += 1) pile.put(m.linen, block(0.24, 0.05, 0.2, 0.02, k + 5), east(cz + 0.38, y0 + 0.03 + k * 0.05, 0.2), EAST);
    pile.put(m.chrome, vessel([[0.16, 0.08, 0, 7], [0.17, 0.09, 0.01, 7], [0.17, 0.09, 0.09, 7], [0.176, 0.096, 0.095, 7], [0.176, 0.096, 0.11, 7], [0, 0, 0.12, 7]], 32), east(cz - 0.36, y0 + 0.005, 0.2), [0, Math.PI / 2, 0]);
    under.put(RIGHT - 0.24, cz, 0.85, 1.6);
  }
  // The clock over them: an opal dial lit from behind, in a bronze case.
  const hands = [];
  {
    const dial = own(std('#6A5A40', { rough: 0.2, flat: false, emissive: '#FFFFFF', ei: 0.85 }), 0.2, 0.3);
    dial.emissiveMap = canvasTex(px(512), px(512), drawDial);
    pile.put(dial, new THREE.CircleGeometry(0.58, 56), [RIGHT - 0.05, CLOCK[1], CLOCK[2]], EAST);
    pile.put(m.old, lathe([[0.72, 0], [0.72, 0.035], [0.67, 0.075], [0.62, 0.11], [0.58, 0.11], [0.565, 0.045]], 66), [RIGHT, CLOCK[1], CLOCK[2]], [0, 0, Math.PI / 2]);
    pile.put(m.brass, lathe([[0.606, 0.11], [0.592, 0.123], [0.578, 0.108]], 66, 0.002), [RIGHT, CLOCK[1], CLOCK[2]], [0, 0, Math.PI / 2]);
    for (const [long, wide2, out] of [[0.34, 0.026, 0.066], [0.48, 0.017, 0.074], [0.5, 0.005, 0.082]]) {
      const hand = new THREE.Mesh(shape([[-wide2 * 0.5, -0.09], [wide2 * 0.5, -0.09], [wide2 * 0.5, long * 0.55], [wide2 * 1.3, long * 0.68], [0, long], [-wide2 * 1.3, long * 0.68], [-wide2 * 0.5, long * 0.55]]), out > 0.08 ? basic('#8A1C10') : basic('#120A06'));
      hand.position.set(RIGHT - out, CLOCK[1], CLOCK[2]);
      hand.rotation.order = 'YXZ';
      hand.rotation.y = -Math.PI / 2;
      room.add(hand);
      hands.push(hand);
    }
    pile.put(m.brass, knob(0.028), [RIGHT - 0.08, CLOCK[1], CLOCK[2]]);
  }

  ///////////////
  // The curtained bay
  ///////////////
  // The locker by its bed: a lamp under green glass, a flask of tea and its cup, a satsuma.
  {
    const [x, z, w, d, top] = [0.68, -6.95, 0.36, 0.38, 0.76];
    pile.put(m.enamel, block(w, top - 0.12, d, 0.014), [x, (top + 0.1) / 2 - 0.02, z]);
    pile.put(m.marble, block(w + 0.03, 0.024, d + 0.03, 0.008), [x, top - 0.02, z]);
    pile.put(m.enamel, fascia(w - 0.03, 0.12, 0.014, 0.01), [x, top - 0.115, z + d / 2]);
    pile.put(m.enamel, fascia(w - 0.03, top - 0.35, 0.014, 0.01), [x, (top - 0.09) / 2 + 0.01, z + d / 2]);
    pile.put(m.chrome, lathe([[0.007, 0], [0.007, 0.012], [0.014, 0.018], [0.01, 0.027], [0, 0.028]], 14), [x, top - 0.115, z + d / 2 + 0.012], [Math.PI / 2, 0, 0]);
    pile.put(m.chrome, lathe([[0.007, 0], [0.007, 0.012], [0.014, 0.018], [0.01, 0.027], [0, 0.028]], 14), [x + 0.13, 0.36, z + d / 2 + 0.012], [Math.PI / 2, 0, 0]);
    for (const a of [-1, 1]) for (const b of [-1, 1]) pile.put(m.rubber, new THREE.OctahedronGeometry(0.032), [x + a * 0.15, 0.03, z + b * 0.15]);
    const [lx, lz] = [x + 0.03, z - 0.07];
    pile.put(m.brass, lathe([[0.075, 0], [0.078, 0.006], [0.07, 0.016], [0.03, 0.026], [0.014, 0.05], [0.012, 0.12], [0.02, 0.14], [0.02, 0.16], [0.01, 0.18], [0.009, 0.3]], 30), [lx, top - 0.008, lz]);
    const shade = own(std('#0E5A38', { rough: 0.1, flat: false, side: THREE.DoubleSide, emissive: '#0A5A30', ei: 0.7 }), 0, 0.5);
    pile.put(shade, lathe([[0.15, 0.27], [0.152, 0.28], [0.145, 0.32], [0.11, 0.37], [0.05, 0.4], [0.022, 0.41]], 40), [lx, top - 0.008, lz]);
    pile.put(lit('#FFDFA0', 1.8), new THREE.SphereGeometry(0.042, 10, 6), [lx, top + 0.29, lz]);
    pile.put(m.fruit, new THREE.SphereGeometry(0.032, 11, 7), [x - 0.1, top + 0.021, z + 0.11], [0.3, 0, 0.2], [1.06, 0.88, 1.06]);
    pile.put(m.trim, lathe([[0.006, 0], [0.007, 0.003], [0, 0.005]], 8), [x - 0.1, top + 0.049, z + 0.11]);
    pile.put(plain('#7A1E16', 0.28, 0.1, 0.3, 0.4), lathe([[0.042, 0], [0.044, 0.006], [0.044, 0.2], [0.03, 0.225]], 26), [x - 0.12, top - 0.008, z - 0.03]);
    pile.put(m.chrome, lathe([[0.03, 0.225], [0.034, 0.228], [0.034, 0.275], [0.03, 0.282], [0, 0.284]], 24), [x - 0.12, top - 0.008, z - 0.03]);
    pile.put(m.clay, lathe([[0.02, 0], [0.03, 0.003], [0.058, 0.01], [0.062, 0.014], [0.05, 0.012], [0, 0.006]], 30), [x + 0.075, top - 0.008, z + 0.1]);
    pile.put(m.clay, lathe([[0.017, 0.006], [0.022, 0.012], [0.034, 0.04], [0.038, 0.058], [0.0355, 0.058], [0.031, 0.04], [0.02, 0.016], [0, 0.013]], 30), [x + 0.075, top - 0.008, z + 0.1]);
    pile.put(m.clay, rod([[x + 0.11, top + 0.04, z + 0.1], [x + 0.134, top + 0.036, z + 0.105], [x + 0.13, top + 0.014, z + 0.105], [x + 0.102, top + 0.014, z + 0.1]], 0.004, 12, 7));
    pile.put(plain('#5A2A0C', 0.05, 0, 0, 0.3), new THREE.CircleGeometry(0.034, 24).rotateX(-Math.PI / 2), [x + 0.075, top + 0.042, z + 0.1]);
    under.put(x, z, 0.75, 0.75);
  }
  // Its curtain, on a rail bent round the bay.
  const rail = new THREE.CatmullRomCurve3([[-0.2, 0, -BACK], [-0.2, 0, -6.4], [-0.2, 0, -5.5], [-0.1, 0, -5.12], [0.2, 0, -4.98], [1.0, 0, -4.98], [RIGHT, 0, -4.98]].map(([x, , z]) => new THREE.Vector3(x, 2.36, z)), false, 'catmullrom', 0.25);
  pile.put(m.chrome, rod(rail.getSpacedPoints(24).map((p) => p.toArray()), 0.014, 48, 7));
  for (const t of [0.3, 0.52, 0.8]) { const p = rail.getPointAt(t); pile.put(m.chrome, rod([[p.x, 2.36, p.z], [p.x, t < 0.4 ? 5.0 : 5.6, p.z]], 0.006)); pile.put(m.brass, new THREE.SphereGeometry(0.024, 7, 4), [p.x, 2.36, p.z]); }
  const hung = (from, to, folds, deep, seed, cols2, still = 0) => {
    const at = (u, v) => {
      const p = rail.getPointAt(mix(from, to, u));
      const n = rail.getTangentAt(mix(from, to, u));
      const w = Math.sin(u * TAU * folds + 0.7 * Math.sin(v * 2.4 + seed) + 0.8 * Math.sin(u * 7 + seed));
      const f = w * mix(deep * 0.55, deep, ease(v)) + 0.018 * Math.sin(u * 23 + v * 3 + seed) * v;
      return { p: [p.x + n.z * f + still * v * 0.05, mix(2.31, 0.24, v) + 0.012 * Math.sin(u * 19 + seed) * v - 0.018 * Math.max(0, 1 - v * 14) * Math.abs(Math.sin(u * folds * Math.PI)), p.z - n.x * f], w };
    };
    pile.put(m.curtain, draped(cols2, 9, (u, v) => at(u, v).p, (u, v) => [u * folds * 0.34, 2.07 * (1 - v)], (u, v) => 0.42 + 0.3 * (at(u, v).w + 1) * 0.95));
    for (let k = 0; k <= folds; k += 2) { const p = rail.getPointAt(mix(from, to, k / folds)); pile.put(m.brass, new THREE.TorusGeometry(0.021, 0.0035, 3, 5), [p.x, 2.342, p.z], [0, k * 0.7, 0]); }
  };
  hung(0.012, 0.27, 8, 0.055, 2, 80);
  hung(0.925, 0.992, 4, 0.075, 5, 40);
  under.put(-0.2, -6.55, 0.5, 1.5);
  under.put(1.8, -4.98, 0.6, 0.45);

  ///////////////
  // The tank
  ///////////////
  // Where the ship's own cuttings are brought on: a glass drum of green water, a young coral in it.
  const water = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } }, side: THREE.BackSide,
    vertexShader: 'varying vec3 vAt; varying vec3 vN; void main() { vAt = position; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float time; varying vec3 vAt; varying vec3 vN;
      void main() {
        float a = atan(vAt.x, vAt.z);
        float h = clamp((vAt.y - 0.5) / 1.7, 0.0, 1.0);
        float rays = 0.5 + 0.25 * sin(a * 9.0 + sin(vAt.y * 3.0 + time * 0.5) * 1.4 + time * 0.3) + 0.25 * sin(a * 17.0 - time * 0.4 + vAt.y * 2.0);
        vec3 c = mix(vec3(0.004, 0.05, 0.04), vec3(0.03, 0.42, 0.26), pow(h, 1.6));
        c += vec3(0.32, 0.3, 0.09) * exp(-h * 7.0);
        c *= 0.65 + 0.6 * rays * h;
        c *= 0.45 + 0.75 * pow(abs(vN.z), 0.8);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const [tx, tz] = [TANK.x, -TANK.d];
  const bubbles = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.009, 0), basic('#B8FFE0', { opacity: 0.6 }), LOW ? 10 : 20);
  {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.72, LOW ? 24 : 44, 1, true).translate(0, 1.36, 0), water);
    drum.position.set(tx, 0, tz);
    room.add(drum);
    const surface = basic('#FFFFFF', { side: THREE.DoubleSide });
    surface.map = canvasTex(64, 64, (pen, w) => { const g = pen.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, '#9AF0C8'); g.addColorStop(0.7, '#3CA880'); g.addColorStop(1, '#0E4A38'); pen.fillStyle = g; pen.fillRect(0, 0, w, w); });
    pile.put(surface, new THREE.CircleGeometry(0.425, 26), [tx, 2.12, tz], [Math.PI / 2, 0, 0]);
    const thick = LOW ? 28 : 44;
    pile.put(m.glass, lathe([[0.44, 0.46], [0.44, 2.26]], thick), [tx, 0, tz]);
    pile.put(m.old, lathe([[0.56, 0], [0.56, 0.06], [0.5, 0.12], [0.5, 0.33], [0.53, 0.36], [0.53, 0.42], [0.47, 0.5], [0.44, 0.46], [0, 0.46]], thick), [tx, 0, tz]);
    pile.put(m.old, lathe([[0, 2.2], [0.44, 2.2], [0.47, 2.17], [0.53, 2.26], [0.53, 2.33], [0.44, 2.43], [0.24, 2.53], [0.09, 2.57], [0.05, 2.7]], thick), [tx, 0, tz]);
    for (const y of [0.39, 2.295]) for (let k = 0; k < 12; k += 1) { const a = (k / 12) * TAU; pile.put(m.brass, new THREE.OctahedronGeometry(0.018), [tx + Math.sin(a) * 0.532, y, tz + Math.cos(a) * 0.532]); }
    for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU + 0.26; pile.put(m.brass, rod([[tx + Math.sin(a) * 0.475, 0.44, tz + Math.cos(a) * 0.475], [tx + Math.sin(a) * 0.475, 2.26, tz + Math.cos(a) * 0.475]], 0.013)); }
    pile.put(m.brass, loop(0.472, 0.013), [tx, 1.36, tz], [Math.PI / 2, 0, 0]);
    // Its pipes go up to the vault and off along the wall; a gauge and a valve face the room.
    pile.put(m.brass, rod([[tx, 2.62, tz], [tx, 3.6, tz], [tx - 0.03, 4.3, tz - 0.08], [tx - 0.06, 5.0, tz - 0.12], [tx - 0.06, 5.75, tz - 0.12]], 0.045, 20));
    pile.put(m.brass, rod([[tx + 0.2, 2.5, tz + 0.05], [tx + 0.3, 2.8, tz], [tx + 0.32, 3.0, -BACK + 0.08], [tx + 0.32, 3.5, -BACK + 0.06], [tx - 0.9, 3.6, -BACK + 0.06]], 0.02, 40));
    pile.put(m.brass, lathe([[0.075, 0], [0.078, 0.03], [0.068, 0.04], [0.066, 0.03], [0, 0.03]], 28), [tx + 0.06, 0.235, tz + 0.49], [Math.PI / 2, 0, 0]);
    pile.put(m.gauge, new THREE.CircleGeometry(0.066, 24), [tx + 0.06, 0.235, tz + 0.522]);
    pile.put(m.hose, block(0.005, 0.055, 0.002, 0.0005), [tx + 0.048, 0.25, tz + 0.524], [0, 0, 0.6]);
    pile.put(m.hose, loop(0.05, 0.009, 24), [tx + 0.32, 0.23, tz + 0.45], [0, 0.6, 0]);
    pile.put(m.brass, rod([[tx + 0.24, 0.23, tz + 0.4], [tx + 0.32, 0.23, tz + 0.46]], 0.012));
    // The cutting: a knuckled stem that forks and forks again.
    const twig = (list, r, s) => pile.put(bone, growth(list, r, r, 0.35, 12, 5, s, 0.5), [tx, 0, tz]);
    twig([[0, 0.42, 0], [0.03, 0.72, 0.02], [-0.02, 1.0, 0.03], [0.02, 1.26, 0]], 0.062, 3);
    twig([[0.02, 0.75, 0.02], [0.13, 0.95, 0.06], [0.17, 1.2, 0.03], [0.24, 1.42, 0.05]], 0.036, 5);
    twig([[-0.01, 0.9, 0.03], [-0.12, 1.08, 0.0], [-0.17, 1.34, 0.05], [-0.14, 1.6, 0.08]], 0.034, 7);
    twig([[0.0, 1.18, 0], [0.06, 1.38, -0.05], [0.05, 1.6, -0.04], [0.1, 1.78, 0.0]], 0.03, 9);
    twig([[-0.01, 0.62, 0.02], [-0.1, 0.72, 0.1], [-0.2, 0.92, 0.12]], 0.028, 11);
    twig([[0.16, 1.16, 0.04], [0.12, 1.36, 0.12], [0.15, 1.52, 0.14]], 0.022, 13);
    bubbles.frustumCulled = false;
    room.add(bubbles);
    under.put(tx, tz, 1.7, 1.7);
    under.put(tx, tz, 1.35, 1.35);
  }

  ///////////////
  // The wheeled chair
  ///////////////
  {
    const g = new THREE.Group();
    g.position.set(-5.2, 0, -3.62);
    g.rotation.y = 0.75;
    room.add(g);
    const p = crew(g);
    for (const s of [-1, 1]) {
      const x = s * 0.29;
      p.put(m.rubber, loop(0.3, 0.014, 44), [x, 0.315, -0.08], [0, Math.PI / 2, 0]);
      p.put(m.chrome, loop(0.283, 0.0084, 38), [x, 0.315, -0.08], [0, Math.PI / 2, 0]);

      for (let k = 0; k < 16; k += 1) { const a = (k / 16) * TAU; p.put(m.steel, rod([[x + s * 0.018 * (k % 2 ? 1 : -1), 0.315 + Math.cos(a + 0.2) * 0.026, -0.08 + Math.sin(a + 0.2) * 0.026], [x, 0.315 + Math.cos(a) * 0.282, -0.08 + Math.sin(a) * 0.282]], 0.0022, 1, 3)); }
      p.put(m.brass, lathe([[0.02, -0.035], [0.034, -0.03], [0.034, 0.03], [0.02, 0.035]], 16), [x, 0.315, -0.08], [0, 0, Math.PI / 2]);
      p.put(m.rubber, loop(0.08, 0.012, 18), [s * 0.23, 0.092, 0.34], [0, Math.PI / 2 + 0.3, 0]);
      // Back post, arm and leg in one bent piece of wood.
      p.put(m.walnut, rod([[s * 0.235, 1.12, -0.36], [s * 0.235, 0.8, -0.27], [s * 0.235, 0.47, -0.2]], (t) => 0.018, 12, 10));
      p.put(m.walnut, rod([[s * 0.235, 0.74, -0.27], [s * 0.25, 0.75, -0.05], [s * 0.25, 0.745, 0.16], [s * 0.245, 0.69, 0.23], [s * 0.235, 0.47, 0.22], [s * 0.225, 0.17, 0.32]], 0.018, 30, 10));
      p.put(m.brass, rod([[s * 0.235, 1.1, -0.355], [s * 0.235, 1.12, -0.42], [s * 0.235, 1.1, -0.47]], 0.011, 8));
      p.put(m.walnut, rod([[s * 0.235, 1.105, -0.455], [s * 0.235, 1.08, -0.54]], 0.018, 1, 12));
      p.put(m.steel, rod([[s * 0.235, 0.44, 0.2], [s * 0.23, 0.2, 0.33], [s * 0.23, 0.17, 0.34]], 0.01, 8));
      p.put(m.walnut, rod([[s * 0.235, 0.47, -0.2], [s * 0.235, 0.47, 0.22]], 0.02, 1, 10));
    }
    p.put(m.steel, rod([[-0.3, 0.315, -0.08], [0.3, 0.315, -0.08]], 0.012));
    p.put(m.walnut, rod([[-0.235, 0.47, 0.22], [0.235, 0.47, 0.22]], 0.02)); p.put(m.walnut, rod([[-0.235, 0.47, -0.2], [0.235, 0.47, -0.2]], 0.02));
    p.put(m.walnut, rod([[-0.235, 1.09, -0.35], [-0.12, 1.13, -0.365], [0.12, 1.13, -0.365], [0.235, 1.09, -0.35]], 0.02, 16));
    p.put(m.cane, sheet(8, 8, (u, v) => [(u - 0.5) * 0.45, 0.478 - 0.022 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI), 0.22 - v * 0.42], (u, v) => [u * 0.45, v * 0.42]));
    p.put(m.cane, sheet(8, 10, (u, v) => { const y = mix(0.52, 1.1, v); return [(u - 0.5) * 0.45, y, -0.215 - 0.24 * (y - 0.5) * 0.98 + -0.02 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI)]; }, (u, v) => [u * 0.45, v * 0.6]));
    for (const s of [-1, 1]) p.put(m.walnut, block(0.18, 0.016, 0.14, 0.006), [s * 0.11, 0.15, 0.37], [-0.35, 0, 0]);
    // A tartan rug's worth of red wool folded over one arm.
    p.put(m.wool, thrown([[-0.12, -0.3], [-0.08, -0.1], [-0.03, 0.0], [0.03, 0.0], [0.07, -0.12], [0.1, -0.34]], 0.3, { cols: 10, rows: 12, wave: 0.014, folds: 1.6, seed: 4, from: 0.55 }), [0.25, 0.79, -0.02]);
    p.done();
    under.put(-5.2, -3.62, 1.25, 1.25);
    under.put(-5.2, -3.57, 0.8, 0.8);
  }

  ///////////////
  // Beside the door
  ///////////////
  {
    const z = -FRONT;
    const sight = own(std('#1A140C', { rough: 0.3, flat: false, emissive: '#FFFFFF', ei: 0.9 }), 0.2, 0.2);
    sight.emissiveMap = canvasTex(px(384), px(576), drawSight);
    pile.put(sight, new THREE.PlaneGeometry(0.5, 0.75), [1.3, 1.68, z - 0.05], IN);
    pile.put(m.walnut, swept([[-0.25, -0.375], [-0.25, 0.375], [0.25, 0.375], [0.25, -0.375]], [[-0.006, 0.045], [0, 0.06], [0.022, 0.068], [0.044, 0.056], [0.052, 0.02], [0.052, 0]], true), [1.3, 1.68, z], IN);
    // Over the door, the ward's bells on their curled springs, one to each bed there has ever been.
    pile.put(m.walnut, new THREE.BoxGeometry(1.5, 0.15, 0.03), [0, 2.62, z - 0.016]);
    for (let k = 0; k < 4; k += 1) {
      const x = -0.6 + k * 0.4;
      pile.put(m.brass, rod(Array.from({ length: 15 }, (_, i) => { const a = i * 0.72; const r = 0.05 - i * 0.0027; return [x + Math.cos(a) * r, 2.62 + Math.sin(a) * r, z - 0.045]; }), 0.0034, 14, 3));
      pile.put(m.brass, rod([[x + 0.05, 2.62, z - 0.045], [x + 0.055, 2.56, z - 0.055], [x + 0.03, 2.525, z - 0.07]], 0.0034, 3, 3));
      pile.put(m.brass, lathe([[0.045, 0], [0.036, 0.014], [0.026, 0.05], [0.012, 0.062], [0, 0.066]], 20, 0.002), [x + 0.03, 2.462, z - 0.07], [0, 0, 0.16 * (hash(k * 3) - 0.3)]);
    }
    // Old plates, framed, no two hung quite true.
    const plates = own(std('#FFFFFF', { rough: 0.35, flat: false }), 0.15, 0.25);
    plates.map = canvasTex(px(1248), px(416), drawPlates);
    [[-1.0, 2.1, 0.36, 0.48, 0.01], [-1.72, 2.62, 0.42, 0.56, -0.012], [1.13, 2.76, 0.4, 0.54, 0.014], [1.64, 2.68, 0.36, 0.48, -0.02]].forEach(([x, y, a, b, tilt], k) => {
      const g = new THREE.PlaneGeometry(a, b);
      const uv = g.attributes.uv;
      for (let i = 0; i < 4; i += 1) uv.setX(i, (uv.getX(i) + k) / 4);
      pile.put(plates, g, [x, y, z - 0.012], [0, Math.PI, tilt]);
      pile.put(k % 2 ? m.old : m.walnut, swept([[-a / 2, -b / 2], [-a / 2, b / 2], [a / 2, b / 2], [a / 2, -b / 2]], [[-0.004, 0.014], [0, 0.03], [0.018, 0.036], [0.034, 0.024], [0.036, 0]], true), [x, y, z], [0, Math.PI, tilt]);
    });
    // A child's gas mask on a peg: round eyes, a tin for a mouth.
    const c2 = [-1.35, 1.58, z - 0.085];
    pile.put(m.walnut, new THREE.BoxGeometry(0.42, 0.09, 0.022), [c2[0], c2[1] + 0.2, z - 0.012]);
    for (const s of [-1, 0, 1]) pile.put(m.brass, rod([[c2[0] + s * 0.14, c2[1] + 0.2, z - 0.02], [c2[0] + s * 0.14, c2[1] + 0.19, z - 0.055], [c2[0] + s * 0.14, c2[1] + 0.225, z - 0.075]], 0.006, 10));
    const mask = new THREE.SphereGeometry(1, LOW ? 10 : 16, LOW ? 7 : 9);
    { const e = mask.attributes.position; for (let i = 0; i < e.count; i += 1) { const [x, y, q] = [e.getX(i), e.getY(i), e.getZ(i)]; e.setXYZ(i, x * 0.084 * (y < 0 ? 1 - 0.36 * y * y : 1 - 0.1 * y * y), y * 0.12, q * 0.07 - (y < -0.15 && q < 0 ? 0.022 * Math.sin(-y * 2.4) : 0)); } mask.computeVertexNormals(); }
    pile.put(plain('#2A2822', 0.45, 0, 0.7, 0.3), mask, c2);
    for (const s of [-1, 1]) { pile.put(m.steel, lathe([[0.034, 0], [0.038, 0.004], [0.038, 0.014], [0.031, 0.02], [0.028, 0.013]], 24), [c2[0] + s * 0.04, c2[1] + 0.026, c2[2] - 0.054], [-Math.PI / 2, 0, s * 0.3, 'YXZ']); pile.put(plain('#060A09', 0.05, 0, 0, 1.6), lathe([[0.029, 0], [0.018, 0.006], [0, 0.008]], 20), [c2[0] + s * 0.042, c2[1] + 0.026, c2[2] - 0.066], [-Math.PI / 2, 0, s * 0.3, 'YXZ']); }
    pile.put(m.paint, lathe([[0.036, 0], [0.041, 0.005], [0.041, 0.016], [0.038, 0.02], [0.041, 0.026], [0.041, 0.05], [0.033, 0.056], [0, 0.054]], 26), [c2[0], c2[1] - 0.066, c2[2] - 0.042], [-1.9, 0, 0]);
    for (const s of [-1, 1]) pile.put(m.rubber, rod([[c2[0] + s * 0.078, c2[1] + 0.03, c2[2]], [c2[0] + s * 0.07, c2[1] + 0.12, c2[2] + 0.02], [c2[0], c2[1] + 0.195, c2[2] + 0.02]], 0.006, 12));
  }

  ///////////////
  // At the gallery's far end
  ///////////////
  // A desk under the vault, and on it a jar in which a right hand is kept, and moves.
  const kept = new THREE.Group();
  {
    const [x, z, y] = [-7.05, -6.92, DECK + 0.78];
    pile.put(m.walnut, block(1.5, 0.045, 0.56, 0.014, 5), [x, y - 0.022, z]);
    pile.put(m.walnut, new THREE.BoxGeometry(1.4, 0.11, 0.48), [x, y - 0.1, z]);
    for (const s of [-1, 1]) for (const o of [-0.2, 0.2]) pile.put(m.walnut, lathe([[0.018, 0], [0.03, 0.3], [0.024, 0.56], [0.034, 0.64]], 9), [x + s * 0.64, DECK, z + o]);
    for (const s of [-1, 0, 1]) { pile.put(m.walnut, fascia(0.42, 0.08, 0.012, 0.008), [x + s * 0.45, y - 0.1, z + 0.24]); pile.put(m.brass, knob(0.012), [x + s * 0.45, y - 0.1, z + 0.262]); }
    for (let k = 0; k < 4; k += 1) pile.put(m[['leather', 'paint', 'hose', 'leather'][k]], new THREE.BoxGeometry(0.2 - 0.01 * k, 0.03 + 0.012 * hash(k), 0.27 - 0.012 * k), [x - 0.52, y + 0.02 + 0.037 * k, z - 0.02], [0, 0.2 * (hash(k * 3) - 0.5) * 2, 0]);
    const j = [x - 0.12, y, z];
    pile.put(m.glass, lathe([[0.115, 0.05], [0.115, 0.38]], 36), j);
    pile.put(m.steel, lathe([[0.135, 0], [0.135, 0.03], [0.125, 0.04], [0.125, 0.055], [0.1, 0.055], [0, 0.055]], 36), j);
    pile.put(m.steel, lathe([[0.1, 0.37], [0.125, 0.37], [0.125, 0.395], [0.11, 0.42], [0.05, 0.43], [0.02, 0.45], [0, 0.45]], 36), j);
    const brine = new THREE.Mesh(new THREE.CylinderGeometry(0.111, 0.111, 0.32, 32, 1, true).translate(0, 0.21, 0), new THREE.MeshBasicMaterial({ color: '#3A8A70', side: THREE.BackSide, transparent: false }));
    brine.material.map = canvasTex(16, 128, (pen, w, h) => { const g = pen.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#103028'); g.addColorStop(0.6, '#3A8A78'); g.addColorStop(1, '#E8FFE8'); pen.fillStyle = g; pen.fillRect(0, 0, w, h); });
    brine.position.set(...j);
    room.add(brine);
    kept.position.set(j[0], y + 0.07, j[2]);
    room.add(kept);
    const p = crew(kept);
    const flesh = own(std('#C08A6E', { rough: 0.5, flat: false, emissive: '#2A3A2A', ei: 0.8 }), 0, 0.2);
    p.put(flesh, lathe([[0.0, 0], [0.026, 0.002], [0.029, 0.02], [0.025, 0.05]], 18), [0, 0, 0], [0, 0, 0], [1.1, 1, 0.8]);
    p.put(flesh, vessel([[0.027, 0.02, 0.045, 2.4], [0.036, 0.018, 0.08, 2.6], [0.042, 0.016, 0.115, 2.8], [0.04, 0.013, 0.135, 2.8], [0.03, 0.007, 0.142, 2.6], [0, 0, 0.143, 2]], 22));
    for (let k = 0; k < 4; k += 1) { const a = (k - 1.5) * 0.021; const long = [0.066, 0.076, 0.07, 0.052][k]; p.put(flesh, rod([[a, 0.128, 0], [a * 1.15, 0.128 + long * 0.45, 0.006], [a * 1.22, 0.128 + long * 0.8, 0.016], [a * 1.22, 0.128 + long, 0.026]], (t) => 0.0092 * (1 - 0.22 * t) * Math.sqrt(Math.max(0.05, 1 - Math.max(0, t - 0.86) ** 2 * 45)), 6, 8)); }
    p.put(flesh, rod([[0.026, 0.06, 0.004], [0.046, 0.088, 0.012], [0.056, 0.112, 0.022], [0.058, 0.13, 0.03]], (t) => 0.0125 * (1 - 0.3 * t) * Math.sqrt(Math.max(0.05, 1 - Math.max(0, t - 0.86) ** 2 * 45)), 12, 10));
    p.done();
  }
  // Books and jars on the gallery's floor by the stair, set down and forgotten.
  // Drops from the taps and the hung bottles.
  const falls = [...drips.map((p) => [...p, 0.05, 1]), ...taps.map((p) => [...p, 0.58, 1.5])];
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0045, 5, 4), basic('#C8F0FF'), falls.length);
  drops.frustumCulled = false;
  room.add(drops);
  // Gold motes adrift in the stoppered jar, never still.
  const motes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.0034), lit('#FFC860', 2.4), LOW ? 12 : 32);
  motes.frustumCulled = false;
  room.add(motes);

  pile.done();
  rounds.done();
  under.done();
  store.done();

  const spot = new THREE.Object3D();
  const [bedTint, scanTint, tankTint] = [light.lamps[0].clone(), light.lamps[6].clone(), light.lamps[7].clone()];
  const set = (mesh, k, x, y, z, s) => { spot.position.set(x, y, z); spot.scale.setScalar(s); spot.updateMatrix(); mesh.setMatrixAt(k, spot.matrix); };
  const idle = (t, drive) => {
    heavens.turned.value = round(clock(t, drive), 240) / TAU;
    heavens.passing.value = round(clock(t, drive), 60);
    screen.uniforms.time.value = t;
    water.uniforms.time.value = t;
    // The scanner goes down the bed and back, resting at either end.
    const p = 0.5 - 0.5 * Math.cos(clamp(((t * 0.055) % 1) * 1.3 - 0.15) * TAU);
    const z = headZ + mix(1.72, 0.7, p);
    scanner.position.set(BED.x, 0, z);
    beam.position.set(BED.x, rolled(z - headZ), z);
    beam.visible = p > 0.004;
    light.at[6].set(BED.x, 1.05, z);
    light.lamps[6].copy(scanTint).multiplyScalar(p > 0.004 ? 0.9 + 0.1 * Math.sin(t * 5) : 0.35);
    light.lamps[0].copy(bedTint).multiplyScalar(0.985 + 0.015 * Math.sin(t * 13) * Math.sin(t * 7.1));
    light.lamps[7].copy(tankTint).multiplyScalar(0.92 + 0.08 * Math.sin(t * 0.9));
    falls.forEach(([x, y, z0, far2, slow], k) => { const f = (t * (0.5 / slow) + k * 0.37) % 1; const down = clamp((f - 0.7) / 0.3); set(drops, k, x, y - 0.004 - far2 * down * down, z0, down < 1 ? 0.35 + 0.65 * clamp(f / 0.65) : 0); });
    drops.instanceMatrix.needsUpdate = true;
    for (let k = 0; k < bubbles.count; k += 1) { const f = (t * (0.09 + 0.05 * hash(k * 3)) + hash(k)) % 1; const a = hash(k * 7) * TAU + 0.5 * Math.sin(t * 0.8 + k); const r = 0.06 + 0.28 * hash(k * 5); set(bubbles, k, tx + Math.sin(a) * r, 0.52 + 1.62 * f, tz + Math.cos(a) * r, (0.4 + 0.9 * hash(k * 9)) * Math.min(1, f * 9)); }
    bubbles.instanceMatrix.needsUpdate = true;
    for (let k = 0; k < motes.count; k += 1) { const [a, b2, c2] = [hash(k * 3.1), hash(k * 5.3), hash(k * 7.7)]; const r = 0.066 * Math.sqrt(b2); const w = t * (0.25 + 0.5 * a) * (k % 2 ? 1 : -1) + c2 * TAU; set(motes, k, motesAt[0] + Math.cos(w) * r, motesAt[1] + 0.03 + 0.18 * (0.5 + 0.5 * Math.sin(t * (0.2 + 0.3 * c2) + a * TAU)), motesAt[2] + Math.sin(w) * r, 0.5 + 0.7 * (0.5 + 0.5 * Math.sin(t * (1 + 2 * b2) + k))); }
    motes.instanceMatrix.needsUpdate = true;
    kept.rotation.y = 0.5 + 0.25 * Math.sin(t * 0.13);
    kept.rotation.z = 0.05 * Math.sin(t * 0.31);
    hands[2].rotation.z = -(Math.floor(t) + ease(clamp((t % 1) * 7))) * (TAU / 60);
    hands[1].rotation.z = -(t / 3600 + 0.17) * TAU;
    hands[0].rotation.z = -(t / 43200 + 0.93) * TAU;
  };
  idle(1);
  return { idle };
}
