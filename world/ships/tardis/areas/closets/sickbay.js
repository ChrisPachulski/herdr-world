// The sick bay, behind its sonic door (kit.js has the room's coordinates): a ward by night. One comes in
// under a tiled vault, the Moon's plain and the Earth in a great window, a bed in a pool of lamplight
// on a brass seal, a scanner that travels it on rails, a curtained bay, a tank where a cutting of the
// ship's coral grows; and at the far end the dispensary, two storeys of lit bottles with a stair.
import { THREE, std, basic, canvasTex, shadows, vista, FLOOR_UP, FRONT } from './kit.js';
import { clock, round } from './orbits.js';
import { gallifreyan, ring, disc, roundel } from '../../kit.js';
import { moulding, plump, crew, thrown, drawWalnut, hash, weld, sheet, block } from '../../props/bedroom-kit.js';
import { TAU, LOW, PAGE, skin, grey, cloth, arch, swept, mirrored, clear, front as fascia } from './glazed.js';
import { bone as pitted } from '../../worn.js';
import { stock as shelved, nameOf } from '../../books.js';
import { shine, shineOn } from '../../self.js';
import { lightbox, removed, slate, enamel, scrubShelf, sticks, specimen, chart as bedChart } from './ward-walls.js';
import { night, copied, juice, relief, glaze, lathe, rod, knob, loop, vessel, draped, creased, growth, lit, clamp, mix, ease, SHELVES, FORMS, STOPS, cased, planked, veined, drawered, cellar, drumGlass, polished, forged, framed, instruments, throughlit, cutting, keptHand } from './ward.js';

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
// The dispensary's stock
///////////////

// What is in the bottles: [what the label says, what is written under it, its foot, its paper (0 cream, 1 cream
// and red, 2 green and gold, 3 red, 4 blue, 5 black and gold, 6 white, 7 brown), its colour, its kind].
// Kinds: 0 clear, 1 thick, 2 alight, 3 stirring, 4 powder, 5 nothing, 6 leaves and pills, 7 vapour.
const SAID = [
  ['TEA', 'free radicals and tannin', 'cures most things', 0, 'a', 0], ['ANTI-PLASTIC', 'one drop per shop', 'not for shop dummies', 4, 'u', 2], ['HUON PARTICLES', 'keep from brides', 'do not swallow', 5, 'y', 2], ['BAD WOLF', 'found here already', 'who put this here?', 1, 'y', 2],
  ['WEEPING ANGEL', 'dust of. Do not blink', 'do not even wink', 0, 'z', 4], ['MARTIAN WATER', 'NOT ONE DROP', 'sealed 2059', 3, 'w', 0], ['ZYGON GEL', 'may look like jam', 'may BE the jam', 2, 'o', 1], ['OOD SONG', 'uncork softly', 'bottled at source', 6, 'p', 7],
  ['VASHTA NERADA', 'keep the lamp lit', 'count your shadows', 5, 'k', 3], ['GELTH VAPOUR', 'turn down the gas', 'Cardiff, 1869', 4, 'i', 7], ['ELIXIR OF KARN', 'from the Sisterhood', 'do not ask', 2, 'o', 2], ['SONTARAN CLONE', 'broth. Stir twice', 'never salute it', 7, 'l', 1],
  ['KRILLITANE OIL', 'bad for Krillitanes', 'good on chips', 3, 'l', 2], ['CARRIONITE WORDS', 'mind your language', 'the Globe, 1599', 5, 'v', 3], ['SKARO SOIL', 'still ticking', 'wear gloves', 3, 'q', 4], ['GOLD DUST', 'for steel chests', 'one pinch', 5, 'y', 4],
  ['SLITHEEN REMEDY', 'vinegar, strong', 'stand well back', 1, 's', 0], ['SYCORAX BLOOD', 'type: angry', 'return to owner', 3, 'r', 1], ['ICE LINCTUS', 'for Warriors', 'serve at -80', 6, 'c', 0], ['ADIPOSE', '1 lb exactly', 'it waves back', 6, 'm', 1],
  ['CYBERMAT OIL', 'three in one', 'delete after use', 5, 'k', 0], ['RED GRASS SEED', 'the last packet', 'home', 1, 'r', 6], ['SILVER LEAVES', 'second sun rising', 'press gently', 6, 'z', 6], ['JUDOON BALM', 'for rough skin', 'by the bucket', 7, 'g', 1],
  ['MORBIUS BRINE', 'brain not supplied', 'keep level', 2, 'l', 0], ['NESTENE', 'consciousness of', 'lid ON', 3, 'o', 3], ['PSYCHIC INK', 'says what you like', 'or what you fear', 4, 'v', 0], ['SONIC POLISH', 'not for wood', 'never for wood', 2, 't', 0],
  ['VORTEX', '5 fl. oz.', 'do not look in', 5, 'i', 3], ['ARTRON', 'spare', 'break in case', 4, 'y', 2], ['REGENERATION', 'lees of', 'still ginger? no', 1, 'y', 2], ['SPECTROX', 'raw. Do not touch', 'bat milk opposite', 3, 'm', 4],
  ['BAT MILK', 'queen bats only', 'mine closed', 0, 'm', 1], ['CELERY SALT', 'turns violet at gas', 'then eat it', 0, 'z', 4], ['BANANA ESSENCE', 'good source of it', 'never go without', 2, 'y', 0], ['CUSTARD', 'see: fish fingers', 'not yet', 6, 'y', 1],
  ['JELLY BABIES', 'offer. Do not dose', 'heads first', 1, 'r', 5], ['UNKNOWN', 'tasted: fine', 'initialled D.', 0, 'g', 0], ['UNKNOWN No. 2', 'tasted: not fine', 'initialled D. again', 1, 'l', 3], ['DO NOT OPEN', 'opened 1963', 'shut again 1963', 3, 'k', 0],
  ['LAST WEEK', 'best before', 'yesterday', 0, 's', 0], ['SUNDAY EVENING', 'slow release', 'drowsy', 0, 'b', 0], ['STARLIGHT', 'store in the dark', 'or do not', 5, 'w', 2], ['GRAVITY', 'loose', 'hold the jar down', 4, 'k', 6],
  ['DRY WATER', 'just add water', 'shake', 6, 'w', 4], ['NOTHING', 'compressed', 'handle with care', 0, 'w', 5], ['SILENCE', 'you read this before', 'you read this before', 6, 'w', 5], ['PATIENCE', 'nearly out', 'NEARLY OUT', 1, 's', 0],
  ['COURAGE', 'taken neat', 'one spoon', 3, 'r', 0], ['COMMON SENSE', 'full. Never used', 'dusty', 0, 'w', 0], ['HAIR TONIC', 'claims ginger', 'LIES', 2, 'o', 0], ['HEART, LEFT', 'drops', 'see also right', 1, 'r', 0],
  ['HEART, RIGHT', 'drops', 'see also left', 1, 'r', 0], ['COUGH MIXTURE', 'for three lungs', 'or two people', 0, 'b', 0], ['ASPIRIN', 'NOT FOR ME', 'I mean it. D.', 3, 'z', 6], ['GINGER BEER', 'antidote, part one', 'walnuts opposite', 0, 's', 0],
  ['WALNUTS', 'antidote, part two', 'then a shock', 0, 'b', 6], ['MARMALADE', 'not medicine', 'arguably medicine', 0, 'o', 1], ['GLUE', 'NOT cough mixture', 'sorry, Rory', 1, 'm', 1], ['PLAGUE WATER', 'London, 1665', 'boil it first', 7, 'l', 1],
  ['POMPEII ASH', 'swept up after', 'AD 79', 7, 'k', 4], ['THAMES ICE', 'Frost Fair, 1814', 'melted, sorry', 6, 'w', 0], ['APPLE GRASS', 'New Earth', 'smell and weep', 2, 'g', 6], ['SNOW, REAL', 'not ash this time', 'Christmas', 6, 'w', 4],
  ['MOON DUST', 'gets in the toast', 'not cheese', 4, 'z', 4], ['SUN, ESSENCE OF', 'burn with me', 'NO', 3, 'o', 2], ['BLUE, POLICE BOX', 'for touching up', 'two coats', 4, 'u', 1], ['EYE OF NEWT', 'other eye mislaid', 'he got better', 2, 'g', 1],
  ['LEECHES', 'fed Tuesdays', 'this is Wednesday', 1, 'g', 1], ['SMELLING SALTS', 'for guests', 'after the tour', 6, 'z', 4], ['STATIC', 'shaken', 'rubber gloves', 4, 'c', 2], ['INK, SECRET', '', 'as you see', 6, 'w', 0],
  ['WOLFSBANE', 'Torchwood House', 'with mistletoe', 3, 'v', 0], ['MISTLETOE', 'oil of. For wolves', 'or Christmas', 2, 's', 0], ['MACRA GAS', 'motorway blend', 'windows up', 7, 'l', 7], ['TIME, SPARE', 'five minutes', 'keep for later', 5, 'c', 3],
  ['LUCK', 'mostly used', 'refill if found', 2, 'g', 0], ['ONIONS', 'for being sad at', 'peel once', 0, 'v', 6], ['CLOCKWORK OIL', 'Versailles, 1758', 'she waited', 4, 'y', 0], ['RIFT WATER', 'Cardiff', 'fills itself', 4, 't', 3],
  ['OIL OF CLOVES', 'for the teeth', 'two drops', 0, 'a', 0], ['LAUDANUM', 'POISON', 'not for Mondays', 3, 'b', 0], ['ARSENIC', 'POISON', 'white, sweet', 3, 'z', 4], ['BELLADONNA', 'POISON', 'eyes only', 3, 'v', 0],
  ['STRYCHNINE', 'POISON', 'for no one', 3, 'w', 0], ['HEMLOCK', 'POISON', 'Socrates had some', 3, 'g', 0], ['CASTOR OIL', 'a large spoon', 'no arguing', 0, 's', 0], ['SYRUP OF FIGS', 'at your own risk', 'one', 0, 'b', 0],
  ['QUININE', 'with gin', 'mostly gin', 0, 'c', 0], ['IODINE', 'stings', 'it is meant to', 1, 'b', 0], ['CALAMINE', 'dab, do not rub', 'pink', 6, 'p', 1], ['MERCURY', 'do not play with', 'rolls', 5, 'k', 0],
  ['SULPHUR', 'flowers of', 'smells of home', 7, 'y', 4], ['COPPER SALTS', 'blue vitriol', 'pretty. No.', 4, 'c', 6], ['PEPPERMINT', 'water of', 'for after dinner', 2, 'w', 0], ['ROSE WATER', 'keep. Keep.', 'Norway', 1, 'p', 0],
];
const named = (title) => SAID.findIndex(([t]) => t === title);
const SPENT = ['TEA', 'JELLY BABIES', 'HEART, LEFT', 'COUGH MIXTURE', 'SULPHUR', 'IODINE', 'BELLADONNA', 'LUCK', 'INK, SECRET'].map(named);      // those that stand elsewhere, by name
// The rest of the shelves, in the Latin of the trade.
const TRADE = 'AQ. ROSAE;TR. OPII;PULV. RHEI;SPT. AETHER;OL. RICINI;SYR. SCILLAE;EXT. ACONIT.;UNG. ZINCI;LIQ. POTASS.;TR. IODI;AQ. MENTH.;PULV. TRAG.;SOD. BICARB.;MAG. SULPH.;FER. CIT.;VIN. IPECAC.;OL. LAVAND.;SPT. CAMPH.;ACID. BORIC.;TR. ARNICA;AQ. CHLOROF.;SYR. RHEI;BALS. PERU;GUM. ACAC.;RAD. ZINGIB.;FOL. SENNAE;FLOR. SULPH.;CORT. CINCH.;SEM. LINI;CAMPHORA;ALUMEN;BORAX;TR. MYRRH.;OL. CARYOPH.;SYR. SENEG.;EXT. FILICIS;PULV. CRETAE;AQ. CINNAM.;LIQ. AMMON.;TR. ZINGIB.;OL. MORRH.;SAL VOLAT.;UNG. SIMPLEX;TR. LOBEL.;AQ. CALCIS;SPT. LAVAND.;PIL. COLOC.;TR. NUX VOM.;OL. EUCALYP.;TR. DIGIT.;VIN. COLCH.;SYR. TOLUT.;PULV. DOVERI;TR. BENZ. CO.;INF. GENT.;EXT. GLYCYR.;LIN. SAPON.;AQ. ANETHI;TR. CAPSICI;OL. TEREB.;PULV. ALOES;MIST. ALBA;FOL. BUCHU;RESINA'.split(';');
// What a printer would set under them, and what somebody has written there since.
const UNDER = 'Sick Bay;Dispensary;to be shaken;external use only;one drop, in water;thrice daily;3 March 1897;at bedtime;before landing;after landing;Paternoster Row;bottled Whitby, 1890;do not sniff;keep from light;keep from cats;two, with tea;12 May 1941;not in the eye;in the eye;for two hearts;for one heart;halve for humans;Bristol, 1840;Kew, 6 June 1851;stir anticlockwise;with a biscuit;poison to dogs;smells of Tuesday;Harley Street;by the spoon;refill from sea;Padua, 1563;never on Sundays;ask first;ask twice;for the nerves;for a nerve;Edinburgh, 1827;in case of moths;rub in well;5 Nov. 1955;if swallowed, sing;Florence, 1505;old stock;older stock;new recipe;same recipe;for giants, double;1 Jan. 2000;mild. Ha;Deptford, 1599;third shelf, left;return the bottle;best cold;warm gently;I forget. D.'.split(';');
// Every bottle of the trade's own label, by its place in the count: its name, the line under that and a number
// that no other has, in one figure for the glass to take apart.
const latin = (n) => 96 + 48 + (n % 64) + 64 * ((n * 11 + Math.floor(n / 64) * 5) % 56) + 3584 * (100 + ((n * 397) % 900));
const DYES = { a: '#C86E10', r: '#8E0610', u: '#0E34C0', t: '#0A7C78', g: '#1C7A2A', v: '#4C169A', p: '#CC4A66', w: '#DCEBDD', b: '#7A3208', y: '#E8A414', l: '#86B010', k: '#120B09', m: '#C6B48C', o: '#D8480A', s: '#E8CC78', i: '#1C2474', c: '#1E8CD0', z: '#C4B28E', q: '#8E3212' };
// The same colours with a lamp behind them, for what is clear enough to be lit through.
const LIT = { ...DYES, a: '#FF961A', r: '#FF2438', u: '#2A74FF', t: '#12D2C4', g: '#1FE082', v: '#9444FF', p: '#FF3C78', w: '#A8D8FF', b: '#C2560E', y: '#FFBE28', l: '#A4F028', m: '#F0D8A8', o: '#FF5414', s: '#FFDC84', i: '#4048FF', c: '#36B4FF' };
const tone = (ink, stuff) => (stuff === 4 || stuff === 6 ? DYES : LIT)[ink];
const GLASSES = ['#F6FCF8', '#EDF9F2', '#D2F0E4', '#E2E8DC', '#F2F6F8', '#C98A40', '#B87A34', '#3458D8', '#4CA864', '#B08AD0'];

// Every label in one drawing. The 96 with a story to tell stand whole, eight across and six down, one lot in
// its red and one in its green, only where there is ink. In its blue lies type for all the rest, to be set in
// the glass's own shader: 64 names, 56 lines to go under them, and figures in eight hands.
const FACES = [['Didot, "Bodoni MT", "Playfair Display", Georgia, serif', 'italic', 700], ['"Copperplate", "Copperplate Gothic Bold", Georgia, serif', '', 700], ['"Baskerville", "Libre Baskerville", Georgia, serif', 'italic', 700], ['"American Typewriter", "Courier New", monospace', '', 400], ['"Rockwell", "Clarendon", Georgia, serif', '', 700], ['"Snell Roundhand", "Apple Chancery", cursive', '', 700], ['"Hoefler Text", Georgia, serif', 'italic', 900]];
function drawWords(pen, w, h) {
  const [cw, ch] = [w / 8, h / 6];
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'lighter';
  pen.textAlign = 'center';
  pen.textBaseline = 'alphabetic';
  const u = w / 2048;
  pen.fillStyle = '#0000FF';
  const set = (text, x, y, wide, size, k, how) => { const [face, slant, weight] = FACES[k % FACES.length]; let z = size; do { pen.font = (how ? slant + ' 400 ' : weight + ' ') + Math.round(z * u) + 'px ' + face; z -= 1; } while (z > 8 && pen.measureText(text).width > wide * u); pen.fillText(text, x * u, y * u); };
  TRADE.forEach((text, k) => set(text, (k % 8) * 256 + 128, Math.floor(k / 8) * 64 + 48, 236, 52, [0, 4, 6, 1, 2, 0][k % 6]));
  UNDER.forEach((text, k) => set(text, (k % 8) * 256 + 128, k < 48 ? 512 + Math.floor(k / 8) * 32 + 23 : 759, 244, 25, [0, 2, 5, 3, 6, 2, 4][k % 7], true));
  for (let k = 0; k < 8; k += 1) for (let q = 0; q < 11; q += 1) set(q === 10 ? 'No' : String(q), k * 256 + (q + 0.5) * 21.333, 704 + 25, 19, 27, [0, 5, 2, 3, 4, 5, 6, 2][k], true);
  for (let k = 0; k < SAID.length; k += 1) {
    const ink = ['#FF0000', '#00FF00'][Math.floor(k / 48)];
    const slot = k % 48;
    const s = SAID[k];
    const [face, slant, weight] = FACES[k % FACES.length];
    const fit = (text, size, wide, how = '') => { let z = size; do { pen.font = `${how} ${Math.round(z * (cw / 256))}px ${face}`; z -= 2; } while (z > 10 && pen.measureText(text).width > wide); pen.fillText(text, 0, 0); };
    pen.save();
    pen.translate((slot % 8) * cw, Math.floor(slot / 8) * ch);
    pen.beginPath(); pen.rect(0, 0, cw, ch); pen.clip();
    pen.scale(cw / 256, ch / 128);
    pen.fillStyle = pen.strokeStyle = ink;
    const rim = (o, wide) => { pen.lineWidth = wide; pen.strokeRect(o, o, 256 - 2 * o, 128 - 2 * o); };
    if (k % 5 === 0) { rim(8, 3); rim(14, 1.2); } else if (k % 5 === 1) { rim(9, 2); for (const [x, y] of [[9, 9], [247, 9], [9, 119], [247, 119]]) { disc(pen, x, y, 5); } } else if (k % 5 === 2) { pen.lineWidth = 2.4; pen.beginPath(); pen.ellipse(128, 64, 119, 56, 0, 0, TAU); pen.stroke(); pen.lineWidth = 1; pen.beginPath(); pen.ellipse(128, 64, 113, 50, 0, 0, TAU); pen.stroke(); } else if (k % 5 === 3) { pen.fillRect(10, 10, 236, 4); pen.fillRect(10, 114, 236, 4); } else { rim(8, 1.6); }
    const round = k % 5 === 2;
    const script = k % FACES.length === 5;
    const title = script ? s[0].charAt(0) + s[0].slice(1).toLowerCase() : s[0];
    pen.save(); pen.translate(128, s[1] ? 58 : 72); fit(title, script ? 46 : 40, round ? 196 : 218, `${weight}`); pen.restore();
    pen.fillRect(round ? 74 : 54, 67, round ? 108 : 148, 1.6);
    if (s[1]) { pen.save(); pen.translate(128, 86); fit(s[1], s[1] === 'POISON' ? 25 : 20, round ? 180 : 214, `${slant} ${s[1] === 'POISON' ? 700 : 400}`); pen.restore(); }
    if (s[2]) { pen.save(); pen.translate(128, 106); fit(s[2], 16, round ? 130 : 200, `${slant ? '' : 'italic'} 400`); pen.restore(); }
    if (k % 4 === 1 && !round) { for (const x of [28, 228]) gallifreyan(pen, x, 98, 12, ink, k); }
    if (s[1] === 'POISON') for (const x of [36, 220]) { disc(pen, x, 78, 9); pen.fillRect(x - 5, 84, 10, 7); pen.lineWidth = 3; for (const q of [-1, 1]) { pen.beginPath(); pen.moveTo(x - 13, 94 - 4 * q); pen.lineTo(x + 13, 94 + 4 * q); pen.stroke(); } pen.globalCompositeOperation = 'destination-out'; for (const q of [-1, 1]) disc(pen, x + q * 3.4, 78, 2.4); pen.globalCompositeOperation = 'lighter'; }
    pen.restore();
  }
}

