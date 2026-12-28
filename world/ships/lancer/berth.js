// The Lancer's berth: the ground equipment that stays on the deck while it flies, as a fighter's
// stand on a flight line has it (frames 10, 11, 13, 37, 39). Yellow chocks fore and aft of every
// wheel, tied in pairs; a ground power cart off the starboard nose with its panel turned to the jet
// and its cable run along the deck and up into an open receptacle on the starboard flank; a red
// blank in the starboard intake mouth, the port one pulled and lying on the deck aft of the ladder,
// and a red cover on the pitot, each with its "remove before flight" streamer; the painted lead-in line, the nose wheel's stop bar, the main wheels' marks and the
// stand-off box round the jet; the yellow tool drum on its dolly by the starboard main leg; the
// extinguisher on its stand ahead of the starboard wing.
//
// Everything is built in ground() groups (stock.js), so it stays on the deck when the ship lifts.
// The blanks, the pitot cover, the cable and the open receptacle are pulled before flight: they
// hide once drive.phase is anything but 'docked', and the cart's status lamp turns from green to
// amber. Nothing stands on the ladder band, on the way round (PORCH.via) or between PORCH.stand
// and the ladder's foot: all of it but the blanks, the pitot cover and the port chocks is on the
// starboard side. Nothing reaches past the hull's own bounds, so sizes.json is unchanged by it.
//
// What this file gives:
//   outside(g, m)                   builds into the hull (in ground groups) and returns what idle moves
//   idle(t, own, drive)             every frame aboard: the pulled things hide off the berth
import { THREE, std, place, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { ground } from '../stock.js';
import { GEAR, INTAKE, PITOT, BODY, onSkin } from './plan.js';
import { PAL, STENCIL, CODE, mats, lit, batch, hash, hazard } from './kit.js';

///////////////
// Where it all stands
///////////////

const NOSE_Y = BODY[BODY.length - 1][1];                   // the radome's tip, where the pitot runs
const CART = { at: [-3.45, 7.30], long: 1.90, wide: 1.10, deck: 0.36, top: 0.98, wheel: 0.20 };
const DRUM = { at: [-2.55, -2.45], r: 0.31, low: 0.13, high: 0.74 };
const BOTTLE = { at: [-5.30, 5.50], yaw: -Math.PI / 4 };   // the extinguisher's stand, its face to the aisle
const PORT = { z: 3.70, turn: -2.0 };                      // the ground power receptacle, low on the starboard flank
const BOX = { x: 6.0, z0: -9.25, z1: 9.45, line: 0.12 };   // the stand-off box, inside the hull's bounds
const LEAD = { z0: GEAR.nose.at[1], z1: 9.45, half: 0.075, edge: 0.035 };
const PAINT_Y = 0.022;                                     // the paint over the deck
const TAG = { wide: 0.075 };                               // a streamer's width

///////////////
// The atlas: every face drawn on one canvas, so the labels, the streamers, the cart's panels, the
// drum's side and the deck paint are one material
///////////////

const W = 512;
const H = 1024;
// Regions in canvas pixels [x0, y0, x1, y1].
const R = {
  streamer: [0, 0, 96, 896],
  yellow: [0, 896, 32, 1024],
  white: [32, 896, 64, 1024],
  black: [64, 896, 96, 1024],
  blank: [96, 0, 352, 256],
  fire: [352, 0, 512, 256],
  panel: [96, 256, 512, 512],
  louvres: [96, 512, 512, 768],
  drum: [96, 768, 512, 1024],
};
// A region as uv [u0, v0, u1, v1], pulled in by `inset` pixels so mipmaps do not bleed.
const uvOf = ([x0, y0, x1, y1], inset = 2) => [(x0 + inset) / W, 1 - (y1 - inset) / H, (x1 - inset) / W, 1 - (y0 + inset) / H];

const RED = '#B8261E';
const OLIVE = '#66704A';

function drawStreamer(pen, [x0, y0, x1, y1]) {
  const [w, h] = [x1 - x0, y1 - y0];
  pen.fillStyle = RED;
  pen.fillRect(x0, y0, w, h);
  pen.fillStyle = '#F1EEE8';
  pen.fillRect(x0 + 6, y0, 4, h);
  pen.fillRect(x1 - 10, y0, 4, h);
  pen.save();
  pen.translate(x0 + w / 2, y0 + h / 2);
  pen.rotate(Math.PI / 2);
  const words = 'REMOVE BEFORE FLIGHT';
  text(pen, words, 0, 2, { font: fitFont(pen, words, h - 60, 50, STENCIL, 700, 2), color: '#F1EEE8', align: 'center', base: 'middle', track: '2px' });
  pen.restore();
}

function drawBlank(pen, [x0, y0, x1, y1]) {
  const [w, h] = [x1 - x0, y1 - y0];
  pen.fillStyle = RED;
  pen.fillRect(x0, y0, w, h);
  pen.strokeStyle = '#F1EEE8';
  pen.lineWidth = 5;
  pen.strokeRect(x0 + 14, y0 + 14, w - 28, h - 28);
  ['REMOVE', 'BEFORE', 'FLIGHT'].forEach((word, i) => {
    text(pen, word, x0 + w / 2, y0 + 62 + i * 54, { font: fitFont(pen, word, w - 60, 50, STENCIL, 700, 2), color: '#F1EEE8', align: 'center', base: 'middle', track: '2px' });
  });
  text(pen, CODE, x0 + w / 2, y1 - 30, { font: fitFont(pen, CODE, w - 90, 22, STENCIL, 700, 1), color: '#F1EEE8', align: 'center', base: 'middle' });
}

function drawFire(pen, [x0, y0, x1, y1]) {
  const [w, h] = [x1 - x0, y1 - y0];
  pen.fillStyle = '#C21F18';
  pen.fillRect(x0, y0, w, h);
  pen.strokeStyle = '#F4F1EC';
  pen.lineWidth = 5;
  pen.strokeRect(x0 + 9, y0 + 9, w - 18, h - 18);
  text(pen, 'FIRE', x0 + w / 2, y0 + 48, { font: fitFont(pen, 'FIRE', w - 36, 46, STENCIL, 700, 2), color: '#F4F1EC', align: 'center', base: 'middle', track: '2px' });
  // The bottle's sign: a bottle with its horn.
  pen.fillStyle = '#F4F1EC';
  pen.fillRect(x0 + w / 2 - 18, y0 + 92, 36, 92);
  pen.fillRect(x0 + w / 2 - 8, y0 + 80, 16, 14);
  pen.fillRect(x0 + w / 2 + 6, y0 + 84, 30, 7);
  pen.fillRect(x0 + w / 2 + 30, y0 + 84, 7, 40);
  text(pen, 'EXTINGUISHER', x0 + w / 2, y1 - 40, { font: fitFont(pen, 'EXTINGUISHER', w - 32, 20, STENCIL, 700, 1), color: '#F4F1EC', align: 'center', base: 'middle' });
}

function drawPanel(pen, [x0, y0, x1, y1]) {
  const [w, h] = [x1 - x0, y1 - y0];
  pen.fillStyle = '#2A2E2A';
  pen.fillRect(x0, y0, w, h);
  pen.strokeStyle = '#8C9284';
  pen.lineWidth = 4;
  pen.strokeRect(x0 + 6, y0 + 6, w - 12, h - 12);
  // The title plate.
  pen.fillStyle = '#D9DCD2';
  pen.fillRect(x0 + 18, y0 + 18, w - 36, 34);
  const title = 'LN GROUND POWER  28V DC';
  text(pen, title, x0 + w / 2, y0 + 36, { font: fitFont(pen, title, w - 60, 24, STENCIL, 700, 1), color: '#1E211D', align: 'center', base: 'middle' });
  // Three gauges, each with its scale and needle.
  ['VOLTS', 'AMPS', 'LOAD'].forEach((label, i) => {
    const [cx, cy, r] = [x0 + 56 + i * 92, y0 + 112, 34];
    pen.fillStyle = '#EDEFE8';
    pen.beginPath();
    pen.arc(cx, cy, r, 0, Math.PI * 2);
    pen.fill();
    pen.strokeStyle = '#121412';
    pen.lineWidth = 2;
    for (let k = 0; k <= 8; k += 1) {
      const a = Math.PI * (0.8 + (1.4 * k) / 8);
      pen.beginPath();
      pen.moveTo(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72);
      pen.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
      pen.stroke();
    }
    const a = Math.PI * (0.8 + 1.4 * (0.35 + 0.2 * i));
    pen.strokeStyle = '#C8231B';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82);
    pen.stroke();
    text(pen, label, cx, cy + r + 16, { font: fitFont(pen, label, 80, 18, STENCIL, 700, 1), color: '#D9DCD2', align: 'center', base: 'middle' });
  });
  // The readout, lit.
  pen.fillStyle = '#0B0D0B';
  pen.fillRect(x1 - 118, y0 + 80, 96, 46);
  text(pen, '28.4', x1 - 70, y0 + 104, { font: fitFont(pen, '28.4', 84, 36, STENCIL, 700, 1), color: PAL.amber, align: 'center', base: 'middle' });
  // A row of switches with their legends, and the stop button.
  ['MAIN', 'AUX', 'TEST', 'LAMP'].forEach((label, i) => {
    const cx = x0 + 40 + i * 62;
    const cy = y1 - 62;
    pen.fillStyle = '#6E7369';
    pen.fillRect(cx - 12, cy - 16, 24, 32);
    pen.fillStyle = '#D9DCD2';
    pen.fillRect(cx - 3, cy - 24, 6, 18);
    text(pen, label, cx, cy + 32, { font: fitFont(pen, label, 56, 16, STENCIL, 700, 1), color: '#D9DCD2', align: 'center', base: 'middle' });
  });
  const [sx, sy] = [x1 - 70, y1 - 58];
  pen.fillStyle = PAL.hazard;
  pen.beginPath();
  pen.arc(sx, sy, 34, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = '#C8231B';
  pen.beginPath();
  pen.arc(sx, sy, 22, 0, Math.PI * 2);
  pen.fill();
  text(pen, 'STOP', sx, sy, { font: fitFont(pen, 'STOP', 36, 14, STENCIL, 700, 0), color: '#F1EEE8', align: 'center', base: 'middle' });
}

function drawLouvres(pen, [x0, y0, x1, y1]) {
  const [w, h] = [x1 - x0, y1 - y0];
  pen.fillStyle = OLIVE;
  pen.fillRect(x0, y0, w, h);
  // Two grilles of slats, each slat a shadow under a lit lip.
  for (const gx of [x0 + 20, x0 + w / 2 + 8]) {
    pen.fillStyle = '#3B4229';
    pen.fillRect(gx, y0 + 20, w / 2 - 28, 138);
    for (let y = y0 + 26; y < y0 + 152; y += 14) {
      pen.fillStyle = '#1F2416';
      pen.fillRect(gx + 4, y, w / 2 - 36, 7);
      pen.fillStyle = '#8A9468';
      pen.fillRect(gx + 4, y + 7, w / 2 - 36, 3);
    }
  }
  text(pen, 'GPU 2', x0 + 26, y0 + 186, { font: fitFont(pen, 'GPU 2', 140, 34, STENCIL, 700, 2), color: '#1E211D', align: 'left', base: 'middle', track: '2px' });
  const keep = 'KEEP CLEAR OF INTAKES';
  text(pen, keep, x1 - 22, y0 + 186, { font: fitFont(pen, keep, w - 200, 20, STENCIL, 700, 1), color: '#1E211D', align: 'right', base: 'middle' });
  hazard(pen, x0, y1 - 40, w, 40, 10);
}

function drawDrum(pen, [x0, y0, x1, y1]) {
  const [w, h] = [x1 - x0, y1 - y0];
  pen.fillStyle = '#D9A81E';
  pen.fillRect(x0, y0, w, h);
  // Wear: the paint chipped back to black round the rim and the foot in ragged patches, each a
  // cluster of small chips, and a few runs of grime down the middle.
  const chip = (cx, cy, s, seed) => {
    pen.beginPath();
    for (let k = 0; k < 7; k += 1) {
      const a = (k / 7) * Math.PI * 2;
      const r = s * (0.45 + hash(seed + k) * 0.8);
      pen[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r * 1.6, cy + Math.sin(a) * r);
    }
    pen.closePath();
    pen.fill();
  };
  for (let i = 0; i < 26; i += 1) {
    const top = i % 3 !== 0;
    const cx = x0 + hash(i * 7) * w;
    const cy = top ? y0 + 10 + hash(i * 7 + 1) * h * 0.22 : y1 - 6 - hash(i * 7 + 1) * h * 0.2;
    pen.fillStyle = hash(i * 7 + 2) > 0.3 ? 'rgba(24,21,16,0.92)' : 'rgba(96,70,26,0.85)';
    for (let k = 0; k < 6; k += 1) chip(cx + (hash(i * 31 + k) - 0.5) * 34, cy + (hash(i * 37 + k) - 0.5) * 18, 3 + hash(i * 41 + k) * 7, i * 53 + k * 11);
  }
  pen.fillStyle = 'rgba(40,32,18,0.35)';
  for (let i = 0; i < 9; i += 1) pen.fillRect(x0 + hash(i + 900) * w, y0 + h * 0.25, 2 + hash(i + 950) * 4, h * (0.2 + hash(i + 990) * 0.35));
  // The rolling hoops.
  pen.fillStyle = 'rgba(120,90,20,0.8)';
  pen.fillRect(x0, y0 + h * 0.36, w, 4);
  pen.fillRect(x0, y0 + h * 0.68, w, 4);
  // The paper label, the stencilled TOOLS and the drum's number sprayed on by hand.
  pen.fillStyle = '#E9E6DA';
  pen.fillRect(x0 + w * 0.56, y0 + 70, 62, 96);
  pen.fillStyle = '#7A7A72';
  for (let k = 0; k < 6; k += 1) pen.fillRect(x0 + w * 0.56 + 8, y0 + 82 + k * 13, 46 - (k % 3) * 9, 4);
  pen.fillStyle = '#C8231B';
  pen.fillRect(x0 + w * 0.56 + 40, y0 + 146, 14, 12);
  text(pen, 'TOOLS', x0 + w * 0.13, y0 + 92, { font: fitFont(pen, 'TOOLS', w * 0.2, 30, STENCIL, 700, 2), color: '#16140F', align: 'center', base: 'middle', track: '2px' });
  pen.strokeStyle = '#141210';
  pen.lineWidth = 9;
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  const [sx, sy] = [x0 + w * 0.4, y0 + 78];
  pen.beginPath();
  pen.moveTo(sx - 18, sy + 4);
  pen.quadraticCurveTo(sx + 4, sy - 16, sx + 20, sy + 6);
  pen.quadraticCurveTo(sx + 22, sy + 30, sx - 2, sy + 36);
  pen.quadraticCurveTo(sx + 30, sy + 44, sx + 22, sy + 70);
  pen.quadraticCurveTo(sx + 6, sy + 92, sx - 20, sy + 74);
  pen.stroke();
}

function drawSwatches(pen) {
  for (const [name, color] of [['yellow', '#D8AE22'], ['white', '#D5DADF'], ['black', '#141619']]) {
    const [x0, y0, x1, y1] = R[name];
    pen.fillStyle = color;
    pen.fillRect(x0, y0, x1 - x0, y1 - y0);
  }
}

// The photographed grain each of the berth's surfaces wears over the colour it has (wear.js): ground
// equipment, so handled harder than the jet beside it, its paint knocked through here and there.
const HANDLED = { ship: 'lancer', room: 'room', ahead: 0, scale: 1.1, grime: 0.4, chips: 0, relief: 0.15, spread: 0.2, dirt: '#1D1C18', fill: 0.6 };
const ENAMEL = { set: 'plastic', setScale: 0.4, setStrength: [1.2, 3, 1.6] };
const WORN = {
  atlas: { ...ENAMEL, grime: 0.3, setStrength: [0.8, 2, 1.4] },
  blank: { set: 'canvas', setScale: 0.16, setStrength: [0.8, 2, 1] },           // padded and covered in proofed cloth
  cart: { ...ENAMEL, chips: 0.015 },
  bottle: { ...ENAMEL, grime: 0.2, mirror: 0.3 },
  pale: ENAMEL,
  rope: { set: 'canvas', setScale: 0.06, setStrength: [1.2, 2, 1] },
  cable: { set: 'grit', setScale: 0.3, setStrength: [1, 1.6, 1] },
};

// The berth's own materials, made once and shared by every Lancer built.
let own = null;
function materials() {
  if (own) return own;
  const atlas = std('#FFFFFF', { rough: 0.78, metal: 0.02, flat: false, side: THREE.DoubleSide });
  atlas.map = canvasTex(W, H, (pen) => {
    pen.clearRect(0, 0, W, H);
    drawStreamer(pen, R.streamer);
    drawSwatches(pen);
    drawBlank(pen, R.blank);
    drawFire(pen, R.fire);
    drawPanel(pen, R.panel);
    drawLouvres(pen, R.louvres);
    drawDrum(pen, R.drum);
  });
  atlas.polygonOffset = true;
  atlas.polygonOffsetFactor = -1;
  atlas.polygonOffsetUnits = -1;
  own = {
    atlas,
    blank: std(RED, { rough: 0.8, flat: false }),
    cart: std(OLIVE, { rough: 0.68, metal: 0.12, flat: false }),
    bottle: std('#B8231C', { rough: 0.32, metal: 0.25, flat: false }),
    pale: std('#D6D9DC', { rough: 0.6, metal: 0.1, flat: false }),
    rope: std('#CFC6A8', { rough: 0.9, flat: false }),
    cable: std('#23262A', { rough: 0.6, flat: false }),
  };
  for (const [name, grain] of Object.entries(WORN)) wear(own[name], { ...HANDLED, ...grain });
  return own;
}

///////////////
// Shapes
///////////////

const V = (a) => new THREE.Vector3(...a);

// The polygon `poly` with each corner cut back by up to `r` along both its edges.
const cut = (poly, r) => poly.flatMap((at, i) => [poly[(i + poly.length - 1) % poly.length], poly[(i + 1) % poly.length]].map((to) => {
  const long = Math.hypot(to[0] - at[0], to[1] - at[1]);
  const share = Math.min(r, long * 0.4) / long;
  return [at[0] + (to[0] - at[0]) * share, at[1] + (to[1] - at[1]) * share];
}));

// The convex polygon `poly` drawn in by `r` all round.
function inset(poly, r) {
  const area = poly.reduce((sum, [u, v], i) => sum + u * poly[(i + 1) % poly.length][1] - v * poly[(i + 1) % poly.length][0], 0);
  const outward = poly.map(([u, v], i) => {
    const [x, y] = poly[(i + 1) % poly.length];
    const long = Math.hypot(x - u, y - v) * Math.sign(area);
    return [(y - v) / long, (u - x) / long];
  });
  return poly.map(([u, v], i) => {
    const [a, b] = [outward[(i + poly.length - 1) % poly.length], outward[i]];
    const k = r / (1 + a[0] * b[0] + a[1] * b[1]);
    return [u - (a[0] + b[0]) * k, v - (a[1] + b[1]) * k];
  });
}

// A convex solid with its edges eased: the polygon `poly` [[u, v], ...] stood `depth` deep, each
// corner put in the hull by to(u, v, w) with w from -depth / 2 to depth / 2. Every edge is cut back
// by `r` and the light rolled round it, so it takes a dozen faces where a rounded box takes a
// hundred; a polygon already drawn as a curve says so (`curved`) and only its two rims are eased.
// Every face is wound outward.
function moulded(poly, depth, to, r, curved = false) {
  const full = curved ? poly : cut(poly, r);
  const small = inset(full, r * 0.6);
  const rings = [[small, -depth / 2], [full, -depth / 2 + r], [full, depth / 2 - r], [small, depth / 2]].map(([ring, w]) => ring.map(([u, v]) => V(to(u, v, w))));
  const mid = rings.flat().reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / (full.length * 4));
  const points = [];
  const tri = (a, b, c) => {
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    const out = a.clone().add(b).add(c).multiplyScalar(1 / 3).sub(mid);
    for (const p of n.dot(out) < 0 ? [a, c, b] : [a, b, c]) points.push(p.x, p.y, p.z);
  };
  for (let i = 0; i < full.length; i += 1) {
    const j = (i + 1) % full.length;
    for (let k = 0; k < 3; k += 1) {
      tri(rings[k][i], rings[k][j], rings[k + 1][j]);
      tri(rings[k][i], rings[k + 1][j], rings[k + 1][i]);
    }
    if (i > 0 && j > 0) for (const end of [rings[0], rings[3]]) tri(end[0], end[i], end[j]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  return smoothed(geometry, 1.15);
}

// A box w by h by d with its edges eased, for the many small fittings.
const eased = (w, h, d, r = Math.min(w, h, d) * 0.25) => moulded([[w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2], [w / 2, -h / 2]], d, (u, v, z) => [u, v, z], r);

// A shape turned about the y axis from its profile [[r, y], ...], listed from the foot up.
const turned = (profile, sides) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);

// A flat four-cornered face from the atlas: corners in order round it, uv [u0, v0, u1, v1] laid
// from the first corner (u0, v0) to the third (u1, v1).
function quad(b, material, [p0, p1, p2, p3], [u0, v0, u1, v1]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([...p0, ...p1, ...p2, ...p0, ...p2, ...p3], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1], 2));
  geometry.computeVertexNormals();
  b.add(geometry, material);
}

