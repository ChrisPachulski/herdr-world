// The Razor Crest's hull, outside, as The Mandalorian's first season shows it: bare, worn, dark
// metal in a dense quilt of mismatched plates, streaked and scorched, under thin yellow-ochre paint
// flaking off in diagonal stripes and chevrons on the forward body, in heavy patches round the
// side hatch and on the pylons, and in a stripe across the belly (frames 01, 04, 07, 11, 12, 20,
// 31). A broad after body on a flat keel, its lower flanks sloping out to a chine and upright
// above, flaring forward into a narrow, tall neck whose top is the canopy's dome: a big curved
// front pane and a big side pane each side in heavy frames, small panes along the top behind
// them. A flat upright nose face with a recessed panel down its middle and two small red lamps
// low on it, a cannon on a round turret mount on each cheek. Two fat, dark, banded engine drums
// riding high on thick gull-wing pylons, their intakes recessed round a fan and a hub, a ring of
// orange-white lamps round each nozzle and a white rim of light round each intake in flight. Twin
// raised tubes along the top edges from the canopy aft, a rounded slot-shaped fitting flush on the
// spine between the pylons, a cylindrical fitting on its bracket on the port quarter, the squared
// overhang over the stern doorway, five cranked, splayed landing legs on wide flat pads, and the
// side hatch in the port flank, its door dropping outward to a short treaded ramp.
//
// Every measurement is plan.js's. The stern ramp and its rams are ramp.js's (ramp.outside, which
// the entry adds); this file builds the stern face round the doorway and the overhang over it.
import { THREE, basic, glow, canvasTex } from '../../../storyboard/rig.js';
import { leg, hinge } from '../stock.js';
import { BODY, bodyAt, TAIL, NOSE, CANOPY as DOME, ENGINE, PYLON, CANNON, LEGS, STERN, HATCH } from './plan.js';
import { HULL, LAMPS, hash, bin, quad, block, mesh, unit } from './kit.js';

const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const mix = (p, q, k) => [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
const clamp = (k) => Math.min(1, Math.max(0, k));
const ease = (k) => clamp(k) * clamp(k) * (3 - 2 * clamp(k));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

///////////////
// The body's lines
///////////////

// The body is lofted through rings, each the outline at one z: the middle of the keel, then on
// each side the keel's edge, the middle of the lower flank, the chine, a point up the upright flank
// level with the side hatch's head, the shoulder, six points over the top and the middle of the
// top. Aft of the flare the top is the after body's chamfer and flat top; forward of it the neck's
// top is the canopy's dome, a rounded arch from the shoulders to the crown, bowing down over the
// nose's top from BOW forward. PHI places the points over the top, from the shoulder to the crown.
const PHI = [0, 0.12, 0.3, 0.55, 0.85, 1.1, 1.35, Math.PI / 2];
const FLARE = [3.5, 5.4];                           // the after body's top rounds into the dome between these
const BOW = 9.8;                                    // where the dome starts to bow down to the nose
const BOW_RUN = 1.22;                               // and how far it runs to come down on the nose's top
const HEAD = 3.85;                                  // the upright flank's point, level with the side hatch's head

// The rows the body is lofted through, stern to nose: the stations, the side hatch's bay (1.6 to
// 3.7, nothing between), and the canopy's panes and frames.
const ROWS = [-10.6, -9.0, -7.8, -6.6, -6.0, -4.5, -3.0, -1.5, 0.0, 1.6, 3.5, 3.7, 4.2, 4.8, 5.4, 6.2, 7.0, 7.6, 8.0, 8.18, 8.6, 8.78, 9.25, 9.7, 9.88, 10.1, 10.3, 10.5, 10.72, 10.85, 10.95, NOSE.z];

// The canopy's glass, as runs of rows and of points across one side (0 the keel's edge, 4 the
// shoulder, 11 the crown): the big side pane, two small panes along the top behind it, and the
// big curved front pane over the bow (frames 04, 24); between them the dome's heavy frames.
const PANES = [
  { from: 8.6, to: 9.7, cols: [4, 8] },
  { from: 7.6, to: 8.0, cols: [7, 9] },
  { from: 8.18, to: 8.6, cols: [7, 9] },
  { from: 9.88, to: 10.85, cols: [4, 10] },
];
const INSET = 0.06;                                 // how deep the glass sits in its frames

// The dome's share of the top at z: 0 the after body's chamfer, 1 the canopy's dome.
const domeAt = (z) => ease((z - FLARE[0]) / (FLARE[1] - FLARE[0]));

// Plan.js's station as lines.
const lineOf = ([, keel, chine, shoulder, top]) => ({ keel, chine, shoulder, top });

// One side's outline at z from its lines ({ keel, chine, shoulder, top }), as [x, y] from the
// keel's edge to the crown; `dome` false keeps the after body's chamfered top.
function section(z, lines, dome = true) {
  const { keel, chine, shoulder, top } = lines;
  const y = Math.min(shoulder[1], Math.max(chine[1], HEAD));
  const head = mix(chine, shoulder, shoulder[1] === chine[1] ? 0 : (y - chine[1]) / (shoulder[1] - chine[1]));
  const d = dome ? domeAt(z) : 0;
  const k = clamp((z - BOW) / BOW_RUN);
  const crown = z > BOW ? shoulder[1] + (DOME.crown - shoulder[1]) * Math.max(0.17, Math.sqrt(1 - k * k)) : top[1];
  const upper = PHI.map((phi) => {
    const t = phi / (Math.PI / 2);
    const flat = t <= 0.5 ? mix(shoulder, top, t * 2) : mix(top, [0, top[1]], (t - 0.5) * 2);
    const round = [shoulder[0] * Math.cos(phi) ** (2 / 3), shoulder[1] + (crown - shoulder[1]) * Math.sin(phi) ** (2 / 3)];
    return mix(flat, round, d);
  });
  upper[upper.length - 1][0] = 0;
  return [keel, mix(keel, chine, 0.5), chine, head, ...upper];
}

// The whole ring at z: the keel's middle, round the port side to the crown, down the starboard
// side and back to the keel's middle, 25 points.
function ring(z, lines = bodyAt(z), dome = true) {
  const side = section(z, lines, dome);
  const port = side.slice(0, 11);
  return [[0, side[0][1]], ...port, side[11], ...port.slice().reverse().map(([x, y]) => [-x, y]), [0, side[0][1]]];
}

// Across a ring, where each point falls on the skin's picture: its arc length from the crown, in
// metres over SPAN, the crown at the middle of the picture. Every ring has the same texels a metre,
// so the narrow, tall neck keeps the plates and stripes of the broad after body unstretched.
const arcs = (r) => {
  const run = [0];
  for (let i = 1; i < r.length; i += 1) run.push(run[i - 1] + Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]));
  return run;
};
const SPAN = 1.04 * Math.max(...[-10.6, -6.0, 0.0, 1.6].map((z) => arcs(ring(z)).at(-1)));
const vcol = (r) => {
  const run = arcs(r);
  return run.map((s) => 0.5 + (s - run[12]) / SPAN);
};

// A cell of the ring (between point i and i + 1) as the point across one side it starts from, 0
// to 10, or -1 for the two under the keel.
const sideOf = (i) => (i >= 1 && i <= 11 ? i - 1 : i >= 12 && i <= 22 ? 22 - i : -1);
const glassAt = (zm, i) => {
  const j = sideOf(i);
  return PANES.some((p) => zm > p.from && zm < p.to && j >= p.cols[0] && j <= p.cols[1]);
};

// The side hatch's bay: the port flank from the keel up to the hatch's head between these rows
// is left out of the loft and built as a flat upright plate at HATCH.x (sideBay).
const BAY = { from: 1.6, to: 3.7, low: 1.12, high: HEAD };
const inBay = (zm, i) => zm > BAY.from && zm < BAY.to && i >= 1 && i <= 3;

// How far the side hatch's door turns, down: hinged on its sill, its top swung out and down
// until the lip of the leaf slid out of it rests on the deck HATCH.reach out from the flank.
const DROP = Math.PI / 2 + Math.asin(HATCH.y / HATCH.ramp);
const LEAF = HATCH.ramp - HATCH.high;               // how far the leaf slides out past the door's top

///////////////
// Painters
///////////////

// A colour `k` lighter (or darker, below 0) than `hex`.
function tone(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(Math.min(255, Math.max(0, v * (1 + k)))));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

