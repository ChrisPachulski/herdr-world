// The observatory's lesser finishes and all that is written in it: cards for its drawers and boxes, the
// night's log, the notes pinned over the desk, dials; and small things made more than once: stones,
// boxes of glass plates, eyepieces.
import { THREE, std, canvasTex } from './kit.js';
import { TAU, SERIF, hash, star, engrave, slab, bar, bent, hoop, dial } from './starry.js';
import { moulded, held, starry as rayed } from './starcharts-parts.js';
import { lathe } from './observatory-parts.js';

const HAND = '"Snell Roundhand", "Apple Chancery", ' + SERIF;
const stained = (pen, x, y, w, h, seed, many = 9) => { for (let j = 0; j < many; j += 1) { const r = 6 + hash(seed + j) * w * 0.12, sx = x + hash(seed * 3 + j) * w, sy = y + hash(seed * 5 + j) * h, g = pen.createRadialGradient(sx, sy, 0, sx, sy, r); g.addColorStop(0, 'rgba(120,72,24,0.2)'); g.addColorStop(1, 'rgba(120,72,24,0)'); pen.fillStyle = g; pen.fillRect(Math.max(x, sx - r), Math.max(y, sy - r), Math.min(2 * r, x + w - sx + r), Math.min(2 * r, y + h - sy + r)); } };
const fitted = (pen, words, x, y, wide) => { const k = Math.min(1, wide / (pen.measureText(words).width || 1)); pen.save(); pen.translate(x, y); pen.scale(k, 1); pen.fillText(words, 0, 0); pen.restore(); };

// What the cards say, four across the sheet: a dozen for the stones, sixteen for the plates, then odds and ends.
const CARDS = ['Allende, 1969', 'Tunguska (dust)', 'Iron, Nantan', 'Moon, near side', 'Moon, far side', 'Mars, by post', 'Not a stone', 'Ice: keep shut', 'Fell upward', 'Still warm', 'Sang, once', 'Too heavy',
  'Plates I to XII', 'Orion, all night', 'The Crab, 1054', 'Comets, tails of', 'Comets, lost', 'Sun: do not look', 'Saturn, sulking', 'Pluto, a planet', 'Novae, assorted', 'Rings', 'Moons, spare', 'Fogged', 'Own thumb', 'Halley, 1066', 'Halley, 1986', 'Vulcan: nothing',
  'Log: this night', 'Log: last night', 'Log: tomorrow', 'Eyepieces', 'Glasses, amber', 'Cross hairs', 'Spider silk', 'Fuses', 'Biscuits', 'Dew caps', 'Lens cloths', 'Dust, of stars', 'Dust, ordinary', 'String', 'Wishes, used', 'Spare dark', 'Gravity, misc.', 'Empty (is it?)'];
function cards(pen, w) {
  pen.fillStyle = '#E8D8AE'; pen.fillRect(0, 0, w, w);
  pen.textAlign = 'center'; pen.textBaseline = 'middle';
  CARDS.forEach((words, k) => {
    const x = (k % 4) * 256, y = Math.floor(k / 4) * 64, ink = ['#26180C', '#1C2446', '#5A1A12'][k % 3];
    pen.fillStyle = ['#F0E4C4', '#E2D2A6', '#F4ECD6', '#D8C698'][k % 4]; pen.fillRect(x, y, 256, 64);
    stained(pen, x, y, 256, 64, k * 7 + 3);
    pen.strokeStyle = ink; pen.lineWidth = 2; pen.strokeRect(x + 6, y + 6, 244, 52);
    pen.fillStyle = ink; pen.font = k % 3 === 1 ? '700 36px ' + HAND : 'italic 700 32px ' + SERIF; fitted(pen, words, x + 128, y + 34, 226);
  });
  // How a drawer's side meets its front, where the drawers look for it.
  pen.fillStyle = '#7A4A2A'; pen.fillRect(512, 896, 256, 128);
  for (let k = 0; k < 4; k += 1) { const y = 896 + k * 32; pen.fillStyle = '#D2A06A'; pen.beginPath(); pen.moveTo(512, y + 5); pen.lineTo(566, y + 1); pen.lineTo(566, y + 27); pen.lineTo(512, y + 23); pen.fill(); }
  pen.textBaseline = 'alphabetic';
}