// Paint on the deck: a rect x0 to x1, z0 to z1, in one of the atlas's swatches.
function paint(b, material, x0, z0, x1, z1, swatch, lift = 0) {
  const y = PAINT_Y + lift;
  quad(b, material, [[x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0]], uvOf(R[swatch], 8));
}

// A "remove before flight" streamer hanging from `top`, one length of webbing that drifts aside and
// ripples as it falls, turned `yaw` about the vertical (0: its face to the sides, read from port or
// starboard).
function streamer(b, material, top, long, yaw, drift = [0.04, -0.03]) {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  const [u0, v0, u1, v1] = uvOf(R.streamer);
  const lengths = 6;
  const edge = (k, s) => {
    const fall = k / lengths;
    const aside = Math.sin(fall * Math.PI * 0.75);
    const ripple = 0.012 * Math.sin(fall * Math.PI * 2.5) * fall;
    return [top[0] + drift[0] * aside + s * sin * TAG.wide / 2 + ripple * cos, top[1] - long * fall, top[2] + drift[1] * (aside + fall * 0.4) + s * cos * TAG.wide / 2 - ripple * sin];
  };
  const positions = [];
  const uvs = [];
  for (let k = 0; k < lengths; k += 1) {
    const [high, low] = [k, k + 1].map((at) => v1 - (v1 - v0) * at / lengths);
    const [a, c, d, e] = [edge(k + 1, -1), edge(k + 1, 1), edge(k, 1), edge(k, -1)];
    positions.push(...a, ...c, ...d, ...a, ...d, ...e);
    uvs.push(u0, low, u1, low, u1, high, u0, low, u1, high, u0, high);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  b.add(smoothed(geometry), material);
}

// A cylinder of the atlas, its side mapped onto one region: the drum.
function wrapped(r, h, segments, region) {
  const geometry = new THREE.CylinderGeometry(r, r, h, segments, 1, true);
  const [u0, v0, u1, v1] = uvOf(region);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  return geometry;
}

///////////////
// The parts
///////////////

// Chocks fore and aft of one leg's wheels: a yellow wedge each side of the tyre, its face shaped to
// the tyre's curve, the pair tied by a rope along the outboard side.
function chocks(b, M, own, x, z, r, span, side) {
  const profile = [[0.52 * r, 0], [0.81 * r, 0.40 * r], [1.24 * r, 0.40 * r], [1.48 * r, 0]];
  for (const dir of [-1, 1]) b.add(moulded(profile, span, (u, v, w) => [x + w, v, z + dir * u], 0.02), M.ladder);
  const outboard = x + side * (span / 2 + 0.02);
  b.tube([outboard, 0.05, z - 1.2 * r], [outboard, 0.05, z + 1.2 * r], 0.011, own.rope);
}

// The ground power cart off the starboard nose: an olive box on four wheels with a sloped engine
// cover forward, a yellow tow bar, the panel on the side turned to the jet, louvres on the far
// side, the cable's socket and the status lamp. Returns the lamp.
function cart(b, M, own, stays) {
  const [cx, cz] = CART.at;
  const [hw, hl] = [CART.wide / 2, CART.long / 2];
  const r = CART.wheel;
  b.add(eased(CART.wide, 0.12, CART.long), M.dark, cx, CART.deck - 0.06, cz);
  const back = cz - hl;
  const split = cz + hl - 0.45;
  b.add(roundedBox(CART.wide - 0.08, CART.top - CART.deck, split - back, 0.05), own.cart, cx, (CART.top + CART.deck) / 2, (split + back) / 2);
  // The engine cover, sloping down to the front.
  const cover = [[split, CART.deck], [cz + hl, CART.deck], [cz + hl, CART.deck + 0.34], [split + 0.12, CART.top - 0.08], [split, CART.top - 0.08]];
  b.add(moulded(cover, CART.wide - 0.12, (u, v, w) => [cx + w, v, u], 0.04), own.cart);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const [wx, wz] = [cx + sx * (hw - 0.04), cz + sz * (hl - 0.3)];
      // The tyre, its outer wall and shoulder turned, and the hub set in it.
      const tyre = [[r * 0.6, 0.062], [r - 0.035, 0.07], [r, 0.045], [r, -0.07]];
      b.add(turned(sx > 0 ? tyre.map(([a, y]) => [a, -y]) : tyre.reverse(), 14), M.tyre, wx, r, wz, 0, 0, Math.PI / 2);
      b.add(new THREE.CircleGeometry(r * 0.61, 14), M.metal, wx + sx * 0.061, r, wz, sx * Math.PI / 2);
    }
  }
  // The tow bar, folded down ahead.
  const eye = [cx, 0.16, cz + hl + 0.95];
  for (const sx of [-1, 1]) b.bar([cx + sx * 0.32, CART.deck - 0.08, cz + hl - 0.05], eye, 0.05, 0.05, M.ladder);
  b.add(eased(0.12, 0.05, 0.14), M.ladder, eye[0], eye[1], eye[2]);
  // The panel on the inboard side, the louvres on the outboard side.
  const [pz0, pz1, py0, py1] = [cz - 0.80, cz + 0.05, CART.deck + 0.12, CART.top - 0.06];
  const inX = cx + hw - 0.04 + 0.004;
  quad(b, own.atlas, [[inX, py0, pz1], [inX, py0, pz0], [inX, py1, pz0], [inX, py1, pz1]], uvOf(R.panel));
  const outX = cx - hw + 0.04 - 0.004;
  quad(b, own.atlas, [[outX, CART.deck + 0.06, back + 0.08], [outX, CART.deck + 0.06, split - 0.06], [outX, CART.top - 0.06, split - 0.06], [outX, CART.top - 0.06, back + 0.08]], uvOf(R.louvres));
  // The cable's socket on the inboard side, aft of the panel.
  b.add(new THREE.BoxGeometry(0.08, 0.14, 0.14), M.dark, inX + 0.04, CART.deck + 0.2, back + 0.14);
  // The status lamp on its base on the roof, over the panel.
  b.add(eased(0.14, 0.05, 0.14), M.dark, cx + hw - 0.16, CART.top + 0.025, cz - 0.38);
  const dome = turned([[0.04, -0.04], [0.04, 0.012], [0.026, 0.034], [0, 0.04]], 10);
  return place(stays, new THREE.Mesh(dome, lit(PAL.green)), cx + hw - 0.16, CART.top + 0.09, cz - 0.38, false);
}

