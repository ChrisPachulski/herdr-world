// Crew berths in the outboard pods and a treatment room around the port side of the hold.
// The dorms share a mirrored shell. The med bay's outside curve follows the port passage
// clearance. Both footlockers and the treatment couch's kolto are worked from the aisle.
import { THREE, std, basic, canvasTex, glow, text, fitFont } from '../../../storyboard/rig.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, SERVICE_PASSAGES } from './plan.js';
import { INSIDE, LAMPS, DISPLAY, FACE, bin, quad, block, cube, rod, mesh, meshes, hitBox, painted, hash, wallPanel, surfaces, ringDoor, ringCut, blink, unit } from './kit.js';

const TAU = Math.PI * 2;
const P = Math.PI;
const D = P / 180;
const smooth = (p) => p * p * (3 - 2 * p);
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const UP = [0, 1, 0];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

const { dorms, medbay: MED, lamps: LAMP } = LAYOUT;
export const DOORWAYS = PLAN_DOORWAYS.quarters;
const SPAN = Object.fromEntries(DOORWAYS.map((doorway) => [doorway.id, doorway.span]));

///////////////
// The port dorm; the starboard one is its mirror in x
///////////////

const DX = dorms.port.x;
const DZ = [dorms.port.z[0], dorms.port.z[1] + 1.0];
const [HIGH, LOW] = dorms.roof;
const roof = (x) => HIGH + ((LOW - HIGH) * (x - DX[0])) / (DX[1] - DX[0]);
const BUNK = { ...dorms.bunks, z: [1.34, 2.88, 4.42], wide: 1.2 };
const BX = BUNK.x[0];
const BEAMS = [0.81, 2.11, 3.65, 5.19];
const PANEL = { y: 1.23, high: 0.51, wide: 1.04 };
const LOCKERS = [2.02, 3.28, 4.54];
const CHEST = { at: [6.85, DZ[1] - 0.34], half: [0.3, 0.17], high: 0.36 };
const CIRCLES = { z: 1.86, y: 1.48, size: 0.64 };
const LID = 100 * D;
const LID_SECONDS = 1.1;
const DORM_LIGHT = { color: '#C5DFF1', power: 4.5, reach: 7.2, decay: 1.3 };

///////////////
// The med bay
///////////////

// A ring round the hold's middle; the doorway's wall is the aft corridor's, at the door's x. The
// turret access widens the corridor to x 1.25 from z -5.0 aft, so the bay's aft end steps out round
// it: the doorway's frame is cut off at the door's aft jamb (STEP), and past it the bay ends at
// END_X.
const [MX, MZ] = MED.at;
const R0 = MED.r0 - 0.19;
const MROOF = MED.roof;
const FACE_X = MED.door[0] + 0.16;                  // the doorway frame's collar, the bay's side
const STEP = MED.door[2] - SPAN['d-medbay'][0] / 2; // the door's aft jamb, z
const STEP_X = MED.door[0] + 0.26;                  // where the step's wall starts, past the frame's ring
const END_X = LAYOUT.aft.access.half + 0.02;        // the bay's aft end, past the turret access
const FORE = MED.door[2] + 0.67;                    // the frame stops short of the hold's aft doorway
const A0 = MED.a0;                                  // the forward end wall
const AI = P - Math.asin(FACE_X / R0);              // where the inner wall meets the doorway's wall
const AB = 149 * D;                                 // where the bench ends, clear of the way in from the door
const SEG = 40;                                     // facets along the curve
const pol = (b, r, y = 0) => [MX + r * Math.sin(b), y, MZ + r * Math.cos(b)];
const outward = (b) => [Math.sin(b), 0, Math.cos(b)];
const along = (b) => [Math.cos(b), 0, -Math.sin(b)];  // toward a higher bearing
const passage = SERVICE_PASSAGES.cargo;
const passageRuns = passage.points.slice(1).map(([x, z], i) => {
  const [x0, z0] = passage.points[i];
  return { x0, z0, dx: x - x0, dz: z - z0 };
});

// Keep the inside face of the wall a hand's breadth clear of the passage envelope.
function outerRadius(bearing) {
  let lo = R0;
  let hi = MED.r1 + 0.3;
  for (let i = 0; i < 12; i += 1) {
    const mid = (lo + hi) / 2;
    const [x, , z] = pol(bearing, mid);
    const clear = passageRuns.every(({ x0, z0, dx, dz }) => {
      const t = clamp(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz), 0, 1);
      return Math.hypot(x - x0 - t * dx, z - z0 - t * dz) >= passage.width / 2 + 0.09;
    });
    if (clear) lo = mid;
    else hi = mid;
  }
  return lo;
}

