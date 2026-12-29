// The police box: the outside of the TARDIS, its doors from both sides, and how it fades from
// its berth. A blue police box on the proportions of the 2005 prop, stood at twice the prop's
// size so it holds its own among the ships: 5.8 m to the top of its lamp, on a plinth 3 m
// square, doors toward +z, standing on y = 0.
import { THREE, std, basic, box, ball, glow, sign, text, canvasTex } from '../../../storyboard/rig.js';
import { hinge } from '../stock.js';
import { FACE, heap } from './kit.js';
import { M, yard, facing, look } from './ironwork.js';
import { SIZE, THRESHOLD, PIT, EAVE, HEAD, BULKHEAD } from './plan.js';

export const OPEN = 1.4;                            // how far each door swings in, in radians
const INNER_OPEN = 1.75;                            // the room's leaves swing further, back past square, clear of the way in
const DOOR = 0.52;                                  // from the middle of a face to the post on either side
// The rails across a leaf, foot to head, at the prop's size: three equal sunk panels under a
// portrait window 0.43 tall (frames 01, 03, 06, 10).
const RAILS = [[0.1, 0.24], [0.612, 0.672], [1.043, 1.103], [1.475, 1.535], [1.97, 2.03]];
export const PANE = [0.355, 0.43];                  // a window, across and high
export const HATCH = (RAILS[2][1] + RAILS[3][0]) / 2;      // the middle of the top panel, where the plate is
// The bulb, opal panes and lettering at rest and in flight. The halo only flares in flight.
export const LAMP = { rest: '#FAEBBA', lit: '#F4FAFF' };
const WINDOWS = [[1.07, 1.07, 1.07], [1.5, 1.46, 1.4]];
const SIGNS = [1.05, 1.35];
export const HALO = 1.6;                            // the halo's size round the lamp at rest, at the prop's size, big enough to read in orbit (37)
// Greyed petrol blue under the weathering. The same grain breaks up the reflected light
// and the faint colour still visible on the shaded side of the box in space.
const WEAR = 193;
const PAINT = { body: '#436E81', panel: '#446A7E', edge: '#5A8292', roof: '#91A7AC', glow: '#578BA1', lift: 0.15 };
const SERIF = '"Times New Roman", Georgia, "Liberation Serif", serif';
// The old cream undercoat shows through the grey-green wash where the paint has chipped.
const CREAM = '#FBF9F2';

// A number from 0 to 1 that is always the same for the same `n`.
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

///////////////
// Drawing
///////////////

// Layer different scales of weathering, from washed-out patches to fine pitting.
// Enlarge one small field of noise at different scales to soften the boundaries.
let noise;
function paintGrain() {
  const grain = document.createElement('canvas');
  grain.width = grain.height = 64;
  const g = grain.getContext('2d');
  for (let y = 0; y < 64; y += 1) for (let x = 0; x < 64; x += 1) {
    g.fillStyle = hash(64 * y + x) > 0.5 ? '#FBF8E9' : '#192126';
    g.fillRect(x, y, 1, 1);
  }
  return grain;
}

function mottling(pen, w, h, strength) {
  noise ??= paintGrain();
  pen.save();
  pen.globalCompositeOperation = 'overlay';
  pen.globalAlpha = strength;
  for (const scale of [5, 15, 36, 64]) {
    pen.drawImage(noise, 0, 0, scale, scale, 0, 0, w, h);
  }
  pen.restore();
}

// Weathered paint, laid over a colour: the grain of the vertical boards, brush marks, paler
// streaks where rain has run, uneven patches, grime toward the foot and chips. `rubbed` gives
// the piece paler edges where hands and weather have worn the paint thin (posts, rails,
// mouldings); without it the edges are dark, as in the sunk panels.
function drawWear(pen, w, h, rubbed, ground = WEAR, calm = 0) {
  pen.fillStyle = `rgb(${ground},${ground},${ground})`;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 9; i += 1) {
    const x = hash(i + 2000) * w;
    const y = hash(i + 2100) * h;
    const patch = pen.createRadialGradient(x, y, 0, x, y, w * (0.3 + 0.5 * hash(i + 2200)));
    const tone = hash(i + 2300) > 0.5 ? '210,214,220' : '96,100,104';
    patch.addColorStop(0, `rgba(${tone},0.3)`);
    patch.addColorStop(1, `rgba(${tone},0)`);
    pen.fillStyle = patch;
    pen.fillRect(0, 0, w, h);
  }
  for (let i = 0; i < 80; i += 1) {
    const x = hash(i) * w;
    const light = hash(i + 300) > 0.5;
    pen.strokeStyle = light ? `rgba(236,240,246,${0.1 + 0.2 * hash(i + 600)})` : `rgba(20,22,28,${0.12 + 0.22 * hash(i + 600)})`;
    pen.lineWidth = 0.6 + hash(i + 900) * 1.6;
    pen.beginPath();
    pen.moveTo(x, 0);
    for (let k = 1; k <= 8; k += 1) pen.lineTo(x + Math.sin(k * 1.7 + i) * 1.2, (h * k) / 8);
    pen.stroke();
  }
  for (let i = 0; i < 70; i += 1) {
    const light = hash(i + 3000) > 0.45;
    pen.fillStyle = light ? `rgba(226,232,240,${0.14 + 0.18 * hash(i + 3100)})` : `rgba(16,18,24,${0.14 + 0.18 * hash(i + 3100)})`;
    pen.fillRect(hash(i + 3200) * w, hash(i + 3300) * h, 1 + hash(i + 3400) * 3, h * (0.03 + 0.15 * hash(i + 3500)));
  }
  for (let i = 0; i < 14; i += 1) {
    const x = hash(i + 1200) * w;
    const run = pen.createLinearGradient(0, 0, 0, h * (0.3 + 0.6 * hash(i + 1300)));
    run.addColorStop(0, 'rgba(214,224,236,0.32)');
    run.addColorStop(1, 'rgba(214,224,236,0)');
    pen.fillStyle = run;
    pen.fillRect(x, 0, 2 + hash(i + 1400) * 5, h);
  }
  const foot = pen.createLinearGradient(0, h * 0.62, 0, h);
  foot.addColorStop(0, 'rgba(26,20,14,0)');
  foot.addColorStop(1, 'rgba(26,20,14,0.38)');
  pen.fillStyle = foot;
  pen.fillRect(0, h * 0.62, w, h * 0.38);
  for (let i = 0; i < 50; i += 1) {
    pen.fillStyle = hash(i + 1700) > 0.5 ? 'rgba(232,236,244,0.5)' : 'rgba(8,10,16,0.4)';
    const r = 0.6 + hash(i + 1800) * 2.2;
    pen.beginPath();
    pen.ellipse(hash(i + 1500) * w, hash(i + 1600) * h, r * (1 + hash(i + 1900) * 2), r, 0, 0, Math.PI * 2);
    pen.fill();
  }
  pen.fillStyle = `rgba(${ground},${ground},${ground},${calm})`;
  pen.fillRect(0, 0, w, h);
  if (ground === WEAR) mottling(pen, w, h, rubbed ? 0.145 : 0.085);
  if (ground === WEAR && rubbed) {
    // Thick paint blisters where water collects. Small broken islands of primer show
    // on the arrises, with a dark lip on one side and a raised, sunlit edge on the other.
    for (let i = 0; i < 150; i += 1) {
      const x = i % 3 ? (i % 2 ? 0 : w) : hash(i + 8000) * w;
      const y = hash(i + 8100) * h;
      const size = w * (0.006 + 0.028 * hash(i + 8200) ** 3);
      for (let j = 0; j < 7; j += 1) {
        const n = i * 7 + j;
        const dx = x + (hash(n + 9000) - 0.5) * size * 3;
        const dy = y + (hash(n + 11000) - 0.5) * size * 6;
        const r = size * (0.16 + 0.7 * hash(n + 13000));
        for (const lip of [true, false]) {
          pen.fillStyle = lip ? 'rgba(26,29,28,0.44)' : 'rgba(255,248,226,0.6)';
          pen.beginPath();
          pen.ellipse(dx, dy + (lip ? 1.7 : 0), r, r * (0.6 + hash(n) * 1.6), hash(n + 15), 0, 2 * Math.PI);
          pen.fill();
        }
      }
    }
  }
  pen.strokeStyle = rubbed ? 'rgba(236,240,248,0.55)' : 'rgba(8,10,16,0.4)';
  pen.lineWidth = Math.max(2, w * 0.035);
  pen.strokeRect(0, 0, w, h);
}

