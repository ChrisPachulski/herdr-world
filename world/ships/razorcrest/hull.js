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
import { BODY, bodyAt, TAIL, NOSE, CANOPY as DOME, ENGINE, PYLON, CANNON, LEGS, STERN, HATCH, sternZ } from './plan.js';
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
const ROWS = [-10.6, -9.0, -7.8, -6.6, -6.0, -4.5, -3.0, -1.5, 0.0, 1.6, 3.5, 3.7, 4.2, 4.8, 5.4, 6.2, 7.0, 7.6, 8.0, 8.18, 8.6, 8.78, 9.25, 9.7, 9.88, 10.1, 10.3, 10.5, 10.72, 10.85, 10.95, 10.985, NOSE.z];

// The canopy's glass, as runs of rows and of points across one side (0 the keel's edge, 4 the
// shoulder, 11 the crown): the big side pane, two small panes along the top behind it, and the
// big curved front pane over the bow (frames 04, 24); between them the dome's heavy frames.
const PANES = [
  { from: 8.78, to: 9.7, cols: [5, 8] },
  { from: 7.6, to: 8.0, cols: [6, 9] },
  { from: 8.18, to: 8.6, cols: [6, 9] },
  { from: 9.88, to: 10.95, cols: [5, 8] },
  { from: 9.88, to: 10.985, cols: [10, 10] },
];
const INSET = 0.118;                                // how deep the glass sits in its frames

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
const BAY = { from: 1.6, to: 3.7, low: HATCH.y - 0.18, high: HATCH.y + HATCH.high + 0.12 };
const inBay = (zm, i) => zm > BAY.from && zm < BAY.to && i >= 1 && i <= 3;