// A field of mismatched plates over a rectangle of the canvas, `mx` and `my` pixels a metre: rows
// of plates of differing lengths in the given tones, each edged with a dark seam and a faint
// light lip, some with a smaller inset panel or a row of vents on them.
function plates(pen, x0, y0, w, h, mx, my, seed, tones = HULL.patches, size = 1) {
  let y = y0;
  let row = 0;
  while (y < y0 + h) {
    const tall = Math.min(y0 + h - y, (0.35 + 0.8 * hash(seed + row * 3.7)) * my * size);
    let x = x0 - hash(seed + row * 1.3) * mx;
    let k = 0;
    while (x < x0 + w) {
      const long = (0.5 + 1.7 * hash(seed + row * 13.1 + k * 7.3)) * mx * size;
      const s = seed + row * 5.1 + k * 2.9;
      pen.fillStyle = tone(tones[Math.floor(hash(s) * tones.length) % tones.length], (hash(s + 0.5) - 0.5) * 0.14 - 0.1);
      pen.fillRect(x, y, long, tall);
      pen.fillStyle = 'rgba(18, 18, 17, 0.6)';
      pen.fillRect(x, y, long, 1.4);
      pen.fillRect(x, y, 1.4, tall);
      pen.fillStyle = 'rgba(214, 208, 196, 0.12)';
      pen.fillRect(x + 1.4, y + 1.4, long - 1.4, 1);
      const pick = hash(s + 1.7);
      if (pick < 0.22 && long > 14 && tall > 10) {
        const [iw, ih] = [long * (0.3 + 0.3 * hash(s + 2.1)), tall * (0.3 + 0.35 * hash(s + 2.7))];
        const [ix, iy] = [x + (long - iw) * hash(s + 3.3), y + (tall - ih) * hash(s + 3.9)];
        pen.fillStyle = 'rgba(30, 30, 29, 0.35)';
        pen.fillRect(ix, iy, iw, ih);
        pen.strokeStyle = 'rgba(16, 16, 15, 0.7)';
        pen.lineWidth = 1.2;
        pen.strokeRect(ix, iy, iw, ih);
      } else if (pick < 0.32 && long > 10) {
        pen.fillStyle = 'rgba(22, 22, 21, 0.55)';
        for (let n = 0; n < 4; n += 1) pen.fillRect(x + long * (0.2 + n * 0.15), y + tall * 0.3, Math.max(1, long * 0.06), tall * 0.4);
      }
      x += long;
      k += 1;
    }
    y += tall;
    row += 1;
  }
}

// Grime streaking from the seams (`aft` the way it runs across the canvas, -1 to the left), and
// dark smudges.
function weather(pen, x0, y0, w, h, mx, seed, count, aft = -1) {
  for (let i = 0; i < count; i += 1) {
    const long = mx * (0.4 + 2.6 * hash(seed + i * 3.1));
    const x = x0 + w * hash(seed + i * 5.3);
    const y = y0 + h * hash(seed + i * 7.7);
    const end = x + aft * long;
    const run = pen.createLinearGradient(x, 0, end, 0);
    run.addColorStop(0, `rgba(40, 33, 26, ${0.18 + 0.22 * hash(seed + i)})`);
    run.addColorStop(1, 'rgba(40, 33, 26, 0)');
    pen.fillStyle = run;
    pen.fillRect(Math.min(x, end), y, long, 1 + 2.5 * hash(seed + i * 9.1));
  }
  for (let i = 0; i < count / 4; i += 1) {
    const [x, y] = [x0 + w * hash(seed + i * 4.3 + 0.2), y0 + h * hash(seed + i * 6.1 + 0.4)];
    const r = mx * (0.2 + 0.7 * hash(seed + i * 2.2));
    const stain = pen.createRadialGradient(x, y, 0, x, y, r);
    stain.addColorStop(0, `rgba(28, 24, 20, ${0.12 + 0.18 * hash(seed + i * 1.9)})`);
    stain.addColorStop(1, 'rgba(28, 24, 20, 0)');
    pen.fillStyle = stain;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

// Soot round a point, `r` pixels.
function scorch(pen, x, y, r, strength = 0.7) {
  const burnt = pen.createRadialGradient(x, y, 0, x, y, r);
  burnt.addColorStop(0, `rgba(14, 12, 10, ${strength})`);
  burnt.addColorStop(0.5, `rgba(24, 20, 16, ${strength * 0.45})`);
  burnt.addColorStop(1, 'rgba(24, 20, 16, 0)');
  pen.fillStyle = burnt;
  pen.fillRect(x - r, y - r, r * 2, r * 2);
}

// Yellow-ochre paint over a polygon of the canvas, thin and flaking: muted, scuffed darker, worn
// through in chips to the bare metal, the chips thickest along its edges. `px` scales the chips,
// `alpha` is how thickly it is laid on.
function ochre(pen, points, seed, px = 1, alpha = 0.34) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  pen.save();
  pen.beginPath();
  points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  pen.closePath();
  pen.clip();
  pen.fillStyle = HULL.yellow;
  pen.globalAlpha = alpha;
  pen.fillRect(x0, y0, x1 - x0, y1 - y0);
  pen.globalAlpha = 1;
  const area = (x1 - x0) * (y1 - y0);
  // Worn through over most of it: broad, soft-edged patches of the bare metal showing again.
  for (let i = 0; i < area / (900 * px * px); i += 1) {
    const r = px * (4 + 10 * hash(seed + i * 7.7));
    pen.fillStyle = tone(HULL.hull, (hash(seed + i * 9.1) - 0.5) * 0.2);
    pen.globalAlpha = 0.55 + 0.35 * hash(seed + i * 1.3);
    pen.beginPath();
    pen.ellipse(x0 + (x1 - x0) * hash(seed + i * 2.9), y0 + (y1 - y0) * hash(seed + i * 4.3), r * (1 + 1.5 * hash(seed + i * 6.1)), r, hash(seed + i * 3.9) * Math.PI, 0, TAU);
    pen.fill();
  }
  pen.globalAlpha = 1;
  for (let i = 0; i < area / (260 * px * px); i += 1) {
    pen.fillStyle = `rgba(96, 74, 34, ${0.12 + 0.2 * hash(seed + i * 1.9)})`;
    pen.beginPath();
    pen.ellipse(x0 + (x1 - x0) * hash(seed + i * 3.7), y0 + (y1 - y0) * hash(seed + i * 5.1), px * (2 + 7 * hash(seed + i * 2.3)), px * (0.6 + 1.2 * hash(seed + i)), (hash(seed + i * 8.9) - 0.5) * 0.6, 0, TAU);
    pen.fill();
  }
  for (let i = 0; i < area / (140 * px * px); i += 1) {
    const r = px * (0.6 + 2.6 * hash(seed + i * 3.3) ** 2);
    pen.fillStyle = tone(HULL.tarnish, (hash(seed + i * 8.3) - 0.5) * 0.3);
    pen.beginPath();
    pen.ellipse(x0 + (x1 - x0) * hash(seed + i * 4.9), y0 + (y1 - y0) * hash(seed + i * 6.7), r * (1 + hash(seed + i * 2.1)), r, hash(seed + i) * Math.PI, 0, TAU);
    pen.fill();
  }
  pen.restore();
  // The edges worn ragged: bare metal bitten into the paint all round.
  for (let i = 0; i < points.length; i += 1) {
    const [a, b] = [points[i], points[(i + 1) % points.length]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let n = 0; n < long / (5 * px); n += 1) {
      const t = hash(seed + i * 17.3 + n * 1.7);
      const r = px * (0.8 + 2.4 * hash(seed + i * 5.1 + n * 2.3));
      pen.fillStyle = tone(HULL.tarnish, (hash(seed + n) - 0.5) * 0.25);
      pen.beginPath();
      pen.ellipse(lerp(a[0], b[0], t), lerp(a[1], b[1], t), r * 1.6, r, hash(seed + n * 3.1) * Math.PI, 0, TAU);
      pen.fill();
    }
  }
}

// A stripe from a to b, `wide` pixels across, as a polygon.
function stripe(a, b, wide) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dx, dy) || 1;
  const [nx, ny] = [((-dy / l) * wide) / 2, ((dx / l) * wide) / 2];
  return [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]];
}

