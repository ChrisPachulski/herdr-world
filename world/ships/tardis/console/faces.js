// Everything on the console that is drawn or written: the gauges' faces, the engraved tags, the scales
// round the knobs, the keys' letters and the cast plates' circles, all in one picture; and what lies under
// the panels' glass.
import { THREE, text, fitFont } from '../../../../storyboard/rig.js';
import { FACE, disc, gallifreyan } from '../kit.js';
import { TAU, hash } from './forge.js';

const SIZE = 2048;
const INK = '#1B1510';

// The atlas: ask for a place of so many metres at so many points to the metre, and draw in it.
export function atlas() {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const pen = canvas.getContext('2d');
  const free = [[0, 0, SIZE, SIZE]];
  const kept = new Map();
  return {
    ask(key, wide, tall, draw, fine = 2700) {
      if (kept.has(key)) return kept.get(key);
      const [w, h] = [Math.ceil(wide * fine), Math.ceil(tall * fine)];
      // The free place it fits most closely; what is left of that is cut in two, across its longer remainder.
      let best = null;
      for (const r of free) if (r[2] >= w + 4 && r[3] >= h + 4 && (!best || Math.min(r[2] - w, r[3] - h) < Math.min(best[2] - w, best[3] - h))) best = r;
      if (!best) throw new Error(`console: no room in the atlas for ${key}`);
      free.splice(free.indexOf(best), 1);
      const [bx, by, bw, bh] = best;
      const [rw, rh] = [bw - w - 4, bh - h - 4];
      free.push(...(rw > rh ? [[bx + w + 4, by, rw, bh], [bx, by + h + 4, w + 4, rh]] : [[bx + w + 4, by, rw, h + 4], [bx, by + h + 4, bw, rh]]));
      const [x, y] = [bx + 2, by + 2];
      pen.save();
      pen.translate(x, y);
      pen.beginPath();
      pen.rect(-1, -1, w + 2, h + 2);
      pen.clip();
      draw(pen, w, h);
      pen.restore();
      const shown = { u0: x / SIZE, u1: (x + w) / SIZE, v0: 1 - (y + h) / SIZE, v1: 1 - y / SIZE };
      kept.set(key, shown);
      return shown;
    },
    get free() { return free.reduce((sum, [, , w, h]) => sum + w * h, 0) / SIZE ** 2; },
    texture() {
      const t = new THREE.CanvasTexture(canvas);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    },
  };
}