function outerEnd() {
  let lo = MED.a1;
  let hi = P;
  for (let i = 0; i < 16; i += 1) {
    const mid = (lo + hi) / 2;
    if (pol(mid, outerRadius(mid))[0] > END_X) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

const AO = outerEnd();
const SEAT = { front: 0.43, plinth: 0.48, top: 0.53, back: 0.80 };
const FROST = { y: 1.48, high: 0.7, wide: 0.76 };
const CONSOLE_B = 131 * D;
const CONSOLE = { y: 1.13, high: 0.34, wide: 0.83, out: 0.12 };
// The bed: from the forward end wall at radius r, straight along the wall's normal, in two sections.
const BED = { r: 4.12, long: 1.73, wide: 0.63, top: 0.76, thick: 0.10 };
const BED_END = A0 + Math.atan2(BED.long, BED.r);   // the bearing of its free end
const KOLTO_SECONDS = 2.4;
const KOLTO_LIGHT = [0.2, 1.2];                     // the kolto's green light, down and up
const BAY_LIGHT = { color: '#DCE8F2', power: 3.6, reach: 5.9, decay: 1.3 };

///////////////
// The areas, with the furniture's blocks
///////////////

const MARGIN = 0.15;
const BED_BLOCK = {
  at: [pol(A0, BED.r)[0] + along(A0)[0] * BED.long / 2, pol(A0, BED.r)[2] + along(A0)[2] * BED.long / 2],
  half: [BED.wide / 2 + MARGIN, BED.long / 2 + MARGIN], turn: A0 - P / 2,
};
// The turret access's forward wall (aft.js) crosses the doorway's aft jamb at z -5.0: the feet keep
// 0.2 m off it, and the way through stays 0.75 m wide.
const ACCESS_FORE = LAYOUT.aft.access.z[1];
const JAMB = [STEP - 0.1, ACCESS_FORE + 0.2];       // the block's aft and forward edges, z
const JAMB_BLOCK = { at: [MED.door[0] + 0.2, (JAMB[0] + JAMB[1]) / 2], half: [0.5, (JAMB[1] - JAMB[0]) / 2] };
// The bed's anchor: at its free end, looking along it to the wall.
const BED_STAND = pol(BED_END + 0.32 / BED.r, BED.r + 0.1);
const BED_LOOK = Math.atan2(along(A0)[0], along(A0)[2]);

function dormArea(area, side) {
  const [floor, threshold] = area.shapes;
  const added = DZ[1] - dorms.port.z[1];
  return {
    ...area,
    shapes: [{ ...floor, at: [floor.at[0], floor.at[1] + added / 2], half: [floor.half[0], floor.half[1] + added / 2] }, threshold],
    blocks: [
      { at: [side * (BX + DX[1]) / 2, (DZ[0] + DZ[1]) / 2], half: [(DX[1] - BX) / 2 + MARGIN, (DZ[1] - DZ[0]) / 2] },
      { at: [side * CHEST.at[0], CHEST.at[1]], half: CHEST.half.map((half) => half + MARGIN) },
    ],
  };
}

function bayFloor({ a0, a1 }) {
  const steps = 18;
  const bearings = Array.from({ length: steps + 1 }, (_, i) => a0 + ((a1 - a0) * i) / steps);
  const flat = ([x, , z]) => [x, z];
  // The deeper floor is forward of the door. At the aft end the existing hold collar
  // and cargo bulkhead project into the shell, so keep the walking lane inside both.
  const aft = (a) => clamp((a - 138 * D) / (12 * D), 0, 1);
  const holdWall = (a) => 0.22 * clamp((141 * D - a) / (16 * D), 0, 1);
  const inner = bearings.map((a) => flat(pol(a, R0 + MARGIN + 0.035 + 0.32 * aft(a) + holdWall(a))));
  const outer = bearings.map((a) => flat(pol(a, Math.min(outerRadius(a) - MARGIN - SEAT.plinth, 5.28 - 0.48 * aft(a)))));
  return { kind: 'poly', points: [...inner, ...outer.reverse()], y: 0 };
}

export const AREAS = PLAN_AREAS.quarters.map((area) => {
  if (area.id === 'portdorm') return dormArea(area, 1);
  if (area.id === 'stbddorm') return dormArea(area, -1);
  if (area.id === 'medbay') {
    const [arc, threshold] = area.shapes;
    return { ...area, shapes: [bayFloor(arc), threshold], blocks: [BED_BLOCK, JAMB_BLOCK], anchors: { ...area.anchors, bed: { at: BED_STAND, facing: BED_LOOK } } };
  }
  return area;
});

///////////////
// Plates
///////////////

// One triangle, turned to face `facing`.
function tri(into, a, b, c, facing) {
  quad(into, [a, b, c, c], facing);
  into.position.splice(-9);
  into.normal.splice(-9);
  into.uv.splice(-6);
}

// A flat card of w by h metres about `c`, its face toward `n`, upright; uvs 0..1 from its lower
// left as seen from the front.
function card(into, c, n, w, h) {
  const right = unit(cross(n.map((v) => -v), UP));
  const up = unit(cross(right, n.map((v) => -v)));
  leaning(into, c, right, up, w, h);
}

// A card on a face that leans: its right and up given, its face toward right x up.
function leaning(into, c, right, up, w, h) {
  const at = (i, j) => add(add(c, right, (i * w) / 2), up, (j * h) / 2);
  quad(into, [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], cross(right, up));
}

// A convex polygon of { p, uv } cut by planes: keep(p) is the signed distance in, kept where >= 0.
function cut(points, planes) {
  let poly = points;
  for (const keep of planes) {
    const next = [];
    for (let k = 0; k < poly.length; k += 1) {
      const [a, b] = [poly[k], poly[(k + 1) % poly.length]];
      const [fa, fb] = [keep(a.p), keep(b.p)];
      if (fa >= 0) next.push(a);
      if ((fa >= 0) !== (fb >= 0)) {
        const t = fa / (fa - fb);
        next.push({ p: a.p.map((v, i) => v + (b.p[i] - v) * t), uv: a.uv.map((v, i) => v + (b.uv[i] - v) * t) });
      }
    }
    poly = next;
    if (poly.length < 3) return [];
  }
  return poly;
}

// Every triangle of `from` cut by the planes, into `into`, its normals kept.
function cutHeap(from, into, planes) {
  for (let i = 0; i < from.position.length / 9; i += 1) {
    const corners = [0, 1, 2].map((k) => ({ p: from.position.slice(i * 9 + k * 3, i * 9 + k * 3 + 3), uv: from.uv.slice(i * 6 + k * 2, i * 6 + k * 2 + 2) }));
    const n = from.normal.slice(i * 9, i * 9 + 3);
    const poly = cut(corners, planes);
    for (let k = 1; k < poly.length - 1; k += 1) {
      for (const v of [poly[0], poly[k], poly[k + 1]]) {
        into.position.push(...v.p);
        into.normal.push(...n);
        into.uv.push(...v.uv);
      }
    }
  }
}

// A flat polygon cut by planes, laid into `into` facing `facing`.
function cutPlate(into, points, facing, planes) {
  const poly = cut(points.map((p) => ({ p, uv: [0, 0] })), planes);
  for (let k = 1; k < poly.length - 1; k += 1) tri(into, poly[0].p, poly[k].p, poly[k + 1].p, facing);
}

// A heap mirrored in x: every point and normal turned over, each triangle wound back.
function mirrored(from) {
  const into = bin();
  for (let i = 0; i < from.position.length / 9; i += 1) {
    for (const k of [0, 2, 1]) {
      const [x, y, z] = from.position.slice(i * 9 + k * 3, i * 9 + k * 3 + 3);
      const [nx, ny, nz] = from.normal.slice(i * 9 + k * 3, i * 9 + k * 3 + 3);
      into.position.push(-x, y, z);
      into.normal.push(-nx, ny, nz);
      into.uv.push(...from.uv.slice(i * 6 + k * 2, i * 6 + k * 2 + 2));
    }
  }
  return into;
}

///////////////
// Painters
///////////////

// Smoked louvers let the berth light through in two rows.
function palePanel(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#152431');
  g.addColorStop(0.52, '#365263');
  g.addColorStop(1, '#192730');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  for (const y of [0.15, 0.56]) {
    for (let i = 0; i < 22; i += 1) {
      const x = (0.068 + 0.0395 * i) * w;
      pen.fillStyle = '#567F99';
      pen.fillRect(x - 1, h * (y - 0.01), w * 0.027, h * 0.3);
      pen.fillStyle = i % 6 === 0 ? '#89ACC2' : '#C3DAE7';
      pen.fillRect(x, h * y, w * 0.018, h * 0.27);
    }
  }
}

// A slim readout with recessed keys and two warm fault indicators.
function bunkConsole(pen, w, h) {
  pen.fillStyle = '#12181C';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#193149';
  pen.fillRect(w * 0.06, h * 0.19, w * 0.46, h * 0.62);
  for (let i = 0; i < 9; i += 1) {
    const x = (0.09 + 0.045 * i) * w;
    const tall = (0.15 + 0.32 * hash(i + 27)) * h;
    pen.fillStyle = '#74A9D8';
    pen.fillRect(x, h * 0.67 - tall, w * 0.025, tall);
  }
  for (let i = 0; i < 7; i += 1) {
    const x = (0.57 + 0.052 * i) * w;
    pen.fillStyle = '#354148';
    pen.fillRect(x, h * 0.48, w * 0.036, h * 0.28);
    pen.fillStyle = i > 4 ? '#D09857' : i % 2 ? '#5B93BC' : '#273C47';
    pen.fillRect(x, h * 0.27, w * 0.033, h * 0.1);
  }
}

function serviceFace(pen, w, h) {
  wallPanel(pen, w, h, '#545957');
  pen.fillStyle = '#282E30';
  pen.fillRect(w * 0.07, h * 0.11, w * 0.86, h * 0.77);
  for (let i = 0; i < 9; i += 1) {
    const y = (0.19 + 0.065 * i) * h;
    pen.fillStyle = i % 3 === 0 ? '#604E43' : '#414A4B';
    pen.fillRect(w * 0.12, y, w * (0.56 + 0.23 * hash(i + 9)), h * 0.036);
    pen.fillStyle = '#687172';
    pen.fillRect(w * 0.14, y, w * 0.17, h * 0.011);
  }
}

function perforatedDeck(pen, w, h) {
  pen.fillStyle = '#535859';
  pen.fillRect(0, 0, w, h);
  const across = w / 18;
  const down = h / 23;
  for (let row = 0; row < 23; row += 1) for (let col = 0; col < 18; col += 1) {
    const x = (col + 0.25) * across;
    const y = (row + 0.12) * down;
    pen.fillStyle = '#677072';
    pen.fillRect(x - 1, y, across * 0.51, down * 0.72);
    pen.fillStyle = '#282D2E';
    pen.fillRect(x, y, across * 0.38, down * 0.64);
  }
  pen.fillStyle = '#343838';
  pen.fillRect(0, 0, w, 3);
  pen.fillRect(0, 0, 3, h);
  pen.fillStyle = '#6A6E6C';
  pen.fillRect(3, 3, w - 3, 1);
}

// A sealed access plate with countersunk screws and a recessed lifting slot.
function accessPlate(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#747976');
  g.addColorStop(1, '#535C5D');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#384144';
  pen.lineWidth = 2;
  pen.strokeRect(3, 3, w - 6, h - 6);
  pen.fillStyle = '#323A3B';
  for (const x of [0.09, 0.91]) for (const y of [0.14, 0.86]) {
    pen.beginPath();
    pen.arc(x * w, y * h, 2, 0, TAU);
    pen.fill();
  }
  pen.fillRect(w * 0.38, h * 0.79, w * 0.24, h * 0.045);
  for (let i = 0; i < 46; i += 1) {
    pen.fillStyle = i % 2 ? 'rgba(204, 206, 198, 0.09)' : 'rgba(25, 24, 22, 0.1)';
    pen.fillRect(w * hash(i + 47), h * hash(i + 65), 1 + w * 0.15 * hash(i + 41), 1);
  }
}

// The cyan wall panel of four circles linked in a square (31).
function fourCircles(pen, w, h) {
  pen.fillStyle = '#081418';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(98, 240, 255, 0.5)';
  pen.lineWidth = w * 0.012;
  pen.strokeRect(w * 0.02, h * 0.02, w * 0.96, h * 0.96);
  const r = w * 0.17;
  const centres = [[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]].map(([x, y]) => [w * x, h * y]);
  pen.shadowColor = LAMPS.cyan;
  pen.shadowBlur = w * 0.04;
  pen.strokeStyle = LAMPS.cyan;
  pen.lineWidth = w * 0.03;
  for (const [cx, cy] of centres) {
    pen.beginPath();
    pen.arc(cx, cy, r, 0, TAU);
    pen.fillStyle = 'rgba(98, 240, 255, 0.12)';
    pen.fill();
    pen.stroke();
  }
  pen.beginPath();
  for (const [a, b] of [[0, 1], [2, 3]]) {
    pen.moveTo(centres[a][0] + r, centres[a][1]);
    pen.lineTo(centres[b][0] - r, centres[b][1]);
  }
  for (const [a, b] of [[0, 2], [1, 3]]) {
    pen.moveTo(centres[a][0], centres[a][1] + r);
    pen.lineTo(centres[b][0], centres[b][1] - r);
  }
  pen.stroke();
}

// White-blue frosted glass, brightest above the etched diffuser lattice.
function frosted(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#F6FBFF');
  g.addColorStop(0.6, '#DCEEFA');
  g.addColorStop(1, '#B4D6EE');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i += 1) {
    const [x, y] = [Math.abs(Math.sin(i * 12.9898)) % 1, Math.abs(Math.sin(i * 78.233)) % 1];
    pen.fillStyle = `rgba(150, 190, 220, ${0.08 + 0.1 * ((i * 7) % 5) / 5})`;
    pen.fillRect(w * x, h * y, w * 0.08, h * 0.03);
  }
  pen.fillStyle = '#5A6266';
  pen.fillRect(w * 0.47, 0, w * 0.06, h);
  pen.fillRect(0, h * 0.478, w, h * 0.044);
  pen.lineWidth = w * 0.07;
  pen.strokeStyle = '#4A5256';
  pen.strokeRect(0, 0, w, h);
}

// One metre of the med bay's paler wall (34): two plates, a seam round each and across, a row of
// fasteners under the top seam, the lower plate a shade darker.
function palePlate(pen, w, h) {
  pen.fillStyle = INSIDE.white;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(30, 36, 36, 0.12)';
  pen.fillRect(0, h / 2, w, h / 2);
  pen.fillStyle = INSIDE.seam;
  pen.fillRect(0, 0, w, 3);
  pen.fillRect(0, 0, 3, h);
  pen.fillRect(0, h / 2 - 1, w, 2);
  pen.fillStyle = 'rgba(255, 255, 255, 0.12)';
  pen.fillRect(3, 3, w - 3, 1);
  pen.fillRect(3, h / 2 + 1, w - 3, 1);
  pen.fillStyle = 'rgba(20, 24, 24, 0.55)';
  for (let k = 0; k < 4; k += 1) {
    pen.beginPath();
    pen.arc(12 + (k * w) / 4, 10, 1.8, 0, TAU);
    pen.fill();
  }
}

// One metre of the med bay's deck (34): plain grey plate, not the hex grating of the rest, a seam
// round each half-metre plate, a fastener at its corners.
function bayDeck(pen, w, h) {
  pen.fillStyle = '#60615C';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(255, 255, 255, 0.05)';
  pen.fillRect(w / 2, 0, w / 2, h / 2);
  pen.fillRect(0, h / 2, w / 2, h / 2);
  pen.fillStyle = INSIDE.seam;
  pen.fillRect(0, 0, 2, h);
  pen.fillRect(0, h / 2, w, 2);
  pen.fillRect(0, 0, w, 2);
  for (let i = 0; i < 60; i += 1) {
    pen.fillStyle = i % 2 ? 'rgba(191, 192, 183, 0.13)' : 'rgba(28, 30, 29, 0.12)';
    pen.fillRect(w * hash(i + 104), h * hash(i + 128), 1, 2 + 12 * hash(i + 305));
  }
  pen.fillStyle = 'rgba(20, 24, 24, 0.6)';
  for (const x of [6, w / 2 - 6, w / 2 + 6, w - 6]) {
    for (const y of [6, h / 2 - 6, h / 2 + 6, h - 6]) {
      pen.beginPath();
      pen.arc(x, y, 1.5, 0, TAU);
      pen.fill();
    }
  }
}

// The med bay's light console (34): a dark face crowded with coloured keys in two banks and a small
// round purple scope; the screen of the kolto beside it is drawn apart (vitalsPage).
function medFace(pen, w, h) {
  pen.fillStyle = '#10161A';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1A2228';
  for (const x of [0.03, 0.33]) pen.fillRect(w * x, h * 0.08, w * 0.28, h * 0.84);
  const keys = ['#4676A1', '#3A637D', '#76CBDD', '#85684A', '#306BA1', '#243A48'];
  for (const [x0, shift] of [[0.05, 0], [0.35, 2]]) {
    for (let row = 0; row < 6; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        pen.fillStyle = keys[(row * 5 + col * 3 + shift) % keys.length];
        pen.beginPath();
        pen.arc(w * (x0 + 0.03 + col * 0.065), h * (0.18 + row * 0.13), h * 0.035, 0, TAU);
        pen.fill();
      }
    }
  }
  const [cx, cy, r] = [w * 0.8, h * 0.5, h * 0.32];
  const g = pen.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, '#A6DDFF');
  g.addColorStop(0.24, '#516E8D');
  g.addColorStop(1, '#13253A');
  pen.fillStyle = g;
  pen.beginPath();
  pen.arc(cx, cy, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#3A464C';
  pen.lineWidth = h * 0.04;
  pen.stroke();
  pen.strokeRect(0, 0, w, h);
}

