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
import { ground } from '../stock.js';
import { read, hull, legs } from '../hullglb.js';
import { HULL, BRIDGE, CANOPY, ENGINES, FIN, NAV, STAIR, KEEL, MAIN, ROOF, POD, HAUNCH, BELLY, HELM, LAYOUT, hullAt, tunnelY } from './plan.js';
import { COLOURS, FACE, bin, quad, block, rod, disc, mesh, rail, airstair, lowerStair, clamp, ease, hash, unit, painted, treadPlate } from './kit.js';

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
// staggered between them, weld beads, patched panels, fasteners along the deck edge, rain streaks
// down from the seams, scuffs at the stem, soot round the lift nozzles and the drives, grime in the
// tunnel. The louvred vents, access panels, oval cut-out and fairleads are the model's own.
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

// Light the drives: `level` 0 cold to 1 full burn, and a `flare` as the burn kicks in.
export function burn(parts, level, flare = 0) {
  const d = parts?.drive;
  if (!d) return;
  const k = clamp(level);
  d.hot.color.set('#3A2814').lerp(d.white, Math.min(1, 0.15 + k));
  d.hot.opacity = 0.15 + 0.85 * k;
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

// The model's bytes, read once as the module loads.
const BYTES = await read(new URL('./hull.glb', import.meta.url));

// The names the rest of the ship and its tests know the model's meshes by, by paint.
const MESH_NAME = { tunnel: 'twinhull-tunnel', inner: 'twinhull-inner', lamp_strip: 'twinhull-strip', lamp_belly: 'twinhull-lamp', trim: 'twinhull-trim', window: 'twinhull-window', wellwall: 'twinhull-well-wall', glass: 'twinhull-canopy', pin: 'twinhull-pinstripe' };

// A fin's leading and trailing edges and its thickness at height y, and where a point of it falls on
// the fin's sheet: along its chord and up its span.
const SPAN = FIN.high - FIN.low;
function edgeAt(y) {
  const t = (y - FIN.low) / SPAN;
  return { le: FIN.root[1] + (FIN.tip[1] - FIN.root[1]) * t, te: FIN.root[0] + (FIN.tip[0] - FIN.root[0]) * t, thick: FIN.thick * (1 - 0.45 * t) };
}
const finUV = ([, y, z]) => {
  const { le, te } = edgeAt(Math.max(FIN.low, Math.min(FIN.high, y)));
  return [(le - z) / (le - te), (y - FIN.low) / SPAN];
};
const podUV = ([x, y, z]) => [(z + 2.1) / 8.7, 0.5 - Math.atan2(x, y - ROOF) / Math.PI];

// Where each painted sheet falls on a point p of the model, in the ship's coordinates, its normal n.
// The boot wears the flank sheet's outboard half on its outboard face and the inboard half inside.
const endOn = (p, n) => Math.abs(n[2]) > 0.7;     // a face looking fore or aft: the bridge's faces, the nosings
const across = ([x, y]) => [0, y, x];               // such a face laid by x for z, so no texel smears along it
const SHEET_UV = {
  flank: (p, n) => flankUV(endOn(p, n) ? across(p) : p, false),
  boot: (p, n) => flankUV(endOn(p, n) ? across(p) : p, Math.abs(p[0]) > 0.5 && n[0] * Math.sign(p[0]) < 0),
  inner: (p, n) => flankUV(endOn(p, n) ? across(p) : p, true),
  deck: (p) => deckUV(p),
  tunnel: (p) => tunnelUV(p),
  pod: (p) => podUV(p),
  fin: (p) => finUV(p),
};

// Lays a sheet's mapping on a mesh of the model by its vertices' places in the ship (the glb's own
// uv is in metres). The geometry is shared by every copy of the model and the mapping depends on
// nothing else, so laying it twice gives the same.
function sheetMapped(mesh, toShip, uvOf) {
  const geometry = mesh.geometry;
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const turn = new THREE.Matrix3().getNormalMatrix(toShip);
  const [p, n] = [new THREE.Vector3(), new THREE.Vector3()];
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i += 1) {
    p.fromBufferAttribute(position, i).applyMatrix4(toShip);
    if (normal) n.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize();
    const [u, v] = uvOf(p.toArray(), n.toArray());
    uv[i * 2] = u;
    uv[i * 2 + 1] = v;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// Drops the pod's lining under its roof aft of the canopy: the faces looking in toward the pod's
// middle line, above 7 m. The room (cockpit.js) draws its own ceiling there, and the lining hung
// within reach of the eye. Shared geometry, so the filter is idempotent.
function unlined(mesh, toShip) {
  const geometry = mesh.geometry;
  const position = geometry.attributes.position;
  const index = geometry.index ? Array.from(geometry.index.array) : [...Array(position.count).keys()];
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const kept = [];
  for (let t = 0; t < index.length; t += 3) {
    for (let k = 0; k < 3; k += 1) v[k].fromBufferAttribute(position, index[t + k]).applyMatrix4(toShip);
    const c = v[0].clone().add(v[1]).add(v[2]).divideScalar(3);
    const n = new THREE.Vector3().subVectors(v[1], v[0]).cross(new THREE.Vector3().subVectors(v[2], v[0]));
    const inward = n.x * c.x + n.y * (c.y - ROOF) < 0;
    if (!(inward && c.y > 7.0 && c.z < 0)) kept.push(index[t], index[t + 1], index[t + 2]);
  }
  if (kept.length !== index.length) geometry.setIndex(kept);
}

// The plating (hullglb.js, "Plating"): painted sheets, joined where the painted skins draw their
// seams, so a drawn seam is a cut one. The flanks' and the pod's from the side, [z, y]; the decks'
// from above, [x, z].
const BUTT = 1.5;                                   // metres between two butts, as the painters draw them
function sheetRows(a, rows, butts) {
  const [sheets, lines] = [[], []];
  rows.slice(0, -1).forEach((y0, b) => {
    const y1 = rows[b + 1];
    const cuts = [a[0], ...butts(b).filter((z) => z > a[0] + 0.05 && z < a[1] - 0.05), a[1]];
    cuts.slice(0, -1).forEach((z0, i) => {
      sheets.push({ k: b * 31 + i * 7 + 3, points: [[z0, y0], [cuts[i + 1], y0], [cuts[i + 1], y1], [z0, y1]] });
      if (i) lines.push([[z0, y0], [z0, y1]]);
    });
    if (b) lines.push([[a[0], y0], [a[1], y0]]);
  });
  return { a, b: [rows[0], rows.at(-1)], sheets, lines };
}
const every = (from, count) => Array.from({ length: count }, (_, i) => from + i * BUTT);
const FLANK_SHEETS = sheetRows([-8.3, 9.3], [0.6, BOOT, ...SEAMS, 5.6], (b) => every(-8.3 - 0.55 * Math.max(0, b - 1), 13));
const POD_SHEETS = sheetRows([-2.1, 6.6], [5.4, 7.7], () => [-1.6, -0.55, 0.8, 1.9]);
const DECK_SHEETS = sheetRows([-5.4, 5.4], [-8.4, ...every(-8.2, 12), 9.4], () => [-3.8, -1.2, 0, 1.2, 3.8]);
const COWLS = [-1, 1].flatMap((side) => [ENGINES.hull, ENGINES.bridge].map(({ at, r }) => [side * at[0], at[1], r]));

export function build(g, m) {
  const T = textures();
  // The painted sheets, each times the shade Blender baked onto the model's vertices.
  const shaded = (material) => {
    material.vertexColors = true;
    return material;
  };
  const look = {
    flank: shaded(mapped(T.flank, { rough: 0.55, metal: 0.14 })),
    deck: shaded(mapped(T.deck, { rough: 0.75, metal: 0.1 })),
    tunnel: shaded(mapped(T.tunnel, { rough: 0.7, metal: 0.15, self: 0.55 })),
    inner: shaded(mapped(T.flank, { rough: 0.55, metal: 0.14, self: 0.5 })),
    pod: shaded(mapped(T.pod, { rough: 0.5, metal: 0.12 })),
    fin: shaded(mapped(T.fin, { rough: 0.55, metal: 0.12 })),
    proxy: std('#3A424A', { rough: 0.55, metal: 0.2 }),
    seat: std('#2F4A73', { rough: 0.7, metal: 0.05 }),
    chrome: std('#C4C9CE', { rough: 0.28, metal: 0.75 }),
  };
  const marks = std('#FFFFFF', { rough: 0.6, metal: 0.05, flat: false });
  marks.map = T.atlas;
  marks.transparent = true;
  marks.depthWrite = false;
  marks.polygonOffset = true;
  marks.polygonOffsetFactor = -2;
  marks.polygonOffsetUnits = -4;

  ///////////////
  // The hull, as Blender models it
  ///////////////

  // Each paint of the model by the name measures.py gives it, in today's colours.
  const seam = new THREE.Color(COLOURS.hull).multiplyScalar(0.6);
  const lit = (color) => basic(color);
  // hull() asks for each mesh's paint by name in the order it walks the model's meshes (after asking
  // for `other`), so the names it asks for, in order, are the meshes' own.
  const asked = [];
  const named = (paints) => new Proxy(paints, {
    get(target, key) {
      if (key !== 'other' && typeof key === 'string') asked.push(key);
      return target[key];
    },
  });
  const plated = (plain, more) => ({ plain, plated: { finish: 'painted', ...more } });
  const made = hull(g, BYTES, named({
    flank: plated(look.flank, { map: T.flank, layout: FLANK_SHEETS, from: 'side' }),
    boot: plated(look.flank, { map: T.flank, layout: FLANK_SHEETS, from: 'side', nodes: ['body'] }),
    inner: plated(look.inner, { map: T.flank, layout: FLANK_SHEETS, from: 'side' }),
    deck: plated(look.deck, { map: T.deck, layout: DECK_SHEETS }),
    tunnel: look.tunnel,
    pod: plated(look.pod, { map: T.pod, layout: POD_SHEETS, from: 'side' }),
    fin: plated(look.fin, { map: T.fin, layout: false }),
    stripe: m.accent,
    pin: std(COLOURS.stripeDark, { rough: 0.5 }),
    cowl: plated(m.plate, { sheet: 0.7, from: 'round', about: COWLS }),
    door: std(COLOURS.hull, { rough: 0.5, metal: 0.15 }),
    seam: { color: '#' + seam.getHexString(), rough: 0.7, metal: 0 },
    glare: std(COLOURS.glare, { rough: 0.55, metal: 0.2 }),
    glass: basic('#CFE9FF', { opacity: 0.16, depthWrite: false }),
    window: std('#0C141C', { rough: 0.12, metal: 0.1 }),
    rim: std('#9AA0A5', { rough: 0.45, metal: 0.3 }),
    frame: std('#3C4248', { rough: 0.45, metal: 0.4 }),
    trim: std('#4A5057', { rough: 0.5, metal: 0.45 }),
    lining: std('#3A4046', { rough: 0.8, metal: 0.1 }),
    carpet: std('#2F4466', { rough: 0.9, metal: 0 }),
    wellwall: lit('#7E858B'),
    bezel: std('#202428', { rough: 0.5, metal: 0.4 }),
    petal: std('#6B655D', { rough: 0.38, metal: 0.65 }),
    shroud: std('#26221E', { rough: 0.6, metal: 0.4 }),
    shield: std('#5C5954', { rough: 0.65, metal: 0.3 }),
    chrome: look.chrome,
    strut: std('#D8DBD6', { rough: 0.45, metal: 0.2 }),
    tyre: std('#2B2F33', { rough: 0.85, metal: 0 }),
    gearbay: std('#B3B8B4', { rough: 0.6, metal: 0.2 }),
    yellow: std(COLOURS.placard, { rough: 0.6, metal: 0.05 }),
    tread: painted(treadPlate, [128, 128], { rough: 0.8, metal: 0.3, metre: true }),
    rail: std('#9EA4A8', { rough: 0.4, metal: 0.55 }),
    lamp_belly: lit('#FFE7B8'),
    lamp_strip: lit('#CFE4EA'),
  }), { plating: { budget: 34 } });                 // over the usual 20: 27 of it is the painted skins the ship has always had, the rest their joints and shine
  g.updateMatrixWorld(true);
  const fromWorld = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const skins = [];
  let at = 0;
  made.root.traverse((child) => {
    if (!child.isMesh) return;
    const paint = asked[at];
    at += 1;
    child.name = MESH_NAME[paint] ?? 'twinhull-' + paint;
    child.userData.paint = paint;
    if (paint === 'pod') unlined(child, new THREE.Matrix4().multiplyMatrices(fromWorld, child.matrixWorld));
    if (SHEET_UV[paint]) sheetMapped(child, new THREE.Matrix4().multiplyMatrices(fromWorld, child.matrixWorld), SHEET_UV[paint]);
    if (['flank', 'boot', 'inner', 'pod', 'fin', 'door', 'stripe', 'pin', 'deck'].includes(paint)) skins.push(child);
  });

  // A point on the model's skin: the first skin a ray from `from` along `dir` meets, `lift` back
  // off it toward where the ray came from; `or` where it meets none.
  const caster = new THREE.Raycaster();
  const onSkin = (from, dir, lift, or) => {
    caster.set(new THREE.Vector3(...from), new THREE.Vector3(...dir).normalize());
    const hit = caster.intersectObjects(skins, false)[0];
    if (!hit) return or;
    return hit.point.addScaledVector(caster.ray.direction, -lift).toArray();
  };
  // How far the skin stands off a hull's middle line at z and y, on its outboard (out 1) or inboard
  // (-1) face, as the model has it.
  const skinHalf = (cx, out, z, y) => {
    const s = Math.sign(cx) * out;
    const from = out > 0 ? [cx + s * 3.2, y, z] : [cx + s * 3.4, y, z];
    const point = onSkin(from, [-s, 0, 0], 0, null);
    return point ? Math.abs(point[0] - cx) : halfAt(z, y);
  };

  ///////////////
  // The livery, laid on the model's skin
  ///////////////

  const decals = bin();
  // One marking laid along a hull's flank, following its skin: hull `cx`, on the face looking toward
  // `look` (1 to +x, -1 to -x), its middle at z and y, w long by h high.
  const flankDecal = (cell, cx, look, z, y, w, h, strips = 8) => {
    const [x, py, cw, ch] = CELL[cell];
    const [u0, u1, v0, v1] = [x / ATLAS[0], (x + cw) / ATLAS[0], 1 - (py + ch) / ATLAS[1], 1 - py / ATLAS[1]];
    const out = Math.sign(cx * look) || look;      // 1 outboard, -1 inboard
    const point = (zz, yy) => [cx + out * Math.sign(cx) * (skinHalf(cx, out, zz, yy) + 0.014), yy, zz];
    // Seen from outside the face, its left is toward +z when it looks to +x.
    const left = look > 0 ? z + w / 2 : z - w / 2;
    const right = look > 0 ? z - w / 2 : z + w / 2;
    for (let i = 0; i < strips; i += 1) {
      const [za, zb] = [left + ((right - left) * i) / strips, left + ((right - left) * (i + 1)) / strips];
      const [ua, ub] = [u0 + ((u1 - u0) * i) / strips, u0 + ((u1 - u0) * (i + 1)) / strips];
      quad(decals, [point(za, y - h / 2), point(zb, y - h / 2), point(zb, y + h / 2), point(za, y + h / 2)], [look, 0, 0], [[ua, v0], [ub, v0], [ub, v1], [ua, v1]]);
    }
  };
  // TW-21 on each bow, outboard and inboard over the foredeck; TWINHULL along each upper flank; the
  // operator's emblem astern; ACCESS - STERN DRIVE on each transom.
  for (const cx of [-HULL.x, HULL.x]) {
    const side = Math.sign(cx);
    flankDecal('number', cx, side, 6.9, 4.55, 2.0, 0.67);
    flankDecal('number', cx, -side, 6.05, 3.9, 1.65, 0.55);
    flankDecal('name', cx, side, -1.0, 4.88, 4.4, 0.55, 4);
    const ez = -6.95;
    decal(decals, 'emblem', [cx + side * (skinHalf(cx, 1, ez, 4.3) + 0.016), 4.3, ez], [side, 0, 0], 0.8, 0.8);
    const sy = 4.77;
    decal(decals, 'access', onSkin([cx, sy, HULL.stern - 1.5], [0, 0, 1], 0.016, [cx, sy, HULL.stern - 0.016]), [0, 0, -1], 0.75, 0.15);
  }
  // The emblem on the bridge's front face over the foredeck.
  decal(decals, 'emblem', onSkin([0, 4.2, BRIDGE.fore + 1.0], [0, 0, -1], 0.012, [0, 4.2, BRIDGE.fore + 0.012]), [0, 0, 1], 1.15, 1.15);
  // TWINHULL down each flank of the pod, under its round windows.
  for (const s of [-1, 1]) decal(decals, 'pod', onSkin([s * 3.0, 6.02, 0.25], [-s, 0, 0], 0.014, [s * 1.612, 6.02, 0.25]), [s, 0, 0], 2.2, 0.31);
  // The RESCUE placard aft of the round side hatch on the starboard flank.
  {
    const [, y, z] = LAYOUT.sideHatch.at;
    const pz = z - 1.25;
    decal(decals, 'placard', [-HULL.x - skinHalf(-HULL.x, 1, pz, y + 0.05) - 0.016, y + 0.05, pz], [-1, 0, 0], 0.62, 0.31);
  }
  // TW-21 on both faces of each fin, a third back along its chord.
  for (const side of [-1, 1]) {
    const x = side * FIN.x;
    const { le, te, thick } = edgeAt(6.5);
    const fz = le + (te - le) * 0.33;
    for (const face of [-1, 1]) decal(decals, 'fin', onSkin([x + face * 1.0, 6.5, fz], [-face, 0, 0], 0.014, [x + face * (thick / 2 + 0.014), 6.5, fz]), [face, 0, 0], 1.05, 0.33);
  }

  // What the crew pod holds, seen from outside through the canopy (frames 15, 25, 27, 28): low proxies
  // of the pilot's seat (pan, back, headrest), the body of the panel under its glare shield and the
  // pedestal (no slab for the shield's top: cockpit.js's plate faces away from the helm eye, see the
  // test). Each is inscribed inside the same object cockpit.js builds at the same LAYOUT place, so
  // from inside the room's own opaque seat, panel and shield stand in front of it and the window pass
  // never shows it (twinhull.test.mjs casts rays from the helm at every corner). 300 triangles at most.
  const B = { seat: bin(), proxy: bin() };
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
  for (const [name, into] of Object.entries(B)) mesh(g, into, look[name], `twinhull-${name}`);
  mesh(g, decals, marks, 'twinhull-markings');

  ///////////////
  // The drives' glow
  ///////////////

  // In each of the model's four nozzles, clear of its mouth: the glowing disc and halo the burn turns
  // up, the hull pair's and then the bridge pair's on each side.
  const hot = basic(BURN, { opacity: 0.4, depthWrite: false });
  const halos = [];
  for (const side of [-1, 1]) {
    for (const e of [ENGINES.hull, ENGINES.bridge]) {
      const [x, y, z] = [side * e.at[0], e.at[1], e.at[2]];
      const face = new THREE.Mesh(new THREE.CircleGeometry(e.r * 0.5, 24), hot);
      face.position.set(x, y, z + e.r * 0.6);      // down at the throat, so the bell's liner shows
      face.rotation.y = Math.PI;
      g.add(face);
      const halo = glow(g, BURN, e.r * 5, x, y, z - 0.4, 0.8);
      halo.userData.size = e.r * 5;
      halos.push(halo);
    }
  }
  const parts = { drive: { hot, halos, white: new THREE.Color('#FFF6E4') } };

  // The nav lamps in the model's housings: red to port (+x), green to starboard, white astern and at
  // the stem heads.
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
  // The legs and their wells' doors
  ///////////////

  // Each leg folds up into its well in the keel (leg()); the doors hang on hinge groups at their
  // pivots, the model's own nodes built 0.16 open, so idle() turns the group as it turned today's.
  legs(made, Object.fromEntries(['pf', 'pa', 'sf', 'sa'].map((k) => {
    const node = made.nodes['gear_' + k];
    return ['gear_' + k, [node.position.x, KEEL + 0.4, node.position.z]];
  })));
  const gearDoors = [];
  for (const k of ['pf', 'pa', 'sf', 'sa']) {
    for (const [end, s] of [['b', -1], ['a', 1]]) {
      const node = made.nodes['door_' + k + '_' + end];
      const hinge = new THREE.Group();
      hinge.position.copy(node.position);
      hinge.userData.side = s;
      const rest = new THREE.Group();
      rest.rotation.z = -s * 0.16;                  // the model hangs it open already
      node.parent.add(hinge);
      hinge.add(rest);
      rest.add(node);
      node.position.set(0, 0, 0);
      hinge.rotation.z = s * 0.16;
      gearDoors.push(hinge);
    }
  }
  parts.gearDoors = gearDoors;

  ///////////////
  // The lift nozzles
  ///////////////

  // In the model's rims in the keels: each a glowing face, the column it blows down onto the deck,
  // and on the deck, left there as she lifts (ground()), the haze it spreads.
  const liftHot = basic(LIFT, { opacity: 0, depthWrite: false });
  const columns = [];
  const hazes = [];
  const deck = ground(g);
  deck.name = 'twinhull-lift-haze';
  for (const side of [-1, 1]) {
    for (const nozzle of ENGINES.lift) {
      const [x, y, z] = [side * nozzle.at[0], nozzle.at[1] - 0.01, nozzle.at[2]];
      const face = new THREE.Mesh(new THREE.CircleGeometry(nozzle.r, 24), liftHot);
      face.position.set(x, y, z);
      face.rotation.x = Math.PI / 2;
      g.add(face);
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

// Where the pilot sits, for the view from the pod before anyone is inside.
export const SEAT = { eye: HELM.eye, look: HELM.look, light: { color: '#E8F1FF', intensity: 1.0 } };