// Pebbled glass, six lights divided by fine bars. Only the outside has a pool of
// overexposed light behind each pane. The inner panes still take their colour from idle().
const FROSTED = { top: [198, 211, 224], foot: [186, 203, 211], frame: '#314B59' };
const AMBER = { top: [98, 77, 68], foot: [137, 104, 80], frame: '#36302C' };
export function drawWindow(pen, w, h, glass = FROSTED) {
  pen.fillStyle = glass.frame;
  pen.fillRect(0, 0, w, h);
  const bar = Math.max(2, Math.round(w * 0.026));
  const inset = Math.round(w * 0.033);
  const cw = (w - inset * 2 - bar * 2) / 3;
  const ch = (h - inset * 2 - bar) / 2;
  const tone = (rgb, k) => `rgb(${rgb.map((c) => Math.min(255, Math.round(c * k))).join(',')})`;
  for (let r = 0; r < 2; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const x = inset + c * (cw + bar);
      const y = inset + r * (ch + bar);
      const k = 0.96 + 0.08 * hash(r * 3 + c + 40);
      const shade = pen.createLinearGradient(x, y, x + cw * 0.3, y + ch);
      const cool = glass === AMBER && r === 0;
      shade.addColorStop(0, tone(cool ? [48, 60, 62] : glass.top, k));
      shade.addColorStop(1, tone(cool ? [92, 84, 79] : glass.foot, k));
      pen.save();
      if (glass === FROSTED) {
        pen.shadowColor = 'rgba(226,243,255,0.8)';
        pen.shadowBlur = bar * 1.8;
      }
      pen.fillStyle = shade;
      pen.fillRect(x, y, cw, ch);
      pen.restore();
      if (glass === FROSTED) {
        // The brighter edges of the outer panes and a second hot spot at the head.
        const u = x + cw * (r ? [0.11, 0.8, 0.93] : [0.15, 0.38, 0.72])[c];
        const v = y + ch * (r ? 0.65 + hash(c + 20) * 0.25 : hash(c + 30) * 0.32);
        const flare = pen.createRadialGradient(u, v, 0, u, v, ch * (c === 1 ? 0.78 : 1.09));
        flare.addColorStop(0, '#FFFFFF');
        flare.addColorStop(0.29, 'rgba(255,255,250,0.96)');
        flare.addColorStop(1, 'rgba(255,255,255,0)');
        pen.fillStyle = flare;
        pen.fillRect(x, y, cw, ch);
      } else {
        // The top edge of each light sits in the shadow of its glazing bar.
        const lip = pen.createLinearGradient(x, y, x, y + ch * 0.22);
        lip.addColorStop(0, 'rgba(17,14,13,0.66)');
        lip.addColorStop(1, 'rgba(17,14,13,0)');
        pen.fillStyle = lip;
        pen.fillRect(x, y, cw, ch);
        pen.fillStyle = 'rgba(243,214,170,0.32)';
        pen.fillRect(x, y, 1, ch);
      }
      pen.save();
      if (glass === AMBER) {
        pen.beginPath();
        pen.rect(x, y, cw, ch);
        pen.clip();
        mottling(pen, w, h, 0.023);
        pen.globalAlpha = 0.21;
      }
      for (let i = 0; i < 90; i += 1) {
        const n = (r * 3 + c) * 100 + i;
        pen.fillStyle = hash(n + 7000) > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(120,118,150,0.09)';
        pen.beginPath();
        pen.ellipse(x + hash(n + 7100) * cw, y + hash(n + 7200) * ch, 0.5 + hash(n + 7300) * 1.1, 0.5 + hash(n + 7400) * 1.0, 0, 0, Math.PI * 2);
        pen.fill();
      }
      pen.restore();
      pen.fillStyle = 'rgba(90,92,110,0.3)';
      pen.fillRect(x, y + ch - 2, cw, 2);
    }
  }
}

// Light caught by the sill, lintel and stiles. A soft patch just above the moulding
// travels with the leaf, so it needs neither a scene light nor a postprocessing pass.
function windowSpill() {
  const material = basic('#FFF9ED', { additive: true, opacity: 0.62 });
  material.map = canvasTex(256, 300, (pen, w, h) => {
    // Draw just the blurred shadows, feathering both edges of the pool of light.
    pen.shadowColor = '#FFFFFF';
    pen.shadowOffsetX = w;
    pen.shadowBlur = 39;
    pen.fillRect(36 - w, 36, w - 72, h - 65);
    pen.globalCompositeOperation = 'destination-out';
    pen.shadowBlur = 23;
    pen.fillRect(45 - w, 45, w - 90, h - 90);
  });
  return material;
}

const drawPanes = (pen, w, h) => drawWindow(pen, w, h, AMBER);

// The separate Blender hull still imports the fluted glass texture.
export function drawRibs(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  const flutes = 24;
  for (let i = 0; i < flutes; i += 1) {
    const shade = pen.createLinearGradient((i * w) / flutes, 0, ((i + 1) * w) / flutes, 0);
    shade.addColorStop(0, 'rgba(176,190,202,0.5)');
    shade.addColorStop(0.5, 'rgba(255,255,255,0)');
    shade.addColorStop(1, 'rgba(176,190,202,0.5)');
    pen.fillStyle = shade;
    pen.fillRect((i * w) / flutes, 0, w / flutes, h);
  }
}

// The hangar's light let in across the landing: brightest at the sill, gone a few metres in.
function drawDaylight(pen, w, h) {
  const fall = pen.createLinearGradient(0, h, 0, 0);
  fall.addColorStop(0, 'rgba(206,226,255,0.75)');
  fall.addColorStop(0.35, 'rgba(184,208,255,0.3)');
  fall.addColorStop(1, 'rgba(170,200,255,0)');
  pen.fillStyle = fall;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'destination-in';
  const side = pen.createLinearGradient(0, 0, w, 0);
  side.addColorStop(0, 'rgba(0,0,0,0)');
  side.addColorStop(0.15, 'rgba(0,0,0,1)');
  side.addColorStop(0.85, 'rgba(0,0,0,1)');
  side.addColorStop(1, 'rgba(0,0,0,0)');
  pen.fillStyle = side;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'source-over';
}

// Typeset each row by the width and height of the capitals on the prop. In particular
// PUBLIC is nearly as wide as BOX, while the two rows together are only as high as BOX.
function capitals(pen, words, x, y, width, height, ink, font, track = '0px') {
  pen.save();
  pen.font = font;
  pen.letterSpacing = track;
  const measure = pen.measureText(words);
  const cap = measure.actualBoundingBoxAscent || 70;  // fallback for canvases with width metrics only
  pen.translate(x, y + height / 2);
  pen.scale(width / measure.width, height / cap);
  text(pen, words, 0, 0, { font, color: ink, align: 'center', track });
  pen.restore();
}

// The sign writer's own capitals: one even stroke, a round O and C, and the rest as wide as the
// prop's. Drawn as strokes rather than set in a font, so they are the same on every machine.
// Measured in heights of a capital, 'w' a letter's width and 't' its stroke.
const LETTERS = {
  P: [0.63, (pen, w, t) => { const h = t / 2; const r = 0.285 - h; pen.moveTo(h, 1); pen.lineTo(h, h); pen.lineTo(w - h - r, h); pen.arc(w - h - r, h + r, r, -Math.PI / 2, Math.PI / 2); pen.lineTo(h, h + 2 * r); }],
  O: [1, (pen, w, t) => pen.ellipse(w / 2, 0.5, (w - t) / 2, (1 - t) / 2, 0, 0, Math.PI * 2)],
  L: [0.44, (pen, w, t) => { pen.moveTo(t / 2, 0); pen.lineTo(t / 2, 1 - t / 2); pen.lineTo(w, 1 - t / 2); }],
  I: [0.17, (pen, w) => { pen.moveTo(w / 2, 0); pen.lineTo(w / 2, 1); }],
  C: [0.88, (pen, w, t) => pen.ellipse(w * 0.55, 0.5, w * 0.55 - t / 2, (1 - t) / 2, 0, 0.76, Math.PI * 2 - 0.76)],
  E: [0.58, (pen, w, t) => { const h = t / 2; pen.moveTo(w, h); pen.lineTo(h, h); pen.lineTo(h, 1 - h); pen.lineTo(w, 1 - h); pen.moveTo(h, 0.49); pen.lineTo(w * 0.93, 0.49); }],
  U: [0.85, (pen, w, t) => { const h = t / 2; pen.moveTo(h, 0); pen.lineTo(h, 0.6); pen.ellipse(w / 2, 0.6, w / 2 - h, 0.4 - h, 0, Math.PI, 0, true); pen.lineTo(w - h, 0); }],
  B: [0.68, (pen, w, t) => {
    const h = t / 2;
    pen.moveTo(h, 0);
    pen.lineTo(h, 1);
    for (const [top, foot, right] of [[h, 0.48, w * 0.93], [0.48, 1 - h, w]]) {
      const r = (foot - top) / 2;
      pen.moveTo(h, top);
      pen.lineTo(right - h - r, top);
      pen.arc(right - h - r, top + r, r, -Math.PI / 2, Math.PI / 2);
      pen.lineTo(h, foot);
    }
  }],
  X: [0.96, (pen, w, t) => { for (const [a, b] of [[t * 0.66, w - t * 0.66], [w - t * 0.66, t * 0.66]]) { pen.moveTo(a - (b - a) * 0.3, -0.3); pen.lineTo(b + (b - a) * 0.3, 1.3); } }],
  A: [1, (pen, w, t) => { for (const s of [-1, 1]) { const [a, b] = [w / 2 + s * t * 0.16, w / 2 + s * (w / 2 - t * 0.6)]; pen.moveTo(a - (b - a) * 0.3, -0.3); pen.lineTo(b + (b - a) * 0.3, 1.3); } pen.moveTo(w * 0.22, 0.69); pen.lineTo(w * 0.78, 0.69); }],
};
// Letters whose sides lean or curve away from each other stand closer.
const CLOSE = { PO: 0.03, OX: 0.02, CA: 0.02, AL: 0.05, BO: 0.08, OL: 0.09 };
function spell(pen, words, x, y, width, height, ink, stroke) {
  const gaps = [...words].map((c, i) => (i + 1 < words.length ? CLOSE[c + words[i + 1]] ?? 0.13 : 0));
  // The letters and the spaces widen to fit; the stroke stays even.
  const k = width / height / [...words].reduce((sum, c, i) => sum + LETTERS[c][0] + gaps[i], 0);
  pen.save();
  pen.translate(x - width / 2, y - height / 2);
  pen.scale(height, height);
  pen.strokeStyle = ink;
  pen.lineWidth = stroke;
  pen.lineCap = 'butt';
  pen.lineJoin = 'miter';
  [...words].forEach((c, i) => {
    const [wide, draw] = LETTERS[c];
    const w = c === 'I' ? stroke : wide * k;
    const step = (wide + gaps[i]) * k;
    pen.save();
    pen.translate(c === 'I' ? (wide * k - stroke) / 2 : 0, 0);
    pen.beginPath();
    pen.rect(-0.01, 0, w + 0.02, 1);
    pen.clip();
    pen.beginPath();
    draw(pen, w, stroke);
    pen.stroke();
    pen.restore();
    pen.translate(step, 0);
  });
  pen.restore();
}