// The console's screen: what the kolto is doing, how far it is up, and a pulse trace.
function vitalsPage(pen, w, h, status, level) {
  pen.fillStyle = DISPLAY.back;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#2A4A66';
  pen.lineWidth = h * 0.03;
  pen.strokeRect(h * 0.02, h * 0.02, w - h * 0.04, h - h * 0.04);
  const ink = status === 'READY' ? LAMPS.kolto : status === 'STANDBY' ? DISPLAY.ink : DISPLAY.amber;
  text(pen, 'KOLTO', w * 0.08, h * 0.22, { font: fitFont(pen, 'KOLTO', w * 0.84, Math.round(h * 0.16), FACE, 700, 2), color: DISPLAY.pale, base: 'middle', track: '2px' });
  text(pen, status, w * 0.08, h * 0.45, { font: fitFont(pen, status, w * 0.84, Math.round(h * 0.2), FACE, 700, 2), color: ink, base: 'middle', track: '2px' });
  pen.fillStyle = '#16283A';
  pen.fillRect(w * 0.08, h * 0.62, w * 0.84, h * 0.09);
  pen.fillStyle = ink;
  pen.fillRect(w * 0.08, h * 0.62, w * 0.84 * level, h * 0.09);
  pen.strokeStyle = ink;
  pen.lineWidth = h * 0.02;
  pen.beginPath();
  const beat = [0, 0, 0.1, -0.5, 0.6, -0.15, 0, 0];
  for (let i = 0; i <= 40; i += 1) {
    const x = w * (0.08 + (0.84 * i) / 40);
    const y = h * (0.84 - (status === 'STANDBY' ? 0 : beat[i % beat.length] * 0.08));
    if (i) pen.lineTo(x, y);
    else pen.moveTo(x, y);
  }
  pen.stroke();
}

///////////////
// Materials
///////////////