// The tool drum by the starboard main leg (frame 13): squat, yellow and worn, on a dolly of three
// castors, its black lid on and a handle on its side.
function drum(b, M, own) {
  const [x, z] = DRUM.at;
  const h = DRUM.high - DRUM.low;
  b.add(wrapped(DRUM.r, h, 20, R.drum), own.atlas, x, DRUM.low + h / 2, z, 2.2);
  // The lid: a black band over the rim, rolled into its domed top.
  b.add(turned([[DRUM.r * 1.03, -0.03], [DRUM.r * 1.03, 0.018], [DRUM.r * 0.96, 0.042], [0, 0.1]], 20), M.dark, x, DRUM.high, z);
  b.add(new THREE.CylinderGeometry(DRUM.r * 0.9, DRUM.r * 0.9, 0.05, 12, 1, true), M.dark, x, DRUM.low - 0.02, z);
  for (let k = 0; k < 3; k += 1) {
    const a = 0.4 + (k * Math.PI * 2) / 3;
    b.add(new THREE.BoxGeometry(0.05, 0.09, 0.07), M.metal, x + Math.cos(a) * DRUM.r * 0.82, 0.045, z + Math.sin(a) * DRUM.r * 0.82, a);
  }
  const a = 2.2 - Math.PI / 2;
  const [hx, hz] = [x + Math.sin(a) * (DRUM.r + 0.03), z + Math.cos(a) * (DRUM.r + 0.03)];
  b.tube([hx - Math.cos(a) * 0.12, DRUM.high - 0.12, hz + Math.sin(a) * 0.12], [hx + Math.cos(a) * 0.12, DRUM.high - 0.12, hz - Math.sin(a) * 0.12], 0.015, M.dark);
}