function signWords(pen, w, h, ink) {
  spell(pen, 'POLICE', w * 0.272, h * 0.51, w * 0.284, h * 0.58, ink, 0.18);
  spell(pen, 'BOX', w * 0.777, h * 0.51, w * 0.176, h * 0.58, ink, 0.18);
  spell(pen, 'PUBLIC', w * 0.548, h * 0.36, w * 0.184, h * 0.266, ink, 0.225);
  spell(pen, 'CALL', w * 0.548, h * 0.667, w * 0.133, h * 0.266, ink, 0.225);
}

export function drawSign(pen, w, h) {
  pen.fillStyle = '#07090A';
  pen.fillRect(0, 0, w, h);
  pen.save();
  // Paint rubbed off the inside lip in short, ragged streaks.
  for (const y of [0, h]) {
    pen.fillStyle = '#4A5C62';
    pen.fillRect(0, y - 2, w, 4);
    for (let i = 0; i < 450; i += 1) {
      pen.fillStyle = hash(i + y) < 0.55 ? '#30454B' : '#7F8E8C';
      pen.fillRect(w * hash(i + y + 800), y + 8 * hash(i + 1300) - 5, 1 + hash(i + 2000) * 18, 1 + hash(i) * 2);
    }
  }
  signWords(pen, w, h, '#F3EACB');
  pen.restore();
}

// The band over the doors inside: the back of the sign, its words lit through and reversed,
// and the small bare bulbs that light it (14).
function drawBand(pen, w, h) {
  pen.fillStyle = '#040506';
  pen.fillRect(0, 0, w, h);
  pen.save();
  pen.translate(w, 0);
  pen.scale(-1, 1);
  signWords(pen, w, h, '#655954');
  pen.restore();
  mottling(pen, w, h, 0.14);
}

// The plate on the left door: aged silver-white metal, tarnished at its edges, black lettering
// (07, 08, 12).
export function drawPlate(pen, w, h) {
  const ground = pen.createLinearGradient(0, 0, w, h);
  ground.addColorStop(0, '#ADB6BB');
  ground.addColorStop(0.55, '#BCC4C5');
  ground.addColorStop(1, '#939EA4');
  pen.fillStyle = ground;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 12; i += 1) {
    const x = hash(i + 5000) * w;
    const y = hash(i + 5100) * h;
    const stain = pen.createRadialGradient(x, y, 0, x, y, w * (0.08 + 0.2 * hash(i + 5200)));
    stain.addColorStop(0, 'rgba(128,122,100,0.16)');
    stain.addColorStop(1, 'rgba(128,122,100,0)');
    pen.fillStyle = stain;
    pen.fillRect(0, 0, w, h);
  }
  // A tarnished rolled edge, worn through to bright metal in short scratches.
  pen.strokeStyle = '#656F74';
  pen.lineWidth = w * 0.02;
  pen.strokeRect(0, 0, w, h);
  for (let i = 0; i < 420; i += 1) {
    const d = w * 0.028 * hash(i + 6100) ** 2;
    const along = hash(i + 6600);
    pen.fillStyle = i % 3 ? 'rgba(56,53,44,0.35)' : 'rgba(244,248,246,0.6)';
    if (i % 2) pen.fillRect(i % 4 === 1 ? d : w - d, h * along, 1.5, 1 + hash(i) * 14);
    else pen.fillRect(w * along, i % 4 ? d : h - d, 1 + hash(i) * 14, 1.5);
  }
  mottling(pen, w, h, 0.044);
  for (const [x, y] of [[0.05, 0.035], [0.95, 0.035], [0.05, 0.965], [0.95, 0.965]]) {
    pen.fillStyle = '#6E6E66';
    pen.beginPath();
    pen.ellipse(w * x, h * y, w * 0.016, w * 0.016, 0, 0, Math.PI * 2);
    pen.fill();
    pen.strokeStyle = 'rgba(40,40,36,0.8)';
    pen.lineWidth = Math.max(1, w * 0.004);
    pen.beginPath();
    pen.moveTo(w * (x - 0.01), h * y - w * 0.006);
    pen.lineTo(w * (x + 0.01), h * y + w * 0.006);
    pen.stroke();
  }
  const lines = [
    ['POLICE TELEPHONE', 0.083, 0.92, 0.055, SERIF],
    ['FREE', 0.19, 0.33, 0.079, SERIF],
    ['FOR USE OF', 0.3, 0.57, 0.054, SERIF],
    ['PUBLIC', 0.404, 0.5, 0.078, SERIF],
    ['ADVICE & ASSISTANCE', 0.529, 0.84, 0.048],
    ['OBTAINABLE IMMEDIATELY', 0.602, 0.93, 0.048],
    ['OFFICER & CARS', 0.705, 0.65, 0.048],
    ['RESPOND TO ALL CALLS', 0.775, 0.91, 0.048],
    ['PULL TO OPEN', 0.89, 0.9, 0.087, SERIF],
  ];
  for (const [words, y, width, height, face = FACE] of lines) {
    capitals(pen, words, w / 2, h * y, w * width, h * height, '#242B30', `500 100px ${face}`, '4px');
  }
}

///////////////
// The paint
///////////////

// The box's paint: the frames and posts (`blue`, with rubbed pale edges), the sunk panels
// (`panel`), the mouldings round them (`edge`), the roof, and the black and the metals of the
// fittings. `lift` lightens the blue for the doors seen inside, lit by the warm room.
export function paints(lift = 0) {
  const rubbed = canvasTex(192, 1024, (pen, w, h) => drawWear(pen, w, h, true, WEAR, 0.26));
  const board = canvasTex(256, 256, (pen, w, h) => drawWear(pen, w, h, false, WEAR, 0.62));
  const sunk = canvasTex(320, 768, (pen, w, h) => {
    drawWear(pen, w, h, false, WEAR, 0.57);
    // The recessed boards sit in the shade of the cross rails.
    for (const [y] of RAILS.slice(1, 4)) {
      const top = h * (2.03 - y) / 1.93;
      const shadow = pen.createLinearGradient(0, top, 0, top + h * 0.055);
      shadow.addColorStop(0, 'rgba(15,19,24,0.72)');
      shadow.addColorStop(0.5, 'rgba(15,19,24,0.16)');
      shadow.addColorStop(1, 'rgba(15,19,24,0)');
      pen.fillStyle = shadow;
      pen.fillRect(0, top, w, h * 0.055);
    }
  });
  const chalk = canvasTex(384, 384, (pen, w, h) => {
    pen.fillStyle = '#92989D';
    pen.fillRect(0, 0, w, h);
    mottling(pen, w, h, 0.035);
  });
  const paint = (color, wear, rough, glow = PAINT.glow) => {
    const material = std(new THREE.Color(color).offsetHSL(0, 0, lift).getStyle(), { rough, emissive: glow, ei: PAINT.lift });
    material.map = material.emissiveMap = wear;
    if (wear === rubbed) {
      material.bumpMap = wear;
      material.bumpScale = 0.0012;
    }
    return material;
  };
  return {
    blue: paint(PAINT.body, rubbed, 0.6),
    board: paint(PAINT.body, board, 0.63),
    panel: paint(PAINT.panel, sunk, 0.7, '#53798B'),
    edge: paint(PAINT.edge, rubbed, 0.52, '#6995A7'),
    roof: paint(PAINT.roof, chalk, 0.85, '#4F636C'),
    black: std('#0B0D12', { rough: 0.5 }),
    brass: std('#B08A3E', { rough: 0.32, metal: 0.45 }),
    steel: std('#EDF4F5', { rough: 0.21, metal: 0.5, flat: false, emissive: '#6B7B86', ei: 0.45 }),
  };
}

// Cool wash over the old undercoat. The rails are turned with their grain, and
// the panel has its own grime line where it disappears under the moulding.
function insidePaint() {
  const paint = (wash, panel = false, phone = false) => {
    const material = std(CREAM, { rough: 0.79, emissive: '#82CCE6', ei: 0.21 });
    material.map = material.emissiveMap = material.bumpMap = canvasTex(panel ? 320 : 128, 512, (pen, w, h) => {
      drawWear(pen, w, h, !panel, WEAR, 0.48);
      // Smooth the long streaks beneath a second coat, leaving scattered chips.
      pen.fillStyle = 'rgba(193,193,193,0.45)';
      pen.fillRect(0, 0, w, h);
      mottling(pen, w, h, panel ? 0.026 : 0.06);
      pen.globalCompositeOperation = 'multiply';
      pen.fillStyle = wash;
      pen.fillRect(0, 0, w, h);
      pen.globalCompositeOperation = 'source-over';
      // Darken the joints, with broken slivers of old paint at their lips.
      const end = pen.createLinearGradient(0, 0, 0, h);
      end.addColorStop(0, 'rgba(14,18,15,0.46)');
      end.addColorStop(0.08, 'rgba(14,18,15,0.12)');
      end.addColorStop(0.22, 'rgba(14,18,15,0)');
      end.addColorStop(0.93, 'rgba(14,18,15,0)');
      end.addColorStop(1, 'rgba(14,18,15,0.24)');
      pen.fillStyle = end;
      pen.fillRect(0, 0, w, h);
      for (let i = 0; i < 115; i += 1) {
        const d = w * 0.16 * hash(i + 21) ** 3;
        const x = i % 2 ? d : w - d;
        const y = h * hash(211 + i);
        const length = 1 + 14 * hash(900 + i) ** 3;
        pen.fillStyle = 'rgba(31,26,23,0.47)';
        pen.fillRect(x, y, 1.9, length);
        pen.fillStyle = 'rgba(238,233,207,0.42)';
        pen.fillRect(x + 1, y + 1, 1.4, length * 0.85);
      }
      if (panel) {
        for (const [width, alpha] of [[0.16, 0.1], [0.08, 0.2], [0.036, 0.42]]) {
          pen.strokeStyle = `rgba(26,23,18,${alpha})`;
          pen.lineWidth = w * width;
          pen.strokeRect(0, 0, w, h);
        }
      }
      if (phone) {
        // The cabinet and hanging receiver shade the timber behind them.
        pen.shadowColor = 'rgba(12,10,5,0.63)';
        pen.shadowBlur = 18;
        pen.shadowOffsetX = w - 6;
        pen.shadowOffsetY = 25;
        pen.fillStyle = '#24221B';
        pen.fillRect(-0.8 * w, 0.2 * h, 0.59 * w, 0.66 * h);
        pen.shadowBlur = 7;
        pen.shadowOffsetX = w + 5;
        pen.shadowOffsetY = 13;
        pen.lineWidth = 7;
        pen.beginPath();
        for (const [x, y] of FLEX) pen.lineTo(w * (x / PHONE_WIDTH - 0.5), h * (0.5 - y / PHONE_HEIGHT));
        pen.stroke();
        pen.shadowBlur = 14;
        pen.translate(-0.91 * w, 0.27 * h);
        pen.rotate(0.22);
        pen.fillRect(0, 0, 0.1 * w, 0.29 * h);
      }
    });
    material.bumpScale = 0.001;
    return material;
  };
  return {
    board: paint('#B5D4DD'), shaded: paint('#91A7AA'), edge: paint('#BCDADD'), panel: paint('#98B2B0', true),
    mount: paint('#CAEAEE', true, true), post: paint('#284D6A'), seam: paint('#373834'),
  };
}