// The quarters' own materials, made once and shared by the three rooms. The soft ones carry a
// trace of their own colour, so a face turned from the room's one lamp is dim, not black.
let own = null;
function materials() {
  if (own) return own;
  const lit = (draw, size) => new THREE.MeshBasicMaterial({ map: canvasTex(size[0], size[1], draw), toneMapped: false });
  const paleWall = painted(palePlate, [128, 128], { rough: 0.7, metal: 0.1 });
  paleWall.emissive.set('#FFFFFF');
  paleWall.emissiveMap = paleWall.map;
  paleWall.emissiveIntensity = 0.03;
  own = {
    bayDeck: painted(bayDeck, [128, 128], { rough: 0.7, metal: 0.4, metre: true }),
    dormDeck: painted(perforatedDeck, [256, 256], { rough: 0.79, metal: 0.23, bump: 0.004, metre: true }),
    access: painted(accessPlate, [144, 128], { rough: 0.7, metal: 0.16 }),
    service: painted(serviceFace, [160, 208], { rough: 0.8, metal: 0.18 }),
    partition: painted((pen, w, h) => wallPanel(pen, w, h, '#737672'), [160, 160], { rough: 0.73, metal: 0.12, metre: true }),
    mattress: std('#696963', { rough: 0.94, metal: 0, flat: false }),
    pillow: std('#858176', { rough: 0.91, metal: 0, flat: false }),
    bed: std('#A8A9A0', { rough: 0.88, metal: 0.02, emissive: '#ABAFA8', ei: 0.025 }),
    chest: std('#6F766C', { rough: 0.55, metal: 0.35, flat: true, emissive: '#6F766C', ei: 0.06 }),
    paleWall,
    berthGrille: lit(palePanel, [256, 112]),
    bunkConsole: lit(bunkConsole, [96, 128]),
    circles: lit(fourCircles, [192, 192]),
    frosted: lit(frosted, [192, 208]),
    medFace: lit(medFace, [384, 160]),
  };
  return own;
}

// The shared surfaces of kit.js a room heaps its triangles into, and its own.
const SHARED = ['wall', 'deck', 'panel', 'rib', 'ceiling', 'rust', 'console', 'pipe', 'strip', 'cyan', 'pale', 'gunmetal', 'green', 'trim', 'white'];
const OWN = ['mattress', 'pillow', 'bed', 'paleWall', 'bayDeck', 'dormDeck', 'access', 'service', 'partition', 'berthGrille', 'bunkConsole', 'circles', 'frosted', 'medFace'];
function heaps() {
  return Object.fromEntries([...SHARED, ...OWN, 'tell'].map((name) => [name, bin()]));
}
function pour(zone, bins, prefix, tell) {
  meshes(zone, Object.fromEntries(SHARED.map((name) => [name, bins[name]])), prefix);
  const m = materials();
  for (const name of OWN) mesh(zone, bins[name], m[name], `${prefix}-${name}`);
  mesh(zone, bins.tell, tell, `${prefix}-telltales`);
}

///////////////
// A dorm
///////////////

// A wall square to x between z0 and z1, from y0 to y1.
const atX = (into, x, z0, z1, y0, y1, facing) => quad(into, [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], [facing, 0, 0]);
// A wall square to z between x0 and x1, its top under the sloping ceiling.
const atZ = (into, z, x0, x1, facing) => quad(into, [[x0, 0, z], [x1, 0, z], [x1, roof(x1), z], [x0, roof(x0), z]], [0, 0, facing]);

// A member running across the room in the plane of a transverse rib.
function dormBeam(into, a, c, depth, wide) {
  const u = unit(c.map((v, i) => v - a[i]));
  const v = [-u[1], u[0], 0];
  const centre = add(a, c.map((n, i) => n - a[i]), 0.5);
  block(into, add(centre, v, -depth / 2), [u, v, [0, 0, 1]], [Math.hypot(c[0] - a[0], c[1] - a[1]) / 2, depth / 2, wide / 2]);
}

function dormShell(b) {
  const door = dorms.port.door;
  const span = SPAN['d-portdorm'];
  const [x0, x1] = DX;
  const [z0, z1] = DZ;
  const down = [0, -1, 0];
  quad(b.dormDeck, [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]], UP);
  quad(b.deck, [[door[0] - 0.62, 0, door[2] - 0.65], [door[0] + 0.62, 0, door[2] - 0.65], [door[0] + 0.62, 0, z0], [door[0] - 0.62, 0, z0]], UP);
  ringDoor(b, door, P, span);
  const hole = ringCut(span);
  atZ(b.wall, z0, door[0] + hole.half, x1, 1);
  const over = x0 + ((HIGH - hole.high) * (x1 - x0)) / (HIGH - LOW);
  if (over > x0) tri(b.wall, [x0, hole.high, z0], [over, hole.high, z0], [x0, HIGH, z0], [0, 0, 1]);
  atZ(b.partition, z1, x0, x1, -1);
  atX(b.partition, x0, z0, z1, 0, HIGH, 1);
  atX(b.wall, x1, z0, z1, 0, LOW, -1);
  quad(b.ceiling, [[x0, HIGH, z0], [x1, LOW, z0], [x1, LOW, z1], [x0, HIGH, z1]], down);
  const knee = BX - 0.09;
  const brace = BX + 0.42;
  for (const z of BEAMS) {
    dormBeam(b.partition, [x0, HIGH, z], [knee, roof(knee), z], 0.075, 0.13);
    dormBeam(b.partition, [knee, roof(knee), z], [brace, 1.89, z], 0.11, 0.16);
    dormBeam(b.partition, [brace, 1.89, z], [x1, 1.82, z], 0.065, 0.16);
    if (z < 1 || z > 5) continue;
    const mid = knee + 0.26;
    const tall = roof(knee) - 0.23;
    dormBeam(b.gunmetal, [mid - 0.12, tall + 0.1, z], [mid + 0.11, tall - 0.095, z], 0.041, 0.104);
    dormBeam(b.strip, [mid - 0.1, tall + 0.065, z], [mid + 0.09, tall - 0.096, z], 0.014, 0.041);
  }
  const sheets = [...BEAMS, z1];
  for (let i = 0; i < BEAMS.length; i += 1) {
    const [a, c] = [sheets[i] + 0.008, sheets[i + 1] - 0.008];
    const edge = x1 - 0.28;
    const eave = 1.83;
    quad(b.partition, [[brace, 2.093, a], [edge, eave, a], [edge, eave, c], [brace, 2.093, c]], down);
    dormBeam(b.rib, [brace, 2.093, (a + c) / 2], [edge, eave, (a + c) / 2], 0.026, 0.077);
    cube(b.gunmetal, 0.036, 0.052, c - a, brace, 2.076, (a + c) / 2, ['+v']);
  }

  // The inboard wall's low kick and recessed service covers leave the centre of the aisle clear.
  cube(b.rib, 0.06, 0.13, z1 - z0, x0 + 0.03, 0.065, (z0 + z1) / 2, ['-u', '-v']);
  rod(b.pipe, [x0 + 0.055, 2.45, z0 + 0.05], [x0 + 0.055, 2.45, z1 - 0.06], 0.025, 6);
  for (const z of [1.03, 2.35, 3.66, 5.19]) {
    cube(b.partition, 0.040, 2.48, 0.084, x0 + 0.020, 1.24, z, ['-u', '-v']);
  }
  cube(b.panel, x1 - x0 - 0.025, 0.55, 0.085, (x0 + x1) / 2, 0.275, z1 - 0.0425, ['-v', '+w']);
  for (const x of [7.23, 8.52]) card(b.access, [x, 1.66, z1 - 0.012], [0, 0, -1], 0.53, 0.32);
  cube(b.gunmetal, 0.24, 0.23, 0.04, 7.75, 1.49, z1 - 0.02, ['+w']);
  cube(b.cyan, 0.14, 0.13, 0.014, 7.75, 1.49, z1 - 0.048, ['+w']);
  for (const [x, z] of [[7.24, 1.59], [6.97, 2.63], [7.44, 3.68], [7.47, 4.96]]) {
    cube(b.rib, 0.59, 0.009, 0.54, x, 0.0045, z, ['-v']);
    leaning(b.access, [x, 0.01, z], [1, 0, 0], [0, 0, -1], 0.55, 0.5);
  }
}

// The bay divider is a folded structural rib with a wide boot and access cover.
function divider(b, z) {
  dormBeam(b.partition, [BX + 0.18, 0.45, z], [BX + 0.42, 1.9, z], 0.13, 0.17);
  cube(b.partition, 0.26, 0.46, 0.18, BX + 0.28, 0.23, z, ['-v']);
  cube(b.rib, 0.27, 0.067, 0.19, BX + 0.28, 0.0335, z, ['-v']);
}