// The extinguisher on its stand ahead of the starboard wing: a base plate, a post with the red
// FIRE sign on top, and the bottle strapped to it with its valve and hose.
function extinguisher(b, M, own) {
  const [x0, z0] = BOTTLE.at;
  const yaw = BOTTLE.yaw;
  const at = (dx, y, dz) => [x0 + dx * Math.cos(yaw) + dz * Math.sin(yaw), y, z0 - dx * Math.sin(yaw) + dz * Math.cos(yaw)];
  const put = (geometry, material, p, rx = 0, rz = 0) => b.add(geometry, material, p[0], p[1], p[2], yaw, rx, rz);
  put(eased(0.46, 0.04, 0.36), M.dark, at(0, 0.02, 0));
  put(eased(0.06, 1.36, 0.06), own.pale, at(0, 0.72, -0.13));
  put(eased(0.30, 0.40, 0.03), own.pale, at(0, 1.56, -0.12));
  const [fl, fr] = [at(-0.13, 1.38, -0.1), at(0.13, 1.38, -0.1)];
  const [tr, tl] = [at(0.13, 1.74, -0.1), at(-0.13, 1.74, -0.1)];
  quad(b, own.atlas, [fl, fr, tr, tl], uvOf(R.fire));
  // The bottle, its shoulder, its strap, the valve and the hose down to the horn.
  put(turned([[0.095, 0.05], [0.11, 0.075], [0.11, 0.66], [0.088, 0.715], [0.035, 0.76]], 14), own.bottle, at(0, 0, 0.02));
  put(new THREE.CylinderGeometry(0.114, 0.114, 0.04, 14, 1, true), M.dark, at(0, 0.56, 0.02));
  put(new THREE.BoxGeometry(0.06, 0.09, 0.06), M.metal, at(0, 0.8, 0.02));
  const hose = new THREE.CatmullRomCurve3([at(0.03, 0.8, 0.05), at(0.14, 0.62, 0.1), at(0.12, 0.26, 0.12)].map(V));
  b.add(new THREE.TubeGeometry(hose, 5, 0.0125, 5), M.dark);
  put(new THREE.CylinderGeometry(0.035, 0.015, 0.16, 8, 1, true), M.dark, at(0.12, 0.18, 0.12));
}

