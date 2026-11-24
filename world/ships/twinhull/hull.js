// The Twinhull's hull, outside, at true size: the two tall hulls with their raked bows, stem bars and
// stem-head fairings, the bridge over the arched tunnel between them with its cross-beams, belly
// lamps and the hazard-edged well, the foredeck, the crew pod with its clear canopy, frame ring,
// anti-glare panel and windows, the four drives with their lips, petals and shields, the fins, the
// legs in their wells, the lamps, the walkway and mast on the bridge's roof, the shut side hatch, and
// the airstair in the tunnel's roof with its struts. Every measure is plan.js's. Seams, stencils and
// weathering are painted on the skins (canvas textures), not built. This file also lights the drives
// and the lift nozzles (burn, thrust), lowers the airstair (doors) and shuts the gear doors (idle),
// for twinhull.js and for burn.js's copy of the ship.
import { THREE, basic, std, glow, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { nav } from '../../../storyboard/shipkit.js';
import { leg, ground } from '../stock.js';
import { HULL, BRIDGE, PODHULL, CANOPY, ENGINES, GEAR, FIN, NAV, STAIR, KEEL, MAIN, ROOF, POD, HAUNCH, BELLY, HELM, LAYOUT, hullAt, tunnelY, podAt, podPoint, podInside } from './plan.js';
import { COLOURS, FACE, bin, quad, block, rod, pipe, disc, mesh, rail, airstair, lowerStair, clamp, ease, hash, unit, painted, treadPlate, hazardStripes } from './kit.js';

const TAU = Math.PI * 2;

///////////////
// The hull's lines
///////////////

const BOOT = 1.95;                                  // the boot band's top: dark below, light above
const SEAMS = [2.9, 3.9, 4.8];                      // the plate seams' bands up the flanks, over the boot line
const GRIME = '#5A6168';                            // the tunnel's grime grey, on the inner flanks above the boot line and under the arch
export const STEM_GLOW = 0.35;                     // the stem-head lamps' glow across, at most
const BOW = Array.from({ length: 16 }, (_, i) => 5.25 + i * 0.25);
const RINGS = [-8.2, -7.9, -7.6, -7.2, -6.8, -6.6, -4.0, -1.0, 2.0, 4.8, 5.0, ...BOW, HULL.stem];
const SIDE = HULL.section.length;

// A hull's section at z, `s` of the way up its section points (0 the keel's edge, SIDE - 1 the deck
// edge, fractions between them): [x from its middle line, y], scaled and raised as hullPoint does.
function skin(z, s) {
  const { k, low } = hullAt(z);
  const i = Math.min(SIDE - 2, Math.floor(s));
  const f = s - i;
  const [x0, y0] = HULL.section[i];
  const [x1, y1] = HULL.section[i + 1];
  const y = y0 + (y1 - y0) * f;
  return [(x0 + (x1 - x0) * f) * k, low + ((y - KEEL) * (ROOF - low)) / (ROOF - KEEL)];
}

// How far a hull's skin stands off its middle line at z and height y (its half beam there).
function halfAt(z, y) {
  const { k, low } = hullAt(z);
  const sy = KEEL + ((Math.max(low, Math.min(ROOF, y)) - low) * (ROOF - KEEL)) / (ROOF - low);
  const sec = HULL.section;
  for (let i = 0; i < sec.length - 1; i += 1) {
    if (sy <= sec[i + 1][1]) return k * (sec[i][0] + ((sec[i + 1][0] - sec[i][0]) * (sy - sec[i][1])) / (sec[i + 1][1] - sec[i][1]));
  }
  return k * sec[sec.length - 1][0];
}

// The tunnel's roof at x, between hulls whose inner faces stand `w` off the middle line: the bridge's
// arch (tunnelY), carried on under the foredeck between the narrowing bows.
const arch = (x, w = BRIDGE.inner) => HAUNCH + (BELLY - HAUNCH) * Math.cos((Math.min(1, Math.abs(x) / w) * Math.PI) / 2);
// The inner faces' distance off the middle line at z, at the tunnel's haunch.
const tunnelHalf = (z) => (z <= BRIDGE.fore ? BRIDGE.inner : HULL.x - halfAt(z, HAUNCH));

///////////////
// Painted skins
///////////////

// Where a point of a skin falls on its texture. The flanks: one texture for both hulls, its upper half
// the outboard faces and its lower half the inboard, along z and up y. The decks and the bridge's roof
// seen from above; the tunnel's roof seen from below; the pod round from its port floor edge (a 0) over
// the top to the starboard (a 1); a fin by its chord and its height.
const flankUV = ([, y, z], inboard) => [(z + 8.3) / 17.6, (inboard ? 0 : 0.5) + (0.5 * (y - 0.6)) / 5.0];
const deckUV = ([x, , z]) => [(5.4 - x) / 10.8, (z + 8.4) / 17.8];
const tunnelUV = ([x, , z]) => [(x + 3.0) / 6.0, (z + 6.8) / 14.6];

// A stroke of grime down from y0 to y1 at z, `px` wide, on a flank region: fades as it runs.
function streak(pen, X, Y, z, y0, y1, px, a) {
  const g = pen.createLinearGradient(0, Y(y0), 0, Y(y1));
  g.addColorStop(0, `rgba(58, 54, 46, ${a})`);
  g.addColorStop(1, 'rgba(58, 54, 46, 0)');
  pen.fillStyle = g;
  pen.fillRect(X(z) - px / 2, Y(y0), px, Y(y1) - Y(y0));
}

// A sooty patch about [z, y], `rz` by `ry` metres.
function soot(pen, x, y, rx, ry, a = 0.6) {
  pen.save();
  pen.translate(x, y);
  pen.scale(1, ry / rx);
  const g = pen.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(18, 15, 12, ${a})`);
  g.addColorStop(0.55, `rgba(40, 32, 24, ${a * 0.45})`);
  g.addColorStop(1, 'rgba(40, 32, 24, 0)');
  pen.fillStyle = g;
  pen.beginPath();
  pen.arc(0, 0, rx, 0, TAU);
  pen.fill();
  pen.restore();
}

// The flanks (2048 by 1024): light paint over the dark boot, plate seams in bands and butt seams
// staggered between them, weld beads, patched panels, fasteners along the deck edge, louvred vents
// and access panels outboard, the oval cut-out and fairleads on the bow, rain streaks down from the
// seams, scuffs at the stem, soot round the lift nozzles and the drives, grime in the tunnel.
function flankPainter(pen, w, h) {
  for (const inboard of [false, true]) {
    const top = inboard ? h / 2 : 0;
    const X = (z) => ((z + 8.3) / 17.6) * w;
    const Y = (y) => top + ((5.6 - y) / 5.0) * (h / 2);
    pen.fillStyle = inboard ? GRIME : COLOURS.hull;
    pen.fillRect(0, Y(5.6), w, Y(BOOT) - Y(5.6));
    pen.fillStyle = COLOURS.boot;
    pen.fillRect(0, Y(BOOT), w, Y(0.6) - Y(BOOT));
    // Panels a shade apart, between the seams and the butts.
    const bands = [[BOOT, 2.9], [2.9, 3.9], [3.9, 4.8], [4.8, 5.6]];
    bands.forEach(([y0, y1], b) => {
      const offset = 0.55 * b;
      for (let z = -8.3 - offset, i = 0; z < 9.3; z += 1.5, i += 1) {
        const v = hash(i * 7 + b * 31 + (inboard ? 300 : 0));
        pen.fillStyle = v > 0.5 ? `rgba(255, 255, 255, ${0.05 * (v - 0.5)})` : `rgba(30, 34, 38, ${0.07 * (0.5 - v)})`;
        pen.fillRect(X(z), Y(y1), X(z + 1.5) - X(z), Y(y0) - Y(y1));
        pen.fillStyle = 'rgba(44, 48, 52, 0.42)';
        pen.fillRect(X(z) - 1, Y(y1), 1.6, Y(y0) - Y(y1));
        if (v > 0.62) {
          pen.fillStyle = 'rgba(250, 250, 246, 0.35)';
          pen.fillRect(X(z) + 3, Y(y1) + 2, 1, Y(y0) - Y(y1) - 4);
        }
      }
      // Thin strakes of the plating between the seams, as frame 03 shows them.
      for (let y = y0 + 0.32; y < y1 - 0.1; y += 0.32) {
        pen.fillStyle = 'rgba(70, 74, 78, 0.13)';
        pen.fillRect(0, Y(y), w, 1);
      }
    });
    // Patched panels.
    for (let i = 0; i < 14; i += 1) {
      const z = -7.6 + 16.2 * hash(i + 51 + (inboard ? 90 : 0));
      const y = 2.2 + 3.0 * hash(i + 77);
      const [pw, ph] = [0.35 + 0.6 * hash(i + 3), 0.25 + 0.3 * hash(i + 9)];
      pen.fillStyle = hash(i + 13) > 0.5 ? 'rgba(186, 190, 184, 0.55)' : 'rgba(228, 230, 226, 0.6)';
      pen.fillRect(X(z), Y(y + ph), X(z + pw) - X(z), Y(y) - Y(y + ph));
      pen.strokeStyle = 'rgba(60, 64, 68, 0.45)';
      pen.lineWidth = 1;
      pen.strokeRect(X(z), Y(y + ph), X(z + pw) - X(z), Y(y) - Y(y + ph));
    }
    // The seams, a dark line over a light one.
    for (const y of SEAMS) {
      pen.fillStyle = 'rgba(40, 44, 48, 0.55)';
      pen.fillRect(0, Y(y) - 1, w, 2);
      pen.fillStyle = 'rgba(255, 255, 255, 0.3)';
      pen.fillRect(0, Y(y) + 1, w, 1);
    }
    pen.fillStyle = 'rgba(20, 22, 24, 0.7)';
    pen.fillRect(0, Y(BOOT) - 1, w, 2);
    // Fasteners along the deck edge.
    pen.fillStyle = 'rgba(70, 74, 78, 0.55)';
    for (let z = -8.2; z < 9.2; z += 0.16) pen.fillRect(X(z), Y(5.36), 2, 2);
    // Rain streaks down from the seams.
    for (let i = 0; i < 70; i += 1) {
      const z = -8.1 + 17.2 * hash(i + 401 + (inboard ? 50 : 0));
      const from = [...SEAMS, 5.4][Math.floor(hash(i + 601) * 4)];
      streak(pen, X, Y, z, from, from - 0.4 - 1.3 * hash(i + 211), 2 + 7 * hash(i + 17), 0.08 + 0.14 * hash(i + 29));
    }
    // The tunnel's own grime on the inner faces: long dark streaks down from the deck edge and the seams,
    // and pale salt scuffs along the boot line.
    if (inboard) {
      for (let i = 0; i < 90; i += 1) {
        const z = -8.1 + 17.2 * hash(i + 1301);
        const from = [...SEAMS, 5.4][Math.floor(hash(i + 1401) * 4)];
        streak(pen, X, Y, z, from, BOOT + 0.05, 3 + 9 * hash(i + 1501), 0.14 + 0.2 * hash(i + 1601));
      }
      pen.fillStyle = 'rgba(176, 182, 184, 0.16)';
      for (let i = 0; i < 60; i += 1) pen.fillRect(X(-7.8 + 16 * hash(i + 1701)), Y(BOOT + 0.04 + 0.3 * hash(i + 1801)), 6 + 40 * hash(i + 1901), 2);
    }
    // Scuffs at the stem, light scrapes and dark smudges.
    for (let i = 0; i < 40; i += 1) {
      const z = 7.4 + 1.8 * hash(i + 801);
      const y = 2.6 + 2.6 * hash(i + 851);
      pen.fillStyle = hash(i + 7) > 0.45 ? 'rgba(245, 245, 240, 0.45)' : 'rgba(50, 46, 40, 0.3)';
      pen.fillRect(X(z), Y(y), 4 + 30 * hash(i + 3), 1 + 2 * hash(i + 5));
    }
    // Scuffs and grime along the boot, and soot round the lift nozzles under the keels.
    for (let i = 0; i < 50; i += 1) {
      pen.fillStyle = 'rgba(120, 124, 120, 0.22)';
      pen.fillRect(X(-8 + 17 * hash(i + 901)), Y(0.8 + 1.1 * hash(i + 951)), 6 + 40 * hash(i + 2), 1.5);
    }
    for (const nozzle of ENGINES.lift) soot(pen, X(nozzle.at[2]), Y(0.8), 0.9 * (w / 17.6), 0.7 * (h / 10), 0.8);
    // Soot at the sterns, round the drives.
    soot(pen, X(-8.2), Y(ENGINES.hull.at[1]), 1.4 * (w / 17.6), 1.2 * (h / 10), 0.55);
    if (inboard) {
      // Grime in the tunnel, heavier toward the keel.
      const g = pen.createLinearGradient(0, Y(3.2), 0, Y(0.9));
      g.addColorStop(0, 'rgba(36, 34, 30, 0)');
      g.addColorStop(1, 'rgba(36, 34, 30, 0.35)');
      pen.fillStyle = g;
      pen.fillRect(X(-6.6), Y(3.2), X(7.6) - X(-6.6), Y(0.9) - Y(3.2));
      continue;
    }
    // Louvred vents: a dark frame round light slats, in pairs (frame 03).
    for (const [z, y] of [[-7.25, 3.25], [-2.05, 3.25], [6.15, 3.4]]) {
      for (const dz of [0, 0.42]) {
        pen.fillStyle = '#3D4247';
        pen.fillRect(X(z + dz), Y(y + 0.36), X(0.34) - X(0), Y(y) - Y(y + 0.36));
        pen.fillStyle = '#A9ADA9';
        for (let s = 0; s < 6; s += 1) pen.fillRect(X(z + dz) + 2, Y(y + 0.33 - s * 0.055), X(0.34) - X(0) - 4, 2);
      }
    }
    // Access panels, outlined, a fastener at each corner.
    for (const [z, y, pw, ph] of [[-4.9, 3.0, 0.8, 0.6], [3.0, 3.0, 0.7, 0.6], [-6.4, 4.45, 0.55, 0.3]]) {
      pen.strokeStyle = 'rgba(48, 52, 56, 0.75)';
      pen.lineWidth = 2;
      pen.strokeRect(X(z), Y(y + ph), X(z + pw) - X(z), Y(y) - Y(y + ph));
      pen.fillStyle = 'rgba(48, 52, 56, 0.8)';
      for (const [a, b] of [[0.05, 0.05], [pw - 0.05, 0.05], [0.05, ph - 0.05], [pw - 0.05, ph - 0.05]]) pen.fillRect(X(z + a) - 2, Y(y + b) - 2, 4, 4);
    }
    // The oval cut-out high on the bow and the round fairleads under it (frames 01, 04).
    pen.fillStyle = '#1B1E21';
    pen.beginPath();
    pen.ellipse(X(8.3), Y(5.0), X(0.25) - X(0), Y(4.9) - Y(5.0), 0, 0, TAU);
    pen.fill();
    pen.strokeStyle = '#8E9290';
    pen.lineWidth = 3;
    pen.stroke();
    for (const z of [7.6, 8.2]) {
      pen.beginPath();
      pen.arc(X(z), Y(3.55), X(0.09) - X(0), 0, TAU);
      pen.fillStyle = '#2A2E32';
      pen.fill();
      pen.strokeStyle = '#B8BCB8';
      pen.lineWidth = 3;
      pen.stroke();
    }
  }
}

// The decks and the bridge's roof (1024 by 2048, the bow at the top): non-slip grey, seams, a hatch
// outline on each hull's deck, yellow edges round the walkway, NO STEP stencils by the pod, the drives
// and the fins, and soot behind the bridge drives and round the fins' roots.
function deckPainter(pen, w, h) {
  const X = (x) => ((5.4 - x) / 10.8) * w;           // seen from above, the bow up, port (+x) is on the left
  const Y = (z) => ((9.4 - z) / 17.8) * h;
  const M = (d) => (d / 10.8) * w;                   // a length across, in pixels
  pen.fillStyle = '#A4A8A3';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i += 1) {
    pen.fillStyle = hash(i + 3) > 0.5 ? 'rgba(80, 84, 82, 0.25)' : 'rgba(235, 236, 232, 0.25)';
    pen.fillRect(w * hash(i + 11), h * hash(i + 37), 1.5, 1.5);
  }
  pen.fillStyle = 'rgba(52, 56, 60, 0.45)';
  for (let z = -8.2; z < 9.2; z += 1.5) pen.fillRect(0, Y(z), w, 1.5);
  for (const x of [-3.8, 3.8, -1.2, 0, 1.2]) pen.fillRect(X(x), 0, 1.5, h);
  for (const x of [-3.8, 3.8]) {
    for (const z of [2.0, -4.2]) {
      pen.strokeStyle = 'rgba(50, 54, 58, 0.8)';
      pen.lineWidth = 2.5;
      pen.strokeRect(X(x + 0.4), Y(z + 0.4), M(0.8), Y(z - 0.4) - Y(z + 0.4));
      pen.fillStyle = 'rgba(50, 54, 58, 0.8)';
      for (const [a, b] of [[-0.3, 0.3], [0.3, 0.3], [-0.3, -0.3], [0.3, -0.3]]) pen.fillRect(X(x + a) - 3, Y(z + b) - 3, 6, 6);
    }
  }
  // The bows' decks (frames 29, 33): plating seams across every 0.75 m and one down the middle, the
  // walkway's line in yellow either side, the teal stripe running up onto the bow along each edge,
  // and the stem's own scuffed plate.
  for (const cx of [-3.8, 3.8]) {
    const k = (z) => hullAt(z).k;
    pen.fillStyle = 'rgba(52, 56, 60, 0.5)';
    for (let z = 5.25; z < 9.1; z += 0.75) pen.fillRect(X(cx + 1.45 * k(z)), Y(z), M(2.9 * k(z)), 1.5);
    pen.fillRect(X(cx), Y(9.1), 1.5, Y(5.0) - Y(9.1));
    pen.fillStyle = 'rgba(240, 244, 240, 0.2)';
    for (let z = 5.3; z < 9.1; z += 0.75) pen.fillRect(X(cx + 1.45 * k(z)), Y(z) + 2, M(2.9 * k(z)), 1);
    const line = (off, color, width, dash = []) => {
      pen.strokeStyle = color;
      pen.lineWidth = M(width);
      pen.setLineDash?.(dash);
      pen.beginPath();
      for (let z = 5.0; z <= 9.0; z += 0.25) {
        const [px, py] = [X(cx + off * k(z)), Y(z)];
        if (z === 5.0) pen.moveTo(px, py);
        else pen.lineTo(px, py);
      }
      pen.stroke();
      pen.setLineDash?.([]);
    };
    for (const side of [-1, 1]) {
      line(side * 1.28, COLOURS.stripe, 0.12);
      line(side * 1.18, COLOURS.stripeDark, 0.025);
      line(side * 0.5, COLOURS.placard, 0.045, [M(0.3), M(0.18)]);
    }
  }
  // The walkway's edges, yellow.
  pen.fillStyle = COLOURS.placard;
  const edge = (x0, z0, x1, z1) => pen.fillRect(Math.min(X(x0), X(x1)) - 2, Y(Math.max(z0, z1)) - 2, Math.abs(X(x1) - X(x0)) + 4, Math.abs(Y(z1) - Y(z0)) + 4);
  edge(-1.27, -2.05, -1.27, -2.95);
  edge(-1.27, -2.95, -2.35, -2.95);
  edge(-0.43, -2.05, -0.43, -3.45);
  edge(-0.43, -3.45, -2.35, -3.45);
  // NO STEP, in black on a yellow-edged plate.
  const stencil = (x, z, size = 0.2) => {
    pen.save();
    pen.translate(X(x), Y(z));
    const font = fitFont(pen, 'NO STEP', M(size * 4.2), Math.round(Y(0) - Y(size)), FACE, 800, 1);
    text(pen, 'NO STEP', 0, 0, { font, color: COLOURS.ink, align: 'center', base: 'middle', track: '1px' });
    pen.fillStyle = COLOURS.ink;
    pen.fillRect(-M(size * 2.3), Y(0) - Y(size * 0.85), 2 * M(size * 2.3), 2);
    pen.restore();
  };
  for (const s of [-1, 1]) {
    stencil(s * 2.0, 0.6);
    stencil(s * 2.0, 3.4);
    stencil(s * 0.5, -5.0, 0.16);
    stencil(s * 4.25, -6.7);
    soot(pen, X(s * ENGINES.bridge.at[0]), Y(-6.5), M(0.55), Y(-6.0) - Y(-6.5), 0.65);
    soot(pen, X(s * FIN.x), Y(-6.8), M(0.45), Y(-8.2) - Y(-6.8), 0.45);
  }
}

// The tunnel's roof, the bridge's belly (1024 by 2048, the bow at the top): dark panels, each with its
// part number stencilled in white in three lines (frame 18), fasteners at their corners, grime along
// the tunnel, and scuffs round the well where the stair goes up and down.
function tunnelPainter(pen, w, h) {
  const X = (x) => ((x + 3.0) / 6.0) * w;
  const Y = (z) => ((7.8 - z) / 14.6) * h;
  pen.fillStyle = GRIME;
  pen.fillRect(0, 0, w, h);
  let n = 0;
  for (let z = -6.6; z < 7.6; z += 1.0) {
    for (let x = -2.4; x < 2.4; x += 0.8) {
      n += 1;
      const v = hash(n + 17);
      pen.fillStyle = v > 0.5 ? `rgba(255, 255, 255, ${0.06 * (v - 0.5)})` : `rgba(0, 0, 0, ${0.12 * (0.5 - v)})`;
      pen.fillRect(X(x), Y(z + 1.0), X(x + 0.8) - X(x), Y(z) - Y(z + 1.0));
      pen.strokeStyle = 'rgba(16, 18, 20, 0.8)';
      pen.lineWidth = 2;
      pen.strokeRect(X(x), Y(z + 1.0), X(x + 0.8) - X(x), Y(z) - Y(z + 1.0));
      pen.fillStyle = 'rgba(150, 154, 156, 0.55)';
      for (const [a, b] of [[0.06, 0.06], [0.74, 0.06], [0.06, 0.94], [0.74, 0.94]]) pen.fillRect(X(x + a) - 1.5, Y(z + b) - 1.5, 3, 3);
      const code = `LW${330 + Math.floor(hash(n) * 600)}-${String(Math.floor(hash(n + 5) * 9000) + 1000)}-${Math.floor(hash(n + 9) * 90) + 10}A`;
      const lines = [code, `V07-${Math.floor(hash(n + 2) * 900000) + 100000}`, `TC-${Math.floor(hash(n + 4) * 90) + 10}`];
      const size = Math.round((Y(0) - Y(0.06)));
      lines.forEach((line, i) => text(pen, line, X(x + 0.08), Y(z + 0.88 - i * 0.075), { font: `600 ${size}px ${FACE}`, color: 'rgba(232, 234, 230, 0.85)', base: 'middle' }));
    }
  }
  for (let i = 0; i < 80; i += 1) {
    const x = -2.4 + 4.8 * hash(i + 501);
    const g = pen.createLinearGradient(0, Y(7.6), 0, Y(-6.6));
    g.addColorStop(0, 'rgba(20, 18, 14, 0)');
    g.addColorStop(0.5, `rgba(20, 18, 14, ${0.1 + 0.15 * hash(i + 7)})`);
    g.addColorStop(1, 'rgba(20, 18, 14, 0)');
    pen.fillStyle = g;
    pen.fillRect(X(x), 0, 2 + 8 * hash(i + 9), h);
  }
  for (let i = 0; i < 60; i += 1) {
    const x = (hash(i + 701) > 0.5 ? 1 : -1) * (0.7 + 0.35 * hash(i + 711));
    pen.fillStyle = 'rgba(200, 204, 200, 0.35)';
    pen.fillRect(X(x), Y(-1.3 + 3.1 * hash(i + 733)), 2 + 10 * hash(i + 3), 1.5);
  }
}

// The pod (1024 by 512, along z and round from the port floor edge): its seams round and along it,
// rivets down the seams, and dirt toward its foot.
function podPainter(pen, w, h) {
  const X = (z) => ((z + 2.1) / 8.7) * w;
  const Y = (a) => (1 - a) * h;
  pen.fillStyle = COLOURS.hull;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(44, 48, 52, 0.5)';
  for (const z of [-1.6, -0.55, 0.8, 1.9]) pen.fillRect(X(z), 0, 2, h);
  for (const a of [0.2, 0.5, 0.8]) pen.fillRect(0, Y(a), X(CANOPY.aft), 2);
  pen.fillStyle = 'rgba(70, 74, 78, 0.55)';
  for (const z of [-1.6, -0.55, 0.8, 1.9]) for (let a = 0.02; a < 0.98; a += 0.03) pen.fillRect(X(z) + 4, Y(a), 2, 2);
  for (const a of [0.03, 0.97]) {
    const g = pen.createLinearGradient(0, Y(a < 0.5 ? 0.16 : 0.84), 0, Y(a));
    g.addColorStop(0, 'rgba(50, 46, 40, 0)');
    g.addColorStop(1, 'rgba(50, 46, 40, 0.3)');
    pen.fillStyle = g;
    pen.fillRect(0, Math.min(Y(a < 0.5 ? 0.16 : 0.84), Y(a)), w, Math.abs(Y(a) - Y(a < 0.5 ? 0.16 : 0.84)));
  }
  for (let i = 0; i < 30; i += 1) {
    pen.fillStyle = `rgba(58, 54, 46, ${0.06 + 0.1 * hash(i + 3)})`;
    pen.fillRect(X(-2 + 8 * hash(i + 41)), Y(0.2 + 0.6 * hash(i + 43)), 3, 30 + 60 * hash(i + 47));
  }
}

// A fin (512 by 512, its leading edge at the left, its root at the foot): the teal tip and its dark
// pin-stripe, the rudder's hinge line and outline aft, seams, and soot at the root.
function finPainter(pen, w, h) {
  const X = (u) => u * w;
  const Y = (v) => (1 - v) * h;
  pen.fillStyle = COLOURS.hull;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(44, 48, 52, 0.35)';
  for (const v of [0.3, 0.55]) pen.fillRect(0, Y(v), X(0.7), 2);
  pen.fillStyle = 'rgba(30, 34, 38, 0.8)';
  pen.fillRect(X(0.7) - 2, Y(0.8), 4, Y(0.06) - Y(0.8));
  pen.fillRect(X(0.7), Y(0.8) - 1, X(0.3), 3);
  pen.fillRect(X(0.7), Y(0.06) - 1, X(0.3), 3);
  pen.fillStyle = 'rgba(70, 74, 78, 0.6)';
  for (let v = 0.08; v < 0.8; v += 0.04) pen.fillRect(X(0.66), Y(v), 3, 3);
  pen.fillStyle = COLOURS.stripe;
  pen.fillRect(0, 0, w, Y(0.835));
  pen.fillStyle = COLOURS.stripeDark;
  pen.fillRect(0, Y(0.835), w, Y(0.81) - Y(0.835));
  const g = pen.createLinearGradient(0, Y(0.22), 0, h);
  g.addColorStop(0, 'rgba(26, 22, 18, 0)');
  g.addColorStop(1, 'rgba(26, 22, 18, 0.6)');
  pen.fillStyle = g;
  pen.fillRect(0, Y(0.22), w, h - Y(0.22));
}

// A lift nozzle's column: bright under the nozzle (the top), streaked, fading out toward the deck.
function columnPainter(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  g.addColorStop(0.45, 'rgba(255, 255, 255, 0.4)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 24; i += 1) {
    pen.fillStyle = `rgba(0, 0, 0, ${0.25 + 0.35 * hash(i + 41)})`;
    pen.globalCompositeOperation = 'destination-out';
    pen.fillRect(w * hash(i + 3), 0, 1 + 3 * hash(i + 7), h);
  }
  pen.globalCompositeOperation = 'source-over';
}

// The haze a lift nozzle blows across the deck: a soft round.
function hazePainter(pen, w, h) {
  const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  g.addColorStop(0.35, 'rgba(255, 255, 255, 0.45)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
}

///////////////
// Markings
///////////////

// Every marking drawn once on one sheet, each in a cell [x, y, w, h] in pixels of ATLAS.
const ATLAS = [2048, 1024];
const CELL = {
  number: [0, 0, 960, 320],                         // TW-21 on the bows
  name: [0, 320, 1600, 200],                        // TWINHULL on the flanks
  pod: [0, 520, 1120, 160],                         // TWINHULL on the pod
  fin: [1120, 520, 640, 200],                       // TW-21 on the fins
  emblem: [1600, 0, 420, 420],                      // the operator's twin chevrons
  placard: [960, 0, 600, 300],                      // the rescue placard by the side hatch
  access: [1120, 740, 600, 120],                    // the stern hatches' stencil
};

// The operator's emblem: an original mark of two teal chevrons, side by side, in a white-ringed disc.
function emblem(pen, x, y, s) {
  pen.save();
  pen.translate(x, y);
  pen.fillStyle = '#1D2A30';
  pen.beginPath();
  pen.arc(0, 0, s * 0.48, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#E9ECE8';
  pen.lineWidth = s * 0.05;
  pen.beginPath();
  pen.arc(0, 0, s * 0.42, 0, TAU);
  pen.stroke();
  pen.fillStyle = COLOURS.stripe;
  for (const dx of [-0.13, 0.13]) {
    pen.beginPath();
    pen.moveTo((dx - 0.1) * s, 0.2 * s);
    pen.lineTo(dx * s, -0.22 * s);
    pen.lineTo((dx + 0.1) * s, 0.2 * s);
    pen.lineTo((dx + 0.05) * s, 0.2 * s);
    pen.lineTo(dx * s, -0.04 * s);
    pen.lineTo((dx - 0.05) * s, 0.2 * s);
    pen.closePath();
    pen.fill();
  }
  pen.fillStyle = '#E9ECE8';
  pen.fillRect(-0.26 * s, 0.26 * s, 0.52 * s, 0.035 * s);
  pen.restore();
}

function atlasPainter(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const word = (cell, words, color, weight = 800, fill = 0.94, track = 4) => {
    const [x, y, cw, ch] = CELL[cell];
    const font = fitFont(pen, words, cw * fill, Math.round(ch * 0.84), FACE, weight, track);
    text(pen, words, x + cw / 2, y + ch * 0.54, { font, color, align: 'center', base: 'middle', track: `${track}px` });
  };
  word('number', 'TW-21', COLOURS.ink, 800, 0.95, 6);
  word('name', 'TWINHULL', COLOURS.ink, 800, 0.96, 10);
  word('pod', 'TWINHULL', COLOURS.ink, 800, 0.95, 6);
  word('fin', 'TW-21', COLOURS.ink, 800, 0.92, 4);
  word('access', 'ACCESS  -  STERN DRIVE', COLOURS.ink, 700, 0.94, 2);
  const [ex, ey, ew] = CELL.emblem;
  emblem(pen, ex + ew / 2, ey + ew / 2, ew);
  // The rescue placard: yellow, a black border, black corner marks, its words within the border.
  const [px, py, pw, ph] = CELL.placard;
  pen.fillStyle = COLOURS.placard;
  pen.fillRect(px, py, pw, ph);
  pen.strokeStyle = COLOURS.ink;
  pen.lineWidth = 8;
  pen.strokeRect(px + 14, py + 14, pw - 28, ph - 28);
  pen.fillStyle = COLOURS.ink;
  for (const [cx, cy, sx, sy] of [[px + 4, py + 4, 1, 1], [px + pw - 4, py + 4, -1, 1], [px + 4, py + ph - 4, 1, -1], [px + pw - 4, py + ph - 4, -1, -1]]) {
    pen.fillRect(cx, cy, sx * 46, sy * 8);
    pen.fillRect(cx, cy, sx * 8, sy * 46);
  }
  const big = fitFont(pen, 'RESCUE', pw * 0.72, Math.round(ph * 0.36), FACE, 800, 4);
  text(pen, 'RESCUE', px + pw / 2, py + ph * 0.36, { font: big, color: COLOURS.ink, align: 'center', base: 'middle', track: '4px' });
  const small = fitFont(pen, 'TURN HANDLE  -  OPEN HATCH OUTWARD', pw * 0.8, Math.round(ph * 0.12), FACE, 700, 1);
  text(pen, 'TURN HANDLE  -  OPEN HATCH OUTWARD', px + pw / 2, py + ph * 0.66, { font: small, color: COLOURS.ink, align: 'center', base: 'middle', track: '1px' });
  const tiny = fitFont(pen, 'HANDLE 0.4 M FORWARD', pw * 0.6, Math.round(ph * 0.1), FACE, 600, 1);
  text(pen, 'HANDLE 0.4 M FORWARD', px + pw / 2, py + ph * 0.8, { font: tiny, color: COLOURS.ink, align: 'center', base: 'middle', track: '1px' });
}

// One marking from the sheet, laid on a flat face: `c` its middle, `n` the way it faces, w by h.
function decal(into, cell, c, n, w, h, up = [0, 1, 0]) {
  const right = unit(cross(up, n));
  const top = unit(cross(n, right));
  const [x, y, cw, ch] = CELL[cell];
  const [u0, u1, v0, v1] = [x / ATLAS[0], (x + cw) / ATLAS[0], 1 - (y + ch) / ATLAS[1], 1 - y / ATLAS[1]];
  const at = (a, b) => [0, 1, 2].map((d) => c[d] + right[d] * a * w * 0.5 + top[d] * b * h * 0.5);
  quad(into, [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], n, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

// One marking laid along a hull's flank, following its skin: hull `cx`, on the face looking toward
// `look` (1 to +x, -1 to -x), its middle at z and y, w long by h high.
function flankDecal(into, cell, cx, look, z, y, w, h, strips = 8) {
  const [x, py, cw, ch] = CELL[cell];
  const [u0, u1, v0, v1] = [x / ATLAS[0], (x + cw) / ATLAS[0], 1 - (py + ch) / ATLAS[1], 1 - py / ATLAS[1]];
  const out = Math.sign(cx * look) || look;          // 1 outboard, -1 inboard
  const point = (zz, yy) => [cx + out * Math.sign(cx) * (halfAt(zz, yy) + 0.014), yy, zz];
  // Seen from outside the face, its left is toward +z when it looks to +x.
  const left = look > 0 ? z + w / 2 : z - w / 2;
  const right = look > 0 ? z - w / 2 : z + w / 2;
  for (let i = 0; i < strips; i += 1) {
    const [za, zb] = [left + ((right - left) * i) / strips, left + ((right - left) * (i + 1)) / strips];
    const [ua, ub] = [u0 + ((u1 - u0) * i) / strips, u0 + ((u1 - u0) * (i + 1)) / strips];
    quad(into, [point(za, y - h / 2), point(zb, y - h / 2), point(zb, y + h / 2), point(za, y + h / 2)], [look, 0, 0], [[ua, v0], [ub, v0], [ub, v1], [ua, v1]]);
  }
}

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

///////////////
// Small makers
///////////////

// A rounded rectangle's outline about `c`, across `right` and up `up`: w by h, its corners `r` round.
function rounded(c, right, up, w, h, r, steps = 2) {
  const points = [];
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  corners.forEach(([sx, sy], k) => {
    const start = (k * Math.PI) / 2;
    for (let i = 0; i <= steps; i += 1) {
      const t = start + (i / steps) * (Math.PI / 2);
      const a = sx * (w / 2 - r) + Math.cos(t) * r;
      const b = sy * (h / 2 - r) + Math.sin(t) * r;
      points.push([0, 1, 2].map((d) => c[d] + right[d] * a + up[d] * b));
    }
  });
  return points;
}

// A flat pane through an outline, fanned from its middle, facing `n`.
function pane(into, c, outline, n) {
  for (let i = 0; i < outline.length; i += 1) {
    let [a, b] = [outline[i], outline[(i + 1) % outline.length]];
    const facing = cross([a[0] - c[0], a[1] - c[1], a[2] - c[2]], [b[0] - c[0], b[1] - c[1], b[2] - c[2]]);
    if (facing[0] * n[0] + facing[1] * n[1] + facing[2] * n[2] < 0) [a, b] = [b, a];
    into.position.push(...c, ...a, ...b);
    for (let k = 0; k < 3; k += 1) {
      into.normal.push(...n);
      into.uv.push(0, 0);
    }
  }
}

// A flat ring between two outlines of the same count, facing `n`.
function ring(into, inner, outer, n) {
  for (let i = 0; i < inner.length; i += 1) {
    const j = (i + 1) % inner.length;
    quad(into, [inner[i], inner[j], outer[j], outer[i]], n);
  }
}

// A round outline about `c` in the plane of `right` and `up`.
const circle = (c, right, up, r, sides) => Array.from({ length: sides }, (_, i) => {
  const t = (i / sides) * TAU;
  return [0, 1, 2].map((d) => c[d] + r * (Math.cos(t) * right[d] + Math.sin(t) * up[d]));
});

// An open tube along z from z0 (radius r0) to z1 (r1) about [x, y], `sides` round; `inward` turns
// its faces in, for the inside of a nozzle. Optionally only `arc` of the way round from the top.
function tube(into, x, y, z0, r0, z1, r1, sides = 16, inward = false, arc = TAU, from = 0) {
  for (let i = 0; i < sides; i += 1) {
    const [ta, tb] = [from + (arc * i) / sides, from + (arc * (i + 1)) / sides];
    const p = (t, z, r) => [x + Math.sin(t) * r, y + Math.cos(t) * r, z];
    const mid = (ta + tb) / 2;
    const n = [Math.sin(mid), Math.cos(mid), 0].map((v) => (inward ? -v : v));
    quad(into, [p(ta, z0, r0), p(tb, z0, r0), p(tb, z1, r1), p(ta, z1, r1)], n);
  }
}

// One of the links the airstair's door swings on: from a point on the door (in its own coordinates)
// to a point fixed in the well (in the hull's). A gas strut is a barrel on the well's end and a rod
// on the door's; a lanyard is a single thin line. Set by aim() as the door turns.
function link(group, from, to, m, kind) {
  const made = { from: new THREE.Vector3(...from), to: new THREE.Vector3(...to), pieces: [] };
  const geometry = new THREE.CylinderGeometry(1, 1, 1, 6, 1, kind === 'lanyard');
  const add = (r, long, material, end) => {
    const piece = new THREE.Mesh(geometry, material);
    piece.name = `twinhull-stair-${kind}`;
    piece.userData = { r, long, end };
    group.add(piece);
    made.pieces.push(piece);
  };
  if (kind === 'strut') {
    add(0.032, 0.46, m.barrel, 'to');
    add(0.014, 0.5, m.rod, 'from');
  } else add(0.008, 0, m.lanyard, 'from');
  return made;
}
const UP = new THREE.Vector3(0, 1, 0);
const HINGE = new THREE.Vector3(...STAIR.hinge);
const AXIS_X = new THREE.Vector3(1, 0, 0);
function aim(stair) {
  if (!stair?.links) return;
  for (const made of stair.links) {
    const to = made.to.clone().sub(HINGE).applyAxisAngle(AXIS_X, -stair.upper.rotation.x);
    const way = to.clone().sub(made.from);
    const long = way.length();
    way.normalize();
    for (const piece of made.pieces) {
      const { r, end } = piece.userData;
      const length = piece.userData.long || long;
      const start = end === 'to' ? to.clone().addScaledVector(way, -length) : made.from.clone();
      piece.position.copy(start).addScaledVector(way, length / 2);
      piece.quaternion.setFromUnitVectors(UP, way);
      piece.scale.set(r, Math.min(length, long), r);
    }
  }
}

///////////////
// The drives and the lift nozzles
///////////////

const BURN = '#FFE2B0';                             // the drives' soft yellow-white glow (frame 41)
const LIFT = '#BFE3FF';                             // the lift nozzles' blue-white
export const IDLE = 0.08;                           // the drives at rest on the berth, banked low

// A drive nacelle along z, its nozzle's exit at `at`: the cowl and its bands, an intake lip and spinner
// forward when `intake` (the bridge pair; the hull pair's intakes are inside the hulls), a collar where
// it leaves the transom when `collar`, the nozzle's petals closing aft, its dark inner shroud, and the
// glowing disc and halo the burn turns up. Returns the halo.
function drive(g, bins, [x, y, z], r, long, hot, { intake = false, collar = false } = {}) {
  const front = z + long;
  const cowlFront = intake ? front - 0.14 : front - 0.2;
  tube(bins.cowl, x, y, cowlFront, r * 1.05, z + 0.3, r * 1.02, 16);
  tube(bins.trim, x, y, z + (intake ? long * 0.5 : 0.95) + 0.03, r * 1.055, z + (intake ? long * 0.5 : 0.95) - 0.03, r * 1.055, 16);
  if (intake) {
    tube(bins.cowl, x, y, front, r * 0.94, cowlFront, r * 1.05, 16);
    tube(bins.trim, x, y, front - 0.02, r * 0.86, front - 0.22, r * 0.86, 16, true);
    disc(bins.trim, [x, y, front - 0.2], [0, 0, 1], r * 0.87, 16);
    tube(bins.hot, x, y, front + 0.06, 0.01, front - 0.18, r * 0.3, 8);
  }
  if (collar) tube(bins.cowl, x, y, collar, r * 1.22, collar - 0.38, r * 1.05, 16);
  // The petals: a ring of plates closing from the cowl to the exit, a gap between each.
  const petals = 12;
  for (let i = 0; i < petals; i += 1) {
    const [ta, tb] = [((i + 0.06) / petals) * TAU, ((i + 0.94) / petals) * TAU];
    const p = (t, zz, rr) => [x + Math.sin(t) * rr, y + Math.cos(t) * rr, zz];
    const mid = ((i + 0.5) / petals) * TAU;
    quad(bins.petal, [p(ta, z + 0.3, r * 1.02), p(tb, z + 0.3, r * 1.02), p(tb, z - 0.05, r * 0.86), p(ta, z - 0.05, r * 0.86)], [Math.sin(mid), Math.cos(mid), 0.3]);
  }
  tube(bins.shroud, x, y, z + 0.5, r * 0.85, z - 0.05, r * 0.85, 12, true);
  const face = new THREE.Mesh(new THREE.CircleGeometry(r * 0.82, 20), hot);
  face.position.set(x, y, z - 0.02);
  face.rotation.y = Math.PI;
  g.add(face);
  const halo = glow(g, BURN, r * 5, x, y, z - 0.4, 0.8);
  halo.userData.size = r * 5;
  return halo;
}

// Light the drives: `level` 0 cold to 1 full burn, and a `flare` as the burn kicks in.
export function burn(parts, level, flare = 0) {
  const d = parts?.drive;
  if (!d) return;
  const k = clamp(level);
  d.hot.color.set('#3A2814').lerp(d.white, Math.min(1, 0.15 + k));
  d.hot.opacity = 0.35 + 0.65 * k;
  for (const halo of d.halos) {
    halo.material.opacity = Math.min(1, 0.06 + 0.9 * k + 0.6 * clamp(flare));
    halo.scale.setScalar(halo.userData.size * (0.55 + 0.7 * k + 0.8 * clamp(flare)));
  }
}

// Light the lift nozzles under the keels, blow their columns down onto the deck and spread their haze
// across it: `amount` 0 off to 1 full lift (frame 39).
export function thrust(parts, amount) {
  const l = parts?.lift;
  if (!l) return;
  const k = clamp(amount);
  l.hot.opacity = k;
  for (const column of l.columns) {
    column.visible = k > 0.01;
    column.material.opacity = 0.22 * k;
  }
  for (const haze of l.hazes ?? []) {
    haze.visible = k > 0.01;
    haze.material.opacity = 0.5 * k;
    haze.scale.setScalar(0.45 + 0.75 * k);
  }
}

// The airstair `ajar` of the way down (plan.js swingOf, runOf), its struts and lanyard following.
export function doors(parts, ajar) {
  lowerStair(parts?.stair, ajar);
  aim(parts?.stair);
}

// The hull's own motion each frame, after the drives and the lift nozzles are set: the gear doors
// close over the wells as the legs fold, through the lift and while she is away, and open again as she
// settles onto her berth.
export function idle(t, parts, drive = {}) {
  const gear = parts?.gearDoors;
  if (!gear) return;
  const flight = clamp(drive.flight ?? 0);
  let shut = 0;
  if (drive.phase === 'lift' || drive.phase === 'land') shut = ease(0.04, 0.4, flight);
  else if (['vortex', 'jump', 'drop', 'orbit'].includes(drive.phase)) shut = 1;
  for (const door of gear) door.rotation.z = door.userData.side * (0.16 - shut * (Math.PI / 2 + 0.16));
}

///////////////
// Textures, painted once
///////////////

let sheets = null;
function textures() {
  if (sheets) return sheets;
  const make = (w, h, draw) => {
    const map = canvasTex(w, h, draw);
    map.anisotropy = 8;
    return map;
  };
  sheets = {
    flank: make(2048, 1024, flankPainter),
    deck: make(1024, 2048, deckPainter),
    tunnel: make(1024, 2048, tunnelPainter),
    pod: make(1024, 512, podPainter),
    fin: make(512, 512, finPainter),
    atlas: make(...ATLAS, atlasPainter),
    haze: make(128, 128, hazePainter),
    column: make(64, 128, columnPainter),
  };
  return sheets;
}

const mapped = (map, o = {}) => {
  const material = std('#FFFFFF', { rough: o.rough ?? 0.6, metal: o.metal ?? 0.12 });
  material.map = map;
  // A self-lit share of its own painting, for the tunnel's grey, which the hangar's lamps do not reach.
  if (o.self) {
    material.emissive = new THREE.Color('#FFFFFF');
    material.emissiveMap = map;
    material.emissiveIntensity = o.self;
  }
  return material;
};

///////////////
// Build
///////////////

export function build(g, m) {
  const T = textures();
  const look = {
    flank: mapped(T.flank, { rough: 0.55, metal: 0.14 }),
    deck: mapped(T.deck, { rough: 0.75, metal: 0.1 }),
    tunnel: mapped(T.tunnel, { rough: 0.7, metal: 0.15, self: 0.55 }),
    inner: mapped(T.flank, { rough: 0.55, metal: 0.14, self: 0.5 }),
    proxy: std('#3A424A', { rough: 0.55, metal: 0.2 }),
    seat: std('#2F4A73', { rough: 0.7, metal: 0.05 }),
    strip: basic('#CFE4EA'),
    pod: mapped(T.pod, { rough: 0.5, metal: 0.12 }),
    fin: mapped(T.fin, { rough: 0.55, metal: 0.12 }),
    trim: std('#4A5057', { rough: 0.5, metal: 0.45 }),
    frame: std('#3C4248', { rough: 0.45, metal: 0.4 }),
    glare: std(COLOURS.glare, { rough: 0.55, metal: 0.2 }),
    lining: std('#3A4046', { rough: 0.8, metal: 0.1 }),
    wellWall: basic('#7E858B'),
    door: std(COLOURS.hull, { rough: 0.5, metal: 0.15 }),
    floor: std('#2F4466', { rough: 0.9, metal: 0 }),
    window: std('#24384A', { rough: 0.18, metal: 0.55 }),
    rim: std('#9AA0A5', { rough: 0.45, metal: 0.3 }),
    petal: std('#6B655D', { rough: 0.38, metal: 0.65, side: THREE.DoubleSide }),
    shroud: std('#26221E', { rough: 0.6, metal: 0.4 }),
    shield: std('#5C5954', { rough: 0.65, metal: 0.3, side: THREE.DoubleSide }),
    chrome: std('#C4C9CE', { rough: 0.28, metal: 0.75, flat: false }),
    strut: std('#D8DBD6', { rough: 0.45, metal: 0.2 }),
    tyre: std('#2B2F33', { rough: 0.85, metal: 0 }),
    yellow: std(COLOURS.placard, { rough: 0.6, metal: 0.05 }),
    hazard: painted(hazardStripes, [256, 32], { rough: 0.7, metal: 0.15 }),
    tread: painted(treadPlate, [128, 128], { rough: 0.8, metal: 0.3, metre: true }),
    rail: std('#9EA4A8', { rough: 0.4, metal: 0.55 }),
    lamp: basic('#FFE7B8'),
    bezel: std('#202428', { rough: 0.5, metal: 0.4 }),
  };
  look.hazard.map.repeat.set(1, 1);
  const marks = std('#FFFFFF', { rough: 0.6, metal: 0.05, flat: false });
  marks.map = T.atlas;
  marks.transparent = true;
  marks.depthWrite = false;
  marks.polygonOffset = true;
  marks.polygonOffsetFactor = -2;
  marks.polygonOffsetUnits = -4;

  const B = Object.fromEntries(Object.keys(look).map((k) => [k, bin()]));
  const glass = bin();
  const stripe = bin();
  const pin = bin();
  const decals = bin();

  ///////////////
  // The hulls
  ///////////////

  for (const cx of [-HULL.x, HULL.x]) {
    const side = Math.sign(cx);
    // Rings round each hull, from the starboard deck edge down, under the keel, up to the port deck
    // edge; quads between them, the deck's on top, the flanks painted.
    const ringAt = (z) => {
      const half = [];
      for (let i = 0; i < SIDE; i += 1) half.push(skin(z, i));
      return [...half.slice().reverse().map(([x, y]) => [cx - x, y, z]), ...half.map(([x, y]) => [cx + x, y, z])];
    };
    const rings = RINGS.map(ringAt);
    for (let r = 0; r < rings.length - 1; r += 1) {
      const [a0, a1] = [rings[r], rings[r + 1]];
      for (let i = 0; i < a0.length; i += 1) {
        const j = (i + 1) % a0.length;
        const corners = [a0[i], a0[j], a1[j], a1[i]];
        const mid = [0, 1, 2].map((d) => corners.reduce((sum, p) => sum + p[d], 0) / 4);
        const top = corners.every((p) => p[1] >= ROOF - 0.01);
        if (top) {
          quad(B.deck, corners, [0, 1, 0], corners.map(deckUV));
          continue;
        }
        const inboard = (mid[0] - cx) * side < -0.05;
        // The bay doors go through the inboard skin as well as the room lining.
        const door = LAYOUT.doors;
        const aft = door.z - door.half, fore = door.z + door.half;
        const z0 = a0[i][2], z1 = a1[i][2];
        const low = Math.min(a0[i][1], a0[j][1]), high = Math.max(a0[i][1], a0[j][1]);
        if (inboard && z0 < fore && z1 > aft && low < MAIN + door.high && high > MAIN) {
          const panel = (za, zb, ya, yb) => {
            if (za >= zb || ya >= yb) return;
            const face = [[za, ya], [za, yb], [zb, yb], [zb, ya]].map(([z, y]) => [cx - side * halfAt(z, y), y, z]);
            quad(B.inner, face, [-side, 0, 0], face.map(p => flankUV(p, true)));
          };
          const left = Math.max(z0, aft), right = Math.min(z1, fore);
          panel(z0, left, low, high);
          panel(right, z1, low, high);
          panel(left, right, low, MAIN);
          panel(left, right, MAIN + door.high, high);
          continue;
        }
        quad(inboard ? B.inner : B.flank, corners, [mid[0] - cx, mid[1] - 3.0, 0], corners.map((p) => flankUV(p, inboard)));
      }
    }
    // The transom aft, the stem's face forward.
    for (const [ring, z, n] of [[rings[0], HULL.stern, -1], [rings[rings.length - 1], HULL.stem, 1]]) {
      const centre = [cx, n < 0 ? 3.2 : (hullAt(z).low + ROOF) / 2, z];
      for (let i = 0; i < ring.length; i += 1) {
        const corners = [centre, ring[i], ring[(i + 1) % ring.length], centre];
        quad(B.flank, corners, [0, 0, n], corners.map((p) => [n < 0 ? 0.004 : 0.996, 0.5 + (0.5 * (p[1] - 0.6)) / 5.0]));
      }
    }
    // The painted stripe and its pin-stripe, both sides, rising with the sheer to the bow.
    for (const out of [-1, 1]) {
      band(stripe, cx, out, 2.32, 2.5, -7.5, 8.2);
      band(pin, cx, out, 2.58, 2.62, -7.4, 8.1);
    }
    // The keel line, broken at the wells and the lift nozzles; the stem bar up the raked stem to the
    // stem head; the rubbing strake under the deck edge, outboard.
    const keel = (z) => [cx, hullAt(z).low - 0.03, z];
    const [fw, aw] = [GEAR.legs[0][1], GEAR.legs[1][1]];
    for (const [z0, z1] of [[-7.6, aw - GEAR.well[1] / 2 - 0.05], [ENGINES.lift[1].at[2] + 0.47, ENGINES.lift[0].at[2] - 0.47]]) rod(B.trim, keel(z0), keel(z1), 0.045, 4);
    const stem = [fw + GEAR.well[1] / 2 + 0.05, ...BOW, HULL.stem].map(keel);
    stem.push([cx, ROOF - 0.02, HULL.stem + 0.03]);
    pipe(B.trim, stem, 0.055, 4);
    const strake = RINGS.map((z) => [cx + side * (halfAt(z, ROOF - 0.14) + 0.035), ROOF - 0.14, z]);
    strake[strake.length - 1][0] = cx + side * 0.06;
    pipe(B.trim, strake, 0.045, 3);
    // The chine's rubbing strake, low and long down the flank (frame 03).
    const chine = RINGS.filter((z) => z >= -7.6 && z <= 7.2).map((z) => {
      const y = skin(z, 3 + 0.05 / 1.5)[1];
      return [cx + side * (halfAt(z, y) + 0.03), y, z];
    });
    pipe(B.trim, chine, 0.035, 3);

    // The stem-head fairing (frame 04): a streamlined hood that follows the stem's rake up over the
    // stem head, and the short mast on the deck that carries the white lamp (NAV.stem), its glow small.
    for (const [[y0, z0], [y1, z1], w0, w1] of [[[4.1, 8.84], [4.8, 9.08], 0.1, 0.075], [[4.8, 9.08], [ROOF + 0.04, HULL.stem + 0.05], 0.075, 0.035]]) {
      const along = unit([0, y1 - y0, z1 - z0]);
      const across = cross([1, 0, 0], along);
      const len = Math.hypot(y1 - y0, z1 - z0);
      block(B.door, [cx, (y0 + y1) / 2, (z0 + z1) / 2], [[1, 0, 0], along, across], [(w0 + w1) / 2, len / 2, 0.05]);
    }
    rod(B.rail, [cx, ROOF, HULL.stem - 0.06], [cx, NAV.stem[0][1] - 0.04, HULL.stem - 0.05], 0.022, 5);
    // The bow deck's cleats, a pair each side of its walkway line (frame 29).
    for (const dx of [-0.32, 0.32]) {
      const cz = 7.0 + (dx > 0 ? 0.25 : 0);
      const w = halfAt(cz, ROOF) * 0.5;
      block(B.trim, [cx + Math.sign(dx) * w, ROOF + 0.045, cz], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.05, 0.03, 0.12], ['-v']);
      block(B.trim, [cx + Math.sign(dx) * w, ROOF + 0.095, cz], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.03, 0.025, 0.2], ['-v']);
    }

    // Cross-beams' ribs down the inboard faces in the tunnel, under each beam.
    for (const z of BEAMS) {
      const top = HAUNCH - 0.02;
      const foot = Math.max(hullAt(z).low + 0.25, 1.1);
      const x = side * (HULL.x - halfAt(z, (top + foot) / 2));
      block(B.trim, [x - side * 0.05, (top + foot) / 2, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.05, (top - foot) / 2, 0.06], [side > 0 ? '+u' : '-u']);
      // A light strip down the rib's face, self-lit, so the tunnel's flanks are picked out in the dark.
      const sx = x - side * 0.103;
      quad(B.strip, [[sx, foot + 0.12, z - 0.02], [sx, foot + 0.12, z + 0.02], [sx, top - 0.12, z + 0.02], [sx, top - 0.12, z - 0.02]], [-side, 0, 0]);
    }
  }

  // The markings down the flanks: TW-21 on each bow, outboard and inboard over the foredeck; TWINHULL
  // along each upper flank; the operator's emblem astern.
  for (const cx of [-HULL.x, HULL.x]) {
    const side = Math.sign(cx);
    flankDecal(decals, 'number', cx, side, 6.9, 4.55, 2.0, 0.67);
    flankDecal(decals, 'number', cx, -side, 6.05, 3.9, 1.65, 0.55);
    flankDecal(decals, 'name', cx, side, -1.0, 4.88, 4.4, 0.55, 4);
    const ez = -6.95;
    decal(decals, 'emblem', [cx + side * (halfAt(ez, 4.3) + 0.016), 4.3, ez], [side, 0, 0], 0.8, 0.8);
  }

  ///////////////
  // The tunnel and the bridge
  ///////////////

  // The tunnel's arched roof under the bridge and on under the foredeck between the narrowing bows,
  // open over the airstair's well; the well's walls up to the bay floor.
  const W = STAIR.well;
  const fractions = [...Array.from({ length: 15 }, (_, i) => -1 + (2 * i) / 14), -W / BRIDGE.inner, W / BRIDGE.inner].sort((a, b) => a - b);
  const rows = [BRIDGE.aft, -4.0, STAIR.hinge[2], STAIR.end, BRIDGE.fore, 5.5, 6.2, 6.9, BRIDGE.foredeck];
  const roofAt = (f, z) => {
    const w = tunnelHalf(z);
    return [f * w, arch(f * w, w), z];
  };
  for (let i = 0; i < fractions.length - 1; i += 1) {
    for (let k = 0; k < rows.length - 1; k += 1) {
      const [f0, f1, z0, z1] = [fractions[i], fractions[i + 1], rows[k], rows[k + 1]];
      const inWell = f0 * BRIDGE.inner >= -W - 1e-6 && f1 * BRIDGE.inner <= W + 1e-6 && z0 >= STAIR.hinge[2] - 1e-6 && z1 <= STAIR.end + 1e-6;
      if (inWell) continue;
      const corners = [roofAt(f0, z0), roofAt(f1, z0), roofAt(f1, z1), roofAt(f0, z1)];
      quad(B.tunnel, corners, [0, -1, 0], corners.map(tunnelUV));
    }
  }
  // The haunches' fillets, where the arch meets each hull's inner face.
  for (let k = 0; k < rows.length - 1; k += 1) {
    for (const s of [-1, 1]) {
      const at = (z, t) => {
        const w = tunnelHalf(z);
        const wall = [s * (HULL.x - halfAt(z, HAUNCH - 0.26)), HAUNCH - 0.26, z];
        const roof = [s * (w - 0.3), arch(w - 0.3, w), z];
        const corner = [s * w, HAUNCH, z];
        const bend = [0, 1, 2].map((d) => 0.5 * corner[d] + 0.25 * (wall[d] + roof[d]));
        return [wall, bend, roof][t];
      };
      for (let t = 0; t < 2; t += 1) {
        const corners = [at(rows[k], t), at(rows[k], t + 1), at(rows[k + 1], t + 1), at(rows[k + 1], t)];
        quad(B.tunnel, corners, [-s, -1, 0], corners.map(tunnelUV));
      }
    }
  }
  const lip = tunnelY(W);
  // The well's walls are lit grey like the tunnel round them, never black slabs beside the stair.
  quad(B.wellWall, [[-W, lip, STAIR.hinge[2]], [W, lip, STAIR.hinge[2]], [W, MAIN, STAIR.hinge[2]], [-W, MAIN, STAIR.hinge[2]]], [0, 0, 1]);
  quad(B.wellWall, [[-W, lip, STAIR.end], [W, lip, STAIR.end], [W, MAIN, STAIR.end], [-W, MAIN, STAIR.end]], [0, 0, -1]);
  for (const s of [-1, 1]) quad(B.wellWall, [[s * W, lip, STAIR.hinge[2]], [s * W, lip, STAIR.end], [s * W, MAIN, STAIR.end], [s * W, MAIN, STAIR.hinge[2]]], [-s, 0, 0]);
  // The well's hazard edge, a band round its opening on the arch, and the seam at its lip.
  const H = 0.13;
  const along = (a, b, wide) => {
    const n = 4;
    for (let i = 0; i < n; i += 1) {
      const p = (t, off) => {
        const x = a[0] + (b[0] - a[0]) * t + off[0];
        const z = a[1] + (b[1] - a[1]) * t + off[1];
        return [x, tunnelY(x) - 0.006, z];
      };
      const [t0, t1] = [i / n, (i + 1) / n];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      quad(B.hazard, [p(t0, [0, 0]), p(t1, [0, 0]), p(t1, wide), p(t0, wide)], [0, -1, 0], [[t0 * len, 0], [t1 * len, 0], [t1 * len, 1], [t0 * len, 1]]);
    }
  };
  along([-W - H, STAIR.hinge[2]], [W + H, STAIR.hinge[2]], [0, -H]);
  along([-W - H, STAIR.end], [W + H, STAIR.end], [0, H]);
  for (const s of [-1, 1]) along([s * W, STAIR.hinge[2]], [s * W, STAIR.end], [s * H, 0]);
  const seam = [[-W, STAIR.hinge[2]], [W, STAIR.hinge[2]], [W, STAIR.end], [-W, STAIR.end], [-W, STAIR.hinge[2]]].map(([x, z]) => [x, tunnelY(x) - 0.01, z]);
  pipe(B.trim, seam, 0.025, 4);
  // Cross-beams under the arch, every 1.5 m, broken over the well.
  for (const z of BEAMS) {
    const w = tunnelHalf(z);
    const n = 6;
    for (let i = 0; i < n; i += 1) {
      const [x0, x1] = [-w + (2 * w * i) / n, -w + (2 * w * (i + 1)) / n];
      const overWell = z > STAIR.hinge[2] - 0.1 && z < STAIR.end + 0.1 && x1 > -W - 0.05 && x0 < W + 0.05;
      if (overWell) continue;
      const [y0, y1] = [arch(x0, w), arch(x1, w)];
      const d = 0.14;
      for (const dz of [-0.08, 0.08]) quad(B.trim, [[x0, y0, z + dz], [x1, y1, z + dz], [x1, y1 - d, z + dz], [x0, y0 - d, z + dz]], [0, 0, Math.sign(dz)]);
      quad(B.trim, [[x0, y0 - d, z - 0.08], [x1, y1 - d, z - 0.08], [x1, y1 - d, z + 0.08], [x0, y0 - d, z + 0.08]], [0, -1, 0]);
    }
  }
  // Belly lamps: two either side of the well, more down the tunnel, each in a dark bezel.
  const lamps = [[1.15, -0.55], [1.15, 1.05], [-1.15, -0.55], [-1.15, 1.05], [0, -3.7], [0, -5.7], [0, 3.3], [0, 5.9]];
  for (const [x, z] of lamps) {
    const y = tunnelY(x);
    block(B.bezel, [x, y - 0.02, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.24, 0.02, 0.1], ['+v']);
    quad(B.lamp, [[x - 0.2, y - 0.042, z - 0.065], [x + 0.2, y - 0.042, z - 0.065], [x + 0.2, y - 0.042, z + 0.065], [x - 0.2, y - 0.042, z + 0.065]], [0, -1, 0]);
  }

  // The bridge: its front face over the foredeck with the operator's emblem, its aft face over the
  // tunnel, its roof; the foredeck between the bows and its front edge. Fillets in the four corners
  // where the bridge's faces meet the hulls.
  const I = BRIDGE.inner;
  const R = 0.3;
  const xs = fractions.map((f) => f * I);
  const aftUV = ([x, y]) => flankUV([0, y, -6.6 + x * 0.5], false);
  for (let i = 0; i < xs.length - 1; i += 1) {
    const corners = [[xs[i], tunnelY(xs[i]), BRIDGE.aft], [xs[i + 1], tunnelY(xs[i + 1]), BRIDGE.aft], [xs[i + 1], ROOF, BRIDGE.aft], [xs[i], ROOF, BRIDGE.aft]];
    quad(B.flank, corners, [0, 0, -1], corners.map(aftUV));
  }
  {
    const corners = [[-I + R, MAIN, BRIDGE.fore], [I - R, MAIN, BRIDGE.fore], [I - R, ROOF, BRIDGE.fore], [-I + R, ROOF, BRIDGE.fore]];
    quad(B.flank, corners, [0, 0, 1], corners.map(([x, y]) => flankUV([0, y, 4.8 + x * 0.5], false)));
  }
  decal(decals, 'emblem', [0, 4.2, BRIDGE.fore + 0.012], [0, 0, 1], 1.15, 1.15);
  quad(B.deck, [[-I, ROOF, BRIDGE.aft], [I, ROOF, BRIDGE.aft], [I, ROOF, BRIDGE.fore], [-I, ROOF, BRIDGE.fore]], [0, 1, 0], [[-I, ROOF, BRIDGE.aft], [I, ROOF, BRIDGE.aft], [I, ROOF, BRIDGE.fore], [-I, ROOF, BRIDGE.fore]].map(deckUV));
  const fore = [BRIDGE.fore, 5.0, 5.5, 6.2, 6.9, BRIDGE.foredeck];
  const deckHalf = (z) => HULL.x - halfAt(z, MAIN) + 0.01;
  for (let k = 0; k < fore.length - 1; k += 1) {
    const [z0, z1] = [fore[k], fore[k + 1]];
    const corners = [[-deckHalf(z0), MAIN, z0], [deckHalf(z0), MAIN, z0], [deckHalf(z1), MAIN, z1], [-deckHalf(z1), MAIN, z1]];
    quad(B.deck, corners, [0, 1, 0], corners.map(deckUV));
  }
  {
    const w = tunnelHalf(BRIDGE.foredeck);
    const edge = fractions.map((f) => f * w);
    const top = deckHalf(BRIDGE.foredeck);
    for (let i = 0; i < edge.length - 1; i += 1) {
      const [x0, x1] = [edge[i], edge[i + 1]];
      const corners = [[x0, arch(x0, w), BRIDGE.foredeck], [x1, arch(x1, w), BRIDGE.foredeck], [(x1 / w) * top, MAIN, BRIDGE.foredeck], [(x0 / w) * top, MAIN, BRIDGE.foredeck]];
      quad(B.flank, corners, [0, 0, 1], corners.map(([x, y]) => flankUV([0, y, 7.6 + x * 0.5], true)));
    }
  }
  for (const s of [-1, 1]) {
    // Fore corners, from the foredeck up to the roof; aft corners from the tunnel's haunch up.
    for (const [z, dir, y0] of [[BRIDGE.fore, 1, MAIN], [BRIDGE.aft, -1, HAUNCH]]) {
      const steps = 3;
      const at = (t, y) => {
        const a = (t / steps) * (Math.PI / 2);
        return [s * (I - R + Math.sin(a) * R), y, z + dir * (R - Math.cos(a) * R)];
      };
      for (let t = 0; t < steps; t += 1) {
        const corners = [at(t, y0), at(t + 1, y0), at(t + 1, ROOF), at(t, ROOF)];
        const mid = (t + 0.5) / steps * (Math.PI / 2);
        quad(B.flank, corners, [-s * Math.sin(mid), 0, dir * Math.cos(mid)], corners.map(([x, y, zz]) => flankUV([0, y, zz + x * 0.1], false)));
      }
      // The fillet's top, on the roof.
      for (let t = 0; t < steps; t += 1) quad(B.deck, [at(t, ROOF), at(t + 1, ROOF), [s * I, ROOF, z], [s * I, ROOF, z]], [0, 1, 0], [at(t, ROOF), at(t + 1, ROOF), [s * I, ROOF, z], [s * I, ROOF, z]].map(deckUV));
    }
  }

  ///////////////
  // The pod
  ///////////////

  // Its skin: clear glass forward of the canopy's aft frame and over its sill, the anti-glare panel on
  // its nose ahead of and under the glass, painted elsewhere; inside, under the glass, a dark lining
  // and its floor, so the bubble is not seen through.
  const AROUND = 18;
  // Out from the pod's axis: the way a point of its skin faces, true over the rounded nose too.
  const outward = ([x, y, z]) => {
    const v = [x, y - ROOF, z - Math.min(4.6, Math.max(-1.2, z))];
    const l = Math.hypot(...v) || 1;
    return v.map((c) => c / l);
  };
  const middle = (piece) => [0, 1, 2].map((d) => piece.reduce((sum, p) => sum + p[d], 0) / piece.length);
  // The part of a polygon over (above = true) or under the height y.
  const cutAt = (poly, y, above) => {
    const out = [];
    const keep = (p) => (above ? p[1] >= y : p[1] < y);
    poly.forEach((p, k) => {
      const q = poly[(k + 1) % poly.length];
      if (keep(p)) out.push(p);
      if (keep(p) !== keep(q)) {
        const f = (y - p[1]) / (q[1] - p[1]);
        out.push(p.map((v, d) => v + (q[d] - v) * f));
      }
    });
    return out;
  };
  // A polygon of 3 to 6 corners as quads (a triangle as a quad with its last corner doubled),
  // dropping slivers with no area.
  const fan = (poly) => {
    const pieces = [];
    for (let k = 1; k + 1 < poly.length; k += 2) pieces.push([poly[0], poly[k], poly[k + 1], poly[Math.min(k + 2, poly.length - 1)]]);
    return pieces.filter((piece) => {
      const [a, b, c, d] = piece;
      const area = (u, v, w) => Math.hypot(...[0, 1, 2].map((i) => ((v[(i + 1) % 3] - u[(i + 1) % 3]) * (w[(i + 2) % 3] - u[(i + 2) % 3]) - (v[(i + 2) % 3] - u[(i + 2) % 3]) * (w[(i + 1) % 3] - u[(i + 1) % 3]))));
      return area(a, b, c) > 1e-6;
    });
  };
  const podZ = [-2.0, -1.6, -0.6, 0.8, 2.0, CANOPY.aft, 3.0, 3.6, 4.2, 4.8, 5.2, 5.7, 6.0, 6.3, 6.45];
  const podRings = podZ.map((z) => Array.from({ length: AROUND + 1 }, (_, i) => podPoint(z, i / AROUND)));
  const podUV = (z, a) => [(z + 2.1) / 8.7, a];
  for (let r = 0; r < podRings.length - 1; r += 1) {
    for (let i = 0; i < AROUND; i += 1) {
      const corners = [podRings[r][i], podRings[r][i + 1], podRings[r + 1][i + 1], podRings[r + 1][i]];
      const mid = [0, 1, 2].map((d) => corners.reduce((sum, p) => sum + p[d], 0) / 4);
      const facing = outward(mid);
      if (podZ[r + 1] <= CANOPY.aft + 1e-6) {
        quad(B.pod, corners, facing, [[podZ[r], i / AROUND], [podZ[r], (i + 1) / AROUND], [podZ[r + 1], (i + 1) / AROUND], [podZ[r + 1], i / AROUND]].map(([z, a]) => podUV(z, a)), corners.map(outward));
        continue;
      }
      // Forward of the aft frame the quad is cut at the sill: glass over it, skin (the anti-glare
      // panel on the nose) under it, so the skin's top is the sill's line and never a sawtooth.
      for (const piece of fan(cutAt(corners, CANOPY.sill, true))) quad(glass, piece, outward(middle(piece)));
      for (const piece of fan(cutAt(corners, CANOPY.sill, false))) {
        const at = middle(piece);
        if (at[2] > 5.0 && at[1] > 5.85) quad(B.glare, piece, outward(at), undefined, piece.map(outward));
        else quad(B.pod, piece, outward(at), piece.map(([x, y, z]) => podUV(z, 0.5 - Math.atan2(x, y - ROOF) / Math.PI)), piece.map(outward));
        quad(B.lining, piece, outward(at).map((v) => -v));
      }
    }
  }
  const nose = podRings[podRings.length - 1];
  const tip = [0, (ROOF + PODHULL.stations[PODHULL.stations.length - 1].top) / 2, 6.47];
  for (let i = 0; i < AROUND; i += 1) quad(B.glare, [tip, nose[i], nose[i + 1], tip], [0, 0, 1]);
  const back = podRings[0];
  const hub = [0, ROOF + 0.9, PODHULL.stations[0].z];
  for (let i = 0; i < AROUND; i += 1) {
    const corners = [hub, back[i], back[i + 1], hub];
    quad(B.pod, corners, [0, 0, -1], corners.map(([x, y]) => podUV(-2.05, 0.5 + x / 4)));
  }
  // Its belly forward of the bridge, over the foredeck; its floor inside under the glass.
  const belly = [BRIDGE.fore, 5.2, 5.7, 6.0, 6.3, 6.45];
  for (let k = 0; k < belly.length - 1; k += 1) {
    const [a, b] = [podAt(belly[k]).half, podAt(belly[k + 1]).half];
    quad(B.glare, [[-a, ROOF, belly[k]], [a, ROOF, belly[k]], [b, ROOF, belly[k + 1]], [-b, ROOF, belly[k + 1]]], [0, -1, 0]);
    quad(B.floor, [[-a + 0.15, POD + 0.01, belly[k]], [a - 0.15, POD + 0.01, belly[k]], [b - 0.1, POD + 0.01, belly[k + 1]], [-b + 0.1, POD + 0.01, belly[k + 1]]], [0, 1, 0]);
  }
  quad(B.floor, [[-1.4, POD + 0.01, CANOPY.aft], [1.4, POD + 0.01, CANOPY.aft], [1.4, POD + 0.01, BRIDGE.fore], [-1.4, POD + 0.01, BRIDGE.fore]], [0, 1, 0]);
  // The skirt that blends it down onto the bridge's roof, along both sides and round its aft face.
  const skirt = [-2.0, -1.6, -0.6, 0.8, 2.0, 3.0, 3.6, 4.2, BRIDGE.fore];
  const sillA = (z, y) => {
    let [lo, hi] = [0, 0.5];
    for (let n = 0; n < 24; n += 1) {
      const mid = (lo + hi) / 2;
      if (podPoint(z, mid)[1] < y) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  for (const s of [-1, 1]) {
    const at = (z, t) => {
      const p = podPoint(z, s > 0 ? sillA(z, ROOF + 0.2) : 1 - sillA(z, ROOF + 0.2));
      const foot = [s * (podAt(z).half + 0.2), ROOF, z];
      const bend = [s * (podAt(z).half + 0.05), ROOF + 0.05, z];
      return [p, bend, foot][t];
    };
    for (let k = 0; k < skirt.length - 1; k += 1) {
      for (let t = 0; t < 2; t += 1) {
        const corners = [at(skirt[k], t), at(skirt[k], t + 1), at(skirt[k + 1], t + 1), at(skirt[k + 1], t)];
        quad(B.pod, corners, [s, 1, 0], corners.map(([, y, z]) => podUV(z, s > 0 ? (y - ROOF) * 0.2 : 1 - (y - ROOF) * 0.2)));
      }
    }
  }
  {
    const z = PODHULL.stations[0].z;
    const a = sillA(z, ROOF + 0.2);
    const top = Array.from({ length: 9 }, (_, i) => podPoint(z, a + ((1 - 2 * a) * i) / 8));
    for (let i = 0; i < top.length - 1; i += 1) {
      const [p, q] = [top[i], top[i + 1]];
      const corners = [p, q, [q[0] * 1.08, ROOF, z - 0.2], [p[0] * 1.08, ROOF, z - 0.2]];
      quad(B.pod, corners, [0, 1, -1], corners.map(([x, y]) => podUV(-2.1, 0.5 + x / 4)));
    }
  }

  // The canopy's frames: a bow at each of CANOPY.bows, the frame ring round its sill and over the
  // nose; no centre post (see below).
  const sillAt = (z) => sillA(z, CANOPY.sill);
  for (const z of CANOPY.bows) {
    const a = sillAt(z);
    const bow = Array.from({ length: 9 }, (_, i) => podPoint(z, a + ((1 - 2 * a) * i) / 8));
    pipe(B.frame, bow, 0.035, 5);
  }
  const noseZ = 6.396;
  const sillZ = [CANOPY.aft, 2.8, 3.3, 3.8, 4.3, 4.8, 5.2, 5.6, 5.9, 6.1, 6.25, 6.33, noseZ - 0.02];
  const port = sillZ.map((z) => podPoint(z, sillAt(z)));
  const starboard = sillZ.map((z) => podPoint(z, 1 - sillAt(z)));
  pipe(B.frame, [...port, podPoint(noseZ, 0.5), ...starboard.slice().reverse()], 0.055, 5);
  // No centre post forward of the bow: the one seat is on the middle line, and a post there would
  // stand on the pilot's eye line. The bubble is one piece ahead of the bow at CANOPY.post.

  // What the crew pod holds, seen from outside through the canopy (frames 15, 25, 27, 28): low proxies
  // of the pilot's seat (pan, back, headrest), the body of the panel under its glare shield and the pedestal (no slab for the shield's top: cockpit.js's plate faces away from the helm eye, see the test). Each
  // is inscribed inside the same object cockpit.js builds at the same LAYOUT place, so from inside the
  // room's own opaque seat, panel and shield stand in front of it and the window pass never shows it
  // (twinhull.test.mjs casts rays from the helm at every corner). 300 triangles at most.
  {
    const X = [1, 0, 0];
    const [px, pz] = LAYOUT.pilot;
    const lean = 0.21;
    const up = [0, Math.cos(lean), -Math.sin(lean)];
    const fwd = [0, Math.sin(lean), Math.cos(lean)];
    const base = [px, POD + 0.5, pz - 0.19];
    const on = (u, f) => [0, 1, 2].map((d) => base[d] + up[d] * u + fwd[d] * f);
    block(B.seat, [px, POD + 0.495, pz + 0.07], [X, [0, 1, 0], [0, 0, 1]], [0.2, 0.03, 0.2]);
    block(B.seat, on(0.45, -0.02), [X, up, fwd], [0.2, 0.38, 0.03]);
    block(B.seat, on(1.0, 0), [X, up, fwd], [0.12, 0.07, 0.03]);
    // The panel: a body behind its leaning face, between the wings' ends.
    const [qx, qz] = LAYOUT.panel.at;
    const [qhx] = LAYOUT.panel.half;
    block(B.proxy, [qx, POD + 0.62, qz + 0.19], [X, [0, 1, 0], [0, 0, 1]], [qhx - 0.15, 0.2, 0.14]);
    // The pedestal between the knees, leaning toward the pilot, a little smaller than cockpit.js's.
    const [dx, dz] = LAYOUT.pedestal.at;
    const lift = unit([0, 0.48, 0.14]);
    const ahead = cross(X, lift);
    block(B.proxy, [dx, POD + 0.27 * lift[1] - 0.02, dz], [X, lift, ahead], [0.11, 0.215, 0.11]);
  }

  // The pod's windows: two round ones each side aft of the canopy (frame 08), two in its aft face
  // (frame 31); and the aft door under the starboard one, out onto the walkway. Each pane is dark
  // glass in a rim, on the outer face only.
  const POD_PORT = { r: 0.22, z: [1.4, 0.2], y: 6.55 };
  for (const s of [-1, 1]) {
    for (const z of POD_PORT.z) {
      let [lo, hi] = [0, 0.5];
      for (let n = 0; n < 24; n += 1) {
        const mid = (lo + hi) / 2;
        if (podPoint(z, mid)[1] < POD_PORT.y) lo = mid;
        else hi = mid;
      }
      const a = s > 0 ? (lo + hi) / 2 : 1 - (lo + hi) / 2;
      const p = podPoint(z, a);
      const q = podPoint(z, a + 0.01 * s);
      const tangent = unit([q[0] - p[0], q[1] - p[1], 0]);
      const n = unit([tangent[1] * s, -tangent[0] * s, 0]);
      const c = [p[0] + n[0] * 0.02, p[1] + n[1] * 0.02, z];
      const right = [0, 0, -s];
      const up = unit(cross(n, right));
      pane(B.window, c.map((v, d) => v + n[d] * 0.012), circle(c.map((v, d) => v + n[d] * 0.012), right, up, POD_PORT.r, 12), n);
      ring(B.rim, circle(c, right, up, POD_PORT.r, 12), circle(c, right, up, POD_PORT.r + 0.07, 12), n);
    }
  }
  const aftZ = PODHULL.stations[0].z - 0.015;
  for (const s of [-1, 1]) {
    const c = [s * 0.55, 6.85, aftZ - 0.01];
    pane(B.window, c, rounded(c, [-1, 0, 0], [0, 1, 0], 0.36, 0.5, 0.07), [0, 0, -1]);
    ring(B.rim, rounded([c[0], c[1], aftZ], [-1, 0, 0], [0, 1, 0], 0.36, 0.5, 0.07), rounded([c[0], c[1], aftZ], [-1, 0, 0], [0, 1, 0], 0.48, 0.62, 0.12), [0, 0, -1]);
  }
  {
    const { x, half } = LAYOUT.aftDoor;
    const head = 6.52;
    const outline = [[x - half, POD + 0.02], [x - half, head - 0.12], [x - half + 0.12, head], [x + half - 0.12, head], [x + half, head - 0.12], [x + half, POD + 0.02]].map(([u, v]) => [u, v, aftZ - 0.012]);
    pipe(B.frame, outline, 0.022, 4);
    rod(B.rail, [x + half - 0.1, 6.0, aftZ - 0.05], [x + half - 0.1, 6.25, aftZ - 0.05], 0.018, 5);
  }
  // The name down each flank of the pod, under its round windows.
  for (const s of [-1, 1]) decal(decals, 'pod', [s * 1.612, 6.02, 0.25], [s, 0, 0], 2.2, 0.31);

  // The bridge's roof aft of the pod: the railed walkway from the pod's aft door, out across to the
  // starboard hull's deck; a mast and a dish between the drives.
  {
    const { x } = LAYOUT.aftDoor;
    const y = ROOF + 0.025;
    const walk = [[x - 0.38, -2.05, x + 0.38, -3.45], [-2.35, -2.95, x - 0.38, -3.45]];
    for (const [x0, z0, x1, z1] of walk) {
      block(B.tread, [(x0 + x1) / 2, y - 0.01, (z0 + z1) / 2], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [Math.abs(x1 - x0) / 2, 0.02, Math.abs(z1 - z0) / 2], ['-v']);
    }
    rail(B.rail, [[x + 0.42, -2.2], [x + 0.42, -3.49], [-2.3, -3.49]], y, { high: 0.95, every: 0.9 });
    rail(B.rail, [[x - 0.42, -2.2], [x - 0.42, -2.91], [-2.3, -2.91]], y, { high: 0.95, every: 0.9 });
    // The mast, with its yard and two whips; the dish on its post, looking up and aft.
    const [mx, mz] = [0.95, -3.0];
    rod(B.trim, [mx, ROOF, mz], [mx, ROOF + 1.9, mz], 0.045, 6);
    rod(B.trim, [mx - 0.35, ROOF + 1.55, mz], [mx + 0.35, ROOF + 1.55, mz], 0.025, 4);
    for (const dx of [-0.32, 0.32]) rod(B.rail, [mx + dx, ROOF + 1.55, mz], [mx + dx, ROOF + 2.05, mz], 0.012, 4);
    block(B.trim, [mx, ROOF + 0.06, mz], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.12, 0.06, 0.12], ['-v']);
    const [dx, dz] = [0.0, -3.1];
    rod(B.trim, [dx, ROOF, dz], [dx, ROOF + 0.42, dz], 0.05, 6);
    const dishC = [dx, ROOF + 0.5, dz];
    const dishN = unit([0, 0.8, -0.6]);
    const dr = unit(cross([0, 1, 0], dishN));
    const du = unit(cross(dishN, dr));
    const rimPts = circle(dishC.map((v, d) => v + dishN[d] * 0.12), dr, du, 0.36, 12);
    for (let i = 0; i < 12; i += 1) {
      const [a, b] = [rimPts[i], rimPts[(i + 1) % 12]];
      quad(B.rail, [dishC, a, b, dishC], dishN);
      quad(B.trim, [dishC, b, a, dishC], dishN.map((v) => -v));
    }
    rod(B.trim, dishC, dishC.map((v, d) => v + dishN[d] * 0.42), 0.015, 4);
  }

  ///////////////
  // The flanks: windows, ports, the side hatch, grab rails, stern hatches
  ///////////////

  // The cabin's windows down the port hull's outboard flank, between its rows (cabin.js cuts the same).
  const [sill, head] = LAYOUT.windowBand;
  for (const z of LAYOUT.cabinWindows) {
    const y = (sill + head) / 2;
    const x = HULL.x + halfAt(z, y);
    const c = [x + 0.024, y, z];
    pane(B.window, c, rounded(c, [0, 0, -1], [0, 1, 0], 0.4, head - sill, 0.1), [1, 0, 0]);
    const f = [x + 0.016, y, z];
    ring(B.rim, rounded(f, [0, 0, -1], [0, 1, 0], 0.4, head - sill, 0.1), rounded(f, [0, 0, -1], [0, 1, 0], 0.52, head - sill + 0.12, 0.16), [1, 0, 0]);
  }
  // The middeck's round ports down the starboard hull's outboard flank (middeck.js cuts the same).
  for (const z of LAYOUT.ports) {
    const y = 4.1;
    const x = -HULL.x - halfAt(z, y);
    const c = [x - 0.024, y, z];
    pane(B.window, c, circle(c, [0, 0, 1], [0, 1, 0], 0.18, 14), [-1, 0, 0]);
    const f = [x - 0.016, y, z];
    ring(B.rim, circle(f, [0, 0, 1], [0, 1, 0], 0.18, 14), circle(f, [0, 0, 1], [0, 1, 0], 0.25, 14), [-1, 0, 0]);
  }
  // The round side hatch, shut, on the starboard flank (frames 14, 23): its door, a thick rim round
  // it, the hinge forward, a handle, a sill step under it, grab rails aft, the rescue placard beside it
  // and yellow corner marks round the panel.
  {
    const { at, r } = LAYOUT.sideHatch;
    const [, y, z] = at;
    const x = -HULL.x - halfAt(z, y);
    const n = [-1, 0, 0];
    const right = [0, 0, 1];
    const up = [0, 1, 0];
    const c = [x - 0.03, y, z];
    pane(B.door, c, circle(c, right, up, r, 20), n);
    ring(B.rim, circle([x - 0.045, y, z], right, up, r, 20), circle([x - 0.045, y, z], right, up, r + 0.09, 20), n);
    const inner = circle([x - 0.045, y, z], right, up, r, 20);
    const outer = circle([x, y, z], right, up, r, 20);
    for (let i = 0; i < 20; i += 1) quad(B.rim, [inner[i], inner[(i + 1) % 20], outer[(i + 1) % 20], outer[i]], [0, inner[i][1] - y, inner[i][2] - z]);
    ring(B.trim, circle([x - 0.035, y, z], right, up, r - 0.06, 20), circle([x - 0.035, y, z], right, up, r - 0.03, 20), n);
    block(B.trim, [x - 0.06, y, z + r + 0.04], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.05, 0.16, 0.06]);
    rod(B.chrome, [x - 0.07, y, z - 0.22], [x - 0.07, y, z + 0.22], 0.025, 6);
    for (const dz of [-0.22, 0.22]) rod(B.chrome, [x - 0.03, y, z + dz], [x - 0.07, y, z + dz], 0.02, 4);
    const stepY = y - r - 0.25;
    block(B.tread, [x - 0.14, stepY, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.15, 0.025, 0.32]);
    for (const dz of [-0.25, 0.25]) rod(B.trim, [x - 0.02, stepY - 0.2, z + dz], [x - 0.26, stepY - 0.02, z + dz], 0.02, 4);
    for (const gz of [z - r - 0.32]) {
      const gx = -HULL.x - halfAt(gz, y);
      rod(B.yellow, [gx - 0.09, y - 0.35, gz], [gx - 0.09, y + 0.35, gz], 0.022, 5);
      for (const dy of [-0.35, 0.35]) rod(B.yellow, [gx, y + dy, gz], [gx - 0.09, y + dy, gz], 0.018, 4);
    }
    decal(decals, 'placard', [-HULL.x - halfAt(z - 1.25, y) - 0.016, y + 0.05, z - 1.25], n, 0.62, 0.31);
    for (const [sz, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const cz = z + sz * (r + 0.2);
      const cy = y + sy * (r + 0.2);
      const cxx = -HULL.x - halfAt(cz, cy) - 0.013;
      quad(B.yellow, [[cxx, cy, cz], [cxx, cy, cz - sz * 0.22], [cxx, cy - sy * 0.04, cz - sz * 0.22], [cxx, cy - sy * 0.04, cz]], n);
      quad(B.yellow, [[cxx, cy, cz], [cxx, cy - sy * 0.22, cz], [cxx, cy - sy * 0.22, cz - sz * 0.04], [cxx, cy, cz - sz * 0.04]], n);
    }
  }
  // Grab rails on the outboard flanks by the bows and astern.
  for (const cx of [-HULL.x, HULL.x]) {
    const side = Math.sign(cx);
    for (const [gz, gy] of [[-7.55, 4.4]]) {
      const gx = cx + side * halfAt(gz, gy);
      rod(B.yellow, [gx + side * 0.09, gy - 0.3, gz], [gx + side * 0.09, gy + 0.3, gz], 0.02, 5);
      for (const dy of [-0.3, 0.3]) rod(B.yellow, [gx, gy + dy, gz], [gx + side * 0.09, gy + dy, gz], 0.016, 4);
    }
    // The stern's access hatch over the drive, its outline and handle, and its stencil.
    const [hz, hy] = [HULL.stern - 0.012, 4.15];
    const corners = [[-0.36, -0.45], [0.36, -0.45], [0.36, 0.45], [-0.36, 0.45], [-0.36, -0.45]].map(([u, v]) => [cx + u, hy + v, hz]);
    pipe(B.trim, corners, 0.022, 4);
    rod(B.chrome, [cx - 0.15, hy - 0.3, hz - 0.04], [cx + 0.15, hy - 0.3, hz - 0.04], 0.018, 4);
    decal(decals, 'access', [cx, hy + 0.62, hz - 0.004], [0, 0, -1], 0.75, 0.15);
  }

  ///////////////
  // Make the meshes so far
  ///////////////

  const clearGlass = basic('#CFE9FF', { opacity: 0.16, depthWrite: false });
  mesh(g, glass, clearGlass, 'twinhull-canopy');
  mesh(g, stripe, m.accent, 'twinhull-stripe');
  mesh(g, pin, std(COLOURS.stripeDark, { rough: 0.5 }), 'twinhull-pinstripe');
  for (const [name, into] of Object.entries(B)) {
    mesh(g, into, look[name], `twinhull-${name}`);
  }
  mesh(g, decals, marks, 'twinhull-markings');

  ///////////////
  // The drives
  ///////////////

  // The two hull drives boat-tailing the sterns, each with a curved exhaust shield over its nozzle;
  // the two bridge drives on their faired pylons, a heat plate on the roof under each nozzle.
  const hot = basic(BURN, { opacity: 0.4, depthWrite: false });
  const halos = [];
  const D = { cowl: bin(), trim: bin(), hot: bin(), petal: bin(), shroud: bin(), shield: bin(), pylon: bin() };
  for (const side of [-1, 1]) {
    const h = ENGINES.hull;
    const [x, y, z] = [side * h.at[0], h.at[1], h.at[2]];
    halos.push(drive(g, D, [x, y, z], h.r, h.long, hot, { collar: HULL.stern + 0.02 }));
    tube(D.shield, x, y, z + 1.0, h.r * 1.32, z - 0.18, h.r * 1.22, 8, false, Math.PI * 0.85, -Math.PI * 0.425);
    const b = ENGINES.bridge;
    const [bx, by, bz] = [side * b.at[0], b.at[1], b.at[2]];
    halos.push(drive(g, D, [bx, by, bz], b.r, b.long, hot, { intake: true }));
    // The pylon, an airfoil from the roof up into the nacelle.
    const section = [[0, 0], [0.25, 0.075], [0.75, 0.085], [1, 0.02]];
    const root = (t, s) => [bx + s * section[t][1], ROOF, bz + 2.2 - 1.8 * section[t][0]];
    const top = (t, s) => [bx + s * section[t][1] * 0.7, by - b.r * 0.6, bz + 2.0 - 1.4 * section[t][0]];
    for (const s of [-1, 1]) {
      for (let t = 0; t < section.length - 1; t += 1) quad(D.pylon, [root(t, s), root(t + 1, s), top(t + 1, s), top(t, s)], [s, 0, 0]);
    }
    quad(D.pylon, [root(3, -1), root(3, 1), top(3, 1), top(3, -1)], [0, 0, -1]);
    block(D.shield, [bx, ROOF + 0.012, bz + 0.15], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.5, 0.012, 0.32], ['-v']);
  }
  mesh(g, D.cowl, m.plate, 'twinhull-cowl');
  mesh(g, D.pylon, m.plate, 'twinhull-pylon');
  mesh(g, D.trim, look.trim, 'twinhull-drive-trim');
  mesh(g, D.hot, look.chrome, 'twinhull-spinner');
  mesh(g, D.petal, look.petal, 'twinhull-petals');
  mesh(g, D.shroud, look.shroud, 'twinhull-shroud');
  mesh(g, D.shield, look.shield, 'twinhull-shield');
  const parts = { drive: { hot, halos, white: new THREE.Color('#FFF6E4') } };

  ///////////////
  // The fins
  ///////////////

  // Each fin a tapered slab over its hull's outboard deck edge: the leading edge swept, the rudder's
  // hinge line raised on both faces, a fillet faring its root into the deck, TW-21 on both faces.
  const F = { fin: bin(), trim: bin() };
  const decals2 = bin();
  const span = FIN.high - FIN.low;
  const edgeAt = (y) => {
    const t = (y - FIN.low) / span;
    return { le: FIN.root[1] + (FIN.tip[1] - FIN.root[1]) * t, te: FIN.root[0] + (FIN.tip[0] - FIN.root[0]) * t, thick: FIN.thick * (1 - 0.45 * t) };
  };
  const finUV = ([, y, z]) => {
    const { le, te } = edgeAt(y);
    return [(le - z) / (le - te), (y - FIN.low) / span];
  };
  for (const side of [-1, 1]) {
    const x = side * FIN.x;
    const heights = [FIN.low, FIN.low + span * 0.35, FIN.low + span * 0.7, FIN.high];
    const pt = (y, which, face) => {
      const { le, te, thick } = edgeAt(y);
      if (which === 'nose') return [x, y, le + 0.06];
      return [x + face * thick / 2, y, which === 'le' ? le - 0.04 : te];
    };
    for (let r = 0; r < heights.length - 1; r += 1) {
      const [y0, y1] = [heights[r], heights[r + 1]];
      for (const face of [-1, 1]) {
        let corners = [pt(y0, 'le', face), pt(y0, 'te', face), pt(y1, 'te', face), pt(y1, 'le', face)];
        quad(F.fin, corners, [face, 0, 0], corners.map(finUV));
        corners = [pt(y0, 'nose', face), pt(y0, 'le', face), pt(y1, 'le', face), pt(y1, 'nose', face)];
        quad(F.fin, corners, [face, 0, 0.6], corners.map(finUV));
      }
      const corners = [pt(y0, 'te', -1), pt(y0, 'te', 1), pt(y1, 'te', 1), pt(y1, 'te', -1)];
      quad(F.fin, corners, [0, 0, -1], corners.map(finUV));
    }
    {
      const y = FIN.high;
      const corners = [pt(y, 'te', -1), pt(y, 'te', 1), pt(y, 'le', 1), pt(y, 'le', -1)];
      quad(F.fin, corners, [0, 1, 0], [[1, 1], [1, 1], [0, 1], [0, 1]]);
      quad(F.fin, [pt(y, 'le', -1), pt(y, 'le', 1), pt(y, 'nose', 1), pt(y, 'nose', -1)], [0, 1, 0], [[0, 1], [0, 1], [0, 1], [0, 1]]);
    }
    // The rudder's hinge line, raised a little on each face.
    for (const face of [-1, 1]) {
      const hinge = [FIN.low + span * 0.06, FIN.low + span * 0.8].map((y) => {
        const { le, te, thick } = edgeAt(y);
        return [x + face * (thick / 2 + 0.012), y, le + (te - le) * 0.7];
      });
      rod(F.trim, hinge[0], hinge[1], 0.016, 4);
      // The root's fillet, low along the root chord.
      const along = [FIN.root[0] - 0.05, -7.4, -6.2, FIN.root[1] + 0.25];
      const wide = face * side > 0 ? 0.1 : 0.2;
      for (let k = 0; k < along.length - 1; k += 1) {
        const at = (z, t) => {
          const taper = Math.min(1, (z - along[0]) / 0.5, (along[3] - z) / 0.6);
          const w = Math.max(0, taper) * wide;
          return t ? [x + face * (FIN.thick / 2 + w), ROOF, z] : [x + face * FIN.thick / 2, ROOF + Math.max(0.02, taper * 0.22), z];
        };
        const corners = [at(along[k], 0), at(along[k + 1], 0), at(along[k + 1], 1), at(along[k], 1)];
        quad(F.fin, corners, [face, 1, 0], corners.map(([, , z]) => [(FIN.root[1] - z) / (FIN.root[1] - FIN.root[0]), 0.01]));
      }
      const { le, te, thick } = edgeAt(6.5);
      decal(decals2, 'fin', [x + face * (thick / 2 + 0.014), 6.5, le + (te - le) * 0.33], [face, 0, 0], 1.05, 0.33);
    }
  }
  mesh(g, F.fin, look.fin, 'twinhull-fin');
  mesh(g, F.trim, look.trim, 'twinhull-fin-hinges');
  mesh(g, decals2, marks, 'twinhull-fin-markings');

  // The nav lamps: red to port (+x), green to starboard, white astern and at the stem heads.
  for (const at of NAV.port) nav(g, ...at, '#FF3B30');
  for (const at of NAV.starboard) nav(g, ...at, '#3BFF7A');
  for (const at of NAV.stern) nav(g, ...at, '#FFF4E0');
  // The stem-head lamps: a small bead on the mast with a glow of at most 0.35 m, so from the seat the
  // two do not fill the windscreen's lower corners (frame 04).
  for (const at of NAV.stem) {
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), basic('#FFF4E0', { fog: false }));
    bead.position.set(...at);
    g.add(bead);
    glow(g, '#FFF4E0', STEM_GLOW, ...at, 0.8);
  }

  ///////////////
  // The legs, in their wells
  ///////////////

  // Each leg in a group of its own (leg()), folding up into its well in the keel: the strut, its oleo
  // and the scissor link on it, a drag brace raked aft, an axle and paired wheels with their hubs; the
  // well's dark lining and coaming, and its two doors hinged at the well's long edges, standing open.
  const gearDoors = [];
  const doorPlate = new THREE.BoxGeometry(0.025, 0.3, GEAR.well[1] - 0.04);
  const doorPaint = std(COLOURS.boot, { rough: 0.6, metal: 0.2 });
  const doorInside = std('#B3B8B4', { rough: 0.6, metal: 0.2 });
  // BoxGeometry's faces run +x, -x, +y, -y, +z, -z; the face toward the leg is light, the rest the boot.
  const doorFaces = (s) => [s < 0 ? doorInside : doorPaint, s > 0 ? doorInside : doorPaint, doorPaint, doorPaint, doorPaint, doorPaint];
  for (const [x, z] of GEAR.legs) {
    const group = leg(g, [x, KEEL + 0.4, z]);
    const L = { strut: bin(), dark: bin(), chrome: bin(), hub: bin(), lamp: bin() };
    const [ww, wl] = GEAR.well;
    const R = 0.34;                                                                          // the tyres' radius: fat tyres, a sixth of the hull's depth under the keel
    const OLEO = R + 0.36;                                                                   // where the strut's cylinder ends and the chrome oleo runs out of it
    rod(L.strut, [x, KEEL + 0.02, z], [x, OLEO, z], 0.13, 10);
    disc(L.strut, [x, OLEO, z], [0, -1, 0], 0.15, 10);
    rod(L.chrome, [x, OLEO + 0.04, z], [x, R, z], 0.08, 10);
    rod(L.strut, [x, KEEL - 0.02, z - 0.75], [x, OLEO + 0.06, z - 0.04], 0.055, 6);           // the drag brace, raked aft up into the well
    rod(L.strut, [x - 0.12, KEEL - 0.02, z + 0.5], [x, OLEO + 0.2, z + 0.06], 0.035, 6);      // the side stay, forward
    block(L.strut, [x, OLEO - 0.04, z + 0.14], [[1, 0, 0], unit([0, 1, 0.6]), unit([0, -0.6, 1])], [0.03, 0.12, 0.022]);
    block(L.strut, [x, R + 0.12, z + 0.14], [[1, 0, 0], unit([0, 1, -0.6]), unit([0, 0.6, 1])], [0.03, 0.12, 0.022]);
    rod(L.dark, [x - 0.38, R, z], [x + 0.38, R, z], 0.045, 6);
    for (const s of [-1, 1]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.24, 16), look.tyre);
      wheel.position.set(x + s * 0.26, R, z);
      wheel.rotation.z = Math.PI / 2;
      wheel.castShadow = true;
      group.add(wheel);
      disc(L.hub, [x + s * 0.382, R, z], [s, 0, 0], 0.19, 12);
    }
    // The well: its lining a dark box up into the keel, a coaming round it, and a lamp fore and aft in
    // its roof so the open well and the leg in it read from the deck.
    block(L.dark, [x, KEEL - 0.015, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [ww / 2 + 0.03, 0.015, wl / 2 + 0.03], ['+v']);
    for (const dz of [-0.5, 0.5]) disc(L.lamp, [x, KEEL - 0.034, z + dz], [0, -1, 0], 0.08, 10);
    mesh(group, L.lamp, look.lamp, 'twinhull-well-lamp');
    const strut = mesh(group, L.strut, look.strut, 'twinhull-leg');
    if (strut) strut.castShadow = true;
    mesh(group, L.dark, look.trim, 'twinhull-leg-brace');
    mesh(group, L.chrome, look.chrome, 'twinhull-oleo');
    mesh(group, L.hub, look.strut, 'twinhull-hub');
    for (const s of [-1, 1]) {
      const hinge = new THREE.Group();
      hinge.position.set(x + s * (ww / 2), KEEL - 0.03, z);
      hinge.userData.side = s;
      const plate = new THREE.Mesh(doorPlate, doorFaces(s));
      plate.position.set(0, -0.15, 0);
      plate.name = 'twinhull-gear-door';
      hinge.add(plate);
      g.add(hinge);
      hinge.rotation.z = s * 0.16;
      gearDoors.push(hinge);
    }
  }
  parts.gearDoors = gearDoors;

  ///////////////
  // The lift nozzles
  ///////////////

  // In the keels: each a glowing face in a rim with vanes across it; the column it blows down onto the
  // deck; and on the deck, left there as she lifts (ground()), the haze it spreads.
  const liftHot = basic(LIFT, { opacity: 0, depthWrite: false });
  const columns = [];
  const hazes = [];
  const N = { rim: bin(), vane: bin() };
  const deck = ground(g);
  deck.name = 'twinhull-lift-haze';
  for (const side of [-1, 1]) {
    for (const nozzle of ENGINES.lift) {
      const [x, y, z] = [side * nozzle.at[0], nozzle.at[1] - 0.01, nozzle.at[2]];
      const face = new THREE.Mesh(new THREE.CircleGeometry(nozzle.r, 16), liftHot);
      face.position.set(x, y, z);
      face.rotation.x = Math.PI / 2;
      g.add(face);
      ring(N.rim, circle([x, y - 0.005, z], [1, 0, 0], [0, 0, 1], nozzle.r, 10), circle([x, y - 0.005, z], [1, 0, 0], [0, 0, 1], nozzle.r + 0.06, 10), [0, -1, 0]);
      for (const dz of [-0.14, 0.14]) {
        const w = Math.sqrt(Math.max(0, nozzle.r ** 2 - dz ** 2));
        block(N.vane, [x, y - 0.03, z + dz], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [w, 0.03, 0.012], ['+v']);
      }
      const blow = basic('#E8F4FF', { opacity: 0, additive: true, side: THREE.DoubleSide });
      blow.map = textures().column;
      const column = new THREE.Mesh(new THREE.CylinderGeometry(nozzle.r * 0.9, nozzle.r * 2.4, y, 16, 1, true), blow);
      column.position.set(x, y / 2, z);
      column.visible = false;
      g.add(column);
      columns.push(column);
      const haze = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), new THREE.MeshBasicMaterial({ map: textures().haze, color: '#EAF4FF', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      haze.rotation.x = -Math.PI / 2;
      haze.position.set(x, 0.03, z);
      haze.visible = false;
      haze.name = 'twinhull-haze';
      deck.add(haze);
      hazes.push(haze);
    }
  }
  mesh(g, N.rim, look.rim, 'twinhull-lift-rims');
  mesh(g, N.vane, look.trim, 'twinhull-lift-vanes');
  parts.lift = { hot: liftHot, columns, hazes };

  ///////////////
  // The airstair
  ///////////////

  // In the tunnel's roof, stowed: its treads (kit.airstair, the bay's too), and on its door the hinge's
  // knuckles, a gas strut each side from the well's wall to the door's skirt, and a lanyard (frame 21).
  // Self-lit as the tunnel is: under the bridge no lamp reaches the stair, and the room's treads past
  // the doorway are lit grey, so these match them and no lighting seam crosses the stair.
  parts.stair = airstair(g, {
    tread: basic('#A4A9AC'),
    riser: basic('#6F767B'),
    skirt: m.plate,
    rail: m.dark,
    nosing: std(COLOURS.placard, { rough: 0.6 }),
    hole: m.dark,
    lamp: basic('#FFD27A'),
    under: m.dark,
  }, 'stair');
  {
    const knuckles = bin();
    for (const kx of [-0.48, 0, 0.48]) rod(knuckles, [kx - 0.1, -0.055, 0], [kx + 0.1, -0.055, 0], 0.05, 8);
    mesh(parts.stair.upper, knuckles, look.chrome, 'twinhull-stair-knuckles');
    const theta = Math.atan2(STAIR.rise, STAIR.going);
    const ALONG = [0, -Math.sin(theta), Math.cos(theta)];               // down the slope, deployed, from the hinge
    const NORMAL = [0, Math.cos(theta), Math.sin(theta)];               // up off the slope
    const onDoor = (s, d, off) => [s, ALONG[1] * d + NORMAL[1] * off, ALONG[2] * d + NORMAL[2] * off];
    const strut = { barrel: std('#2E3236', { rough: 0.45, metal: 0.5 }), rod: look.chrome, lanyard: std('#C7A21F', { rough: 0.8 }) };
    parts.stair.links = [
      ...[-1, 1].map((s) => link(parts.stair.upper, onDoor(s * (STAIR.skirt + 0.04), 1.1, -0.12), [s * (STAIR.well - 0.03), MAIN - 0.06, STAIR.hinge[2] + 0.25], strut, 'strut')),
      link(parts.stair.upper, onDoor(STAIR.skirt + 0.035, 0.55, -0.05), [STAIR.well - 0.03, MAIN - 0.05, STAIR.hinge[2] + 0.7], strut, 'lanyard'),
    ];
  }
  doors(parts, 0);
  burn(parts, IDLE);
  thrust(parts, 0);
  return parts;
}

// A painted band along a hull's flank, `y0` to `y1` up its side in the section's own heights (as at
// k = 1, amidships), from z0 to z1, standing just proud of the skin; on the outboard face (`out` 1)
// or the inboard one (-1).
function band(into, cx, out, y0, y1, z0, z1) {
  const zs = [z0, ...RINGS.filter((z) => z > z0 && z < z1), z1];
  const side = out * Math.sign(cx);
  const at = (z, y) => {
    const { k, low } = hullAt(z);
    const h = low + ((y - KEEL) * (ROOF - low)) / (ROOF - KEEL);
    return [cx + side * (1.415 * k + 0.012), h, z];
  };
  for (let i = 0; i < zs.length - 1; i += 1) {
    const [za, zb] = [zs[i], zs[i + 1]];
    quad(into, [at(za, y0), at(zb, y0), at(zb, y1), at(za, y1)], [side, 0, 0]);
  }
}

// The tunnel's cross-beams, every 1.5 m from the bridge's aft face to under the foredeck.
const BEAMS = [-6.0, -4.5, -3.0, -1.5, 0.0, 1.5, 3.0, 4.5, 6.0];

// Where the pilot sits, for the view from the pod before anyone is inside.
export const SEAT = { eye: HELM.eye, look: HELM.look, light: { color: '#E8F1FF', intensity: 1.0 } };