// A flat face drawn once and shared by every mesh that shows it: the windows, the sign.
export const drawn = (w, h, draw, ppm) => new THREE.MeshBasicMaterial({ map: canvasTex(Math.round(w * ppm), Math.round(h * ppm), draw), toneMapped: false });

///////////////
// The police box
///////////////

// One door leaf, built from its hinge: the hinge stands at the post on `side` (-1 left, +1
// right, seen from outside), 0.52 m out from the middle, and the leaf reaches to the meeting
// stile in the middle of the face. Three sunk panels in raised frames, each with a moulding
// round it, under a window on a sill. Returns the window.
function leaf(p, side, paint, glass) {
  const across = (d) => -side * d;                  // `d` metres from the hinge toward the middle
  const mid = across(0.2675);
  box(p, DOOR, 1.93, 0.035, paint.panel, across(0.26), 1.065, -0.0125);
  const frame = heap(p);
  const cube = new THREE.BoxGeometry(1, 1, 1);
  frame.put(paint.blue, cube, [across(0.03), 1.065, 0.0225], [0, 0, 0], [0.06, 1.93, 0.035]);
  frame.put(paint.blue, cube, [across(0.4975), 1.065, 0.0225], [0, 0, 0], [0.045, 1.93, 0.035]);
  // Turn the board with the rail so its grain runs along the timber.
  for (const [y0, y1] of RAILS) frame.put(paint.blue, cube, [mid, (y0 + y1) / 2, 0.0225], [0, 0, Math.PI / 2], [y1 - y0, 0.415, 0.035]);
  for (let i = 0; i < 3; i += 1) {
    const y0 = RAILS[i][1];
    const y1 = RAILS[i + 1][0];
    frame.put(paint.edge, cube, [mid, y0 + 0.007, 0.011], [0, 0, 0], [0.39, 0.014, 0.012]);
    frame.put(paint.edge, cube, [mid, y1 - 0.007, 0.011], [0, 0, 0], [0.39, 0.014, 0.012]);
    for (const d of [0.067, 0.468]) frame.put(paint.edge, cube, [across(d), (y0 + y1) / 2, 0.011], [0, 0, 0], [0.014, y1 - y0, 0.012]);
  }
  // The window's surround, its two sides narrowing the opening to the window, and its sill.
  const [y0, y1] = [RAILS[3][1], RAILS[4][0]];
  const sides = (0.415 - PANE[0]) / 2;
  for (const d of [0.06 + sides / 2, 0.475 - sides / 2]) frame.put(paint.blue, cube, [across(d), (y0 + y1) / 2, 0.0175], [0, 0, 0], [sides, y1 - y0, 0.025]);
  frame.put(paint.edge, cube, [mid, y0 - 0.004, 0.045], [0, 0, 0], [0.45, 0.02, 0.034]);
  frame.put(paint.edge, cube, [mid, y1 + 0.003, 0.03], [0, 0, 0], [0.43, 0.014, 0.02]);
  for (const d of [0.06 + sides, 0.475 - sides]) frame.put(paint.edge, cube, [across(d), (y0 + y1) / 2, 0.03], [0, 0, 0], [0.012, y1 - y0, 0.02]);
  frame.done();
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(...PANE), glass);
  pane.position.set(mid, (y0 + y1) / 2, 0.0066);
  p.add(pane);
  return pane;
}

// What the front doors carry outside: the telephone hatch on the left door, a panel standing
// proud of the door filling its top panel, with the plate on it, its hinges on the left and a
// D-shaped pull on the right ("PULL TO OPEN"); on the right door the Yale lock with its keyhole,
// the handle below it, and the strip that covers the line where the doors meet (01, 07, 08, 12).
// The right door's matching panel is left plain: the St John Ambulance roundel came back on the
// eleventh Doctor's box, not this one.
function frontFittings(left, right, paint) {
  const bits = heap(left);
  bits.put(paint.board, new THREE.BoxGeometry(0.37, 0.342, 0.013), [0.2675, HATCH, 0.0115]);
  for (const y of [HATCH - 0.11, HATCH + 0.11]) {
    bits.put(paint.black, new THREE.BoxGeometry(0.014, 0.052, 0.004), [0.09, y, 0.02]);
    bits.put(paint.steel, new THREE.CylinderGeometry(0.004, 0.004, 0.056, 6), [0.085, y, 0.023]);
    bits.put(paint.blue, new THREE.CylinderGeometry(0.005, 0.005, 0.032, 6, 1, true), [0.085, y, 0.023]);
  }
  bits.put(paint.steel, new THREE.TorusGeometry(0.048, 0.0035, 5, 14, Math.PI), [0.434, HATCH, 0.022], [0, Math.PI / 2, Math.PI / 2]);
  for (const y of [HATCH - 0.048, HATCH + 0.048]) {
    bits.put(paint.steel, new THREE.CylinderGeometry(0.006, 0.008, 0.006, 8), [0.434, y, 0.021], [Math.PI / 2, 0, 0]);
  }
  bits.done();
  sign(left, 0.261, 0.332, drawPlate, { x: 0.257, y: HATCH, z: 0.0185, ppm: 1800 });
  const lock = heap(right);
  lock.put(paint.black, new THREE.BoxGeometry(0.008, 1.93, 0.038), [-0.516, 1.065, 0.023]);
  lock.put(paint.brass, new THREE.CylinderGeometry(0.016, 0.016, 0.012, 14), [-0.49, 1.22, 0.046], [Math.PI / 2, 0, 0]);
  lock.put(paint.black, new THREE.BoxGeometry(0.003, 0.012, 0.004), [-0.49, 1.22, 0.053]);
  lock.put(paint.brass, new THREE.CylinderGeometry(0.02, 0.02, 0.006, 14), [-0.49, 1.06, 0.043], [Math.PI / 2, 0, 0]);
  lock.put(paint.brass, new THREE.SphereGeometry(0.018, 12, 8), [-0.49, 1.06, 0.061]);
  lock.put(paint.brass, new THREE.CylinderGeometry(0.006, 0.006, 0.018, 8), [-0.49, 1.06, 0.05], [Math.PI / 2, 0, 0]);
  lock.done();
}

const STRIP = [1.22, 0.14];

// One face of the box in a group turned so that its +z is the face's outward side: the sign
// box over the doors, its black strip framed in a raised blue moulding and its top under the
// cornice, and the two leaves. Returns the leaves' hinges, left then right.
function face(g, k, paint, lit) {
  const f = new THREE.Group();
  f.rotation.y = (k * Math.PI) / 2;
  g.add(f);
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const bits = heap(f);
  // The sign case projects past the corner posts. Its narrow lips run with the grain.
  bits.put(paint.blue, cube, [0, 2.165, 0.64], [0, 0, Math.PI / 2], [0.27, 1.04, 0.08]);
  bits.put(paint.blue, cube, [0, 2.19, 0.71], [0, 0, Math.PI / 2], [0.19, 1.27, 0.06]);
  for (const y of [2.11, 2.27]) bits.put(paint.edge, cube, [0, y, 0.748], [0, 0, Math.PI / 2], [0.02, 1.26, 0.016]);
  for (const sx of [-1, 1]) bits.put(paint.edge, cube, [sx * 0.62, 2.19, 0.748], [0, 0, 0], [0.02, STRIP[1], 0.016]);
  // The lintel between the posts under the sign, and the sill under the doors.
  bits.put(paint.blue, cube, [0, 2.03, 0.64], [0, 0, Math.PI / 2], [0.05, 1.04, 0.05]);
  bits.put(paint.blue, cube, [0, 0.12, 0.64], [0, 0, Math.PI / 2], [0.04, 1.04, 0.06]);
  bits.done();
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(...STRIP), lit.signs[0]);
  strip.position.set(0, 2.19, 0.741);
  f.add(strip);
  return [-1, 1].map((side) => {
    const door = hinge(f, side * DOOR, 0, 0.6);
    const pane = leaf(door, side, paint, lit.windows[0]);
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(0.51, 0.59), lit.spill);
    spill.position.set(pane.position.x, pane.position.y, 0.063);
    spill.renderOrder = 3;  // after the depth mask and painted surfaces during departure
    door.add(spill);
    return door;
  });
}