// The deck paint: the lead-in line on the centreline to the nose wheel's stop bar, a mark across
// each main wheel, and the stand-off box round the jet.
function lines(b, own) {
  const m = own.atlas;
  paint(b, m, -LEAD.half - LEAD.edge, LEAD.z0 - 0.6, LEAD.half + LEAD.edge, LEAD.z1, 'black');
  paint(b, m, -LEAD.half, LEAD.z0 - 0.6 + LEAD.edge, LEAD.half, LEAD.z1, 'yellow', 0.002);
  paint(b, m, -1.0, LEAD.z0 - 0.1, 1.0, LEAD.z0 + 0.1, 'black');
  paint(b, m, -0.96, LEAD.z0 - 0.065, 0.96, LEAD.z0 + 0.065, 'yellow', 0.002);
  for (const side of [-1, 1]) {
    const x = side * GEAR.main.at[0];
    paint(b, m, x - 0.5, GEAR.main.at[1] - 0.05, x + 0.5, GEAR.main.at[1] + 0.05, 'yellow');
  }
  const [x, z0, z1, l] = [BOX.x, BOX.z0, BOX.z1, BOX.line];
  paint(b, m, -x, z0, -x + l, z1, 'white');
  paint(b, m, x - l, z0, x, z1, 'white');
  paint(b, m, -x + l, z0, x - l, z0 + l, 'white');
  paint(b, m, -x + l, z1 - l, x - l, z1, 'white');
}