// Twenty-five notes, five by five, each by the same hand on another scrap.
const NOTES = [['It moved.', 'Not me.'], ['Ask Kepler', ''], ['Kepler says no', ''], ['27 worlds', 'where?'], ['NOT a planet', '(it is)'], ['Buy milk', '& silver nitrate'], ['1066: BC, 1758', '1986: missed it'], ['The dark bits', 'are the point'], ['STOP LOOKING', 'STOP'], ['41 minutes slow.', 'Or I am'], ['Who is Vera?', 'She was right'], ['Bigger lens?', 'BIGGER LENS'], ['Same star.', 'Different night'], ['Back at dusk', 'which dusk?'], ['Tea: 3rd cup', ''], ['Look up', ''], ['Is it getting', 'closer?'], ['Moonrise 9.14', 'Moonset: refused'], ['Ring the', 'lighthouse'], ['Two suns. Hat', 'required'], ['Galileo was', 'short with me'], ['Clouds again', 'and again'], ['If found, return', 'to the sky'], ['Red = going', 'blue = coming'], ['Nobody there', '(they waved)']];
function notes(pen, w) {
  const s = w / 5, tones = ['#F2E6C6', '#E4D4A8', '#D2DDE2', '#F6EFDC', '#E8C9A0', '#F0E0B4'];
  pen.lineCap = 'round';
  NOTES.forEach(([a, b], k) => {
    const x = (k % 5) * s, y = Math.floor(k / 5) * s, cx = x + s / 2, cy = y + s * 0.42, ink = ['#2A1A10', '#1B2A5C', '#7A1C14'][k % 3];
    pen.save(); pen.beginPath(); pen.rect(x, y, s, s); pen.clip();
    pen.fillStyle = k === 8 ? '#D8B460' : tones[(k * 5) % 6]; pen.fillRect(x, y, s, s);
    stained(pen, x, y, s, s, k * 13 + 5, 12);
    if (k % 4 === 1) { pen.strokeStyle = 'rgba(60,90,150,0.35)'; pen.lineWidth = 1; for (let j = 1; j < 11; j += 1) { pen.beginPath(); pen.moveTo(x, y + j * 23); pen.lineTo(x + s, y + j * 23); pen.stroke(); } }
    pen.strokeStyle = pen.fillStyle = ink; pen.lineWidth = 2;
    const line = (...p) => { pen.beginPath(); p.forEach((q, i) => pen[i ? 'lineTo' : 'moveTo'](cx + q[0], cy + q[1])); pen.stroke(); };
    const round = (dx, dy, rx, ry = rx, turn = 0) => { pen.beginPath(); pen.ellipse(cx + dx, cy + dy, rx, ry, turn, 0, TAU); pen.stroke(); };
    if (k === 0 || k === 12) { for (let j = 0; j < 26; j += 1) { pen.beginPath(); pen.arc(x + 20 + hash(j * 3) * 98, y + 20 + hash(j * 5) * 150, 1 + 3 * hash(j * 7) ** 3, 0, TAU); pen.arc(x + 138 + hash(j * 3) * 98, y + 20 + hash(j * 5) * 150 + (j === 4 && !k ? -26 : 0), 1 + 3 * hash(j * 7) ** 3, 0, TAU); pen.fill(); } line([0, -90], [0, 76]); pen.strokeStyle = '#B02A1C'; pen.lineWidth = 3; round(-108 + hash(12) * 98, -88 + hash(20) * 150, 13); round(10 + hash(12) * 98, -88 + hash(20) * 150 - (k ? 0 : 26), 13); }
    else if (k === 3) for (let j = 0; j < 27; j += 1) { const t = (j / 27) * TAU * 2, q = 24 + j * 2.3; pen.beginPath(); pen.arc(cx + Math.cos(t) * q, cy + Math.sin(t) * q * 0.8, 3 + (j % 4), 0, TAU); pen[j % 3 ? 'stroke' : 'fill'](); }
    else if (k === 4) { round(0, 0, 38); pen.beginPath(); pen.moveTo(cx - 14, cy + 6); pen.bezierCurveTo(cx - 32, cy - 14, cx - 4, cy - 22, cx, cy - 6); pen.bezierCurveTo(cx + 6, cy - 22, cx + 32, cy - 12, cx + 2, cy + 22); pen.closePath(); pen.stroke(); }
    else if (k === 6) { for (const [r, q] of [[86, 0.3], [30, 0.9]]) round(r === 30 ? -52 : 0, 0, r, r * q, -0.2); star(pen, cx - 52, cy, 11, 8, 0); star(pen, cx + 80, cy - 20, 8, 5, 0); line([80, -20], [106, -34]); line([80, -20], [108, -22]); }
    else if (k === 9) { round(0, 0, 56); for (let j = 0; j < 12; j += 1) { const t = (j / 12) * TAU; line([Math.sin(t) * 48, Math.cos(t) * 48], [Math.sin(t) * 55, Math.cos(t) * 55]); } line([0, 0], [0, -40]); line([0, 0], [26, 12]); }
    else if (k === 10) { line([-88, 60], [-88, -66]); line([-88, 60], [92, 60]); pen.beginPath(); pen.moveTo(cx - 88, cy + 60); pen.bezierCurveTo(cx - 60, cy - 50, cx - 40, cy - 40, cx + 90, cy - 42); pen.stroke(); pen.setLineDash?.([6, 6]); pen.beginPath(); pen.moveTo(cx - 50, cy - 34); pen.bezierCurveTo(cx - 10, cy + 10, cx + 40, cy + 30, cx + 90, cy + 40); pen.stroke(); pen.setLineDash?.([]); }
    else if (k === 11) { round(0, -10, 14, 60); line([-104, -58], [0, -58], [84, -10], [0, 40], [-104, 40]); line([-104, -10], [96, -10]); }
    else if (k === 13) for (let j = 0; j < 5; j += 1) { round((j - 2) * 44, 0, 17); pen.beginPath(); pen.ellipse(cx + (j - 2) * 44, cy, 17, 17, 0, -Math.PI / 2, Math.PI / 2, j < 2); pen.fill(); }
    else if (k === 14) { pen.strokeStyle = 'rgba(110,60,20,0.55)'; pen.lineWidth = 9; round(6, 4, 62); pen.lineWidth = 3; round(20, -10, 58); }
    else if (k === 2 || k === 7) { round(0, 0, 80, 46, 0.3); round(-34, -10, 7); line([-34, -10], [62, 38]); line([-34, -10], [70, -12]); pen.font = '20px ' + SERIF; pen.fillText('A', cx + 20, cy + 6); }
    else if (k === 16 || k === 18) { for (let j = 0; j < 5; j += 1) { pen.beginPath(); pen.arc(cx - 86 + j * 42, cy + 10 - j * 5, 4 + j * 5, 0, TAU); pen[j % 2 ? 'fill' : 'stroke'](); } line([-90, 60], [96, 60]); }
    else if (k === 19) { round(-34, -12, 30); round(40, 8, 20); for (let j = 0; j < 12; j += 1) { const t = (j / 12) * TAU; line([-34 + Math.cos(t) * 36, -12 + Math.sin(t) * 36], [-34 + Math.cos(t) * 50, -12 + Math.sin(t) * 50]); line([40 + Math.cos(t) * 25, 8 + Math.sin(t) * 25], [40 + Math.cos(t) * 35, 8 + Math.sin(t) * 35]); } }
    else if (k === 21) for (let j = 0; j < 4; j += 1) { round(-60 + j * 38, -14 + 16 * (j % 2), 30, 20); line([-60 + j * 38, 20], [-70 + j * 38, 58]); }
    else if (k === 23) { for (let j = 0; j < 14; j += 1) { pen.fillStyle = 'hsl(' + j * 20 + ',60%,45%)'; pen.fillRect(cx - 98 + j * 14, cy - 46, 14, 64); } pen.fillStyle = '#14100C'; for (const j of [22, 61, 96, 148, 171]) pen.fillRect(cx - 98 + j, cy - 46, 3, 64); line([90, 40], [-90, 40]); line([-90, 40], [-72, 30]); }
    else if (k !== 8 && k !== 15 && k !== 22) { pen.font = '17px ' + HAND; pen.textAlign = 'left'; ['r³ = T² . a', '= 5.203 × 1.496', '– 41.2 (why?)', '= 736.8', '÷ by tea', '= 42 again'].slice(0, k === 1 ? 6 : 4).forEach((t, j) => pen.fillText(t, x + 40, y + 42 + j * 24)); line([-88, 42], [60, 40]); }
    pen.textAlign = 'center'; pen.fillStyle = ink;
    pen.font = k === 8 ? '700 30px "Courier New", monospace' : '700 34px ' + HAND;
    fitted(pen, a, cx, y + s * (k === 15 || k === 8 || k === 22 ? 0.45 : 0.8), s * 0.86); if (b) fitted(pen, b, cx, y + s * (k === 8 || k === 22 ? 0.62 : 0.93), s * 0.86);
    pen.restore();
  });
}

