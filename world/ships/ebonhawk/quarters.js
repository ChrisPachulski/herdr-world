// The crew quarters and the med bay, as Knights of the Old Republic shows them (31-34).
//
// The dorms are in the two outboard pods, one at the end of each arm of the corridor across the
// ship, 3.5 by 4.0 m. Their ceilings slope from 2.7 m inboard down to 1.95 m outboard, dark panels
// with raking beams across, two of them carrying white strip lamps (32). Along the outboard wall
// three bunk recesses stand between stepped dividers, each a box bed with a raised rail, a white-grey
// mattress and a raised pillow end, under a pale-blue lit panel on the wall (32, 33); a small
// console of coloured lights is set in the chamfer of each inner divider, and a post rises from it
// to the beam over it (32). The inboard wall is ribbed dark plate with a cyan panel of four linked
// circles (31) and two tall lockers; the forward wall is the pod's ribbed bulkhead with a small
// square cyan lamp (31). In the forward inboard corner stands the footlocker: its lid swings up on
// its back hinge, a lamp comes on inside, and there lie a folded robe and a datapad. Each dorm is
// entered through KOTOR's round doorway from its arm.
//
// The med bay wraps the main hold aft on the port side, a curved room between the hold's wall and
// the hull, under a flat 2.4 m ceiling with a curved strip lamp (34). A curved bench runs the length
// of its outer wall on a plinth of small lamps; over it two frosted light panels with mullions, and
// near the door the light console of coloured keys. The treatment bed, a flat grey slab in two
// sections, juts from the forward end wall on a bracket. Its walls are paler than the rest of the
// ship's. There is no tank: worked, the console brings up the kolto, the bed's kolto lamps glow
// green, its green light rises, and the console's screen goes from STANDBY to READY. Its doorway is
// a round one in the aft corridor's port wall.
//
// Everything is in the room's coordinates (plan.js): x to port, z forward, the deck at y = 0. The
// starboard dorm is the port dorm's mirror in x.
//
//   AREAS and DOORWAYS     the areas of the floor plan it builds, and their doorways
//   build({ zones })       builds into zones.portdorm, zones.stbddorm and zones.medbay
//   controls               the two footlockers and the med console's kolto
//   idle(t, own, drive)    every frame aboard: the lids, the kolto, the tell-tales
import { THREE, std, basic, canvasTex, glow, text, fitFont } from '../../../storyboard/rig.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT } from './plan.js';
import { INSIDE, LAMPS, DISPLAY, FACE, bin, quad, block, cube, rod, mesh, meshes, hitBox, painted, wallPanel, surfaces, ringDoor, ringCut, blink, unit } from './kit.js';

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

const DX = dorms.port.x;                            // inboard and outboard walls, [6.35, 9.85]
const DZ = dorms.port.z;                            // aft and forward walls, [0.6, 4.6]
const [HIGH, LOW] = dorms.roof;                     // the ceiling inboard and outboard
const roof = (x) => HIGH + ((LOW - HIGH) * (x - DX[0])) / (DX[1] - DX[0]);
const BUNK = dorms.bunks;                           // x [8.05, 9.85], middles z, wide, top
const BX = BUNK.x[0];                               // the bunks' and dividers' inboard face
const DIVIDE = { top: 1.3, shoulder: 0.95, chamfer: 0.4 };  // the dividers: their top, where the chamfer starts, how far in it runs
const RAIL = 0.1;                                   // the bunk's raised front rail, deep
// The dividers between and either side of the three recesses, each [z0, z1].
const DIVIDERS = [
  [DZ[0], BUNK.z[0] - BUNK.wide / 2],
  ...BUNK.z.slice(1).map((z, i) => [BUNK.z[i] + BUNK.wide / 2, z - BUNK.wide / 2]),
  [BUNK.z[2] + BUNK.wide / 2, DZ[1]],
];
const INNER = DIVIDERS.slice(1, -1);                // the two between beds, with a console and a post
const BEAMS = [0.9, ...INNER.map(([a, b]) => (a + b) / 2), BUNK.z[1], 4.3];
const BEAM = { deep: 0.16, wide: 0.13 };
const POST_X = BX + DIVIDE.chamfer + 0.07;          // the post from each inner divider up to its beam
const PANEL = { y: 1.18, high: 0.72, wide: 0.62 };  // the pale-blue lit panel over each bed
const LOCKERS = { x: [DX[0], DX[0] + 0.42], z: [2.05, 3.55], high: 2.0 };
const CHEST = { at: [6.85, 4.27], half: [0.3, 0.17], high: 0.36 };  // the footlocker, its back to the forward wall
const CIRCLES = { z: 1.42, y: 1.5, size: 0.7 };     // the four linked circles on the inboard wall
const RIBS = [0.95, 1.9, 3.7, 4.45];                // the inboard wall's upright ribs
const LID = 100 * D;                                // how far the footlocker's lid swings up
const LID_SECONDS = 1.1;
const DORM_LIGHT = { color: '#D8E6EE', power: 5.2, reach: 7.5, decay: 1.2 };

///////////////
// The med bay
///////////////

