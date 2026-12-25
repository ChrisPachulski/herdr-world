// What the books are printed with: one sheet of letters in eight faces and eighty binders' tools, one
// tile of leather's, cloth's and paper's own grain, and for each lot of books its pages of numbers:
// how each is bound (six texels a book), its lettering (eight lines a book, each a run of cells) and
// the cells. The shader (shader.js) reads a back off them, so a book costs numbers and no picture.
import { THREE } from '../../../../storyboard/rig.js';
import { LETTERS, CODE, WIDTHS, FACES, EM, TOOLS, BOUND, backOf, packed } from './look.js';
import { gallifreyan } from '../kit.js';
import { plain as LOW } from '../worn.js';
import { chance } from './titles.js';

const TAU = Math.PI * 2;
export const CELL = 64;                               // a letter's square on the sheet, and its em, left edge and foot in it
export const SET = { em: 46, x: 8, y: 45, across: 32, wide: 2048, tools: 128 };
const ROWS = Math.ceil((LETTERS.length * FACES) / SET.across);
export const SHEET = [SET.wide, ROWS * CELL + Math.ceil(TOOLS / 16) * SET.tools];
export const TOOLS_AT = ROWS * CELL;

const FACE = [
  ['600', 'Georgia, "Times New Roman", serif'],
  ['400', '"Hoefler Text", Baskerville, "Book Antiqua", Garamond, Georgia, serif'],
  ['italic 400', 'Georgia, "Times New Roman", serif'],
  ['600', '"Gill Sans", "Trebuchet MS", "Segoe UI", sans-serif'],
  ['700', 'Didot, "Bodoni 72", "Bodoni MT", Georgia, serif'],
  ['400', '"Snell Roundhand", "Apple Chancery", "Segoe Script", "Brush Script MT", cursive'],
  ['600', '"American Typewriter", "Courier New", monospace'],
  ['700', '"Avenir Next Condensed", "Arial Narrow", Impact, sans-serif'],
];

function canvas(w, h) {
  if (typeof globalThis.document?.createElement !== 'function') return null;
  const made = document.createElement('canvas');
  made.width = w;
  made.height = h;
  const pen = made.getContext?.('2d');
  return pen?.getImageData ? { made, pen } : null;
}

///////////////
// The binder's tools
///////////////