// A red blank in one intake mouth: a D-shaped plug pushed in to its flange, the flat side to the
// body as the mouth has it (INTAKE), its face lettered, a strap to pull it by and its streamer.
function blank(b, M, own, side) {
  const [x0, ax] = [INTAKE.x0 + 0.025, INTAKE.x1 - INTAKE.x0 - 0.05];
  const [cy, ay] = [(INTAKE.y0 + INTAKE.y1) / 2, (INTAKE.y1 - INTAKE.y0) / 2 - 0.025];
  const n = 3;
  const poly = Array.from({ length: 11 }, (_, k) => {
    const t = -Math.PI / 2 + (k * Math.PI) / 10;
    const [s, c] = [Math.sin(t), Math.cos(t)];
    return [x0 + ax * Math.abs(c) ** (2 / n), cy + ay * Math.sign(s) * Math.abs(s) ** (2 / n)];
  });
  const [back, face] = [INTAKE.lip - 0.10, INTAKE.lip + 0.035];
  b.add(moulded(poly, face - back, (u, v, w) => [side * u, v, (face + back) / 2 + w], 0.03, true), own.blank);
  const [lx0, lx1] = [side * (x0 + 0.06), side * (x0 + 0.44)];
  const [ly0, ly1] = [cy - 0.25, cy + 0.13];
  const z = face + 0.003;
  const [l, r] = side > 0 ? [lx0, lx1] : [lx1, lx0];
  quad(b, own.atlas, [[l, ly0, z], [r, ly0, z], [r, ly1, z], [l, ly1, z]], uvOf(R.blank));
  b.bar([side * (x0 + 0.08), cy + 0.25, face + 0.02], [side * (x0 + 0.42), cy + 0.25, face + 0.02], 0.035, 0.03, M.dark);
  streamer(b, own.atlas, [side * (x0 + 0.34), INTAKE.y0 + 0.06, face + 0.03], 0.86, side * 1.0, [side * 0.05, 0.04]);
}