// The body's skin, the whole of it on one picture: z along, round the ring across (vcol). Plates
// in bands between the hull's lines, seams along those lines, grime low and streaks aft, the
// dome's darker heavy frames, soot round the cannons' mounts, and the ochre: chevrons over the
// forward body's top, diagonal stripes down the neck's flanks, the heavy paint round the side
// hatch, and the stripes across the belly.
function paintBody(pen, w, h) {
  const X = (z) => ((z - TAIL.z) / (NOSE.z - TAIL.z)) * w;
  const Y = (v) => (1 - v) * h;
  const mx = w / (NOSE.z - TAIL.z);
  const my = h / SPAN;
  const rings = new Map();
  const vOf = (side, j, z) => {
    const key = Math.round(z * 20) / 20;
    if (!rings.has(key)) rings.set(key, vcol(ring(key)));
    const col = rings.get(key);
    const i = side > 0 ? 1 + j : 23 - j;
    const a = Math.min(23, Math.floor(i));
    return lerp(col[a], col[a + 1], i - a);
  };
  const at = (z, side, j) => [X(z), Y(vOf(side, j, z))];
  pen.fillStyle = HULL.hull;
  pen.fillRect(0, 0, w, h);
  for (let b = 0; b < 8; b += 1) plates(pen, 0, (h * b) / 8, w, h / 8, mx, my, 31 + b * 97, HULL.patches, b === 0 || b === 7 ? 1.3 : 1);
  // Seams along the chines and the shoulders, and grime heavier low on the flanks and under the
  // keel, column by column as the lines run along the body.
  const step = 0.1;
  for (let z = TAIL.z; z < NOSE.z; z += step) {
    pen.fillStyle = 'rgba(14, 14, 13, 0.75)';
    for (const [side, j] of [[1, 0], [1, 2], [1, 4], [-1, 0], [-1, 2], [-1, 4]]) pen.fillRect(X(z), Y(vOf(side, j, z)) - 1.5, mx * step + 1, 3);
    for (const side of [1, -1]) {
      const [chine, keel] = [Y(vOf(side, 2, z)), Y(vOf(side, -1, z))];
      const low = pen.createLinearGradient(0, chine, 0, keel);
      low.addColorStop(0, 'rgba(30, 26, 22, 0)');
      low.addColorStop(1, 'rgba(30, 26, 22, 0.35)');
      pen.fillStyle = low;
      pen.fillRect(X(z), Math.min(chine, keel), mx * step + 1, Math.abs(keel - chine));
    }
  }
  weather(pen, 0, 0, w, h, mx, 7, 420);
  // The canopy's frames: the dome's metal round the glass in darker, heavier plates.
  const frames = ['#3E3D3A', '#45443F', '#383734'];
  plates(pen, X(7.45), Y(vOf(1, 11, 9)), X(10.95) - X(7.45), Y(vOf(1, 4, 9)) - Y(vOf(1, 11, 9)), mx, my, 501, frames, 0.6);
  plates(pen, X(7.45), Y(vOf(-1, 4, 9)), X(10.95) - X(7.45), Y(vOf(-1, 11, 9)) - Y(vOf(-1, 4, 9)), mx, my, 503, frames, 0.6);
  // Soot round the cannons' mounts and forward of them.
  for (const side of [-1, 1]) {
    const [x, y] = at(CANNON.mount, side, 3);
    scorch(pen, x, y, mx * 1.3, 0.55);
    scorch(pen, X(NOSE.z - 0.4), y, mx * 0.9, 0.5);
  }
  // The ochre. Chevrons over the forward body's top, pointing forward (frame 07).
  for (const [z, seed] of [[5.9, 11], [5.05, 13]]) {
    for (const side of [-1, 1]) ochre(pen, stripe(at(z, side, 11), at(z - 2.2, side, 6.5), mx * 0.24), seed + side * 7);
  }
  // Two faint diagonal stripes on each side of the neck's flank, rising aft from low behind the
  // cannon's mount (frame 11). Each is a band 0.22 m wide whose corners are placed on the flank at
  // their own z, so it stays a straight diagonal however the flank's lines run.
  for (const [side, z, seed] of [[1, 8.1, 21], [1, 7.2, 23], [-1, 8.1, 27], [-1, 7.2, 29]]) {
    const [z1, j0, j1, half] = [z - 2.0, 2.3, 3.4, 0.11];
    ochre(pen, [at(z + half, side, j0), at(z1 + half, side, j1), at(z1 - half, side, j1), at(z - half, side, j0)], seed, 1, 0.26);
  }
  // The heavy paint round the side hatch, worn through to the plates (frames 08, 12): over the flank
  // all round the bay, thickest above it and aft of it.
  ochre(pen, [at(0.7, 1, 0.4), at(0.9, 1, 3.6), at(1.4, 1, 4.6), at(3.2, 1, 5.2), at(4.6, 1, 4.4), at(5.0, 1, 2.6), at(4.6, 1, 0.5), at(2.6, 1, 0.1)], 41, 1, 0.45);
  ochre(pen, [at(3.9, 1, 4.5), at(4.9, 1, 4.9), at(5.6, 1, 3.9), at(5.2, 1, 3.4)], 43, 1, 0.38);
  // Across the belly, forward: one diagonal stripe crossing the keel's middle, in two halves since
  // the picture's edge runs down the middle (frames 20, 31).
  ochre(pen, stripe([X(5.6), Y(vOf(1, -1, 5.6))], [X(4.9), Y(vOf(1, 0, 4.9))], mx * 0.3), 61);
  ochre(pen, stripe([X(5.6), Y(vOf(-1, -1, 5.6))], [X(6.3), Y(vOf(-1, 0, 6.3))], mx * 0.3), 62);
}

// A repeating tile of the same plates, four metres square: for the hull's flat faces (the stern,
// the nose, the overhang's end, the side hatch's bay).
function paintQuilt(pen, w, h) {
  pen.fillStyle = HULL.hull;
  pen.fillRect(0, 0, w, h);
  plates(pen, 0, 0, w, h, w / 4, h / 4, 211);
  weather(pen, 0, 0, w, h, w / 4, 213, 60, 1);
}

// The side hatch's surround, the plate in the bay: plates under heavy ochre, worn through.
function paintHatch(pen, w, h) {
  const [mx, my] = [w / (BAY.to - BAY.from), h / (BAY.high - BAY.low)];
  pen.fillStyle = HULL.hull;
  pen.fillRect(0, 0, w, h);
  plates(pen, 0, 0, w, h, mx, my, 301);
  const Z = (z) => (z - BAY.from) * mx;
  const Yh = (y) => (BAY.high - y) * my;
  ochre(pen, [[Z(1.6), Yh(3.85)], [Z(3.7), Yh(3.85)], [Z(3.7), Yh(1.12)], [Z(2.4), Yh(1.12)], [Z(1.6), Yh(1.6)]], 303, 0.8, 0.45);
  weather(pen, 0, 0, w, h, mx, 307, 50);
}

// A pylon's skin, root (left) to tip (right) across, fore (top) to aft down: plates, grime, and
// ochre patches near the root (frame 04).
function paintPylon(pen, w, h) {
  pen.fillStyle = HULL.hull;
  pen.fillRect(0, 0, w, h);
  plates(pen, 0, 0, w, h, w / 3, h / 9, 401);
  ochre(pen, [[w * 0.2, h * 0.42], [w * 0.52, h * 0.39], [w * 0.47, h * 0.5], [w * 0.15, h * 0.53]], 405, 0.5);
  weather(pen, 0, 0, w, h, w / 3, 409, 90, 1);
}