// Eighty of them, each in a square from -1 to 1: flowers and leaves, stars and moons, the ship's own
// writing in rings, and small things of every kind.
function tool(pen, k) {
  const fill = (draw) => { pen.beginPath(); draw(); pen.fill(); };
  const line = (draw, w = 0.07) => { pen.lineWidth = w; pen.beginPath(); draw(); pen.stroke(); };
  const disc = (x, y, r) => fill(() => pen.arc(x, y, r, 0, TAU));
  const ring = (x, y, r, w = 0.06) => line(() => pen.arc(x, y, r, 0, TAU), w);
  const petals = (n, r0, r1, w, turn = 0) => { for (let i = 0; i < n; i += 1) { pen.save(); pen.rotate(turn + (i / n) * TAU); fill(() => pen.ellipse(0, -(r0 + r1) / 2, w, (r1 - r0) / 2, 0, 0, TAU)); pen.restore(); } };
  const star = (n, r0, r1, turn = 0) => fill(() => { for (let i = 0; i < n * 2; i += 1) { const a = turn + (i / (n * 2)) * TAU, r = i % 2 ? r0 : r1; pen.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } });
  const poly = (...points) => fill(() => points.forEach(([x, y]) => pen.lineTo(x, y)));
  const curl = (s) => line(() => { for (let i = 0; i <= 30; i += 1) { const a = i * 0.26, r = 0.08 + i * 0.019; pen.lineTo(s * (0.38 + Math.cos(a) * r), Math.sin(a) * r); } }, 0.07);
  const box = (x, y, w, h) => pen.fillRect(x, y, w, h);
  const dark = () => { pen.fillStyle = pen.strokeStyle = '#000000'; };      // what a tool cuts away of itself
  const light = () => { pen.fillStyle = pen.strokeStyle = '#FFFFFF'; };
  if (k < 14) {                                       // flowers and stars, by count of petal and point
    const n = 4 + (k % 7);
    if (k < 7) { petals(n, 0.2, 0.86, 0.16 - n * 0.006); disc(0, 0, 0.13); if (k % 2) petals(n, 0.42, 0.7, 0.05, Math.PI / n); } else { star(n, 0.34, 0.86); if (k % 2) ring(0, 0, 0.94, 0.04); }
    return;
  }
  if (k < 34) {                                       // sprays and lozenges
    const n = k - 26;
    if (n < 4) { line(() => { pen.moveTo(0, 0.9); pen.quadraticCurveTo(0.1, 0, 0, -0.8); }, 0.05); for (let i = 0; i < 3 + n; i += 1) for (const s of [-1, 1]) { pen.save(); pen.translate(0, 0.7 - i * (1.3 / (3 + n))); pen.rotate(s * (0.9 + n * 0.08)); fill(() => pen.ellipse(0, -0.28, 0.09 + n * 0.015, 0.27, 0, 0, TAU)); pen.restore(); } disc(0, -0.84, 0.09); return; }
    for (const s of [-1, 1]) curl(s); poly([0, -0.8], [0.18 + n * 0.02, 0], [0, 0.8], [-0.18 - n * 0.02, 0]); if (n % 2) { disc(0.8, 0.5, 0.07); disc(-0.8, 0.5, 0.07); disc(0.8, -0.5, 0.07); disc(-0.8, -0.5, 0.07); }
    return;
  }
  const things = [
    () => { fill(() => { pen.arc(0, 0, 0.8, 0.6, TAU - 0.6); pen.arc(0.32, 0, 0.62, TAU - 0.95, 0.95, true); }); },      // a crescent
    () => { disc(-0.35, 0.35, 0.3); for (let i = 0; i < 5; i += 1) line(() => { pen.moveTo(-0.2 + i * 0.05, 0.1 - i * 0.02); pen.lineTo(0.4 + i * 0.12, -0.9 + i * 0.2); }, 0.05); },      // a comet
    () => { ring(0, -0.55, 0.2, 0.09); line(() => { pen.moveTo(0, -0.35); pen.lineTo(0, 0.75); pen.moveTo(-0.32, -0.12); pen.lineTo(0.32, -0.12); }, 0.11); line(() => pen.arc(0, 0.2, 0.6, 0.3, Math.PI - 0.3), 0.1); },      // an anchor
    () => { ring(0, -0.5, 0.32, 0.12); line(() => { pen.moveTo(0, -0.18); pen.lineTo(0, 0.9); }, 0.13); box(0, 0.5, 0.3, 0.12); box(0, 0.74, 0.24, 0.12); },      // a key
    () => { poly([-0.5, -0.85], [0.5, -0.85], [0.06, 0], [0.5, 0.85], [-0.5, 0.85], [-0.06, 0]); box(-0.62, -0.95, 1.24, 0.12); box(-0.62, 0.83, 1.24, 0.12); },      // an hourglass
    () => { for (let i = 0; i < 9; i += 1) { pen.save(); pen.rotate((i / 9) * TAU); box(-0.11, -0.92, 0.22, 0.3); pen.restore(); } ring(0, 0, 0.52, 0.28); },      // a wheel with teeth
    () => { fill(() => { pen.moveTo(0, -0.8); pen.bezierCurveTo(0.6, -0.7, 0.45, 0.2, 0.8, 0.5); pen.lineTo(-0.8, 0.5); pen.bezierCurveTo(-0.45, 0.2, -0.6, -0.7, 0, -0.8); }); disc(0, 0.68, 0.16); },      // a bell
    () => { fill(() => { pen.moveTo(-0.85, 0); pen.quadraticCurveTo(0, -0.7, 0.5, 0); pen.lineTo(0.9, -0.4); pen.lineTo(0.9, 0.4); pen.lineTo(0.5, 0); pen.quadraticCurveTo(0, 0.7, -0.85, 0); }); },      // a fish
    () => { fill(() => { pen.moveTo(0, -0.95); pen.bezierCurveTo(0.75, -0.1, 0.6, 0.85, 0, 0.85); pen.bezierCurveTo(-0.6, 0.85, -0.6, 0.1, -0.2, -0.2); pen.bezierCurveTo(-0.15, 0, 0.1, -0.3, 0, -0.95); }); },      // a flame
    () => { fill(() => { pen.moveTo(0, 0.8); pen.bezierCurveTo(-1.3, -0.2, -0.6, -1, 0, -0.4); pen.bezierCurveTo(0.6, -1, 1.3, -0.2, 0, 0.8); }); },      // a heart
    () => { poly([-0.8, 0.5], [-0.8, -0.5], [-0.4, 0], [0, -0.75], [0.4, 0], [0.8, -0.5], [0.8, 0.5]); box(-0.8, 0.6, 1.6, 0.16); disc(0, -0.85, 0.1); },      // a crown
    () => { fill(() => pen.arc(0, -0.2, 0.62, 0, TAU)); box(-0.34, 0.2, 0.68, 0.55); dark(); disc(-0.24, -0.2, 0.16); disc(0.24, -0.2, 0.16); box(-0.12, 0.45, 0.06, 0.3); box(0.06, 0.45, 0.06, 0.3); light(); },      // a skull
    () => { box(-0.16, -0.25, 0.32, 0.95); fill(() => pen.ellipse(0, -0.55, 0.12, 0.26, 0, 0, TAU)); box(-0.5, 0.66, 1, 0.14); },      // a candle
    () => { fill(() => pen.ellipse(0, 0.15, 0.55, 0.45, 0, 0, TAU)); line(() => pen.arc(-0.62, 0.1, 0.25, 0, TAU), 0.09); line(() => { pen.moveTo(0.45, 0.2); pen.quadraticCurveTo(0.75, 0.1, 0.85, -0.3); }, 0.14); box(-0.3, -0.42, 0.6, 0.09); disc(0, -0.52, 0.1); },      // a teapot
    () => { for (const a of [0, TAU / 6, TAU / 3]) line(() => pen.ellipse(0, 0, 0.88, 0.32, a, 0, TAU), 0.06); disc(0, 0, 0.14); },      // an atom
    () => { line(() => { for (let i = 0; i < 90; i += 1) { const a = i * 0.2, r = i * 0.0098; pen.lineTo(Math.cos(a) * r, Math.sin(a) * r); } }, 0.08); },      // a spiral
    () => { box(-0.46, -0.62, 0.92, 1.5); box(-0.3, -0.78, 0.6, 0.16); box(-0.07, -0.95, 0.14, 0.17); dark(); for (const x of [-0.36, 0.04]) for (const y of [-0.42, -0.1, 0.2, 0.52]) box(x, y, 0.32, 0.24); light(); box(-0.56, 0.82, 1.12, 0.1); },      // a certain box
    () => { line(() => { pen.moveTo(-0.9, 0); pen.quadraticCurveTo(0, -0.85, 0.9, 0); pen.quadraticCurveTo(0, 0.85, -0.9, 0); }, 0.09); disc(0, 0, 0.28); },      // an eye
    () => { for (let i = 0; i < 6; i += 1) { pen.save(); pen.rotate((i / 6) * TAU); line(() => { pen.moveTo(0, 0); pen.lineTo(0, -0.9); pen.moveTo(-0.2, -0.75); pen.lineTo(0, -0.55); pen.lineTo(0.2, -0.75); }, 0.07); pen.restore(); } },      // a snowflake
    () => { fill(() => pen.arc(0, -0.1, 0.72, Math.PI, 0)); box(-0.18, -0.1, 0.36, 0.85); },      // a mushroom
    () => { poly([0, -0.95], [0.5, -0.2], [0.28, -0.2], [0.68, 0.45], [-0.68, 0.45], [-0.28, -0.2], [-0.5, -0.2]); box(-0.09, 0.45, 0.18, 0.4); },      // a fir
    () => { fill(() => { pen.moveTo(-0.85, 0.35); pen.lineTo(0.85, 0.35); pen.lineTo(0.55, 0.75); pen.lineTo(-0.55, 0.75); }); box(-0.04, -0.85, 0.08, 1.2); poly([0.1, -0.8], [0.75, 0.2], [0.1, 0.2]); poly([-0.1, -0.6], [-0.6, 0.2], [-0.1, 0.2]); },      // a ship
    () => { line(() => { pen.moveTo(-0.5, -0.8); pen.bezierCurveTo(-0.95, 0.3, -0.4, 0.75, 0, 0.75); pen.bezierCurveTo(0.4, 0.75, 0.95, 0.3, 0.5, -0.8); pen.moveTo(-0.6, -0.45); pen.lineTo(0.6, -0.45); }, 0.1); for (const x of [-0.24, -0.08, 0.08, 0.24]) box(x - 0.02, -0.45, 0.04, 1.15); },      // a lyre
    () => { poly([0, -0.95], [0.1, -0.7], [0.1, 0.35], [-0.1, 0.35], [-0.1, -0.7]); box(-0.4, 0.35, 0.8, 0.1); box(-0.06, 0.45, 0.12, 0.35); disc(0, 0.86, 0.1); },      // a sword
    () => { disc(0, 0, 0.4); for (let i = 0; i < 12; i += 1) { pen.save(); pen.rotate((i / 12) * TAU); poly([-0.09, -0.5], [0.09, -0.5], [0, i % 2 ? -0.75 : -0.95]); pen.restore(); } },      // a sun
    () => { box(-0.9, 0.35, 1.8, 0.14); fill(() => { pen.moveTo(-0.5, 0.35); pen.lineTo(-0.56, -0.75); pen.lineTo(0.56, -0.75); pen.lineTo(0.5, 0.35); }); },      // a hat
    () => { fill(() => pen.ellipse(0, 0.1, 0.34, 0.62, 0, 0, TAU)); fill(() => pen.ellipse(0, -0.42, 0.46, 0.24, 0, Math.PI, 0)); line(() => { pen.moveTo(0, -0.6); pen.lineTo(0, -0.88); }, 0.08); },      // an acorn
    () => { line(() => { pen.moveTo(-0.6, 0.85); pen.quadraticCurveTo(0, 0, 0.6, -0.85); }, 0.05); fill(() => { pen.moveTo(-0.35, 0.5); pen.quadraticCurveTo(-0.5, -0.5, 0.65, -0.9); pen.quadraticCurveTo(0.6, 0.2, -0.35, 0.5); }); },      // a feather
    () => { fill(() => { pen.ellipse(-0.42, -0.2, 0.4, 0.5, -0.5, 0, TAU); pen.ellipse(0.42, -0.2, 0.4, 0.5, 0.5, 0, TAU); }); fill(() => { pen.ellipse(-0.3, 0.45, 0.25, 0.32, 0.5, 0, TAU); pen.ellipse(0.3, 0.45, 0.25, 0.32, -0.5, 0, TAU); }); box(-0.05, -0.6, 0.1, 1.3); },      // a moth
    () => { fill(() => pen.ellipse(-0.15, 0.55, 0.32, 0.22, -0.3, 0, TAU)); box(0.1, -0.85, 0.09, 1.4); poly([0.19, -0.85], [0.65, -0.45], [0.55, -0.15], [0.19, -0.5]); },      // a note
    () => { ring(0, -0.72, 0.16, 0.07); poly([-0.3, -0.5], [0.3, -0.5], [0.46, -0.3], [-0.46, -0.3]); box(-0.42, 0.62, 0.84, 0.16); for (const x of [-0.42, -0.05, 0.32]) box(x, -0.3, 0.1, 0.94); fill(() => pen.ellipse(0.03, 0.3, 0.13, 0.24, 0, 0, TAU)); },      // a lantern
    () => { ring(0, 0, 0.88, 0.07); ring(0, 0, 0.76, 0.03); line(() => { pen.moveTo(0, 0); pen.lineTo(0, -0.62); pen.moveTo(0, 0); pen.lineTo(0.42, 0.2); }, 0.09); for (let i = 0; i < 12; i += 1) disc(Math.sin((i / 12) * TAU) * 0.66, Math.cos((i / 12) * TAU) * 0.66, 0.04); },      // a clock
    () => { for (const [x, y] of [[0, -0.5], [-0.45, 0.25], [0.45, 0.25]]) { ring(x, y, 0.36, 0.1); } disc(0, 0, 0.12); },      // three rings
    () => { fill(() => { pen.moveTo(0, -0.9); pen.lineTo(0.75, -0.6); pen.quadraticCurveTo(0.75, 0.5, 0, 0.9); pen.quadraticCurveTo(-0.75, 0.5, -0.75, -0.6); }); dark(); star(5, 0.16, 0.42); light(); },      // a shield
    () => { for (let i = 0; i < 3; i += 1) line(() => { for (let x = -0.9; x <= 0.9; x += 0.06) pen.lineTo(x, -0.4 + i * 0.4 + Math.sin(x * 7 + i) * 0.13); }, 0.1); },      // waves
    () => { fill(() => pen.ellipse(0, 0.15, 0.5, 0.6, 0, 0, TAU)); poly([-0.42, -0.3], [-0.5, -0.9], [-0.05, -0.45]); poly([0.42, -0.3], [0.5, -0.9], [0.05, -0.45]); dark(); disc(-0.2, 0, 0.09); disc(0.2, 0, 0.09); light(); },      // a cat
    () => { ring(0, 0, 0.85, 0.05); for (let i = 0; i < 8; i += 1) { pen.save(); pen.rotate((i / 8) * TAU); poly([0, i % 2 ? -0.55 : -0.95], [0.1, -0.12], [-0.1, -0.12]); pen.restore(); } },      // a compass rose
    () => { line(() => { pen.moveTo(-0.85, 0.7); pen.lineTo(0.7, -0.75); }, 0.13); ring(-0.05, -0.05, 0.05, 0.05); poly([0.55, -0.9], [0.9, -0.55], [0.6, -0.5]); line(() => pen.arc(0.2, -0.3, 0.25, 2.6, 5.2), 0.05); },      // a wand, or a tool like one
    () => { for (const s of [-1, 1]) line(() => { for (let y = -0.9; y <= 0.9; y += 0.06) pen.lineTo(s * Math.sin(y * 4) * 0.4, y); }, 0.09); for (let y = -0.7; y < 0.8; y += 0.26) line(() => { pen.moveTo(-Math.sin(y * 4) * 0.4, y); pen.lineTo(Math.sin(y * 4) * 0.4, y); }, 0.05); },      // a twisted ladder
    () => { for (const s of [-1, 1]) { pen.save(); pen.scale(s, 1); fill(() => { pen.moveTo(0, 0.6); pen.quadraticCurveTo(0.2, -0.4, 0.92, -0.62); pen.quadraticCurveTo(0.75, 0.35, 0, 0.6); }); pen.restore(); } disc(0, 0.7, 0.1); },      // a pair of wings
    () => { box(-0.75, -0.55, 1.5, 1.1); dark(); line(() => { pen.moveTo(-0.75, -0.5); pen.lineTo(0, 0.12); pen.lineTo(0.75, -0.5); }, 0.09); light(); },      // a letter
    () => { ring(0, 0, 0.6, 0.24); line(() => pen.ellipse(0, 0, 0.98, 0.26, -0.35, 0, TAU), 0.08); },      // a ringed world
    () => { poly([-0.8, 0.8], [0, -0.9], [0.8, 0.8]); dark(); poly([-0.36, 0.52], [0, -0.28], [0.36, 0.52]); light(); disc(0, 0.25, 0.1); },      // a pyramid
    () => { fill(() => pen.ellipse(0, 0, 0.42, 0.72, 0.4, 0, TAU)); for (let i = -2; i <= 2; i += 1) { pen.save(); pen.rotate(0.4); line(() => { pen.moveTo(-0.8, i * 0.24); pen.lineTo(0.8, i * 0.24); }, 0.05); pen.restore(); } },      // a beetle
    () => { for (let i = 0; i < 4; i += 1) { pen.save(); pen.rotate((i / 4) * TAU + 0.785); poly([0, -0.12], [0.3, -0.5], [0, -0.92], [-0.3, -0.5]); pen.restore(); } disc(0, 0, 0.12); },      // four lozenges
    () => { for (let i = 0; i < 5; i += 1) disc(0, -0.76 + i * 0.38, 0.16 - Math.abs(i - 2) * 0.03); for (const s of [-1, 1]) for (let i = 0; i < 3; i += 1) disc(s * (0.3 + i * 0.24), 0, 0.1 - i * 0.02); },      // a cross of dots
  ];
  things[(k - 34) % things.length]();
}