// The red cover on the pitot probe, over its outer half, and its streamer from the tip.
function pitotCover(b, own) {
  const [z0, z1] = [PITOT.from + (PITOT.to - PITOT.from) * 0.45, PITOT.to];
  const [r, half] = [PITOT.r + 0.022, (z1 - z0) / 2];
  b.add(turned([[r, -half], [r, half - 0.03], [r * 0.6, half - 0.006], [0, half]], 10), own.blank, 0, NOSE_Y, (z0 + z1) / 2, 0, Math.PI / 2);
  streamer(b, own.atlas, [0, NOSE_Y - 0.04, z1 - 0.05], 0.72, 0, [0.02, -0.05]);
}

// The ground power receptacle low on the starboard flank, its door swung open forward and the
// plug in it, and the cable from it down to the deck, along it and up into the cart's socket.
function receptacle(b, M, own) {
  const p = onSkin(PORT.z, PORT.turn);
  const [q1, q2] = [onSkin(PORT.z, PORT.turn - 0.05), onSkin(PORT.z, PORT.turn + 0.05)];
  const n = new THREE.Vector2(q2[1] - q1[1], -(q2[0] - q1[0])).normalize();
  if (n.x * p[0] < 0) n.negate();
  const roll = Math.atan2(n.y, n.x);
  const out = (d, dy = 0, dz = 0) => [p[0] + n.x * d - n.y * dy, p[1] + n.y * d + n.x * dy, p[2] + dz];
  b.add(new THREE.BoxGeometry(0.02, 0.20, 0.24), M.dark, ...out(0.0), 0, 0, roll);
  b.add(new THREE.BoxGeometry(0.17, 0.18, 0.015), M.plate, ...out(0.09, 0, 0.13), 0, 0, roll);
  b.add(eased(0.12, 0.11, 0.11), M.rubber, ...out(0.07), 0, 0, roll);
  const [cx, cz] = CART.at;
  const socket = [cx + CART.wide / 2 + 0.02, CART.deck + 0.2, cz - CART.long / 2 + 0.14];
  const start = out(0.13, -0.02);
  const path = new THREE.CatmullRomCurve3([
    V(start),
    V([start[0] - 0.06, start[1] - 0.35, start[2] + 0.04]),
    V([start[0] - 0.22, 0.45, start[2] + 0.16]),
    V([start[0] - 0.34, 0.04, start[2] + 0.42]),
    V([-1.75, 0.03, 5.20]),
    V([socket[0] + 0.25, 0.03, socket[2] - 0.30]),
    V([socket[0] + 0.12, 0.22, socket[2] - 0.04]),
    V(socket),
  ], false, 'centripetal');
  const lying = new THREE.CatmullRomCurve3(path.getPoints(21).map((v) => V([v.x, Math.max(0.03, v.y), v.z])));
  b.add(new THREE.TubeGeometry(lying, 20, 0.026, 6), own.cable);
}