// An engine drum's skin, round it across and from the nozzle (bottom) to the intake (top) up:
// dark plates, the raised bands brighter worn metal ribbed round, and soot thickening aft.
function paintDrum(profile) {
  const run = [0];
  for (let k = 1; k < profile.length; k += 1) run.push(run[k - 1] + Math.hypot(profile[k][0] - profile[k - 1][0], profile[k][1] - profile[k - 1][1]));
  const v = run.map((s) => s / run[run.length - 1]);
  return (pen, w, h) => {
    pen.fillStyle = HULL.engine;
    pen.fillRect(0, 0, w, h);
    plates(pen, 0, 0, w, h, w / 11.6, h / run[run.length - 1], 501, ['#4A4844', '#3F3D3A', '#55524D', '#45433F', '#5D5A54']);
    for (let k = 0; k < profile.length - 1; k += 1) {
      if (profile[k][1] < 1.9 || profile[k + 1][1] < 1.9) continue;
      const [y0, y1] = [(1 - v[k + 1]) * h, (1 - v[k]) * h];
      pen.fillStyle = '#46443F';
      pen.fillRect(0, y0, w, y1 - y0);
      pen.fillStyle = 'rgba(20, 19, 18, 0.55)';
      for (let x = 0; x < w; x += w / 28) pen.fillRect(x, y0, 1.6, y1 - y0);
    }
    const soot = pen.createLinearGradient(0, h, 0, h * 0.45);
    soot.addColorStop(0, 'rgba(12, 10, 9, 0.85)');
    soot.addColorStop(0.35, 'rgba(18, 15, 13, 0.45)');
    soot.addColorStop(1, 'rgba(18, 15, 13, 0)');
    pen.fillStyle = soot;
    pen.fillRect(0, h * 0.45, w, h * 0.55);
    weather(pen, 0, 0, w, h, w / 11.6, 503, 120, 1);
  };
}

// The intake's fan: a dark disc of twisted blades, lit along their leading edges.
function paintFan(pen, w, h) {
  const [cx, cy, r] = [w / 2, h / 2, w / 2];
  pen.fillStyle = '#111213';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i += 1) {
    pen.save();
    pen.translate(cx, cy);
    pen.rotate((i / 26) * TAU);
    pen.fillStyle = i % 2 ? '#2C2D2F' : '#262729';
    pen.beginPath();
    pen.moveTo(r * 0.28, -r * 0.03);
    pen.lineTo(r * 0.98, -r * 0.1);
    pen.lineTo(r * 0.98, r * 0.1);
    pen.lineTo(r * 0.28, r * 0.06);
    pen.fill();
    pen.fillStyle = 'rgba(170, 166, 156, 0.35)';
    pen.fillRect(r * 0.3, -r * 0.03, r * 0.66, 1.5);
    pen.restore();
  }
  const shade = pen.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
  shade.addColorStop(0, 'rgba(0, 0, 0, 0.5)');
  shade.addColorStop(0.7, 'rgba(0, 0, 0, 0)');
  shade.addColorStop(1, 'rgba(0, 0, 0, 0.6)');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
}

// A lit material with a picture on it, the picture faintly self-lit so a side in shadow (the belly
// from below, the far flank in space) keeps its plates rather than going flat black.
function painted(draw, size, rough, metal, repeat = false) {
  const map = canvasTex(size[0], size[1], draw);
  if (repeat) map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: 0.12, roughness: rough, metalness: metal, flatShading: false });
}

///////////////
// Pieces
///////////////

// One flat triangle, turned to face `facing`.
function tri(into, corners, facing, uvs = [[0, 0], [1, 0], [1, 1]]) {
  let n = unit(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])));
  const order = dot(n, facing) >= 0 ? [0, 1, 2] : [0, 2, 1];
  if (dot(n, facing) < 0) n = scale(n, -1);
  for (const k of order) {
    into.position.push(...corners[k]);
    into.normal.push(...n);
    into.uv.push(...uvs[k]);
  }
}

// A tube from a to b, radius r0 at a and r1 at b, with `sides` faces, its ends capped if asked.
function cone(into, a, b, r0, r1, sides = 8, caps = [false, false]) {
  const axis = unit(sub(b, a));
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
  const up = cross(side, axis);
  const round = (t) => add(scale(side, Math.cos(t)), scale(up, Math.sin(t)));
  for (let k = 0; k < sides; k += 1) {
    const [p, q] = [round((k / sides) * TAU), round(((k + 1) / sides) * TAU)];
    quad(into, [add(a, scale(p, r0)), add(b, scale(p, r1)), add(b, scale(q, r1)), add(a, scale(q, r0))], add(p, q), undefined, [p, p, q, q]);
    if (caps[0]) tri(into, [a, add(a, scale(p, r0)), add(a, scale(q, r0))], scale(axis, -1));
    if (caps[1]) tri(into, [b, add(b, scale(p, r1)), add(b, scale(q, r1))], axis);
  }
}

// A disc in a plane of constant z, about c, radius r, facing `facing`; its uv the picture's
// square round it.
function disc(into, c, r, sides, facing) {
  const at = (t) => [c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r, c[2]];
  const uv = (t) => [0.5 + 0.5 * Math.cos(t), 0.5 + 0.5 * Math.sin(t)];
  for (let k = 0; k < sides; k += 1) {
    const [a, b] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
    tri(into, [c, at(a), at(b)], facing, [[0.5, 0.5], uv(a), uv(b)]);
  }
}

// A box from a to b, `w` wide (across, level) and `d` deep.
function strut(into, a, b, w, d) {
  const u = sub(b, a);
  const long = Math.hypot(...u);
  const across = Math.abs(unit(u)[1]) > 0.95 ? [1, 0, 0] : unit(cross(u, [0, 1, 0]));
  block(into, scale(add(a, b), 0.5), [u, cross(across, u), across], [long / 2, d / 2, w / 2]);
}

// A box square to the hull, half sizes `half`, about c.
const square = (into, c, half) => block(into, c, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], half);

// A flat ring of `n` lamp segments facing `facing` round `c` in the plane of `u` and `v`, from
// radius r0 to r1, `fill` of each segment's share lit.
function lampRing(into, c, u, v, r0, r1, n, fill, facing) {
  for (let k = 0; k < n; k += 1) {
    const [a, b] = [((k + 0.5 - fill / 2) / n) * TAU, ((k + 0.5 + fill / 2) / n) * TAU];
    const at = (t, r) => add(c, add(scale(u, Math.cos(t) * r), scale(v, Math.sin(t) * r)));
    quad(into, [at(a, r0), at(a, r1), at(b, r1), at(b, r0)], facing);
  }
}

// A surface of revolution round the z axis through (cx, cy): `profile` [z, r] points walked so
// that the outside lies to the right (forward along the drum, outward across a face), or the left
// with `inward`. Normals are smooth across gentle bends, sharp across hard ones; v runs along the
// profile by its length.
function lathe(into, profile, cx, cy, sides, inward = false) {
  const turn = inward ? -1 : 1;
  const norm = [];
  const run = [0];
  for (let k = 0; k < profile.length - 1; k += 1) {
    const [[z0, r0], [z1, r1]] = [profile[k], profile[k + 1]];
    const l = Math.hypot(r1 - r0, z1 - z0) || 1;
    norm.push([((z1 - z0) / l) * turn, (-(r1 - r0) / l) * turn]);
    run.push(run[k] + l);
  }
  const at = (p, from) => {
    const near = norm[p === from ? p - 1 : p];
    const own = norm[from];
    if (!near || own[0] * near[0] + own[1] * near[1] < 0.82) return own;
    const s = Math.hypot(own[0] + near[0], own[1] + near[1]);
    return [(own[0] + near[0]) / s, (own[1] + near[1]) / s];
  };
  const point = (p, a) => [cx + Math.cos(a) * profile[p][1], cy + Math.sin(a) * profile[p][1], profile[p][0]];
  const normal = (n, a) => [Math.cos(a) * n[0], Math.sin(a) * n[0], n[1]];
  for (let k = 0; k < profile.length - 1; k += 1) {
    const ends = [at(k, k), at(k + 1, k)];
    const v = [run[k] / run[run.length - 1], run[k + 1] / run[run.length - 1]];
    for (let s = 0; s < sides; s += 1) {
      const t = [(s / sides) * TAU, ((s + 1) / sides) * TAU];
      const corners = [point(k, t[0]), point(k + 1, t[0]), point(k + 1, t[1]), point(k, t[1])];
      const normals = [normal(ends[0], t[0]), normal(ends[1], t[0]), normal(ends[1], t[1]), normal(ends[0], t[1])];
      if (profile[k + 1][1] < 1e-3) tri(into, [corners[0], corners[1], corners[3]], add(normals[0], normals[3]), [[t[0] / TAU, v[0]], [t[0] / TAU, v[1]], [t[1] / TAU, v[0]]]);
      else quad(into, corners, add(normals[0], normals[2]), [[t[0] / TAU, v[0]], [t[0] / TAU, v[1]], [t[1] / TAU, v[1]], [t[1] / TAU, v[0]]], normals);
    }
  }
}