let sheet = null;
// The sheet itself: light where the letter is. Null where nothing is drawn.
export function sorts() {
  if (sheet !== null) return sheet || null;
  const shrink = LOW ? 0.5 : 1;
  const got = canvas(SHEET[0] * shrink, SHEET[1] * shrink);
  if (!got) { sheet = false; return null; }
  const { made, pen } = got;
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, made.width, made.height);
  pen.scale(shrink, shrink);
  pen.fillStyle = pen.strokeStyle = '#FFFFFF';
  pen.textBaseline = 'alphabetic';
  FACE.forEach(([weight, family], f) => {
    const size = f === 5 ? SET.em * 1.16 : f === 7 || f === 3 ? SET.em * 1.04 : SET.em;
    pen.font = weight + ' ' + size + 'px ' + family;
    [...LETTERS].forEach((letter, i) => {
      const k = f * LETTERS.length + i;
      const w = pen.measureText(letter).width;
      const least = SET.em * EM * 1.04;
      WIDTHS[f][i] = Math.max(least, Math.min(w, 1.12 * SET.em)) / SET.em;
      const [x, y] = [(k % SET.across) * CELL, Math.floor(k / SET.across) * CELL];
      pen.save();
      pen.beginPath();
      pen.rect(x + 1, y + 1, CELL - 2, CELL - 2);
      pen.clip();
      pen.fillText(letter, x + SET.x + Math.max(0, least - w) / 2, y + SET.y, 1.12 * SET.em);
      pen.restore();
    });
  });
  for (let k = 0; k < TOOLS; k += 1) {
    pen.save();
    pen.translate((k % 16) * SET.tools + SET.tools / 2, TOOLS_AT + Math.floor(k / 16) * SET.tools + SET.tools / 2);
    pen.beginPath();
    pen.rect(-62, -62, 124, 124);
    pen.clip();
    pen.scale(56, 56);
    pen.lineCap = 'round';
    // The ship's own writing sets its strokes no thinner than one unit: drawn at the sheet's size instead.
    if (k >= 14 && k < 26) { pen.scale(1 / 56, 1 / 56); gallifreyan(pen, 0, 0, 52, '#FFFFFF', k * 3 + 1); } else tool(pen, k);
    pen.fillStyle = pen.strokeStyle = '#FFFFFF';
    pen.restore();
  }
  sheet = new THREE.CanvasTexture(made);
  sheet.format = THREE.RedFormat;
  sheet.colorSpace = THREE.NoColorSpace;
  sheet.flipY = false;
  sheet.anisotropy = LOW ? 1 : 8;
  return sheet;
}