// The log lies open at tonight: on the left what was seen, drawn; on the right, hour by hour.
export function logged(pen, w, h) {
  const u = w / 1024, ink = '#2A1A10', blue = '#1B2A5C';
  pen.fillStyle = '#EEE0BC'; pen.fillRect(0, 0, w, h);
  stained(pen, 0, 0, w, h, 71, 40);
  pen.save(); pen.scale(u, u); const H = h / u;
  pen.strokeStyle = 'rgba(70,96,150,0.4)'; pen.lineWidth = 1;
  for (let y = 116; y < H - 30; y += 34) { pen.beginPath(); pen.moveTo(548, y); pen.lineTo(996, y); pen.stroke(); }
  pen.strokeStyle = 'rgba(160,40,30,0.55)'; for (const x of [626, 770]) { pen.beginPath(); pen.moveTo(x, 62); pen.lineTo(x, H - 30); pen.stroke(); }
  pen.fillStyle = ink; pen.textAlign = 'center'; pen.font = '700 32px ' + SERIF; pen.fillText('TONIGHT', 772, 46);
  pen.textAlign = 'left'; pen.font = 'italic 600 17px ' + SERIF; for (const [t, x] of [['hour', 566], ['object', 640], ['remarks', 784]]) pen.fillText(t, x, 76);
  [['21.04', 'Saturn', 'still showing off'], ['21.40', 'The Crab', 'better in 1054'], ['22.15', 'Vega', 'waved. Nothing'], ['22.50', 'Moon', 'someone left a flag'], ['23.02', 'Comet', 'fogged: own breath'], ['23.30', 'Mars', 'red. As advertised'], ['23.58', 'Kasterborous', 'did not look'], ['00.20', 'Kasterborous', 'looked'], ['00.21', '', 'dark'], ['01.17', 'Unknown', 'it looked back'], ['01.18', '', 'shut the slit'], ['01.30', '', 'tea. Slit open again'], ['02.05', 'Everything', 'very good indeed']].forEach(([t, o, r], k) => { const y = 110 + k * 34; if (y > H - 34) return; pen.fillStyle = k % 4 === 3 ? blue : ink; pen.font = '700 21px ' + HAND; pen.fillText(t, 560, y); fitted(pen, o, 640, y, 122); fitted(pen, r, 784, y, 208); });
  // The page of drawings: the ringed world in pencil, its moons ticked off, and a figure with its stars.
  pen.strokeStyle = pen.fillStyle = ink; pen.lineWidth = 2; pen.strokeRect(34, 34, 430, H - 68);
  pen.save(); pen.translate(246, 190); pen.rotate(-0.3);
  for (let k = 0; k < 24; k += 1) { pen.globalAlpha = 0.3; pen.lineWidth = 1.4; pen.beginPath(); pen.ellipse(0, 0, 112 + k * 2.4 + (k > 15 ? 7 : 0), 30 + k * 0.7 + (k > 15 ? 2 : 0), 0, 0, TAU); pen.stroke(); }
  pen.globalAlpha = 1; pen.fillStyle = '#EEDDB4'; pen.beginPath(); pen.arc(0, 0, 74, Math.PI, 0); pen.ellipse(0, 0, 74, 20, 0, 0, Math.PI); pen.fill(); pen.lineWidth = 2; pen.beginPath(); pen.arc(0, 0, 74, 0, TAU); pen.stroke();
  for (let k = 0; k < 40; k += 1) { pen.globalAlpha = 0.35; pen.lineWidth = 1; const y = -70 + k * 3.4, q = Math.sqrt(Math.max(0, 74 * 74 - y * y)); pen.beginPath(); pen.moveTo(q * (0.1 + 0.3 * hash(k)), y); pen.lineTo(q * 0.98, y + 3); pen.stroke(); }
  pen.restore(); pen.globalAlpha = 1; pen.fillStyle = ink;
  [[70, 90], [402, 70], [424, 260], [88, 300]].forEach(([x, y], k) => { star(pen, x, y, 8, 5, k); pen.font = '700 18px ' + HAND; pen.fillText(['Rhea', 'Titan', 'Mimas', '?'][k], x + 10, y + 20); });
  engrave(pen, 'whale', 246, H - 176, 92, { ink, gold: '#8A2A18', wash: 'rgba(70,110,160,0.2)', hatch: 0.5, weld: true });
  pen.textAlign = 'center'; pen.font = '700 24px ' + HAND; pen.fillText('as she stood at 21.04, steady', 246, 338);
  pen.restore();
  const g = pen.createLinearGradient(w / 2 - 46 * u, 0, w / 2 + 46 * u, 0); g.addColorStop(0, 'rgba(60,34,10,0)'); g.addColorStop(0.5, 'rgba(60,34,10,0.55)'); g.addColorStop(1, 'rgba(60,34,10,0)'); pen.fillStyle = g; pen.fillRect(w / 2 - 46 * u, 0, 92 * u, h);
}