// A ring round the hold's middle; the doorway's wall is the aft corridor's, at the door's x. The
// turret access widens the corridor to x 1.25 from z -5.0 aft, so the bay's aft end steps out round
// it: the doorway's frame is cut off at the door's aft jamb (STEP), and past it the bay ends at
// END_X.
const [MX, MZ] = MED.at;
const [R0, R1] = [MED.r0, MED.r1];
const MROOF = MED.roof;
const FACE_X = MED.door[0] + 0.16;                  // the doorway frame's collar, the bay's side
const STEP = MED.door[2] - SPAN['d-medbay'][0] / 2; // the door's aft jamb, z
const STEP_X = MED.door[0] + 0.26;                  // where the step's wall starts, past the frame's ring
const END_X = LAYOUT.aft.access.half + 0.02;        // the bay's aft end, past the turret access
const FORE = MED.door[2] + 0.67;                    // the frame stops short of the hold's aft doorway
const A0 = MED.a0;                                  // the forward end wall
const AI = P - Math.asin(FACE_X / R0);              // where the inner wall meets the doorway's wall
const AO = P - Math.asin(END_X / R1);               // where the outer wall meets the aft end
const AB = 150 * D;                                 // where the bench ends, clear of the way in from the door
const SEG = 24;                                     // facets along the curve
const pol = (b, r, y = 0) => [MX + r * Math.sin(b), y, MZ + r * Math.cos(b)];
const outward = (b) => [Math.sin(b), 0, Math.cos(b)];
const along = (b) => [Math.cos(b), 0, -Math.sin(b)];  // toward a higher bearing
const SEAT = { front: R1 - 0.45, plinth: R1 - 0.55, top: 0.45, back: 0.95 };
const FROSTED = [150 * D, 127 * D];                 // the two frosted panels' bearings
const FROST = { y: 1.48, high: 0.78, wide: 0.72 };
const CONSOLE_B = 159.5 * D;
const CONSOLE = { y: 1.32, high: 0.5, wide: 0.92, out: 0.12 };
// The bed: from the forward end wall at radius r, straight along the wall's normal, in two sections.
const BED = { r: 4.15, long: 1.65, wide: 0.7, top: 0.72, thick: 0.1 };
const BED_END = A0 + Math.atan2(BED.long, BED.r);   // the bearing of its free end
const KOLTO_SECONDS = 2.4;
const KOLTO_LIGHT = [0.2, 1.2];                     // the kolto's green light, down and up
const BAY_LIGHT = { color: '#E4EEF2', power: 5.0, reach: 7.5, decay: 1.2 };

///////////////
// The areas, with the furniture's blocks
///////////////