// A flat polygon with holes, [x, y] points placed in 3D by `place`, facing `facing`, uv by `uv`.
function plate(into, outline, holes, place, facing, uv) {
  const v2 = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));
  const all = [...outline, ...holes.flat()];
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v2(outline), holes.map(v2))) {
    tri(into, [place(all[a]), place(all[b]), place(all[c])], facing, [uv(all[a]), uv(all[b]), uv(all[c])]);
  }
}

// The octagon of the side hatch, as [z, y] in the flank's plane, `grow` out from its edge.
function octagon(grow = 0) {
  const [z0, z1, y0, y1, c] = [HATCH.from - grow, HATCH.to + grow, HATCH.y - grow, HATCH.y + HATCH.high + grow, HATCH.chamfer];
  return [[z0 + c, y0], [z1 - c, y0], [z1, y0 + c], [z1, y1 - c], [z1 - c, y1], [z0 + c, y1], [z0, y1 - c], [z0, y0 + c]];
}

///////////////
// The body
///////////////

// The body from the stern doorway to the nose, the canopy's glass sunk in its frames, the side
// hatch's bay left open; the overhang over the doorway, the stern's face round it and the nose's
// face, its recessed panel and its two red lamps. Returns the body's rings, as points.
function body(into) {
  const R = ROWS.length;
  const grid = ROWS.map((z) => ring(z).map(([x, y]) => [x, y, z]));
  const soft = ROWS.map((z) => domeAt(z) > 0.3);
  const middle = ROWS.map((z) => {
    const { keel, top } = bodyAt(z);
    return (keel[1] + top[1]) / 2;
  });
  const faces = [];
  for (let r = 0; r < R - 1; r += 1) {
    faces.push([]);
    for (let c = 0; c < 24; c += 1) {
      const [a, b, d] = [grid[r][c], grid[r][c + 1], grid[r + 1][c]];
      let n = cross(sub(b, a), sub(d, a));
      const centre = scale(add(add(a, b), add(d, grid[r + 1][c + 1])), 0.25);
      if (dot(n, [centre[0], centre[1] - (middle[r] + middle[r + 1]) / 2, 0]) < 0) n = scale(n, -1);
      faces[r].push(Math.hypot(...n) < 1e-7 ? null : n);
    }
  }
  // A point's normal as cell (r, c) sees it: smooth along z, and across the ring where the dome
  // curves, at the keel's middle and at the crown.
  const normalAt = (r, i, c) => {
    const k = i <= 12 ? i : 24 - i;
    const across = k === 0 || k === 12 || (k >= 5 && soft[r]) ? [(i + 23) % 24, i % 24] : [c];
    let n = [0, 0, 0];
    for (const rr of [r - 1, r]) {
      if (rr < 0 || rr > R - 2) continue;
      for (const cc of across) if (faces[rr][cc]) n = add(n, unit(faces[rr][cc]));
    }
    return unit(n);
  };
  const V = grid.map(vcol);
  const uvAt = (r, i) => [(ROWS[r] - TAIL.z) / (NOSE.z - TAIL.z), V[r][i]];
  const glassy = (r, c) => r >= 0 && r < R - 1 && glassAt((ROWS[r] + ROWS[r + 1]) / 2, c);
  for (let r = 0; r < R - 1; r += 1) {
    const zm = (ROWS[r] + ROWS[r + 1]) / 2;
    for (let c = 0; c < 24; c += 1) {
      if (!faces[r][c] || inBay(zm, c)) continue;
      const corners = [[r, c], [r, c + 1], [r + 1, c + 1], [r + 1, c]];
      const normals = corners.map(([rr, i]) => normalAt(rr, i, c));
      const points = corners.map(([rr, i]) => grid[rr][i]);
      if (!glassy(r, c)) {
        quad(into.skin, points, faces[r][c], corners.map(([rr, i]) => uvAt(rr, i)), normals);
        continue;
      }
      // Glass, sunk in its frame, and the frame's inner edges where the next cell is metal.
      const sunk = points.map((p, k) => sub(p, scale(normals[k], INSET)));
      quad(into.glass, sunk, faces[r][c], undefined, normals);
      const centre = scale(add(add(sunk[0], sunk[1]), add(sunk[2], sunk[3])), 0.25);
      for (const [p, q, rr, cc] of [[0, 1, r - 1, c], [1, 2, r, (c + 1) % 24], [2, 3, r + 1, c], [3, 0, r, (c + 23) % 24]]) {
        if (glassy(rr, cc)) continue;
        quad(into.frame, [points[p], points[q], sunk[q], sunk[p]], sub(centre, scale(add(points[p], points[q]), 0.5)));
      }
    }
  }
  // The overhang: the after body run on over the doorway to its squared end, its underside where
  // the shut ramp's top meets it, and its end.
  const over = [TAIL.z, STERN.z].map((z, k) => ring(z, lineOf(BODY[k]), false).map(([x, y]) => [x, y, z]));
  const overV = over.map(vcol);
  for (let c = 0; c < 24; c += 1) {
    const points = [over[0][c], over[0][c + 1], over[1][c + 1], over[1][c]];
    const n = cross(sub(points[1], points[0]), sub(points[3], points[0]));
    if (Math.hypot(...n) < 1e-7) continue;
    const out = [points[0][0] + points[1][0], points[0][1] + points[1][1] - 9.4, 0];
    const uvs = [[0, c], [0, c + 1], [1, c + 1], [1, c]].map(([k, i]) => [(over[k][i][2] - TAIL.z) / (NOSE.z - TAIL.z), overV[k][i]]);
    quad(into.skin, points, dot(n, out) >= 0 ? n : scale(n, -1), uvs);
  }
  const quilt = (s) => ([x, y]) => [x / 4 + s, y / 4];
  plate(into.quilt, over[0].slice(0, 24).map(([x, y]) => [x, y]), [], ([x, y]) => [x, y, TAIL.z], [0, 0, -1], quilt(0.3));
  // The stern's face round the doorway, up under the overhang.
  const half = STERN.half;
  const door = [[-half, STERN.y], [half, STERN.y], [half, STERN.lintel], [-half, STERN.lintel]];
  plate(into.quilt, grid[0].slice(0, 24).map(([x, y]) => [x, y]), [door], ([x, y]) => [x, y, STERN.z], [0, 0, -1], quilt(0.6));
  // The nose's face, flat and upright, round its recessed panel; the panel's walls, its back with
  // two ribs down it and a bar across its head, and the two red lamps low on it in their housings
  // (frames 03, 04).
  const P = NOSE.panel;
  const panel = [[-P.half, P.low], [P.half, P.low], [P.half, P.high], [-P.half, P.high]];
  plate(into.quilt, grid[R - 1].slice(0, 24).map(([x, y]) => [x, y]), [panel], ([x, y]) => [x, y, NOSE.z], [0, 0, 1], quilt(0.1));
  const back = NOSE.z - P.deep;
  for (let k = 0; k < 4; k += 1) {
    const [a, b] = [panel[k], panel[(k + 1) % 4]];
    quad(into.frame, [[a[0], a[1], NOSE.z], [b[0], b[1], NOSE.z], [b[0], b[1], back], [a[0], a[1], back]], [-(a[0] + b[0]) / 2, (P.low + P.high) / 2 - (a[1] + b[1]) / 2, 0]);
  }
  quad(into.dark, [[-P.half, P.low, back], [P.half, P.low, back], [P.half, P.high, back], [-P.half, P.high, back]], [0, 0, 1]);
  for (const x of [-0.2, 0.2]) square(into.plate, [x, (P.low + P.high) / 2 + 0.2, back + 0.04], [0.05, (P.high - P.low) / 2 - 0.3, 0.04]);
  square(into.plate, [0, P.high - 0.25, back + 0.05], [P.half - 0.05, 0.12, 0.05]);
  for (const [x, y] of NOSE.lamps) {
    cone(into.dark, [x, y, back], [x, y, back + 0.1], 0.13, 0.12, 12, [false, true]);
    cone(into.lamp, [x, y, back + 0.1], [x, y, back + 0.125], 0.085, 0.07, 12, [false, true]);
  }
  return grid;
}

///////////////
// The side hatch
///////////////