// How lit the box looks, 0 standing on its berth to 1 in flight: the lamp, the windows and the
// signs. Flight (depart, the vortex, orbit) calls it through the parts build returns.
const STAR = 0.62 * (0.9 / HALO);                  // the star's size at rest, as glow() made it
export function shining(lit, glass, halo, star) {
  return (level) => {
    for (const material of lit.windows) material.color.setRGB(...WINDOWS[0].map((c, i) => c + (WINDOWS[1][i] - c) * level));
    for (const material of lit.signs) material.color.setScalar(SIGNS[0] + (SIGNS[1] - SIGNS[0]) * level);
    glass.color.set(LAMP.rest).lerp(new THREE.Color(LAMP.lit), level);
    halo.material.opacity = 0.8 * level;
    star.material.opacity = level;
    // Lit, the lamp burns as a white star well past its glass, the brightest point on the box (38).
    star.scale.setScalar(STAR * (1 + 2.4 * level));
  };
}

// The clear chimney catches long reflections along its curvature. Leave most of it
// transparent so the far side of the cage, the socket and the bulb show through.
function chimney(pen, w, h) {
  const bounce = pen.createLinearGradient(0, 0, 0, h);
  bounce.addColorStop(0, 'rgba(11,28,35,0.44)');
  bounce.addColorStop(0.32, 'rgba(170,207,211,0.12)');
  bounce.addColorStop(0.8, 'rgba(255,240,201,0.25)');
  bounce.addColorStop(1, 'rgba(119,144,157,0.2)');
  pen.fillStyle = bounce;
  pen.fillRect(0, 0, w, h);
  for (const [u, width] of [[0.06, 0.015], [0.27, 0.06], [0.31, 0.009], [0.57, 0.045], [0.78, 0.028], [0.82, 0.01]]) {
    const shine = pen.createLinearGradient(0, 0, 0, h);
    shine.addColorStop(0, 'rgba(255,255,255,0)');
    shine.addColorStop(0.2, 'rgba(255,255,255,0.68)');
    shine.addColorStop(0.58, 'rgba(210,245,255,0.2)');
    shine.addColorStop(1, 'rgba(255,255,255,0.55)');
    pen.fillStyle = shine;
    pen.fillRect(u * w, 0, width * w, h);
  }
}

export const LENS = 2.788;
function lantern(body, paint) {
  const cage = std('#293D44', { rough: 0.32, metal: 0.45, emissive: '#101D26', flat: false });
  const bits = heap(body);
  bits.put(paint.roof, new THREE.BoxGeometry(0.19, 0.067, 0.19), [0, 2.644, 0]);
  bits.put(cage, new THREE.CylinderGeometry(0.087, 0.094, 0.025, 24), [0, 2.69, 0]);
  bits.put(cage, new THREE.CylinderGeometry(0.021, 0.025, 0.026, 16), [0, 2.719, 0]);
  for (const y of [2.707, 2.869]) bits.put(cage, new THREE.CylinderGeometry(0.086, 0.086, 0.01, 24), [0, y, 0]);
  for (let i = 0; i < 4; i += 1) {
    const a = i * Math.PI / 2;
    bits.put(cage, new THREE.CylinderGeometry(0.0045, 0.0045, 0.16, 8), [0.082 * Math.sin(a), LENS, 0.082 * Math.cos(a)]);
  }
  bits.put(cage, new THREE.TorusGeometry(0.081, 0.0025, 5, 24), [0, LENS, 0], [Math.PI / 2, 0, 0]);
  bits.put(paint.roof, new THREE.SphereGeometry(0.096, 24, 5, 0, 2 * Math.PI, 0, Math.PI / 2), [0, 2.872, 0], [0, 0, 0], [1, 0.35, 1]);
  bits.put(paint.blue, new THREE.CylinderGeometry(0.007, 0.011, 0.009, 12), [0, 2.908, 0]);
  bits.done();
  const sleeve = basic('#FFFFFF', { opacity: 1, depthWrite: false, side: THREE.DoubleSide });
  sleeve.map = canvasTex(256, 96, chimney);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.152, 24, 1, true), sleeve);
  glass.position.y = LENS;
  glass.renderOrder = 3;  // the bulb draws first, even while the whole box is translucent
  body.add(glass);
  const bulb = basic(LAMP.rest);
  bulb.map = canvasTex(64, 64, (pen, w, h) => {
    const shade = pen.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, '#9DABAF');
    shade.addColorStop(0.42, '#FFFFFF');
    shade.addColorStop(0.73, '#FFF6DA');
    shade.addColorStop(1, '#AA9D7B');
    pen.fillStyle = shade;
    pen.fillRect(0, 0, w, h);
  });
  glow(body, '#FFEDC5', 0.39, 0, 2.766, 0, 0.75).renderOrder = 4;
  ball(body, 0.033, bulb, 0, 2.766, 0, 16, 10, false).scale.y = 1.25;
  return bulb;
}

// A thin cornice and a single deep step. Project the chalky paint straight down over
// the four pitches so the texture runs across the hips without pinching at the apex.
function roof(body, paint) {
  box(body, 1.43, 0.055, 1.43, paint.board, 0, 2.3275, 0);
  box(body, 1.45, 0.012, 1.45, paint.board, 0, 2.305, 0, false);
  box(body, 1.31, 0.135, 1.31, paint.roof, 0, 2.4225, 0);
  const run = 0.655 * Math.SQRT2;
  const rise = 0.17;
  const pyramid = new THREE.CylinderGeometry(0, run, rise, 4, 1, true, Math.PI / 4);
  const { position, uv } = pyramid.attributes;
  for (let i = 0; i < position.count; i += 1) uv.setXY(i, 0.5 + position.getX(i) / 1.4, 0.5 + position.getZ(i) / 1.4);
  // Adjacent sheets have weathered differently. The lamp foot shades their meeting point.
  const sheets = paint.roof.clone();
  sheets.map = sheets.emissiveMap = canvasTex(384, 384, (pen, w, h) => {
    pen.drawImage(paint.roof.map.image, 0, 0);
    pen.fillStyle = 'rgba(19,35,45,0.21)';
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.lineTo(w, h);
    pen.lineTo(0, h);
    pen.lineTo(w, 0);
    pen.fill();
    const shade = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.16);
    shade.addColorStop(0.35, 'rgba(16,24,29,0.52)');
    shade.addColorStop(1, 'rgba(16,24,29,0)');
    pen.fillStyle = shade;
    pen.fillRect(0, 0, w, h);
  });
  const top = new THREE.Mesh(pyramid, sheets);
  top.position.y = 2.49 + rise / 2;
  top.castShadow = true;
  body.add(top);
  const hips = heap(body);
  const ridge = new THREE.BoxGeometry(0.009, 0.006, Math.hypot(run, rise));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const turn = [Math.atan(rise / run), Math.atan2(sx, sz), 0, 'YXZ'];
    hips.put(paint.roof, ridge, [sx * 0.3275, top.position.y, sz * 0.3275], turn);
  }
  hips.done();
}

export function build(g) {
  const paint = paints();
  const body = new THREE.Group();
  body.scale.setScalar(SIZE);
  g.add(body);
  // The plinth, in two steps.
  box(body, 1.5, 0.05, 1.5, paint.board, 0, 0.025, 0);
  box(body, 1.44, 0.07, 1.44, paint.board, 0, 0.085, 0);
  // The corner posts, each with a raised strip down both outer faces and a cap under the cornice.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(body, 0.16, 2.3, 0.16, paint.blue, sx * 0.6, 1.2, sz * 0.6);
      box(body, 0.014, 2.18, 0.09, paint.edge, sx * 0.687, 1.18, sz * 0.6, false);
      box(body, 0.09, 2.18, 0.014, paint.edge, sx * 0.6, 1.18, sz * 0.687, false);
      box(body, 0.18, 0.04, 0.18, paint.blue, sx * 0.6, 0.15, sz * 0.6, false);
    }
  }
  const lit = { windows: [drawn(...PANE, drawWindow, 1024)], spill: windowSpill(), signs: [drawn(...STRIP, drawSign, 1024)] };
  const [left, right] = face(body, 0, paint, lit);
  for (let k = 1; k < 4; k += 1) face(body, k, paint, lit);
  frontFittings(left, right, paint);
  roof(body, paint);
  const bulb = lantern(body, paint);
  // The halo round the lamp, in a group that grows it to HALO: what flight sets its scale to is
  // grown with it. It starts at the size it always had, so the box measures as it did.
  const lens = new THREE.Group();
  lens.position.y = LENS;
  lens.scale.setScalar(HALO / 0.9);
  body.add(lens);
  const halo = glow(lens, '#E2F0FF', 0.9 * (0.9 / HALO), 0, 0, 0, 0.35);
  const star = glow(lens, '#F4F8FF', 0.62 * (0.9 / HALO), 0, 0, 0, 0);  // a white core that reads as a lit star in the vortex and in space (37, 38)
  star.material.depthTest = false;                  // the lamp's glass and cap never hide it: it burns past them (38)
  star.renderOrder = 5;
  // Every surface, so that depart can fade the box away. The lamp, the windows and the signs
  // (`keep`) stay brightest as it goes, as in frames 35 and 36.
  const skin = [];
  const seen = new Set();
  const bright = new Set([bulb, ...lit.windows, ...lit.signs]);
  g.traverse((child) => {
    if (!(child.isMesh || child.isSprite) || child === halo || child === star || seen.has(child.material)) return;
    seen.add(child.material);
    skin.push({ material: child.material, opacity: child.material.opacity, transparent: child.material.transparent, keep: bright.has(child.material) });
  });
  const shine = shining(lit, bulb, halo, star);
  shine(0);
  return { left, right, lamp: bulb, lit: new THREE.Color(LAMP.lit), halo, star, skin, body, shine };
}