// The moon as she faces us, beaten in silver: her seas dull, her craters and their rays bright.
function moonFace(pen, w) {
  pen.fillStyle = '#E4E4E2'; pen.fillRect(0, 0, w, w);
  for (const [x, y, a, b, t] of [[0.36, 0.3, 0.13, 0.1, 0.2], [0.54, 0.36, 0.08, 0.07, 0], [0.62, 0.46, 0.09, 0.07, 0.4], [0.76, 0.34, 0.05, 0.04, 0], [0.7, 0.58, 0.06, 0.05, 0.6], [0.24, 0.46, 0.13, 0.17, 0.1], [0.36, 0.62, 0.08, 0.06, 0.3], [0.3, 0.66, 0.05, 0.05, 0]]) { pen.fillStyle = 'rgba(66,72,88,0.5)'; pen.beginPath(); pen.ellipse(x * w, y * w, a * w, b * w, t, 0, TAU); pen.fill(); pen.fillStyle = 'rgba(50,56,72,0.25)'; pen.beginPath(); pen.ellipse(x * w + 3, y * w - 2, a * w * 0.7, b * w * 0.7, t, 0, TAU); pen.fill(); }
  for (let k = 0; k < 150; k += 1) { const x = hash(k * 3.3) * w, y = hash(k * 7.1) * w, r = 1 + 7 * hash(k * 5.9) ** 4; pen.fillStyle = 'rgba(70,72,84,0.4)'; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill(); pen.fillStyle = 'rgba(255,255,255,0.6)'; pen.beginPath(); pen.arc(x + r * 0.3, y + r * 0.3, r * 0.7, 0, TAU); pen.fill(); }
  pen.strokeStyle = 'rgba(255,255,255,0.5)'; for (let k = 0; k < 16; k += 1) { const a = (k / 16) * TAU, l = (0.1 + 0.2 * hash(k)) * w; pen.lineWidth = 1.5; pen.beginPath(); pen.moveTo(0.46 * w, 0.84 * w); pen.lineTo(0.46 * w + Math.cos(a) * l, 0.84 * w + Math.sin(a) * l); pen.stroke(); }
}