// How far the side hatch's door turns, down: hinged on its sill, its top swung out and down
// until the lip of the leaf slid out of it rests on the deck HATCH.reach out from the flank.
const DROP = HATCH.drop;
const SLIDE = HATCH.high - 0.055;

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
      const metal = tones[Math.floor(hash(s) * tones.length) % tones.length];
      const shade = (hash(s + 0.5) - 0.5) * 0.05 - 0.025;
      const face = pen.createLinearGradient(x, y, x + long, y + tall * 2);
      face.addColorStop(0, tone(metal, shade + 0.024));
      face.addColorStop(1, tone(metal, shade - 0.027));
      pen.fillStyle = face;
      pen.fillRect(x, y, long, tall);
      pen.fillStyle = 'rgba(18, 18, 17, 0.32)';
      pen.fillRect(x, y, long * (0.55 + 0.45 * hash(s + 8.9)), 0.68);
      pen.fillRect(x, y, 0.7, tall);
      pen.fillStyle = 'rgba(214, 208, 196, 0.23)';
      pen.fillRect(x + 1, y + 1, long * (0.28 + 0.65 * hash(s + 7.4)), 1);
      pen.fillRect(x + long - 1.4, y + tall * 0.32, 0.8, tall * 0.49);
      const pick = hash(s + 1.7);
      if (pick < 0.22 && long > 14 && tall > 10) {
        const [iw, ih] = [long * (0.3 + 0.3 * hash(s + 2.1)), tall * (0.3 + 0.35 * hash(s + 2.7))];
        const [ix, iy] = [x + (long - iw) * hash(s + 3.3), y + (tall - ih) * hash(s + 3.9)];
        pen.fillStyle = 'rgba(30, 30, 29, 0.14)';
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
  for (let i = 0; i < area / (3200 * px * px); i += 1) {
    const r = px * (8 + 23 * hash(seed + i * 7.7));
    const x = x0 + (x1 - x0) * hash(seed + i * 2.9);
    const y = y0 + (y1 - y0) * hash(seed + i * 4.3);
    const turn = hash(seed + i * 3.9) * TAU;
    pen.fillStyle = tone(HULL.hull, (hash(seed + i * 9.1) - 0.5) * 0.2);
    pen.globalAlpha = 0.55 + 0.35 * hash(seed + i * 1.3);
    pen.beginPath();
    for (let k = 0; k < 9; k += 1) {
      const angle = turn + k * TAU / 9;
      const reach = r * (0.32 + 0.75 * hash(seed + i * 21.9 + k * 7.6));
      const at = [x + Math.cos(angle) * reach * 1.4, y + Math.sin(angle) * reach * 0.72];
      if (k) pen.lineTo(...at);
      else pen.moveTo(...at);
    }
    pen.closePath();
    pen.fill();
  }
  pen.globalAlpha = 1;
  for (let i = 0; i < area / (260 * px * px); i += 1) {
    pen.fillStyle = `rgba(96, 74, 34, ${0.12 + 0.2 * hash(seed + i * 1.9)})`;
    pen.beginPath();
    pen.ellipse(x0 + (x1 - x0) * hash(seed + i * 3.7), y0 + (y1 - y0) * hash(seed + i * 5.1), px * (2 + 7 * hash(seed + i * 2.3)), px * (0.6 + 1.2 * hash(seed + i)), (hash(seed + i * 8.9) - 0.5) * 0.6, 0, TAU);
    pen.fill();
  }
  for (let i = 0; i < area / (660 * px * px); i += 1) {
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
    for (let n = 0; n < long / (15 * px); n += 1) {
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
function paintBody(pen, w, h, repairs = false) {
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
  const cuts = [-0.2, 0.08, 0.18, 0.27, 0.34, 0.43, 0.55, 0.64, 0.71, 0.82, 0.94, 1.15];
  const offsets = cuts.map((_, slot) => mx * (hash(64 + slot * 3) - 0.5) * 0.9);
  for (let b = 0; b < cuts.length - 1; b += 1) {
    pen.save();
    pen.beginPath();
    const left = w * cuts[b];
    const right = w * cuts[b + 1];
    const [start, end] = [offsets[b], offsets[b + 1]];
    pen.moveTo(left - start, 0);
    pen.lineTo(right - end, 0);
    pen.lineTo(right + end, h);
    pen.lineTo(left + start, h);
    pen.closePath();
    pen.clip();
    plates(pen, left - Math.abs(start), -my * hash(b + 47), right - left + Math.abs(start) + Math.abs(end), h + my, mx * 0.8, my, 31 + b * 97);
    pen.restore();
  }
  // Seams along the chines and the shoulders, and grime heavier low on the flanks and under the
  // keel, column by column as the lines run along the body.
  const step = 0.1;
  for (let z = TAIL.z; z < NOSE.z; z += step) {
    pen.fillStyle = 'rgba(14, 14, 13, 0.19)';
    for (const [side, j] of [[1, 0], [1, 2], [-1, 0], [-1, 2]]) pen.fillRect(X(z), Y(vOf(side, j, z)) - 0.35, mx * step + 1, 0.7);
    for (const side of [1, -1]) {
      const [chine, keel] = [Y(vOf(side, 2, z)), Y(vOf(side, -1, z))];
      const low = pen.createLinearGradient(0, chine, 0, keel);
      low.addColorStop(0, 'rgba(30, 26, 22, 0)');
      low.addColorStop(1, 'rgba(30, 26, 22, 0.18)');
      pen.fillStyle = low;
      pen.fillRect(X(z), Math.min(chine, keel), mx * step + 1, Math.abs(keel - chine));
    }
  }
  if (repairs) {
    for (const [from, to, side, lo, hi, color] of [
      [-9.4, -6.6, 1, 0, 1.9, '#B8BBB2'], [-7.3, -4.9, -1, 0, 2, '#88918A'],
      [-5.8, -2.55, 1, 0.25, 2.2, '#617362'], [-4.3, -2.7, -1, 0.1, 2.2, '#B6B6AB'],
      [-2.5, -0.8, 1, 0.4, 1.8, '#9C8046'], [-0.6, 1.4, -1, 1.2, 3.3, '#BABAB0'],
      [-4.9, -3.7, 1, 2.1, 3.6, '#B6BAB6'], [-3.5, -2.5, 1, 2.4, 3.6, '#7B807F'],
      [3.9, 5.3, 1, 0.2, 1.9, '#929991'], [6.4, 8.9, -1, 0.2, 2.4, '#747F75'],
    ]) {
      const corners = [at(from, side, lo), at(to, side, lo), at(to, side, hi), at(from, side, hi)];
      pen.fillStyle = color;
      pen.strokeStyle = '#4E514C';
      pen.lineWidth = 1.2;
      pen.beginPath();
      pen.moveTo(...corners[0]);
      for (const point of corners.slice(1)) pen.lineTo(...point);
      pen.closePath();
      pen.fill();
      pen.stroke();
    }
  }
  weather(pen, 0, 0, w, h, mx, 7, 420);
  for (let i = 0; i < 165; i += 1) {
    const x = w * hash(i * 13.71 + 124);
    const y = h * hash(i * 5.31 + 163);
    const radius = mx * (0.12 + 0.68 * hash(i * 7.61 + 47));
    const haze = pen.createRadialGradient(x, y, 0, x, y, radius);
    haze.addColorStop(0, i % 3 ? 'rgba(49,45,38,0.19)' : 'rgba(202,200,187,0.22)');
    haze.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = haze;
    pen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  for (let i = 0; i < 3500; i += 1) {
    const x = w * hash(i * 17.73 + 753);
    const y = h * hash(i * 7.19 + 910);
    pen.fillStyle = i % 5 ? 'rgba(40,39,33,0.23)' : 'rgba(191,193,182,0.35)';
    pen.fillRect(x, y, 0.7 + 3.2 * hash(i * 7.81), 0.65 + 0.9 * hash(i * 3.71));
  }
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
  // Two diagonal stripes on each side of the neck's flank, rising aft from behind the cannon.
  for (const [side, z, seed] of [[1, 8.1, 21], [1, 7.2, 23], [-1, 8.1, 27], [-1, 7.2, 29]]) {
    const [z1, j0, j1, half] = [z - 2.7, 1.25, 4.05, 0.21];
    ochre(pen, [at(z + half, side, j0), at(z1 + half, side, j1), at(z1 - half, side, j1), at(z - half, side, j0)], seed, 1, 0.49);
  }
  // The heavy paint round the side hatch, worn through to the plates (frames 08, 12): over the flank
  // all round the bay, thickest above it and aft of it.
  ochre(pen, [at(0.7, 1, 0.4), at(0.9, 1, 3.6), at(1.4, 1, 4.6), at(3.2, 1, 5.2), at(4.6, 1, 4.4), at(4.3, 1, 3.7), at(2.4, 1, 0.5)], 41, 1.9, 0.39);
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
    plates(pen, 0, 0, w, h, w / 11.6, h / run[run.length - 1], 501, ['#686863', '#555754', '#797A77', '#626561', '#85837B']);
    for (let k = 0; k < profile.length - 1; k += 1) {
      if (profile[k][1] < 1.9 || profile[k + 1][1] < 1.9) continue;
      const [y0, y1] = [(1 - v[k + 1]) * h, (1 - v[k]) * h];
      pen.fillStyle = '#46443F';
      pen.fillRect(0, y0, w, y1 - y0);
      pen.fillStyle = 'rgba(20, 19, 18, 0.55)';
      for (let x = 0; x < w; x += w / 28) pen.fillRect(x, y0, 1.6, y1 - y0);
    }
    const soot = pen.createLinearGradient(0, h, 0, h * 0.45);
    soot.addColorStop(0, 'rgba(26, 23, 20, 0.59)');
    soot.addColorStop(0.35, 'rgba(23, 21, 19, 0.28)');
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
  return new THREE.MeshStandardMaterial({ map, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: 0.12, bumpMap: map, bumpScale: 0.022, roughness: rough, metalness: metal, flatShading: false });
}

function variedReflectance(material) {
  const map = material.map;
  const width = Math.floor(map.image.width / 2);
  const height = Math.floor(map.image.height / 2);
  material.roughnessMap = canvasTex(width, height, (pen) => {
    pen.fillStyle = '#8B8B8B';
    pen.fillRect(0, 0, width, height);
  pen.globalAlpha = 0.57;
    pen.drawImage(map.image, 0, 0, width, height);
    pen.globalAlpha = 1;
  });
  material.roughnessMap.colorSpace = THREE.NoColorSpace;
  material.roughness = 0.99;
  return material;
}

function frameFinish(pen, w, h) {
  pen.fillStyle = '#555853';
  pen.fillRect(0, 0, w, h);
  weather(pen, 0, 0, w, h, w / 3, 717, 110);
  for (let i = 0; i < 230; i += 1) {
    const x = w * hash(i * 11.7 + 717);
    const y = h * hash(i * 4.1 + 723);
    pen.fillStyle = i % 4 ? 'rgba(188, 190, 176, 0.26)' : 'rgba(35, 34, 30, 0.55)';
    pen.fillRect(x, y, 1 + 9 * hash(i + 211), 1 + hash(i + 48));
  }
}

function paneFinish(pen, w, h, ice = false) {
  const glaze = pen.createLinearGradient(0, 0, w * 0.8, h);
  glaze.addColorStop(0, ice ? '#C2D8DC' : '#617174');
  glaze.addColorStop(0.38, ice ? '#697D85' : '#242D2F');
  glaze.addColorStop(0.68, ice ? '#798F96' : '#424D50');
  glaze.addColorStop(1, '#1D2328');
  pen.fillStyle = glaze;
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < (ice ? 860 : 130); k += 1) {
    const x = hash(k * 25.1) * w;
    const y = hash(k * 17.2) * h;
    const r = 0.5 + hash(k * 2.2) ** 2 * (ice ? 20 : 8);
    pen.fillStyle = ice ? 'rgba(215, 231, 232, 0.34)' : 'rgba(190, 204, 194, 0.12)';
    pen.beginPath();
    pen.ellipse(x, y, r, r * 0.25, -0.52, 0, TAU);
    pen.fill();
  }
}

///////////////
// Pieces
///////////////

// One flat triangle, turned to face `facing`.
function tri(into, corners, facing, uvs = [[0, 0], [1, 0], [1, 1]], normals = null) {
  let n = unit(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])));
  const order = dot(n, facing) >= 0 ? [0, 1, 2] : [0, 2, 1];
  if (dot(n, facing) < 0) n = scale(n, -1);
  for (const k of order) {
    into.position.push(...corners[k]);
    into.normal.push(...(normals?.[k] ?? n));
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
function plate(into, outline, holes, place, facing, uv, normal = null) {
  const v2 = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));
  const all = [...outline, ...holes.flat()];
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v2(outline), holes.map(v2))) {
    const points = [all[a], all[b], all[c]];
    tri(into, points.map(place), facing, points.map(uv), normal && points.map(normal));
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

function pane(into, points, normals, uvs, rim, facing) {
  const next = (i) => (i + 1) % 4;
  const prev = (i) => (i + 3) % 4;
  const raw = (i) => ({ at: points[i], n: normals[i], uv: uvs[i] });
  const toward = (i, j, distance) => {
    const span = sub(points[j], points[i]);
    const t = Math.min(0.38, distance / Math.hypot(...span));
    return { at: add(points[i], scale(span, t)), n: unit(add(scale(normals[i], 1 - t), scale(normals[j], t))), uv: mix(uvs[i], uvs[j], t) };
  };
  const outline = [];
  for (let i = 0; i < 4; i += 1) {
    if (!rim[prev(i)] || !rim[i]) {
      outline.push({ ...raw(i), rim: rim[i] });
      continue;
    }
    const radius = points[i][1] < DOME.spring + 0.57 ? 0.19 : 0.124;
    const a = toward(i, prev(i), radius);
    const b = toward(i, next(i), radius);
    const arc = [a, {
      at: add(scale(points[i], 0.414), scale(add(a.at, b.at), 0.293)),
      n: unit(add(a.n, b.n)), uv: mix(uvs[i], mix(a.uv, b.uv, 0.5), 0.586),
    }, b];
    for (let k = 0; k < 2; k += 1) {
      const fill = [raw(i), arc[k], arc[k + 1]];
      tri(into.canopy, fill.map(({ at }) => at), facing, fill.map(({ uv }) => uv), fill.map(({ n }) => n));
    }
    outline.push(...arc.map((point) => ({ ...point, rim: true })));
  }

  const sunk = ({ at, n }) => sub(at, scale(n, INSET));
  const glassUv = ({ uv: [u, v] }) => [(TAIL.z + u * (NOSE.z - TAIL.z) - 7.6) / 3.4, (v - 0.28) / 0.44];
  if (outline.length === 4) {
    quad(into.glass, outline.map(sunk), facing, outline.map(glassUv), normals);
  } else {
    for (let k = 1; k < outline.length - 1; k += 1) {
      const verts = [outline[0], outline[k], outline[k + 1]];
      tri(into.glass, verts.map(sunk), facing, verts.map(glassUv), verts.map(({ n }) => n));
    }
  }
  const centre = scale(points.reduce(add), 0.25);
  for (let k = 0; k < outline.length; k += 1) {
    const a = outline[k];
    if (!a.rim) continue;
    const b = outline[(k + 1) % outline.length];
    const towardGlass = unit(cross(facing, sub(b.at, a.at)));
    const middle = scale(add(a.at, b.at), 0.5);
    const inside = dot(towardGlass, sub(centre, middle)) < 0 ? scale(towardGlass, -1) : towardGlass;
    const at = ({ at: point, n }, inset, width) => add(sub(point, scale(n, inset)), scale(inside, width));
    const welt = [at(a, 0.012, 0.042), at(b, 0.012, 0.042)];
    const rebate = [at(a, 0.064, 0.042), at(b, 0.064, 0.042)];
    const across = Math.hypot(...sub(b.at, a.at)) * 1.4;
    const finish = [[0, 0], [across, 0], [across, 0.075], [0, 0.075]];
    quad(into.windowLip, [a.at, b.at, welt[1], welt[0]], facing, finish, [a.n, b.n, b.n, a.n]);
    quad(into.frame, [welt[0], welt[1], rebate[1], rebate[0]], inside);
    quad(into.inner, [rebate[0], rebate[1], sunk(b), sunk(a)], inside);
  }
}

// The body from the stern doorway to the nose, the canopy's glass sunk in its frames, the side
// hatch's bay left open; the overhang over the doorway, the stern's face round it and the nose's
// face, its recessed panel and its two red lamps. Returns the body's rings, as points.
function body(into) {
  const R = ROWS.length;
  const bowBack = (x, y) => 0.49 * (x / NOSE.half) ** 2 + 0.22 * ((y - 3.25) / 2.1) ** 2;
  const grid = ROWS.map((z) => ring(z).map(([x, y]) => [x, y, z - bowBack(x, y) * ease((z - 9.8) / 1.2)]));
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
    const across = k === 0 || k === 12 || (k >= 5 && soft[r]) || (k >= 2 && k <= 5 && ROWS[r] > 9.7) ? [(i + 23) % 24, i % 24] : [c];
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
        const sash = zm > 7.55 && sideOf(c) >= 4;
        quad(sash ? into.canopy : into.skin, points, faces[r][c], corners.map(([rr, i]) => uvAt(rr, i)), normals);
        continue;
      }
      const rim = [[r - 1, c], [r, (c + 1) % 24], [r + 1, c], [r, (c + 23) % 24]].map(([rr, cc]) => !glassy(rr, cc));
      pane(into, points, normals, corners.map(([rr, i]) => uvAt(rr, i)), rim, faces[r][c]);
    }
  }
  // The overhang: the after body run on over the doorway to its squared end, its underside where
  // the shut ramp's top meets it, and its end.
  const over = [TAIL.z, STERN.z].map((z, k) => ring(z, lineOf(BODY[k]), false).map(([x, y]) => [x, y, z + (k ? 0 : 0.38 * Math.max(0, (TAIL.under + 0.39 - y) / 0.39))]));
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
  plate(into.quilt, over[0].slice(0, 24).map(([x, y]) => [x, y]), [], ([x, y]) => [x, y, TAIL.z + 0.38 * Math.max(0, (TAIL.under + 0.39 - y) / 0.39)], [0, 0, -1], quilt(0.3));
  // The stern's face round the doorway, up under the overhang.
  const half = STERN.half;
  const door = [[-half, STERN.y], [half, STERN.y], [half, STERN.lintel], [-half, STERN.lintel]];
  plate(into.quilt, grid[0].slice(0, 24).map(([x, y]) => [x, y]), [door], ([x, y]) => {
    const rake = Math.min(0, sternZ(y) - STERN.z);
    const chamfer = ease((Math.abs(x) - half) / 0.48);
    return [x, y, STERN.z + rake * (1 - chamfer) * ease((y - STERN.lintel) / 0.95)];
  }, [0, 0, -1], quilt(0.6));
  // The nose's silvery insert, stepped rim and two recessed lamps (frames 03, 04).
  const P = NOSE.panel;
  const cut = (inset, corner) => {
    const half = P.half - inset;
    const low = P.low + inset;
    const high = P.high - inset;
    return [[1, -1], [1, 1], [-1, 1], [-1, -1]].flatMap(([sx, sy], i) =>
      Array.from({ length: 5 }, (_, k) => {
        const a = (i - 1 + k / 4) * Math.PI / 2;
        return [sx * (half - corner) + corner * Math.cos(a), (sy > 0 ? high - corner : low + corner) + corner * Math.sin(a)];
      }));
  };
  const panel = cut(0, 0.225);
  const bowFace = ([x, y], inset) => [x, y, NOSE.z - inset - bowBack(x, y)];
  const bowNormal = ([x, y]) => unit([0.98 * x / NOSE.half ** 2, 0.44 * (y - 3.25) / 2.1 ** 2, 1]);
  plate(into.quilt, grid[R - 1].slice(0, 24).map(([x, y]) => [x, y]), [panel], (point) => bowFace(point, 0), [0, 0, 1], quilt(0.1), bowNormal);
  const back = NOSE.z - P.deep;
  const rim = cut(0.063, 0.19);
  const insert = cut(0.1, 0.16);
  for (let k = 0; k < panel.length; k += 1) {
    const j = (k + 1) % panel.length;
    quad(into.sash, [bowFace(panel[k], 0), bowFace(panel[j], 0), bowFace(rim[j], P.deep - 0.08), bowFace(rim[k], P.deep - 0.08)], [0, 0, 1]);
    quad(into.frame, [bowFace(rim[k], P.deep - 0.08), bowFace(rim[j], P.deep - 0.08), bowFace(insert[j], P.deep), bowFace(insert[k], P.deep)], [0, 0, 1]);
  }
  plate(into.quilt, insert, [], (point) => bowFace(point, P.deep), [0, 0, 1], quilt(0.15));
  for (const x of [-0.39, 0.39]) {
    for (const y of [1.84, 2.8, 3.6, 4.29]) square(into.frame, bowFace([x, y], P.deep - 0.045), [0.038, 0.095, 0.026]);
  }
  for (const [x, y] of NOSE.lamps) {
    const at = back - bowBack(x, y);
    lathe(into.sash, [[at - 0.01, 0.157], [at + 0.112, 0.134], [at + 0.143, 0.071], [at + 0.103, 0.048]], x, y, 12);
    disc(into.lamp, [x, y, at + 0.108], 0.046, 10, [0, 0, 1]);
  }
  // Cockpit depth through the exterior panes, below the seated view and at the rear bulkhead.
  square(into.frame, [0, 5.16, 9.66], [1.16, 0.13, 0.28]);
  square(into.inner, [0, 5.54, 7.45], [1.23, 0.66, 0.12]);
  square(into.frame, [0, 5.55, 8.5], [0.23, 0.46, 0.1]);
  for (const side of [-1, 1]) {
    square(into.hub, [side * 0.84, 5.34, 8.1], [0.19, 0.3, 0.1]);
    square(into.sash, [side * 0.69, 5.23, 9.28], [0.34, 0.075, 0.28]);
  }
  return grid;
}