// Foxing and fine dirt over paper or enamel.
function aged(pen, w, h, seed, strength = 1) {
  for (let i = 0; i < 14; i += 1) {
    const [x, y, r] = [hash(seed + i * 3.1) * w, hash(seed * 3 + i * 5.7) * h, (0.05 + 0.25 * hash(i * 7.9 + seed)) * Math.max(w, h)];
    const g = pen.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(96,60,22,${0.16 * strength})`);
    g.addColorStop(1, 'rgba(96,60,22,0)');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  }
  pen.fillStyle = `rgba(60,36,14,${0.3 * strength})`;
  for (let i = 0; i < (w * h) / 700; i += 1) disc(pen, hash(seed * 7 + i * 1.3) * w, hash(seed * 5 + i * 2.9) * h, 0.3 + 0.9 * hash(i * 4.1));
}

// A tag with a few words cut in it: brass, ivory, black or red.
const TAGS = {
  brass: { ground: ['#E2BC72', '#B98A3E'], ink: '#22150A', metal: 0.75, gloss: 0.72 },
  ivory: { ground: ['#F0E4C4', '#DDCB9E'], ink: '#1C1510', metal: 0, gloss: 0.62 },
  black: { ground: ['#221E1C', '#151211'], ink: '#EFE6D0', metal: 0.05, gloss: 0.66 },
  red: { ground: ['#8E1C14', '#6A120C'], ink: '#F6E8C8', metal: 0.05, gloss: 0.66 },
};
export function tag(book, words, wide, tall, style = 'ivory') {
  const s = TAGS[style];
  const shown = book.ask(`tag:${words}:${wide}:${tall}:${style}`, wide, tall, (pen, w, h) => {
    const g = pen.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, s.ground[0]);
    g.addColorStop(1, s.ground[1]);
    pen.fillStyle = g;
    pen.fillRect(-1, -1, w + 2, h + 2);
    if (style !== 'black') aged(pen, w, h, words.length * 3.1 + w, 0.7);
    const lines = words.split('|');
    const size = (h * 0.74) / lines.length;
    lines.forEach((line, i) => {
      const y = h * 0.13 + size * (i + 0.5);
      const font = fitFont(pen, line, w * 0.9, Math.round(size * (lines.length > 1 ? 0.98 : 0.92)), FACE, 700, 0.4);
      if (style === 'brass') text(pen, line, w / 2 + 0.7, y + 0.9, { font, color: 'rgba(255,238,190,0.75)', align: 'center', base: 'middle', track: '0.4px' });
      text(pen, line, w / 2, y, { font, color: s.ink, align: 'center', base: 'middle', track: '0.4px' });
    });
    pen.strokeStyle = style === 'black' ? 'rgba(240,230,205,0.35)' : 'rgba(40,24,10,0.45)';
    pen.lineWidth = 1;
    pen.strokeRect(1.5, 1.5, w - 3, h - 3);
  }, 3000);
  return { shown, metal: s.metal, gloss: s.gloss };
}

// The gauges. A needle runs from 1.2 left of straight up to 1.2 right of it.
const SWEEP = 1.2;
const mark = (pen, c, a, r0, r1, wide) => {
  pen.lineWidth = wide;
  pen.beginPath();
  pen.moveTo(c + Math.sin(a) * r0, c - Math.cos(a) * r0);
  pen.lineTo(c + Math.sin(a) * r1, c - Math.cos(a) * r1);
  pen.stroke();
};
export const DIALS = {
  'helm-dial-1': { name: 'ALTIMETER', under: 'MILES', marks: ['0', '2', '4', '6', '8', '10'], ground: '#16130F', ink: '#EFE2BE', band: null, seal: 4 },
  'helm-dial-2': { name: 'DISTANCE', under: 'LIGHT YEARS', marks: ['0', '2', '4', '6', '8', '∞'], ground: '#EFE4C6', ink: INK, band: [0.72, 1, '#2E5A8C'], seal: 9 },
  'pump-dial-1': { name: 'PRESSURE', under: 'LB PER SQ IN', marks: ['0', '30', '60', '90', '120'], ground: '#F1E8D0', ink: INK, band: [0.76, 1, '#B3261A'], seal: null },
  'phone-dial-1': { name: 'SIGNAL', under: 'STRENGTH', marks: ['1', '3', '5', '7', '9', '+20'], ground: '#E9D9A6', ink: '#2A1A0C', band: [0.8, 1, '#B3261A'], seal: null },
  'back-dial-1': { name: 'ARTRON', under: 'ENERGY', marks: ['E', '¼', '½', '¾', 'F'], ground: '#EFE4C6', ink: INK, band: [0, 0.2, '#B3261A'], seal: 7 },
  'back-dial-2': { name: 'VORTEX', under: 'PRESSURE', marks: ['-3', '-2', '-1', '0', '1', '2', '3'], ground: '#132A3C', ink: '#CFE6F2', band: null, seal: 12 },
  'back-dial-3': { name: 'DRIFT', under: 'YEARS + OR -', marks: ['100', '10', '0', '10', '100'], ground: '#F3EBD6', ink: INK, band: [0.4, 0.6, '#2F7A4A'], seal: null },
  'gyro-dial-1': { name: 'HORIZON', under: '', marks: ['60', '30', '0', '30', '60'], ground: null, ink: '#F6EDD6', band: null, seal: null },
  'keys-dial-1': { name: 'WORDS', under: 'A MINUTE', marks: ['0', '40', '80', '120', '!'], ground: '#EFE4C6', ink: INK, band: [0.78, 1, '#B3261A'], seal: null },
};
export function gauge(book, id, r) {
  const spec = DIALS[id];
  return book.ask(`gauge:${id}`, 2 * r, 2 * r, (pen, w) => {
    const c = w / 2;
    pen.fillStyle = spec.ground ?? '#3A6C9A';
    pen.fillRect(-1, -1, w + 2, w + 2);
    if (!spec.ground) {
      // Sky over ground, with lines for the pitch.
      pen.fillStyle = '#5A3A1E';
      pen.fillRect(-1, c, w + 2, c + 2);
      pen.strokeStyle = '#F6EDD6';
      for (const [y, l] of [[0, 0.62], [-0.16, 0.2], [-0.3, 0.32], [0.16, 0.2], [0.3, 0.32]]) { pen.lineWidth = y ? 1.4 : 2.4; pen.beginPath(); pen.moveTo(c - l * c, c + y * c); pen.lineTo(c + l * c, c + y * c); pen.stroke(); }
    } else {
      const g = pen.createRadialGradient(c, c, 0, c, c, c);
      g.addColorStop(0, 'rgba(255,255,255,0.12)');
      g.addColorStop(1, 'rgba(60,34,10,0.28)');
      pen.fillStyle = g;
      pen.fillRect(-1, -1, w + 2, w + 2);
    }
    if (spec.seal) { pen.globalAlpha = 0.3; gallifreyan(pen, c, c * 1.34, c * 0.3, spec.ink, spec.seal); pen.globalAlpha = 1; }
    if (spec.band) {
      const [a, b, color] = spec.band;
      pen.strokeStyle = color;
      pen.lineWidth = c * 0.09;
      pen.beginPath();
      pen.arc(c, c, c * 0.79, -Math.PI / 2 - SWEEP + 2 * SWEEP * a, -Math.PI / 2 - SWEEP + 2 * SWEEP * b);
      pen.stroke();
    }
    pen.strokeStyle = spec.ink;
    const n = (spec.marks.length - 1) * 5;
    for (let k = 0; k <= n; k += 1) mark(pen, c, -SWEEP + (2 * SWEEP * k) / n, c * (k % 5 ? 0.79 : 0.7), c * 0.86, k % 5 ? 1.1 : 2.4);
    pen.lineWidth = 1.2;
    pen.beginPath();
    pen.arc(c, c, c * 0.86, -Math.PI / 2 - SWEEP, -Math.PI / 2 + SWEEP);
    pen.stroke();
    spec.marks.forEach((m, k) => {
      const a = -SWEEP + (2 * SWEEP * k) / (spec.marks.length - 1);
      text(pen, m, c + Math.sin(a) * c * 0.53, c - Math.cos(a) * c * 0.53, { font: `700 ${Math.round(c * 0.2)}px ${FACE}`, color: spec.ink, align: 'center', base: 'middle' });
    });
    text(pen, spec.name, c, c * 1.4, { font: fitFont(pen, spec.name, w * 0.6, Math.round(c * 0.2), FACE, 700, 1), color: spec.ink, align: 'center', base: 'middle', track: '1px' });
    if (spec.under) text(pen, spec.under, c, c * 1.6, { font: fitFont(pen, spec.under, w * 0.5, Math.round(c * 0.13), FACE, 600, 0.5), color: spec.ink, align: 'center', base: 'middle', track: '0.5px' });
    if (spec.ground !== '#16130F') aged(pen, w, w, id.length + spec.name.length, 0.8);
  });
}

// The engraved scale round a knob: marks from 0 to 10, or a few words.
export function scale(book, key, r, marks, style = 'black') {
  const s = TAGS[style];
  return book.ask(`scale:${key}:${marks.join()}`, 2 * r, 2 * r, (pen, w) => {
    const c = w / 2;
    pen.fillStyle = s.ground[0];
    pen.fillRect(-1, -1, w + 2, w + 2);
    pen.strokeStyle = s.ink;
    const n = marks.length > 6 ? marks.length : marks.length * 5;
    for (let k = 0; k < n; k += 1) mark(pen, c, (k / n) * TAU, c * 0.66, c * (k % (n / marks.length) ? 0.72 : 0.77), k % (n / marks.length) ? 1 : 2);
    marks.forEach((m, k) => {
      const a = (k / marks.length) * TAU;
      pen.save();
      pen.translate(c + Math.sin(a) * c * 0.87, c - Math.cos(a) * c * 0.87);
      if (m.length > 2) pen.rotate(Math.abs(a) > Math.PI / 2 && a < Math.PI * 1.5 ? a + Math.PI : a);
      text(pen, m, 0, 0, { font: `700 ${Math.round(c * (m.length > 2 ? 0.17 : 0.2))}px ${FACE}`, color: s.ink, align: 'center', base: 'middle' });
      pen.restore();
    });
  }, 3000);
}

// One letter or word on a key's cap.
export const cap = (book, words, dark = false) => book.ask(`cap:${words}:${dark}`, 0.018, 0.018, (pen, w, h) => {
  pen.fillStyle = dark ? '#1C1917' : '#EDE2C4';
  pen.fillRect(-1, -1, w + 2, h + 2);
  text(pen, words, w / 2, h / 2 + 1, { font: fitFont(pen, words, w * 0.76, Math.round(h * 0.58), FACE, 700), color: dark ? '#F0E6CC' : INK, align: 'center', base: 'middle' });
}, 2400);

// A plate cast with circles of Gallifreyan, dark in the cuts and bright on their edges.
export function engraved(book, key, wide, tall, circles, ground = '#8E9088', extra = null, fine = 1900) {
  return book.ask(`plate:${key}`, wide, tall, (pen, w, h) => {
    const g = pen.createLinearGradient(0, 0, w, h);
    pen.fillStyle = ground;
    pen.fillRect(-1, -1, w + 2, h + 2);
    g.addColorStop(0, 'rgba(255,255,240,0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0.2)');
    pen.fillStyle = g;
    pen.fillRect(-1, -1, w + 2, h + 2);
    pen.lineWidth = 1;
    for (let i = 0; i < 70; i += 1) {
      const [x, y] = [hash(i * 3.7 + w) * w, hash(i * 9.1 + h) * h];
      pen.strokeStyle = i % 2 ? 'rgba(255,255,245,0.16)' : 'rgba(0,0,0,0.16)';
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + (hash(i) - 0.4) * 60, y + (hash(i * 2) - 0.5) * 14);
      pen.stroke();
    }
    for (const [off, color] of [[1.4, 'rgba(255,250,225,0.6)'], [0, 'rgba(18,14,10,0.92)']]) {
      for (const [x, y, r, seed] of circles) gallifreyan(pen, x * w + off, y * h + off, r * h, color, seed);
      if (extra) extra(pen, w, h, color, off);
    }
    aged(pen, w, h, circles.length + w, 0.5);
  }, fine);
}

// A single diagram scribed along each sloping side of the flight control.
export const flightSide = (book) => engraved(book, 'flight-side', 0.23, 0.084,
  [[0.185, 0.51, 0.39, 4], [0.557, 0.565, 0.265, 9], [0.811, 0.73, 0.18, 15]],
  '#95ABA5', (pen, w, h, color, off) => {
    pen.strokeStyle = color;
    pen.lineWidth = 1.8;
    for (const points of [
      [[0.12, 0.25], [0.77, 0.81], [0.88, 0.64]],
      [[0.18, 0.73], [0.51, 0.33], [0.29, 0.67], [0.19, 0.52]],
      [[0.14, 0.45], [0.84, 0.75]], [[0.19, 0.6], [0.62, 0.44], [0.75, 0.81]],
    ]) {
      pen.beginPath();
      for (const [x, y] of points) pen.lineTo(x * w + off, y * h + off);
      pen.stroke();
    }
  }, 2600);

// Unnumbered grey scale under the central black adjuster.
export const flightMeter = (book) => book.ask('flight-meter', 0.065, 0.065, (pen, w) => {
  const c = w / 2;
  const shade = pen.createRadialGradient(c, c, 0, c, c, c);
  shade.addColorStop(0, '#667583');
  shade.addColorStop(0.72, '#91A4B5');
  shade.addColorStop(1, '#475767');
  pen.fillStyle = shade;
  pen.fillRect(-1, -1, w + 2, w + 2);
  pen.strokeStyle = '#465055';
  for (let i = -25; i <= 25; i += 1) mark(pen, c, i * 0.086, c * (i % 5 ? 0.79 : 0.69), c * 0.91, i % 5 ? 1 : 1.6);
  mark(pen, c, -0.29, c * 0.17, c * 0.76, 1.3);
  aged(pen, w, w, 8, 0.42);
});

// A compass card, a watch's face, the telephone's dial and its number, a printed circuit, a ruler's edge.
export const compass = (book) => book.ask('compass', 0.06, 0.06, (pen, w) => {
  const c = w / 2;
  pen.fillStyle = '#F0E6CB';
  pen.fillRect(-1, -1, w + 2, w + 2);
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * TAU;
    const long = c * (k % 2 ? 0.42 : 0.66);
    for (const side of [-1, 1]) {
      pen.fillStyle = (side > 0) === (k % 2 === 0) ? '#8E1C14' : '#1E2C44';
      pen.beginPath();
      pen.moveTo(c, c);
      pen.lineTo(c + Math.sin(a) * long, c - Math.cos(a) * long);
      pen.lineTo(c + Math.sin(a + side * 0.39) * long * 0.32, c - Math.cos(a + side * 0.39) * long * 0.32);
      pen.fill();
    }
  }
  pen.strokeStyle = INK;
  for (let k = 0; k < 72; k += 1) mark(pen, c, (k / 72) * TAU, c * (k % 9 ? 0.9 : 0.84), c * 0.96, k % 9 ? 0.8 : 1.6);
  ['N', 'E', 'S', 'W'].forEach((m, k) => text(pen, m, c + Math.sin((k / 4) * TAU) * c * 0.77, c - Math.cos((k / 4) * TAU) * c * 0.77, { font: `700 ${Math.round(c * 0.2)}px ${FACE}`, color: INK, align: 'center', base: 'middle' }));
  aged(pen, w, w, 5);
});
export const watch = (book) => book.ask('watch', 0.05, 0.05, (pen, w) => {
  const c = w / 2;
  pen.fillStyle = '#F6F0E0';
  pen.fillRect(-1, -1, w + 2, w + 2);
  pen.strokeStyle = INK;
  for (let k = 0; k < 60; k += 1) mark(pen, c, (k / 60) * TAU, c * (k % 5 ? 0.9 : 0.84), c * 0.95, k % 5 ? 0.7 : 1.8);
  ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((m, k) => { const a = (k / 12) * TAU; pen.save(); pen.translate(c + Math.sin(a) * c * 0.68, c - Math.cos(a) * c * 0.68); pen.rotate(a); text(pen, m, 0, 0, { font: `700 ${Math.round(c * 0.2)}px Georgia, serif`, color: INK, align: 'center', base: 'middle' }); pen.restore(); });
  mark(pen, c, 5.2, 0, c * 0.44, 2.6);
  mark(pen, c, 1.05, 0, c * 0.66, 1.7);
  pen.fillStyle = INK;
  disc(pen, c, c, c * 0.06);
  aged(pen, w, w, 8);
});
export const phoneDial = (book) => book.ask('phone', 0.066, 0.066, (pen, w) => {
  const c = w / 2;
  pen.fillStyle = '#ECE6D4';
  pen.fillRect(-1, -1, w + 2, w + 2);
  for (let k = 0; k < 10; k += 1) {
    const a = 0.75 - k * 0.5;
    text(pen, String((k + 1) % 10), c + Math.sin(a) * c * 0.66, c - Math.cos(a) * c * 0.66, { font: `700 ${Math.round(c * 0.24)}px ${FACE}`, color: INK, align: 'center', base: 'middle' });
  }
  aged(pen, w, w, 3, 0.7);
});
export const phoneNumber = (book) => book.ask('number', 0.03, 0.03, (pen, w) => {
  pen.fillStyle = '#F2ECD8';
  pen.fillRect(-1, -1, w + 2, w + 2);
  text(pen, 'POLICE', w / 2, w * 0.32, { font: `700 ${Math.round(w * 0.17)}px ${FACE}`, color: '#1E3F74', align: 'center', base: 'middle' });
  text(pen, 'TELEPHONE', w / 2, w * 0.52, { font: `700 ${Math.round(w * 0.13)}px ${FACE}`, color: '#1E3F74', align: 'center', base: 'middle' });
  text(pen, 'FREE', w / 2, w * 0.72, { font: `700 ${Math.round(w * 0.14)}px ${FACE}`, color: '#8E1C14', align: 'center', base: 'middle' });
});
export const circuit = (book, seed) => book.ask(`circuit:${seed}`, 0.08, 0.06, (pen, w, h) => {
  pen.fillStyle = seed % 2 ? '#1C4A30' : '#5A3E1E';
  pen.fillRect(-1, -1, w + 2, h + 2);
  pen.strokeStyle = '#D9A850';
  pen.fillStyle = '#E8C070';
  pen.lineWidth = 1.6;
  for (let i = 0; i < 26; i += 1) {
    let [x, y] = [Math.round(hash(seed + i * 3.3) * 18) * (w / 18), Math.round(hash(seed * 2 + i * 5.1) * 13) * (h / 13)];
    disc(pen, x, y, 2.6);
    pen.beginPath();
    pen.moveTo(x, y);
    for (let k = 0; k < 4; k += 1) {
      const l = (1 + Math.floor(hash(i * 7 + k * 1.7 + seed) * 4)) * (w / 18);
      const a = Math.floor(hash(i * 3 + k * 2.3 + seed) * 8) * (Math.PI / 4);
      x += Math.cos(a) * l; y += Math.sin(a) * l;
      pen.lineTo(x, y);
    }
    pen.stroke();
    disc(pen, x, y, 2.6);
  }
}, 1700);
export const ruler = (book) => book.ask('ruler', 0.3, 0.012, (pen, w, h) => {
  pen.fillStyle = '#E2C27C';
  pen.fillRect(-1, -1, w + 2, h + 2);
  pen.fillStyle = INK;
  for (let k = 0; k <= 60; k += 1) pen.fillRect(4 + ((w - 8) * k) / 60 - 0.6, 0, 1.4, h * (k % 10 ? (k % 5 ? 0.3 : 0.45) : 0.6));
}, 2400);

///////////////
// Under the glass
///////////////

// A tile of what lies under the panels' glass: in its red the cast tracery, rings and the bars between
// them; in its green roots of coral branching, softer; in its blue the scratches on the glass's face.
export function works() {
  const N = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = N;
  canvas.height = N;
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, N, N);
  pen.globalCompositeOperation = 'lighter';
  pen.lineCap = 'round';
  const tiled = (x, y, r, draw) => {
    for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) {
      if (x + dx + r < 0 || x + dx - r > N || y + dy + r < 0 || y + dy - r > N) continue;
      pen.save();
      pen.translate(x + dx, y + dy);
      draw();
      pen.restore();
    }
  };
  // Roots: a trunk that forks and forks again, each drawn soft then hard.
  const branch = (x, y, a, wide, depth, seed) => {
    const lines = [];
    const grow = (px, py, dir, w, left, s) => {
      const pts = [[px, py]];
      for (let k = 0; k < 6; k += 1) { dir += (hash(s + k * 3.1) - 0.5) * 0.7; px += Math.cos(dir) * w * 2.4; py += Math.sin(dir) * w * 2.4; pts.push([px, py]); }
      lines.push([pts, w]);
      if (left > 0) for (const t of [-1, 1]) grow(px, py, dir + t * (0.35 + 0.4 * hash(s * 1.7 + t)), w * 0.66, left - 1, s * 1.9 + t * 3.3);
    };
    grow(0, 0, a, wide, depth, seed);
    tiled(x, y, 620, () => {
      for (const [grown, ink] of [[1.7, 'rgba(0,70,0,1)'], [1, 'rgba(0,185,0,1)']]) {
        pen.globalCompositeOperation = 'lighten';
        for (const [pts, w] of lines) {
          pen.strokeStyle = ink;
          pen.lineWidth = w * grown;
          pen.beginPath();
          pts.forEach(([u, v], k) => (k ? pen.lineTo(u, v) : pen.moveTo(u, v)));
          pen.stroke();
        }
      }
      pen.globalCompositeOperation = 'lighter';
    });
  };
  branch(120, 160, 0.5, 34, 4, 3.1);
  branch(760, 820, 3.6, 30, 4, 8.7);
  branch(620, 240, 2.1, 22, 3, 5.3);
  // The tracery.
  pen.globalCompositeOperation = 'lighten';
  const arc = (r, wide, a0 = 0, a1 = TAU) => { pen.lineWidth = wide; pen.beginPath(); pen.arc(0, 0, r, a0, a1); pen.stroke(); };
  pen.strokeStyle = '#FF0000';
  pen.fillStyle = '#FF0000';
  const RINGS = [[300, 330, 210], [800, 210, 130], [780, 700, 230], [260, 800, 150], [540, 560, 78], [1010, 470, 88], [40, 560, 92], [520, 980, 96]];
  RINGS.forEach(([x, y, r], i) => tiled(x, y, r + 60, () => {
    arc(r, 13);
    arc(r * 0.84, 5);
    const n = 3 + (i % 4);
    for (let k = 0; k < n; k += 1) {
      const a = i * 1.7 + (k / n) * TAU + 0.5 * hash(i * 3 + k);
      const [d, s] = [r * (0.46 + 0.16 * hash(k + i * 5)), r * (0.13 + 0.12 * hash(k * 3 + i))];
      pen.save();
      pen.translate(Math.cos(a) * d, Math.sin(a) * d);
      arc(s, 8);
      if (k % 2) { pen.beginPath(); pen.arc(0, 0, s * 0.4, 0, TAU); pen.fill(); }
      pen.restore();
      pen.lineWidth = 6;
      pen.beginPath();
      pen.moveTo(Math.cos(a) * (d + s), Math.sin(a) * (d + s));
      pen.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      pen.stroke();
    }
  }));
  RINGS.forEach(([x, y, r], i) => {
    const [u, v, s] = RINGS[(i + 1) % RINGS.length];
    const l = Math.hypot(u - x, v - y);
    tiled(x, y, l + 40, () => { pen.lineWidth = 8; pen.beginPath(); pen.moveTo(((u - x) / l) * r, ((v - y) / l) * r); pen.lineTo(((u - x) / l) * (l - s), ((v - y) / l) * (l - s)); pen.stroke(); });
  });
  // Scratches.
  pen.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 420; i += 1) {
    const [x, y, a, l] = [hash(i * 3.7) * N, hash(i * 7.9) * N, hash(i * 1.9) * 0.9 + (i % 3) * 1.1, 14 + 90 * hash(i * 5.1) ** 2];
    tiled(x, y, l, () => {
      pen.strokeStyle = `rgba(0,0,255,${0.25 + 0.6 * hash(i * 2.3)})`;
      pen.lineWidth = 0.7 + hash(i * 9.7);
      pen.beginPath();
      pen.arc(-Math.sin(a) * 200, Math.cos(a) * 200, 200, a - Math.PI / 2, a - Math.PI / 2 + l / 200);
      pen.stroke();
    });
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// The shade a panel's own load throws on its glass: 'round' [x, z, r] and 'flat' outlines, on the
// panel's place [x0, z0, wide, tall].
export function cover(round, flat, [x0, z0, wide, tall]) {
  const [w, h] = [512, Math.round((512 * tall) / wide)];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const pen = canvas.getContext('2d');
  const k = w / wide;
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'lighten';
  for (const p of flat) {
    pen.save();
    pen.shadowColor = '#FFFFFF';
    pen.shadowBlur = 9;
    pen.shadowOffsetY = -1;
    pen.fillStyle = '#FFFFFF';
    pen.beginPath();
    p.forEach(([x, z], i) => pen[i ? 'lineTo' : 'moveTo']((x - x0) * k, (z - z0) * k));
    pen.closePath();
    pen.fill();
    pen.restore();
  }
  for (const [x, z, r] of round) {
    const g = pen.createRadialGradient((x - x0) * k, (z - z0) * k, r * k * 0.55, (x - x0) * k, (z - z0) * k, r * k * 1.35);
    g.addColorStop(0, 'rgb(225,225,225)');
    g.addColorStop(1, 'rgb(0,0,0)');
    pen.fillStyle = g;
    pen.fillRect((x - x0 - r * 1.4) * k, (z - z0 - r * 1.4) * k, r * 2.8 * k, r * 2.8 * k);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}