// What stands where. Each shelf is packed as an apothecary packs it, the tall ones at the back, whatever
// is left over in front, each thing's round foot clear of its neighbours'. "KEPT" are the things that are
// not bottles, [which shelf, what, how far along it, how far out, how much room it takes].
const KEPT = [
  [31, 'babies', 0.28, 0.205, 0.062], [30, 'cracked', 0.3, 0.215, 0.05], [21, 'gap', 0.62, 0.215, 0.05], [22, 'mortar', 0.72, 0.19, 0.068], [26, 'ampoules', 0.5, 0.215, 0.11], [27, 'eyes', 0.24, 0.17, 0.056], [16, 'weights', 0.3, 0.2, 0.082], [28, 'box', 0.68, 0.17, 0.105],
  [32, 'tubes', 0.62, 0.21, 0.1], [36, 'banana', 0.5, 0.215, 0.09], [25, 'pills', 0.7, 0.215, 0.07], [30, 'twine', 0.75, 0.2, 0.05], [37, 'fallen', 0.4, 0.2, 0.09], [23, 'scales', 0.35, 0.18, 0.1], [35, 'duck', 0.2, 0.22, 0.04], [17, 'books', 0.5, 0.2, 0.1],
  [6, 'gap', 0.4, 0.215, 0.05], [7, 'celery', 0.66, 0.18, 0.05], [5, 'mortar', 0.3, 0.19, 0.068], [8, 'ampoules', 0.4, 0.215, 0.11], [11, 'pills', 0.6, 0.215, 0.07], [12, 'twine', 0.3, 0.21, 0.05], [2, 'weights', 0.62, 0.21, 0.082], [0, 'books', 0.5, 0.2, 0.1], [9, 'tubes', 0.35, 0.21, 0.1], [38, 'watch', 0.62, 0.22, 0.05], [33, 'bell', 0.4, 0.215, 0.05],
];
function stock() {
  const { left, front: deep, low, high } = SHELVES;
  const shelves = [];
  for (const [from, long, y0, y1, bays, tiers] of [low, high]) for (let j = 0; j < tiers; j += 1) for (let i = 0; i < bays; i += 1) {
    const [w, th] = [long / bays, (y1 - y0) / tiers];
    const near = from - i * w;
    shelves.push({ i, j, tiers, y: y0 + j * th, near, far: near - w, th, w, cell: [y0 + j * th, y0 + (j + 1) * th, near - w, near], row: j + (tiers === low[5] ? 0 : low[5]), from, long });
  }
  const [bottles, things] = [[], []];
  const said = SAID.map((_, k) => k).filter((k) => !SPENT.includes(k)).sort((a, b) => hash(a * 7.7 + 3) - hash(b * 7.7 + 3));
  // The shelves nearest the eye first, so that the best labels are where they are read.
  const order = shelves.map((_, k) => k).sort((a, b) => { const v = (k) => Math.abs(shelves[k].y + 0.15 - (k < 15 ? 1.65 : 4.1)) + (k < 15 ? 0.25 : 0); return v(a) - v(b); });
  let [n, told, sold] = [0, 0, 0];
  for (const c of order) {
    const s = shelves[c];
    const feet = [];
    const free = (x, z, r) => feet.every(([a, b, q]) => (a - x) ** 2 + (b - z) ** 2 > (q + r + 0.003) ** 2);
    for (const [where, what, along, out, r] of KEPT) if (where === c) { const z = s.near - 0.03 - r - along * (s.w - 0.06 - 2 * r); feet.push([out, z, r]); if (what === 'box' || what === 'tubes' || what === 'ampoules' || what === 'books' || what === 'banana') feet.push([out, z - r * 0.5, r * 0.55], [out, z + r * 0.5, r * 0.55]); things.push({ what, at: [left + out, s.y, z], s }); }
    const most = s.th - (s.j === s.tiers - 1 ? 0.115 : 0.052);
    const stand = [];
    const add = (form, high, [x0, x1], tries, how = {}) => {
      n += 1;
      const f = FORMS[form];
      const stop = how.stop ?? STOPPED[form][Math.floor(hash(n * 3.3) * STOPPED[form].length)];
      const mouth = Math.max(...f.p.slice(-4).map(([r]) => r));
      const tall = 1 + (stop < 0 ? 0 : STOPS[stop].at(-1)[1] * mouth);
      const h = Math.min(high, most / tall);
      const r = Math.max(...f.p.map(([v]) => v)) * h;
      for (let q = 0; q < tries; q += 1) {
        const x = Math.max(r + 0.028, mix(x0, x1, hash(n * 5.1 + q * 1.7)));
        const z = how.z !== undefined && q < 3 ? how.z + (hash(n * 2.2 + q) - 0.5) * 0.008 : mix(s.near - 0.022 - r, s.far + 0.022 + r, hash(n * 9.7 + q * 3.1));
        if (x + r > deep - 0.03 || !free(x, z, r)) continue;
        feet.push([x, z, r]);
        const b = { at: [left + x, s.y + 0.0005, z], x, r, form, stop, high: h, tall: tall * h, cell: s.cell, row: s.row, s, seed: hash(n * 1.73), ...how };
        stand.push(b);
        return b;
      }
      return null;
    };
    const pick = (list, k) => list[Math.floor(hash(n * 4.3 + k) * list.length)];
    // One shelf in three has a set along its front, all of a shape.
    const set = c % 3 === 1 ? [[7, 0.15], [1, 0.16], [0, 0.17], [6, 0.17], [16, 0.17], [7, 0.13], [0, 0.15]][Math.floor(hash(c * 3.7) * 7)] : null;
    for (let k = 0; k < 1 + (c % 2); k += 1) add(pick([2, 0, 14, 4, 11, 2, 0], k), 0.19 + 0.09 * hash(n * 2.9), [0.1, 0.14], 30);
    if (set) { const many = Math.floor((s.w - 0.08) / (Math.max(...FORMS[set[0]].p.map(([v]) => v)) * set[1] * 2 + 0.014)); const stop = STOPPED[set[0]][c % STOPPED[set[0]].length]; for (let k = 0; k < many; k += 1) if (hash(c * 11 + k) > 0.13) add(set[0], set[1], [0.2, 0.206], 1, { z: s.near - 0.04 - (k + 0.5) * ((s.w - 0.08) / many), stop, glass: set[0] === 1 ? (c % 2 ? '#1E3CB0' : '#2C7A40') : undefined, set: true }); }
    for (let k = 0; k < 13; k += 1) add(pick([5, 6, 7, 15, 1, 11, 12, 0, 15, 17, 13, 5], k), (k < 9 ? 0.2 : 0.17) + 0.12 * hash(n * 2.9), [0.03, 0.09], 60);
    for (let k = 0; k < 12; k += 1) add(pick([6, 7, 3, 4, 1, 12, 13, 17, 0, 16, 14, 6], k), 0.12 + 0.08 * hash(n * 2.9), [0.09, 0.19], 60);
    for (let k = 0; k < 14; k += 1) add(pick([8, 6, 7, 1, 3, 0, 8, 12, 16, 4], k), 0.06 + 0.06 * hash(n * 2.9), [0.16, 0.25], 60);
    // The gaps between them filled, as they fill themselves, with whatever is slim enough.
    for (let k = 0; k < 20; k += 1) add(pick([15, 5, 7, 1, 6, 15, 12], k), (k < 10 ? 0.21 : 0.12) + 0.11 * hash(n * 2.9), k < 10 ? [0.03, 0.12] : [0.06, 0.24], 70);
    // What is in each, and what it says if it can be read past those before it.
    stand.sort((a, b) => b.x - a.x);
    stand.forEach((b, k) => {
      const q = b.seed;
      const shown = stand.slice(0, k).every((o) => Math.abs(o.at[2] - b.at[2]) > (o.r + b.r) * 0.62 || o.tall < (FORMS[b.form].at[0] - FORMS[b.form].at[1]) * b.high);
      const f = FORMS[b.form];
      let dye = 'aogubvrgotpvulcyarib'[Math.floor(hash(q * 91) * 20)];
      let stuff = [0, 0, 0, 0, 0, 0, 1, 1, 4, 4, 6, 6, 5, 3, 2][Math.floor(hash(q * 57) * 15)];
      const tells = shown && f.at[1] * b.high > 0.0085 && (b.set || hash(q * 23) > 0.12);
      if (tells) {
        const story = told < said.length && (!b.set || hash(q * 31) > 0.7) && b.form !== 16;
        const k2 = story ? said[told] : latin(sold);
        if (story) told += 1; else sold += 1;
        b.label = k2;
        const w = SAID[k2];
        if (w) { [b.style, dye, stuff] = [w[3], w[4], w[5]]; if (w[1] === 'POISON') b.glass ??= '#1E3CB0'; } else b.style = b.set ? [0, 6, 2, 5][c % 4] : [0, 0, 1, 6, 7][Math.floor(hash(q * 41) * 5)];
      }
      if (stuff === 4 || stuff === 6) dye = tells && SAID[b.label] ? dye : 'zqyzbgmk'[Math.floor(hash(q * 71) * 8)];
      if ([12, 13, 17].includes(b.form) && !(tells && SAID[b.label])) { stuff = [2, 3, 3, 7, 2][Math.floor(hash(q * 61) * 5)]; dye = 'tvlcoyup'[Math.floor(hash(q * 67) * 8)]; }
      const clearly = stuff !== 4 && stuff !== 5 && stuff !== 6 && b.form !== 16;
      b.dye = (clearly ? LIT : DYES)[dye];
      b.stuff = stuff;
      b.light = !clearly ? 0 : stuff === 2 ? 1 : 0.18 + 0.72 * hash(q * 97) ** 1.2;
      b.level = Math.min(f.full, f.base + (f.full - f.base) * (hash(q * 13) > 0.25 ? 0.72 + 0.28 * hash(q * 17) : 0.2 + 0.5 * hash(q * 19)));
      b.glass ??= GLASSES[Math.floor(hash(q * 29) ** 1.25 * GLASSES.length)];
      if ((stuff === 2 || stuff === 3 || stuff === 7) && GLASSES.indexOf(b.glass) > 4) b.glass = GLASSES[1];
      b.dust = 0.5 + 1.1 * hash(q * 37) + (b.x < 0.12 ? 0.5 : 0);
      b.turn = [0, (hash(q * 43) - 0.5) * (tells ? 0.42 : 5), 0];
      const kind = b.stop;
      b.finish = [0, 1, 1, b.form === 16 ? 6 : hash(q * 47) > 0.5 ? 1 : 3, 2, 4, 5, 3, 1][kind] ?? 0;
      b.top = [['#7A5230', '#6A4426', '#8C6238'], null, null, b.form === 16 ? ['#B8AE94'] : ['#B88A3C', '#9A7030'], ['#6A0C0C', '#4E0A10', '#14100E', '#1C3420', '#7A4A10'], ['#8A7A58', '#6E2A22', '#3A4A5E'], ['#2A1210', '#1A1816', '#5E1812'], ['#A87A34', '#2C2A28', '#8A8A84'], null][kind]?.[Math.floor(hash(q * 53) * 3)] ?? '#9A7030';
    });
    bottles.push(...stand);
  }
  return { shelves, bottles, things };
}
// What may shut each shape: the numbers of STOPS, less than nothing for left open.
const STOPPED = [[3, 3, 5], [0, 1, 4], [0, 4, 1], [0, 1, -1], [0, 1, 2], [0, 5, 7], [0, 2, 1, 4, 6], [0, 2, 7, 4, 6], [0, 5, 7, 5], [-1], [0], [1, 2, 8], [8, 1, 4], [8, 1], [8, 1, 2], [0, 4, 0], [3], [1, 4, 8], [-1]];

// What the bottles throw on the boards they stand on: their shade, and the colour of what is in them
// where the light comes through. Eight shelves' lengths one over another, each from the wall out.
const dyed = (b) => { const c = new THREE.Color(b.dye); const g = new THREE.Color(b.glass); if (b.stuff !== 5 && b.stuff !== 4 && b.stuff !== 6) g.multiply(c); return [g.r, g.g, g.b].map((v) => Math.round(255 * v ** 0.45)); };
function drawStains(pen, w, h, { shelves, bottles, things }) {
  const band = h / 8;
  pen.fillStyle = '#383838';
  pen.fillRect(0, 0, w, h);
  const { left, front: deep } = SHELVES;
  for (const s of shelves) {
    const m = w / s.long;
    const [x0, y1] = [(s.from - s.near) * m, h - s.row * band];
    const up = band / deep;
    pen.save();
    pen.beginPath(); pen.rect(x0, y1 - band, s.w * m, band); pen.clip();
    const at = (b) => [(s.from - b.at[2]) * m, y1 - (b.at[0] - left) * up];
    // Grain and old rings, wiped and not wiped.
    for (let k = 0; k < 9; k += 1) { const [x, y] = [x0 + hash(k * 3 + s.near * 7 + s.y) * s.w * m, y1 - (0.1 + 0.2 * hash(k * 5 + s.y)) * up]; pen.strokeStyle = `rgba(40,16,4,${0.12 + 0.3 * hash(k + s.y)})`; pen.lineWidth = 1 + 1.4 * hash(k * 9); pen.beginPath(); pen.ellipse(x, y, (0.018 + 0.03 * hash(k * 7 + s.y)) * m, (0.018 + 0.03 * hash(k * 7 + s.y)) * up, 0, hash(k) * 6, hash(k) * 6 + 3 + 3 * hash(k * 2)); pen.stroke(); }
    const mine = bottles.filter((b) => b.s === s);
    for (const b of [...mine, ...things.filter((t) => t.s === s && t.what !== 'gap').map((t) => ({ ...t, r: 0.05 }))]) {
      const [x, y] = at(b);
      const [a, c] = [b.r * m, b.r * up];
      const g = pen.createRadialGradient(0, 0, 0.55, 0, 0, 1.5);
      g.addColorStop(0, 'rgba(6,2,0,0.86)'); g.addColorStop(0.35, 'rgba(6,2,0,0.6)'); g.addColorStop(1, 'rgba(6,2,0,0)');
      pen.save(); pen.translate(x, y - c * 0.12); pen.scale(a, c); pen.fillStyle = g; pen.fillRect(-1.6, -1.6, 3.2, 3.2); pen.restore();
    }
    pen.globalCompositeOperation = 'lighter';
    for (const b of mine) {
      const [x, y] = at(b);
      const a = b.r * m;
      const ink = dyed(b);
      const long = band * (0.3 + 1.1 * b.high);
      const solid = b.stuff === 4 || b.stuff === 6 || b.form === 16;
      if (solid) continue;
      const power = 0.25 + 0.75 * b.light;
      const g = pen.createLinearGradient(0, y - b.r * up * 0.4, 0, y - long);
      g.addColorStop(0, `rgba(${ink},${power})`); g.addColorStop(0.3, `rgba(${ink},${power * 0.55})`); g.addColorStop(1, `rgba(${ink},0)`);
      pen.fillStyle = g;
      const lean = (x - (x0 + (s.w * m) / 2)) * 0.35;
      for (const wide of [1, 0.55, 0.22]) { pen.beginPath(); pen.moveTo(x - a * wide, y); pen.lineTo(x + a * wide, y); pen.lineTo(x + a * wide * 1.5 + lean, y - long); pen.lineTo(x - a * wide * 1.5 + lean, y - long); pen.fill(); }
      if (b.stuff === 2) { const q = pen.createRadialGradient(x, y, 0, x, y, a * 4); q.addColorStop(0, `rgba(${ink},0.8)`); q.addColorStop(1, `rgba(${ink},0)`); pen.fillStyle = q; pen.fillRect(x - a * 4, y - a * 4, a * 8, a * 8); }
    }
    pen.globalCompositeOperation = 'source-over';
    // Where one was taken: dust all round, and clean wood in the shape of its foot.
    for (const t of things.filter((q) => q.s === s && q.what === 'gap')) { const [x, y] = at(t); const g = pen.createRadialGradient(x, y, 0.034 * m, x, y, 0.075 * m); g.addColorStop(0, 'rgba(190,178,156,0.75)'); g.addColorStop(1, 'rgba(190,178,156,0)'); pen.fillStyle = g; pen.fillRect(x - 0.08 * m, y - 0.08 * m, 0.16 * m, 0.16 * m); pen.fillStyle = 'rgba(96,84,70,0.95)'; pen.beginPath(); pen.ellipse(x, y, 0.036 * m, 0.036 * up, 0, 0, TAU); pen.fill(); pen.strokeStyle = 'rgba(30,14,6,0.7)'; pen.lineWidth = 1.5; pen.stroke(); }
    pen.restore();
  }
}
// The light each throws on the boards behind it, eight shelves' lengths one over another.
function drawHalo(pen, w, h, { bottles }) {
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'lighter';
  const band = h / 8;
  for (const b of bottles) {
    if (!b.light) continue;
    const m = w / b.s.long;
    const up = band / b.s.th;
    const x0 = (b.s.from - b.s.near) * m;
    pen.save();
    pen.beginPath(); pen.rect(x0, h - (b.row + 1) * band, b.s.w * m, band); pen.clip();
    pen.translate((b.s.from - b.at[2]) * m, h - b.row * band - b.high * b.level * 0.6 * up);
    pen.scale((b.r + 0.1) * m, (b.high * 0.55 + 0.08) * up);
    const c = new THREE.Color(b.dye);
    const ink = (a) => `rgba(${[c.r, c.g, c.b].map((v) => Math.round(255 * Math.min(1, v * 0.9 + 0.02)))},${a})`;
    const power = 0.62 * b.light * clamp(b.r / 0.035, 0.35, 1.3) * (1.15 - b.x * 2.2);
    const g = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [at, a] of [[0, power], [0.3, power * 0.55], [0.65, power * 0.16], [1, 0]]) g.addColorStop(at, ink(Math.max(0, a).toFixed(3)));
    pen.fillStyle = g;
    pen.fillRect(-1, -1, 2, 2);
    pen.restore();
  }
}
// What a bottle in front bends the light of: the back row's colours, where they really stand.
function drawCrowd(pen, w, h, { bottles }, only = 0.13) {
  pen.clearRect(0, 0, w, h);
  const band = h / 8;
  for (const b of bottles) {
    if (b.x > only) continue;
    const m = w / b.s.long;
    const up = band / b.s.th;
    const [x, y] = [(b.s.from - b.at[2]) * m, h - b.row * band];
    const [r, g, c] = dyed(b);
    const body = FORMS[b.form].full * b.high * up;
    pen.fillStyle = b.form === 16 ? '#B8AE94' : `rgba(${r},${g},${c},0.92)`;
    pen.fillRect(x - b.r * m, y - body, b.r * 2 * m, body);
    pen.fillStyle = `rgba(${Math.round(r * 0.7)},${Math.round(g * 0.7)},${Math.round(c * 0.7)},0.45)`;
    pen.fillRect(x - b.r * m * 0.45, y - b.high * up, b.r * m * 0.9, b.high * up - body);
    pen.fillStyle = 'rgba(20,8,2,0.5)';
    for (const q of [-1, 0.86]) pen.fillRect(x + q * b.r * m, y - body, b.r * m * 0.14, body);
  }
}