///////////////
// The doors from inside
///////////////

// The room side has wider stiles and a taller, separately framed telephone panel.
// Work from its hinge with +z towards the room, so the receiver hangs on the viewer's left.
const INNER_RAILS = [[0.1, 0.24], [0.55, 0.62], [0.927, 1.00], [1.503, 1.568], [1.97, 2.03]];
const PHONE_Y = (INNER_RAILS[2][1] + INNER_RAILS[3][0]) / 2;
const PHONE_RIM = 0.034;
const PHONE_WIDTH = PANE[0] - 2 * PHONE_RIM;
const PHONE_HEIGHT = INNER_RAILS[3][0] - INNER_RAILS[2][1] - 2 * PHONE_RIM;

function innerLeaf(door, side, paint, glass) {
  const back = new THREE.Group();
  back.rotation.y = Math.PI;
  back.position.set(-side * 0.2675, 0, -0.03);
  door.add(back);
  const frame = heap(back);
  const cube = new THREE.BoxGeometry();
  const flipped = cube.clone().rotateZ(Math.PI);
  const board = (mat, x, y, w, h, depth, across = false) => {
    // Vary the grain across adjoining boards. The phone shadow stays upright.
    const turn = mat !== paint.mount && (x < 0 || (x === 0 && y > 1.5));
    frame.put(mat, turn ? flipped : cube, [x, y, depth / 2], [0, 0, across ? Math.PI / 2 : 0], across ? [h, w, depth] : [w, h, depth]);
  };
  const timber = side < 0 ? paint.board : paint.shaded;
  const trim = side < 0 ? paint.edge : paint.board;
  board(timber, -side * 0.2225, 1.065, 0.09, 1.93, 0.035);
  board(timber, side * 0.215, 1.065, 0.075, 1.93, 0.035);
  board(paint.seam, side * 0.25, 1.065, 0.005, 1.93, 0.036);
  for (const [a, b] of INNER_RAILS) board(timber, 0, (a + b) / 2, PANE[0], b - a, 0.035, true);
  for (let i = 0; i < 3; i += 1) {
    const bottom = INNER_RAILS[i][1];
    const top = INNER_RAILS[i + 1][0];
    const h = top - bottom;
    const y = (bottom + top) / 2;
    const mount = i === 2 && side < 0;
    const rim = mount ? PHONE_RIM : 0.015;
    board(paint.seam, 0, y, PANE[0], h, 0.004);
    board(mount ? paint.mount : paint.panel, 0, y, PANE[0] - 2 * rim, h - 2 * rim, 0.006);
    for (const s of [-1, 1]) {
      if (mount) {
        board(paint.board, s * (PANE[0] / 2 - rim), y, 0.006, h - 2 * rim, 0.014);
        board(paint.board, 0, y + s * (h / 2 - rim), PANE[0] - 2 * rim, 0.006, 0.014, true);
      }
      board(trim, s * (PANE[0] - rim) / 2, y, rim - 0.006, h - 0.006, 0.023);
      board(trim, 0, y + s * (h - rim) / 2, PANE[0] - 2 * rim, rim - 0.006, 0.023, true);
    }
  }
  const sill = INNER_RAILS[3][1];
  const head = INNER_RAILS[4][0];
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(PANE[0], head - sill), glass);
  pane.position.set(0, (sill + head) / 2, 0.007);
  back.add(pane);
  for (const s of [-1, 1]) {
    board(paint.edge, s * 0.173, pane.position.y, 0.009, head - sill, 0.025);
    board(paint.edge, s * 0.057, pane.position.y, 0.008, head - sill, 0.02);
  }
  board(paint.edge, 0, pane.position.y, PANE[0], 0.009, 0.022, true);
  board(paint.edge, 0, sill, PANE[0], 0.014, 0.029, true);
  board(paint.edge, 0, sill - 0.012, PANE[0] + 0.016, 0.01, 0.04, true);
  frame.done();
}

// One path for the cloth flex and its shadow. Space the turns by distance
// along the hanging cable so the coils stay separate around the bend.
function telephoneCord() {
  const bend = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.143, -0.029, 0.062), new THREE.Vector3(-0.14, -0.081, 0.056),
    new THREE.Vector3(-0.12, -0.13, 0.06), new THREE.Vector3(-0.095, -0.121, 0.07),
    new THREE.Vector3(-0.089, -0.078, 0.07), new THREE.Vector3(-0.071, -0.067, 0.061),
  ]);
  const flex = [];
  for (let i = 0; i <= 96; i += 1) {
    const u = i / 96;
    const a = u * Math.PI * 20;
    const r = 0.011 * Math.min(1, 18 * u, 18 * (1 - u));
    const p = bend.getPointAt(u);
    const t = bend.getTangentAt(u);
    flex.push([p.x - t.y * r * Math.cos(a), p.y + t.x * r * Math.cos(a), p.z + r * Math.sin(a)]);
  }
  return flex;
}
const FLEX = telephoneCord();

// A polished walnut wall set. All the turned pieces share the door's ironwork
// mesh, including the two bell domes and the earpiece hanging at a slight slant.
function telephone(iron) {
  const walnut = look('#2B1613', 0.1, 0.45);
  const worn = look('#51332C', 0.15, 0.5);
  const ebony = look('#151416', 0.28, 0.88);
  const brass = look('#685848', 0.59, 0.57);
  const glint = look('#B1B8BE', 0, 0, 3);
  const bell = look('#594C3A', 0.55, 0.59);
  const nickel = look('#727F9E', 0.61, 0.77);
  const face = (x, y, z, out = [0, 0, 1]) => facing([0.2675 - x, PHONE_Y + y, -0.036 - z], [-out[0], out[1], -out[2]], [0, 1, 1]);
  iron.metal(face(0, 0, 0), (c) => {
    // Backboard, deep case and the bevel of its hinged front.
    const panel = (x, y, w, h, z0, z1) => {
      const r = 0.012;
      const corners = [[w - r, h - r], [r, h - r], [r, r], [w - r, r]];
      const outline = Array.from({ length: 16 }, (_, i) => {
        const [u, v] = corners[Math.floor(i / 4)];
        const angle = (Math.floor(i / 4) + (i % 4) / 3) * Math.PI / 2;
        return [x + u + r * Math.cos(angle), y + v + r * Math.sin(angle)];
      });
      c.slab(outline, z0, z1, walnut, 0.006, worn);
    };
    panel(-0.091, -0.151, 0.182, 0.301, 0, 0.022);
    c.plate(-0.073, 0.094, -0.138, 0.092, 0.022, 0.098, walnut, 0.005, worn);
    panel(-0.076, -0.14, 0.173, 0.234, 0.098, 0.11);
    // A narrow bead catches the light down the lid, beside the hinge barrels.
    c.pipe([[-0.07, -0.128, 0.109], [-0.07, 0.084, 0.109]], 0.0025, worn, 8);
    for (const y of [-0.091, 0.05]) c.pipe([[-0.076, y - 0.012, 0.098], [-0.076, y + 0.012, 0.098]], 0.004, brass, 8);
    c.bolt(0, 0.137, 0.022, 0.005, nickel);
    // A few fine streaks of exposed heartwood under the dark varnish.
    for (let i = 0; i < 40; i += 1) {
      const x = -0.066 + 0.153 * hash(i + 25);
      const y = -0.128 + 0.15 * hash(i + 28);
      const h = 0.018 + 0.04 * hash(i + 90);
      c.quad([x, y, 0.1101], [x + 0.001, y, 0.1101], [x + 0.002, y + h, 0.1101], [x + 0.001, y + h, 0.1101], worn, [0.38, 0.4, 0.6, 0.43]);
    }
    for (const x of [-0.056, 0.078]) for (const y of [-0.12, 0.074]) c.bolt(x, y, 0.11, 0.003, brass);
    // The flared transmitter has a rolled nickel lip and a dark hollow throat.
    c.turned(0.011, 0.04, [
      [0.042, 0.11, ebony], [0.04, 0.119, ebony], [0.031, 0.123, brass],
      [0.026, 0.137, ebony], [0.038, 0.165, ebony], [0.038, 0.171, nickel],
      [0.034, 0.173, nickel], [0.029, 0.169, ebony], [0.016, 0.144, ebony, 0.64],
      [0.014, 0.143, brass, 0.55], [0, 0.143, M.black, 0.2],
    ], 24);
    for (let i = 0; i < 7; i += 1) {
      const a = i * Math.PI / 3;
      const r = i ? 0.008 : 0;
      c.turned(0.011 + r * Math.cos(a), 0.04 + r * Math.sin(a), [[0.0025, 0.1435, ebony], [0, 0.1435, ebony, 0]], 6);
    }
    for (const x of [-0.021, 0.042]) {
      c.turned(x, -0.071, [
        [0.018, 0.11, ebony], [0.017, 0.118, brass], [0.012, 0.12, ebony],
        [0.013, 0.134, ebony], [0.01, 0.137, brass], [0, 0.137, M.iron],
      ], 12);
    }
    // Forked switch hook beneath the receiver's cap.
    for (const z of [0.042, 0.082]) {
      c.pipe([[-0.066, 0.075, 0.061], [-0.091, 0.079, z], [-0.132, 0.078, z], [-0.139, 0.085, z]], 0.0045, brass, 6, 7);
    }
    c.pipe(FLEX, 0.0034, M.strap, 6, 124);
  });
  for (const x of [-0.031, 0.052]) {
    iron.metal(face(x, 0.094, 0.059, [0, 1, 0]), (c) => {
      c.turned(0, 0, [
        [0.037, 0, ebony], [0.037, 0.005, bell, 0.55], [0.035, 0.015, bell, 0.56],
        [0.028, 0.026, bell, 0.69], [0.018, 0.032, bell, 0.58], [0.006, 0.034, bell, 0.52], [0.005, 0.038, brass], [0, 0.038, ebony],
      ], 16);
    });
  }
  iron.metal(face(-0.143, -0.029, 0.062, [0.22, 1, 0]), (c) => {
    c.turned(0, 0, [
      [0, 0, ebony], [0.015, 0, ebony], [0.016, 0.011, brass], [0.012, 0.018, ebony], [0.013, 0.022, nickel],
      [0.015, 0.092, ebony], [0.019, 0.098, brass], [0.019, 0.108, ebony],
      [0.031, 0.116, ebony], [0.032, 0.134, ebony], [0.031, 0.138, nickel],
      [0.027, 0.141, ebony], [0.015, 0.135, ebony], [0, 0.135, M.black],
    ], 20);
    // A strip of the bright window reflected in the polished black handle.
    c.pipe([[-0.016, -0.026, 0.117], [-0.016, -0.027, 0.133]], 0.0028, glint, 6);
    c.pipe([[-0.007, -0.011, 0.028], [-0.007, -0.012, 0.061], [-0.0075, -0.0126, 0.087]], (u) => 0.0027 * Math.sin(u * Math.PI) + 0.0002, glint, 6, 7);
  });
}