// The side hatch's bay: a flat upright plate at HATCH.x over the flank from the keel to the
// hatch's head, the octagonal opening in it with a raised lip round it, the hull's skin brought
// in to the plate all round (a hood over it where the flank stands further out), and a dark
// passage in behind the opening, dimly lit red. `grid` is the body's rings.
function sideBay(into, grid) {
  const X = HATCH.x;
  const [ra, rm, rb] = [BAY.from, 3.5, BAY.to].map((z) => ROWS.indexOf(z));
  const loop = [[ra, 1], [rm, 1], [rb, 1], [rb, 2], [rb, 3], [rb, 4], [rm, 4], [ra, 4], [ra, 3], [ra, 2]];
  const onPlate = ([r, i]) => {
    const [, y, z] = grid[r][i];
    return [X, i === 1 ? BAY.low : i === 4 ? BAY.high : Math.min(BAY.high, Math.max(BAY.low, y)), z];
  };
  const uv = ([x, y, z]) => [x / 4 + z / 4, y / 4];
  for (let k = 0; k < loop.length; k += 1) {
    const [a, b] = [loop[k], loop[(k + 1) % loop.length]];
    const [A, B, PA, PB] = [grid[a[0]][a[1]], grid[b[0]][b[1]], onPlate(a), onPlate(b)];
    const out = (A[0] + B[0]) / 2 - X;
    let facing = [0, 0, (a[0] === rb ? 1 : -1) * (out < 0 ? 1 : -1)];
    if (a[1] === 1 && b[1] === 1) facing = [0.4, -1, 0];
    else if (a[1] === 4 && b[1] === 4) facing = [0, out > 0 ? -1 : 1, 0];
    quad(into.quilt, [A, B, PB, PA], facing, [uv(A), uv(B), uv(PB), uv(PA)]);
  }
  const rect = [[BAY.from, BAY.low], [BAY.to, BAY.low], [BAY.to, BAY.high], [BAY.from, BAY.high]];
  const toUv = ([z, y]) => [(z - BAY.from) / (BAY.to - BAY.from), (y - BAY.low) / (BAY.high - BAY.low)];
  plate(into.hatch, rect, [octagon()], ([z, y]) => [X, y, z], [1, 0, 0], toUv);
  // The lip round the opening.
  const edge = octagon();
  const mid = [(HATCH.from + HATCH.to) / 2, HATCH.y + HATCH.high / 2];
  for (let k = 0; k < 8; k += 1) {
    const [a, b] = [edge[k], edge[(k + 1) % 8]];
    const along = [0, b[1] - a[1], b[0] - a[0]];
    const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const away = unit([0, c[1] - mid[1], c[0] - mid[0]]);
    block(into.frame, [X + 0.02, c[1] + away[1] * 0.05, c[0] + away[2] * 0.05], [along, away, [1, 0, 0]], [Math.hypot(...along) / 2 + 0.04, 0.05, 0.03]);
  }
  // The passage in, dark, as deep as the hull's wall: it stops at the alcove's panel, so from
  // inside nothing of it stands in the room.
  const deep = 1.7;
  for (let k = 0; k < 8; k += 1) {
    const [a, b] = [edge[k], edge[(k + 1) % 8]];
    const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    quad(into.inner, [[X, a[1], a[0]], [X, b[1], b[0]], [deep, b[1], b[0]], [deep, a[1], a[0]]], [0, mid[1] - c[1], mid[0] - c[0]]);
  }
  plate(into.den, edge, [], ([z, y]) => [deep, y, z], [1, 0, 0], () => [0, 0]);
}

// The side hatch's door on its hinge along the sill, shut: an octagon of plate in the bay's
// paint outside, its inside a treaded ramp with a kerb down each side, and stowed on that a barred
// leaf that slides out past the door's top as it comes down, so the two make one long ramp to the
// deck (frames 01, 12). Returns the hinge, the leaf on it as `leaf`.
function sideDoor(g, looks) {
  const mid = (HATCH.from + HATCH.to) / 2;
  const door = hinge(g, HATCH.x, HATCH.y, mid);
  door.name = 'razorcrest-side-hatch';
  const into = { hatch: bin(), plate: bin(), tread: bin(), dark: bin() };
  const shape = octagon(-0.03).map(([z, y]) => [z - mid, y - HATCH.y]);
  const toUv = ([z, y]) => [(z + mid - BAY.from) / (BAY.to - BAY.from), (y + HATCH.y - BAY.low) / (BAY.high - BAY.low)];
  plate(into.hatch, shape, [], ([z, y]) => [0.005, y, z], [1, 0, 0], toUv);
  plate(into.plate, shape, [], ([z, y]) => [-0.1, y, z], [-1, 0, 0], () => [0, 0]);
  for (let k = 0; k < 8; k += 1) {
    const [a, b] = [shape[k], shape[(k + 1) % 8]];
    quad(into.dark, [[0.005, a[1], a[0]], [0.005, b[1], b[0]], [-0.1, b[1], b[0]], [-0.1, a[1], a[0]]], [0, (a[1] + b[1]) / 2 - HATCH.high / 2, (a[0] + b[0]) / 2]);
  }
  const span = (HATCH.to - HATCH.from) / 2 - 0.12;
  for (let y = 0.22; y < HATCH.high - 0.2; y += 0.24) square(into.tread, [-0.125, y, 0], [0.025, 0.035, span - 0.12]);
  for (const s of [-1, 1]) square(into.plate, [-0.14, HATCH.high / 2, s * span], [0.045, HATCH.high / 2 - 0.3, 0.05]);
  for (const [name, heap] of Object.entries(into)) mesh(door, heap, looks[name], `razorcrest-side-hatch-${name}`);
  const leaf = new THREE.Group();
  door.add(leaf);
  const slid = { plate: bin(), tread: bin() };
  const across = span - 0.08;
  square(slid.plate, [-0.19, LEAF / 2 + 0.12, 0], [0.025, LEAF / 2, across]);
  for (let y = 0.25; y < LEAF; y += 0.22) square(slid.tread, [-0.225, y, 0], [0.012, 0.025, across - 0.06]);
  for (const s of [-1, 1]) square(slid.plate, [-0.23, LEAF / 2 + 0.12, s * across], [0.03, LEAF / 2, 0.035]);
  for (const [name, heap] of Object.entries(slid)) mesh(leaf, heap, looks[name], `razorcrest-side-hatch-leaf-${name}`);
  door.userData.leaf = leaf;
  return door;
}

///////////////
// The engines and pylons
///////////////

// The drum's outline, [z, r], from the nozzle's lip forward to the intake's: the lamps' annulus at
// the nozzle's end, its collar, the narrower after section stepped down from the fat forward
// barrel, four raised bands, and the
// rounded lip of the intake turning in to its throat.
const R = ENGINE.r;
const DRUM = [
  [ENGINE.exit, 1.02], [ENGINE.exit, 1.36], [ENGINE.exit + 0.12, 1.4], [ENGINE.exit + 0.5, 1.42], [ENGINE.exit + 0.55, 1.5],
  [ENGINE.exit + 0.95, 1.52], [ENGINE.exit + 1.0, 1.56], [-5.0, R - 0.4], [-4.45, R - 0.36],
  [-4.4, R - 0.3], [-3.75, R - 0.3], [-3.7, R - 0.36], [-2.8, R - 0.36], [-2.62, R - 0.06],
  [-2.5, R], [-2.25, R], [-2.2, R + 0.07], [-1.55, R + 0.07], [-1.5, R],
  [0.05, R], [0.1, R + 0.07], [0.75, R + 0.07], [0.8, R + 0.01],
  [2.15, R + 0.01], [2.2, R + 0.1], [2.95, R + 0.1], [3.0, R + 0.02],
  [ENGINE.lip - 0.28, R], [ENGINE.lip - 0.08, R - 0.1], [ENGINE.lip, R - 0.26], [ENGINE.lip - 0.03, R - 0.38],
];
const FAN = ENGINE.lip - 0.65;                      // the fan's face, in the intake