///////////////
// The berth
///////////////

export function outside(g) {
  const M = mats();
  const own = materials();
  const stays = ground(g);
  const pulled = ground(g);

  // What stays: chocks, the cart, the drum, the extinguisher, cast and lit.
  const b = batch();
  const nose = GEAR.nose;
  chocks(b, M, own, nose.at[0], nose.at[1], nose.r, nose.wheels[1] - nose.wheels[0] + nose.w + 0.1, -1);
  for (const side of [-1, 1]) chocks(b, M, own, side * GEAR.main.at[0], GEAR.main.at[1], GEAR.main.r, GEAR.main.w + 0.1, side);
  const lamp = cart(b, M, own, stays);
  drum(b, M, own);
  extinguisher(b, M, own);
  b.done(stays, true);

  // The paint lies on the deck: it takes shadows and casts none.
  const p = batch();
  lines(p, own);
  for (const mesh of p.done(stays, true)) mesh.castShadow = false;

  // The port blank already pulled, lying face up on the deck abeam its intake and aft of the
  // ladder, so the open mouth, its splitter and the duct behind it are seen from the deck.
  const lying = new THREE.Group();
  const held = new THREE.Group();
  const d = batch();
  blank(d, M, own, 1);
  d.done(held, false);
  held.position.set(-(INTAKE.x0 + INTAKE.x1) / 2, -(INTAKE.y0 + INTAKE.y1) / 2, -(INTAKE.lip - 0.03));
  lying.add(held);
  lying.rotation.set(-Math.PI / 2, 0, 0.5);
  lying.position.set(2.45, 0.07, 0.55);
  stays.add(lying);

  // What is pulled before flight: the starboard blank, the pitot cover, the plug and its cable.
  const q = batch();
  blank(q, M, own, -1);
  pitotCover(q, own);
  receptacle(q, M, own);
  q.done(pulled, false);

  return { pulled, lamp };
}

// Off the berth the blanks, the pitot cover and the cable are gone and the cart's lamp is amber.
// A ship seen from the hangar, with no drive, stands as on its berth.
export function idle(t, own, drive = {}) {
  if (!own?.pulled) return;
  const docked = !drive.phase || drive.phase === 'docked';
  own.pulled.visible = docked;
  own.lamp.material = lit(docked ? PAL.green : PAL.amber);
}