///////////////
// The side hatch
///////////////

// Lift the bay and its closed leaf out of the same unwrap as the adjoining hull.
function bayUv([z, y]) {
  const row = ring(z);
  const col = vcol(row);
  const f = clamp((y - BAY.low) / (BAY.high - BAY.low));
  return [(z - TAIL.z) / (NOSE.z - TAIL.z), lerp(col[1], col[4], f)];
}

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
  const uv = ([, y, z]) => bayUv([z, y]);
  const hullUv = ([r, i]) => [(ROWS[r] - TAIL.z) / (NOSE.z - TAIL.z), vcol(ring(ROWS[r]))[i]];
  for (let k = 0; k < loop.length; k += 1) {
    const [a, b] = [loop[k], loop[(k + 1) % loop.length]];
    const [A, B, PA, PB] = [grid[a[0]][a[1]], grid[b[0]][b[1]], onPlate(a), onPlate(b)];
    const out = (A[0] + B[0]) / 2 - X;
    let facing = [0, 0, (a[0] === rb ? 1 : -1) * (out < 0 ? 1 : -1)];
    if (a[1] === 1 && b[1] === 1) facing = [0.4, -1, 0];
    else if (a[1] === 4 && b[1] === 4) facing = [0, out > 0 ? -1 : 1, 0];
    quad(into.skin, [A, B, PB, PA], facing, [hullUv(a), hullUv(b), uv(PB), uv(PA)]);
  }
  const rect = [[BAY.from, BAY.low], [BAY.to, BAY.low], [BAY.to, BAY.high], [BAY.from, BAY.high]];
  plate(into.skin, rect, [octagon()], ([z, y]) => [X, y, z], [1, 0, 0], bayUv);
  // A rounded outer lip and a deep bevel into the walk-through opening.
  const edge = octagon();
  const mid = [(HATCH.from + HATCH.to) / 2, HATCH.y + HATCH.high / 2];
  for (let k = 0; k < 8; k += 1) {
    const [a, b] = [edge[k], edge[(k + 1) % 8]];
    const along = [0, b[1] - a[1], b[0] - a[0]];
    const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const away = unit([0, c[1] - mid[1], c[0] - mid[0]]);
    block(into.sash, [X + 0.006, c[1] + away[1] * 0.042, c[0] + away[2] * 0.042], [along, away, [1, 0, 0]], [Math.hypot(...along) / 2 + 0.02, 0.05, 0.032], ['-u', '+u', '-w']);
  }
  // The passage in, dark, as deep as the hull's wall: it stops at the alcove's panel, so from
  // inside nothing of it stands in the room.
  const deep = HATCH.inner;
  const bevel = octagon(-0.095).map(([z, y], i) => [z, i < 2 ? HATCH.y : y]);
  for (let k = 0; k < 8; k += 1) {
    const j = (k + 1) % edge.length;
    const [a, b, c, d] = [edge[k], edge[j], bevel[j], bevel[k]];
    const facing = [0, mid[1] - (a[1] + b[1]) / 2, mid[0] - (a[0] + b[0]) / 2];
    quad(into.sash, [[X, a[1], a[0]], [X, b[1], b[0]], [X - 0.21, c[1], c[0]], [X - 0.21, d[1], d[0]]], facing);
    quad(into.inner, [[X - 0.21, d[1], d[0]], [X - 0.21, c[1], c[0]], [deep, b[1], b[0]], [deep, a[1], a[0]]], facing);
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
  const into = { skin: bin(), plate: bin(), tread: bin(), dark: bin() };
  const shape = octagon(-0.015).map(([z, y]) => [z - mid, y - HATCH.y]);
  plate(into.skin, shape, [], ([z, y]) => [0.005, y, z], [1, 0, 0], ([z, y]) => bayUv([z + mid, y + HATCH.y]));
  plate(into.plate, shape, [], ([z, y]) => [-0.1, y, z], [-1, 0, 0], () => [0, 0]);
  for (let k = 0; k < 8; k += 1) {
    const [a, b] = [shape[k], shape[(k + 1) % 8]];
    quad(into.dark, [[0.005, a[1], a[0]], [0.005, b[1], b[0]], [-0.1, b[1], b[0]], [-0.1, a[1], a[0]]], [0, (a[1] + b[1]) / 2 - HATCH.high / 2, (a[0] + b[0]) / 2]);
  }
  const span = (HATCH.to - HATCH.from) / 2 - 0.08;
  for (let y = 0.26; y < HATCH.high - 0.24; y += 0.112) {
    quad(into.tread, [[-0.112, y, -span + 0.07], [-0.112, y, span - 0.07], [-0.114, y + 0.026, span - 0.07], [-0.114, y + 0.026, -span + 0.07]], [-1, 0, 0]);
  }
  for (const s of [-1, 1]) square(into.plate, [-0.14, HATCH.high / 2, s * span], [0.064, HATCH.high / 2 - 0.3, 0.065]);
  square(into.dark, [-0.113, HATCH.high - 0.14, 0], [0.016, 0.018, span - 0.06]);
  for (const [name, heap] of Object.entries(into)) mesh(door, heap, looks[name], `razorcrest-side-hatch-${name}`);
  const leaf = new THREE.Group();
  door.add(leaf);
  const slid = { plate: bin(), tread: bin() };
  const across = span - 0.035;
  const start = 0.035;
  const end = HATCH.lip.end - SLIDE;
  const toe = end - 0.24;
  square(slid.plate, [-0.125, (start + toe) / 2, 0], [0.04, (toe - start) / 2, across]);
  for (let y = 0.19; y < toe - 0.03; y += 0.104) {
    quad(slid.tread, [[-0.174, y, -across + 0.05], [-0.174, y, across - 0.05], [-0.178, y + 0.024, across - 0.05], [-0.178, y + 0.024, -across + 0.05]], [-1, 0, 0]);
  }
  for (const s of [-1, 1]) square(slid.plate, [-0.145, (start + toe) / 2, s * across], [0.036, (toe - start) / 2, 0.035]);
  const lip = -HATCH.lip.offset;
  for (const [rear, front, normal] of [[-0.165, lip - 0.017, -1], [-0.085, lip, 1]]) {
    quad(slid.plate, [[rear, toe, -across], [rear, toe, across], [front, end, across], [front, end, -across]], [normal, 0, 0]);
  }
  for (const s of [-1, 1]) {
    const z = s * across;
    quad(slid.plate, [[-0.165, toe, z], [-0.085, toe, z], [lip, end, z], [lip - 0.017, end, z]], [0, 0, s]);
  }
  quad(slid.tread, [[lip, end, -across], [lip, end, across], [lip - 0.017, end, across], [lip - 0.017, end, -across]], [0, 1, 0]);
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
  [ENGINE.exit, 0.95], [ENGINE.exit, 1.21], [ENGINE.exit + 0.15, 1.23], [ENGINE.exit + 0.62, 1.28],
  [ENGINE.exit + 1.19, 1.41], [-4.45, R - 0.23], [-4.15, R - 0.14], [-3.6, R - 0.18],
  [-3.52, R - 0.28], [-2.8, R - 0.2], [-2.62, R - 0.06],
  [-2.5, R], [-2.25, R], [-2.2, R + 0.07], [-1.55, R + 0.07], [-1.5, R],
  [0.05, R], [0.1, R + 0.07], [0.75, R + 0.07], [0.8, R + 0.01],
  [2.15, R + 0.01], [2.2, R + 0.1], [2.95, R + 0.1], [3.0, R + 0.02],
  [ENGINE.lip - 0.28, R], [ENGINE.lip - 0.08, R - 0.1], [ENGINE.lip, R - 0.26], [ENGINE.lip - 0.03, R - 0.38],
];
const FAN = ENGINE.lip - 1.32;                      // the fan's face, in the intake