// One engine at x: the drum, the dark throat in to the fan, the fan, its hub and four stators;
// the nozzle's dark cone in to the white-hot core, the ring of lamps round the nozzle's end, the
// white rim round the intake's lip; and the exhaust's glows, kept in `glows`.
function engine(into, x, glows, g) {
  const { y } = ENGINE;
  lathe(into.drum, DRUM, x, y, 30);
  const lip = DRUM[DRUM.length - 1];
  lathe(into.throat, [[lip[0], lip[1]], [FAN + 0.2, lip[1] - 0.02], [FAN, lip[1] - 0.04]], x, y, 24);
  disc(into.fan, [x, y, FAN], lip[1] - 0.04, 24, [0, 0, 1]);
  lathe(into.hub, [[FAN, 0.62], [FAN + 0.18, 0.58], [FAN + 0.3, 0.42], [FAN + 0.38, 0.2], [FAN + 0.4, 0]], x, y, 16);
  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * TAU + Math.PI / 4;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    strut(into.dark, [x + c * 0.5, y + s * 0.5, FAN + 0.18], [x + c * (lip[1] - 0.06), y + s * (lip[1] - 0.06), FAN + 0.18], 0.1, 0.16);
  }
  // The nozzle: a dark cone in to the core, the core, and the lamps round its end (frames 22, 23).
  lathe(into.throat, [[ENGINE.exit, 1.02], [ENGINE.exit + 0.5, 0.98], [ENGINE.exit + 1.0, 0.9], [ENGINE.exit + 1.2, 0.5]], x, y, 24, true);
  disc(into.core, [x, y, ENGINE.exit + 0.3], 1.0, 20, [0, 0, -1]);
  for (let k = 0; k < 6; k += 1) {
    const yy = y - 0.75 + k * 0.3;
    const half = Math.sqrt(Math.max(0, 0.96 ** 2 - (yy - y) ** 2));
    square(into.dark, [x, yy, ENGINE.exit + 0.45], [half, 0.025, 0.05]);
  }
  lampRing(into.ring, [x, y, ENGINE.exit - 0.005], [1, 0, 0], [0, 1, 0], 1.04, 1.34, 28, 1, [0, 0, -1]);
  lampRing(into.rim, [x, y, ENGINE.lip + 0.005], [1, 0, 0], [0, 1, 0], lip[1] + 0.03, lip[1] + 0.12, 36, 1, [0, 0, 1]);
  for (const [color, size, z, rest] of [[LAMPS.halo, 5.2, ENGINE.exit - 0.6, 0.85], [LAMPS.ring, 3.9, ENGINE.exit - 0.1, 0.8], [LAMPS.core, 3.4, ENGINE.exit - 0.3, 1]]) {
    const sprite = glow(g, color, size, x, y, z, rest);
    sprite.userData.rest = rest;
    glows.push(sprite);
  }
}

// A pylon: a thick slab from the after body's shoulder up to the engine's inner flank, wider at
// the root, its leading and trailing edges bevelled, lifting a little in its middle like a gull's
// wing, its ends closed inside the body and the drum.
function pylon(into, side) {
  const { root, tip } = PYLON;
  const along = (t) => ({
    x: side * lerp(root.at[0], tip.at[0], t),
    y: lerp(root.at[1], tip.at[1], t) + Math.sin(clamp(t) * Math.PI) * 0.12,
    from: lerp(root.from, tip.from, t),
    to: lerp(root.to, tip.to, t),
    thick: lerp(root.thick, tip.thick, t),
  });
  const ts = [-0.2, 0.5, 1.12];
  const rims = ts.map((t) => {
    const s = along(t);
    const h = s.thick / 2;
    return [[s.x, s.y, s.from], [s.x, s.y + h, s.from - 0.45], [s.x, s.y + h, s.to + 0.35], [s.x, s.y, s.to], [s.x, s.y - h, s.to + 0.35], [s.x, s.y - h, s.from - 0.45]];
  });
  const [x0, x1] = [rims[0][0][0], rims[2][0][0]];
  const uv = ([px, , pz]) => [(px - x0) / (x1 - x0), (pz - root.to) / (root.from - root.to)];
  for (let k = 0; k < 2; k += 1) {
    const axis = along((ts[k] + ts[k + 1]) / 2);
    for (let e = 0; e < 6; e += 1) {
      const f = (e + 1) % 6;
      const pts = [rims[k][e], rims[k][f], rims[k + 1][f], rims[k + 1][e]];
      const mid = scale(add(add(pts[0], pts[1]), add(pts[2], pts[3])), 0.25);
      quad(into.pylon, pts, [0, mid[1] - axis.y, mid[2] - (axis.from + axis.to) / 2], pts.map(uv));
    }
  }
  for (const [k, way] of [[0, -side], [2, side]]) plate(into.pylon, rims[k].map(([, py, pz]) => [pz, py]), [], ([pz, py]) => [rims[k][0][0], py, pz], [way, 0, 0], () => [0, 0]);
}

///////////////
// The cannons, the legs, the spine
///////////////

// A cannon on each cheek of the nose: a round turret mount on the cheek, an arm out and forward
// to the receiver, and the long barrel with its collars to the flared muzzle, sooted at its end
// (frames 01, 02, 03).
function cannons(into) {
  for (const side of [-1, 1]) {
    const mount = [side * (CANNON.x + 0.08), CANNON.y, CANNON.mount];
    const line = [side * (CANNON.x + 0.3), CANNON.y + 0.05];
    cone(into.plate, [side * 1.45, mount[1], mount[2]], [side * (CANNON.x + 0.24), mount[1], mount[2]], 0.52, 0.48, 14, [false, true]);
    cone(into.dark, [side * (CANNON.x + 0.2), mount[1], mount[2]], [side * (CANNON.x + 0.26), mount[1], mount[2]], 0.3, 0.26, 14, [false, true]);
    strut(into.plate, [mount[0] + side * 0.12, mount[1] + 0.02, mount[2]], [line[0], line[1], CANNON.breech], 0.22, 0.26);
    square(into.dark, [line[0], line[1], CANNON.breech + 0.42], [0.21, 0.24, 0.6]);
    square(into.plate, [line[0], line[1] + 0.16, CANNON.breech + 0.3], [0.09, 0.05, 0.35]);
    const from = CANNON.breech + 0.95;
    const flare = CANNON.muzzle - 0.32;
    cone(into.dark, [line[0], line[1], from], [line[0], line[1], flare], CANNON.r * 1.25, CANNON.r, 10);
    for (const z of [from + 0.12, from + 0.7, flare - 0.55]) cone(into.plate, [line[0], line[1], z], [line[0], line[1], z + 0.16], CANNON.r + 0.045, CANNON.r + 0.045, 10, [true, true]);
    cone(into.soot, [line[0], line[1], flare], [line[0], line[1], CANNON.muzzle], CANNON.r + 0.01, CANNON.r + 0.08, 10);
    cone(into.dark, [line[0], line[1], CANNON.muzzle], [line[0], line[1], CANNON.muzzle + 0.01], CANNON.r + 0.08, CANNON.r * 0.6, 10, [false, true]);
  }
}

// A landing leg on its pad: a fairing at the root, the upper strut out to the knee, the lower
// strut down to the pad with a bright oleo beside it and a brace back to the belly, and the wide
// flat pad with a block on it. Each in a leg group of its own, folding into its root in flight
// (frames 01, 09, 12, 14).
function landingLeg(g, looks, { pad, half, root }) {
  const group = leg(g, root);
  const into = { dark: bin(), plate: bin(), chrome: bin() };
  const side = Math.sign(pad[0]);
  const foot = [pad[0], 0.3, pad[1]];
  const knee = side ? [pad[0] - side * 0.12, Math.min(1.05, root[1] - 0.12), pad[1] + 0.3] : [0, Math.min(0.9, root[1] - 0.1), root[2] + 0.45];
  strut(into.plate, root, knee, side ? 0.52 : 0.44, 0.46);
  strut(into.dark, add(root, [0, 0.05, 0]), add(root, scale(sub(knee, root), 0.35)), 0.72, 0.6);
  strut(into.dark, knee, foot, 0.42, 0.42);
  strut(into.plate, add(knee, [0, -0.1, 0.24]), add(foot, [0, 0.25, 0.24]), 0.3, 0.08);
  square(into.plate, knee, [0.3, 0.26, 0.3]);
  cone(into.chrome, add(knee, [0, -0.2, -0.3]), add(foot, [0, 0.14, -0.3]), 0.08, 0.08, 8);
  cone(into.dark, add(knee, [0, -0.2, -0.3]), add(knee, [0, -0.55, -0.3]), 0.13, 0.13, 8);
  cone(into.dark, [root[0] - side * 0.1, root[1] + 0.02, root[2] - 0.7], scale(add(knee, foot), 0.5), 0.1, 0.1, 8);
  square(into.dark, [pad[0], 0.08, pad[1]], [half[0], 0.08, half[1]]);
  square(into.plate, [pad[0], 0.2, pad[1]], [half[0] * 0.6, 0.05, half[1] * 0.65]);
  square(into.dark, [pad[0], 0.34, pad[1]], [0.26, 0.1, 0.3]);
  for (const [name, heap] of Object.entries(into)) mesh(group, heap, looks[name], `razorcrest-leg-${name}`);
  return group;
}