export function others(light) {
  const painted = (how, map = null) => { const m = std('#FFFFFF', { flat: false, ...how }); m.vertexColors = true; if (map) m.map = map; return light(m); };
  const pane = light(std('#BFD6E8', { rough: 0.05, flat: false, opacity: 0.14 }));
  pane.transparent = true; pane.depthWrite = false;
  return {
    plain: painted({ rough: 0.66 }), pane,
    silver: painted({ rough: 0.24, metal: 1 }),
    moon: (() => { const m = painted({ rough: 0.34, metal: 0.72 }, canvasTex(256, 256, moonFace)); m.bumpMap = m.map; m.bumpScale = 1.2; return m; })(),
    card: painted({ rough: 0.8, emissive: '#0C0A06' }, canvasTex(1024, 1024, cards)),
    notes: painted({ rough: 0.85, emissive: '#0C0A06', side: THREE.DoubleSide }, canvasTex(1024, 1024, (pen) => { pen.save(); pen.scale(0.8, 0.8); notes(pen, 1280, 1280); pen.restore(); })),
  };
}

///////////////
// Small things
///////////////

// A stone out of the sky, broken, about r across its half.
export function stone(r, k, fine = 1) {
  const g = new THREE.IcosahedronGeometry(r, fine), p = g.attributes.position, seen = new Map(), spots = [], index = [];
  for (let i = 0; i < p.count; i += 1) {
    const u = [p.getX(i) / r, p.getY(i) / r, p.getZ(i) / r], key = u.map((v) => Math.round(v * 50)).join();
    if (!seen.has(key)) { seen.set(key, spots.length / 3); const lump = 0.84 + 0.13 * Math.sin(u[0] * 3.7 + k) * Math.cos(u[1] * 4.1 + k * 2) + 0.1 * Math.sin(u[2] * 6.3 + k * 3 + u[0] * 5) + 0.07 * hash(Math.round(u[0] * 50) * 3.1 + Math.round(u[1] * 50) * 7.3 + Math.round(u[2] * 50) + k); spots.push(u[0] * r * lump * (0.95 + 0.4 * hash(k)), u[1] * r * lump * (0.68 + 0.25 * hash(k * 3)), u[2] * r * lump); }
    index.push(seen.get(key));
  }
  const made = new THREE.BufferGeometry();
  made.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)); made.setAttribute('uv', new THREE.Float32BufferAttribute(spots.filter((_, i) => i % 3 !== 1).map((v) => v * 4), 2)); made.setIndex(index); made.computeVertexNormals();
  return made;
}
export const STONES = ['#2E2826', '#574E46', '#6A4630', '#22242A', '#746A60', '#4A261A', '#3C463C', '#8A7A5C'];