// The enamel plates over the shelves, ten of them, and under those six cards in one hand.
function drawSigns(pen, w, h) {
  const [a, b] = [w / 2, h / 20];
  const FACE0 = '"Copperplate", "Copperplate Gothic Bold", Didot, Georgia, serif';
  ['ACIDS & ANXIETIES', 'TINCTURES', 'SALTS & EARTHS', 'OTHER PEOPLE\'S', 'POISONS, MILD', 'POISONS, SEVERE', 'TONICS', 'GLOWING', 'MOSTLY HARMLESS', 'DO NOT'].forEach((text, k) => {
    const [x, y] = [(k % 2) * a, Math.floor(k / 2) * (h / 10)];
    const g = pen.createLinearGradient(0, y, 0, y + h / 10);
    g.addColorStop(0, '#0E2A22'); g.addColorStop(0.5, '#123A2E'); g.addColorStop(1, '#0A1E18');
    pen.fillStyle = g;
    pen.fillRect(x, y, a, h / 10);
    pen.strokeStyle = '#C8A050'; pen.lineWidth = w / 340;
    pen.strokeRect(x + b * 0.22, y + b * 0.22, a - b * 0.44, h / 10 - b * 0.44);
    pen.fillStyle = '#E2C27A'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
    let z = b * 1.05; do { pen.font = `700 ${z}px ${FACE0}`; z -= 1; } while (z > 6 && pen.measureText(text).width > a * 0.84);
    pen.fillText(text, x + a / 2, y + h / 20 + 1);
    for (let q = 0; q < 5; q += 1) { pen.fillStyle = '#1A0E08'; disc(pen, x + hash(k * 7 + q) * a, y + (hash(k * 3 + q) > 0.5 ? 0.04 : 0.96) * (h / 10), (0.5 + 3 * hash(k + q * 5) ** 3) * (w / 512)); }
  });
  [['Borrowed it.', 'Back in five', 'minutes.  D.'], ['WHO HAS', 'HAD THE', 'HICCUP CURE?'], ['TAKE', 'ONE', 'nightly'], ['For parties.', 'DO NOT', 'forget one.'], ['IOU', '1 (one)', 'antidote'], ['No.', 'Not even', 'a sip.']].forEach((lines, k) => {
    const [x, y, cw, ch] = [(k % 3) * (w / 3), h / 2 + Math.floor(k / 3) * (h / 4), w / 3, h / 4];
    pen.fillStyle = ['#D8C69A', '#CDB98A', '#DDD2B4', '#D2BE8E', '#C9B37E', '#D8C69A'][k];
    pen.fillRect(x, y, cw, ch);
    for (let q = 0; q < 14; q += 1) { pen.fillStyle = `rgba(110,66,24,${0.06 + 0.12 * hash(q + k)})`; disc(pen, x + hash(q * 3 + k) * cw, y + hash(q * 5 + k) * ch, cw * 0.05 * hash(q * 7 + k)); }
    pen.fillStyle = k % 2 ? '#5A0E0A' : '#1A1420'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
    lines.forEach((text, j) => { let z = ch * 0.27; do { pen.font = `italic 700 ${z}px "Bradley Hand", "Segoe Print", "Snell Roundhand", cursive`; z -= 1; } while (z > 6 && pen.measureText(text).width > cw * 0.86); pen.save(); pen.translate(x + cw / 2, y + ch * (0.22 + 0.28 * j)); pen.rotate(-0.04 + 0.03 * hash(k + j)); pen.fillText(text, 0, 0); pen.restore(); });
  });
}

