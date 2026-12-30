// What the modelled decks' live displays are drawn with: a frame in the room to stand one in, and the
// marks, readouts and pictures their faces are made of. The faces themselves are each deck's own.
import { THREE, fitFont, text } from '../../../storyboard/rig.js';
import { unit, bars, screenFrame, FACE, SCREEN as INK } from './kit.js';

const TAU = Math.PI * 2;

// A frame in the room: an origin, a yaw (0 leaves +z as +z) and a tilt about the turned x (less
// than 0 leans the +z face up), the point at local [x, y, z] and its three axes.
export function frame(origin, yaw = 0, tilt = 0) {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const [st, ct] = [Math.sin(tilt), Math.cos(tilt)];
  const u = [c, 0, -s];
  const v = [s * st, ct, c * st];
  const w = [s * ct, -st, c * ct];
  const at = (x, y, z) => [0, 1, 2].map((d) => origin[d] + x * u[d] + y * v[d] + z * w[d]);
  return { origin, yaw, tilt, u, v, w, at };
}

// A group that stands where frame f does, for the displays drawn on it.
export function holder(parent, f) {
  const g = new THREE.Group();
  g.position.set(...f.origin);
  g.rotation.set(f.tilt, f.yaw, 0, 'YXZ');
  parent.add(g);
  return g;
}

// Redraw a sign's canvas with `draw`.
export function redraw(sign, draw) {
  const map = sign?.material?.map;
  if (!map?.image?.getContext) return;
  draw(map.image.getContext('2d'), map.image.width, map.image.height);
  map.needsUpdate = true;
}

export const ink = (h, k, weight = 600) => `${weight} ${Math.round(h * k)}px ${FACE}`;

// Rings round a mark, contacts on them: a plot.
export function rings(pen, cx, cy, r, contacts = []) {
  pen.strokeStyle = '#1F5662';
  pen.lineWidth = Math.max(1.5, r * 0.025);
  for (const k of [1, 0.66, 0.33]) {
    pen.beginPath();
    pen.arc(cx, cy, r * k, 0, TAU);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(cx - r, cy);
  pen.lineTo(cx + r, cy);
  pen.moveTo(cx, cy - r);
  pen.lineTo(cx, cy + r);
  pen.stroke();
  pen.fillStyle = INK.cyan;
  pen.beginPath();
  pen.moveTo(cx, cy - r * 0.1);
  pen.lineTo(cx + r * 0.07, cy + r * 0.08);
  pen.lineTo(cx - r * 0.07, cy + r * 0.08);
  pen.fill();
  for (const [a, k, color] of contacts) {
    pen.fillStyle = color;
    pen.fillRect(cx + Math.cos(a) * r * k - r * 0.04, cy + Math.sin(a) * r * k - r * 0.04, r * 0.08, r * 0.08);
  }
}

// Lines of a readout: [label, value, colour], from y down.
export function readout(pen, x, y, w, h, lines, size = 0.075) {
  lines.forEach(([label, value, color], i) => {
    const at = y + i * h * size * 1.65;
    text(pen, label, x, at, { font: ink(h, size), color: INK.dim, base: 'middle', track: '2px' });
    text(pen, value, x + w, at, { font: ink(h, size), color: color ?? INK.caption, align: 'right', base: 'middle', track: '2px' });
  });
}

// Words at (x, y), as large as fits `fit` across, no more than `size` high.
export function fittedText(pen, words, x, y, fit, size, color = '#CBEEFF', align = 'left') {
  const font = fitFont(pen, words, fit, Math.max(8, Math.round(size)), FACE, 700, 0.6);
  text(pen, words, x, y, { font, color, align, base: 'middle', track: '0.6px' });
}

const BANK_BLUE = '#6BBDEB';
function instruments(pen, w, h, name) {
  const bg = pen.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#111F36');
  bg.addColorStop(1, '#061122');
  pen.fillStyle = bg;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#25435A';
  pen.lineWidth = 1.2;
  pen.strokeRect(w * 0.024, h * 0.035, w * 0.952, h * 0.930);
  fittedText(pen, name, w * 0.051, h * 0.095, w * 0.64, h * 0.058);
  fittedText(pen, 'MCRN / F05', w * 0.949, h * 0.095, w * 0.24, h * 0.045, BANK_BLUE, 'right');
}

// The hull cameras on one glass: the site ahead, large, and the three to port, below and to
// starboard under it, each left clear for its picture.
export function hullCameras(pen, w, h) {
  instruments(pen, w, h, 'SYSTEM OPS');
  const wide = w * 0.75;
  pen.clearRect(w * 0.049, h * 0.177, wide - 2, h * 0.48);
  pen.strokeStyle = '#81C7F1';
  pen.lineWidth = 1;
  pen.strokeRect(w * 0.049, h * 0.177, wide - 2, h * 0.48);
  fittedText(pen, 'SITE FEED', w * 0.049 + wide * 0.047, h * 0.225, wide * 0.84, h * 0.042);
  pen.lineWidth = Math.max(1, w * 0.003);
  pen.strokeStyle = '#15232E';
  pen.strokeRect(w * 0.208, h * 0.248, w * 0.384, h * 0.294);
  pen.strokeStyle = '#B4E8FF';
  pen.strokeRect(w * 0.21, h * 0.25, w * 0.38, h * 0.29);
  fittedText(pen, 'ZOOM 5X', w * 0.067, h * 0.62, w * 0.25, h * 0.045);
  for (let i = 0; i < 3; i += 1) {
    const x = w * (0.056 + i * 0.298);
    pen.clearRect(x, h * 0.73, w * 0.27, h * 0.18);
    pen.strokeStyle = '#6BABC8';
    pen.strokeRect(x, h * 0.73, w * 0.27, h * 0.18);
  }
  ['EXT. HULL CAM', '22 MHz', 'AUTO GAIN', 'LANDING'].forEach((words, i) => {
    fittedText(pen, words, w * 0.93, h * (0.25 + i * 0.09), w * 0.115, h * 0.048, BANK_BLUE, 'right');
  });
}

// One line of words across the middle of a face, as large as fits.
export function caption(pen, words, w, y, size, color = '#D3EEF4') {
  const font = fitFont(pen, words, w * 0.86, Math.round(size), FACE, 700, 0);
  text(pen, words, w / 2, y, { font, color, align: 'center', base: 'middle' });
}

// A machine's own checks: its name, six readings as bars, and what it found, green once `on`.
export const readings = (title, sub, on = false) => (pen, w, h) => {
  screenFrame(pen, w, h);
  caption(pen, title, w, h * 0.12, h * 0.065);
  pen.fillStyle = '#155266';
  pen.fillRect(w * 0.07, h * 0.21, w * 0.86, h * 0.008);
  const values = on ? [0.86, 0.69, 0.94, 0.79, 0.60, 0.90] : [0.65, 0.78, 0.58, 0.83, 0.40, 0.66];
  bars(pen, w * 0.32, h * 0.28, w * 0.56, h * 0.52, values, on ? '#76DD92' : '#61B4C7');
  values.forEach((v, i) => text(pen, String(Math.round(v * 100)).padStart(2, '0') + '%', w * 0.10, h * (0.306 + i * 0.087), {
    font: `600 ${Math.round(Math.min(h * 0.056, w * 0.1))}px ${FACE}`, color: '#9DC1C8', base: 'middle',
  }));
  caption(pen, sub, w, h * 0.90, h * 0.061, on ? '#ACF7AE' : '#8BBBC3');
};