// Low bevelled berth plinth, inset pad, pillow, and a small readout along the inclined fascia.
function bunk(b, z) {
  const [x0, x1] = [BX, DX[1]];
  const half = BUNK.wide / 2 - 0.03;
  const top = BUNK.top;
  const frame = [
    [x0 + 0.045, 0.085], [x0 + 0.015, 0.32], [x0 + 0.24, top - 0.04], [x1, top - 0.04],
  ];
  for (const [i, [x, y]] of frame.slice(0, -1).entries()) {
    const [a, c] = frame[i + 1];
    quad(i === 1 ? b.rust : b.panel, [[x, y, z - half], [x, y, z + half], [a, c, z + half], [a, c, z - half]], [-1, 1, 0]);
  }
  for (const side of [-1, 1]) {
    const lip = z + side * half;
    quad(b.gunmetal, [[frame[0][0], frame[0][1], lip], [x1, 0.085, lip], [x1, top - 0.04, lip], [frame[2][0], frame[2][1], lip]], [0, 0, side]);
    cube(b.trim, 1.47, 0.032, 0.042, x0 + 0.98, top - 0.043, lip, ['-v']);
  }
  cube(b.rib, 1.72, 0.084, half * 2, x0 + 0.9, 0.042, z, ['-v']);
  cube(b.mattress, 1.33, 0.052, half * 2 - 0.17, x1 - 0.75, top - 0.033, z, ['-v']);
  cube(b.pillow, 0.31, 0.039, half * 2 - 0.28, x1 - 0.28, top + 0.0125, z, ['-v']);
  const up = unit([0.225, top - 0.36, 0]);
  const n = cross([0, 0, 1], up);
  const centre = [x0 + 0.1275, (top + 0.28) / 2, z];
  const right = [0, 0, 1];
  block(b.gunmetal, add(centre, n, 0.014), [right, up, n], [0.32, 0.063, 0.014], ['-w']);
  leaning(b.bunkConsole, add(centre, n, 0.029), right, up, 0.59, 0.095);
  block(b.tell, add(add(centre, n, 0.029), right, 0.31), [right, up, n], [0.011, 0.018, 0.003], ['-w']);

  const [py, ph, pw] = [PANEL.y, PANEL.high, PANEL.wide];
  card(b.berthGrille, [x1 - 0.012, py, z], [-1, 0, 0], pw, ph);
  const sides = [[ph / 2 + 0.021, 0, 0.042, pw + 0.084], [-ph / 2 - 0.021, 0, 0.042, pw + 0.084], [0, pw / 2 + 0.021, ph, 0.042], [0, -pw / 2 - 0.021, ph, 0.042]];
  for (const [dy, dz, h, w] of sides) cube(b.gunmetal, 0.042, h, w, x1 - 0.021, py + dy, z + dz, ['+u']);
  for (const sign of [-1, 1]) cube(b.partition, 0.08, 0.97, 0.068, x1 - 0.04, 1.04, z + sign * 0.57, ['+u']);
}

// Flush inboard lockers with lower service grilles, captive catches and matching cover plates.
function locker(b, z) {
  const x = DX[0] + 0.006;
  card(b.service, [x, 1.11, z], [1, 0, 0], 0.64, 1.23);
  card(b.access, [x, 1.85, z], [1, 0, 0], 0.6, 0.17);
  cube(b.rust, 0.012, 0.041, 0.66, x + 0.004, 0.68, z, ['-u']);
  cube(b.gunmetal, 0.021, 0.032, 0.11, x + 0.012, 1.07, z - 0.265, ['-u']);
}

function dormStatics() {
  const b = heaps();
  dormShell(b);
  for (const z of BEAMS.slice(1, -1)) divider(b, z);
  for (const z of BUNK.z) bunk(b, z);
  for (const z of LOCKERS) locker(b, z);
  cube(b.gunmetal, 0.03, CIRCLES.size + 0.08, CIRCLES.size + 0.08, DX[0] + 0.015, CIRCLES.y, CIRCLES.z, ['-u']);
  card(b.circles, [DX[0] + 0.032, CIRCLES.y, CIRCLES.z], [1, 0, 0], CIRCLES.size, CIRCLES.size);
  return b;
}

// The footlocker in the forward inboard corner, the games' plasteel chest: its sides on a dark
// plinth with a rust band, its lid on a hinge along the back, the lamp inside under its rim, and
// what lies in it. All of it is the part that is worked.
function footlocker(zone, s, name) {
  const m = materials();
  const k = surfaces();
  const part = new THREE.Group();
  part.name = name;
  part.position.set(s * CHEST.at[0], 0, CHEST.at[1]);
  zone.add(part);
  const [hx, hz] = CHEST.half;
  const rim = CHEST.high - 0.06;
  const b = { chest: bin(), rib: bin(), rust: bin(), inner: bin(), lamp: bin(), gunmetal: bin() };
  cube(b.rib, hx * 2 - 0.04, 0.05, hz * 2 - 0.04, 0, 0.025, 0, ['-v']);
  cube(b.chest, hx * 2, rim - 0.05, hz * 2, 0, (rim + 0.05) / 2, 0, ['-v', '+v']);
  cube(b.rust, hx * 2 + 0.006, 0.06, hz * 2 + 0.006, 0, rim * 0.55, 0, ['-v', '+v']);
  for (const x of [-hx, hx]) for (const z of [-hz, hz]) cube(b.rib, 0.04, rim - 0.05, 0.04, x, (rim + 0.05) / 2, z, ['-v']);
  for (const x of [-hx * 0.58, hx * 0.58]) {
    cube(b.gunmetal, 0.06, 0.105, 0.027, x, rim - 0.026, -hz - 0.014, ['+w']);
    cube(b.rib, 0.04, 0.026, 0.016, x, rim - 0.032, -hz - 0.034, ['+w']);
  }
  // Inside: four walls facing in and the floor.
  const [ix, iz] = [hx - 0.02, hz - 0.02];
  quad(b.inner, [[-ix, 0.08, -iz], [-ix, 0.08, iz], [-ix, rim, iz], [-ix, rim, -iz]], [1, 0, 0]);
  quad(b.inner, [[ix, 0.08, -iz], [ix, 0.08, iz], [ix, rim, iz], [ix, rim, -iz]], [-1, 0, 0]);
  quad(b.inner, [[-ix, 0.08, -iz], [ix, 0.08, -iz], [ix, rim, -iz], [-ix, rim, -iz]], [0, 0, 1]);
  quad(b.inner, [[-ix, 0.08, iz], [ix, 0.08, iz], [ix, rim, iz], [-ix, rim, iz]], [0, 0, -1]);
  quad(b.inner, [[-ix, 0.08, -iz], [ix, 0.08, -iz], [ix, 0.08, iz], [-ix, 0.08, iz]], UP);
  quad(b.rib, [[-hx, rim, -hz], [hx, rim, -hz], [hx, rim, -iz], [-hx, rim, -iz]], UP);
  quad(b.rib, [[-hx, rim, iz], [hx, rim, iz], [hx, rim, hz], [-hx, rim, hz]], UP);
  quad(b.rib, [[-hx, rim, -iz], [-ix, rim, -iz], [-ix, rim, iz], [-hx, rim, iz]], UP);
  quad(b.rib, [[ix, rim, -iz], [hx, rim, -iz], [hx, rim, iz], [ix, rim, iz]], UP);
  cube(b.lamp, 0.05, 0.02, 0.006, hx * 0.6, rim - 0.07, -hz - 0.003, ['+w']);
  for (const x of [-hx - 0.012, hx + 0.012]) cube(b.rib, 0.024, 0.03, 0.14, x, rim - 0.08, 0);
  mesh(part, b.chest, m.chest, `${name}-sides`);
  mesh(part, b.rib, k.rib, `${name}-frame`);
  mesh(part, b.rust, k.rust, `${name}-band`);
  mesh(part, b.gunmetal, k.gunmetal, `${name}-catches`);
  mesh(part, b.lamp, k.cyan, `${name}-lamp`);
  const inner = std('#A7ADB3', { rough: 0.7, metal: 0.1, flat: true, emissive: '#FFE2B0', ei: 0.05 });
  mesh(part, b.inner, inner, `${name}-inside`);
  // The lid, built from its hinge along the back edge; it swings up and back.
  const hinge = new THREE.Group();
  hinge.position.set(0, rim, hz);
  part.add(hinge);
  const lid = { chest: bin(), rust: bin(), under: bin() };
  cube(lid.chest, hx * 2 + 0.01, 0.05, hz * 2 + 0.01, 0, 0.025, -hz, ['-v']);
  cube(lid.chest, hx * 2 - 0.12, 0.02, hz * 2 - 0.12, 0, 0.06, -hz, ['-v']);
  for (const x of [-hx * 0.55, hx * 0.55]) cube(lid.rust, 0.08, 0.024, hz * 2 + 0.014, x, 0.03, -hz, ['-v']);
  quad(lid.under, [[-hx + 0.01, 0.001, -hz * 2 + 0.01], [hx - 0.01, 0.001, -hz * 2 + 0.01], [hx - 0.01, 0.001, -0.01], [-hx + 0.01, 0.001, -0.01]], [0, -1, 0]);
  mesh(hinge, lid.chest, m.chest, `${name}-lid`);
  mesh(hinge, lid.rust, k.rust, `${name}-lid-band`);
  mesh(hinge, lid.under, inner, `${name}-lid-under`);
  // What lies inside, hidden while the lid is shut: a folded robe and a datapad.
  const goods = new THREE.Group();
  goods.visible = false;
  part.add(goods);
  const g = { robe: bin(), pad: bin(), screen: bin() };
  cube(g.robe, 0.3, 0.08, 0.22, -0.1, 0.12, 0.01, ['-v']);
  cube(g.robe, 0.05, 0.012, 0.2, -0.04, 0.166, 0.01, ['-v']);
  cube(g.pad, 0.12, 0.016, 0.17, 0.15, 0.088, -0.02, ['-v']);
  quad(g.screen, [[0.1, 0.0965, -0.095], [0.2, 0.0965, -0.095], [0.2, 0.0965, 0.055], [0.1, 0.0965, 0.055]], UP);
  mesh(goods, g.robe, std('#6B4A2E', { rough: 0.95, emissive: '#6B4A2E', ei: 0.1 }), `${name}-robe`);
  mesh(goods, g.pad, k.console, `${name}-datapad`);
  mesh(goods, g.screen, k.screen, `${name}-datapad-screen`);
  const halo = glow(part, '#FFDDAA', 0.5, 0, rim - 0.1, 0, 0);
  hitBox(part, `${name}-reach`, hx * 2 + 0.08, CHEST.high + 0.04, hz * 2 + 0.08, 0, CHEST.high / 2, 0);
  return { part, hinge, goods, halo, inner, q: 0, want: 0 };
}