// One engine at x: the drum, the dark throat in to the fan, the fan, its hub and four stators;
// the nozzle's dark cone in to the white-hot core, the ring of lamps round the nozzle's end, the
// white rim round the intake's lip; and the exhaust's glows, kept in `glows`.
function engine(into, x, glows, g) {
  const { y } = ENGINE;
  lathe(into.drum, DRUM, x, y, 24);
  const lip = DRUM[DRUM.length - 1];
  lathe(into.throat, [[lip[0], lip[1]], [FAN + 0.29, lip[1] - 0.11], [FAN, lip[1] - 0.14]], x, y, 24);
  disc(into.fan, [x, y, FAN], lip[1] - 0.14, 24, [0, 0, 1]);
  lathe(into.hub, [[FAN, 0.52], [FAN + 0.18, 0.49], [FAN + 0.28, 0.36], [FAN + 0.35, 0.17], [FAN + 0.37, 0]], x, y, 12);
  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * TAU + Math.PI / 4;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    strut(into.dark, [x + c * 0.5, y + s * 0.5, FAN + 0.18], [x + c * (lip[1] - 0.06), y + s * (lip[1] - 0.06), FAN + 0.18], 0.1, 0.16);
  }
  // The nozzle: a dark cone in to the core, the core, and the lamps round its end (frames 22, 23).
  lathe(into.throat, [[ENGINE.exit, 0.95], [ENGINE.exit + 0.46, 0.91], [ENGINE.exit + 0.87, 0.78], [ENGINE.exit + 1.02, 0.43]], x, y, 24, true);
  disc(into.core, [x, y, ENGINE.exit + 0.99], 0.3, 20, [0, 0, -1]);
  const aft = [0, 0, -1];
  const nozzle = (z, lo, hi, n, fill) => lampRing(into.ring, [x, y, z], [1, 0, 0], [0, 1, 0], lo, hi, n, fill, aft);
  nozzle(ENGINE.exit - 0.006, 1.05, 1.19, 18, 0.84);
  nozzle(ENGINE.exit + 0.64, 0.57, 0.67, 24, 0.56);
  nozzle(ENGINE.exit + 0.85, 0.39, 0.46, 16, 0.68);
  lampRing(into.rim, [x, y, ENGINE.lip + 0.005], [1, 0, 0], [0, 1, 0], lip[1] + 0.03, lip[1] + 0.12, 36, 1, [0, 0, 1]);
  const exhaust = [
    [LAMPS.halo, 8.0, 3.536, ENGINE.exit - 0.12, 0.42],
    [LAMPS.ring, 3.2, 2.176, ENGINE.exit - 0.04, 0.48],
    [LAMPS.core, 1.56, 1.061, ENGINE.exit + 0.55, 0.9],
  ];
  for (const [color, width, height, z, rest] of exhaust) {
    const sprite = glow(g, color, width, x, y, z, rest);
    sprite.scale.y = height;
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
    return [[s.x, s.y, s.from], [s.x, s.y + h, s.from - 0.45], [s.x, s.y + h, s.to + 0.35], [s.x, s.y, s.to], [s.x, s.y - h, s.to + 0.32], [s.x, s.y - h * 0.84, s.from - 0.54]];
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
    const cheek = (x) => [side * x, mount[1], mount[2]];
    cone(into.plate, cheek(1.36), cheek(CANNON.x + 0.22), 0.9, 0.77, 14);
    cone(into.sash, cheek(CANNON.x + 0.22), cheek(CANNON.x + 0.36), 0.77, 0.64, 14, [false, true]);
    cone(into.dark, cheek(CANNON.x + 0.35), cheek(CANNON.x + 0.51), 0.53, 0.43, 14, [false, true]);
    const from = CANNON.breech + 0.95;
    const flare = CANNON.muzzle - 0.32;
    lathe(into.sash, [[mount[2] - 0.44, 0.13], [mount[2] - 0.23, 0.38],
      [CANNON.breech + 0.05, 0.38], [CANNON.breech + 0.18, 0.33], [from - 0.15, 0.29], [from, 0.18]], ...line, 14);
    lathe(into.dark, [[from - 0.31, 0.31], [from - 0.18, 0.31], [from - 0.14, 0.26]], ...line, 14);
    cone(into.dark, [line[0], line[1], from], [line[0], line[1], flare], CANNON.r * 1.25, CANNON.r, 10);
    for (const z of [from + 0.12, from + 0.7, flare - 0.55]) cone(into.plate, [line[0], line[1], z], [line[0], line[1], z + 0.16], CANNON.r + 0.045, CANNON.r + 0.045, 10, [true, true]);
    lathe(into.soot, [[flare, CANNON.r], [flare + 0.12, 0.17], [CANNON.muzzle - 0.06, 0.19],
      [CANNON.muzzle, 0.159], [CANNON.muzzle, 0.095], [CANNON.muzzle - 0.09, 0.081]], ...line, 12);
  }
}