const MARGIN = 0.15;
// The lockers' block reaches past their frame and the handles on their doors.
const LOCKER_OUT = [LOCKERS.x[1] + 0.08, 0.03];
const DORM_BLOCKS = [
  { at: [(LOCKERS.x[0] + LOCKER_OUT[0]) / 2, (LOCKERS.z[0] + LOCKERS.z[1]) / 2], half: [(LOCKER_OUT[0] - LOCKERS.x[0]) / 2 + MARGIN + 0.02, (LOCKERS.z[1] - LOCKERS.z[0]) / 2 + LOCKER_OUT[1] + MARGIN + 0.02] },
  { at: CHEST.at, half: [CHEST.half[0] + MARGIN, CHEST.half[1] + MARGIN] },
];
const BED_BLOCK = { kind: 'ring', at: MED.at, r0: BED.r - BED.wide / 2 - MARGIN, r1: Math.hypot(BED.r + BED.wide / 2, BED.long) + MARGIN, a0: A0, a1: BED_END + 0.1 / BED.r };
// The turret access's forward wall (aft.js) crosses the doorway's aft jamb at z -5.0: the feet keep
// 0.2 m off it, and the way through stays 0.75 m wide.
const ACCESS_FORE = LAYOUT.aft.access.z[1];
const JAMB = [STEP - 0.1, ACCESS_FORE + 0.2];       // the block's aft and forward edges, z
const JAMB_BLOCK = { at: [MED.door[0] + 0.2, (JAMB[0] + JAMB[1]) / 2], half: [0.5, (JAMB[1] - JAMB[0]) / 2] };
// The bed's anchor: at its free end, looking along it to the wall.
const BED_STAND = pol(BED_END + 0.32 / BED.r, BED.r + 0.1);
const BED_LOOK = Math.atan2(along(A0)[0], along(A0)[2]);
export const AREAS = PLAN_AREAS.quarters.map((area) => {
  if (area.id === 'portdorm') return { ...area, blocks: [...(area.blocks ?? []), ...DORM_BLOCKS] };
  if (area.id === 'stbddorm') return { ...area, blocks: [...(area.blocks ?? []), ...DORM_BLOCKS.map((one) => ({ ...one, at: [-one.at[0], one.at[1]] }))] };
  if (area.id === 'medbay') return { ...area, blocks: [...(area.blocks ?? []), BED_BLOCK, JAMB_BLOCK], anchors: { ...area.anchors, bed: { at: BED_STAND, facing: BED_LOOK } } };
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

// The pale-blue lit panel over a bunk (32, 33): frosted light, brightest in its middle, a faint
// pattern of rings in it, a darker frame.
function palePanel(pen, w, h) {
  const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
  g.addColorStop(0, '#F2FAFF');
  g.addColorStop(0.55, '#BFE2F4');
  g.addColorStop(1, '#6FA6C8');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(70, 130, 170, 0.35)';
  pen.lineWidth = w * 0.02;
  for (const [x, y, r] of [[0.5, 0.3, 0.26], [0.5, 0.72, 0.26], [0.5, 0.51, 0.08]]) {
    pen.beginPath();
    pen.arc(w * x, h * y, w * r, 0, TAU);
    pen.stroke();
  }
  pen.strokeStyle = '#3E6A86';
  pen.lineWidth = w * 0.05;
  pen.strokeRect(0, 0, w, h);
}

// The small console set in a bunk divider (32): rows of coloured keys on a dark face, a slot of
// readout over them.
function bunkConsole(pen, w, h) {
  pen.fillStyle = '#12181C';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1E3A5A';
  pen.fillRect(w * 0.1, h * 0.07, w * 0.8, h * 0.12);
  pen.fillStyle = '#5FA8E8';
  for (let i = 0; i < 7; i += 1) pen.fillRect(w * (0.13 + i * 0.106), h * 0.105, w * 0.06, h * 0.05);
  // Rows of small lights, as 32 shows them: mostly dark keys, a scatter of them lit.
  const keys = ['#FF5A4A', '#6DFFA8', '#4FA8FF', '#FFC27A', '#C77DFF'];
  for (let row = 0; row < 7; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const k = (row * 5 + col * 3) % 11;
      pen.fillStyle = k < keys.length ? keys[k] : '#2A343A';
      pen.fillRect(w * (0.11 + col * 0.1), h * (0.27 + row * 0.095), w * 0.065, h * 0.05);
    }
  }
  pen.strokeStyle = '#3A464C';
  pen.lineWidth = w * 0.04;
  pen.strokeRect(0, 0, w, h);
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

// A frosted light panel of the med bay (34): white-blue glass behind a frame, two panes across and
// three up between mullions, each pane brightest at its top and mottled a little.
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
  for (const y of [1 / 3, 2 / 3]) pen.fillRect(0, h * y - h * 0.025, w, h * 0.05);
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
  pen.fillStyle = '#5A605E';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(255, 255, 255, 0.05)';
  pen.fillRect(w / 2, 0, w / 2, h / 2);
  pen.fillRect(0, h / 2, w / 2, h / 2);
  pen.fillStyle = INSIDE.seam;
  for (const at of [0, w / 2 - 1]) {
    pen.fillRect(at, 0, 2, h);
    pen.fillRect(0, at, w, 2);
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
  const keys = ['#FF4B3E', '#6DFFA8', '#4FA8FF', '#FFC27A', '#FF7AD0', '#9CF0FF'];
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
  g.addColorStop(0, '#E8B8FF');
  g.addColorStop(0.5, '#7A3AC8');
  g.addColorStop(1, '#241040');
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
    mattress: std('#B9BEB8', { rough: 0.92, metal: 0, flat: false, emissive: '#B9BEB8', ei: 0.1 }),
    bed: std('#9EA29C', { rough: 0.55, metal: 0.25, flat: true, emissive: '#9EA29C', ei: 0.08 }),
    chest: std('#6F766C', { rough: 0.55, metal: 0.35, flat: true, emissive: '#6F766C', ei: 0.06 }),
    paleWall,
    pale: lit(palePanel, [128, 160]),
    bunkConsole: lit(bunkConsole, [96, 128]),
    circles: lit(fourCircles, [192, 192]),
    frosted: lit(frosted, [192, 208]),
    medFace: lit(medFace, [384, 160]),
  };
  return own;
}

// The shared surfaces of kit.js a room heaps its triangles into, and its own.
const SHARED = ['wall', 'deck', 'panel', 'rib', 'ceiling', 'rust', 'console', 'pipe', 'strip', 'cyan', 'gunmetal', 'green', 'trim', 'white'];
const OWN = ['mattress', 'bed', 'paleWall', 'bayDeck', 'pale', 'bunkConsole', 'circles', 'frosted', 'medFace'];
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

// The dorm's shell: the deck and the floor through its doorway, the doorway's ring and its walls
// round it, the sloping ceiling and its beams, two strip lamps, the inboard wall's ribs and
// conduits, the forward bulkhead's ribs and its small square lamp.
function dormShell(b) {
  const door = dorms.port.door;
  const span = SPAN['d-portdorm'];
  quad(b.deck, [[DX[0], 0, DZ[0]], [DX[1], 0, DZ[0]], [DX[1], 0, DZ[1]], [DX[0], 0, DZ[1]]], UP);
  quad(b.deck, [[door[0] - 0.62, 0, door[2] - 0.65], [door[0] + 0.62, 0, door[2] - 0.65], [door[0] + 0.62, 0, DZ[0]], [door[0] - 0.62, 0, DZ[0]]], UP);
  ringDoor(b, door, P, span);
  const hole = ringCut(span);
  // The aft wall: outboard of the doorway's collar, and the corner over it inboard.
  atZ(b.wall, DZ[0], door[0] + hole.half, DX[1], 1);
  const over = DX[0] + ((HIGH - hole.high) * (DX[1] - DX[0])) / (HIGH - LOW);
  if (over > DX[0]) tri(b.wall, [DX[0], hole.high, DZ[0]], [over, hole.high, DZ[0]], [DX[0], HIGH, DZ[0]], [0, 0, 1]);
  atZ(b.wall, DZ[1], DX[0], DX[1], -1);
  atX(b.wall, DX[0], DZ[0], DZ[1], 0, HIGH, 1);
  atX(b.wall, DX[1], DZ[0], DZ[1], 0, LOW, -1);
  // The ceiling, falling outboard, and its beams across under it.
  const slope = unit([DX[1] - DX[0], LOW - HIGH, 0]);
  const normal = unit([HIGH - LOW, DX[1] - DX[0], 0]);
  quad(b.ceiling, [[DX[0], HIGH, DZ[0]], [DX[1], LOW, DZ[0]], [DX[1], LOW, DZ[1]], [DX[0], HIGH, DZ[1]]], normal.map((v) => -v));
  const long = Math.hypot(DX[1] - DX[0], HIGH - LOW);
  const mid = [(DX[0] + DX[1]) / 2, (HIGH + LOW) / 2];
  for (const z of BEAMS) block(b.rib, add([mid[0], mid[1], z], normal, -BEAM.deep / 2), [slope, normal, [0, 0, 1]], [long / 2, BEAM.deep / 2, BEAM.wide / 2], ['+v']);
  // The strip lamps along the inboard part of the beams over the inner dividers (32).
  for (const [z0, z1] of INNER) {
    const x = DX[0] + 0.95;
    block(b.strip, add([x, roof(x), (z0 + z1) / 2], normal, -BEAM.deep - 0.006), [slope, normal, [0, 0, 1]], [0.75, 0.006, 0.03]);
  }
  // The inboard wall's upright ribs, a rail under the circles, and two conduits along its top.
  for (const z of RIBS) cube(b.rib, 0.06, HIGH, 0.1, DX[0] + 0.03, HIGH / 2, z, ['-u', '-v']);
  cube(b.rib, 0.04, 0.06, 0.6, DX[0] + 0.02, 0.95, CIRCLES.z, ['-u']);
  rod(b.pipe, [DX[0] + 0.09, HIGH - 0.14, DZ[0] + 0.05], [DX[0] + 0.09, HIGH - 0.14, DZ[1] - 0.05], 0.045, 8);
  rod(b.pipe, [DX[0] + 0.08, HIGH - 0.26, DZ[0] + 0.05], [DX[0] + 0.08, HIGH - 0.26, DZ[1] - 0.05], 0.03, 6);
  // The forward bulkhead's ribs across, each as long as the ceiling lets it run, and its lamp.
  for (let y = 0.35; y < HIGH - 0.1; y += 0.3) {
    const reach = Math.min(DX[1], DX[0] + ((HIGH - y - 0.04) * (DX[1] - DX[0])) / (HIGH - LOW));
    if (reach - DX[0] > 0.3) cube(b.rib, reach - DX[0] - 0.05, 0.07, 0.05, (DX[0] + reach) / 2, y, DZ[1] - 0.025, ['+w']);
  }
  cube(b.panel, 0.3, 0.3, 0.04, 9.0, 1.45, DZ[1] - 0.02, ['+w']);
  card(b.cyan, [9.0, 1.45, DZ[1] - 0.042], [0, 0, -1], 0.22, 0.22);
}

// A divider between the bunk recesses, or at an end of them (`sides`, the faces of its ends that
// are drawn): stepped, tall at the wall, its chamfer turned inboard; the inner ones carry a console
// in the chamfer and a post up to their beam.
function divider(b, [z0, z1], sides, inner) {
  const [x0, x1] = [BX, DX[1]];
  const { top, shoulder, chamfer } = DIVIDE;
  const lean = unit([-(top - shoulder), chamfer, 0]);
  const up = unit([chamfer, top - shoulder, 0]);
  quad(b.panel, [[x0, 0, z0], [x0, 0, z1], [x0, shoulder, z1], [x0, shoulder, z0]], [-1, 0, 0]);
  quad(b.panel, [[x0, shoulder, z0], [x0, shoulder, z1], [x0 + chamfer, top, z1], [x0 + chamfer, top, z0]], lean);
  quad(b.panel, [[x0 + chamfer, top, z0], [x0 + chamfer, top, z1], [x1, top, z1], [x1, top, z0]], UP);
  for (const [z, facing] of [[z0, -1], [z1, 1]]) {
    if (!sides.includes(facing)) continue;
    quad(b.panel, [[x0, 0, z], [x1, 0, z], [x1, shoulder, z], [x0, shoulder, z]], [0, 0, facing]);
    quad(b.panel, [[x0, shoulder, z], [x1, shoulder, z], [x1, top, z], [x0 + chamfer, top, z]], [0, 0, facing]);
  }
  // A trim along its shoulder and its top edge, and a kick along its foot.
  cube(b.trim, 0.03, 0.03, z1 - z0 + 0.004, x0 + 0.005, shoulder - 0.015, (z0 + z1) / 2, ['+u']);
  cube(b.trim, 0.03, 0.03, z1 - z0 + 0.004, x0 + chamfer + 0.01, top + 0.005, (z0 + z1) / 2, ['-v']);
  cube(b.rib, 0.02, 0.1, z1 - z0, x0 - 0.01, 0.05, (z0 + z1) / 2, ['+u']);
  if (!inner) return;
  // The console in the chamfer, its tell-tale, and the post.
  const c = [x0 + chamfer / 2, (shoulder + top) / 2, (z0 + z1) / 2];
  leaning(b.bunkConsole, add(c, lean, 0.006), [0, 0, 1], up, z1 - z0 - 0.08, Math.hypot(chamfer, top - shoulder) - 0.12);
  block(b.tell, add(add(add(c, up, 0.2), [0, 0, 1], (z1 - z0) / 2 - 0.05), lean, 0.008), [[0, 0, 1], up, lean], [0.018, 0.018, 0.004], ['-w']);
  const postTop = roof(POST_X) - BEAM.deep;
  cube(b.rib, 0.1, postTop - top, 0.1, POST_X, (top + postTop) / 2, (z0 + z1) / 2, ['-v']);
}

// A bunk in its recess about z: the box bed, its front rail, the mattress and its raised pillow
// end, and the pale-blue lit panel on the wall over it in a frame.
function bunk(b, z) {
  const half = BUNK.wide / 2;
  const [x0, x1] = [BX, DX[1]];
  const base = BUNK.top - 0.12;
  quad(b.panel, [[x0 + 0.03, 0.08, z - half], [x0 + 0.03, 0.08, z + half], [x0 + 0.03, base, z + half], [x0 + 0.03, base, z - half]], [-1, 0, 0]);
  cube(b.rib, 0.04, 0.08, BUNK.wide, x0 + 0.05, 0.04, z, ['+u', '-v']);
  cube(b.gunmetal, RAIL, 0.2, BUNK.wide, x0 + RAIL / 2, BUNK.top - 0.02, z, ['+u', '-v']);
  cube(b.mattress, x1 - x0 - RAIL - 0.03, 0.12, BUNK.wide - 0.06, (x0 + RAIL + x1 - 0.03) / 2, base + 0.06, z, ['-v']);
  const tilt = 15 * D;
  block(b.mattress, [x1 - 0.3, BUNK.top + 0.045, z], [[Math.cos(tilt), Math.sin(tilt), 0], [-Math.sin(tilt), Math.cos(tilt), 0], [0, 0, 1]], [0.24, 0.05, half - 0.07], ['-v']);
  const [py, ph, pw] = [PANEL.y, PANEL.high, PANEL.wide];
  card(b.pale, [x1 - 0.012, py, z], [-1, 0, 0], pw, ph);
  for (const [dy, dz, h, w] of [[ph / 2 + 0.025, 0, 0.05, pw + 0.1], [-ph / 2 - 0.025, 0, 0.05, pw + 0.1], [0, pw / 2 + 0.025, ph, 0.05], [0, -pw / 2 - 0.025, ph, 0.05]]) cube(b.rib, 0.04, h, w, x1 - 0.02, py + dy, z + dz, ['+u']);
}

// The two tall lockers against the inboard wall: grey-green doors in a dark frame, each with its
// vents, its handle and a small cyan lamp, under a rust band.
function lockers(b) {
  const [x0, x1] = LOCKERS.x;
  const [z0, z1] = LOCKERS.z;
  const high = LOCKERS.high;
  cube(b.rib, x1 - x0, high + 0.06, z1 - z0 + 0.06, (x0 + x1) / 2, (high + 0.06) / 2, (z0 + z1) / 2, ['-u', '-v']);
  const doors = 2;
  const wide = (z1 - z0) / doors;
  for (let i = 0; i < doors; i += 1) {
    const zc = z0 + wide * (i + 0.5);
    cube(b.green, 0.03, high - 0.08, wide - 0.05, x1 + 0.015, high / 2, zc, ['-u']);
    for (let k = 0; k < 4; k += 1) cube(b.rib, 0.008, 0.025, wide * 0.5, x1 + 0.034, high - 0.3 - k * 0.06, zc, ['-u']);
    cube(b.gunmetal, 0.03, 0.22, 0.03, x1 + 0.045, high * 0.5, zc + wide / 2 - 0.08, ['-u']);
    cube(b.cyan, 0.006, 0.03, 0.05, x1 + 0.034, high * 0.62, zc - wide / 2 + 0.09, ['-u']);
  }
  cube(b.trim, 0.012, 0.06, z1 - z0, x1 + 0.036, high * 0.78, (z0 + z1) / 2, ['-u']);
}

// The dorm's statics, the port dorm's; the starboard dorm takes them mirrored.
function dormStatics() {
  const b = heaps();
  dormShell(b);
  DIVIDERS.forEach((span, i) => {
    const end = i === 0 || i === DIVIDERS.length - 1;
    divider(b, span, i === 0 ? [1] : i === DIVIDERS.length - 1 ? [-1] : [-1, 1], !end);
  });
  for (const z of BUNK.z) bunk(b, z);
  lockers(b);
  card(b.circles, [DX[0] + 0.012, CIRCLES.y, CIRCLES.z], [1, 0, 0], CIRCLES.size, CIRCLES.size);
  cube(b.rib, 0.008, CIRCLES.size + 0.1, CIRCLES.size + 0.1, DX[0] + 0.004, CIRCLES.y, CIRCLES.z, ['-u']);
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
  const b = { chest: bin(), rib: bin(), rust: bin(), inner: bin(), lamp: bin() };
  cube(b.rib, hx * 2 - 0.04, 0.05, hz * 2 - 0.04, 0, 0.025, 0, ['-v']);
  cube(b.chest, hx * 2, rim - 0.05, hz * 2, 0, (rim + 0.05) / 2, 0, ['-v', '+v']);
  cube(b.rust, hx * 2 + 0.006, 0.06, hz * 2 + 0.006, 0, rim * 0.55, 0, ['-v', '+v']);
  for (const x of [-hx, hx]) for (const z of [-hz, hz]) cube(b.rib, 0.04, rim - 0.05, 0.04, x, (rim + 0.05) / 2, z, ['-v']);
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
  const span = AO + 4 * D - A0;
  for (let i = 0; i < SEG; i += 1) {
    const [a, c] = [A0 + (span * i) / SEG, A0 + (span * (i + 1)) / SEG];
    const floor = [pol(a, R0), pol(c, R0), pol(c, R1), pol(a, R1)];
    const ceiling = floor.map(([x, , z]) => [x, MROOF, z]);
    for (const planes of [FORE_OF_STEP, AFT_OF_STEP]) {
      cutPlate(b.bayDeck, floor, UP, planes);
      cutPlate(b.ceiling, ceiling, [0, -1, 0], planes);
    }
  }
  quad(b.bayDeck, [[LAYOUT.aft.half, 0, STEP], [FACE_X + 0.02, 0, STEP], [FACE_X + 0.02, 0, MED.door[2] + 0.55], [LAYOUT.aft.half, 0, MED.door[2] + 0.55]], UP);
  // The curved walls, their plate laid in metres along the curve.
  const wall = (r, end, facing) => {
    const steps = Math.ceil((SEG * (end - A0)) / (AO - A0));
    for (let i = 0; i < steps; i += 1) {
      const [a, c] = [A0 + ((end - A0) * i) / steps, A0 + ((end - A0) * (i + 1)) / steps];
      const [ua, uc] = [r * (a - A0), r * (c - A0)];
      const [na, nc] = [outward(a).map((v) => v * facing), outward(c).map((v) => v * facing)];
      quad(b.paleWall, [pol(a, r), pol(c, r), pol(c, r, MROOF), pol(a, r, MROOF)], outward((a + c) / 2).map((v) => v * facing), [[ua, 0], [uc, 0], [uc, MROOF], [ua, MROOF]], [na, nc, nc, na]);
    }
  };
  wall(R0, AI, 1);
  wall(R1, AO, -1);
  quad(b.paleWall, [pol(A0, R0), pol(A0, R1), pol(A0, R1, MROOF), pol(A0, R0, MROOF)], along(A0), [[0, 0], [R1 - R0, 0], [R1 - R0, MROOF], [0, MROOF]]);
  // The step round the turret access: across at the door's aft jamb, then the aft end.
  const endZ = MZ - Math.sqrt(R1 * R1 - END_X * END_X);
  quad(b.paleWall, [[STEP_X, 0, STEP], [END_X, 0, STEP], [END_X, MROOF, STEP], [STEP_X, MROOF, STEP]], [0, 0, 1], [[0, 0], [END_X - STEP_X, 0], [END_X - STEP_X, MROOF], [0, MROOF]]);
  quad(b.paleWall, [[END_X, 0, STEP], [END_X, 0, endZ], [END_X, MROOF, endZ], [END_X, MROOF, STEP]], [1, 0, 0], [[0, 0], [STEP - endZ, 0], [STEP - endZ, MROOF], [0, MROOF]]);
  // The doorway: KOTOR's ring, cut off at the aft jamb and short of the hold's aft doorway.
  const frame = { rib: bin(), strip: bin() };
  ringDoor(frame, MED.door, -P / 2, SPAN['d-medbay']);
  for (const name of ['rib', 'strip']) cutHeap(frame[name], b[name], [(p) => FORE - p[2], (p) => p[2] - STEP]);
  // The ceiling's curved strip lamp, in straight runs.
  const runs = 7;
  const [s0, s1] = [A0 + 5 * D, AI - 4 * D];
  for (let i = 0; i < runs; i += 1) {
    const [a, c] = [s0 + ((s1 - s0) * i) / runs, s0 + ((s1 - s0) * (i + 1)) / runs - 0.6 * D];
    const [p, q] = [pol(a, 4.45), pol(c, 4.45)];
    const dir = [q[0] - p[0], 0, q[2] - p[2]];
    const long = Math.hypot(dir[0], dir[2]);
    const mid = [(p[0] + q[0]) / 2, 0, (p[2] + q[2]) / 2];
    block(b.rib, [mid[0], MROOF - 0.03, mid[2]], [dir, UP, cross(dir, UP)], [long / 2 + 0.03, 0.03, 0.09], ['+v']);
    block(b.strip, [mid[0], MROOF - 0.062, mid[2]], [dir, UP, cross(dir, UP)], [long / 2, 0.004, 0.06], ['+v']);
  }
  // The ribs where the walls meet the ceiling.
  for (const [r, end, inset] of [[R0, AI, 0.04], [R1, AO, -0.04]]) {
    for (let i = 0; i < 12; i += 1) {
      const [a, c] = [A0 + ((end - A0) * i) / 12, A0 + ((end - A0) * (i + 1)) / 12];
      const [p, q] = [pol(a, r + inset), pol(c, r + inset)];
      block(b.rib, [(p[0] + q[0]) / 2, MROOF - 0.05, (p[2] + q[2]) / 2], [[q[0] - p[0], 0, q[2] - p[2]], UP, outward((a + c) / 2)], [Math.hypot(q[0] - p[0], q[2] - p[2]) / 2, 0.05, 0.04], ['+v']);
    }
  }
}

// The curved bench along the outer wall (34): its plinth with a row of small lamps, its panelled
// front, its padded edge and seat and a sloping back against the wall, the seams across it, and its
// aft end.
function bench(b) {
  const steps = SEG;
  for (let i = 0; i < steps; i += 1) {
    const [a, c] = [A0 + ((AB - A0) * i) / steps, A0 + ((AB - A0) * (i + 1)) / steps];
    const m = (a + c) / 2;
    const into = outward(m).map((v) => -v);
    const ring = (r, y) => [pol(a, r, y), pol(c, r, y)];
    const strip = (heap, [p0, p1], [q0, q1], n) => quad(heap, [p0, p1, q1, q0], n);
    strip(b.rib, ring(SEAT.plinth, 0), ring(SEAT.plinth, 0.12), into);
    strip(b.rib, ring(SEAT.plinth, 0.12), ring(SEAT.front, 0.12), UP);
    strip(b.white, ring(SEAT.front, 0.12), ring(SEAT.front, SEAT.top - 0.04), into);
    strip(b.gunmetal, ring(SEAT.front - 0.03, SEAT.top - 0.04), ring(SEAT.front - 0.03, SEAT.top + 0.02), into);
    strip(b.gunmetal, ring(SEAT.front - 0.03, SEAT.top + 0.02), ring(SEAT.front + 0.02, SEAT.top + 0.02), UP);
    strip(b.white, ring(SEAT.front + 0.02, SEAT.top), ring(R1 - 0.12, SEAT.top), UP);
    strip(b.white, ring(R1 - 0.12, SEAT.top), ring(R1 - 0.02, SEAT.back), unit([into[0] * 0.5, 0.1, into[2] * 0.5]));
    strip(b.rib, ring(R1 - 0.02, SEAT.back), ring(R1 - 0.02, SEAT.back + 0.05), into);
    if (i % 3 === 1) {
      block(b.rib, pol(m, SEAT.front - 0.004, (0.12 + SEAT.top) / 2), [along(m), UP, outward(m)], [0.012, (SEAT.top - 0.16) / 2, 0.006]);
      block(b.strip, pol(m, SEAT.plinth - 0.003, 0.06), [along(m), UP, outward(m)], [0.05, 0.02, 0.004], ['+w']);
    }
  }
  const n = along(AB);
  quad(b.white, [pol(AB, SEAT.front), pol(AB, R1), pol(AB, R1, SEAT.top), pol(AB, SEAT.front, SEAT.top)], n);
  quad(b.rib, [pol(AB, SEAT.plinth), pol(AB, SEAT.front), pol(AB, SEAT.front, 0.12), pol(AB, SEAT.plinth, 0.12)], n);
  tri(b.white, pol(AB, R1 - 0.12, SEAT.top), pol(AB, R1, SEAT.top), pol(AB, R1 - 0.02, SEAT.back), n);
}

// A frosted light panel set in the outer wall over the bench, in a deep frame.
function frostedPanel(b, bearing) {
  const n = outward(bearing).map((v) => -v);
  card(b.frosted, pol(bearing, R1 - 0.015, FROST.y), n, FROST.wide, FROST.high);
  const right = along(bearing).map((v) => -v);
  for (const [du, dv, hu, hv] of [[0, FROST.high / 2 + 0.04, FROST.wide / 2 + 0.08, 0.04], [0, -FROST.high / 2 - 0.04, FROST.wide / 2 + 0.08, 0.04], [FROST.wide / 2 + 0.04, 0, 0.04, FROST.high / 2], [-FROST.wide / 2 - 0.04, 0, 0.04, FROST.high / 2]]) {
    block(b.rib, add(add(pol(bearing, R1 - 0.04), right, du), [0, FROST.y + dv, 0]), [right, UP, n], [hu, hv, 0.04], ['-w']);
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
  const c = pol(CONSOLE_B, R1 - CONSOLE.out, CONSOLE.y);
  block(b.console, add(c, n, -0.06), [right, up, n], [CONSOLE.wide / 2 + 0.04, CONSOLE.high / 2 + 0.04, 0.06], ['-w']);
  leaning(b.medFace, add(add(c, right, -CONSOLE.wide * 0.18), n, 0.002), right, up, CONSOLE.wide * 0.6, CONSOLE.high - 0.06);
  block(b.gunmetal, pol(CONSOLE_B, R1 - 0.12, CONSOLE.y - CONSOLE.high / 2 - 0.12), [right, UP, n0], [CONSOLE.wide / 2, 0.03, 0.1]);
  block(b.tell, add(add(add(c, right, CONSOLE.wide / 2 - 0.05), up, CONSOLE.high / 2 - 0.02), n, 0.004), [right, up, n], [0.02, 0.012, 0.003], ['-w']);
  return { c, right, up, n };
}

// The treatment bed (34): two flat grey sections on a dark frame, jutting from the forward end
// wall on a bracket and one pedestal, the free section a little raised; returns how to place
// things along it, for the kolto lamps.
function bed(b) {
  const out = along(A0);
  const side = outward(A0);
  const start = pol(A0, BED.r);
  const at = (d, s, y) => add(add(start, out, d), side, s).map((v, i) => (i === 1 ? y : v));
  const half = BED.wide / 2;
  const axes = [out, UP, side];
  block(b.gunmetal, at(BED.long / 2, 0, BED.top - BED.thick - 0.04), axes, [BED.long / 2 - 0.05, 0.04, half - 0.06]);
  block(b.bed, at(0.47, 0, BED.top - BED.thick / 2), axes, [0.43, BED.thick / 2, half], ['-v']);
  const tilt = 4 * D;
  const [u, v] = [add(out.map((k) => k * Math.cos(tilt)), UP, Math.sin(tilt)), add(out.map((k) => -k * Math.sin(tilt)), UP, Math.cos(tilt))];
  block(b.bed, at(1.29, 0, BED.top - BED.thick / 2 + 0.02), [u, v, side], [0.35, BED.thick / 2, half], ['-v']);
  block(b.rib, at(0.06, 0, (BED.top - BED.thick - 0.08 + 0.2) / 2), axes, [0.06, (BED.top - BED.thick - 0.08 - 0.2) / 2, half - 0.08], ['-u']);
  block(b.rib, at(0.12, 0, 0.1), axes, [0.12, 0.1, half - 0.1], ['-v', '-u']);
  block(b.gunmetal, at(0.8, 0, (BED.top - BED.thick - 0.08) / 2), axes, [0.12, (BED.top - BED.thick - 0.08) / 2, 0.12], ['-v']);
  block(b.rib, at(0.8, 0, 0.02), axes, [0.25, 0.02, 0.22], ['-v']);
  for (const s of [-1, 1]) block(b.rib, at(1.58, s * (half - 0.02), BED.top + 0.06), axes, [0.05, 0.03, 0.03], ['-v']);
  return { at, axes, half };
}

// The med bay: its statics, the bed's kolto lamps, the kolto light, the console's screen with the
// console as the part worked, and the room's lamp.
function medbayRoom(zone, tell) {
  const b = heaps();
  bayShell(b);
  bench(b);
  for (const bearing of FROSTED) frostedPanel(b, bearing);
  const face = consoleHousing(b);
  const frame = bed(b);
  pour(zone, b, 'ebonhawk-medbay', tell);
  // The kolto lamps along the bed's long edges and under it.
  const lamps = bin();
  for (const s of [-1, 1]) block(lamps, frame.at(BED.long / 2, s * (frame.half + 0.006), BED.top - BED.thick - 0.02), frame.axes, [BED.long / 2 - 0.1, 0.012, 0.006]);
  block(lamps, frame.at(BED.long / 2, 0, BED.top - BED.thick - 0.081), frame.axes, [BED.long / 2 - 0.15, 0.002, 0.05], ['+v']);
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

// The room last built, which the tips read: tip() is handed nothing, so whether each lid is open
// and the kolto up is read from where the room keeps it, and a room built again reads afresh.
let built = null;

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
  built = room;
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
const sent = (pick) => !!(built && pick(built)?.want);

export const controls = [
  {
    id: 'quarters-footlocker-port', part: 'ebonhawk-footlocker-port', kind: 'lid', label: 'Footlocker: open it', seconds: LID_SECONDS,
    tip: () => (sent((room) => room.chests?.port) ? 'Footlocker: close it' : 'Footlocker: open it'),
    move: sends((room) => room.chests?.port),
  },
  {
    id: 'quarters-footlocker-stbd', part: 'ebonhawk-footlocker-stbd', kind: 'lid', label: 'Footlocker: open it', seconds: LID_SECONDS,
    tip: () => (sent((room) => room.chests?.stbd) ? 'Footlocker: close it' : 'Footlocker: open it'),
    move: sends((room) => room.chests?.stbd),
  },
  {
    id: 'medbay-kolto', part: 'ebonhawk-kolto', kind: 'switch', label: 'Med console: bring the kolto up', seconds: KOLTO_SECONDS,
    tip: () => (sent((room) => room.kolto) ? 'Med console: power the kolto down' : 'Med console: bring the kolto up'),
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