// A box of glass plates on its end, w wide, h high, d deep, its front's foot at the place's origin.
const COATS = ['#5C3A26', '#2C2A2A', '#34404E', '#6E563A', '#40343C', '#414636', '#5E3026', '#7A6A50'];
export function platebox(place, at, w, h, d, k, near = true) {
  const { f, own } = at, tone = new THREE.Color(COATS[Math.floor(hash(k * 3.7) * 8)]).multiplyScalar(0.8 + 0.4 * hash(k * 1.9));
  // Its corners are rubbed to the board, its lid shuts a finger's breadth from the top.
  place.put(f.hide, slab(w, h * 0.8, d, 0.004), [0, h * 0.4, -d], [0, 0, 0], 1, tone);
  place.put(f.hide, slab(w + 0.003, h * 0.2 - 0.003, d + 0.002, 0.005), [0, h * 0.9 + 0.001, -d], [0, 0, 0], 1, tone);
  held(place, at, Math.min(0.062, w * 0.84), Math.min(0.022, w * 0.3), 12 + (k % 16), [0, h * 0.56, 0.0006], { near });
  if (!near) return;
  place.put(f.brass, slab(0.012, 0.03, 0.004, 0.002), [0, h * 0.8, 0]);
  if (k % 3) place.put(f.brass, hoop(0.011, 0.002, 10, 3), [0, h * 0.26, 0.004], [0.3, 0, 0]);
  else place.put(f.hide, slab(w + 0.005, 0.014, d + 0.004, 0.002), [0, h * 0.2, -d], [0, 0, 0], 1, '#2C1810');
}
// An eyepiece stood on its shoulder: turned, knurled, with a black cap or its glass.
export function eyepiece(place, { f, own }, r, h, k) {
  place.put(k % 2 ? f.brass : f.worn, lathe([[r * 0.7, 0], [r * 0.7, h * 0.4], [r * 0.74, h * 0.42], [r, h * 0.46], [r, h * 0.62], [r * 0.82, h * 0.66], [r * 0.84, h * 0.88], [r * 0.93, h]], 13, { fine: true }));
  place.put(own.plain, lathe([[r * 0.9, h], [0, h * 0.965]], 13, { fine: true }), [0, 0, 0], [0, 0, 0], 1, k % 3 ? '#0A0C14' : '#26305A');
}
// A pin with a round brass head, and the note it holds, one of twenty-five, curling away from the wall.
export function pinned(place, { f, own }, k, w, x, y, z, turn = 0, tint = '#FFFFFF', pin = true) {
  const g = new THREE.PlaneGeometry(w, w, 3, 3), p = g.attributes.position, uv = g.attributes.uv, col = k % 5, row = Math.floor(k / 5) % 5;
  for (let i = 0; i < p.count; i += 1) { const [a, b] = [p.getX(i) / w, 0.5 - p.getY(i) / w]; p.setZ(i, 0.003 + 0.1 * w * b * b * (0.6 + hash(k)) + 0.12 * w * Math.max(0, Math.abs(a) - 0.2) ** 2 * (a > 0 ? 2.2 : 0.8)); uv.setXY(i, (col + 0.01 + uv.getX(i) * 0.98) / 5, 1 - (row + 0.99 - uv.getY(i) * 0.98) / 5); }
  g.computeVertexNormals();
  const c = place.on([x, y, z], [0, 0, turn]);
  c.put(own.notes, g, [0, 0, 0], [0, 0, 0], 1, tint);
  if (pin) c.put(f.brass, lathe([[0.002, 0], [0.0068, 0.008], [0, 0.0125]], 7, { fine: true }), [0, w * 0.42, 0.003], [Math.PI / 2, 0, 0]);
}
// Glass, framed and seen through, w by h.
export function glazed(place, { f, own }, w, h, z, mat = f.walnut) {
  place.put(mat, moulded(w, h, [[-0.004, z - 0.004], [0.004, z + 0.006], [0.02, z + 0.012], [0.03, z + 0.008], [0.034, z - 0.012]]));
  place.put(own.pane, new THREE.PlaneGeometry(w, h), [0, 0, z]);
}
// A sextant, its arc down, r from its pin to its limb, about its pin at the origin.
export function sextant(place, { f, own }, r) {
  const arc = Array.from({ length: 11 }, (_, k) => { const a = (k / 10 - 0.5) * 1.15; return [Math.sin(a) * r, -Math.cos(a) * r, 0]; });
  place.put(f.brass, bent(arc, 0.007, 20, 6));
  place.put(own.silver, bent(arc.map(([x, y]) => [x * 0.97, y * 0.97, 0.005]), 0.003, 20, 4), [0, 0, 0], [0, 0, 0], 1, '#E4E0D0');
  for (const e of [0, 10]) place.put(f.brass, bar([0, 0, 0], arc[e], 0.005, 6));
  place.put(f.brass, bar([arc[2][0] * 0.55, arc[2][1] * 0.55, 0], [arc[8][0] * 0.55, arc[8][1] * 0.55, 0], 0.004, 6));
  place.put(f.worn, bar([0, 0, 0.01], [r * 0.17, -r * 1.05, 0.01], 0.005, 6));
  place.put(f.brass, lathe([[0.012, -0.045], [0.014, -0.04], [0.012, 0.03], [0.016, 0.045], [0, 0.046]], 14, { fine: true }), [-r * 0.24, -r * 0.42, 0.018], [0, 0, 1.4]);
  place.put(own.silver, slab(0.026, 0.034, 0.004, 0.001), [0, 0.012, 0.006], [0, 0.6, 0], 1, '#D8E4F0');
  place.put(f.brass, lathe([[0.014, 0], [0.012, 0.012], [0, 0.014]], 12, { fine: true }), [0, 0, 0.006], [Math.PI / 2, 0, 0]);
}