// A landing leg on its pad: a fairing at the root, the upper strut out to the knee, the lower
// strut down to the pad with a bright oleo beside it and a brace back to the belly, and the wide
// flat pad with a block on it. Each in a leg group of its own, folding into its root in flight
// (frames 01, 09, 12, 14).
function landingLeg(g, looks, { pad, half, root }) {
  const group = leg(g, root);
  const footPad = new THREE.Group();
  group.add(footPad);
  group.userData.footPad = footPad;
  const into = { dark: bin(), plate: bin(), chrome: bin(), padTop: bin(), padEdge: bin(), ski: bin() };
  const side = Math.sign(pad[0]);
  const foot = [pad[0], 0.3, pad[1]];
  const knee = side ? [pad[0] - side * 0.67, root[1] * 0.73, pad[1] + 0.45] : [0, root[1] * 0.72, pad[1] - 0.2];
  strut(into.plate, root, knee, side ? 0.54 : 0.37, 0.33);
  strut(into.dark, add(root, [0, 0.05, 0]), add(root, scale(sub(knee, root), 0.38)), 0.72, 0.51);
  if (side) strut(into.dark, knee, foot, 0.38, 0.39);
  else {
    cone(into.dark, add(knee, [0, 0.13, 0]), foot, 0.195, 0.11, 10);
    cone(into.chrome, add(knee, [0, -0.13, 0]), foot, 0.113, 0.113, 10);
    square(into.plate, add(knee, [0, -0.21, 0.08]), [0.25, 0.075, 0.19]);
  }
  strut(into.plate, add(knee, [0, -0.1, 0.24]), add(foot, [0, 0.25, 0.24]), 0.3, 0.08);
  const axle = side ? [0, 0, 0.24] : [0.24, 0, 0];
  cone(into.plate, sub(knee, axle), add(knee, axle), 0.26, 0.26, 10, [true, true]);
  cone(into.dark, add(knee, axle), add(knee, scale(axle, 1.19)), 0.14, 0.13, 8, [false, true]);
  cone(into.chrome, add(knee, [0, -0.2, -0.3]), add(foot, [0, 0.14, -0.3]), 0.08, 0.08, 8);
  cone(into.dark, add(knee, [0, -0.2, -0.3]), add(knee, [0, -0.55, -0.3]), 0.13, 0.13, 8);
  const brace = [root[0] - side * 0.1, root[1] + 0.13, root[2] - 0.87];
  const link = add(knee, [0, -0.21, -0.24]);
  const joint = add(brace, scale(sub(link, brace), 0.61));
  cone(into.dark, brace, joint, side ? 0.15 : 0.1, side ? 0.15 : 0.1, 6);
  cone(into.chrome, joint, link, side ? 0.085 : 0.065, side ? 0.085 : 0.065, 6);
  const [w, length] = half;
  const [x, z] = pad;
  const toe = [[-w + 0.14, -length], [w - 0.14, -length], [w, -length + 0.15], [w, length - 0.24],
    [w - 0.17, length], [-w + 0.17, length], [-w, length - 0.24], [-w, -length + 0.15]];
  const at = ([u, v], y) => [x + u, y, z + v];
  plate(into.padTop, toe, [], (p) => at(p, 0.13), [0, 1, 0], () => [0, 0]);
  plate(into.padTop, toe, [], (p) => at(p, 0), [0, -1, 0], () => [0, 0]);
  for (let i = 0; i < toe.length; i += 1) {
    const [a, b] = [toe[i], toe[(i + 1) % toe.length]];
    quad(into.padEdge, [at(a, 0), at(b, 0), at(b, 0.13), at(a, 0.13)], [a[0] + b[0], 0, a[1] + b[1]]);
  }
  square(into.plate, [pad[0], 0.18, pad[1]], [half[0] * 0.45, 0.08, half[1] * 0.43]);
  const runner = [[-1.27, 0.16], [-0.91, 0], [0.86, 0], [1.15, 0.11], [1.38, 0.29]];
  const skiAt = ([v, y], s, thick) => [x + s * w * (Math.abs(v) > 1.1 ? 0.52 : 0.75), y + thick, z + v];
  for (let i = 1; i < runner.length; i += 1) {
    const [a, b] = [runner[i - 1], runner[i]];
    for (const [thick, normal] of [[0, -1], [0.1, 1]]) {
      quad(into.ski, [skiAt(a, -1, thick), skiAt(a, 1, thick), skiAt(b, 1, thick), skiAt(b, -1, thick)], [0, normal, 0]);
    }
    for (const s of [-1, 1]) {
      quad(into.ski, [skiAt(a, s, 0), skiAt(b, s, 0), skiAt(b, s, 0.1), skiAt(a, s, 0.1)], [s, 0, 0]);
    }
  }
  group.position.set(...root);
  const sweep = new Map();
  const finish = { ...looks, ski: looks.sash, padTop: looks.dark, padEdge: looks.plate };
  for (const [name, heap] of Object.entries(into)) {
    const parent = name.startsWith('pad') ? footPad : group;
    const part = mesh(parent, heap, finish[name], `razorcrest-leg-${name}`);
    part.geometry.translate(-root[0], -root[1], -root[2]);
    if (name === 'ski') {
      group.userData.ski = part;
      part.visible = false;
    }
    const xyz = part.geometry.attributes.position;
    for (let i = 0; i < xyz.count; i += 1) {
      const along = side ? side * xyz.getX(i) : xyz.getZ(i);
      sweep.set(along, Math.min(sweep.get(along) ?? Infinity, xyz.getY(i)));
    }
  }
  group.userData.gear.fold = (up) => {
    const swing = up * Math.PI * 0.42;
    const shrink = Math.max(0.001, 1 - ease((up - 0.1) / 0.9));
    if (side) group.rotation.z = side * swing;
    else group.rotation.x = -swing;
    group.visible = up < 0.995;
    group.scale.setScalar(shrink);
    const [sin, cos] = [Math.sin(swing) * shrink, Math.cos(swing) * shrink];
    let low = 0;
    for (const [arm, height] of sweep) low = Math.min(low, arm * sin + height * cos);
    group.position.y = up > 0 ? Math.max(root[1], -low) : root[1];
  };
  return group;
}