// One dorm on side s (1 port, -1 starboard): its statics, its footlocker and its lamp.
function dormRoom(zone, s, tell) {
  const b = dormStatics();
  const placed = s > 0 ? b : Object.fromEntries(Object.entries(b).map(([name, into]) => [name, mirrored(into)]));
  pour(zone, placed, s > 0 ? 'ebonhawk-portdorm' : 'ebonhawk-stbddorm', tell);
  const chest = footlocker(zone, s, `ebonhawk-footlocker-${s > 0 ? 'port' : 'stbd'}`);
  const light = new THREE.PointLight(DORM_LIGHT.color, DORM_LIGHT.power, DORM_LIGHT.reach, DORM_LIGHT.decay);
  light.position.set(...(s > 0 ? LAMP.portdorm : LAMP.stbddorm));
  zone.add(light);
  return { chest, light };
}

///////////////
// The med bay
///////////////

// The planes the bay's deck and ceiling are cut by: in from the doorway's wall forward of the step,
// and in from the aft end past it.
const FORE_OF_STEP = [(p) => p[0] - FACE_X, (p) => p[2] - STEP];
const AFT_OF_STEP = [(p) => p[0] - END_X, (p) => STEP - p[2]];

// The bay's shell: deck and ceiling as the ring cut round the doorway and the step, the curved
// walls in the paler plate, the forward end wall, the step's two walls, the doorway's ring cut to
// fit, the floor through it, the curved strip lamp in the ceiling, and the ribs along the tops of
// the walls.
function bayShell(b) {
  const span = AO - A0;
  for (let i = 0; i < SEG; i += 1) {
    const [a, c] = [A0 + (span * i) / SEG, A0 + (span * (i + 1)) / SEG];
    const floor = [pol(a, R0), pol(c, R0), pol(c, outerRadius(c)), pol(a, outerRadius(a))];
    const ceiling = floor.map(([x, , z]) => [x, MROOF, z]);
    for (const planes of [FORE_OF_STEP, AFT_OF_STEP]) {
      cutPlate(b.bayDeck, floor, UP, planes);
      cutPlate(b.ceiling, ceiling, [0, -1, 0], planes);
    }
  }
  quad(b.bayDeck, [[LAYOUT.aft.half, 0, STEP], [FACE_X + 0.02, 0, STEP], [FACE_X + 0.02, 0, MED.door[2] + 0.55], [LAYOUT.aft.half, 0, MED.door[2] + 0.55]], UP);
  // The curved walls, their plate laid in metres along the curve.
  const wall = (radiusAt, end, facing) => {
    const steps = Math.ceil((SEG * (end - A0)) / (AO - A0));
    for (let i = 0; i < steps; i += 1) {
      const [a, c] = [A0 + ((end - A0) * i) / steps, A0 + ((end - A0) * (i + 1)) / steps];
      const [ra, rc] = [radiusAt(a), radiusAt(c)];
      const [ua, uc] = [R0 * (a - A0), R0 * (c - A0)];
      const [na, nc] = [outward(a).map((v) => v * facing), outward(c).map((v) => v * facing)];
      quad(b.paleWall, [pol(a, ra), pol(c, rc), pol(c, rc, MROOF), pol(a, ra, MROOF)], outward((a + c) / 2).map((v) => v * facing), [[ua, 0], [uc, 0], [uc, MROOF], [ua, MROOF]], [na, nc, nc, na]);
    }
  };
  wall(() => R0, AI, 1);
  wall(outerRadius, AO, -1);
  const foreRadius = outerRadius(A0);
  quad(b.paleWall, [pol(A0, R0), pol(A0, foreRadius), pol(A0, foreRadius, MROOF), pol(A0, R0, MROOF)], along(A0), [[0, 0], [foreRadius - R0, 0], [foreRadius - R0, MROOF], [0, MROOF]]);
  // The step round the turret access: across at the door's aft jamb, then the aft end.
  const endZ = pol(AO, outerRadius(AO))[2];
  quad(b.paleWall, [[STEP_X, 0, STEP], [END_X, 0, STEP], [END_X, MROOF, STEP], [STEP_X, MROOF, STEP]], [0, 0, 1], [[0, 0], [END_X - STEP_X, 0], [END_X - STEP_X, MROOF], [0, MROOF]]);
  quad(b.paleWall, [[END_X, 0, STEP], [END_X, 0, endZ], [END_X, MROOF, endZ], [END_X, MROOF, STEP]], [1, 0, 0], [[0, 0], [STEP - endZ, 0], [STEP - endZ, MROOF], [0, MROOF]]);
  // The doorway: KOTOR's ring, cut off at the aft jamb and short of the hold's aft doorway.
  const frame = { rib: bin(), strip: bin() };
  ringDoor(frame, MED.door, -P / 2, SPAN['d-medbay']);
  for (const name of ['rib', 'strip']) cutHeap(frame[name], b[name], [(p) => FORE - p[2], (p) => p[2] - STEP]);
  // The ceiling's curved strip lamp, in straight runs.
  const runs = 4;
  const [s0, s1] = [A0 + 8 * D, AI - 7 * D];
  for (let i = 0; i < runs; i += 1) {
    const [a, c] = [s0 + ((s1 - s0) * i) / runs, s0 + ((s1 - s0) * (i + 1)) / runs - 3.6 * D];
    const [p, q] = [pol(a, 4.32), pol(c, 4.32)];
    const dir = [q[0] - p[0], 0, q[2] - p[2]];
    const long = Math.hypot(dir[0], dir[2]);
    const mid = [(p[0] + q[0]) / 2, 0, (p[2] + q[2]) / 2];
    block(b.rib, [mid[0], MROOF - 0.023, mid[2]], [dir, UP, cross(dir, UP)], [long / 2 + 0.03, 0.023, 0.067], ['+v']);
    block(b.pale, [mid[0], MROOF - 0.048, mid[2]], [dir, UP, cross(dir, UP)], [long / 2, 0.004, 0.035], ['+v']);
  }
  // The ribs where the walls meet the ceiling.
  for (const [radiusAt, end, inset] of [[() => R0, AI, 0.042], [outerRadius, AO, -0.042]]) {
    for (let i = 0; i < 20; i += 1) {
      const [a, c] = [A0 + ((end - A0) * i) / 20, A0 + ((end - A0) * (i + 1)) / 20];
      const [p, q] = [pol(a, radiusAt(a) + inset), pol(c, radiusAt(c) + inset)];
      const dir = [q[0] - p[0], 0, q[2] - p[2]];
      block(b.rib, [(p[0] + q[0]) / 2, MROOF - 0.05, (p[2] + q[2]) / 2], [dir, UP, cross(dir, UP)], [Math.hypot(...dir) / 2, 0.05, 0.04], ['+v']);
    }
  }
}