// On the top: the twin raised tubes along its edges from the canopy aft, over the flare to the
// pylons' roots (frames 05, 11), and the rounded slot-shaped fitting flush on the spine between
// the pylons (frame 07).
function spine(into) {
  const path = [7.0, 6.2, 5.4, 4.8, 4.2, 3.5, 2.6, 1.6, 0.4].map((z) => {
    const lines = bodyAt(z);
    const roll = section(z, lines)[8];              // over the dome's shoulder, where it rolls over to the top
    const edge = mix(lines.top, roll, domeAt(z));
    return [edge[0] + 0.06, edge[1] + 0.1, z];
  });
  for (const side of [-1, 1]) {
    for (let k = 0; k < path.length - 1; k += 1) {
      const [a, b] = [path[k], path[k + 1]];
      cone(into.tube, [side * a[0], a[1], a[2] + (k ? 0.04 : 0)], [side * b[0], b[1], b[2] - 0.04], 0.15, 0.15, 10, [k === 0, k === path.length - 2]);
    }
  }
  // The slot fitting: a raised racetrack rim and the dark slot flush inside it, a bar down it.
  const at = -2.5;
  const y = bodyAt(at).top[1];
  const track = (half, long, n = 9) => {
    const pts = [];
    for (const end of [1, -1]) {
      for (let k = 0; k <= n; k += 1) {
        const a = (k / n) * Math.PI;
        pts.push([end * half * Math.cos(a), at + end * (long + half * Math.sin(a))]);
      }
    }
    return pts;
  };
  const outer = track(0.48, 1.05);
  const inner = track(0.34, 0.95);
  plate(into.plate, outer, [inner], ([x, z]) => [x, y + 0.05, z], [0, 1, 0], () => [0, 0]);
  for (let k = 0; k < outer.length; k += 1) {
    const [a, b] = [outer[k], outer[(k + 1) % outer.length]];
    quad(into.plate, [[a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + 0.05, b[1]], [a[0], y + 0.05, a[1]]], [(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2 - at]);
  }
  plate(into.dark, inner, [], ([x, z]) => [x, y + 0.012, z], [0, 1, 0], () => [0, 0]);
  square(into.plate, [0, y + 0.03, at], [0.08, 0.03, 0.9]);
}

// The cylindrical fitting on its bracket on the port quarter, its axis out and aft, banded
// (frame 14).
function quarterFitting(into) {
  const a = [2.82, 3.25, -9.35];
  const b = [3.12, 3.25, -10.55];
  const way = unit(sub(b, a));
  strut(into.dark, [2.42, 3.25, -9.75], [2.86, 3.25, -9.8], 0.42, 0.24);
  cone(into.plate, a, b, 0.3, 0.3, 14, [true, false]);
  cone(into.dark, b, add(b, scale(way, 0.08)), 0.32, 0.22, 14, [false, true]);
  for (const t of [0.2, 0.5, 0.8]) {
    const c = add(a, scale(sub(b, a), t));
    cone(into.dark, c, add(c, scale(way, 0.1)), 0.33, 0.33, 14);
  }
}

///////////////
// The hull
///////////////

export function build(g, m) {
  const looks = {
    skin: painted(paintBody, [4096, 1024], 0.47, 0.45),
    quilt: painted(paintQuilt, [512, 512], 0.52, 0.45, true),
    hatch: painted(paintHatch, [256, 336], 0.55, 0.4),
    pylon: painted(paintPylon, [256, 512], 0.52, 0.45),
    drum: painted(paintDrum(DRUM), [512, 512], 0.48, 0.5),
    fan: painted(paintFan, [256, 256], 0.6, 0.4),
    glass: new THREE.MeshStandardMaterial({ color: '#2A3138', emissive: '#0B1015', roughness: 0.05, metalness: 0.5 }),
    frame: new THREE.MeshStandardMaterial({ color: '#363532', roughness: 0.55, metalness: 0.45 }),
    plate: m.plate,
    dark: m.dark,
    tube: new THREE.MeshStandardMaterial({ color: '#4E4D49', roughness: 0.5, metalness: 0.45 }),
    inner: new THREE.MeshStandardMaterial({ color: '#22150F', roughness: 0.9, metalness: 0.1 }),
    den: basic('#1A0A07', { fog: false }),
    hub: new THREE.MeshStandardMaterial({ color: '#3B3A37', roughness: 0.55, metalness: 0.55 }),
    throat: new THREE.MeshStandardMaterial({ color: '#141516', roughness: 0.85, metalness: 0.3, side: THREE.DoubleSide }),
    chrome: new THREE.MeshStandardMaterial({ color: '#B9BCBE', roughness: 0.25, metalness: 0.9 }),
    tread: new THREE.MeshStandardMaterial({ color: '#3E3F3D', roughness: 0.8, metalness: 0.45 }),
    soot: new THREE.MeshStandardMaterial({ color: HULL.scorch, roughness: 0.95, metalness: 0.1 }),
    lamp: basic(LAMPS.nose, { fog: false }),
    dim: basic('#6A2218', { fog: false }),
    core: basic(LAMPS.core, { fog: false, opacity: 1, side: THREE.DoubleSide }),
    ring: basic(LAMPS.ring, { fog: false }),
    rim: basic(LAMPS.rim, { fog: false, opacity: 0 }),
  };
  const heaps = {};
  const into = new Proxy(heaps, { get: (kept, name) => (kept[name] ??= bin()) });

  // The body, its glass, the overhang and the faces at its ends; the side hatch's bay.
  sideBay(into, body(into));

  // The engines on their pylons, and the exhaust's glows.
  const glows = [];
  for (const side of [-1, 1]) {
    engine(into, side * ENGINE.x, glows, g);
    pylon(into, side);
  }

  // The cannons, the spine and the quarter's fitting; the nose's red lamps glow.
  cannons(into);
  spine(into);
  quarterFitting(into);
  for (const [x, y] of NOSE.lamps) glow(g, LAMPS.nose, 0.55, x, y, NOSE.z - NOSE.panel.deep + 0.16, 0.8);

  for (const [name, made] of Object.entries(heaps)) {
    const part = mesh(g, made, looks[name], `razorcrest-hull-${name}`);
    if (part && ['skin', 'quilt', 'drum', 'pylon', 'hatch'].includes(name)) part.castShadow = part.receiveShadow = true;
  }

  // The landing legs, and the side hatch's door.
  const legs = LEGS.map((spec) => landingLeg(g, looks, spec));
  const hatch = sideDoor(g, looks);
  const parts = { glows, legs, hatch, exhaust: { core: looks.core, ring: looks.ring, rim: looks.rim } };
  burn(parts, 1);
  return parts;
}

///////////////
// What moves
///////////////

// How far the ship is off the ground, 0 to 1, as its landing gear tells it (folded in flight).
const aloft = (parts) => 1 - Math.min(1, parts?.legs?.[0]?.scale?.x ?? 1);

const RING = new THREE.Color(LAMPS.ring);

// How bright the engines burn, 0 cold to 1 full: the exhaust's core and glows and the lamps round
// the nozzles. On the ground they idle at a tenth of their flight's heat, the nozzles near dark, and
// the white rims round the intakes light only in flight (`flight`, 0 to 1, or what the folded gear tells).
export function burn(parts, level, flight) {
  const up = clamp(flight ?? aloft(parts));
  const heat = clamp(level) * (0.1 + 0.9 * up);
  for (const made of parts?.glows ?? []) made.material.opacity = made.userData.rest * heat * heat;
  const lit = parts?.exhaust;
  if (!lit) return;
  lit.core.opacity = heat;
  lit.ring.color.copy(RING).multiplyScalar(0.06 + 0.94 * heat ** 1.5);
  lit.rim.opacity = up * 0.6;
}

// The side hatch `open`, 0 shut to 1 down: its door turns out and down about its sill until its
// lip rests on the deck.
export function sideHatch(parts, open) {
  if (!parts?.hatch) return;
  const k = clamp(open ?? 0);
  parts.hatch.rotation.z = -DROP * k;
  const leaf = parts.hatch.userData.leaf;
  if (leaf) leaf.position.y = LEAF * ease((k - 0.2) / 0.8);
}