function wells(into) {
  for (const { root: [x, y, z] } of LEGS) {
    const side = Math.sign(x);
    if (side) {
      const at = (xx, yy, zz) => [side * xx, yy, z + zz];
      const rim = [at(x * side - 0.38, y + 0.14, -1.48), at(2.49, y + 0.12, -0.84),
        at(2.64, y + 0.23, 0.63), at(x * side - 0.38, y + 0.13, 1.92)];
      const shoulder = [[x * side - 0.42, -1.6], [2.12, -0.64], [2.27, 0.43], [x * side - 0.39, 2.03]].map(([xx, dz]) => {
        const { keel, chine } = bodyAt(z + dz);
        const k = clamp((xx - keel[0]) / (chine[0] - keel[0]));
        return at(xx, lerp(keel[1], chine[1], k) + 0.18, dz);
      });
      quad(into.quilt, rim, [0, -1, 0], [[0, 0], [0, 0.22], [0.34, 0.22], [0.5, 0]]);
      quad(into.quilt, shoulder, [0, 1, 0], [[0, 0], [0, 0.22], [0.34, 0.22], [0.5, 0]]);
      for (let i = 0; i < rim.length; i += 1) {
        const j = (i + 1) % rim.length;
        quad(into.quilt, [rim[i], rim[j], shoulder[j], shoulder[i]], [side, -0.35, 0], [[0, 0], [0.5, 0], [0.5, 0.2], [0, 0.2]]);
      }
    }
    const hatch = (half, long, offset) => [[-half, -long], [-half, long], [half, long], [half, -long]].map(([u, v]) => {
      const d = z + v;
      return [x * 0.74 + u, bodyAt(d).keel[1] - offset, d];
    });
    quad(into.frame, hatch(side ? 0.38 : 0.42, 0.85, 0.023), [0, -1, 0]);
    quad(into.closure, hatch(side ? 0.35 : 0.38, 0.8, 0.027), [0, -1, 0]);
  }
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
      const start = [side * a[0], a[1], a[2]];
      const end = [side * b[0], b[1], b[2]];
      const collar = add(start, scale(unit(sub(end, start)), 0.11));
      cone(into.sash, start, collar, 0.15, 0.16, 8);
      cone(into.tube, collar, end, 0.135, 0.135, 8, [false, k === path.length - 2]);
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
  const pane = canvasTex(384, 256, (pen, w, h) => paneFinish(pen, w, h));
  const glass = new THREE.MeshPhysicalMaterial({
    map: pane, color: '#B9C6C5', roughness: 0.48, metalness: 0.05,
    emissive: '#9CA8AD', emissiveMap: pane, emissiveIntensity: 0.095,
    clearcoat: 0.29, clearcoatRoughness: 0.42, transparent: true, opacity: 0.53, depthWrite: false,
  });
  const ice = glass.clone();
  ice.map = canvasTex(384, 256, (pen, w, h) => paneFinish(pen, w, h, true));
  ice.emissiveMap = ice.map;
  ice.roughness = 0.68;
  ice.clearcoat = 0.23;
  ice.opacity = 0.87;
  const looks = {
    skin: variedReflectance(painted(paintBody, [4096, 1024], 0.47, 0.45)),
    quilt: painted(paintQuilt, [512, 512], 0.52, 0.45, true),
    pylon: painted(paintPylon, [256, 512], 0.52, 0.45),
    drum: variedReflectance(painted(paintDrum(DRUM), [768, 768], 0.43, 0.48)),
    fan: painted(paintFan, [256, 256], 0.6, 0.4),
    canopy: painted(frameFinish, [512, 512], 0.61, 0.44, true),
    windowLip: painted(frameFinish, [512, 512], 0.57, 0.46, true),
    glass,
    sash: new THREE.MeshStandardMaterial({ color: '#555853', roughness: 0.62, metalness: 0.5 }),
    frame: new THREE.MeshStandardMaterial({ color: '#363532', roughness: 0.55, metalness: 0.45 }),
    plate: m.plate,
    dark: m.dark,
    tube: new THREE.MeshStandardMaterial({ color: '#4E4D49', roughness: 0.5, metalness: 0.45 }),
    inner: new THREE.MeshStandardMaterial({ color: '#3C3A33', roughness: 0.72, metalness: 0.45 }),
    den: basic('#151717', { fog: false }),
    hub: new THREE.MeshStandardMaterial({ color: '#3B3A37', roughness: 0.55, metalness: 0.55 }),
    throat: new THREE.MeshStandardMaterial({ color: '#141516', roughness: 0.85, metalness: 0.3, side: THREE.DoubleSide }),
    chrome: new THREE.MeshStandardMaterial({ color: '#B9BCBE', roughness: 0.25, metalness: 0.9 }),
    tread: new THREE.MeshStandardMaterial({ color: '#3E3F3D', roughness: 0.8, metalness: 0.45 }),
    closure: new THREE.MeshStandardMaterial({ color: '#666A65', roughness: 0.64, metalness: 0.43 }),
    soot: new THREE.MeshStandardMaterial({ color: HULL.scorch, roughness: 0.95, metalness: 0.1 }),
    lamp: basic('#863925', { fog: false }),
    core: basic(LAMPS.core, { fog: false, opacity: 0, depthWrite: false }),
    ring: basic(LAMPS.ring, { fog: false }),
    rim: basic(LAMPS.rim, { fog: false, opacity: 0, depthWrite: false }),
  };
  looks.canopy.map.repeat.set(4, 4);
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
  wells(into);
  quarterFitting(into);
  for (const [x, y] of NOSE.lamps) glow(g, LAMPS.nose, 0.12, x, y, NOSE.z - NOSE.panel.deep + 0.09, 0.08);

  const shell = {};
  for (const [name, made] of Object.entries(heaps)) {
    const part = mesh(g, made, looks[name], `razorcrest-hull-${name}`);
    shell[name] = part;
    if (part && ['skin', 'quilt', 'drum', 'pylon'].includes(name)) part.castShadow = part.receiveShadow = true;
  }

  // The landing legs, and the side hatch's door.
  const legs = LEGS.map((spec) => landingLeg(g, looks, spec));
  shell.closure.visible = false;
  const foldNose = legs[0].userData.gear.fold;
  legs[0].userData.gear.fold = (up) => {
    foldNose(up);
    shell.closure.visible = up >= 0.92;
  };
  const hatch = sideDoor(g, looks);
  const hatchSkin = hatch.getObjectByName('razorcrest-side-hatch-skin');
  let patched;
  function setFit(fit) {
    const frozen = fit === 'ice';
    for (const { userData } of legs) {
      userData.ski.visible = frozen;
      userData.footPad.visible = !frozen;
    }
    shell.glass.material = frozen ? ice : glass;
    if (fit === 'repaired') patched ??= variedReflectance(painted((pen, w, h) => paintBody(pen, w, h, true), [4096, 1024], 0.55, 0.44));
    shell.skin.material = fit === 'repaired' ? patched : looks.skin;
    hatchSkin.material = shell.skin.material;
  }
  const parts = { glows, legs, hatch, setFit, exhaust: { core: looks.core, ring: looks.ring, rim: looks.rim } };
  burn(parts, 0);
  return parts;
}