// Pages 384 by 560, four of them; then a band of engraving, the cabinet's title, and twelve small labels.
const PAGE_AT = (k) => [k * 384, 0, 384, 560];
const DAYBOOK = [
  ['Day Book', 'Mon. Knee, grazed. Hers.', 'Plaster, and a story.', '', 'Tues. Hiccups (mine). Held', 'breath 4 hrs. No change.', 'Hiccups left of own accord.', '', 'Wed. No patients.', 'Reorganised bottles by', 'colour of the smell.', '', 'Thurs. See Wednesday. Undid it.'],
  ['', 'Fri. Hand still in jar.', 'Waved at it. It waved back.', 'Reassuring!!', '', 'Sat. Cough, Judoon. Used the', 'BIG spoon.', '', 'Sun. Lost: one spoon, big.', '', 'NB. order more jelly babies', 'NB. who keeps eating them', 'NB. ah'],
  ['Dispensed', 'Ood, one: song, hoarse.', 'Honey. Listened to all of it.', '', 'Sontaran: refuses to be ill.', 'Prescribed a rest. Refused.', 'Prescribed a battle. Better.', '', 'Lady, 1562: headache.', 'Two aspirin. NOT for me.', '', 'Cat: nothing wrong with cat.'],
  ['', 'Self: new kidneys. Dislike', 'the colour.', '', 'Tea, 1 pot, hourly.', 'Works on everything.', '', 'Bandages running low. Have', 'used scarf. Scarf will', 'outlast us all.', '', 'Closed early. Moon was out.', '           D.'],
];
function drawWriting(pen, w, h, tools) {
  const u = w / 1536;
  pen.save();
  pen.scale(u, h / 1152);
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, 1536, 1152);
  const HANDS = '"Bradley Hand", "Segoe Print", "Snell Roundhand", cursive';
  DAYBOOK.forEach((lines, p) => {
    const [x, y, a, b] = PAGE_AT(p);
    pen.fillStyle = '#F2E6C4';
    pen.fillRect(x, y, a, b);
    for (let k = 0; k < 60; k += 1) { pen.fillStyle = `rgba(140,92,40,${0.03 + 0.07 * hash(k * 3 + p)})`; disc(pen, x + hash(k * 1.7 + p) * a, y + hash(k * 2.9 + p) * b, 2 + 26 * hash(k * 5 + p) ** 3); }
    for (const e of [0, 1]) { const g = pen.createLinearGradient(x + e * a, 0, x + e * a + (e ? -40 : 40), 0); g.addColorStop(0, 'rgba(120,78,34,0.4)'); g.addColorStop(1, 'rgba(120,78,34,0)'); pen.fillStyle = g; pen.fillRect(x, y, a, b); }
    pen.strokeStyle = 'rgba(70,104,140,0.35)'; pen.lineWidth = 1.2;
    for (let k = 0; k < 14; k += 1) { pen.beginPath(); pen.moveTo(x + 18, y + 72 + k * 34.5); pen.lineTo(x + a - 18, y + 72 + k * 34.5); pen.stroke(); }
    pen.strokeStyle = 'rgba(170,50,40,0.4)'; pen.beginPath(); pen.moveTo(x + 46, y + 14); pen.lineTo(x + 46, y + b - 14); pen.stroke();
    pen.textAlign = 'left'; pen.textBaseline = 'alphabetic';
    lines.forEach((text, k) => {
      if (!text) return;
      const title = k === 0;
      pen.fillStyle = title ? '#4A1410' : ['#16204A', '#1A1A30', '#121E40'][k % 3];
      let z = title ? 40 : 27; do { pen.font = `italic 700 ${z}px ${HANDS}`; z -= 1; } while (z > 12 && pen.measureText(text).width > a - 76);
      pen.save(); pen.translate(x + 54 + 5 * hash(k * 3 + p), y + 66 + k * 34.5); pen.rotate(-0.012 + 0.02 * (hash(k + p * 7) - 0.5)); pen.fillText(text, 0, 0); pen.restore();
    });
    // A blot, and on two of them the ring of a cup.
    pen.fillStyle = 'rgba(22,28,64,0.85)'; disc(pen, x + a * (0.72 + 0.1 * hash(p)), y + b * 0.93, 4 + 5 * hash(p * 3)); disc(pen, x + a * (0.75 + 0.1 * hash(p)), y + b * 0.945, 2.4);
    if (p === 1 || p === 2) { pen.strokeStyle = 'rgba(120,70,24,0.28)'; pen.lineWidth = 5; ring(pen, x + a * 0.7, y + b * 0.62, 62); }
  });
  // Engraved: dark in the cut, the light catching its lower edge.
  const cut = (text, x, y, size, face) => { pen.font = `700 ${size}px ${face}`; pen.fillStyle = '#FFFFFF'; pen.fillText(text, x + 0.8, y + 1.4); pen.fillStyle = '#2A1608'; pen.fillText(text, x, y); };
  const CAPS = '"Copperplate", "Copperplate Gothic Bold", Didot, Georgia, serif';
  pen.fillStyle = '#E8E0D0'; pen.fillRect(0, 560, 1536, 40);
  pen.fillStyle = '#4A2C12'; pen.fillRect(0, 563, 1536, 1.6); pen.fillRect(0, 595, 1536, 1.6);
  pen.textAlign = 'center'; pen.textBaseline = 'middle';
  for (const x of [384, 1152]) { cut('ONE HAND, RIGHT.  MINE.  LONDON, CHRISTMAS DAY', x, 580, 25, CAPS); }
  for (const x of [0, 768, 1536]) gallifreyan(pen, x, 580, 13, '#2A1608', 5);
  // The cabinet's title, and its labels in ivory.
  pen.fillStyle = '#0F3428'; pen.fillRect(0, 616, 768, 96);
  pen.strokeStyle = '#D8AE5C'; pen.lineWidth = 3; pen.strokeRect(9, 625, 750, 78); pen.lineWidth = 1.2; pen.strokeRect(16, 632, 736, 64);
  pen.fillStyle = '#EBC77C'; pen.font = `700 47px ${CAPS}`; pen.fillText('INSTRUMENTS', 384, 659);
  pen.font = 'italic 400 21px Baskerville, Georgia, serif'; pen.fillText('please put them back. Please', 384, 688);
  tools.forEach(({ name, note }, k) => {
    const [x, y] = [(k % 4) * 384, 736 + Math.floor(k / 4) * 104];
    pen.fillStyle = '#EDE3C6'; pen.fillRect(x, y, 384, 104);
    for (let q = 0; q < 12; q += 1) { pen.fillStyle = `rgba(150,104,50,${0.04 + 0.08 * hash(q + k * 3)})`; disc(pen, x + hash(q * 3 + k) * 384, y + hash(q * 5 + k) * 104, 30 * hash(q * 7 + k) ** 2 + 2); }
    pen.strokeStyle = '#5A3A1C'; pen.lineWidth = 3; pen.strokeRect(x + 8, y + 8, 368, 88);
    pen.fillStyle = '#1C120A'; pen.font = `700 41px ${CAPS}`; pen.fillText(name, x + 192, y + 42);
    pen.fillStyle = '#5A1A12'; pen.font = 'italic 400 25px Baskerville, Georgia, serif'; pen.fillText(note, x + 192, y + 77);
  });
  pen.restore();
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
  const kept0 = stock();
  const words = canvasTex(px(2048), px(768), drawWords);
  const stains = canvasTex(px(1280), px(512), (pen, w, h) => drawStains(pen, w, h, kept0));
  words.colorSpace = stains.colorSpace = THREE.NoColorSpace;
  const glows = canvasTex(px(768), px(512), (pen, w, h) => drawHalo(pen, w, h, kept0));
  glows.colorSpace = THREE.NoColorSpace;
  const cast = { stains, halo: glows };
  const crowd = canvasTex(px(1024), px(512), (pen, w, h) => drawCrowd(pen, w, h, kept0));
  // The lit shelves as the ward's glazes mirror them, from the door's side in and from the floor up.
  const shelfLight = canvasTex(256, 128, (pen, w, h) => {
    pen.fillStyle = '#050302';
    pen.fillRect(0, 0, w, h);
    const [X, Y] = [(z) => ((-z - 2) / 5) * w, (y) => h * (1 - y / 5)];
    for (const s of kept0.shelves) { const g = pen.createLinearGradient(0, Y(s.y + s.th), 0, Y(s.y)); g.addColorStop(0, '#FFCE86'); g.addColorStop(0.25, '#C87A2C'); g.addColorStop(1, '#3A1C08'); pen.fillStyle = g; pen.fillRect(X(s.near) + 1, Y(s.y + s.th) + 1, X(s.far) - X(s.near) - 2, Y(s.y) - Y(s.y + s.th) - 1.5); }
    for (const b of kept0.bottles) { pen.fillStyle = `rgba(${dyed(b)},0.8)`; pen.fillRect(X(b.at[2] + b.r), Y(b.at[1] + b.high * 0.7), X(-b.r * 2 - 2) - X(-2), Y(0) - Y(b.high * 0.7)); }
  });
  const pane = { x: WINDOW.x, at: [WINDOW.x - WINDOW.half, WINDOW.sill], wide: 2 * WINDOW.half, high: HIGH, z: -BACK, way: [0.72, 0.9, -1], tint: '#86AAF0', power: 2.6, shine: 1.3, map: canvasTex(256, 384, drawLights), pane: canvasTex(128, 192, drawPane) };
  const light = night(ctx, {
    low: [LEFT, 0, -BACK], high: [RIGHT, 7, -FRONT],
    sky: '#0E1626', bounce: '#0B0A0C',
    lamps: [
      { at: [BED.x, 2.5, -4.5], color: '#FFD9A0', power: 15, range: 7, size: 0.4, aim: [0, -1, 0], cone: [50, 33] },          // the great lamp over the bed
      { at: [-7.45, 2.1, -2.2], run: [0, 0, -4.8], color: '#FF9438', power: 0.9, range: 3.8, size: 0.25 },                         // the dispensary below
      { at: [-7.4, 4.3, -1.5], run: [0, 0, -5], color: '#FF9438', power: 0.85, range: 4.2, size: 0.3 },                         // and above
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
    window: pane,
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

  const skins = skin(drawWalnut, { size: [384, 384], per: [0.7, 0.7], rough: 0.32, strength: 1.2, bump: 0.5 });
  const oak = () => { const made = skins.clone(); made.color.setRGB(1.0, 1.25, 1.5); if (made.normalScale) made.normalScale.set(0.08, 0.08); return made; };
  const pale = () => { const made = oak(); made.color.setRGB(2.1, 3.0, 3.4); return made; };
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
    marble: veined(plain('#CFC6B2', 0.12, 0, 0.5, 0.5)),
    walnut: own(skins.clone(), 0.4, 0.4),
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
    rubber: plain('#141312', 0.45, 0, 0.4, 0.2),
    hose: plain('#5E1E14', 0.45, 0, 0.3, 0.2),
    leather: plain('#3A1C10', 0.42, 0, 0.6, 0.3, THREE.DoubleSide),
    dark: plain('#0C0A08', 0.8, 0, 0, 0, THREE.DoubleSide),
    paper: plain('#EADFBE', 0.9, 0, 0.3, 0.4, THREE.DoubleSide),
    fruit: own(std('#E06A08', { rough: 0.45, flat: false, emissive: '#2A0C00' }), 0.1, 0.2),
  };
  m.gauge.map = canvasTex(128, 128, (pen, w) => { const q = w / 2; pen.fillStyle = '#E8DEC4'; pen.fillRect(0, 0, w, w); pen.strokeStyle = '#1A120A'; pen.lineWidth = 2; ring(pen, q, q, w * 0.46); for (let k = 0; k <= 20; k += 1) { const a = Math.PI * (0.75 + (k / 20) * 1.5); pen.lineWidth = k % 5 ? 1.5 : 4; pen.strokeStyle = k > 16 ? '#9A1C10' : '#1A120A'; pen.beginPath(); pen.moveTo(q + Math.cos(a) * w * (k % 5 ? 0.37 : 0.32), q + Math.sin(a) * w * (k % 5 ? 0.37 : 0.32)); pen.lineTo(q + Math.cos(a) * w * 0.43, q + Math.sin(a) * w * 0.43); pen.stroke(); } gallifreyan(pen, q, q * 1.45, w * 0.1, '#1A120A', 3); });
  // The vault is glazed, and gives back a little of every lamp under it.
  Object.assign(m.vault, { emissive: new THREE.Color('#FFC48A'), emissiveMap: m.vault.map, emissiveIntensity: 0.1 });
  m.walnut.color.setRGB(0.72, 0.8, 0.86);
  if (m.walnut.normalScale) m.walnut.normalScale.set(0.3, 0.3);
  if (m.wool.normalScale) m.wool.normalScale.set(0.35, 0.35);
  const bone = copied(mats.coral);
  bone.color.setRGB(2.3, 2.5, 2.75);
  bone.emissive = new THREE.Color('#000000');
  bone.bumpScale = 3.4;
  if (!LOW) pitted(bone, { relief: 2, grime: 0.35 });
  bone.vertexColors = true;
  light(bone, 0.3);

  // What is written: two day books' pages, a jar's engraving, the cabinet's title and its ivory labels, all in one drawing.
  const tools = instruments();
  const writing = canvasTex(px(1536), px(1152), (pen, w, h) => drawWriting(pen, w, h, tools));
  writing.anisotropy = 8;
  const written = (material) => { material.map = writing; return material; };
  m.ivory = written(plain('#FFFFFF', 0.3, 0, 0.1, 0.4));
  m.ivory.emissive = new THREE.Color('#FFE9C4');      // the case's tube on them
  m.ivory.emissiveMap = writing;
  m.ivory.emissiveIntensity = 0.42;
  m.napkin = own(std('#FFFFFF', { rough: 0.95, flat: false, emissive: '#B8AE98', ei: 0.16, side: THREE.DoubleSide }), 0.05, 0.2);
  m.india = plain('#7A2A1C', 0.34, 0, 0.1, 0.5);
  m.graven = written(plain('#C8923E', 0.24, 0.95, 0.2, 1.2));
  m.bright = polished(ctx.toRoom);
  m.ebony = plain('#1C110C', 0.2, 0, 0.15, 0.6);
  // A shape's own square laid on part of that drawing, [x, y, wide, high] in its 1536 by 1152.
  const into = (g, [x, y, a, b]) => { const uv = g.attributes.uv; for (let k = 0; k < uv.count; k += 1) uv.setXY(k, (x + uv.getX(k) * a) / 1536, 1 - (y + (1 - uv.getY(k)) * b) / 1152); return g; };
  const pile = crew(room);
  const books = shelved('sickbay');                    // whatever is left about to read (books.js), one volume of a title and no more
  const read = new Set();
  const unread = (fits) => (book) => { const { title } = nameOf(book.n); return !read.has(title) && fits(book) && Boolean(read.add(title)); };
  // Two of the four written pages, side by side, for a day book: the desk's from the first, the counter's from the third.
  const spread = (first) => { const map = writing.clone(); map.repeat.set(0.5, 560 / 1152); map.offset.set(first / 4, 1 - 560 / 1152); map.needsUpdate = true; return map; };
  const under = shadows(room);
  const bench = new THREE.Group();                  // the same soft dark on the dispensary's counter
  bench.position.y = 0.9405 - FLOOR_UP;
  room.add(bench);
  const onBench = shadows(bench);
  const store = cellar(room, { toRoom: ctx.toRoom, words, crowd, halo: glows, pane });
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

  // Between them it is coffered: bronze runners along it, a turned boss wherever one crosses a rib, and a rim round every light.
  const normalAt = (t) => { const a = t * Math.PI; return Math.atan2(Math.sin(a) / RISE, Math.cos(a) / 3.5); };
  const boss = lathe([[0.1, 0], [0.105, 0.014], [0.085, 0.024], [0.09, 0.036], [0.055, 0.05], [0.05, 0.075], [0.026, 0.09], [0, 0.094]], LOW ? 12 : 22, 0.001).rotateX(Math.PI / 2);
  const inWindow = (x0, x1, t) => t < 0.36 && x1 > d0 - 0.1 && x0 < d1 + 0.1;
  const crossed = [LEFT + 0.1, EDGE, d0 - 0.16, d1 + 0.16, RIGHT - 0.1];
  for (const t of [0.14, 0.42, 0.58, 0.86]) {
    const [y, z] = over(t), lean = normalAt(t);
    for (let k = 0; k < 4; k += 1) {
      const [x0, x1] = [crossed[k] + 0.12, crossed[k + 1] - 0.12];
      if (inWindow(x0, x1, t)) continue;
      const mid = [(x0 + x1) / 2, y, z];
      pile.put(m.old, new THREE.BoxGeometry(x1 - x0, 0.1, 0.05), mid, [lean, 0, 0]);
      for (const s of [-1, 1]) pile.put(m.brass, new THREE.CylinderGeometry(0.009, 0.009, x1 - x0, LOW ? 4 : 7, 1, true).rotateZ(Math.PI / 2).translate(0, s * 0.046, 0.026), mid, [lean, 0, 0]);
    }
    for (const x of crossed.slice(1, 4)) if (!inWindow(x, x, t)) pile.put(m.brass, boss, [x, y - 0.075 * Math.cos(lean - Math.PI / 2) , z + 0.075 * Math.cos(lean)], [lean, 0, 0]);
  }
  // Gas laid on along its crown, in brass, with a cock to each length and a chain to pull it by.
  if (!LOW) {
    const [cy, cz] = over(0.5);
    pile.put(m.brass, rod([[LEFT, cy - 0.16, cz + 0.32], [RIGHT, cy - 0.16, cz + 0.32]], 0.019, 1, 9));
    for (const x of [-7.4, -5.6, -4.5, -0.2, 1.4]) { pile.put(m.old, rod([[x, cy, cz + 0.32], [x, cy - 0.13, cz + 0.32]], 0.008, 1, 6)); pile.put(m.old, loop(0.026, 0.007, 16), [x, cy - 0.16, cz + 0.32], [0, Math.PI / 2, 0]); }
    for (const [x, long] of [[-6.6, 0.8], [0.6, 1.1]]) { pile.put(m.brass, lathe([[0.03, -0.045], [0.034, -0.03], [0.022, -0.012], [0.022, 0.012], [0.034, 0.03], [0.03, 0.045]], 16), [x, cy - 0.16, cz + 0.32], [0, 0, Math.PI / 2]); pile.put(m.brass, rod([[x, cy - 0.17, cz + 0.32], [x, cy - 0.17 - long, cz + 0.32]], 0.0035, 1, 5)); pile.put(m.brass, lathe([[0, 0], [0.012, 0.008], [0.019, 0.034], [0.008, 0.06], [0, 0.066]], 14), [x, cy - 0.23 - long, cz + 0.32]); }
  }

  const MANTLES = LOW ? [] : [-6.05, -3.5, -1.05, 1.0];                         // the pipe's gaslights, lit below when the halo is made
  for (const x of MANTLES) {
    const [cy, cz] = over(0.5), at = [x, cy - 0.16, cz + 0.32];
    pile.put(m.brass, rod([at, [x, at[1] - 0.09, at[2]], [x, at[1] - 0.16, at[2] + 0.07], [x, at[1] - 0.13, at[2] + 0.15]], 0.0085, 14, 8));
    pile.put(m.brass, lathe([[0.012, -0.02], [0.03, 0], [0.034, 0.014], [0.028, 0.02]], 18), [x, at[1] - 0.12, at[2] + 0.15]);
    pile.put(basic('#FFD9A0'), lathe([[0, 0.012], [0.026, 0.016], [0.05, 0.045], [0.054, 0.08], [0.04, 0.115], [0.026, 0.13]], 20), [x, at[1] - 0.12, at[2] + 0.15]);
    pile.put(m.brass, lathe([[0.075, 0.2], [0.03, 0.225], [0.006, 0.235]], 18), [x, at[1] - 0.14, at[2] + 0.15]);
  }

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
  const place = (at, turn, on = true, kind = rose, size = 0.3) => { rounds.put(fins, kind.frame, at, turn); rounds.put(on ? mats.lens : mats.plate, kind.lens, at, turn); rounds.put(m.old, new THREE.TorusGeometry(size * 1.2, 0.016, 6, LOW ? 20 : 40), at, turn); if (on && !LOW) rounds.put(halo, new THREE.PlaneGeometry(size * 3, size * 3), at, turn); };
  // What the gaslights throw on the vault over them, laid along its curve.
  const glimmer = halo.clone();
  glimmer.map = canvasTex(128, 128, (pen, w) => { const g = pen.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); [[0, '#6A4C2A'], [0.12, '#4A331B'], [0.35, '#22170C'], [0.65, '#0A0704'], [1, '#000000']].forEach(([at, ink]) => g.addColorStop(at, ink)); pen.fillStyle = g; pen.fillRect(0, 0, w, w); });
  glimmer.color.set('#FFDDB0');
  for (const x of MANTLES) rounds.put(glimmer, sheet(8, 26, (u, v) => { const t = 0.485 + (v - 0.5) * 0.42, [y, z] = over(t), a = t * Math.PI; return [x + (u - 0.5) * 2.9, y - 0.055 * Math.sin(a), z + 0.055 * Math.cos(a)]; }, (u, v) => [u, v]));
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
  books.one({ at: [WINDOW.x - 0.8, WINDOW.sill + 0.0145, -BACK + 0.02], turn: 0.35, most: 0.23, fits: unread((book) => book.w > 0.026) });

  ///////////////
  // The gallery and its stair
  ///////////////
  const gw = EDGE - LEFT;
  const gx = (EDGE + LEFT) / 2;
  pile.put(planked(plain('#FFFFFF', 0.4, 0, 0.4, 0.25), -6.98), face(gw, run), [gx, DECK - 0.004, midZ], [-Math.PI / 2, 0, 0]);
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
  pile.put(m.brass, rod([[STAIR.foot + 0.03, -0.16 + 0.05 + 0.045, -STAIR.edge - 0.036], [STAIR.head + 0.03, DECK - 0.115 + 0.045, -STAIR.edge - 0.036]].map(([x, y, z]) => [x, Math.max(0.02, y), z]), 0.006));
  // Under each tread's end a carved scroll with a gilt eye; between them, along the string, turned studs.
  for (let k = 1; k < STAIR.steps; k += 1) {
    const [x, y, z] = [STAIR.foot - (k + 0.5) * go, (k + 0.5) * lift, -STAIR.edge - 0.042];
    const curl = (cx, cy, r, way) => Array.from({ length: LOW ? 9 : 17 }, (_, i) => { const a = way * (i / (LOW ? 8 : 16)) * TAU * 1.15, q = r * (1 - 0.72 * (i / (LOW ? 8 : 16))); return [cx - way * Math.cos(a) * q, cy + Math.sin(a) * q, z]; });
    pile.put(m.brass, rod([...curl(x + 0.055, y + 0.02, 0.05, 1).reverse(), ...curl(x - 0.055, y - 0.03, 0.034, -1)], 0.0072, LOW ? 20 : 30, 4));
    pile.put(m.brass, lathe([[0.017, 0], [0.015, 0.007], [0.006, 0.013], [0, 0.014]], 12), [x + 0.055, y + 0.02, z + 0.006], [-Math.PI / 2, 0, 0]);
    if (k % 2) pile.put(m.brass, lathe([[0.026, 0], [0.027, 0.006], [0.016, 0.01], [0.012, 0.018], [0, 0.022]], 16), [x - 0.005, y - 0.085, z + 0.006], [-Math.PI / 2, 0, 0]);
  }
  // Under it the tiles run up in a border of their own, with a lamp-black line, and a card for whoever takes it.
  enamel(room, 'sickbay-stairs', [-4.7, 1.105, -STAIR.edge - 0.03], Math.PI, [0.46, 0.156], ['#EDE3C8', '#8E2018'], [['ONE STEP AT A TIME', 1.1], ['twice daily, after tea', 0.85, true]]);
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
    pile.put(m.old, swept([[-w / 2, 0], [-w / 2, niche.tall], [w / 2, niche.tall], [w / 2, 0]], [[-0.004, 0], [-0.004, 0.036], [0.012, 0.044], [0.04, 0.044], [0.056, 0.034], [0.056, 0]]), [mx, 0, z0], IN);
    [['#1C4A38', '#D8CFB8', 1.14], ['#16305C', '#C09A3A', 1.28], ['#6A1C12', '#D8CFB8', 1.05]].forEach(([body, neck, h], k) => {
      const [x, z] = [mx - 0.31 + k * 0.31, z0 + 0.2 + 0.05 * (k % 2)];
      pile.put(plain(body, 0.16, 0.1, 0.6, 0.9), lathe([[0.112, 0], [0.121, 0.012], [0.121, h * 0.8]], 48), [x, 0.01, z]);
      pile.put(m.brass, lathe([[0.1215, 0], [0.1235, 0.004], [0.1235, 0.026], [0.1215, 0.03]], 48), [x, h * 0.8 - 0.005, z]);
      pile.put(m.brass, loop(0.034, 0.0055, 26), [x, h + 0.125, z], [Math.PI / 2, 0, 0]);
      for (const q of [0, 1]) pile.put(m.brass, rod([[x - 0.034 * Math.cos(q * 1.57), h + 0.125, z - 0.034 * Math.sin(q * 1.57)], [x + 0.034 * Math.cos(q * 1.57), h + 0.125, z + 0.034 * Math.sin(q * 1.57)]], 0.0035, 1, 5));
      pile.put(m.brass, lathe([[0.008, 0], [0.008, 0.05]], 10), [x, h + 0.08, z]);
      pile.put(plain(neck, 0.18, 0, 0.6, 0.8), lathe([[0.121, h * 0.8], [0.1205, h * 0.825], [0.117, h * 0.855], [0.108, h * 0.885], [0.095, h * 0.913], [0.08, h * 0.935], [0.062, h * 0.953], [0.045, h * 0.965], [0.036, h * 0.98], [0.034, h]], 48, 0.0005), [x, 0.01, z]);
      pile.put(m.brass, lathe([[0.026, 0], [0.02, 0.07], [0.03, 0.08], [0, 0.1]], 8), [x, h, z]);
      pile.put(m.brass, lathe([[0.04, 0], [0.04, 0.022], [0.033, 0.022]], 14), [x, h + 0.05, z - 0.045], [-Math.PI / 2, 0, 0]);
      pile.put(m.gauge, new THREE.CircleGeometry(0.033, 14), [x, h + 0.05, z - 0.069], IN);
      pile.put(m.hose, rod([[x + 0.02, h + 0.04, z], [x + 0.1, h + 0.06, z - 0.04], [x + 0.13, h - 0.25, z - 0.1], [x + 0.05, 0.7 - 0.1 * k, z - 0.13], [x - 0.02, 0.9 - 0.08 * k, z - 0.14]], 0.011, 40, 8, 0.16));
    });
    pile.put(m.wool, rod([[niche.x0 - 0.02, 0.92, z0 - 0.03], [mix(niche.x0, niche.x1, 0.25), 0.8, z0 - 0.035], [mx, 0.75, z0 - 0.035], [mix(niche.x0, niche.x1, 0.75), 0.8, z0 - 0.035], [niche.x1 + 0.02, 0.92, z0 - 0.03]], 0.017, 10, 9, 0.12));
    for (const x of [niche.x0 - 0.02, niche.x1 + 0.02]) pile.put(m.brass, knob(0.028), [x, 0.925, z0 - 0.03]);
    under.put(mx, z0 + 0.25, 1.2, 0.7);
  }

  ///////////////
  // The dispensary
  ///////////////
  const tags = own(std('#FFFFFF', { rough: 0.6, flat: false }), 0.3);
  tags.map = canvasTex(px(960), px(200), (pen, w, h) => {
    const [a, b] = [w / 10, h / 4];
    'LINT;PINS;SPLINTS;SLINGS;STRING;MORE STRING;KEYS, ODD;TEETH;CORKS;WAX;LABELS;BEES;PLASTERS;BIG PLASTERS;SPOONS;NOT SPOONS;TUBING;WICKS;FUSES;SPARE FUSES;BANDAGES;BOW TIES;SEEDS;MAGNETS;GLOVES, L;GLOVES, R;GLOVES, 3RD;STAMPS;BUTTONS;LOLLIES;FEATHERS;MARBLES;NEEDLES;HAY;CANDLES;SHELLS;MATCHES;TUESDAY;IMPORTANT;MISC.'.split(';').forEach((text, k) => {
      const [x, y] = [(k % 10) * a, Math.floor(k / 10) * b];
      pen.fillStyle = ['#D9C99C', '#CDBA88', '#E0D4B0'][k % 3]; pen.fillRect(x, y, a, b);
      for (let q = 0; q < 7; q += 1) { pen.fillStyle = `rgba(110,66,24,${0.08 + 0.16 * hash(q + k * 3)})`; disc(pen, x + hash(q * 3 + k) * a, y + hash(q * 5 + k) * b, b * 0.14 * hash(q * 7 + k)); }
      pen.fillStyle = k % 7 === 3 ? '#6A120C' : '#20140C'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
      let z = b * 0.56; do { pen.font = `700 ${z}px ${FACES[[0, 4, 1][k % 3]][0]}`; z -= 0.5; } while (z > 5 && pen.measureText(text).width > a * 0.86);
      pen.fillText(text, x + a / 2, y + b * 0.54);
    });
  });
  const tag = (w, h, k) => { const g = new THREE.PlaneGeometry(w, h); const uv = g.attributes.uv; for (let e = 0; e < 4; e += 1) uv.setXY(e, (uv.getX(e) + (k % 10)) / 10, 1 - (Math.floor(k / 10) + 1 - uv.getY(e)) / 4); return g; };
  const shelfPull = plain('#C08C3C', 0.24, 0.95, 0.5, 1.2, THREE.DoubleSide);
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
    const cup = new THREE.SphereGeometry(0.03, LOW ? 6 : 10, LOW ? 3 : 5, 0, Math.PI, 0, Math.PI * 0.62).scale(1, 0.72, 0.72);      // a cupped pull
    const holder = swept([[-0.043, -0.0175], [0.043, -0.0175], [0.043, 0.0175], [-0.043, 0.0175]], [[0.001, 0], [0.001, 0.003], [-0.004, 0.004], [-0.006, 0]], true);
    const drawer = drawered(plain('#1E4A3A', 0.2, 0, 0.5, 0.5), [near, 0.21], [span / 10, 0.185]);
    const across = 10;
    for (let i = 0; i < across; i += 1) for (let j = 0; j < 4; j += 1) {
      const w = span / across;
      const z = near - (i + 0.5) * w;
      const out = hash(i * 7 + j * 3) > 0.95 ? 0.07 : 0;                   // one or two not quite shut
      const y = 0.21 + j * 0.185;
      pile.put(drawer, out ? block(w - 0.022, 0.166, 0.1, 0.008) : fascia(w - 0.022, 0.166, 0.018, 0.011), wall(z, y, deep - 0.01 + (out ? 0.03 : 0)), WEST);
      pile.put(tags, tag(0.086, 0.035, i + j * 10), wall(z, y + 0.034, deep + 0.0095 + (out ? 0.064 : 0)), WEST);
      pile.put(m.brass, holder, wall(z, y + 0.034, deep + 0.0085 + (out ? 0.064 : 0)), WEST);
      pile.put(shelfPull, cup, wall(z, y - 0.042, deep + 0.0075 + (out ? 0.064 : 0)), WEST);
    }
    under.put(LEFT + 0.36, mz, 1.0, span + 0.4);
  }
  // Shelves over it and over the gallery: walnut, fluted and arched, a warm tube behind the head of every
  // shelf, turned brass along its lip, and a picture lamp to each bay to read the labels by.
  const shelfWood = cased(own(oak()), cast);
  const shelfBack = cased(own(pale()), cast, { boards: true });
  const shelfBrass = cased(plain('#B98638', 0.26, 0.95, 0.5, 1.1, THREE.DoubleSide), cast, { thing: true });
  const thing = cased(plain('#FFFFFF', 0.55, 0, 0.3, 0.25), cast, { thing: true });
  const shiny = cased(plain('#FFFFFF', 0.16, 0, 0.2, 0.6), cast, { thing: true });
  const signs = cased(own(std('#FFFFFF', { rough: 0.45, flat: false }), 0.4), cast, { thing: true });
  signs.map = signs.emissiveMap = canvasTex(px(512), px(512), drawSigns);
  signs.emissive = new THREE.Color('#FFFFFF');
  signs.emissiveIntensity = 0.5;
  const card = (k, w, h) => { const g = new THREE.PlaneGeometry(w, h); const uv = g.attributes.uv; const [x, y, a, b] = k < 10 ? [(k % 2) / 2, 1 - (Math.floor(k / 2) + 1) / 10, 0.5, 0.1] : [((k - 10) % 3) / 3, 0.25 - Math.floor((k - 10) / 3) / 4, 1 / 3, 0.25]; for (let e = 0; e < 4; e += 1) uv.setXY(e, x + uv.getX(e) * a, y + uv.getY(e) * b); return g; };
  const tubes = lit('#FFC27A', 2.6);
  const { front: deep, tube: TUBE, lamp: LAMP } = SHELVES;
  // A moulding stood on its end: its section's second number runs along the wall.
  const upright = (section, high) => moulding(section, high).rotateZ(Math.PI / 2).rotateY(Math.PI / 2);
  const flutes = [[0, -0.034], [0.012, -0.034], [0.016, -0.03], [0.016, -0.027], [0.01, -0.024], [0.014, -0.02], [0.014, -0.016], [0.006, -0.012], [0.006, -0.009], [0.014, -0.005], [0.014, 0.005], [0.006, 0.009], [0.006, 0.012], [0.014, 0.016], [0.014, 0.02], [0.01, 0.024], [0.016, 0.027], [0.016, 0.03], [0.012, 0.034], [0, 0.034]];
  const nose = [[-0.004, -0.024], [0.004, -0.025], [0.009, -0.021], [0.004, -0.016], [0.011, -0.011], [0.0135, -0.006], [0.0125, -0.001], [0.008, 0.0005], [-0.002, 0.0005]];
  [SHELVES.low, SHELVES.high].forEach(([from, long, y0, y1, bays, tiers], upper) => {
    const to = from - long;
    const [w, th, mid] = [long / bays, (y1 - y0) / tiers, (from + to) / 2];
    const lamp = upper ? LAMP.high : LAMP.low;
    pile.put(shelfBack, face(long, y1 - y0 + 0.04), wall(mid, (y0 + y1) / 2, 0.008), WEST);
    for (let i = 0; i <= bays; i += 1) {
      const z = from - i * w;
      pile.put(shelfWood, new THREE.BoxGeometry(0.036, y1 - y0 + 0.04, deep - 0.012), wall(z, (y0 + y1) / 2, (deep - 0.012) / 2), WEST);
      pile.put(shelfWood, upright(flutes, y1 - y0 - 0.12), wall(z, (y0 + y1) / 2 + 0.005, deep - 0.014));
      pile.put(shelfWood, block(0.078, 0.07, 0.03, 0.005, i), wall(z, y0 + 0.012, deep - 0.002), WEST);
      pile.put(shelfWood, block(0.078, 0.062, 0.03, 0.006, i + 9), wall(z, y1 - 0.034, deep - 0.002), WEST);
      pile.put(shelfBrass, lathe([[0.017, 0], [0.017, 0.003], [0.01, 0.006], [0.004, 0.009], [0, 0.0095]], 14), wall(z, y1 - 0.034, deep + 0.013), [0, 0, -Math.PI / 2]);
    }
    for (let j = 0; j <= tiers; j += 1) {
      const y = y0 + j * th;
      pile.put(shelfWood, face(long, deep - 0.01), wall(mid, y, (deep - 0.01) / 2), [-Math.PI / 2, 0, Math.PI / 2]);
      if (j) pile.put(shelfWood, face(long, deep - 0.01), wall(mid, y - 0.022, (deep - 0.01) / 2), [Math.PI / 2, 0, Math.PI / 2]);
      if (j < tiers) for (let i = 0; i < bays; i += 1) {
        const [near, far] = [from - i * w - 0.034, from - (i + 1) * w + 0.034];
        const zc = (near + far) / 2;
        const cell = [y, y + th, from - (i + 1) * w, from - i * w];
        pile.put(shelfWood, moulding(nose, near - far + 0.004), wall(zc, y, deep - 0.01), WEST);
        // The tube in its brass gutter.
        pile.put(tubes, new THREE.CylinderGeometry(0.0062, 0.0062, TUBE.half * 2, 8, 1, true), wall(zc, y + th - TUBE.down, TUBE.out), [Math.PI / 2, 0, 0]);
        pile.put(shelfBrass, moulding([[0.012, 0.011], [0.034, 0.014], [0.05, 0.008], [0.058, -0.006], [0.0565, -0.007], [0.049, 0.006], [0.034, 0.012]], TUBE.half * 2 + 0.05), wall(zc, y + th - TUBE.down, 0), WEST);
        for (const s of [-1, 1]) pile.put(shelfBrass, new THREE.CylinderGeometry(0.0085, 0.0085, 0.016, 6), wall(zc + s * (TUBE.half + 0.006), y + th - TUBE.down, TUBE.out), [Math.PI / 2, 0, 0]);
        // The gallery rail, turned posts under it.
        store.put({ at: wall(near + 0.006, y + 0.0525, deep - 0.013), high: near - far + 0.012, thick: 0.0042, form: 99, turn: [-Math.PI / 2, 0, 0], cell, seed: hash(i * 3 + j) });
        for (let k = 0; k < 6; k += 1) store.put({ at: wall(near - 0.022 - (k / 5) * (near - far - 0.044), y, deep - 0.013), high: 0.0525, form: FORMS.length - 1, cell });
      }
    }
    // The arched heads: a board cut to a flat arch, a bead of gilt and a moulding round its edge, a keystone.
    const [a, h] = [w / 2 - 0.034, 0.1];
    const n = LOW ? 12 : 20;
    const curve = Array.from({ length: n + 1 }, (_, k) => { const t = Math.PI * (1 - k / n); return [Math.cos(t) * a, -h - 0.004 + Math.sin(t) * (h - 0.012)]; });
    for (let i = 0; i < bays; i += 1) {
      const at = wall(from - (i + 0.5) * w, y1 - 0.02, deep - 0.016);
      pile.put(shelfWood, shape([[-a, -h], ...curve.slice(1, -1), [a, -h], [a, 0.02], [-a, 0.02]]), [at[0] + 0.012, at[1], at[2]], WEST);
      pile.put(shelfWood, swept(curve, [[-0.001, -0.012], [-0.001, 0.014], [0.004, 0.021], [0.01, 0.019], [0.013, 0.012]]), at, WEST);
      pile.put(shelfBrass, swept(curve, [[0.014, 0.012], [0.0155, 0.0165], [0.019, 0.0165], [0.0205, 0.012]]), at, WEST);
      pile.put(shelfWood, block(0.05, 0.062, 0.034, 0.008, i), [at[0] + 0.018, at[1] - 0.004, at[2]], WEST);
      // The picture lamp: a brass arm out of the cornice, a half round shade, the light in it.
      const z = from - (i + 0.5) * w;
      const [x, y] = [LEFT + lamp[0], lamp[1]];
      const rise = upper ? 0.09 : 0.075;
      pile.put(shelfBrass, rod([[LEFT + deep + 0.01, y + rise - 0.03, z], [LEFT + deep + 0.07, y + rise, z], [x - 0.04, y + rise, z], [x, y + 0.036, z]], 0.0065, 12, 7));
      pile.put(shelfBrass, sheet(LOW ? 5 : 9, 1, (u, v) => { const t = -0.35 + u * 3.5; return [Math.cos(t) * 0.036, Math.sin(t) * 0.036, (v - 0.5) * 0.26]; }), [x, y, z]);
      for (const s of [-1, 1]) pile.put(shelfBrass, new THREE.CircleGeometry(0.036, 12, -0.35, 3.5), [x, y, z + s * 0.13]);
      pile.put(tubes, new THREE.CylinderGeometry(0.011, 0.011, 0.2, 8, 1, true), [x, y - 0.002, z], [Math.PI / 2, 0, 0]);
      // The bay's name on an enamel plate carried before its lamp, tipped to whoever stands below, with nothing before it.
      const lean = [0.42, Math.PI / 2, 0, 'YXZ'];
      const [px0, py0] = [x + 0.05, y + 0.036];
      pile.put(signs, card(i + upper * 5, 0.42, 0.072), [px0 + 0.0045, py0 - 0.002, z], lean);
      pile.put(shelfBrass, swept([[-0.21, -0.036], [0.21, -0.036], [0.21, 0.036], [-0.21, 0.036]], [[0, 0], [0, 0.005], [-0.005, 0.005], [-0.007, 0]], true), [px0, py0, z], lean);
      pile.put(shelfBrass, new THREE.PlaneGeometry(0.424, 0.076), [px0 - 0.001, py0, z], [-0.42, -Math.PI / 2, 0, 'YXZ']);
      for (const s of [-1, 1]) pile.put(shelfBrass, rod([[x - 0.01, y + 0.034, z + s * 0.1], [px0 - 0.004, py0 + 0.01, z + s * 0.1]], 0.004, 1, 6));
    }
    // The cornice, with a course of teeth on the upper one.
    pile.put(shelfWood, face(long + 0.06, upper ? 0.16 : 0.07), wall(mid, y1 + (upper ? 0.08 : 0.03), deep + 0.012), WEST);
    const crown = upper ? [[0.012, 0.115], [0.02, 0.118], [0.024, 0.128], [0.034, 0.132], [0.05, 0.15], [0.056, 0.166], [0.068, 0.17], [0.068, 0.186], [-deep, 0.19]] : [[0.012, 0.052], [0.02, 0.055], [0.034, 0.064], [0.04, 0.075], [-deep, 0.078]];
    pile.put(shelfWood, moulding(crown, long + 0.12), wall(mid, y1, deep), WEST);
    pile.put(shelfWood, moulding([[0.012, -0.004], [0.02, 0.0], [0.022, 0.006], [0.012, 0.012]], long + 0.07), wall(mid, y1, deep), WEST);
    if (upper && !LOW) for (let k = 0; k < 74; k += 1) { const z = from - (k + 0.5) * (long / 74); pile.put(shelfWood, new THREE.BoxGeometry(0.036, 0.018, 0.02), wall(z, y1 + 0.122, deep + 0.02), WEST); }
  });
  // The bottles, and what is kept among them.
  for (const b of kept0.bottles) store.put(b);
  const put = (material, g, at, turn, tint, size) => pile.put(material, g, at, turn, size ?? [1, 1, 1], tint ? new THREE.Color(tint) : null);
  const ball = (r, a = 10, b = 7) => new THREE.SphereGeometry(r, LOW ? Math.round(a * 0.6) : a, LOW ? Math.round(b * 0.7) : b);
  for (const { what, at: [x, y, z], s } of kept0.things) {
    const cell = s.cell;
    const jar = (how) => store.put({ at: [x, y, z], form: 0, stop: 3, finish: 1, glass: '#F6FCF8', stuff: 5, cell, dust: 0.7, seed: hash(z * 7 + y), turn: [0, 0.1, 0], ...how });
    if (what === 'babies') {
      // Jelly babies, dusted with starch, heads and stomachs and stubby arms.
      jar({ high: 0.2, label: named('JELLY BABIES'), style: 1, dye: '#B01020' });
      const inks = ['#B01424', '#D86A0C', '#D8A010', '#2C7A20', '#3A1C44', '#D85C7C'];
      for (let k = 0; k < (LOW ? 14 : 28); k += 1) {
        const [r, a] = [0.041 * Math.sqrt(hash(k * 3.3)), hash(k * 5.1) * TAU];
        const p = [x + Math.cos(a) * r, y + 0.024 + 0.105 * (k / 30) + 0.008 * hash(k), z + Math.sin(a) * r];
        const turn = [hash(k * 7) * TAU, hash(k * 9) * TAU, hash(k * 11) * TAU];
        const g = weld([ball(0.0085, 6, 4).scale(1, 1.3, 0.72), ball(0.0062, 6, 4).translate(0, 0.0148, 0), new THREE.CylinderGeometry(0.0032, 0.0036, 0.026, 5, 1, true).rotateZ(Math.PI / 2).translate(0, 0.0045, 0.002), new THREE.CylinderGeometry(0.0036, 0.004, 0.012, 5, 1, true).translate(0.004, -0.0125, 0), new THREE.CylinderGeometry(0.0036, 0.004, 0.012, 5, 1, true).translate(-0.004, -0.0125, 0)]);
        put(shiny, g, p, turn, inks[Math.floor(hash(k * 13) * 6)]);
      }
    } else if (what === 'eyes') {
      jar({ high: 0.17, form: 6, stop: 0, finish: 0, label: -1 });
      for (let k = 0; k < 6; k += 1) { const a = k * 2.2; const g = ball(0.0125, 10, 8); const p = [x + Math.cos(a) * 0.02, y + 0.026 + 0.016 * k, z + Math.sin(a) * 0.02]; const way = [0, Math.PI / 2 + (hash(k * 3) - 0.5) * 1.6, 0]; put(shiny, g, p, [0, 0, 0], '#C8BC9E'); const q = (r) => [p[0] + Math.sin(way[1]) * r, p[1], p[2] + Math.cos(way[1]) * r]; put(shiny, new THREE.CircleGeometry(0.0062, 12), q(0.0117), way, ['#2A5A7A', '#4A7A2A', '#6A3A10'][k % 3]); put(shiny, new THREE.CircleGeometry(0.0028, 8), q(0.0126), way, '#050505'); }
    } else if (what === 'celery') {
      jar({ high: 0.15, form: 5, stop: -1, stuff: 0, dye: '#DDE8C8', level: 0.55 });
      for (let k = 0; k < 4; k += 1) { const a = k * 1.7 + 0.4; const tip = [x + Math.cos(a) * 0.035, y + 0.2 + 0.03 * hash(k), z + Math.sin(a) * 0.045]; put(shiny, rod([[x + Math.cos(a) * 0.008, y + 0.012, z + Math.sin(a) * 0.008], [x + Math.cos(a) * 0.013, y + 0.12, z + Math.sin(a) * 0.013], tip], (t) => 0.0065 - 0.0035 * t, 5, 6), undefined, undefined, '#8FA84C'); for (let q = 0; q < 5; q += 1) put(thing, sheet(2, 2, (u, v) => [(u - 0.5) * 0.02 * Math.sin((v * 0.8 + 0.2) * Math.PI), v * 0.028, 0.004 * Math.sin(u * 6 + v * 4)]), tip, [0.7 * Math.sin(q * 2.1), q * 1.3, 0.9 * Math.cos(q * 1.9)], q % 2 ? '#5E8A22' : '#86A83A'); }
    } else if (what === 'mortar') {
      put(shiny, lathe([[0.034, 0], [0.04, 0.003], [0.041, 0.01], [0.03, 0.017], [0.03, 0.022], [0.046, 0.034], [0.058, 0.058], [0.062, 0.08], [0.066, 0.083], [0.066, 0.088], [0.061, 0.09], [0.056, 0.082], [0.05, 0.056], [0.034, 0.036], [0, 0.03]], 30), [x, y, z], undefined, '#C9BFA6');
      put(shiny, rod([[x + 0.01, y + 0.04, z], [x - 0.012, y + 0.085, z + 0.026], [x - 0.03, y + 0.135, z + 0.05]], (t) => (t < 0.2 ? 0.0135 : 0.0075 + 0.003 * t), 8, 10), undefined, undefined, '#D6CCB4');
      put(thing, new THREE.CircleGeometry(0.048, 16), [x, y + 0.056, z], [-Math.PI / 2, 0, 0], '#7E8A2A');
    } else if (what === 'ampoules' || what === 'tubes') {
      // A rack: a drilled board over a foot, ampoules or test tubes stood in it.
      const slim = what === 'ampoules';
      const [many, gap, high] = slim ? [8, 0.024, 0.085] : [6, 0.031, 0.13];
      const long = many * gap + 0.014;
      const up = slim ? 0.03 : 0.075;
      put(shelfWood, block(long, 0.012, 0.046, 0.003, 3), [x, y + 0.006, z], WEST);
      put(shelfWood, block(long, 0.007, 0.042, 0.002, 5), [x, y + up, z], WEST);
      for (const q of [-1, 1]) put(shelfWood, block(0.008, up, 0.042, 0.002, 7), [x, y + up / 2 + 0.004, z + q * (long / 2 - 0.004)], WEST);
      for (let k = 0; k < many; k += 1) if (hash(k * 3 + z) > 0.14) { const q = hash(k * 5.7 + y + z); store.put({ at: [x, y + 0.012, z + (k - (many - 1) / 2) * gap], high: high * (slim ? 1 : 0.95 + 0.1 * q), form: slim ? 9 : 10, stop: slim ? -1 : q > 0.4 ? 0 : -1, dye: LIT['arutgvyoc'[Math.floor(q * 9)]], stuff: [0, 0, 2, 0, 3][Math.floor(hash(q * 9) * 5)], glass: slim && z > -4 ? '#B05A14' : '#F6FCF8', level: 0.34 + 0.2 * hash(q * 3), cell, seed: q, dust: 0.4, top: '#7A5230' }); }
    } else if (what === 'box') {
      // A blue box in a bottle, laid on its side in a cradle.
      const h = 0.21;
      store.put({ at: [x, y + 0.09, z + 0.1], high: h, form: 2, stop: 0, stuff: 5, glass: '#F6FCF8', cell, turn: [-Math.PI / 2, 0, 0], seed: 0.31, dust: 0.3 });
      for (const q of [-0.04, 0.05]) put(shelfWood, block(0.13, 0.02, 0.012, 0.003, 4), [x, y + 0.01, z + q]);
      const b0 = [x, y + 0.028, z + 0.045];
      put(thing, new THREE.BoxGeometry(0.044, 0.003, 0.044), [b0[0], b0[1] + 0.0015, b0[2]], undefined, '#0A1E4E');
      put(thing, new THREE.BoxGeometry(0.038, 0.066, 0.038), [b0[0], b0[1] + 0.036, b0[2]], undefined, '#0C2A6E');
      for (const [q, e] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) for (const s2 of [-1, 1]) for (let k = 0; k < 4; k += 1) put(thing, new THREE.PlaneGeometry(0.013, 0.012), [b0[0] + q * 0.0193 + e * s2 * 0.0085, b0[1] + 0.013 + k * 0.0148, b0[2] + e * 0.0193 + q * s2 * 0.0085], [0, q ? (q * Math.PI) / 2 : e < 0 ? Math.PI : 0, 0], k === 3 ? '#E8E2C8' : '#071A4A');
      put(thing, new THREE.BoxGeometry(0.043, 0.006, 0.043), [b0[0], b0[1] + 0.071, b0[2]], undefined, '#0B2664');
      put(thing, new THREE.BoxGeometry(0.034, 0.005, 0.034), [b0[0], b0[1] + 0.0765, b0[2]], undefined, '#0B2664');
      pile.put(tubes, new THREE.CylinderGeometry(0.003, 0.003, 0.007, 7), [b0[0], b0[1] + 0.0825, b0[2]]);
    } else if (what === 'weights') {
      put(shelfWood, block(0.15, 0.014, 0.05, 0.004, 2), [x, y + 0.007, z], WEST);
      [1, 0.82, 0.66, 0.52, 0.4].forEach((q, k) => put(shelfBrass, lathe([[0.016, 0], [0.0165, 0.002], [0.0165, 0.028], [0.0145, 0.031], [0.006, 0.033], [0.0045, 0.038], [0.0085, 0.044], [0.007, 0.05], [0, 0.052]], 18), [x, y + 0.014, z + [0.052, 0.016, -0.014, -0.037, -0.056][k]], undefined, undefined, [q, q, q]));
    } else if (what === 'pills') {
      const inks = ['#8E2A1C', '#C8B88E', '#2A4A3E', '#B08A3A'];
      [[0, 0, 0.03, 0.02], [0.003, 0.02, 0.026, 0.016], [-0.006, 0, 0.022, 0.024]].forEach(([dx, up, r, h], k) => { const c = [x + dx, y + up, z + (k === 2 ? 0.05 : -0.012)]; put(thing, lathe([[r, 0], [r, h * 0.55], [r * 1.05, h * 0.56], [r * 1.05, h], [0, h]], 22, 0.0001), c, undefined, inks[k]); put(signs, card(12, r * 1.3, r * 1.0), [c[0], c[1] + h + 0.0006, c[2]], [-Math.PI / 2, 0, Math.PI / 2 + 0.3 * k]); });
    } else if (what === 'twine') {
      put(thing, ball(0.036, 16, 10), [x, y + 0.034, z], [0.4, 0, 0.3], '#8E6A3A');
      for (let k = 0; k < 7; k += 1) put(thing, new THREE.TorusGeometry(0.0355, 0.0022, 4, 20), [x, y + 0.034, z], [hash(k * 3) * 3, hash(k * 5) * 3, 0], k % 2 ? '#A88452' : '#74552C');
      put(thing, rod([[x + 0.03, y + 0.02, z], [x + 0.045, y + 0.003, z + 0.02], [x + 0.03, y + 0.002, z + 0.05], [x + 0.05, y + 0.002, z + 0.07]], 0.0014, 8, 4), undefined, undefined, '#A88452');
    } else if (what === 'gap') {
      put(signs, card(z < -4 ? 10 : 11, 0.07, 0.052), [x + 0.012, y + 0.024, z + 0.012], [-0.32, Math.PI / 2 - 0.12, 0, 'YXZ']);
    } else if (what === 'banana') {
      for (const q of [0, 1]) put(shiny, rod([[x - 0.02 + q * 0.03, y + 0.016, z + 0.08], [x + 0.012 + q * 0.03, y + 0.017, z + 0.04], [x + 0.016 + q * 0.028, y + 0.018, z - 0.02], [x - 0.004 + q * 0.024, y + 0.03, z - 0.075], [x - 0.012 + q * 0.018, y + 0.038, z - 0.088]], (t) => 0.004 + 0.0125 * Math.sin(Math.min(1, t * 1.12) * Math.PI) ** 0.55 * (t > 0.92 ? 0.3 : 1), 14, 8), undefined, undefined, q ? '#C89A18' : '#D8AE22');
      put(signs, card(13, 0.07, 0.052), [x + 0.03, y + 0.03, z - 0.1], [-0.3, Math.PI / 2 + 0.2, 0, 'YXZ']);
    } else if (what === 'duck') {
      const c = '#E0AE10';
      put(shiny, ball(0.024, 12, 8), [x, y + 0.019, z], undefined, c, [1, 0.8, 1.35]); put(shiny, ball(0.016, 12, 8), [x, y + 0.046, z + 0.014], undefined, c); put(shiny, ball(0.007, 7, 5), [x, y + 0.043, z + 0.031], undefined, '#D85A0C', [1.2, 0.5, 1.2]);
      for (const q of [-1, 1]) put(shiny, ball(0.0022, 5, 4), [x + q * 0.0095, y + 0.05, z + 0.0255], undefined, '#050505');
    } else if (what === 'books') {
      const up = y + books.pile({ at: [x - 0.02, y, z], turn: Math.PI / 2, many: 3, loose: 0.5, most: 0.212, fits: unread((book) => book.w < 0.045 && book.deep < 0.14) }).top;
      put(shelfBrass, new THREE.TorusGeometry(0.026, 0.0028, 5, 24), [x - 0.01, up + 0.004, z + 0.02], [Math.PI / 2, 0, 0]); put(shelfBrass, rod([[x + 0.014, up + 0.004, z + 0.008], [x + 0.055, up + 0.004, z - 0.03]], 0.0036, 1, 6));
    } else if (what === 'scales') {
      put(shelfWood, block(0.17, 0.016, 0.07, 0.005, 6), [x, y + 0.008, z], WEST);
      put(shelfBrass, lathe([[0.02, 0], [0.02, 0.004], [0.007, 0.012], [0.0045, 0.03], [0.006, 0.09], [0.0035, 0.1], [0.0035, 0.15], [0.006, 0.156], [0, 0.164]], 16), [x, y + 0.016, z]);
      put(shelfBrass, rod([[x, y + 0.158, z - 0.07], [x, y + 0.168, z], [x, y + 0.152, z + 0.07]], (t) => 0.0018 + 0.002 * Math.sin(t * Math.PI), 8, 6));
      for (const q of [-1, 1]) { const top = q < 0 ? 0.158 : 0.152; const c = [x, y + top - 0.095, z + q * 0.07]; for (let k = 0; k < 3; k += 1) { const t = (k / 3) * TAU; put(shelfBrass, rod([[c[0], y + top, c[2]], [c[0] + Math.cos(t) * 0.027, c[1] + 0.005, c[2] + Math.sin(t) * 0.027]], 0.0007, 1, 3)); } put(shelfBrass, lathe([[0, 0], [0.018, 0.001], [0.028, 0.006], [0.029, 0.0075], [0.027, 0.0075], [0.017, 0.003], [0, 0.002]], 20, 0.0002), c); }
      put(thing, ball(0.012, 8, 6), [x, y + 0.064, z + 0.07], undefined, '#7A6A9A', [1, 0.6, 1]);
    } else if (what === 'watch') {
      // A fob watch with rings on its lid, shut. It ticks, if one listens.
      put(shelfBrass, lathe([[0, 0], [0.018, 0.001], [0.0245, 0.005], [0.0255, 0.008], [0.0245, 0.011], [0.018, 0.0145], [0, 0.0155]], 26, 0.0003), [x, y + 0.026, z], [0, 0, -1.25]);
      put(shelfBrass, new THREE.TorusGeometry(0.0065, 0.0013, 5, 14), [x - 0.01, y + 0.056, z], [0, Math.PI / 2, 0]);
      for (const [q, r] of [[0, 0.013], [0.35, 0.006], [-0.3, 0.005]]) put(thing, new THREE.TorusGeometry(r, 0.0007, 3, 18), [x + 0.0148, y + 0.031 + q * 0.012, z + q * 0.02], [0, Math.PI / 2, 0], '#3A2008');
      for (let k = 0; k < 14; k += 1) { const t = k / 13; put(shelfBrass, new THREE.TorusGeometry(0.0034, 0.0009, 3, 8), [x + 0.012 + 0.02 * Math.sin(t * 5), y + 0.002, z + 0.02 + 0.06 * t], [k % 2 ? 1.57 : 0.3, 0, 0]); }
    } else if (what === 'bell') {
      put(shelfBrass, lathe([[0.03, 0], [0.032, 0.002], [0.026, 0.012], [0.019, 0.03], [0.015, 0.042], [0.006, 0.046], [0, 0.047]], 22), [x, y, z]);
      put(shelfWood, lathe([[0.004, 0], [0.008, 0.006], [0.0055, 0.014], [0.0085, 0.032], [0.005, 0.044], [0, 0.046]], 12), [x, y + 0.046, z]);
    } else if (what === 'cracked') {
      // One that cracked and was put back, a card before it.
      store.put({ at: [x, y + 0.0005, z], high: 0.17, form: 6, stop: 0, stuff: 0, dye: LIT.t, level: 0.3, cell, cracked: 1, glass: '#F6FCF8', seed: 0.62, dust: 0.5, top: '#7A5230', turn: [0, 0.05, 0] });
      put(signs, card(15, 0.05, 0.037), [x + 0.046, y + 0.0175, z - 0.052], [-0.3, Math.PI / 2 + 0.25, 0, 'YXZ']);
    } else if (what === 'fallen') {
      // One lies where it fell, its cork beside it, and what was in it has dried down the board.
      store.put({ at: [x + 0.012, y + 0.031, z + 0.07], high: 0.13, form: 6, stop: -1, stuff: 0, dye: LIT.g, level: 0.02, cell, turn: [-Math.PI / 2, 0.24, 0], seed: 0.77, label: named('LUCK'), style: 2 });
      put(thing, lathe([[0.0075, 0], [0.0095, 0.018], [0, 0.0185]], 10), [x + 0.045, y + 0.009, z - 0.082], [Math.PI / 2, 0.4, 0], '#7A5230');
    }
  }
  // On the counter: a balance, a mortar, a spirit flask left out, a ledger open. The places at z -4.3 and -5.7 are the pulse recorder's and the mug's (eggs/rooms).
  {
    const top = 0.94;
    const o = wall(-3.35, top, 0.405);
    pile.put(m.walnut, block(0.34, 0.03, 0.17, 0.008), [o[0], top + 0.015, o[2]], WEST);
    pile.put(m.brass, lathe([[0.045, 0], [0.045, 0.01], [0.018, 0.022], [0.011, 0.05], [0.014, 0.14], [0.008, 0.16], [0.008, 0.29], [0.014, 0.3], [0, 0.32]], 18), [o[0], top + 0.03, o[2]]);
    pile.put(m.brass, rod([[o[0], top + 0.315, o[2] - 0.13], [o[0], top + 0.335, o[2]], [o[0], top + 0.3, o[2] + 0.13]], (t) => 0.004 + 0.003 * Math.sin(t * Math.PI), 10, 6));
    for (const [s, drop] of [[-1, 0.02], [1, 0]]) { const p = [o[0], top + 0.1 + drop * (s < 0 ? 1 : 0), o[2] + s * 0.13]; for (let k = 0; k < 3; k += 1) { const a = (k / 3) * TAU; pile.put(m.brass, rod([[p[0], top + (s < 0 ? 0.315 : 0.3), p[2]], [p[0] + Math.cos(a) * 0.05, p[1] + 0.008, p[2] + Math.sin(a) * 0.05]], 0.0014, 1, 3)); } pile.put(m.brass, lathe([[0, 0], [0.03, 0.001], [0.052, 0.01], [0.054, 0.012], [0.05, 0.012], [0.028, 0.004], [0, 0.003]], 24), p); }
    const g = wall(-3.88, top, 0.4);
    pile.put(m.clay, lathe([[0.045, 0], [0.05, 0.01], [0.04, 0.025], [0.07, 0.07], [0.085, 0.11], [0.09, 0.115], [0.08, 0.11], [0.06, 0.06], [0, 0.035]], 28), g);
    pile.put(m.clay, rod([[g[0] + 0.02, top + 0.05, g[2]], [g[0] - 0.05, top + 0.2, g[2] - 0.05]], (t) => 0.02 - 0.012 * Math.min(1, t * 2.4) + 0.006 * t, 8, 10));
    const book = wall(-4.7, top, 0.412);
    for (const [z, out, a, b] of [[-3.35, 0.405, 0.46, 0.26], [-3.88, 0.4, 0.26, 0.24], [-4.7, 0.412, 0.42, 0.28], [-3.72, 0.38, 0.2, 0.18], [-5.02, 0.42, 0.13, 0.12], [-5.15, 0.37, 0.22, 0.2], [-5.42, 0.4, 0.17, 0.16], [-5.56, 0.36, 0.14, 0.14], [-6.2, 0.38, 0.26, 0.24], [-2.5, 0.4, 0.34, 0.3]]) onBench.put(LEFT + out, z, b, a);
    onBench.put(LEFT + SHELVES.front + 0.02, mz, 0.12, span + 0.6);
    books.open({ book: 'dispensary', pages: spread(2), tint: '#F4ECD2', at: [book[0], top + 0.001, book[2]], turn: Math.PI / 2 + 0.06, wide: 0.34, high: 0.19, thick: 0.034 });
    pile.put(m.dark, rod([[book[0] + 0.02, top + 0.05, book[2] - 0.02], [book[0] + 0.12, top + 0.056, book[2] - 0.1]], (t) => 0.0055 - 0.003 * t, 4, 7));
    for (const [z, out, high, form, stop, ink, stuff, glass, style, label] of [[-3.72, 0.38, 0.17, 3, 1, 'o', 0, 0, 0, -1], [-5.02, 0.42, 0.12, 6, 0, 'b', 0, 5, 0, named('COUGH MIXTURE')], [-5.15, 0.37, 0.2, 4, 1, 't', 3, 1, 0, -1], [-5.42, 0.4, 0.15, 0, 3, 'y', 4, 1, 7, named('SULPHUR')], [-5.56, 0.36, 0.2, 5, 0, 'r', 0, 0, 0, -1], [-6.2, 0.38, 0.22, 11, 2, 'v', 0, 0, 0, -1], [-2.5, 0.4, 0.26, 2, 0, 'a', 0, 2, 0, named('TEA')]]) store.put({ at: wall(z, top + 0.0005, out), high, form, stop, dye: tone(ink, stuff), stuff, glass: GLASSES[glass], style, label, level: FORMS[form].full * 0.85, seed: hash(z * 7), dust: 0.4, finish: stop === 0 ? 0 : 1, top: '#7A5230', turn: [0, 0.1, 0], cell: [0.94, 1.42, -2 - 1.04 * (Math.floor((-2 - z) / 1.04) + 1), -2 - 1.04 * Math.floor((-2 - z) / 1.04)] });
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
      pile.put(m.enamel, rod([[-w, 0.16, 0], [-w, 0.5, 0], [-w, high - 0.14, 0], [-w + 0.035, high - 0.03, 0], [-w + 0.13, crown(-w + 0.13), 0], [0, crown(0), 0], [w - 0.13, crown(w - 0.13), 0], [w - 0.035, high - 0.03, 0], [w, high - 0.14, 0], [w, 0.5, 0], [w, 0.16, 0]], 0.019, LOW ? 60 : 260, LOW ? 7 : 12, LOW ? 0.24 : 0.11), at(0, 0, b));
      pile.put(m.enamel, rod([[-w, low, 0], [w, low, 0]], 0.014), at(0, 0, b));
      pile.put(m.enamel, rod([[-w, high - 0.2, 0], [w, high - 0.2, 0]], 0.011), at(0, 0, b));
      for (let k = 0; k < 6; k += 1) { const a = (k - 2.5) * (w / 3.1); pile.put(m.enamel, rod([[a, low, 0], [a, k % 5 === 0 ? crown(a) - 0.01 : high - 0.2, 0]], 0.0075, 1, 6), at(0, 0, b)); pile.put(m.brass, lathe([[0.0085, -0.024], [0.015, -0.012], [0.0195, 0], [0.015, 0.012], [0.0085, 0.024]], 12, 0.0005), at(a, high - 0.2, b)); }
      for (const s of [-1, 1]) {
        pile.put(m.brass, lathe([[0.02, 0], [0.028, 0.018], [0.02, 0.036]], 9), at(s * w, 0.45, b));
        // A wheel with a rubber tyre in its fork.
        if (fine) pile.put(m.rubber, loop(0.062, 0.014, 18), at(s * w, 0.076, b), [0, 0.35 * s + b, 0]); else pile.put(m.rubber, lathe([[0.052, -0.012], [0.076, 0], [0.052, 0.012]], 16), at(s * w, 0.076, b), [Math.PI / 2, 0.35 * s + b, 0, 'YXZ']);
        pile.put(m.chrome, lathe([[0, -0.012], [0.05, -0.006], [0.05, 0.006], [0, 0.012]], 13), at(s * w, 0.076, b), [Math.PI / 2, 0.35 * s + b, 0, 'YXZ']);
        pile.put(m.steel, lathe([[0.024, 0], [0.012, 0.04]], 8), at(s * w, 0.142, b));
      }
    }
    for (const s of [-1, 1]) pile.put(m.enamel, new THREE.BoxGeometry(0.028, 0.055, long), at(s * (half + 0.012), 0.42, long / 2));
    // Its springs, coil by coil along both sides; the maker's oval on its foot; the handle that winds up its back.
    for (const s of [-1, 1]) for (let k = 0; k < 13; k += 1) { const b = 0.14 + (k * (long - 0.28)) / 12; pile.put(m.steel, rod(Array.from({ length: LOW ? 9 : 17 }, (_, i) => { const a = (i / (LOW ? 8 : 16)) * TAU * 3; return [Math.cos(a) * 0.017, 0.45 + 0.07 * (i / (LOW ? 8 : 16)), Math.sin(a) * 0.017]; }), 0.0032, LOW ? 9 : 18, 3), at(s * (half - 0.03), 0, b)); }
    pile.put(m.brass, lathe([[0.07, 0], [0.072, 0.004], [0.062, 0.007], [0.058, 0.004], [0, 0.0045]], 34, 0.0005), at(0, 0.86 - 0.24, long + 0.012), [Math.PI / 2, 0, 0], [1.25, 1, 0.62]);
    if (fine) {
      pile.put(m.chrome, rod([at(half - 0.12, 0.36, long - 0.04), at(half - 0.12, 0.36, long + 0.08), at(half - 0.12, 0.27, long + 0.09), at(half - 0.12, 0.27, long + 0.16)], 0.0095, 24, 9));
      pile.put(m.ebony, lathe([[0.008, 0], [0.016, 0.01], [0.018, 0.04], [0.013, 0.066], [0, 0.07]], 16), at(half - 0.12, 0.27, long + 0.11), [Math.PI / 2, 0, 0]);
    }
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
    // Behind, a pressed plate with slots cut in it, the valves alight within, four screws and its flex.
    const back = -0.204, facingBack = [0, Math.PI, 0];
    p.put(m.old, block(0.29, 0.225, 0.008, 0.003), [0, 1.5, back]);
    p.put(m.dark, new THREE.PlaneGeometry(0.235, 0.115), [0, 1.535, back - 0.0045], facingBack);
    const warm = basic('#FF8A34');
    for (const [x, y] of [[-0.07, 1.53], [0, 1.54], [0.066, 1.525]]) p.put(warm, new THREE.CircleGeometry(0.0125, 14), [x, y, back - 0.005], facingBack, [1, 2.3, 1]);
    for (let k = 0; k < 8; k += 1) p.put(m.old, new THREE.BoxGeometry(0.25, 0.0075, 0.012), [0, 1.482 + k * 0.0152, back - 0.008], [0.6, 0, 0]);
    for (const x of [-0.118, 0, 0.118]) p.put(m.old, new THREE.BoxGeometry(0.014, 0.125, 0.014), [x, 1.535, back - 0.006]);
    for (const x of [-1, 1]) for (const y of [-1, 1]) { p.put(m.brass, lathe([[0.01, 0], [0.008, 0.005], [0, 0.007]], 12), [x * 0.131, 1.5 + y * 0.099, back - 0.004], [-Math.PI / 2, 0, 0]); p.put(m.dark, new THREE.BoxGeometry(0.013, 0.002, 0.002), [x * 0.131, 1.5 + y * 0.099, back - 0.011], [0, 0, 0.5 + x + y]); }
    p.put(m.brass, block(0.13, 0.034, 0.003, 0.001), [-0.055, 1.42, back - 0.005]);
    for (const [k, x] of [0.055, 0.09].entries()) { p.put(m.ebony, lathe([[0.014, 0], [0.014, 0.012], [0.009, 0.02], [0.007, 0.045]], 14), [x, 1.42, back - 0.004], [-Math.PI / 2, 0, 0]); p.put(k ? m.hose : m.rubber, rod([[x, 1.42, back - 0.045], [x + 0.01, 1.4, back - 0.085], [x * 0.7, 1.25, back - 0.07], [0.03, 0.95, -0.05 - k * 0.02], [0.025 - k * 0.05, 0.5, -0.03], [0.04, 0.16, -0.05]], 0.006, 50, 7)); }
    for (let k = 0; k < 7; k += 1) for (const s of [-1, 1]) p.put(m.dark, new THREE.BoxGeometry(0.002, 0.006, 0.11), [s * 0.283, 1.44 + k * 0.02, 0.0], [0, s * -0.12, 0]);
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
  // The cabinet of instruments: white enamelled steel on a moulded plinth, round posts and a cornice, two doors
  // of bevelled plate on brass hinges, and in it, on green velvet under a warm tube, ten things one would
  // rather not need, each with its ivory label.
  {
    const [cz, w, d, y0, y1] = [-4.1, 1.16, 0.4, 0.72, 1.98];
    const [shelfGap, face0] = [(y1 - y0) / 4, d + 0.012];
    // In its own measure: x to the right as one faces it, y from the floor, z out from the wall.
    const base = new THREE.Matrix4().compose(new THREE.Vector3(RIGHT, 0, cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(...EAST)), new THREE.Vector3(1, 1, 1));
    const spin = new THREE.Object3D();
    const cab = (material, g, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1], tint = null, within = null) => { spin.position.set(...at); spin.rotation.set(turn[0], turn[1], turn[2], turn[3] ?? 'XYZ'); spin.scale.set(...size); spin.updateMatrix(); const all = base.clone(); if (within) all.multiply(within); pile.lay(material, g, all.multiply(spin.matrix), tint ? new THREE.Color(tint) : null); };
    const [STEEL, BRASS] = ['#DCE2E6', '#F0A848'];
    const m2 = { bright: [m.bright, STEEL], brassy: [m.bright, BRASS], ebony: [m.ebony, null] };
    // The cupboard under it, its two doors panelled, on a plinth and four turned feet.
    cab(m.enamel, block(w, y0 - 0.17, d - 0.01, 0.01), [0, (y0 + 0.11) / 2, d / 2 + 0.01]);
    for (const s of [-1, 1]) for (const o of [0.06, d - 0.05]) cab(m.brass, lathe([[0.016, 0], [0.02, 0.006], [0.013, 0.02], [0.021, 0.05], [0.026, 0.07], [0.018, 0.09]], 14, 0.0005), [s * (w / 2 - 0.06), 0, o]);
    const plinth = [[0.018, -0.05], [0.024, -0.046], [0.024, -0.012], [0.017, -0.004], [0.009, 0.0], [0.006, 0.012], [0, 0.014]];
    const slab = [[0, -0.034], [0.006, -0.032], [0.01, -0.022], [0.02, -0.016], [0.026, -0.008], [0.026, 0.0], [0.02, 0.006], [-0.01, 0.006]];
    const crown = [[0, -0.075], [0.005, -0.073], [0.005, -0.03], [0.012, -0.027], [0.013, -0.018], [0.022, -0.004], [0.036, 0.008], [0.041, 0.018], [0.05, 0.022], [0.052, 0.034], [0.046, 0.04], [-0.04, 0.043]];
    const round = (section, y, out = 0) => { cab(m.enamel, moulding(section, w + 2 * out, 1), [0, y, d + 0.004 + out]); for (const s of [-1, 1]) cab(m.enamel, moulding(section, d + 0.01 + 2 * out, 1), [s * (w / 2 + out), y, d / 2], [0, (s * Math.PI) / 2, 0]); };
    round(plinth, 0.14);
    round(slab, y0);
    for (const s of [-1, 1]) {
      cab(m.enamel, fascia(w / 2 - 0.045, y0 - 0.27, 0.012, 0.008), [s * (w / 4 - 0.004), 0.415, d + 0.005]);
      for (const g of framed(w / 2 - 0.13, y0 - 0.36, [[0.018, -0.002], [0.014, 0.004], [0.009, 0.005], [0.005, 0.0085], [0, 0.0085], [0, 0]])) cab(m.enamel, g, [s * (w / 4 - 0.004), 0.415, d + 0.017]);
      cab(m.brass, lathe([[0.012, 0], [0.013, 0.002], [0.006, 0.006], [0.0055, 0.014], [0.0125, 0.02], [0.0135, 0.027], [0.009, 0.033], [0, 0.034]], 16, 0.0003), [s * 0.035, 0.49, d + 0.017], [Math.PI / 2, 0, 0]);
      for (const y of [0.24, 0.59]) cab(m.brass, lathe([[0, -0.03], [0.004, -0.028], [0.0062, -0.022], [0.0062, 0.022], [0.004, 0.028], [0, 0.03]], 10, 0.0002), [s * (w / 2 - 0.018), y, d + 0.012]);
    }
    // Its lining, in pleated velvet: a pool of light at the head of every shelf, the shadow of what hangs there.
    const velvet = own(std('#04100C', { rough: 0.95, flat: false, emissive: '#FFFFFF', ei: 0.8 }), 0);
    velvet.emissiveMap = canvasTex(px(512), px(512), (pen, a, b) => {
      const [X, Y] = [(x) => (x / (w - 0.03) + 0.5) * a, (y) => b * (1 - (y - y0) / (y1 - y0))];
      pen.fillStyle = '#020806'; pen.fillRect(0, 0, a, b);
      for (let k = 0; k < 4; k += 1) for (const [x0, r, power] of [[0, 0.62, 0.9], [-0.3, 0.3, 0.5], [0.3, 0.3, 0.5]]) {
        pen.save(); pen.beginPath(); pen.rect(0, Y(y0 + (k + 1) * shelfGap), a, b / 4 + 1); pen.clip(); pen.globalCompositeOperation = 'lighter';
        pen.translate(X(x0), Y(y0 + (k + 1) * shelfGap - 0.015)); pen.scale((r * a) / w, b * 0.2);
        const g = pen.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [t, c] of [[0, 1], [0.25, 0.55], [0.6, 0.18], [1, 0]]) g.addColorStop(t, `rgba(${k > 1 ? '44,128,88' : '30,84,60'},${c * power})`); pen.fillStyle = g; pen.fillRect(-1, -1, 2, 2); pen.restore();
      }
      for (let k = 0; k < 96; k += 1) { pen.fillStyle = k % 2 ? 'rgba(0,0,0,0.34)' : 'rgba(150,230,180,0.035)'; pen.fillRect((k / 96) * a, 0, a / 96, b); }
      for (const { name, at: [x, y] } of tools) for (const [dx, dy, r, q] of name === 'BONE SAW' ? [[-0.05, 0, 0.1, 0.035], [0.13, -0.01, 0.055, 0.055]] : name === 'LONG KNIFE' ? [[-0.03, 0, 0.13, 0.02]] : [[0, 0, 0.05, 0.095]]) {
        pen.save(); pen.translate(X(x + dx + 0.008), Y(y + dy - 0.024)); pen.scale((r * a) / w, (q * b) / (y1 - y0)); const g = pen.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(0,0,0,0.8)'); g.addColorStop(0.5, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); pen.fillStyle = g; pen.fillRect(-1, -1, 2, 2); pen.restore();
      }
    });
    cab(velvet, new THREE.PlaneGeometry(w - 0.03, y1 - y0), [0, (y0 + y1) / 2, 0.025]);
    cab(m.enamel, new THREE.BoxGeometry(w, 0.02, d - 0.02), [0, y1 + 0.02, d / 2]);
    // Round posts at its corners, ringed with brass; flat ones at the wall.
    const post = [[0.021, 0], [0.021, 0.03], [0.0165, 0.036], [0.019, 0.044], [0.019, 0.052], [0.0145, 0.06], [0.0135, 0.075], [0.0135, y1 - y0 - 0.115], [0.0145, y1 - y0 - 0.1], [0.019, y1 - y0 - 0.092], [0.019, y1 - y0 - 0.084], [0.0165, y1 - y0 - 0.076], [0.021, y1 - y0 - 0.07], [0.021, y1 - y0]];
    for (const s of [-1, 1]) {
      cab(m.enamel, lathe(post, LOW ? 10 : 18, 0.0004), [s * (w / 2 - 0.017), y0, d - 0.012]);
      for (const y of [y0 + 0.064, (y0 + y1) / 2, y1 - 0.105]) cab(m.brass, lathe([[0.0145, -0.005], [0.0172, -0.003], [0.0172, 0.003], [0.0145, 0.005]], 16, 0.0002), [s * (w / 2 - 0.017), y, d - 0.012]);
      cab(m.enamel, new THREE.BoxGeometry(0.03, y1 - y0, 0.03), [s * (w / 2 - 0.015), (y0 + y1) / 2, 0.03]);
      cab(m.pane, face(d - 0.06, y1 - y0 - 0.02), [s * (w / 2 - 0.012), (y0 + y1) / 2, d / 2], [0, (s * Math.PI) / 2, 0]);
    }
    // The cornice, its frieze with the title on it, and a low pediment.
    round(crown, y1 + 0.05, -0.002);
    cab(m.ivory, into(new THREE.PlaneGeometry(0.33, 0.04125), [0, 616, 768, 96]), [0, y1 + 0.0005, d + 0.0128]);
    for (const g of framed(0.336, 0.047, [[0.004, 0], [0.0035, 0.003], [0.0005, 0.003], [0, 0]])) cab(m.brass, g, [0, y1 + 0.0005, d + 0.0125]);
    cab(m.enamel, vessel([[w / 2 + 0.03, d / 2 + 0.012, 0, 12], [w / 2 - 0.06, d / 2 - 0.05, 0.03, 10], [w / 2 - 0.2, d / 2 - 0.1, 0.045, 8], [0, 0, 0.05, 8]], 40), [0, y1 + 0.09, d / 2]);
    // The doors: moulded frames, plate glass ground to a bevel round its edge, three hinges each, a lever and a lock.
    const [dw, dh] = [w / 2 - 0.0365, y1 - y0 - 0.052];
    for (const s of [-1, 1]) {
      const at = [s * (dw / 2 + 0.0015), (y0 + y1) / 2 - 0.018, face0 - 0.006];
      for (const g of framed(dw, dh, [[0.036, 0], [0.036, 0.003], [0.031, 0.006], [0.029, 0.011], [0.022, 0.0135], [0.009, 0.0145], [0.005, 0.0125], [0.002, 0.012], [0, 0.009], [0, 0]])) cab(m.enamel, g, at);
      for (const g of framed(dw - 0.071, dh - 0.071, [[0.0035, 0.0035], [0.001, 0.005], [0, 0.0035]])) cab(m.brass, g, at);
      cab(m.pane, face(dw - 0.1, dh - 0.1), [at[0], at[1], at[2] + 0.005]);
      for (const g of framed(dw - 0.074, dh - 0.074, [[0.016, 0.005], [0, 0.0012]])) cab(m.glass, g, at);
      for (const y of [-0.43, 0, 0.43]) {
        const hx = s * (w / 2 - 0.037);
        cab(m.brass, lathe([[0, -0.034], [0.0028, -0.032], [0.0036, -0.028], [0.0024, -0.0245], [0.0058, -0.023], [0.0058, -0.0082], [0.0049, -0.0078], [0.0049, -0.007], [0.0058, -0.0066], [0.0058, 0.0066], [0.0049, 0.007], [0.0049, 0.0078], [0.0058, 0.0082], [0.0058, 0.023], [0.0024, 0.0245], [0.0036, 0.028], [0.0028, 0.032], [0, 0.034]], 8, 0.0006), [hx, at[1] + y, face0 + 0.0065]);
        cab(m.brass, block(0.021, 0.045, 0.002, 0.0006), [hx - s * 0.0125, at[1] + y, face0 + 0.0082]);
        for (const q of [-0.015, 0.015]) cab(m.old, new THREE.OctahedronGeometry(0.0023), [hx - s * 0.0155, at[1] + y + q, face0 + 0.0094], [0, 0, 0], [1, 1, 0.5]);
      }
      cab(m.brass, block(0.017, 0.082, 0.0026, 0.0009), [s * 0.0195, at[1] - 0.02, face0 + 0.0098]);
      cab(m.brass, lathe([[0.0062, 0], [0.0052, 0.004], [0.0046, 0.016], [0.0062, 0.02], [0.0062, 0.026], [0, 0.0275]], 12, 0.0002), [s * 0.0195, at[1] - 0.002, face0 + 0.011], [Math.PI / 2, 0, 0]);
      cab(m.brass, rod([[s * 0.0195, at[1] - 0.002, face0 + 0.033], [s * 0.038, at[1] - 0.003, face0 + 0.035], [s * 0.06, at[1] - 0.008, face0 + 0.032]], (t) => 0.0052 - 0.0012 * Math.sin(t * Math.PI) + 0.0008 * t, 8, 8));
      cab(m.brass, new THREE.SphereGeometry(0.0066, 10, 7), [s * 0.0605, at[1] - 0.008, face0 + 0.032]);
    }
    cab(m.dark, forged([[-0.0018, -0.009], [0.0018, -0.009], [0.0012, -0.001], [0.0028, 0.002], [0, 0.0052], [-0.0028, 0.002], [-0.0012, -0.001]], 0.0008, 0.0002), [-0.0195, (y0 + y1) / 2 - 0.066, face0 + 0.0113]);
    // A key left in the other lock, a luggage label on it.
    cab(m.brass, rod([[0.0195, (y0 + y1) / 2 - 0.064, face0 + 0.01], [0.0195, (y0 + y1) / 2 - 0.064, face0 + 0.03]], 0.0022, 1, 7));
    cab(m.brass, loop(0.0082, 0.0017, 16), [0.0195, (y0 + y1) / 2 - 0.064, face0 + 0.038], [0, Math.PI / 2, 0]);
    // Shelves of plate glass on brass pins, the light coming green out of their edges; a tube under the cornice and each of the two above.
    const cut = lit('#4FB08C', 0.55);
    for (let j = 1; j < 4; j += 1) {
      cab(m.glass, block(w - 0.05, 0.008, d - 0.06, 0.002), [0, y0 + j * shelfGap, d / 2 - 0.004]);
      cab(cut, new THREE.PlaneGeometry(w - 0.056, 0.0066), [0, y0 + j * shelfGap, d - 0.0335]);
      for (const s of [-1, 1]) for (const o of [0.06, d - 0.075]) cab(m.brass, lathe([[0.004, 0], [0.007, 0.004], [0.007, 0.007], [0, 0.0075]], 10, 0.0002), [s * (w / 2 - 0.042), y0 + j * shelfGap - 0.0118, o]);
    }
    for (const j of [2, 3]) {
      const y = y0 + (j + 1) * shelfGap - (j === 3 ? 0.024 : 0.012);
      cab(tubes, new THREE.CylinderGeometry(0.0048, 0.0048, w - 0.16, 8, 1, true), [0, y, 0.062], [0, 0, Math.PI / 2]);
      cab(m.brass, moulding([[-0.012, 0.004], [-0.006, 0.0095], [0.004, 0.011], [0.012, 0.007], [0.0145, -0.002], [0.0135, -0.0055]], w - 0.13), [0, y, 0.064]);
    }
    // The ten of them, each on two brass pins, each with its label under it.
    tools.forEach(({ at: [x, y], tag, parts }, k) => {
      const lie = new THREE.Matrix4().makeScale(1.13, 1.13, 1.13).setPosition(x, y, 0.052);
      for (const [kind, g, at, turn, size] of parts) cab(m2[kind][0], g, at, turn, size, m2[kind][1], lie);
      const [tx0, ty0] = tag ? [x + tag[0], y + tag[1]] : [x, y0 + (y > y0 + 3 * shelfGap ? 3 : 2) * shelfGap + 0.026];
      cab(m.ivory, into(new THREE.PlaneGeometry(0.1, 0.0271), [(k % 4) * 384, 736 + Math.floor(k / 4) * 104, 384, 104]), [tx0, ty0, 0.0335]);
      for (const g of framed(0.1025, 0.0296, [[0.0022, 0.003], [0.0012, 0.0044], [0, 0.0035], [0, 0]])) cab(m.brass, g, [tx0, ty0, 0.029]);
    });
    // A stethoscope hung by its spring, its tubes falling to a bell; under it, on the glass, cloths folded for use.
    {
      const [x, y] = [0.4, y0 + 3 * shelfGap - 0.045];
      cab(m.brass, rod([[x, y + 0.012, 0.027], [x, y + 0.01, 0.06], [x, y + 0.02, 0.066]], 0.0032, 6, 6));
      cab(m.bright, rod([[x - 0.045, y - 0.075, 0.056], [x - 0.052, y - 0.03, 0.058], [x - 0.03, y + 0.004, 0.056], [x, y + 0.013, 0.055], [x + 0.03, y + 0.004, 0.056], [x + 0.052, y - 0.03, 0.058], [x + 0.045, y - 0.075, 0.056]], 0.0034, 18, 8), [0, 0, 0], [0, 0, 0], [1, 1, 1], STEEL);
      for (const s of [-1, 1]) {
        cab(m.ebony, new THREE.SphereGeometry(0.0072, 9, 6), [x + s * 0.0445, y - 0.079, 0.056]);
        cab(m.india, rod([[x + s * 0.052, y - 0.028, 0.06], [x + s * 0.066, y - 0.09, 0.064], [x + s * 0.05, y - 0.15, 0.07], [x + s * 0.012, y - 0.186, 0.076], [x + 0.004, y - 0.196, 0.08]], 0.0046, 16, 8));
      }
      cab(m.india, rod([[x + 0.004, y - 0.192, 0.08], [x + 0.012, y - 0.212, 0.1], [x + 0.05, y - 0.2175, 0.15], [x + 0.036, y - 0.2175, 0.215], [x - 0.02, y - 0.2175, 0.235]], 0.0046, 18, 8));
      cab(m.bright, lathe([[0.0195, 0], [0.0225, 0.0015], [0.0225, 0.005], [0.0195, 0.0085], [0.009, 0.0115], [0.0058, 0.016], [0.0058, 0.024], [0, 0.026]], 22, 0.0002), [x - 0.042, y0 + 2 * shelfGap + 0.0045, 0.24], [0, 0, 0], [1, 1, 1], STEEL);
    }
    {
      const y = y0 + 2 * shelfGap + 0.0045;
      // A steel tray of scalpels, two glass syringes, an ear trumpet.
      cab(m.steel, vessel([[0.122, 0.062, 0, 6], [0.13, 0.07, 0.004, 6], [0.137, 0.077, 0.015, 6], [0.141, 0.081, 0.0165, 6], [0.139, 0.079, 0.0175, 6], [0.131, 0.071, 0.0135, 6], [0, 0, 0.005, 6]], 34), [-0.36, y, 0.23], [0, 0.06, 0]);
      for (let k = 0; k < 5; k += 1) {
        const lie = new THREE.Matrix4().compose(new THREE.Vector3(-0.44 + k * 0.04, y + 0.0095, 0.232), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0.06 + 0.1 * (hash(k * 3) - 0.5))), new THREE.Vector3(1, 1, 1));
        cab(k % 2 ? m.ebony : m.bright, forged([[-0.0035, -0.05], [0.0035, -0.05], [0.0042, -0.02], [0.003, 0.012], [-0.003, 0.012], [-0.0042, -0.02]], 0.005, 0.0014), [0, 0, 0], [0, 0, 0], [1, 1, 1], k % 2 ? null : STEEL, lie);
        cab(m.bright, forged([[-0.0024, 0.01], [0.0034, 0.01], [0.0056, 0.024], [0.004, 0.038], [-0.0022, 0.047]], 0.0016, 0.0005), [0, 0, 0], [0, 0, 0], [1, 1, 1], STEEL, lie);
      }
      for (let k = 0; k < 2; k += 1) {
        const lie = new THREE.Matrix4().compose(new THREE.Vector3(-0.145 + k * 0.05, y + 0.0135, 0.25), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0.12 * k)), new THREE.Vector3(1, 1, 1));
        cab(m.glass, lathe([[0.0115, -0.04], [0.0115, 0.04]], 16), [0, 0, 0], [0, 0, 0], [1, 1, 1], null, lie);
        for (const [q, r] of [[-0.043, 0.0132], [0.038, 0.0128]]) cab(m.bright, lathe([[0, 0], [r, 0.0005], [r, 0.0065], [0, 0.007]], 16, 0.0001), [0, q, 0], [0, 0, 0], [1, 1, 1], STEEL, lie);
        cab(m.bright, lathe([[0.0042, 0], [0.003, 0.01], [0.0009, 0.012], [0.0006, 0.05], [0, 0.052]], 8, 0.0001), [0, 0.045, 0], [0, 0, 0], [1, 1, 1], STEEL, lie);
        cab(m.bright, lathe([[0.0028, 0], [0.0028, 0.032]], 8), [0, -0.075, 0], [0, 0, 0], [1, 1, 1], STEEL, lie);
        cab(m.bright, loop(0.0095, 0.0026, 16), [0, -0.0845, 0], [0, 0, 0], [1, 1, 1], STEEL, lie);
        cab(m.hose, lathe([[0, 0], [0.0102, 0], [0.0102, 0.009], [0, 0.009]], 14), [0, -0.012 + k * 0.018, 0], [0, 0, 0], [1, 1, 1], null, lie);
      }
      cab(m.bright, lathe([[0.004, 0], [0.0062, 0.003], [0.0045, 0.012], [0.0055, 0.05], [0.0088, 0.1], [0.0155, 0.135], [0.029, 0.165], [0.0475, 0.182], [0.0495, 0.186], [0.047, 0.1865], [0.028, 0.168], [0.012, 0.13], [0, 0.11]], 26, 0.0003), [0.035, y + 0.0075, 0.17], [Math.PI / 2 - 0.23, 0, -0.5, 'YXZ'], [1, 1, 1], BRASS);
      // Cloths, their folds toward one, a red thread along each hem.
      for (let k = 0; k < 4; k += 1) {
        const [a, b, t] = [0.2 - 0.006 * k, 0.15 - 0.004 * k, 0.0165];
        const fold = [[-0.01, 0], [0.0, 0.0008], [0.0048, 0.003], [0.0068, 0.0055], [0.0052, 0.0078], [-0.001, 0.0083], [0.0054, 0.009], [0.0072, 0.0116], [0.005, 0.0146], [0, 0.0162], [-0.01, t]];
        const at = [0.42 + 0.004 * (hash(k * 5) - 0.5), y + 0.0006 + k * 0.0168, 0.2];
        const turn = [0, 0.07 * (hash(k * 7 + 2) - 0.5), 0];
        const lie = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1));
        cab(m.napkin, block(a, t, b - 0.012, 0.005, k), [0, t / 2, -0.004], [0, 0, 0], [1, 1, 1], ['#F2EEE2', '#DDE6DE', '#F4F0E6', '#EDE6D4'][k], lie);
        cab(m.napkin, moulding(fold, a - 0.004), [0, 0, b / 2 - 0.006], [0, 0, 0], [1, 1, 1], ['#F2EEE2', '#DDE6DE', '#F4F0E6', '#EDE6D4'][k], lie);
        cab(m.hose, new THREE.BoxGeometry(0.0022, 0.0004, b - 0.02), [a / 2 - 0.018, t + 0.0003, 0], [0, 0, 0], [1, 1, 1], null, lie);
      }
    }
    // Behind the bottles in use, the ones in store.
    for (let k = 0; k < 11; k += 1) { const q = hash(k * 4.7 + 2); const form = [5, 6, 7, 15, 1][k % 5]; store.put({ at: east(cz - 0.5 + k * 0.1, y0 + shelfGap + 0.005, 0.09), high: 0.17 + 0.05 * q, form, stop: [0, 1, 0, 0, 1][k % 5], dye: LIT['abwsgrcktyu'[k]], stuff: [0, 0, 4, 0, 1][Math.floor(q * 5)], label: latin(701 + k), style: [0, 6, 1][k % 3], glass: GLASSES[[0, 1, 5, 0, 7][Math.floor(hash(q * 9) * 5)]], level: FORMS[form].full * (0.5 + 0.5 * q), seed: q, dust: 0.5, finish: k % 2 ? 1 : 0, top: '#7A5230', side: -1, turn: [0, Math.PI + 0.3 * (q - 0.5), 0], cell: [y0 + shelfGap, y0 + 2 * shelfGap, cz - w / 2, cz + w / 2] }); }
    [[-0.06, 0.2, 0, 3, 'c', 0, latin(700)], [0.1, 0.16, 6, 0, 'b', 0, named('IODINE')], [0.24, 0.2, 3, 1, 'o', 0, -1], [0.38, 0.17, 1, 0, 'v', 0, named('BELLADONNA')], [0.49, 0.13, 6, 4, 'r', 0, named('HEART, LEFT')]].forEach(([z, high, form, stop, ink, stuff, label], k) => store.put({ at: east(cz + z, y0 + shelfGap + 0.005, 0.2), high, form, stop, dye: tone(ink, stuff), stuff, label, style: [6, 1, 6, 3, 1][k], glass: GLASSES[k === 3 ? 7 : 0], level: FORMS[form].full * 0.9, seed: hash(k * 3 + 1), dust: 0.2, finish: [0, 1, 1, 1, 2][stop], top: stop === 4 ? '#7E0A0C' : '#7A5230', side: -1, turn: [0, Math.PI + 0.2 * (k % 2), 0], cell: [y0 + shelfGap, y0 + 2 * shelfGap, cz - w / 2, cz + w / 2] }));
    // Below: a drum for boiling them, a bowl, more cloths.
    cab(m.steel, vessel([[0.16, 0.08, 0, 7], [0.17, 0.09, 0.01, 7], [0.17, 0.09, 0.09, 7], [0.176, 0.096, 0.095, 7], [0.176, 0.096, 0.11, 7], [0, 0, 0.12, 7]], 32), [-0.34, y0 + 0.012, 0.2]);
    cab(m.bright, lathe([[0.075, 0], [0.09, 0.008], [0.095, 0.05], [0.1, 0.052], [0.092, 0.046], [0.084, 0.012], [0, 0.008]], 30, 0.0005), [0.02, y0 + 0.012, 0.21], [0, 0, 0], [1, 1, 1], STEEL);
    for (let k = 0; k < 3; k += 1) cab(m.linen, block(0.24, 0.04, 0.2, 0.014, k + 5), [0.34, y0 + 0.034 + k * 0.041, 0.2]);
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
  const flecks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.0042), lit('#FFE6B0', 1.1), LOW ? 10 : 30);      // adrift in it
  const bubbles = new THREE.InstancedMesh(LOW ? new THREE.OctahedronGeometry(0.009, 0) : new THREE.SphereGeometry(0.009, 8, 6), basic('#B8FFE0', { opacity: 0.6 }), LOW ? 10 : 20);
  {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.72, LOW ? 24 : 44, 1, true).translate(0, 1.36, 0), water);
    drum.position.set(tx, 0, tz);
    room.add(drum);
    const surface = basic('#FFFFFF', { side: THREE.DoubleSide });
    surface.map = canvasTex(64, 64, (pen, w) => { const g = pen.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, '#9AF0C8'); g.addColorStop(0.7, '#3CA880'); g.addColorStop(1, '#0E4A38'); pen.fillStyle = g; pen.fillRect(0, 0, w, w); });
    pile.put(surface, new THREE.CircleGeometry(0.425, 26), [tx, 2.12, tz], [Math.PI / 2, 0, 0]);
    const thick = LOW ? 28 : 44;
    const wall0 = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 1.8, LOW ? 28 : 56, 1, true).translate(0, 1.36, 0), drumGlass(0.46, 2.26));
    wall0.position.set(tx, 0, tz);
    wall0.renderOrder = 3;
    room.add(wall0);
    pile.put(m.brass, lathe([[0.455, 0.47], [0.468, 0.474], [0.472, 0.49], [0.462, 0.505], [0.448, 0.508]], thick), [tx, 0, tz]);
    pile.put(m.brass, lathe([[0.448, 2.215], [0.462, 2.218], [0.47, 2.232], [0.46, 2.25]], thick), [tx, 0, tz]);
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
    // The cutting: the ship's own coral, forking and forking again, thin and pale where it is newest.
    const young = copied(mats.coral);
    young.color.setRGB(2.5, 2.3, 2.15);
    young.emissive = new THREE.Color('#000000');
    young.bumpScale = 3;
    young.vertexColors = true;
    if (!LOW) pitted(young, { relief: 2, grime: 0.12 });
    light(throughlit(young), 0.05);
    for (const g of cutting(4, [0.33, 1.98])) pile.put(young, g, [tx, 0, tz]);
    pile.put(young, new THREE.SphereGeometry(0.115, 14, 7).scale(1.25, 0.34, 1), [tx, 0.462, tz]);
    // Pebbles and a few shells it was brought home on.
    for (let k = 0; k < (LOW ? 8 : 22); k += 1) { const [q, a] = [0.12 + 0.24 * hash(k * 3.1), k * 2.4]; pile.put(k % 4 ? young : m.clay, new THREE.SphereGeometry(0.018 + 0.026 * hash(k * 5.3), 7, 4), [tx + Math.cos(a) * q, 0.47, tz + Math.sin(a) * q], [0, a, 0], [1.3, 0.6, 1]); }
    bubbles.frustumCulled = flecks.frustumCulled = false;
    room.add(bubbles, flecks);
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
    // Specimens in deep boxes, no two hung quite true (ward-walls.js); on the springs' board a stethoscope for two hearts.
    [[-1.0, 1.86, 0.36, 0.48, 0.01, 3], [-1.72, 2.34, 0.42, 0.56, -0.012, 0], [1.13, 2.49, 0.4, 0.54, 0.014, 1], [1.64, 2.44, 0.34, 0.48, -0.02, 2]].forEach(([x, y, a, b, tilt, kind]) => specimen(room, [x, y, z - 0.004], Math.PI, tilt, [a, b], kind));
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

  // The walls' own things.
  lightbox(room, [RIGHT - 0.004, 2.52, -1.62], -Math.PI / 2);
  scrubShelf(room, [RIGHT - 0.004, 2.16, -2.25], -Math.PI / 2);
  enamel(room, 'sickbay-wash', [RIGHT - 0.004, 1.76, -2.25], -Math.PI / 2, [0.56, 0.24], ['#E9E0C8', '#1E4A3A'], [['WASH BOTH HANDS', 1.1], ['all of them', 0.8, true]]);
  removed(room, [RIGHT - 0.004, 1.4, -6.05], -Math.PI / 2);
  slate(room, [1.18, 1.62, -BACK + 0.004], 0);
  enamel(room, 'sickbay-air', [-5.5, 1.76, -STAIR.edge - 0.004], Math.PI, [0.6, 0.26], ['#1E3A6A', '#EFE6CC'], [['BREATHE IN', 1.1], ['and, when ready, out', 0.8, true]]);
  sticks(room, [-6.75, 0, -STAIR.edge - 0.004], Math.PI);
  bedChart(room, [BED.x - 0.14, 0.9, -BED.head + BED.long + 0.022], 0, -0.08, 'The Doctor', 0);
  bedChart(room, [BAY.x - 0.16, 0.86, -BAY.head + BAY.long + 0.024], 0, -0.08, 'Guest', 1);
  // Under the bay's bed a jug and basin and somebody's slippers.
  pile.put(m.clay, lathe([[0, 0], [0.1, 0.002], [0.17, 0.07], [0.19, 0.09], [0.175, 0.086], [0.1, 0.012], [0, 0.01]], 30), [1.2, 0.006, -5.45]);
  pile.put(m.clay, lathe([[0, 0], [0.06, 0], [0.085, 0.06], [0.08, 0.13], [0.045, 0.19], [0.056, 0.235], [0.05, 0.232], [0.038, 0.19], [0, 0.18]], 26), [1.2, 0.02, -5.45]);
  for (const s of [-1, 1]) { pile.put(m.wool, sheet(10, 6, (u, v) => { const a = u * Math.PI; const r = 0.042 * (1 - 0.25 * v * v); return [Math.cos(a) * r, 0.012 + Math.sin(a) * 0.05 * Math.sqrt(Math.max(0, 1 - v ** 3)), v * 0.13]; }), [0.86 + s * 0.055, 0, -5.28], [0, 0.2 * s + 0.15, 0]); pile.put(m.leather, block(0.082, 0.012, 0.25, 0.005), [0.86 + s * 0.055, 0.008, -5.27], [0, 0.2 * s + 0.15, 0]); }

  ///////////////
  // At the gallery's far end
  ///////////////
  // A desk under the vault, and on it a jar in which a right hand is kept, and moves.
  const kept = keptHand();
  {
    const [x, z, y] = [-7.05, -6.92, DECK + 0.78];
    pile.put(m.walnut, block(1.5, 0.045, 0.56, 0.014, 5), [x, y - 0.022, z]);
    pile.put(m.walnut, new THREE.BoxGeometry(1.4, 0.11, 0.48), [x, y - 0.1, z]);
    for (const s of [-1, 1]) for (const o of [-0.2, 0.2]) pile.put(m.walnut, lathe([[0.018, 0], [0.03, 0.3], [0.024, 0.56], [0.034, 0.64]], 9), [x + s * 0.64, DECK, z + o]);
    for (const s of [-1, 0, 1]) { pile.put(m.walnut, fascia(0.42, 0.08, 0.012, 0.008), [x + s * 0.45, y - 0.1, z + 0.24]); pile.put(m.brass, knob(0.012), [x + s * 0.45, y - 0.1, z + 0.262]); }
    books.pile({ at: [x - 0.52, y + 0.001, z - 0.02], turn: 0.06, many: 5, loose: 0.8, most: 0.27, fits: unread((book) => book.h > 0.2) });
    // What the desk was being used for: a brass microscope, a ledger, ink and a quill, a cup gone cold.
    {
      const [a, c] = [x + 0.36, z - 0.03];
      const tilt = 0.42;
      const up = (u, v, s2 = 0) => [a + s2, y + 0.075 + v * Math.cos(tilt) + u * Math.sin(tilt), c + u * Math.cos(tilt) - v * Math.sin(tilt)];
      pile.put(m.old, vessel([[0.05, 0.065, 0, 4], [0.053, 0.068, 0.006, 4], [0.05, 0.065, 0.014, 4], [0, 0, 0.018, 4]], 30), [a, y, c]);
      for (const s of [-1, 1]) pile.put(m.brass, rod([[a + s * 0.022, y + 0.014, c - 0.02], [a + s * 0.02, y + 0.06, c - 0.012], [a + s * 0.014, y + 0.085, c - 0.004]], 0.006, 6, 8));
      pile.put(m.brass, rod([up(-0.012, 0), up(-0.03, 0.08), up(-0.03, 0.15), up(-0.012, 0.19), up(0.03, 0.195)], 0.0075, 14, 9));
      pile.put(m.brass, lathe([[0.006, 0], [0.008, 0.004], [0.0115, 0.02], [0.0115, 0.034], [0.0155, 0.036], [0.0155, 0.16], [0.018, 0.163], [0.018, 0.172], [0.0125, 0.176], [0.0125, 0.215], [0.0175, 0.219], [0.0175, 0.227], [0, 0.228]], 26, 0.0004), up(0.036, 0.07), [-tilt, 0, 0]);
      pile.put(m.old, block(0.062, 0.005, 0.058, 0.002), up(0.032, 0.052), [-tilt, 0, 0]);
      pile.put(m.pane, new THREE.BoxGeometry(0.056, 0.0014, 0.018), up(0.034, 0.0562), [-tilt, 0, 0]);
      pile.put(m.chrome, lathe([[0, 0], [0.017, 0.001], [0.018, 0.004], [0, 0.0045]], 18), up(0.03, 0.006), [-0.9, 0, 0]);
      for (const s of [-1, 1]) pile.put(m.brass, lathe([[0.003, 0], [0.003, 0.012], [0.0115, 0.013], [0.0115, 0.021], [0, 0.022]], 16), up(-0.028, 0.12), [0, 0, (-s * Math.PI) / 2]);
      books.open({ book: 'daybook', pages: spread(0), tint: '#F4ECD2', at: [x + 0.172, y + 0.0005, z + 0.143], turn: 0.12, wide: 0.26, high: 0.19, thick: 0.024 });
      const inkAt = [x + 0.2, y, z - 0.12];
      store.put({ at: inkAt, high: 0.055, form: 8, stop: -1, dye: LIT.i, level: 0.5, label: named('INK, SECRET'), style: 6, seed: 0.4, dust: 0.3, turn: [0, -Math.PI / 2, 0], cell: [y, y + 0.4, -7.24, -6.3] });
      pile.put(m.paper, sheet(3, 12, (u, v) => { const q = (u - 0.5) * 2; const wide = v < 0.3 ? 0.0012 : 0.016 * Math.sin(Math.min(1, (v - 0.3) / 0.7 + 0.08) * Math.PI) ** 0.6; return [q * wide + 0.05 * v * v, v * 0.24, 0.006 * q * q - 0.05 * v]; }), [inkAt[0], y + 0.012, inkAt[2]], [0, 0.5, -0.12]);
      pile.put(m.clay, lathe([[0.02, 0], [0.024, 0.002], [0.026, 0.008], [0.036, 0.03], [0.041, 0.058], [0.0395, 0.0585], [0.034, 0.032], [0.02, 0.008], [0, 0.007]], 26, 0.0005), [x + 0.58, y, z + 0.1]);
      pile.put(m.clay, rod([[x + 0.617, y + 0.048, z + 0.1], [x + 0.64, y + 0.044, z + 0.1], [x + 0.638, y + 0.024, z + 0.1], [x + 0.612, y + 0.02, z + 0.1]], 0.0036, 10, 7));
      pile.put(m.hose, new THREE.CircleGeometry(0.034, 18), [x + 0.58, y + 0.034, z + 0.1], [-Math.PI / 2, 0, 0]);
    }
    const j = [x - 0.12, y, z];
    kept.mesh.position.set(...j);
    room.add(kept.mesh);
    // Its foot turned in brass and engraved, a lamp under the glass; its lid with a knob and a tap for the gas.
    const round = LOW ? 24 : 48;
    pile.put(m.brass, lathe([[0.153, 0], [0.153, 0.005], [0.149, 0.0085], [0.1425, 0.0105], [0.1405, 0.0125], [0.1405, 0.0365], [0.1425, 0.0385], [0.147, 0.0405], [0.147, 0.0445], [0.139, 0.0475], [0.126, 0.05], [0.1195, 0.0545], [0.1195, 0.0585], [0.1155, 0.0595]], round, 0.0004), j);
    pile.put(m.graven, into(new THREE.CylinderGeometry(0.1412, 0.1412, 0.0235, round, 1, true), [0, 560, 1536, 40]), [j[0], y + 0.0245, j[2]], [0, 0.35, 0]);
    pile.put(m.brass, lathe([[0.1155, 0.363], [0.121, 0.3645], [0.1235, 0.368], [0.1235, 0.374], [0.1205, 0.3765], [0.1205, 0.3855], [0.1235, 0.388], [0.1235, 0.3925], [0.117, 0.3985], [0.1, 0.4045], [0.07, 0.4125], [0.04, 0.4175], [0.018, 0.4205], [0.0125, 0.4255], [0.0125, 0.4325], [0.019, 0.4385], [0.0215, 0.4465], [0.018, 0.4545], [0.008, 0.459], [0, 0.4595]], round, 0.0004), j);
    for (let k = 0; k < 8; k += 1) { const a = (k / 8) * TAU + 0.2; pile.put(m.brass, lathe([[0.0052, 0], [0.0046, 0.002], [0, 0.0032]], 8, 0.0001), [j[0] + Math.sin(a) * 0.1, y + 0.4038, j[2] + Math.cos(a) * 0.1], [0.28 * Math.cos(a), 0, -0.28 * Math.sin(a)]); }
    pile.put(m.brass, rod([[j[0] - 0.055, y + 0.41, j[2] - 0.02], [j[0] - 0.055, y + 0.436, j[2] - 0.02], [j[0] - 0.09, y + 0.446, j[2] - 0.03], [j[0] - 0.145, y + 0.4, j[2] - 0.045], [j[0] - 0.158, y + 0.2, j[2] - 0.05], [j[0] - 0.156, y + 0.012, j[2] - 0.05]], 0.0038, 24, 7, 0.24));
    pile.put(m.brass, new THREE.BoxGeometry(0.022, 0.0035, 0.0075), [j[0] - 0.055, y + 0.43, j[2] - 0.007], [0, 0.5, 0]);
    // The light it throws on the desk and the wall.
    const spill = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    spill.map = canvasTex(64, 64, (pen, w) => { pen.fillStyle = '#000000'; pen.fillRect(0, 0, w, w); const g = pen.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); for (const [at, ink] of [[0, '#1B5A3A'], [0.3, '#103A26'], [0.65, '#051510'], [1, '#000000']]) g.addColorStop(at, ink); pen.fillStyle = g; pen.fillRect(0, 0, w, w); });
    pile.put(spill, new THREE.PlaneGeometry(0.72, 0.52), [j[0], y + 0.0016, j[2] + 0.01], [-Math.PI / 2, 0, 0]);
    pile.put(spill, new THREE.PlaneGeometry(1.1, 1.0), [j[0], y + 0.26, -BACK + 0.012]);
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

  books.done(room, { light: (material) => light(material, 0.15), glow: 0.05 });
  pile.done();
  rounds.done();
  under.done();
  onBench.done();
  store.done();
  // Whoever walks the ward is in its polished floor, and in the dark of the window by the bed.
  const dim = { sky: '#6A7A9A', side: '#5A5A4C', ground: '#3A3A34', strong: 1.4 };
  shineOn(room, m.floor, { level: FLOOR_UP, strong: 0.55, edge: 0.75, soft: 0.02, broken: 0.4, grain: 0.06, reach: 3, light: dim });
  shine(view, { strong: 0.34, edge: 0.7, soft: 0, reach: 4, light: dim });

  const spot = new THREE.Object3D();
  const [bedTint, scanTint, tankTint] = [light.lamps[0].clone(), light.lamps[6].clone(), light.lamps[7].clone()];
  const set = (mesh, k, x, y, z, s) => { spot.position.set(x, y, z); spot.scale.setScalar(s); spot.updateMatrix(); mesh.setMatrixAt(k, spot.matrix); };
  const idle = (t, drive) => {
    heavens.turned.value = round(clock(t, drive), 240) / TAU;
    heavens.passing.value = round(clock(t, drive), 60);
    screen.uniforms.time.value = t;
    water.uniforms.time.value = t;
    store.uniforms.time.value = t;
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
    kept.move(t);
    for (let k = 0; k < flecks.count; k += 1) { const [a, b2, c2] = [hash(k * 3.7), hash(k * 6.1), hash(k * 8.3)]; const w = t * (0.05 + 0.06 * a) * (k % 2 ? 1 : -1) + c2 * TAU; const r = 0.1 + 0.27 * Math.sqrt(b2); set(flecks, k, tx + Math.cos(w) * r, 0.62 + 1.36 * (0.5 + 0.5 * Math.sin(t * (0.05 + 0.05 * c2) + a * TAU)), tz + Math.sin(w) * r, 0.45 + 0.8 * (0.5 + 0.5 * Math.sin(t * (0.6 + b2) + k))); }
    flecks.instanceMatrix.needsUpdate = true;
    hands[2].rotation.z = -(Math.floor(t) + ease(clamp((t % 1) * 7))) * (TAU / 60);
    hands[1].rotation.z = -(t / 3600 + 0.17) * TAU;
    hands[0].rotation.z = -(t / 43200 + 0.93) * TAU;
  };
  idle(1);
  return { idle };
}