// The curved bench along the outer wall (34): its plinth with a row of small lamps, its panelled
// front, its padded edge and seat and a sloping back against the wall, the seams across it, and its
// aft end.
function bench(b) {
  const steps = 30;
  for (let i = 0; i < steps; i += 1) {
    const [a, c] = [A0 + ((AB - A0) * i) / steps, A0 + ((AB - A0) * (i + 1)) / steps];
    const m = (a + c) / 2;
    const into = outward(m).map((v) => -v);
    const ring = (inset, y) => [pol(a, outerRadius(a) - inset, y), pol(c, outerRadius(c) - inset, y)];
    const strip = (heap, [p0, p1], [q0, q1], n) => quad(heap, [p0, p1, q1, q0], n);
    strip(b.rib, ring(SEAT.plinth, 0), ring(SEAT.plinth, 0.12), into);
    strip(b.rib, ring(SEAT.plinth, 0.12), ring(SEAT.front, 0.12), UP);
    strip(b.white, ring(SEAT.front, 0.12), ring(SEAT.front, SEAT.top - 0.04), into);
    strip(b.gunmetal, ring(SEAT.front + 0.03, SEAT.top - 0.045), ring(SEAT.front + 0.03, SEAT.top), into);
    strip(b.gunmetal, ring(SEAT.front + 0.03, SEAT.top), ring(SEAT.front - 0.025, SEAT.top + 0.02), UP);
    strip(b.white, ring(SEAT.front - 0.025, SEAT.top + 0.02), ring(0.083, SEAT.top + 0.02), UP);
    strip(b.white, ring(0.083, SEAT.top + 0.02), ring(0.024, SEAT.back), unit([into[0] * 0.5, 0.1, into[2] * 0.5]));
    strip(b.rib, ring(0.024, SEAT.back), ring(0.024, SEAT.back + 0.026), into);
    if (i % 3 === 1) {
      card(b.access, pol(m, outerRadius(m) - SEAT.front - 0.007, 0.267), into, 0.24, 0.22);
      block(b.pale, pol(m, outerRadius(m) - SEAT.plinth - 0.004, 0.06), [along(m), UP, outward(m)], [0.035, 0.009, 0.004], ['+w']);
    }
  }
  const n = along(AB);
  const r = outerRadius(AB);
  quad(b.white, [pol(AB, r - SEAT.front), pol(AB, r), pol(AB, r, SEAT.top), pol(AB, r - SEAT.front, SEAT.top)], n);
  quad(b.rib, [pol(AB, r - SEAT.plinth), pol(AB, r - SEAT.front), pol(AB, r - SEAT.front, 0.12), pol(AB, r - SEAT.plinth, 0.12)], n);
  tri(b.white, pol(AB, r - 0.083, SEAT.top), pol(AB, r, SEAT.top), pol(AB, r - 0.024, SEAT.back), n);
}

// A frosted light panel set in the outer wall over the bench, in a deep frame.
function frostedPanel(b, c, right, n) {
  const hw = FROST.wide / 2;
  const hh = FROST.high / 2;
  block(b.rib, add(c, n, -0.015), [right, UP, n], [hw + 0.044, hh + 0.044, 0.026], ['-w']);
  leaning(b.frosted, add(c, n, 0.012), right, UP, FROST.wide, FROST.high);
  for (const [du, dv, hu, hv] of [[0, hh + 0.02, hw + 0.04, 0.023], [0, -hh - 0.02, hw + 0.04, 0.023], [hw + 0.02, 0, 0.023, hh], [-hw - 0.02, 0, 0.023, hh], [0, 0, 0.012, hh], [0, 0, hw, 0.011]]) {
    block(b.gunmetal, add(add(add(c, n, 0.024), right, du), UP, dv), [right, UP, n], [hu, hv, 0.017], ['-w']);
  }
}

// The light console on the outer wall by the door (34): a dark housing leaning back a little, its
// face of coloured keys and its scope, a ledge under it, and its tell-tale; the kolto's screen
// beside the keys is apart, as it changes.
function consoleHousing(b) {
  const n0 = outward(CONSOLE_B).map((v) => -v);
  const right = along(CONSOLE_B).map((v) => -v);
  const lean = 12 * D;
  const n = unit(add(n0.map((v) => v * Math.cos(lean)), UP, Math.sin(lean)));
  const up = unit(cross(n, right));
  const radius = outerRadius(CONSOLE_B);
  const c = pol(CONSOLE_B, radius - CONSOLE.out, CONSOLE.y);
  block(b.console, add(c, n, -0.06), [right, up, n], [CONSOLE.wide / 2 + 0.04, CONSOLE.high / 2 + 0.04, 0.06], ['-w']);
  leaning(b.medFace, add(add(c, right, -CONSOLE.wide * 0.18), n, 0.002), right, up, CONSOLE.wide * 0.6, CONSOLE.high - 0.06);
  block(b.gunmetal, pol(CONSOLE_B, radius - 0.12, CONSOLE.y - CONSOLE.high / 2 - 0.068), [right, UP, n0], [CONSOLE.wide / 2, 0.024, 0.1]);
  block(b.tell, add(add(add(c, right, CONSOLE.wide / 2 - 0.05), up, CONSOLE.high / 2 - 0.02), n, 0.004), [right, up, n], [0.02, 0.012, 0.003], ['-w']);
  return { c, right, up, n };
}

// Two shallow cushions on a cantilevered rail, attached to the forward bulkhead.
function bed(b) {
  const out = along(A0);
  const side = outward(A0);
  const start = pol(A0, BED.r);
  const at = (d, s, y) => add(add(start, out, d), side, s).map((v, i) => (i === 1 ? y : v));
  const half = BED.wide / 2;
  const axes = [out, UP, side];
  block(b.gunmetal, at(BED.long / 2, 0, BED.top - BED.thick - 0.035), axes, [BED.long / 2 - 0.012, 0.037, half + 0.027]);
  block(b.bed, at(0.49, 0, BED.top - BED.thick / 2), axes, [0.445, BED.thick / 2, half], ['-v']);
  const tilt = 3 * D;
  const [u, v] = [add(out.map((k) => k * Math.cos(tilt)), UP, Math.sin(tilt)), add(out.map((k) => -k * Math.sin(tilt)), UP, Math.cos(tilt))];
  block(b.bed, at(BED.long - 0.45, 0, BED.top - BED.thick / 2 + 0.022), [u, v, side], [0.35, BED.thick / 2, half], ['-v']);
  block(b.gunmetal, at(0.045, 0, 0.44), axes, [0.06, 0.28, half + 0.043], ['-u']);
  for (const s of [-1, 1]) {
    rod(b.gunmetal, at(0.045, s * 0.24, 0.21), at(0.81, s * 0.24, BED.top - BED.thick - 0.074), 0.036, 6);
    block(b.rib, at(BED.long / 2, s * (half + 0.018), BED.top - 0.062), axes, [BED.long / 2 - 0.02, 0.033, 0.018], ['-v']);
    block(b.gunmetal, at(BED.long - 0.13, s * (half - 0.02), BED.top + 0.04), axes, [0.105, 0.022, 0.024], ['-v']);
  }
  block(b.gunmetal, at(BED.long - 0.018, 0, BED.top + 0.014), axes, [0.016, 0.046, half + 0.01]);
  return { at, axes, half };
}