///////////////
// What moves
///////////////

const RING = new THREE.Color(LAMPS.ring);

// How bright the engines burn, 0 cold to 1 full: the exhaust's core and glows and the lamps round
// the nozzles. The intake rims follow the flight setting, with thrust used during the hangar sortie.
export function burn(parts, level, flight) {
  const thrust = clamp(level);
  const up = clamp(flight ?? thrust);
  const heat = thrust * (0.12 + 0.88 * thrust);
  for (const made of parts?.glows ?? []) {
    made.material.opacity = made.userData.rest * heat * heat;
    made.visible = made.material.opacity > 0.001;
  }
  const lit = parts?.exhaust;
  if (!lit) return;
  lit.core.opacity = heat;
  lit.core.visible = heat > 0.002;
  lit.ring.color.copy(RING).multiplyScalar(0.012 + 0.988 * heat ** 1.5);
  lit.rim.opacity = up * Math.sqrt(thrust) * 0.96;
  lit.rim.visible = lit.rim.opacity > 0.002;
}

// The side hatch `open`, 0 shut to 1 down: its door turns out and down about its sill until its
// lip rests on the deck.
export function sideHatch(parts, open) {
  if (!parts?.hatch) return;
  const k = clamp(open ?? 0);
  parts.hatch.rotation.z = -DROP * k;
  const leaf = parts.hatch.userData.leaf;
  if (leaf) leaf.position.y = SLIDE * ease((k - 0.2) / 0.8);
}