// The fittings swing with their leaves, including the lock and pull opposite the phone.
function innerFittings(left, right) {
  const face = facing([0, 0, -0.063], [0, 0, -1]);    // seen from the room: x runs to the left leaf's hinge, z out of the door
  for (const [door, s] of [[left, -1], [right, 1]]) {
    const iron = yard(door, 'tardis-door-iron');
    if (s < 0) telephone(iron);
    iron.metal(face, (c) => {
      const span = (a, b) => (s < 0 ? [-b, -a] : [a, b]);
      for (const y of [0.32, 1.073, 1.82]) {
        c.plate(...span(0.003, 0.024), y - 0.031, y + 0.031, 0, 0.004, M.iron, 0.001, M.iron);
        c.pipe([[0, y - 0.035, 0.005], [0, y + 0.035, 0.005]], 0.005, M.iron, 8);
        for (const dy of [-0.019, 0.019]) c.bolt(s * 0.015, y + dy, 0.004, 0.003, M.steel);
      }
      c.plate(...span(0.045, 0.485), 0.108, 0.232, 0, 0.004, M.brass, 0.002);
      for (const dx of [0.065, 0.2, 0.33, 0.465]) for (const y of [0.122, 0.218]) c.turned(s * dx, y, [[0.006, 0.004, M.steel, 0.9], [0.0045, 0.0058, M.steel, 1], [0, 0.0055, M.deep, 0.7]], 8);
      if (s > 0) {
        const [x, y] = [0.456, 0.98];
        c.plate(x - 0.058, x + 0.05, y - 0.085, y + 0.085, 0, 0.034, M.iron, 0.006, M.iron);
        c.plate(x - 0.048, x + 0.04, y - 0.075, y + 0.075, 0.034, 0.038, M.dull, 0.003, M.iron);
        for (const dx of [-0.049, 0.041]) for (const dy of [-0.076, 0.076]) c.turned(x + dx, y + dy, [[0.0055, 0.034, M.steel, 0.9], [0.004, 0.0375, M.steel, 1], [0, 0.037, M.deep, 0.7]], 8);
        c.turned(x - 0.018, y + 0.032, [[0.021, 0.038, M.bronze, 0.8], [0.018, 0.043, M.bronze, 1], [0.0085, 0.046, M.bronze, 0.9], [0.008, 0.058, M.bronze, 0.9], [0.018, 0.066, M.bronze, 1], [0.0235, 0.078, M.bronze, 1], [0.021, 0.09, M.bronze, 1], [0.011, 0.0965, M.bronze, 1], [0, 0.0975, M.dull, 1]], 22);
        c.turned(x - 0.012, y - 0.034, [[0.017, 0.038, M.brass, 0.9], [0.0155, 0.041, M.brass, 1], [0.0045, 0.0412, M.brass, 1], [0.0042, 0.036, M.deep, 0.2], [0, 0.036, M.deep, 0.2]], 18);
        c.quad([x - 0.0145, y - 0.0525, 0.0414], [x - 0.0095, y - 0.0525, 0.0414], [x - 0.0105, y - 0.036, 0.0414], [x - 0.0135, y - 0.036, 0.0414], M.deep, 0.2);
        // The pull under it, its grip bright with use.
        c.pipe([[x, 0.72, 0.0], [x, 0.722, 0.035], [x, 0.75, 0.05], [x, 0.85, 0.05], [x, 0.878, 0.035], [x, 0.88, 0.0]], 0.0085, M.brass, 10, 30);
        for (const dy of [0.72, 0.88]) c.turned(x, dy, [[0.02, 0, M.brass, 0.7], [0.018, 0.006, M.brass, 1], [0.01, 0.008, M.brass, 1]], 14);
      }
    });
    iron.done();
  }
}

// The inside of the police box doors, set in the bulkhead at the top of the ramp. They are the
// box's own front doors, both faces of them, standing where the box's doors stand once the box is
// moved into the room (THRESHOLD.room minus THRESHOLD.ship), so the doors seen from the hangar
// through the doorway are these, swinging in as the box's swing in. Inside they are painted
// grey-green, and over them the back of the sign box is a black band, the
// sign's words lit through it and reversed (14), set in a dark iron surround in the bulkhead.
// Returns the two hinges, left then right seen from outside, the windows' inner panes and the
// light let in across the landing.
export function innerDoors(scene, mats) {
  const { room, ship, scale } = THRESHOLD;
  const size = SIZE * scale;                        // inside, the doors are at the prop's own size
  const half = THRESHOLD.half * scale;
  const top = room[1] + THRESHOLD.high * scale;
  const gap = DOOR * size;                          // half the box's front: both doors stand in the opening
  const band = room[1] - scale * ship[1] + 2.43;     // the back of the sign band over the doors, where the roundels' band over them ends
  const wall = [PIT, Math.max(EAVE, band + 0.26)];  // the bulkhead's foot and top: up past the band, not at the eave (13, 14)
  const across = BULKHEAD.half;                     // half its width: the flat wall, meeting the round wall at both ends
  const back = room[2] + 0.16 * size;               // its middle, just behind the doors
  box(scene, across - gap, wall[1] - wall[0], 0.25, mats.panel, -(across + gap) / 2, (wall[0] + wall[1]) / 2, back);
  box(scene, across - gap, wall[1] - wall[0], 0.25, mats.panel, (across + gap) / 2, (wall[0] + wall[1]) / 2, back);
  box(scene, gap * 2, wall[1] - top, 0.25, mats.panel, 0, (wall[1] + top) / 2, back);
  box(scene, gap * 2, room[1] - wall[0], 0.25, mats.panel, 0, (wall[0] + room[1]) / 2, back);
  // The recess the doors stand in: two olive-bronze jambs proud of the bulkhead, outboard of the
  // iron surround so the blue posts show between them, up to the surround's head. The black
  // band carries the reversed words with the bulbs standing just in front of them.
  const reveal = 0.14;
  const face = back - 0.125 - reveal / 2;
  const jamb = 0.88 * size + 0.08;                  // the jambs' middles: clear of the surround and of the open leaves
  const head = band - 2.43 + 2.58 * size;            // the surround's top, in the room
  for (const sx of [-1, 1]) box(scene, 0.14, head - room[1], reveal, mats.rib, sx * jamb, (room[1] + head) / 2, face);
  const inner = new THREE.Group();
  inner.name = 'tardis-doors';
  inner.position.set(room[0] - scale * ship[0], room[1] - scale * ship[1], room[2] - scale * ship[2]);
  inner.scale.setScalar(size);
  scene.add(inner);
  const outer = paints(0.1);
  const within = insidePaint();
  // Blue-black posts, a narrow stop on each, and a deep lintel beneath the sign.
  const frame = heap(inner);
  for (const sx of [-1, 1]) {
    frame.put(within.post, new THREE.BoxGeometry(0.16, 2.28, 0.16), [sx * 0.6, 1.24, 0.6]);
    frame.put(within.post, new THREE.BoxGeometry(0.03, 1.88, 0.04), [sx * 0.535, 1.08, 0.505]);
  }
  frame.put(outer.black, new THREE.BoxGeometry(1.04, 0.36, 0.15), [0, 2.2, 0.6]);
  frame.put(within.post, new THREE.BoxGeometry(1.36, 0.05, 0.2), [0, 2.4, 0.6]);
  frame.put(within.post, new THREE.BoxGeometry(1.36, 0.068, 0.065), [0, 2.038, 0.5]);
  // Smooth blue-black paint on the surround and the posts beside it, its edges a little rubbed.
  const iron = look('#141B29', 0.12, 0.48);
  const rubbed = look('#4C5A78', 0.15, 0.5);
  const domed = look('#5A6376', 0.15, 0.6);
  const post = (0.88 * size + 0.08) / size;
  const front = 0.57 - (face - reveal / 2 - inner.position.z) / size;   // the jambs' faces, from this one
  const cast = yard(inner, 'tardis-doors-surround', { keep: true });
  cast.metal(facing([0, 0, 0.57], [0, 0, -1]), (c) => {
    for (const sx of [-1, 1]) {
      const span = (a, b) => (sx < 0 ? [-b, -a] : [a, b]);
      c.plate(...span(0.682, 0.88), 0, 2.375, -0.05, 0, iron, 0.008, iron);
      c.plate(...span(0.835, 0.875), 0, 2.375, 0, 0.014, iron, 0.005, M.iron);
      const rivet = (x, y, z, r) => c.turned(sx * x, y, [[r, z, domed, 0.6], [r * 0.86, z + r * 0.36, domed, 0.9], [r * 0.45, z + r * 0.6, domed], [0, z + r * 0.68, domed]], 10);
      for (let k = 0; k < 6; k += 1) rivet(0.765, 0.27 + k * 0.39, 0, 0.012);
      // The post at the wall's edge: a plate up the jamb, a rubbed bead down its near side, and a row of rivets.
      const [near, far] = [post - 0.07 / size, post + 0.07 / size];
      c.plate(...span(near, far), room[1] / size - inner.position.y / size, 2.58, front - 0.02, front + 0.012, iron, 0.006, rubbed);
      c.plate(...span(near, near + 0.03), room[1] / size - inner.position.y / size, 2.58, front + 0.012, front + 0.022, iron, 0.005, rubbed);
      for (let k = 0; k < 6; k += 1) rivet(far - 0.045, 0.27 + k * 0.39, front + 0.012, 0.015);
    }
    c.plate(-0.88, 0.88, 2.381, 2.58, -0.05, 0, iron, 0.008, iron);
    c.plate(-0.86, 0.86, 2.535, 2.57, 0, 0.014, iron, 0.005, M.iron);
  });
  cast.done();
  sign(inner, 1.04, 0.16, drawBand, { y: 2.173, z: 0.517, ry: Math.PI, ppm: 650 }).name = 'tardis-band';
  // Amber bulbs in dark sockets, with hot cores against the reversed letters.
  const bulb = basic('#FFFFFF', { fog: false });
  bulb.map = canvasTex(32, 64, (pen, w, h) => {
    const amber = pen.createLinearGradient(0, 0, 0, h);
    amber.addColorStop(0, '#883918');
    amber.addColorStop(0.38, '#F39850');
    amber.addColorStop(0.68, '#D96A3C');
    amber.addColorStop(1, '#77341F');
    pen.fillStyle = amber;
    pen.fillRect(0, 0, w, h);
  });
  const hot = basic('#FFE4B9', { fog: false });
  for (const x of [-0.45, -0.15, 0.15, 0.45]) {
    frame.put(outer.black, new THREE.CylinderGeometry(0.015, 0.021, 0.055, 10), [x, 2.099, 0.488]);
    frame.put(outer.brass, new THREE.CylinderGeometry(0.016, 0.016, 0.005, 12), [x, 2.123, 0.488]);
    frame.put(bulb, new THREE.SphereGeometry(0.017, 12, 7), [x, 2.145, 0.488], [0, 0, 0], [1, 1.55, 1]);
    frame.put(hot, new THREE.SphereGeometry(0.008, 10, 5), [x, 2.145, 0.472], [0, 0, 0], [1, 1.7, 1]);
    glow(inner, '#FF5A27', 0.15, x, 2.146, 0.461, 0.56);
  }
  frame.done();
  // The two leaves on their hinges: the outer face as on the box, and the inner face laid over
  // the slab's other side.
  const outside = drawn(...PANE, drawWindow, 300);
  const pane = drawn(...PANE, drawPanes, 740);
  const hinges = [-1, 1].map((side) => {
    const door = hinge(inner, side * DOOR, 0, 0.6);
    leaf(door, side, outer, outside);
    innerLeaf(door, side, within, pane);
    return door;
  });
  frontFittings(hinges[0], hinges[1], outer);
  innerFittings(hinges[0], hinges[1]);
  // What comes in from outside while they stand open, across the landing to its edge.
  const daylight = new THREE.MeshBasicMaterial({ map: canvasTex(32, 128, drawDaylight), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const [x0, y0, z0] = room;
  const floor = new THREE.BufferGeometry();
  const corners = [[-half, z0 - 0.02], [half, z0 - 0.02], [half * 1.45, HEAD], [-half * 1.45, HEAD]].map(([x, z]) => [x0 + x, y0 + 0.014, z]);
  floor.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((i) => corners[i]), 3));
  floor.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((i) => [[0, 0], [1, 0], [1, 1], [0, 1]][i]), 2));
  const lit = new THREE.Mesh(floor, daylight);
  lit.visible = false;
  scene.add(lit);
  return { left: hinges[0], right: hinges[1], lit, panes: [pane], open: 0, strength: HANGAR.strength };
}