// The med bay: its statics, the bed's kolto lamps, the kolto light, the console's screen with the
// console as the part worked, and the room's lamp.
function medbayRoom(zone, tell) {
  const b = heaps();
  bayShell(b);
  bench(b);
  const bearing = 121 * D;
  frostedPanel(b, pol(bearing, outerRadius(bearing) - 0.063, FROST.y), along(bearing).map((v) => -v), outward(bearing).map((v) => -v));
  frostedPanel(b, add(pol(A0, 4.3, FROST.y + 0.075), along(A0), 0.038), outward(A0).map((v) => -v), along(A0));
  const face = consoleHousing(b);
  const frame = bed(b);
  pour(zone, b, 'ebonhawk-medbay', tell);
  // The kolto lamps along the bed's long edges and under it.
  const lamps = bin();
  for (const s of [-1, 1]) {
    for (const d of [0.33, 0.65, 1.0, 1.34, 1.64]) block(lamps, frame.at(d, s * (frame.half + 0.031), BED.top - BED.thick - 0.04), frame.axes, [0.054, 0.006, 0.006]);
  }
  block(lamps, frame.at(BED.long / 2, 0, BED.top - BED.thick - 0.075), frame.axes, [BED.long / 2 - 0.16, 0.002, 0.05], ['+v']);
  const koltoGlow = basic('#1F5E4E');
  mesh(zone, lamps, koltoGlow, 'ebonhawk-medbay-kolto-lamps');
  const light = new THREE.PointLight(LAMPS.kolto, KOLTO_LIGHT[0], 4.5, 1.3);
  light.position.set(...frame.at(BED.long * 0.55, 0, BED.top + 0.9));
  zone.add(light);
  const halo = glow(zone, LAMPS.kolto, 1.4, ...frame.at(BED.long / 2, 0, BED.top - 0.05), 0.1);
  // The console's screen, drawn as the kolto changes, and the console as the part.
  const part = new THREE.Group();
  part.name = 'ebonhawk-kolto';
  zone.add(part);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 176;
  const screen = new THREE.CanvasTexture(canvas);
  screen.colorSpace = THREE.SRGBColorSpace;
  const shown = new THREE.Mesh(new THREE.PlaneGeometry(CONSOLE.wide * 0.32, CONSOLE.high - 0.1), new THREE.MeshBasicMaterial({ map: screen, toneMapped: false }));
  shown.position.set(...add(add(face.c, face.right, CONSOLE.wide * 0.3), face.n, 0.003));
  shown.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...face.right), new THREE.Vector3(...face.up), new THREE.Vector3(...face.n)));
  shown.name = 'ebonhawk-kolto-screen';
  part.add(shown);
  hitBox(part, 'ebonhawk-kolto-reach', CONSOLE.wide + 0.1, CONSOLE.high + 0.2, 0.3, face.c[0], CONSOLE.y, face.c[2], CONSOLE_B);
  const lamp = new THREE.PointLight(BAY_LIGHT.color, BAY_LIGHT.power, BAY_LIGHT.reach, BAY_LIGHT.decay);
  lamp.position.set(...LAMP.medbay);
  zone.add(lamp);
  return {
    kolto: { q: 0, want: 0, light, glow: koltoGlow, halo },
    vitals: { key: '', screen, canvas },
    lamp,
  };
}

///////////////
// Build
///////////////

export function build({ zones }) {
  const tell = basic('#3A0E0A');
  const port = dormRoom(zones.portdorm, 1, tell);
  const stbd = dormRoom(zones.stbddorm, -1, tell);
  const bay = medbayRoom(zones.medbay, tell);
  const room = {
    chests: { port: port.chest, stbd: stbd.chest },
    lights: { portdorm: port.light, stbddorm: stbd.light, medbay: bay.lamp },
    kolto: bay.kolto,
    vitals: bay.vitals,
    tell,
    last: null,
  };
  showChest(room.chests.port);
  showChest(room.chests.stbd);
  showKolto(room);
  return room;
}

///////////////
// Controls, and every frame aboard
///////////////

// A footlocker at `q` of its way, 0 shut to 1 open: the lid, the lamp inside and what it shows.
function showChest(chest) {
  const k = smooth(chest.q);
  const lit = clamp(chest.q * 1.6 - 0.2, 0, 1);
  chest.hinge.rotation.x = LID * k;
  chest.goods.visible = chest.q > 0.02;
  chest.halo.material.opacity = 0.5 * lit;
  chest.inner.emissiveIntensity = 0.05 + 0.45 * lit;
}

// The kolto at `q` of its way, 0 down to 1 up: the bed's lamps, the green light and its halo, and
// the console's screen.
const KOLTO_LOW = new THREE.Color('#1F5E4E');
const KOLTO_HIGH = new THREE.Color(LAMPS.kolto);
function showKolto(room) {
  const kolto = room.kolto;
  const k = smooth(kolto.q);
  kolto.glow.color.copy(KOLTO_LOW).lerp(KOLTO_HIGH, k);
  kolto.light.intensity = KOLTO_LIGHT[0] + (KOLTO_LIGHT[1] - KOLTO_LIGHT[0]) * k;
  kolto.halo.material.opacity = 0.1 + 0.45 * k;
  let status = 'STANDBY';
  if (kolto.want && kolto.q >= 1) status = 'READY';
  else if (kolto.want) status = 'FILLING';
  else if (kolto.q > 0) status = 'DRAINING';
  const level = 0.15 + 0.85 * k;
  const key = `${status}|${Math.round(level * 20)}`;
  const vitals = room.vitals;
  if (vitals.key === key) return;
  vitals.key = key;
  vitalsPage(vitals.canvas.getContext('2d'), vitals.canvas.width, vitals.canvas.height, status, level);
  vitals.screen.needsUpdate = true;
}

// A control that sends a lid or the kolto one way or the other; idle runs it there.
const sends = (pick) => (p, room, state) => {
  const thing = room && pick(room);
  if (!thing) return;
  thing.want = state.on ? 1 : 0;
};
export const controls = [
  {
    id: 'quarters-footlocker-port', part: 'ebonhawk-footlocker-port', kind: 'lid', label: 'Footlocker: open it', seconds: LID_SECONDS,
    tip: (room) => (room?.chests.port.want ? 'Footlocker: close it' : 'Footlocker: open it'),
    move: sends((room) => room.chests?.port),
  },
  {
    id: 'quarters-footlocker-stbd', part: 'ebonhawk-footlocker-stbd', kind: 'lid', label: 'Footlocker: open it', seconds: LID_SECONDS,
    tip: (room) => (room?.chests.stbd.want ? 'Footlocker: close it' : 'Footlocker: open it'),
    move: sends((room) => room.chests?.stbd),
  },
  {
    id: 'medbay-kolto', part: 'ebonhawk-kolto', kind: 'switch', label: 'Med console: bring the kolto up', seconds: KOLTO_SECONDS,
    tip: (room) => (room?.kolto.want ? 'Med console: power the kolto down' : 'Med console: bring the kolto up'),
    move: sends((room) => room.kolto),
  },
];

// Every frame: each lid and the kolto run toward where they were sent, over their control's
// seconds; the kolto's light breathes; the tell-tales blink while a session waits on the owner.
export function idle(t, room, drive = {}) {
  if (!room?.chests) return;
  const dt = room.last === null ? 0 : clamp(t - room.last, 0, 0.1);
  room.last = t;
  for (const chest of Object.values(room.chests)) {
    const was = chest.q;
    chest.q = clamp(chest.q + Math.sign(chest.want - chest.q) * (dt / LID_SECONDS), 0, 1);
    if (chest.q !== was) showChest(chest);
  }
  const kolto = room.kolto;
  const was = kolto.q;
  kolto.q = clamp(kolto.q + Math.sign(kolto.want - kolto.q) * (dt / KOLTO_SECONDS), 0, 1);
  if (kolto.q !== was) showKolto(room);
  const k = smooth(kolto.q);
  kolto.light.intensity = (KOLTO_LIGHT[0] + (KOLTO_LIGHT[1] - KOLTO_LIGHT[0]) * k) * (0.95 + 0.05 * Math.sin(t * 2.3));
  room.tell.color.set(blink(t, drive.cloister, 0.2) ? LAMPS.red : '#3A0E0A');
}