let tile = null;
// Leather, cloth and paper by the tile: red its pores, green its blotches, blue the weave, alpha its scratches.
export function grain() {
  if (tile) return tile;
  const N = LOW ? 128 : 512;
  const data = new Uint8Array(N * N * 4);
  const lattice = (cells, seed) => {
    const at = Array.from({ length: cells * cells }, (_, k) => chance(k, seed));
    return (x, y) => {
      const [u, v] = [(x / N) * cells, (y / N) * cells];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const [a, b] = [u - i, v - j].map((t) => t * t * (3 - 2 * t));
      const get = (p, q) => at[(p % cells) + (q % cells) * cells];
      return (get(i, j) * (1 - a) + get(i + 1, j) * a) * (1 - b) + (get(i, j + 1) * (1 - a) + get(i + 1, j + 1) * a) * b;
    };
  };
  const [fine, pore, blot, blot2, blot3, streak] = [lattice(128, 1), lattice(64, 2), lattice(5, 3), lattice(11, 4), lattice(29, 5), lattice(37, 6)];
  for (let y = 0; y < N; y += 1) {
    for (let x = 0; x < N; x += 1) {
      const k = (y * N + x) * 4;
      const w = (N / 64);
      const weave = Math.abs(Math.sin((x / w) * Math.PI)) * ((Math.floor(x / w) + Math.floor(y / w)) % 2 ? 1 : 0.55) * (0.8 + 0.2 * fine(x, y)) * (0.6 + 0.4 * Math.abs(Math.sin((y / w) * Math.PI)));
      data[k] = 255 * Math.min(1, 0.5 * fine(x, y) + 0.5 * pore(x, y));
      data[k + 1] = 255 * Math.min(1, 0.5 * blot(x, y) + 0.3 * blot2(x, y) + 0.2 * blot3(x, y));
      data[k + 2] = 255 * weave;
      const s = Math.abs(streak(x + y * 0.35, y * 0.12 + x * 0.04) - 0.5);
      data[k + 3] = 255 * Math.max(0, 1 - s * 26) * (blot2(y, x) > 0.5 ? 1 : 0.25);
    }
  }
  tile = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  tile.magFilter = THREE.LinearFilter;
  tile.minFilter = THREE.LinearMipmapLinearFilter;
  tile.generateMipmaps = true;
  tile.anisotropy = LOW ? 1 : 4;
  tile.needsUpdate = true;
  return tile;
}