// An astrolabe r across its half, hung flat on a wall: its plate engraved, its limb divided, and over them the rete,
// cut away to rings and flames whose points are stars, with its rule across it and its throne above.
let plate = null;
export function astrolabe(place, kit, r) {
  const { f, light, scale } = kit;
  if (plate?.light !== light) { const m = light(std('#FFFFFF', { rough: 0.55, metal: 0.4, flat: false })); m.map = canvasTex(512, 512, plated); plate = { light, m }; }
  place.put(f.brass, lathe([[r * 1.0, 0], [r * 1.005, r * 0.05], [r * 0.985, r * 0.066], [r * 0.86, r * 0.066], [r * 0.85, r * 0.03]], 40, { fine: true }), [0, 0, 0], [Math.PI / 2, 0, 0]);
  place.put(plate.m, new THREE.CircleGeometry(r * 0.855, 56), [0, 0, r * 0.032]);
  place.put(scale(Array.from({ length: 24 }, (_, k) => String(k)), 12), dial(r * 0.868, r * 0.975, 56), [0, 0, r * 0.0668]);
  const z = r * 0.058, flatRing = (R, w, at) => place.put(f.brass, lathe([[R - w, 0], [R - w, r * 0.016], [R, r * 0.016], [R, 0]], 34, { fine: true }), at, [Math.PI / 2, 0, 0]);
  flatRing(r * 0.84, r * 0.05, [0, 0, z]); flatRing(r * 0.5, r * 0.055, [0, r * 0.28, z]); flatRing(r * 0.2, r * 0.03, [0, 0, z]);
  for (const s of [-1, 1]) place.put(f.brass, slab(r * 1.6, r * 0.05, r * 0.014, r * 0.004, 1, true), [0, 0, z], [0, 0, (s * Math.PI) / 4]);
  for (let k = 0; k < 15; k += 1) {
    const a = (k / 15) * TAU + 0.2, q = r * (0.36 + 0.34 * hash(k * 3)), c = [Math.sin(a) * r * 0.8, Math.cos(a) * r * 0.8, z + r * 0.01], e = [Math.sin(a + 0.4) * q, Math.cos(a + 0.4) * q, z + r * 0.024], m = [Math.sin(a + 0.05) * (q + r * 0.12), Math.cos(a + 0.05) * (q + r * 0.12), z + r * 0.012];
    place.put(f.brass, bent([c, m, e], r * 0.02, 5, 4)); place.put(f.brass, rayed(6, r * 0.064, r * 0.024, r * 0.02), e);
  }
  const rule = place.on([0, 0, r * 0.084], [0, 0, 0.62]);
  rule.put(f.brass, slab(r * 1.9, r * 0.06, r * 0.018, r * 0.006, 1, true)); for (const s of [-1, 1]) rule.put(f.brass, slab(r * 0.02, r * 0.1, r * 0.09, r * 0.006), [s * r * 0.62, 0, r * 0.012]);
  place.put(f.worn, lathe([[r * 0.06, r * 0.08], [r * 0.06, r * 0.11], [r * 0.03, r * 0.13], [0, r * 0.135]], 20, { fine: true }), [0, 0, 0], [Math.PI / 2, 0, 0]);
  const throne = new THREE.Shape(); throne.moveTo(-r * 0.36, 0); throne.bezierCurveTo(-r * 0.3, r * 0.12, -r * 0.16, r * 0.04, -r * 0.13, r * 0.17); throne.bezierCurveTo(-r * 0.08, r * 0.3, r * 0.08, r * 0.3, r * 0.13, r * 0.17); throne.bezierCurveTo(r * 0.16, r * 0.04, r * 0.3, r * 0.12, r * 0.36, 0); throne.closePath();
  place.put(f.brass, new THREE.ExtrudeGeometry(throne, { depth: r * 0.03, bevelEnabled: true, bevelSize: r * 0.008, bevelThickness: r * 0.008, bevelSegments: 1, curveSegments: 7 }), [0, r * 0.94, 0.004]);
  place.put(f.brass, hoop(r * 0.12, r * 0.018, 22, 5), [0, r * 1.29, r * 0.03], [0, 0.5, 0]);
}
function plated(pen, w) {
  const c = w / 2; pen.fillStyle = '#6E6250'; pen.fillRect(0, 0, w, w);
  for (let k = 0; k < 260; k += 1) { pen.strokeStyle = k % 2 ? 'rgba(70,40,14,0.12)' : 'rgba(255,240,200,0.16)'; pen.beginPath(); pen.arc(c, c, hash(k) * c, hash(k * 3) * 6, hash(k * 3) * 6 + 1); pen.stroke(); }
  pen.strokeStyle = pen.fillStyle = '#E8DCC0';
  pen.save(); pen.beginPath(); pen.arc(c, c, c * 0.98, 0, TAU); pen.clip();
  for (const q of [0.98, 0.7, 0.45]) { pen.lineWidth = 2; pen.beginPath(); pen.arc(c, c, c * q, 0, TAU); pen.stroke(); }
  for (let k = 0; k < 17; k += 1) { const q = 1.35 - k * 0.075; pen.lineWidth = k % 3 ? 1 : 1.9; pen.beginPath(); pen.arc(c, c * (0.62 - k * 0.012), c * q * 0.66, 0, TAU); pen.stroke(); }
  for (let k = 0; k < 24; k += 1) { const a = (k / 24) * TAU; pen.lineWidth = 0.9; pen.beginPath(); pen.moveTo(c, c * 0.5); pen.quadraticCurveTo(c + Math.sin(a) * c * 0.5, c * 0.6 - Math.cos(a) * c * 0.5, c + Math.sin(a) * c, c - Math.cos(a) * c); pen.stroke(); }
  pen.restore();
}