///////////////
// What is outside, seen from in
///////////////

// The light through the doors' frosted panes and across the landing, by where the box is. The
// hangar's white light passes through the amber inner glass. In orbit
// the panes are dark, with the sun's colour in them, and so is the light let in. Taking off and
// landing, the vortex's fire and blue flicker in the glass.
const HANGAR = { panes: '#ECEEF2', light: '#C8D8F0', strength: 0.4 };
const ORBIT = { panes: 0.2, strength: 0.55 };
const FIRE = new THREE.Color(1.0, 0.5, 0.16);
const ICE = new THREE.Color(0.3, 0.52, 1.0);
const TINT = new THREE.Color();

// `doors` is what inside() returned, or nothing where no room is built. Every frame while aboard.
export function idle(t, doors, drive = {}) {
  if (!doors) return;
  const flying = drive.phase === 'lift' || drive.phase === 'vortex' || drive.phase === 'land';
  if (flying) {
    const flicker = 0.5 + 0.5 * Math.sin(t * 9.3) * Math.sin(t * 3.1 + 1.2);
    TINT.copy(FIRE).lerp(ICE, flicker).multiplyScalar(0.45 + 0.55 * (drive.flight ?? 1) * (0.6 + 0.4 * Math.sin(t * 23)));
    doors.strength = HANGAR.strength;
  } else if (drive.outside === 'orbit') {
    TINT.set(drive.sky ?? '#FFE2A8').multiplyScalar(ORBIT.panes);
    doors.lit.material.color.set(drive.sky ?? '#FFE2A8');
    doors.strength = ORBIT.strength;
  } else {
    TINT.set(HANGAR.panes);
    doors.lit.material.color.set(HANGAR.light);
    doors.strength = HANGAR.strength;
  }
  for (const pane of doors.panes) pane.color.copy(TINT);
  doors.lit.material.opacity = doors.open * doors.strength;
}

// The doors `ajar` open, 0 shut to 1 wide: both swing inward, the left one with its notice the
// mirror of the right, so the owner walks through the whole front. The box's own swing into the
// box and the ones in the room into the room the same way. `inner` is what inside() returned.
export function swing(ajar, parts, inner) {
  for (const pair of [parts, inner]) {
    if (!pair?.left) continue;
    const open = (pair === inner ? INNER_OPEN : OPEN) * ajar;
    pair.right.rotation.y = -open;
    pair.left.rotation.y = open;
  }
  if (!inner?.lit) return;
  inner.open = ajar;
  inner.lit.visible = ajar > 0;
  inner.lit.material.opacity = ajar * (inner.strength ?? HANGAR.strength);
  inner.lit.scale.x = 0.1 + 0.9 * ajar;
}

// The doors can be clicked from inside: they open, or shut.
export const controls = [{ id: 'doors', part: 'tardis-doors', kind: 'doors', label: 'The doors', act: 'doors', seconds: 0.2 }];

///////////////
// Leaving the berth
///////////////

// While the box is see-through, only its nearest surfaces are drawn, so it fades as one thing
// rather than showing its own insides: a copy of every surface that only fills the depth is
// drawn just before it. Made the first time it is needed.
function veil(parts, on) {
  if (!parts.veil) {
    const fill = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });
    const meshes = [];
    parts.body.traverse((child) => {
      // Clear glass and spill light must never mask the bulb or panes behind them.
      if (child.isMesh && child.material.depthWrite) meshes.push(child);
    });
    parts.veil = meshes.map((mesh) => {
      const copy = new THREE.Mesh(mesh.geometry, fill);
      copy.renderOrder = 1;
      copy.visible = false;
      mesh.add(copy);
      return { mesh, copy };
    });
  }
  if (parts.veiled === on) return;
  parts.veiled = on;
  for (const { mesh, copy } of parts.veil) {
    copy.visible = on;
    mesh.renderOrder = on ? 2 : 0;
  }
}

// As the series shows it (35, 36): a slow fade over several seconds, the box going out and coming
// back six times, each time fainter, its lamp flaring at every ebb, and then it is gone. Coming
// back is the same, played the other way.
const PULSES = 6;
export const depart = {
  style: 'vanish',
  seconds: 7,
  frame(p, parts) {
    const ebb = 0.5 - 0.5 * Math.cos(p * PULSES * Math.PI * 2);
    const left = Math.max(0, 1 - p) ** 0.85;
    const seen = p <= 0 ? 1 : left * (1 - 0.7 * ebb) * Math.min(1, (1 - p) * 6);
    if (parts.body) veil(parts, seen < 0.999);
    for (const item of parts.skin) {
      const clear = item.transparent || seen < 0.999;
      if (item.material.transparent !== clear) {
        item.material.transparent = clear;
        item.material.needsUpdate = true;
      }
      item.material.opacity = item.opacity * (item.keep ? Math.min(1, seen * 2.2) : seen);
    }
    parts.shine?.(p <= 0 ? 0 : 1);
    const flare = p <= 0 ? 0 : 0.25 + 0.75 * ebb;
    if (p > 0) parts.lamp.color.copy(parts.lit).multiplyScalar(0.6 + 0.9 * flare);
    parts.halo.material.opacity = p <= 0 ? 0 : (0.3 + 0.7 * flare) * Math.min(1, seen * 3);
    parts.halo.scale.setScalar(p <= 0 ? 0.9 : 0.9 + 1.3 * flare);
    if (parts.star) parts.star.material.opacity = p <= 0 ? 0 : Math.min(1, (0.6 + 0.4 * flare) * Math.min(1, seen * 3));
  },
};

// The doors seen from inside, in the console room's zone.
export function inside({ zones, mats }) {
  return innerDoors(zones.console, mats);
}