///////////////
// A lot of books' numbers
///////////////

const ROW = 256;                                      // books to a row of either table
export const TEXELS = 6, LINES = 8;
const PER = 104;                                      // cells of lettering kept for each book, on the average

const table = (data, w, h, type) => {
  const made = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, type);
  made.magFilter = made.minFilter = THREE.NearestFilter;
  made.generateMipmaps = false;
  made.needsUpdate = true;
  return made;
};

// The tables for up to 'most' books. put(one, place) enters a book and gives its slot; letter(slot)
// sets its words, at once or whenever its turn comes; sent() sends up what was set since.
export function tables(most) {
  const rows = Math.max(1, Math.ceil(most / ROW));
  const cellRows = Math.max(1, Math.ceil((most * PER) / 4096) + 1);
  const about = new Float32Array(rows * ROW * TEXELS * 4);
  const lines = new Float32Array(rows * ROW * LINES * 4);
  const cells = new Uint8Array(cellRows * 4096 * 4);
  const own = [];
  const made = { about: null, lines: null, cells: null };
  let next = 1, sentTo = 1;
  const touched = new Set(), up = new Set();
  // 'text' as cells, each telling the one or two letters over it and how far into them it begins.
  const run = (text, face, gap) => {
    const widths = WIDTHS[face];
    let long = 0;
    const codes = [];
    for (const c of text) { const code = CODE.get(c) ?? 0; codes.push(code); long += widths[code] + gap; }
    const count = Math.min(255, Math.ceil(long / EM - 1e-4));
    if ((next + count) * 4 > cells.length) return null;
    const from = next;
    next += count;
    let x = (count * EM - long + gap) / 2;
    for (const code of codes) {
      const w = widths[code] + gap;
      if (code) {
        const [a, b] = [Math.max(0, Math.floor(x / EM + 1e-6)), Math.min(count - 1, Math.floor((x + w) / EM - 1e-6))];
        for (let c = a; c <= b; c += 1) {
          const k = (from + c) * 4 + (cells[(from + c) * 4] ? 2 : 0);
          cells[k] = code + 1;
          cells[k + 1] = Math.max(0, Math.min(255, Math.round((c * EM - x + 0.35) * 150)));
        }
      }
      x += w;
    }
    return { from, count };
  };
  return {
    own,
    put(one, { x = 0, y = 0, angle = 0, pages = false } = {}) {
      const slot = own.length;
      own.push(one);
      const flags = (pages ? 1 : 0) + (one.slip ? 2 : 0) + (one.ribbon ? 4 : 0) + 8 * one.bands;
      about.set([
        one.w, one.h, one.front, flags + one.bulge,
        packed(one.a), packed(one.b), packed(one.foil), one.seed,
        one.fresh, one.kind + 16 * one.rule + 128 * one.tool + 16384 * one.metal, one.faded, one.deep,
        0, 0, 0, 0,
        x, y, Math.cos(angle), Math.sin(angle),
        packed(one.top), packed(one.ribbon ?? one.slip?.color ?? [0, 0, 0]), one.slip?.x ?? 0, one.slip?.up ?? 0,
      ], slot * TEXELS * 4);
      return slot;
    },
    letter(slot) {
      const one = own[slot];
      if (!one || one.set_) return;
      one.set_ = true;
      const { lines: said, label, second } = backOf(one);
      about.set([...label, ...second], (slot * TEXELS + 3) * 4);
      let k = 0;
      for (const { text, face, size, x, y, turn, ink, gap } of said) {
        if (k === LINES) break;
        const got = run(text, face, gap);
        if (!got) break;
        const step = Math.max(1, Math.min(255, Math.round(size / 0.000125)));
        lines.set([x, y, got.from, step + 256 * (got.count + 256 * (turn + 4 * (ink + 4 * face)))], (slot * LINES + k) * 4);
        k += 1;
      }
      touched.add(Math.floor(slot / ROW));
    },
    sent() {
      if (!made.about) {
        made.about = table(about, ROW * TEXELS, rows, THREE.FloatType);
        made.lines = table(lines, ROW * LINES, rows, THREE.FloatType);
        made.cells = table(cells, 4096, cellRows, THREE.UnsignedByteType);
        for (const each of Object.values(made)) each.onUpdate = () => { up.add(each); };
      } else if (touched.size && up.size < 3) {
        for (const each of Object.values(made)) each.needsUpdate = true;      // not sent up yet: all of it goes, at first sight
      } else if (touched.size) {
        for (const row of touched) {
          made.about.addUpdateRange(row * ROW * TEXELS * 4, ROW * TEXELS * 4);
          made.lines.addUpdateRange(row * ROW * LINES * 4, ROW * LINES * 4);
        }
        for (let row = Math.floor(sentTo / 4096); row <= Math.floor((next - 1) / 4096); row += 1) made.cells.addUpdateRange(row * 4096 * 4, 4096 * 4);
        made.about.needsUpdate = made.lines.needsUpdate = made.cells.needsUpdate = true;
      }
      touched.clear();
      sentTo = next;
      return made;
    },
  };
}
export { BOUND };
