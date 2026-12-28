// The Kestrel's hold, and the bulkhead between it and the cockpit (design.md, section 6; frames 16,
// 25, 36-40). A courier's small hold under the cargo hump, built as a spaceplane's bay is: a
// quilted liner between frames every half metre (38), longeron rails along both sides with a pipe
// run under the upper one, a light line down the middle of the ceiling and along the seam of the
// spine hatch's two doors overhead (39). Forward, the bulkhead: the hatch through to the cockpit
// with a step up to it, a 2 x 2 grid of stowage lockers either side with their labels, contents
// cards and latches (37), a fire extinguisher and a first-aid kit low by the hatch. The floor is
// tie-down tracks with rings every half metre and roller strips between (40). The cargo keeps to
// the side bays, out of the walk (x +-HOLD.walk): parcels strapped in an orange cradle at the aft
// end, a crate chained down with tensioners opposite the cargo door, parcels behind a cargo net,
// a strapped stack forward; a folding jump seat in red webbing on the -x wall (40). On the +x side
// aft of the wing, the cargo door from inside (25, 16): its frame, ribs, round window and handle;
// it swings up on its head as the hull's door does, and while it stands open the opening shows
// the hangar.
//
// What this file gives, as every part of the inside does:
//   AREAS and DOORWAYS     the hold, and the hatch from the cockpit
//   build({ zones })       builds into zones.hold (and the bulkhead's cockpit face, with the hatch
//                          door folded back against it, into zones.cockpit); returns what idle
//                          moves, with `cargo`, how far open the cargo door is (0 to 1), which the
//                          entry hands to hull.js cargo()
//   controls               the cargo door's handle (kestrel-cargo)
//   idle(t, own, drive)    the door swung to `cargo`, shut and held shut in flight
import { THREE, std, basic, canvasTex } from '../../../storyboard/rig.js';
import { relief, roundedBox, wear } from '../../../storyboard/shipkit.js';
import { PAL, FACE, batch, barMatrix, pool, hash, smooth, clamp, motion } from './kit.js';
import { HOLD_AREA, HATCH, HOLD, BULKHEAD, COCKPIT, CARGO, SPINE, widthAt } from './plan.js';

export const AREAS = [HOLD_AREA];
export const DOORWAYS = [HATCH];

///////////////
// Measurements
///////////////

// Every number here is the plan's, or set out from it for this file alone.
const F = HOLD.floor;                               // the floor
const C = HOLD.ceiling;                             // the ceiling under the hump
const ZA = HOLD.aft;                                // the aft wall
const HZ = BULKHEAD.z - 0.04;                       // the bulkhead's hold face
const CZ = BULKHEAD.z + 0.028;                      // its cockpit face, just proud of the tub's own
const H = BULKHEAD.hatch.half;                      // half the hatch's width
const SILL = BULKHEAD.hatch.low;                    // the hatch's sill, the tub's floor
const TOP = BULKHEAD.hatch.high;                    // its head, at the ceiling
const STEP = { top: SILL, z: [HZ - 0.21, HZ] };      // the step up to it on the hold side (design.md); its top is the sill's
const BAY = HOLD.walk + 0.15;                       // where the side bays' cargo begins, clear of the walk by the eye's near plane and more
const LINER = 0.04;                                 // the liner off the skin
const FIRST = Math.floor(HZ * 2) / 2;               // the first frame aft of the bulkhead
const RIBS = Array.from({ length: 1 + Math.round((FIRST - (ZA + 0.1)) / 0.5) }, (_, k) => FIRST - 0.5 * k);
const WAIST = F + 0.95;                             // the lower longeron, at the waist
const RECESS = 0.14;                                // how far the spine hatch's doors stand over the ceiling
const SPAN = (CARGO.z[0] + CARGO.z[1]) / 2;         // the cargo door's middle along z
const HINGE_X = widthAt(SPAN, (CARGO.sill + CARGO.head) / 2);  // its hinge's x, where hull.js hangs the door
const WINDOW = { y: 2.8, r: 0.14 };                 // the round window in it (frame 25)
const SHUT = 1.6;                                   // seconds the door takes to close itself in flight

// The liner's face at station z and height y (a half-width).
const inner = (z, y) => Math.max(0.2, widthAt(z, y) - LINER);
// Whether a cell of the +x wall lies in the cargo door's opening.
const inDoor = (z0, z1, y0, y1) => Math.min(z0, z1) >= CARGO.z[0] - 1e-6 && Math.max(z0, z1) <= CARGO.z[1] + 1e-6 && y0 >= CARGO.sill - 1e-6 && y1 <= CARGO.head + 1e-6;
const doorBand = (z) => z > CARGO.z[0] - 0.01 && z < CARGO.z[1] + 0.01;
const inSpine = (z) => z > SPINE.z[0] - 1e-6 && z < SPINE.z[1] + 1e-6;

const WALL_Y = [...new Set([F, CARGO.sill, 1.9, 2.1, 2.3, 2.5, 2.7, 2.9, 3.1, CARGO.head, 3.4, 3.52, C])].sort((a, b) => a - b);
const WALL_Z = [...new Set([ZA, ...RIBS, CARGO.z[0], CARGO.z[1], SPINE.z[0], SPINE.z[1], HZ])].sort((a, b) => a - b);
const BAYS = [ZA, ...[...RIBS].reverse(), HZ];

///////////////
// Pictures
///////////////

// Words in a box `maxW` pixels wide, made smaller until they fit.
function fit(pen, words, x, y, maxW, size, color, align = 'center', weight = 700) {
  let px = size;
  pen.font = `${weight} ${Math.round(px)}px ${FACE}`;
  const wide = pen.measureText(words).width;
  if (wide > maxW) px = Math.max(6, (px * maxW) / wide);
  pen.font = `${weight} ${Math.round(px)}px ${FACE}`;
  pen.fillStyle = color;
  pen.textAlign = align;
  pen.textBaseline = 'middle';
  pen.fillText(words, x, y);
}

// The liner between two frames: quilted insulation blanket in pale grey, stitched in bands,
// a seam round its edge and press studs along it (38, 40).
function drawLiner(pen, w, h) {
  pen.fillStyle = '#9EA3A1';
  pen.fillRect(0, 0, w, h);
  const bands = 7;
  for (let i = 0; i < bands; i += 1) {
    const y0 = (h * i) / bands;
    const fade = pen.createLinearGradient(0, y0, 0, y0 + h / bands);
    fade.addColorStop(0, '#888D8B');
    fade.addColorStop(0.5, '#B2B7B4');
    fade.addColorStop(1, '#888D8B');
    pen.fillStyle = fade;
    pen.fillRect(6, y0, w - 12, h / bands);
  }
  pen.strokeStyle = 'rgba(70,74,78,0.55)';
  pen.lineWidth = 2;
  pen.setLineDash([6, 5]);
  for (let i = 1; i < bands; i += 1) {
    pen.beginPath();
    pen.moveTo(8, (h * i) / bands);
    pen.lineTo(w - 8, (h * i) / bands);
    pen.stroke();
  }
  pen.setLineDash([]);
  pen.strokeStyle = 'rgba(60,64,68,0.7)';
  pen.lineWidth = 4;
  pen.strokeRect(5, 5, w - 10, h - 10);
  pen.fillStyle = '#7A8084';
  for (let i = 0; i < 9; i += 1) {
    const y = 18 + ((h - 36) * i) / 8;
    for (const x of [14, w - 14]) {
      pen.beginPath();
      pen.arc(x, y, 4, 0, Math.PI * 2);
      pen.fill();
    }
  }
}

// How far the same liner stands off the wall, light the furthest: each band puffed between its
// stitching, puckered where the thread draws it in, sunk at the seam round its edge.
function drawQuilt(pen, w, h) {
  const bands = 7;
  const high = h / bands;
  for (let y = 0; y < h; y += 1) {
    const up = Math.sin((Math.PI * ((y + 0.5) % high)) / high) ** 0.6;
    for (let x = 0; x < w; x += 2) {
      const edge = clamp((Math.min(x, w - x) - 6) / 34) ** 0.5;
      const pucker = 0.1 * (1 - up) * Math.sin((x * Math.PI) / 11 + Math.floor(y / high) * 2);
      const level = Math.round(255 * clamp(0.1 + 0.75 * up * edge + pucker));
      pen.fillStyle = `rgb(${level}, ${level}, ${level})`;
      pen.fillRect(x, y, 2, 1);
    }
  }
}

// Floor plating a metre square: four panels, countersunk screws along the seams; its tread is the
// photographed plate it wears.
function drawFloor(pen, w, h) {
  pen.fillStyle = '#474C52';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#25292D';
  pen.lineWidth = 4;
  for (const v of [0, w / 2]) {
    pen.beginPath();
    pen.moveTo(v, 0);
    pen.lineTo(v, h);
    pen.moveTo(0, v);
    pen.lineTo(w, v);
    pen.stroke();
  }
  pen.fillStyle = '#9AA1A8';
  for (let i = 0; i < 16; i += 1) {
    for (const [x, y] of [[6, (i * h) / 16 + 6], [w / 2 + 6, (i * h) / 16 + 6], [(i * w) / 16 + 6, 6], [(i * w) / 16 + 6, h / 2 + 6]]) {
      pen.beginPath();
      pen.arc(x, y, 2.2, 0, Math.PI * 2);
      pen.fill();
    }
  }
}

// Grey structure plate a metre square: two panels with rows of rivets (33).
function drawPlate(pen, w, h) {
  pen.fillStyle = '#868D94';
  pen.fillRect(0, 0, w, h);
  const shade = pen.createLinearGradient(0, 0, w, h);
  shade.addColorStop(0, 'rgba(255,255,255,0.08)');
  shade.addColorStop(1, 'rgba(0,0,0,0.12)');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#5E656C';
  pen.lineWidth = 3;
  pen.strokeRect(2, 2, w - 4, h - 4);
  pen.beginPath();
  pen.moveTo(0, h / 2);
  pen.lineTo(w, h / 2);
  pen.stroke();
  pen.fillStyle = '#B4BAC0';
  for (let i = 0; i < 24; i += 1) {
    for (const y of [10, h / 2 - 9, h / 2 + 9, h - 10]) {
      pen.beginPath();
      pen.arc(8 + (i * (w - 16)) / 23, y, 2.4, 0, Math.PI * 2);
      pen.fill();
    }
  }
}

// The cargo door's inner lining: a lighter panel, its edge seam and fasteners.
function drawDoor(pen, w, h) {
  pen.fillStyle = '#B9BEC2';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#6E757B';
  pen.lineWidth = 5;
  pen.strokeRect(10, 10, w - 20, h - 20);
  pen.fillStyle = '#5C6268';
  for (let i = 0; i < 12; i += 1) {
    for (const [x, y] of [[22 + (i * (w - 44)) / 11, 22], [22 + (i * (w - 44)) / 11, h - 22], [22, 22 + (i * (h - 44)) / 11], [w - 22, 22 + (i * (h - 44)) / 11]]) {
      pen.beginPath();
      pen.arc(x, y, 3, 0, Math.PI * 2);
      pen.fill();
    }
  }
}

// A lamp's diffuser across its width: full light in the middle, falling off toward its frame, fine
// ribs along it.
function drawLens(pen, w, h) {
  for (let x = 0; x < w; x += 1) {
    const k = Math.min(1, (1 - Math.abs((2 * x + 1) / w - 1)) * 2.2) ** 0.5 * (x % 4 ? 1 : 0.95);
    pen.fillStyle = `rgb(${Math.round(150 + 93 * k)}, ${Math.round(162 + 85 * k)}, ${Math.round(184 + 71 * k)})`;
    pen.fillRect(x, 0, 1, h);
  }
}

// A parcel's side: corrugated card, the operator's orange tape round it with FARLINE PARCEL on it,
// a shipping label with its barcode.
function drawParcel(pen, w, h) {
  pen.fillStyle = '#B28C5C';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(120,88,52,0.35)';
  pen.lineWidth = 1;
  for (let x = 3; x < w; x += 7) {
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.lineTo(x, h);
    pen.stroke();
  }
  pen.strokeStyle = '#7E6040';
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
  const ty = h * 0.4;
  const th = h * 0.22;
  pen.fillStyle = PAL.accent;
  pen.fillRect(0, ty, w, th);
  fit(pen, 'FARLINE PARCEL', w / 2, ty + th / 2, w * 0.86, th * 0.72, '#FFFFFF');
  pen.fillStyle = '#F2F0E8';
  pen.fillRect(w * 0.06, h * 0.07, w * 0.36, h * 0.25);
  pen.fillStyle = '#1A1A1A';
  for (let i = 0; i < 16; i += 1) pen.fillRect(w * 0.08 + i * w * 0.019, h * 0.18, (i % 3) + 1, h * 0.11);
  fit(pen, 'KS-07', w * 0.24, h * 0.12, w * 0.3, h * 0.07, '#1A1A1A');
  fit(pen, 'THIS WAY UP', w * 0.74, h * 0.86, w * 0.4, h * 0.08, '#4A3420');
}

// The spares crate's side: grey-green ply on battens, stencilled.
function drawCrate(pen, w, h) {
  pen.fillStyle = '#5E6A55';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(30,36,28,0.5)';
  pen.lineWidth = 2;
  for (let y = 0; y < h; y += h / 5) {
    pen.beginPath();
    pen.moveTo(0, y);
    pen.lineTo(w, y);
    pen.stroke();
  }
  pen.strokeStyle = '#3A4434';
  pen.lineWidth = 10;
  pen.strokeRect(5, 5, w - 10, h - 10);
  fit(pen, 'KS-07  SPARES', w / 2, h * 0.38, w * 0.8, h * 0.2, '#E6E2CF');
  fit(pen, 'FRAGILE  -  LASH AT 4 POINTS', w / 2, h * 0.66, w * 0.8, h * 0.11, '#E6E2CF');
}

// The stowage lockers' faces (37): white doors, the hinge along the foot, a black label plate
// with the locker's number, grey hook-and-loop pads, a contents card, one with a red patch.
// Numbers and contents are the Kestrel's own.
const LOCKERS = [
  { label: 'FP11A', lines: ['TIE-DOWN STRAPS   6', 'RATCHETS   4', 'EDGE GUARDS   8'] },
  { label: 'FP11B', lines: ['CARGO NET   1', 'SPARE HOOKS   12'] },
  { label: 'FP12A', lines: ['MANIFESTS', 'SEALS   40', 'TAGS'] },
  { label: 'FP12B', lines: ['TOOL ROLL', 'TORCH   2', 'SPARE FUSES'] },
  { label: 'FP21A', patch: 'CREW 2 CLOTHING' },
  { label: 'FP21B', lines: ['WATER   6', 'RATIONS   4'] },
  { label: 'FP22A', lines: ['O2 MASKS   2', 'SUIT HOSES'] },
  { label: 'FP22B', lines: ['SPARE LAMPS', 'BATTERIES   8'] },
];
const CELL = [330, 300];                            // a locker's face in the atlas, pixels
function drawLocker(pen, w, h, locker) {
  const face = pen.createLinearGradient(0, 0, 0, h);
  face.addColorStop(0, '#E4E7E7');
  face.addColorStop(1, '#C8CDCE');
  pen.fillStyle = face;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#B9BEC0';
  pen.fillRect(0, 0, w, 20);
  pen.fillStyle = '#8B9194';
  for (let x = 30; x < w - 30; x += 26) pen.fillRect(x, 8, 14, 4);
  pen.fillStyle = '#BDC2C4';
  pen.fillRect(16, h - 30, w - 32, 20);
  pen.fillStyle = '#80868A';
  for (let x = 22; x < w - 30; x += 24) pen.fillRect(x, h - 27, 12, 14);
  pen.strokeStyle = '#8E9497';
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
  pen.fillStyle = '#121416';
  pen.fillRect(w / 2 - 62, 36, 124, 38);
  fit(pen, locker.label, w / 2, 56, 108, 28, '#F2F2F2');
  pen.fillStyle = '#8A8F92';
  pen.fillRect(26, 112, 48, 48);
  pen.fillRect(w - 74, 112, 48, 48);
  if (locker.patch) {
    pen.fillStyle = '#C23A2C';
    pen.fillRect(w / 2 - 74, 98, 148, 86);
    pen.strokeStyle = '#8E2418';
    pen.lineWidth = 3;
    pen.strokeRect(w / 2 - 74, 98, 148, 86);
    fit(pen, locker.patch, w / 2, 141, 132, 18, '#FBE9E4');
  } else {
    pen.fillStyle = '#F3F2EC';
    pen.fillRect(w / 2 - 74, 92, 148, 120);
    pen.strokeStyle = '#A9ADA8';
    pen.lineWidth = 2;
    pen.strokeRect(w / 2 - 74, 92, 148, 120);
    pen.beginPath();
    pen.moveTo(w / 2 - 66, 112);
    pen.lineTo(w / 2 + 66, 112);
    pen.stroke();
    fit(pen, locker.label, w / 2, 102, 120, 12, '#333', 'center', 600);
    locker.lines.forEach((line, i) => fit(pen, line, w / 2 - 64, 128 + i * 22, 128, 15, '#222', 'left', 600));
  }
}

// The placards and stencils, each a cell of one picture: [width, height in pixels, draw].
const PLACARDS = {
  firstaid: [300, 220, (pen, w, h) => {
    pen.fillStyle = '#1F7A45';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#135530';
    pen.lineWidth = 6;
    pen.strokeRect(3, 3, w - 6, h - 6);
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(w / 2 - 20, 28, 40, 112);
    pen.fillRect(w / 2 - 56, 64, 112, 40);
    fit(pen, 'FIRST AID', w / 2, 178, w * 0.8, 40, '#FFFFFF');
  }],
  fire: [140, 220, (pen, w) => {
    pen.fillStyle = '#F1EEE4';
    pen.fillRect(0, 0, w, 220);
    pen.fillStyle = '#C8342A';
    pen.fillRect(0, 0, w, 44);
    fit(pen, 'FIRE', w / 2, 23, w * 0.8, 30, '#FFFFFF');
    ['EXTINGUISHER', 'PULL PIN', 'AIM AT BASE', 'SQUEEZE', 'SWEEP'].forEach((line, i) => fit(pen, line, w / 2, 70 + i * 30, w * 0.86, 18, '#222'));
  }],
  hatch: [420, 70, (pen, w, h) => {
    pen.fillStyle = PAL.rescue;
    pen.fillRect(0, 0, w, h);
    fit(pen, 'HATCH  -  KEEP CLEAR', w / 2, h / 2, w * 0.9, 40, '#1A1A1A');
  }],
  cockpit: [300, 70, (pen, w, h) => {
    pen.fillStyle = '#1A1D20';
    pen.fillRect(0, 0, w, h);
    fit(pen, 'HOLD  -  STEP DOWN', w / 2, h / 2, w * 0.88, 34, PAL.ladder);
  }],
  door: [420, 200, (pen, w) => {
    pen.fillStyle = '#ECEAE2';
    pen.fillRect(0, 0, w, 200);
    pen.fillStyle = '#C8342A';
    pen.fillRect(0, 0, w, 52);
    fit(pen, 'CARGO DOOR', w / 2, 27, w * 0.9, 38, '#FFFFFF');
    fit(pen, 'LIFT HANDLE TO UNLATCH', w / 2, 90, w * 0.9, 28, '#222');
    fit(pen, 'PUSH UP AND OUT', w / 2, 126, w * 0.9, 28, '#222');
    fit(pen, 'CHECK LATCHED BEFORE FLIGHT', w / 2, 166, w * 0.9, 26, '#C8342A');
  }],
  hazard: [512, 40, (pen, w, h) => {
    pen.fillStyle = PAL.rescue;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#1A1A1A';
    for (let x = -h; x < w + h; x += 2 * h) {
      pen.beginPath();
      pen.moveTo(x, h);
      pen.lineTo(x + h, 0);
      pen.lineTo(x + 2 * h, 0);
      pen.lineTo(x + h, h);
      pen.fill();
    }
  }],
  aft: [520, 300, (pen, w) => {
    pen.fillStyle = '#E9E8E2';
    pen.fillRect(0, 0, w, 300);
    pen.fillStyle = PAL.accent;
    pen.fillRect(0, 0, w, 92);
    fit(pen, 'FARLINE PARCEL', w / 2, 48, w * 0.9, 62, '#FFFFFF');
    fit(pen, 'KS-07   HOLD', w / 2, 136, w * 0.9, 46, '#1E2226');
    fit(pen, 'MAX FLOOR LOAD 450 KG', w / 2, 196, w * 0.9, 32, '#1E2226');
    fit(pen, 'LASH ALL CARGO BEFORE FLIGHT', w / 2, 250, w * 0.9, 30, '#C8342A');
  }],
  spine: [400, 70, (pen, w, h) => {
    pen.fillStyle = '#1A1D20';
    pen.fillRect(0, 0, w, h);
    fit(pen, 'SPINE HATCH  -  PULL', w / 2, h / 2, w * 0.9, 36, PAL.rescue);
  }],
  seat: [300, 80, (pen, w, h) => {
    pen.fillStyle = '#ECEAE2';
    pen.fillRect(0, 0, w, h);
    fit(pen, 'JUMP SEAT  -  1 PERSON', w / 2, h * 0.36, w * 0.9, 26, '#222');
    fit(pen, 'FASTEN BELT', w / 2, h * 0.74, w * 0.9, 22, '#C8342A');
  }],
  lamp: [120, 40, (pen, w, h) => {
    pen.fillStyle = '#1A1D20';
    pen.fillRect(0, 0, w, h);
    fit(pen, 'DOOR', w / 2, h / 2, w * 0.8, 26, '#F2F2F2');
  }],
  tie: [360, 90, (pen, w, h) => {
    pen.fillStyle = PAL.rescue;
    pen.fillRect(0, 0, w, h);
    fit(pen, 'TIE-DOWN  2500 KG', w / 2, h * 0.34, w * 0.9, 30, '#1A1A1A');
    fit(pen, 'RATED RINGS ONLY', w / 2, h * 0.72, w * 0.9, 24, '#1A1A1A');
  }],
};

// One picture of several cells stacked down it; gives the texture and each cell's uv rectangle
// [u0, v0, u1, v1].
function atlas(cells) {
  const width = Math.max(...Object.values(cells).map(([w]) => w));
  const tops = {};
  let y = 0;
  for (const [name, [, h]] of Object.entries(cells)) {
    tops[name] = y;
    y += h + 4;
  }
  const height = y;
  const texture = canvasTex(width, height, (pen) => {
    for (const [name, [w, h, draw]] of Object.entries(cells)) {
      pen.save();
      pen.translate(0, tops[name]);
      pen.beginPath();
      pen.rect(0, 0, w, h);
      pen.clip();
      draw(pen, w, h);
      pen.restore();
    }
  });
  const rects = {};
  for (const [name, [w, h]] of Object.entries(cells)) rects[name] = [0, 1 - (tops[name] + h) / height, w / width, 1 - tops[name] / height];
  return { texture, rects };
}

///////////////
// Materials
///////////////

// The photographed grain each surface wears over its own colour.
const ENAMEL = { set: 'plastic', setScale: 0.6, setStrength: [1.5, 3, 2], grime: 0.3 };
const CHIPPED = { ...ENAMEL, grime: 0.35, chips: 0.02 };
const BRUSHED = { set: 'metal', setScale: 0.35, setStrength: [1.6, 2, 1.5], grime: 0.25, mirror: 0.2, room: 'room' };
const CLOTH = { set: 'canvas', setScale: 0.2, setStrength: [0.8, 1.5, 1], grime: 0.3 };
const WORN = {
  liner: { set: 'canvas', setScale: 0.35, setStrength: [0.5, 1, 1], grime: 0.35, low: 0.3, fill: 0.8, tint: '#F4EFE6' },
  floor: { set: 'plate', setScale: 0.6, setStrength: [1, 1.8, 1.4], grime: 0.45 },
  plate: { ...ENAMEL, grime: 0.45, fill: 0.45, tint: '#EDE6DA' },
  lining: ENAMEL,
  parcel: { set: 'concrete', setScale: 0.4, setStrength: [0.6, 0.6, 1], grime: 0.25 },
  crate: { set: 'painted', setScale: 0.8, setStrength: [0.08, 0.8, 1], grime: 0.45 },
  cards: { ...ENAMEL, setStrength: [0.8, 2, 2], grime: 0.2 },
  rib: { ...ENAMEL, fill: 0.7, tint: '#F2E8D8' },
  locker: ENAMEL,
  cradle: CHIPPED,
  track: BRUSHED,
  ring: BRUSHED,
  cup: ENAMEL,
  roller: BRUSHED,
  brass: BRUSHED,
  strap: CLOTH,
  red: CHIPPED,
  green: ENAMEL,
  yellow: CHIPPED,
  black: ENAMEL,
  housing: ENAMEL,
  seat: CLOTH,
  seat2: CLOTH,
  cord: CLOTH,
};

let made = null;
// The hold's own materials, made once: the pictures above on lit surfaces.
function materials() {
  if (made) return made;
  const tile = (w, h, draw) => {
    const texture = canvasTex(w, h, draw);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
  };
  // A drawn surface; `rise` is how strongly its rivets, seams and screws stand off it, `heights` a
  // drawing of its own for that.
  const face = (map, { rough = 0.8, metal = 0, rise = 0, heights = map, flat = true } = {}) => {
    const material = new THREE.MeshStandardMaterial({ map, roughness: rough, metalness: metal, flatShading: flat });
    const raised = rise ? relief(heights.image, { strength: rise, wrap: map.wrapS === THREE.RepeatWrapping }) : null;
    if (raised) {
      raised.wrapS = map.wrapS;
      raised.wrapT = map.wrapT;
      material.normalMap = raised;
    }
    return material;
  };
  const solid = (color, o = {}) => std(color, { flat: false, ...o });
  const lockers = Object.fromEntries(LOCKERS.map((locker, i) => [`l${i}`, [CELL[0], CELL[1], (pen, w, h) => drawLocker(pen, w, h, locker)]]));
  const cards = atlas({ ...PLACARDS, ...lockers });
  made = {
    liner: face(tile(256, 512, drawLiner), { rough: 0.9, rise: 16, heights: tile(256, 512, drawQuilt) }),
    floor: face(tile(512, 512, drawFloor), { rough: 0.75, metal: 0.25, rise: 1.5 }),
    plate: face(tile(512, 512, drawPlate), { rough: 0.6, metal: 0.3, rise: 2.5 }),
    lining: face(tile(512, 512, drawDoor), { rough: 0.7, metal: 0.1, rise: 1.5 }),
    parcel: face(canvasTex(256, 192, drawParcel), { rough: 0.95, rise: 0.5 }),
    crate: face(canvasTex(384, 192, drawCrate), { rough: 0.9, rise: 1.5 }),
    cards: face(cards.texture, { rough: 0.7, flat: false }),
    lens: Object.assign(basic('#FFFFFF', { fog: false }), { map: canvasTex(64, 8, drawLens) }),
    rects: cards.rects,
    rib: solid('#B4BAC0', { rough: 0.6, metal: 0.25 }),
    locker: solid('#D3D7D8', { rough: 0.6 }),
    cradle: solid('#D4862E', { rough: 0.42, metal: 0.25 }),
    track: solid('#AEB4BA', { rough: 0.35, metal: 0.7 }),
    ring: solid('#C9CED3', { rough: 0.3, metal: 0.8 }),
    cup: solid('#23272B', { rough: 0.6, metal: 0.4 }),
    roller: solid('#7C838A', { rough: 0.3, metal: 0.7 }),
    brass: solid('#B08D4A', { rough: 0.35, metal: 0.75 }),
    strap: solid('#D99A26', { rough: 0.9 }),
    red: solid('#C42E24', { rough: 0.45, metal: 0.1 }),
    green: solid('#1F7A45', { rough: 0.5 }),
    yellow: solid(PAL.rescue, { rough: 0.55 }),
    black: solid('#16181A', { rough: 0.5 }),
    housing: solid('#30353A', { rough: 0.5, metal: 0.4 }),
    seat: solid('#A8322A', { rough: 0.95 }),
    seat2: solid('#C24236', { rough: 0.95 }),
    cord: solid('#4A5440', { rough: 0.95 }),
  };
  for (const [name, how] of Object.entries(WORN)) wear(made[name], { ship: 'kestrel', chips: 0, relief: 0.15, spread: 0.1, ...how });
  return made;
}

///////////////
// Shapes
///////////////

// A surface through a grid of stations zs (along z) and heights ys, at x = fx(z, y): facing -x
// for a wall on the +x side, +x with `flip`. `skip` leaves a cell out; `uv` maps a corner, given
// the cell's middle station.
function patch(zs, ys, fx, { flip = false, skip = () => false, uv = (z, y) => [z, y] } = {}) {
  const pos = [];
  const uvs = [];
  for (let i = 0; i + 1 < zs.length; i += 1) {
    for (let j = 0; j + 1 < ys.length; j += 1) {
      const [z0, z1, y0, y1] = [zs[i], zs[i + 1], ys[j], ys[j + 1]];
      if (skip(z0, z1, y0, y1)) continue;
      const mid = (z0 + z1) / 2;
      const at = (z, y) => ({ p: [fx(z, y), y, z], t: uv(z, y, mid) });
      const [a, b, c, d] = [at(z0, y0), at(z1, y0), at(z0, y1), at(z1, y1)];
      for (const tri of flip ? [[a, c, b], [b, c, d]] : [[a, b, c], [b, d, c]]) {
        for (const v of tri) {
          pos.push(...v.p);
          uvs.push(...v.t);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}

// A level surface at height y through stations zs, across between the x edges that `edges(z)`
// gives; facing up, or down with `down`; `skip(lane, z0, z1)` leaves a cell out. Its uv is in
// metres.
function deck(zs, y, edges, { down = false, skip = () => false } = {}) {
  const pos = [];
  const uvs = [];
  for (let i = 0; i + 1 < zs.length; i += 1) {
    const [z0, z1] = [zs[i], zs[i + 1]];
    const e0 = edges(z0);
    const e1 = edges(z1);
    for (let k = 0; k + 1 < e0.length; k += 1) {
      if (skip(k, z0, z1)) continue;
      const a = [e0[k], y, z0];
      const b = [e0[k + 1], y, z0];
      const c = [e1[k], y, z1];
      const d = [e1[k + 1], y, z1];
      for (const tri of down ? [[a, b, c], [b, d, c]] : [[a, c, b], [b, c, d]]) {
        for (const v of tri) {
          pos.push(...v);
          uvs.push(v[0], v[2]);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}

// A section of the hold at station z between floor and ceiling, as a flat shape; `cut` the hatch's
// half-width when the hatch is cut out of it from its sill to the ceiling.
function section(z, cut = 0) {
  const ys = WALL_Y.filter((y) => y > F + 1e-6);
  const outline = new THREE.Shape();
  outline.moveTo(-inner(z, F), F);
  outline.lineTo(inner(z, F), F);
  for (const y of ys) outline.lineTo(inner(z, y), y);
  if (cut) {
    outline.lineTo(cut, C);
    outline.lineTo(cut, SILL);
    outline.lineTo(-cut, SILL);
    outline.lineTo(-cut, C);
  }
  for (const y of [...ys].reverse()) outline.lineTo(-inner(z, y), y);
  return new THREE.ShapeGeometry(outline);
}

// A flat card w by h showing cell `rect` of an atlas, facing +z before it is turned.
function card(rect, w, h) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, rect[0] + uv.getX(i) * (rect[2] - rect[0]), rect[1] + uv.getY(i) * (rect[3] - rect[1]));
  return g;
}

// The same cell on a moulded plate: its corners rounded to r, its edge rolled back over `thick`; its
// back lies where the card would.
function plaque(rect, w, h, r = 0.01, thick = 0.004) {
  const ring = (inset) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], q) => [0, 1, 2, 3].map((k) => {
    const a = (q + k / 3) * (Math.PI / 2);
    const [c, n] = [Math.cos(a), Math.sin(a)];
    return { p: [sx * (w / 2 - r) + c * (r - inset), sy * (h / 2 - r) + n * (r - inset)], n: [c, n] };
  }));
  const [face, edge] = [ring(thick), ring(0)];
  const position = [];
  const normal = [];
  const uvs = [];
  const point = ({ p, n }, z, lean) => {
    position.push(...p, z);
    normal.push(n[0] * Math.sin(lean), n[1] * Math.sin(lean), Math.cos(lean));
    uvs.push(rect[0] + (p[0] / w + 0.5) * (rect[2] - rect[0]), rect[1] + (p[1] / h + 0.5) * (rect[3] - rect[1]));
  };
  face.forEach((a, i) => {
    const j = (i + 1) % face.length;
    if (i > 0 && j > 0) for (const v of [face[0], a, face[j]]) point(v, thick, 0);
    for (const [v, z, lean] of [[edge[i], 0, 1.3], [edge[j], 0, 1.3], [a, thick, 0], [edge[j], 0, 1.3], [face[j], thick, 0], [a, thick, 0]]) point(v, z, lean);
  });
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
}

// The section of a bar for sweep(): `wide` by `deep` with its edges rounded to r in `turns` steps
// each, or a circle of radius r in `sides`. Each point is [across, deep, and its normal's two].
const squared = (wide, deep, r = Math.min(wide, deep) * 0.25, turns = 2) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], q) => Array.from({ length: turns + 1 }, (_, k) => {
  const a = (q + k / turns) * (Math.PI / 2);
  return [sx * (wide / 2 - r) + r * Math.cos(a), sy * (deep / 2 - r) + r * Math.sin(a), Math.cos(a), Math.sin(a)];
}));
const round = (r, sides) => Array.from({ length: sides }, (_, k) => {
  const a = (k / sides) * Math.PI * 2;
  return [r * Math.cos(a), r * Math.sin(a), Math.cos(a), Math.sin(a)];
});

// One bar bent through `points`, its section's width kept along `held`: a frame, a rail or a strap
// in one piece, with no joint where it turns. Its ends are rolled over by `ease`; `closed` joins
// the last point to the first.
function sweep(points, shape, held, { closed = false, ease = 0.006 } = {}) {
  const path = points.map((p) => new THREE.Vector3(...p));
  const last = path.length - 1;
  const hold = new THREE.Vector3(...held);
  const rings = path.map((at, i) => {
    const before = path[closed ? (i + last) % (last + 1) : Math.max(0, i - 1)];
    const after = path[closed ? (i + 1) % (last + 1) : Math.min(last, i + 1)];
    const t = after.clone().sub(before).normalize();
    const v = hold.clone().addScaledVector(t, -hold.dot(t)).normalize();
    return { at, t, v, u: t.clone().cross(v), shrink: 0, lean: 0 };
  });
  if (closed) rings.push(rings[0]);
  else {
    const [a, z] = [rings[0], rings[last]];
    rings.unshift({ ...a, shrink: ease, lean: -1 });
    rings.push({ ...z, shrink: ease, lean: 1 });
    rings[1] = { ...a, at: a.at.clone().addScaledVector(a.t, ease) };
    rings[last + 1] = { ...z, at: z.at.clone().addScaledVector(z.t, -ease) };
  }
  const corner = ({ at, t, v, u, shrink, lean }, [x, y, nx, ny]) => ({
    p: at.clone().addScaledVector(v, x - nx * shrink).addScaledVector(u, y - ny * shrink),
    n: new THREE.Vector3().addScaledVector(v, nx).addScaledVector(u, ny).addScaledVector(t, lean).normalize(),
  });
  const drawn = rings.map((ring) => shape.map((s) => corner(ring, s)));
  const position = [];
  const normal = [];
  const push = (...ends) => ends.forEach(({ p, n }) => {
    position.push(p.x, p.y, p.z);
    normal.push(n.x, n.y, n.z);
  });
  for (let i = 0; i + 1 < drawn.length; i += 1) {
    shape.forEach((_, k) => {
      const j = (k + 1) % shape.length;
      const [a, b, c, d] = [drawn[i][k], drawn[i][j], drawn[i + 1][k], drawn[i + 1][j]];
      push(a, b, c, b, d, c);
    });
  }
  if (!closed) {
    for (const [ring, way, t] of [[drawn[0], -1, rings[0].t], [drawn[drawn.length - 1], 1, rings[rings.length - 1].t]]) {
      const flat = ring.map(({ p }) => ({ p, n: t.clone().multiplyScalar(way) }));
      for (let k = 1; k + 1 < flat.length; k += 1) push(flat[0], ...(way > 0 ? [flat[k], flat[k + 1]] : [flat[k + 1], flat[k]]));
    }
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
}
const X = [1, 0, 0];
const Y = [0, 1, 0];
const Z = [0, 0, 1];
// `n` + 1 numbers from a to c.
const steps = (a, c, n) => Array.from({ length: n + 1 }, (_, i) => a + ((c - a) * i) / n);

// How far the wall leans in over a card at height y, so that the card lies along it.
const slope = (z, y) => Math.atan((inner(z, y - 0.04) - inner(z, y + 0.04)) / 0.08);
// And how far one on the -x wall is turned about the upright for the hold's narrowing toward its ends.
const turned = (z, y) => Math.PI / 2 - Math.atan((inner(z + 0.1, y) - inner(z - 0.1, y)) / 0.2);

// A plane w by h with its picture repeated every `tile` metres, facing +z before it is turned.
function sheet(w, h, tile = 1) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * h) / tile);
  return g;
}

// A round tube from a to c, r across, `sides` round.
function tube(b, a, c, r, material, sides = 6) {
  b.put(new THREE.CylinderGeometry(r, r, 1, sides, 1, true).rotateX(Math.PI / 2), material, barMatrix(a, c));
}

// A chain from `from` to `to`, its oval links turned alternately, with a tensioner in its middle
// stretch: a body, a lever along it and the hooks at its ends (40).
function chain(b, m, from, to) {
  const a = new THREE.Vector3(...from);
  const d = new THREE.Vector3(...to).sub(a);
  const long = d.length();
  d.normalize();
  const side = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const u = side.clone().cross(d).normalize();
  const v = d.clone().cross(u).normalize();
  const n = Math.max(4, Math.round(long / 0.036));
  const link = new THREE.TorusGeometry(0.014, 0.0042, 3, 6);
  const turn = new THREE.Quaternion();
  const basis = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const grow = new THREE.Vector3(1.45, 1, 1);
  for (let i = 0; i < n; i += 1) {
    const k = (i + 0.5) / n;
    if (k > 0.4 && k < 0.64) continue;
    const roll = i % 2 ? u : v;
    basis.makeBasis(d, roll, d.clone().cross(roll));
    turn.setFromRotationMatrix(basis);
    at.copy(a).addScaledVector(d, long * k);
    b.put(link, m.ring, new THREE.Matrix4().compose(at, turn, grow));
  }
  link.dispose();
  const p0 = a.clone().addScaledVector(d, long * 0.41).toArray();
  const p1 = a.clone().addScaledVector(d, long * 0.63).toArray();
  tube(b, p0, p1, 0.016, m.roller, 6);
  const mid = a.clone().addScaledVector(d, long * 0.52);
  b.bar(mid.toArray(), mid.clone().addScaledVector(d, -0.05).addScaledVector(u, 0.11).toArray(), 0.014, 0.02, m.yellow);
  for (const k of [0.4, 0.64]) {
    const hook = a.clone().addScaledVector(d, long * k);
    b.add(new THREE.TorusGeometry(0.017, 0.005, 3, 6), m.track, hook.x, hook.y, hook.z, Math.atan2(d.x, d.z));
  }
}

///////////////
// The shell
///////////////

// Walls, floor, ceiling, aft wall; the frames every half metre, the longerons and the pipe run;
// the spine hatch overhead; the light line.
function shell(b, m) {
  const bayOf = (z) => {
    for (let i = 0; i + 1 < BAYS.length; i += 1) if (z >= BAYS[i] - 1e-6 && z <= BAYS[i + 1] + 1e-6) return [BAYS[i], BAYS[i + 1]];
    return [z - 0.25, z + 0.25];
  };
  const uv = (z, y, mid) => {
    const [z0, z1] = bayOf(mid);
    return [(z - z0) / (z1 - z0), (y - F) / (C - F)];
  };
  b.add(patch(WALL_Z, WALL_Y, inner, { skip: inDoor, uv }), m.liner);
  b.add(patch(WALL_Z, WALL_Y, (z, y) => -inner(z, y), { flip: true, uv }), m.liner);

  // The floor, out to the liner; the ceiling with the spine hatch's opening in its middle.
  b.add(deck(WALL_Z, F, (z) => [-inner(z, F), inner(z, F)]), m.floor);
  const lane = (z) => Math.min(SPINE.half, inner(z, C) - 0.01);
  b.add(deck(WALL_Z, C, (z) => [-inner(z, C), -lane(z), lane(z), inner(z, C)], { down: true, skip: (k, z0, z1) => k === 1 && inSpine((z0 + z1) / 2) }), m.plate);

  // The aft wall: its stiffeners and its placard.
  b.add(section(ZA), m.plate, 0, 0, ZA);
  for (const x of [-0.36, 0.36]) b.bar([x, F + 0.05, ZA + 0.03], [x, C - 0.02, ZA + 0.03], 0.06, 0.05, m.rib);
  b.bar([-inner(ZA, 2.62) + 0.04, 2.62, ZA + 0.03], [inner(ZA, 2.62) - 0.04, 2.62, ZA + 0.03], 0.05, 0.06, m.rib);
  b.add(plaque(m.rects.aft, 0.6, 0.346, 0.02), m.cards, 0, 3.08, ZA + 0.008);

  // The frames: a flat rib up each wall and across the ceiling (38), broken by the cargo door, the
  // spine hatch's opening and the light line.
  for (const z of RIBS) {
    for (const side of [-1, 1]) {
      const wall = (y) => [side * (inner(z, y) - 0.03), y, z];
      const over = C - 0.035;
      const bend = C - 0.16;
      const reach = inner(z, C) - 0.03;
      const gap = inSpine(z) ? SPINE.half + 0.04 : 0.08;
      const run = Math.min(0.12, (reach - gap) * 0.6);
      const [a, k, c] = [wall(bend), [side * reach, over, z], [side * (reach - run), over, z]];
      const turn = steps(0, 1, 5).map((t) => a.map((v, i) => (1 - t) ** 2 * v + 2 * t * (1 - t) * k[i] + t * t * c[i]));
      const broken = side > 0 && doorBand(z);
      if (broken) b.add(sweep(steps(F, CARGO.sill, 2).map(wall), squared(0.06, 0.065), Z), m.rib);
      const low = broken ? CARGO.head : F;
      b.add(sweep([...steps(low, bend, broken ? 2 : 12).slice(0, -1).map(wall), ...turn, [side * gap, over, z]], squared(0.06, 0.065), Z), m.rib);
    }
  }

  // The longerons along each side, at the waist and at the ceiling's edge, with a pipe run and its
  // clamps under the upper one (38).
  const along = [ZA + 0.02, ...[...RIBS].reverse(), HZ - 0.01];
  for (const side of [-1, 1]) {
    const rail = (zs, y, off) => zs.map((z) => [side * (inner(z, y) - off), y, z]);
    const waist = side > 0 ? [along.filter((z) => z <= CARGO.z[0] + 1e-6), along.filter((z) => z >= CARGO.z[1] - 1e-6)] : [along];
    for (const zs of waist) if (zs.length > 1) b.add(sweep(rail(zs, WAIST, 0.04), squared(0.08, 0.05), Y), m.rib);
    b.add(sweep(rail(along, C - 0.07, 0.035), squared(0.06, 0.06), Y), m.rib);
    b.add(sweep(rail(along, C - 0.24, 0.09), round(0.04, 18), Y), m.track);
    b.add(sweep(rail(along, C - 0.34, 0.07), round(0.02, 12), Y), m.housing);
    for (const z of RIBS) b.add(roundedBox(0.1, 0.18, 0.035, 0.015), m.black, side * (inner(z, C - 0.29) - 0.08), C - 0.29, z - 0.07);
  }

  // The spine hatch overhead (39): the coaming round its opening, the two doors' inner faces with
  // their frames, the hinges along both sides, the seam down the middle, the pull handle and its
  // placard, upright on the forward coaming's inner face.
  const [s0, s1] = SPINE.z;
  const sh = SPINE.half;
  const sy = C + RECESS;
  for (const side of [-1, 1]) {
    b.add(new THREE.BoxGeometry(0.03, RECESS + 0.04, s1 - s0), m.plate, side * (sh + 0.015), C + RECESS / 2 - 0.02, (s0 + s1) / 2);
    b.bar([side * (sh + 0.03), C - 0.02, s0 - 0.04], [side * (sh + 0.03), C - 0.02, s1 + 0.04], 0.1, 0.04, m.rib);
    b.add(sheet(sh, s1 - s0, 1).rotateX(Math.PI / 2), m.plate, (side * sh) / 2, sy, (s0 + s1) / 2);
    tube(b, [side * (sh - 0.04), sy - 0.03, s0 + 0.05], [side * (sh - 0.04), sy - 0.03, s1 - 0.05], 0.022, m.track, 8);
  }
  for (const z of [s0, s1]) {
    b.add(new THREE.BoxGeometry(2 * sh + 0.06, RECESS + 0.04, 0.03), m.plate, 0, C + RECESS / 2 - 0.02, z + (z === s0 ? -0.015 : 0.015));
    b.bar([-sh - 0.05, C - 0.02, z], [sh + 0.05, C - 0.02, z], 0.1, 0.04, m.rib);
  }
  for (const z of RIBS.filter((v) => v > s0 + 0.1 && v < s1 - 0.1)) {
    for (const side of [-1, 1]) b.bar([side * 0.07, sy - 0.03, z], [side * (sh - 0.07), sy - 0.03, z], 0.05, 0.05, m.rib);
  }
  b.bar([0, sy - 0.015, s0 + 0.02], [0, sy - 0.015, s1 - 0.02], 0.05, 0.03, m.housing);
  const pull = s1 - 0.32;
  b.bar([0, sy - 0.03, pull], [0, C - 0.06, pull], 0.022, 0.022, m.black);
  for (let i = 0; i < 4; i += 1) b.add(new THREE.BoxGeometry(0.045, 0.03, 0.03), i % 2 ? m.black : m.yellow, -0.0675 + i * 0.045, C - 0.07, pull);
  b.add(plaque(m.rects.spine, 0.32, 0.056), m.cards, 0.3, C + 0.07, s1 - 0.003, Math.PI);

  // The light line: housings down the middle of the ceiling and along the hatch's seam, each with
  // its lit diffusers.
  const runs = [[s1 + 0.1, HZ - 0.12, C], [s0 + 0.18, pull - 0.18, sy - 0.03], [ZA + 0.15, s0 - 0.1, C]];
  for (const [z0, z1, y] of runs) {
    b.add(new THREE.BoxGeometry(0.11, 0.03, z1 - z0), m.housing, 0, y - 0.015, (z0 + z1) / 2);
    const n = Math.max(1, Math.round((z1 - z0) / 0.62));
    const each = (z1 - z0) / n;
    for (let i = 0; i < n; i += 1) b.add(new THREE.BoxGeometry(0.075, 0.016, each - 0.06), m.lens, 0, y - 0.034, z0 + each * (i + 0.5));
  }
}

///////////////
// The bulkhead
///////////////

// The bulkhead's hold face round the hatch, the hatch's frame and the step up to it; the lockers
// either side; the extinguisher and the first-aid kit low by the hatch.
function bulkhead(b, m) {
  b.add(section(HZ, H), m.plate, 0, 0, HZ, Math.PI);

  // The hatch: its frame, the lining of the opening through to the cockpit face, grab handles
  // on the jambs, the placard over the step, and the step itself with its yellow nosing.
  for (const side of [-1, 1]) {
    b.bar([side * (H + 0.03), SILL - 0.03, HZ - 0.03], [side * (H + 0.03), TOP - 0.03, HZ - 0.03], 0.06, 0.06, m.rib);
    b.add(new THREE.BoxGeometry(0.01, TOP - SILL, CZ - HZ), m.plate, side * (H + 0.005), (TOP + SILL) / 2, (HZ + CZ) / 2);
    b.add(sweep([[side * (H + 0.03), 2.42, HZ - 0.12], [side * (H + 0.03), 3.12, HZ - 0.12]], round(0.014, 12), X), m.yellow);
    for (const y of [2.44, 3.1]) b.bar([side * (H + 0.03), y, HZ - 0.06], [side * (H + 0.03), y, HZ - 0.13], 0.02, 0.02, m.track);
  }
  b.bar([-H - 0.06, TOP - 0.03, HZ - 0.03], [H + 0.06, TOP - 0.03, HZ - 0.03], 0.06, 0.06, m.rib);
  b.bar([-H - 0.06, SILL - 0.02, HZ - 0.03], [H + 0.06, SILL - 0.02, HZ - 0.03], 0.06, 0.04, m.track);
  b.add(new THREE.BoxGeometry(2 * H, 0.01, CZ - HZ), m.floor, 0, SILL - 0.005, (HZ + CZ) / 2);
  b.add(plaque(m.rects.hatch, 0.5, 0.083), m.cards, 0, (STEP.top + SILL) / 2 + 0.04, HZ - 0.002, Math.PI);
  const [t0, t1] = STEP.z;
  b.add(new THREE.BoxGeometry(2 * H + 0.04, STEP.top - F, t1 - t0), m.plate, 0, (STEP.top + F) / 2, (t0 + t1) / 2);
  b.add(sheet(2 * H + 0.04, t1 - t0, 0.5).rotateX(-Math.PI / 2), m.floor, 0, STEP.top + 0.002, (t0 + t1) / 2);
  b.add(new THREE.BoxGeometry(2 * H + 0.05, 0.022, 0.035), m.yellow, 0, STEP.top - 0.008, t0 + 0.012);
  b.add(card(m.rects.hazard, 2 * H + 0.04, 0.04), m.cards, 0, F + 0.04, t0 - 0.002, Math.PI);

  // The lockers (37): a 2 x 2 grid either side, each a white box with its face, two latches on
  // its top edge; the frame between them with a fitting and bolt at every corner.
  const deep = 0.22;
  const front = HZ - deep;
  const cols = [[H + 0.1, H + 0.42], [H + 0.44, H + 0.76]];
  const rows = [[2.72, 3.02], [2.4, 2.7]];
  let i = 0;
  for (const side of [1, -1]) {
    for (const [y0, y1] of rows) {
      for (const [x0, x1] of cols) {
        const x = (side * (x0 + x1)) / 2;
        const y = (y0 + y1) / 2;
        b.add(new THREE.BoxGeometry(x1 - x0, y1 - y0, deep), m.locker, x, y, HZ - deep / 2);
        b.add(plaque(m.rects[`l${i}`], x1 - x0 - 0.008, y1 - y0 - 0.008, 0.016, 0.007), m.cards, x, y, front - 0.002, Math.PI);
        for (const dx of [-0.09, 0.09]) b.add(new THREE.BoxGeometry(0.05, 0.016, 0.02), m.black, x + dx, y1 - 0.012, front - 0.01);
        i += 1;
      }
    }
    const xs = [cols[0][0] - 0.01, cols[1][0] - 0.01, cols[1][1] + 0.01];
    const ys = [rows[1][0] - 0.01, rows[0][0] - 0.01, rows[0][1] + 0.01];
    for (const gx of xs) b.bar([side * gx, ys[0] - 0.01, front + 0.005], [side * gx, ys[2] + 0.01, front + 0.005], 0.016, 0.016, m.housing);
    for (const gy of ys) b.bar([side * (xs[0] - 0.01), gy, front + 0.005], [side * (xs[2] + 0.01), gy, front + 0.005], 0.016, 0.016, m.housing);
    for (const gx of xs) {
      for (const gy of ys) {
        b.add(new THREE.BoxGeometry(0.045, 0.045, 0.008), m.locker, side * gx, gy, front - 0.006, 0, 0, Math.PI / 4);
        b.add(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 8).rotateX(Math.PI / 2), m.brass, side * gx, gy, front - 0.012);
      }
    }
  }

  // The fire extinguisher on its bracket, -x of the hatch: the red bottle, its head, hose and
  // gauge, the two straps round it and its label.
  const ex = [-(H + 0.26), 1.69, HZ - 0.09];
  b.add(new THREE.CylinderGeometry(0.062, 0.062, 0.4, 14), m.red, ex[0], ex[1] + 0.2, ex[2]);
  b.add(new THREE.SphereGeometry(0.062, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2), m.red, ex[0], ex[1] + 0.4, ex[2]);
  b.add(new THREE.CylinderGeometry(0.026, 0.03, 0.07, 8), m.black, ex[0], ex[1] + 0.48, ex[2]);
  b.bar([ex[0], ex[1] + 0.5, ex[2]], [ex[0] - 0.09, ex[1] + 0.5, ex[2] - 0.02], 0.018, 0.018, m.black);
  b.bar([ex[0] + 0.02, ex[1] + 0.47, ex[2] - 0.02], [ex[0] + 0.07, ex[1] + 0.2, ex[2] - 0.065], 0.016, 0.016, m.black);
  b.add(new THREE.CylinderGeometry(0.018, 0.018, 0.008, 10).rotateX(Math.PI / 2), m.locker, ex[0] + 0.02, ex[1] + 0.47, ex[2] - 0.03);
  for (const y of [0.1, 0.32]) b.add(new THREE.BoxGeometry(0.15, 0.025, 0.13), m.housing, ex[0], ex[1] + y, ex[2] + 0.01);
  b.add(new THREE.BoxGeometry(0.12, 0.36, 0.015), m.housing, ex[0], ex[1] + 0.2, HZ - 0.008);
  b.add(plaque(m.rects.fire, 0.07, 0.11, 0.006, 0.002), m.cards, ex[0], ex[1] + 0.2, ex[2] - 0.0635, Math.PI);

  // The first-aid kit, +x of the hatch: a green case on a bracket, its lid's catches.
  const kit = [H + 0.27, 1.96, HZ - 0.06];
  b.add(new THREE.BoxGeometry(0.3, 0.22, 0.1), m.green, kit[0], kit[1], kit[2]);
  b.add(plaque(m.rects.firstaid, 0.27, 0.198, 0.016), m.cards, kit[0], kit[1], kit[2] - 0.0505, Math.PI);
  for (const dx of [-0.1, 0.1]) b.add(new THREE.BoxGeometry(0.03, 0.02, 0.02), m.black, kit[0] + dx, kit[1] + 0.11, kit[2] - 0.04);
  b.add(new THREE.BoxGeometry(0.34, 0.03, 0.12), m.housing, kit[0], kit[1] - 0.125, kit[2] + 0.005);
}

// The bulkhead's cockpit face behind the headboxes: structure plate either side of the hatch, its
// frame, the hatch door folded back flat against it, and a small extinguisher on its bracket.
function cockpitFace(b, m) {
  const reach = (y) => Math.min(COCKPIT.wall, widthAt(CZ, y) - 0.03);
  const ys = WALL_Y.filter((y) => y > SILL + 0.01 && y < C - 0.01);
  for (const side of [-1, 1]) {
    const outline = new THREE.Shape();
    outline.moveTo(side * H, SILL);
    outline.lineTo(side * reach(SILL), SILL);
    for (const y of ys) outline.lineTo(side * reach(y), y);
    outline.lineTo(side * reach(C), C);
    outline.lineTo(side * H, C);
    b.add(new THREE.ShapeGeometry(outline), m.plate, 0, 0, CZ);
    b.bar([side * (H + 0.025), SILL, CZ + 0.02], [side * (H + 0.025), TOP - 0.02, CZ + 0.02], 0.05, 0.04, m.rib);
  }
  b.bar([-H - 0.05, TOP - 0.035, CZ + 0.02], [H + 0.05, TOP - 0.035, CZ + 0.02], 0.05, 0.04, m.rib);

  // The door, hinged on the +x jamb and folded back through half a turn: its panel, stiffeners,
  // hinges, latch handle and placard.
  const d0 = H + 0.02;
  const d1 = Math.min(H + 0.56, COCKPIT.wall - 0.02);
  const dy0 = SILL + 0.04;
  const dy1 = TOP - 0.08;
  const dz = CZ + 0.06;
  b.add(new THREE.BoxGeometry(d1 - d0, dy1 - dy0, 0.03), m.plate, (d0 + d1) / 2, (dy0 + dy1) / 2, dz);
  for (const y of [dy0 + 0.25, (dy0 + dy1) / 2, dy1 - 0.25]) b.bar([d0 + 0.04, y, dz + 0.02], [d1 - 0.04, y, dz + 0.02], 0.035, 0.02, m.rib);
  for (const y of [dy0 + 0.15, dy1 - 0.15]) b.add(new THREE.CylinderGeometry(0.014, 0.014, 0.1, 6), m.track, d0 - 0.005, y, CZ + 0.045);
  b.bar([d1 - 0.07, 2.88, dz + 0.04], [d1 - 0.07, 3.04, dz + 0.04], 0.022, 0.022, m.black);
  b.add(plaque(m.rects.cockpit, 0.3, 0.07), m.cards, (d0 + d1) / 2, dy1 - 0.12, dz + 0.0155);

  // The extinguisher bracket, -x of the hatch.
  const ex = [-(H + 0.3), SILL + 0.1, CZ + 0.07];
  b.add(new THREE.CylinderGeometry(0.045, 0.045, 0.28, 10), m.red, ex[0], ex[1] + 0.14, ex[2]);
  b.add(new THREE.CylinderGeometry(0.02, 0.024, 0.06, 6), m.black, ex[0], ex[1] + 0.31, ex[2]);
  for (const y of [0.07, 0.22]) b.add(new THREE.BoxGeometry(0.11, 0.022, 0.1), m.housing, ex[0], ex[1] + y, ex[2] - 0.01);
}

///////////////
// The floor
///////////////

// Tie-down tracks along the floor with a ring in its cup every half metre, roller strips between
// them (40), and tracks in the side bays for the cargo's lashings where the floor is wide enough.
const TRACKS = [-1.0, -0.7, -0.25, 0.25, 0.7, 1.0];
const ROLLERS = [-0.475, 0.475];
function floor(b, m) {
  const z1 = STEP.z[0] - 0.04;
  for (const x of TRACKS) {
    const z0 = WALL_Z.find((z) => inner(z, F) - 0.05 > Math.abs(x)) ?? ZA + 0.06;
    b.add(new THREE.BoxGeometry(0.05, 0.012, z1 - z0), m.track, x, F + 0.006, (z0 + z1) / 2);
    b.add(new THREE.BoxGeometry(0.012, 0.004, z1 - z0), m.cup, x, F + 0.0125, (z0 + z1) / 2);
    for (const z of RIBS.filter((v) => v > z0 && v < z1)) {
      b.add(new THREE.BoxGeometry(0.1, 0.014, 0.1), m.cup, x, F + 0.007, z);
      b.add(new THREE.TorusGeometry(0.03, 0.007, 3, 8).rotateX(Math.PI / 2), m.ring, x, F + 0.016, z);
    }
  }
  const z0 = ZA + 0.08;
  for (const x of ROLLERS) {
    for (const side of [-1, 1]) b.add(new THREE.BoxGeometry(0.014, 0.03, z1 - z0), m.track, x + side * 0.075, F + 0.015, (z0 + z1) / 2);
    for (let z = z0 + 0.12; z < z1 - 0.06; z += 0.25) b.add(new THREE.CylinderGeometry(0.019, 0.019, 0.13, 6), m.roller, x, F + 0.014, z, 0, 0, Math.PI / 2);
  }
  b.add(plaque(m.rects.tie, 0.3, 0.075), m.cards, -(inner(-0.75, 3.0) - 0.012), 3.0, -0.75, turned(-0.75, 3.0), slope(-0.75, 3.0));
}

///////////////
// The cargo
///////////////

// How far out a box from y0 to y1 between stations z0 and z1 can reach before the liner.
const outer = (z0, z1, y0, y1) => Math.min(inner(z0, y0), inner(z1, y0), inner(z0, y1), inner(z1, y1)) - 0.025;

// A stack of parcels in a side bay between stations z0 and z1 (z0 aft), in tiers of [y, high],
// each tier only over what the one below it covers; each parcel's length along z and its depth
// vary by `seed`. Gives the stack's top.
function parcels(b, m, side, z0, z1, tiers, seed, from = BAY) {
  let top = F;
  let under = [z0, z1];
  tiers.forEach(([y, high], t) => {
    const placed = [Infinity, -Infinity];
    let z = Math.max(z0, under[0]) + 0.01 + hash(seed + t * 7) * 0.05;
    let k = 0;
    while (z < Math.min(z1, under[1]) - 0.16) {
      const long = Math.min(Math.min(z1, under[1]) - z - 0.01, 0.24 + hash(seed + t * 31 + k * 3) * 0.2);
      const want = 0.26 + hash(seed + t * 13 + k * 5) * 0.2;
      const x0 = from + hash(seed + k * 11 + t) * 0.03;
      const x1 = Math.min(x0 + want, outer(z, z + long, y, y + high));
      const h = high * (0.82 + hash(seed + k * 17 + t * 3) * 0.18);
      if (x1 - x0 > 0.14 && long > 0.16) {
        b.add(new THREE.BoxGeometry(x1 - x0, h, long), m.parcel, (side * (x0 + x1)) / 2, y + h / 2, z + long / 2, (hash(seed + k) - 0.5) * 0.06);
        top = Math.max(top, y + h);
        placed[0] = Math.min(placed[0], z);
        placed[1] = Math.max(placed[1], z + long);
      }
      z += long + 0.015;
      k += 1;
    }
    under = placed;
  });
  return top;
}

// A strap over a stack: up the inboard face from the floor, over the top to the liner and on up
// to the waist longeron, with its ratchet buckle.
function strap(b, m, side, z, top, from = BAY) {
  const out = inner(z, top) - 0.03;
  b.bar([side * (from - 0.008), F + 0.01, z], [side * (from - 0.008), top + 0.01, z], 0.008, 0.045, m.strap);
  b.bar([side * (from - 0.008), top + 0.012, z], [side * out, top + 0.012, z], 0.045, 0.008, m.strap);
  if (top < WAIST - 0.05) b.bar([side * out, top + 0.012, z], [side * (inner(z, WAIST) - 0.03), WAIST, z], 0.008, 0.045, m.strap);
  b.add(new THREE.BoxGeometry(0.03, 0.08, 0.06), m.roller, side * (from - 0.02), F + 0.32, z);
  b.add(new THREE.BoxGeometry(0.02, 0.05, 0.03), m.black, side * (from - 0.035), F + 0.33, z);
}

function cargo(b, m) {
  // The cradle at the aft end (38): an orange tray in each side bay, narrowing aft with the hull,
  // its end frames, rails and braces, joined by a low member along the foot of the aft wall;
  // parcels strapped in it.
  const c0 = ZA + 0.04;
  const c1 = CARGO.z[0] - 0.17;
  const out = (z) => inner(z, F + 0.06) - 0.01;
  for (const side of [-1, 1]) {
    const cuts = [c0, c0 + (c1 - c0) / 3, c0 + (2 * (c1 - c0)) / 3, c1];
    for (let i = 0; i + 1 < cuts.length; i += 1) {
      const reach = out(cuts[i]);
      b.add(new THREE.BoxGeometry(reach - BAY + 0.02, 0.06, cuts[i + 1] - cuts[i]), m.cradle, (side * (BAY - 0.02 + reach)) / 2, F + 0.03, (cuts[i] + cuts[i + 1]) / 2);
    }
    for (const z of [c0 + 0.03, (c0 + c1) / 2, c1 - 0.03]) {
      b.bar([side * (BAY - 0.01), F + 0.06, z], [side * (BAY - 0.01), F + 0.78, z], 0.05, 0.05, m.cradle);
      b.bar([side * (out(z) - 0.03), F + 0.06, z], [side * (inner(z, F + 0.78) - 0.05), F + 0.78, z], 0.05, 0.05, m.cradle);
      b.bar([side * (BAY - 0.01), F + 0.78, z], [side * (inner(z, F + 0.78) - 0.05), F + 0.78, z], 0.04, 0.04, m.cradle);
    }
    for (const y of [F + 0.4, F + 0.78]) b.bar([side * (BAY - 0.01), y, c0 + 0.03], [side * (BAY - 0.01), y, c1 - 0.03], 0.045, 0.045, m.cradle, 0.04);
    b.bar([side * (BAY - 0.01), F + 0.06, c0 + 0.05], [side * (BAY - 0.01), F + 0.4, (c0 + c1) / 2], 0.03, 0.03, m.cradle);
    b.bar([side * (BAY - 0.01), F + 0.06, c1 - 0.05], [side * (BAY - 0.01), F + 0.4, (c0 + c1) / 2], 0.03, 0.03, m.cradle);
    const top = parcels(b, m, side, c0 + 0.06, c1 - 0.06, [[F + 0.065, 0.32], [F + 0.4, 0.3]], side > 0 ? 3 : 19, BAY + 0.03);
    for (const z of [c1 - 0.2, (c0 + c1) / 2 - 0.12]) strap(b, m, side, z, top, BAY + 0.03);
  }
  b.add(new THREE.BoxGeometry(2 * BAY, 0.06, 0.06), m.cradle, 0, F + 0.03, ZA + 0.03);

  // The +x stack forward of the cargo door, strapped down to the bay's track.
  const fz = [CARGO.z[1] + 0.3, STEP.z[0] - 0.5];
  const ftop = parcels(b, m, 1, fz[0], fz[1], [[F + 0.002, 0.34], [F + 0.35, 0.3], [F + 0.66, 0.24]], 41);
  for (const z of [fz[0] + 0.35, (fz[0] + fz[1]) / 2, fz[1] - 0.35]) strap(b, m, 1, z, ftop);

  // The -x bay behind a cargo net: parcels in two tiers, the net hung from the waist longeron and
  // hooked to the floor, its webbing border.
  const nz = [CARGO.z[1] + 0.5, 0.0];
  parcels(b, m, -1, nz[0] + 0.03, nz[1] - 0.03, [[F + 0.002, 0.33], [F + 0.34, 0.28]], 67, BAY + 0.02);
  const nx = -(BAY - 0.005);
  const ny = [F + 0.03, F + 0.72];
  // Its cords, a tenth of a metre apart along the border and crossing on the slant, knotted where
  // they meet.
  const high = ny[1] - ny[0];
  const cells = Math.round((nz[1] - nz[0]) / 0.1);
  const mesh = (nz[1] - nz[0]) / cells;
  const rows = Math.round(high / mesh);
  const knot = (i, j) => [nx, ny[0] + (j * high) / rows, nz[0] + i * mesh];
  for (let i = -rows; i < cells; i += 1) {
    const [j0, j1] = [Math.max(0, -i), Math.min(rows, cells - i)];
    if (j1 <= j0) continue;
    b.add(sweep([knot(i + j0, j0), knot(i + j1, j1)], round(0.005, 6), X), m.cord);
    b.add(sweep([knot(cells - i - j0, j0), knot(cells - i - j1, j1)], round(0.005, 6), X), m.cord);
  }
  for (let j = 1; j < 2 * rows; j += 1) for (let i = j % 2; i < 2 * cells; i += 2) if (i) b.add(new THREE.SphereGeometry(0.0095, 6, 3), m.cord, ...knot(i / 2, j / 2));
  b.bar([nx, ny[0], nz[0]], [nx, ny[0], nz[1]], 0.02, 0.035, m.cord);
  b.bar([nx, ny[1], nz[0]], [nx, ny[1], nz[1]], 0.02, 0.035, m.cord);
  for (const z of nz) b.bar([nx, ny[0], z], [nx, ny[1], z], 0.02, 0.035, m.cord);
  for (let k = 0; k <= 4; k += 1) {
    const z = nz[0] + 0.05 + (k * (nz[1] - nz[0] - 0.1)) / 4;
    b.bar([nx, ny[1], z], [-(inner(z, WAIST) - 0.04), WAIST, z], 0.012, 0.03, m.cord);
    b.add(new THREE.BoxGeometry(0.03, 0.04, 0.025), m.track, nx, ny[0] - 0.005, z);
  }

  // The crate opposite the cargo door, chained to the bay's track fore and aft with a tensioner in
  // each chain (40).
  const k0 = CARGO.z[0] + 0.25;
  const k1 = CARGO.z[1] - 0.25;
  const kx0 = BAY + 0.02;
  const kh = 0.46;
  const kx1 = Math.min(kx0 + 0.34, outer(k0, k1, F, F + kh));
  const kx = -(kx0 + kx1) / 2;
  b.add(new THREE.BoxGeometry(kx1 - kx0, kh, k1 - k0), m.crate, kx, F + kh / 2, (k0 + k1) / 2);
  for (const z of [k0 + 0.03, k1 - 0.03]) b.add(new THREE.BoxGeometry(kx1 - kx0 + 0.02, kh + 0.02, 0.04), m.cup, kx, F + kh / 2, z);
  for (const y of [F + 0.06, F + kh - 0.06]) b.add(new THREE.BoxGeometry(kx1 - kx0 + 0.016, 0.04, k1 - k0 - 0.08), m.housing, kx, y, (k0 + k1) / 2);
  const fore = RIBS.find((z) => z > k1 + 0.15 && z < k1 + 0.7) ?? k1 + 0.4;
  const aft = [...RIBS].reverse().find((z) => z < k0 - 0.15 && z > k0 - 0.7) ?? k0 - 0.4;
  for (const [z, ring] of [[k1 - 0.04, fore], [k0 + 0.04, aft]]) {
    for (const x of [kx0 + 0.02, kx1 - 0.03]) chain(b, m, [-x, F + kh - 0.02, z], [-1.0, F + 0.02, ring]);
  }
}

///////////////
// Fittings
///////////////

// The folding jump seat on the -x wall (40): its tube frame, red webbing back and pan, the legs
// and the lap belt; its placard over it.
function jumpSeat(b, m) {
  const z0 = 0.18;
  const z1 = 0.7;
  const zm = (z0 + z1) / 2;
  const back = -(Math.min(inner(z0, 2.1), inner(z1, 2.9)) - 0.08);
  const pan = 2.06;
  const front = -(HOLD.walk + 0.04);
  for (const z of [z0, z1]) {
    tube(b, [back, pan, z], [back, 2.94, z], 0.016, m.track, 6);
    tube(b, [back, pan, z], [front, pan, z], 0.016, m.track, 6);
    tube(b, [front, pan, z], [front + 0.02, F, z], 0.016, m.track, 6);
    b.add(new THREE.BoxGeometry(0.05, 0.012, 0.05), m.track, front + 0.02, F + 0.006, z);
  }
  tube(b, [back, 2.94, z0 - 0.02], [back, 2.94, z1 + 0.02], 0.016, m.track, 6);
  tube(b, [front, pan, z0 - 0.02], [front, pan, z1 + 0.02], 0.016, m.track, 6);
  tube(b, [front + 0.01, F + 0.18, z0], [front + 0.01, F + 0.18, z1], 0.012, m.track, 6);
  // The webbing: broad straps down the back and out along the pan, woven over and under narrower
  // ones across, and sagging a little between the tubes.
  const weave = (long, crossings, place, held, cross) => {
    const wide = (z1 - z0 - 0.02) / 5;
    const pitch = long / crossings;
    const sag = (along) => 4 * (along / long) * (1 - along / long);
    const over = (along, i) => 0.004 * Math.cos(Math.PI * (along / pitch - 0.5 + i));
    for (let i = 0; i < 5; i += 1) {
      const z = z0 + 0.01 + (i + 0.5) * wide;
      b.add(sweep(steps(0, long, crossings * 4).map((along) => place(along, z, over(along, i), sag(along))), squared(wide * 0.84, 0.005, 0.0024, 1), held, { ease: 0.002 }), m.seat);
    }
    for (let j = 0; j < crossings; j += 1) {
      const along = (j + 0.5) * pitch;
      b.add(sweep(steps(-0.5, 5.5 - 1, 20).map((i) => place(along, z0 + 0.01 + (i + 0.5) * wide, -0.004 * Math.cos(Math.PI * (j + i)), sag(along))), squared(0.058, 0.005, 0.0024, 1), cross, { ease: 0.002 }), m.seat2);
    }
  };
  weave(2.94 - pan, 5, (along, z, off, sag) => [back + 0.006 + off - 0.012 * sag, pan + along, z], Z, Y);
  weave(front - back, 3, (along, z, off, sag) => [back + along, pan + 0.006 + off - 0.018 * sag, z], Z, X);
  for (const z of [z0 + 0.08, z1 - 0.08]) {
    b.bar([back + 0.03, pan + 0.02, z], [front + 0.02, pan + 0.03, z], 0.04, 0.008, m.strap);
    b.bar([front + 0.02, pan + 0.03, z], [front + 0.03, pan - 0.25, z + (z < zm ? 0.06 : -0.06)], 0.04, 0.008, m.strap);
  }
  b.add(new THREE.BoxGeometry(0.02, 0.05, 0.07), m.roller, front + 0.035, pan - 0.27, zm);
  const pz = FIRST - 0.75;                          // between the second frame and the third
  b.add(plaque(m.rects.seat, 0.24, 0.064), m.cards, -(inner(pz, 3.12) - 0.012), 3.12, pz, turned(pz, 3.12), slope(pz, 3.12));
}

// The cargo door from inside (25, 16): the frame round the opening on the liner, the stripes on
// its sill; the door on its hinge along the head with its lining, ribs, window, placard and
// handle; the lamp that says it is open; the plane over the opening that shows the hangar while
// it is open.
function cargoDoor(zone, b, m) {
  const [z0, z1] = CARGO.z;
  const bend = 0.07;
  const [fz0, fz1, fy0, fy1] = [z0 - 0.035, z1 + 0.035, CARGO.sill - 0.035, CARGO.head + 0.035];
  const corners = [[fz1 - bend, fy1 - bend], [fz0 + bend, fy1 - bend], [fz0 + bend, fy0 + bend], [fz1 - bend, fy0 + bend]];
  const frame = corners.flatMap(([cz, cy], q) => {
    const arc = steps(0, 1, 4).map((k) => [cz + bend * Math.cos((q + k) * (Math.PI / 2)), cy + bend * Math.sin((q + k) * (Math.PI / 2))]);
    const [nz, ny] = [corners[(q + 1) % 4][0] + bend * Math.cos((q + 1) * (Math.PI / 2)), corners[(q + 1) % 4][1] + bend * Math.sin((q + 1) * (Math.PI / 2))];
    const [az, ay] = arc[4];
    return [...arc, ...steps(0, 1, 8).slice(1, -1).map((k) => [az + (nz - az) * k, ay + (ny - ay) * k])];
  });
  b.add(sweep(frame.map(([z, y]) => [inner(z, y) - 0.03, y, z]), squared(0.07, 0.07), X, { closed: true }), m.rib);
  const sy = CARGO.sill - 0.035;
  b.add(card(m.rects.hazard, z1 - z0 + 0.12, 0.06), m.cards, inner(SPAN, sy) - 0.078, sy, SPAN, -Math.PI / 2);

  // The lamp on the forward jamb, lit while the door is open, and its label.
  const jz = z1 + 0.035;
  b.add(plaque(m.rects.lamp, 0.06, 0.02, 0.004, 0.002), m.cards, inner(jz, 2.86) - 0.067, 2.86, jz, -Math.PI / 2);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.04, 0.045), basic('#3A2E1A', { fog: false }));
  lamp.position.set(inner(jz, 2.94) - 0.072, 2.94, jz);
  zone.add(lamp);

  // The door on its hinge: built in the hinge's own frame, so turning it about z swings it up and
  // out as the hull's door swings.
  const door = new THREE.Group();
  door.name = 'kestrel-hold-cargo-door';
  door.position.set(HINGE_X, CARGO.head, SPAN);
  zone.add(door);
  const d = batch();
  const local = (p) => [p[0] - HINGE_X, p[1] - CARGO.head, p[2] - SPAN];
  const dz = [z0 + 0.01, z0 + 0.38, SPAN, z1 - 0.38, z1 - 0.01];
  const dy = [CARGO.sill + 0.01, 2.0, 2.3, 2.6, 2.9, 3.1, CARGO.head - 0.01];
  const skin = patch(dz, dy, (z, y) => inner(z, y) + 0.004, { uv: (z, y) => [(z - z0) / (z1 - z0), (y - CARGO.sill) / (CARGO.head - CARGO.sill)] });
  skin.translate(-HINGE_X, -CARGO.head, -SPAN);
  d.add(skin, m.lining);
  const at = (z, y, off = 0.025) => [inner(z, y) - off, y, z];
  const rib = (points, held) => d.add(sweep(points.map(local), squared(0.045, 0.045), held), m.rib);
  for (const y of [2.06, 2.47, 3.12]) rib(steps(z0 + 0.07, z1 - 0.07, 6).map((z) => at(z, y)), Y);
  for (const z of [z0 + 0.12, z1 - 0.12]) rib(steps(CARGO.sill + 0.06, CARGO.head - 0.06, 8).map((y) => at(z, y)), Z);
  const wx = inner(SPAN, WINDOW.y) - 0.02;
  d.add(new THREE.TorusGeometry(WINDOW.r + 0.02, 0.024, 10, 36), m.housing, ...local([wx, WINDOW.y, SPAN]), -Math.PI / 2);
  const pz = SPAN + 0.43;
  d.add(plaque(m.rects.door, 0.25, 0.119, 0.012), m.cards, ...local([inner(pz, WINDOW.y) - 0.012, WINDOW.y, pz]), -Math.PI / 2, slope(pz, WINDOW.y));
  d.done(door, false);
  const pane = new THREE.Mesh(new THREE.CircleGeometry(WINDOW.r, 36).rotateY(-Math.PI / 2), basic(PAL.glass, { opacity: 0.3 }));
  pane.userData.outside = 'window';
  pane.position.set(...local([wx + 0.01, WINDOW.y, SPAN]));
  door.add(pane);

  // The handle, pointed at to open and shut the door: a plate, a D-handle standing off it, its
  // red grip.
  const handle = new THREE.Group();
  handle.name = 'kestrel-cargo';
  handle.position.set(...local(at(SPAN, 2.27, 0.01)));
  door.add(handle);
  const h = batch();
  h.add(new THREE.BoxGeometry(0.016, 0.1, 0.26), m.housing, 0, 0, 0);
  for (const dzh of [-0.1, 0.1]) h.bar([0, 0, dzh], [-0.06, 0, dzh], 0.022, 0.022, m.track);
  h.add(sweep([[-0.06, 0, -0.115], [-0.06, 0, 0.115]], round(0.015, 14), X), m.red);
  h.done(handle, false);

  // The opening, shown as a window onto the hangar while the door stands open.
  const opening = new THREE.Mesh(patch([z0, SPAN, z1], [CARGO.sill, 2.1, 2.5, 2.9, CARGO.head], (z, y) => widthAt(z, y) - 0.004), basic(PAL.glass, { opacity: 0.3, side: THREE.DoubleSide }));
  opening.userData.outside = 'window';
  opening.visible = false;
  zone.add(opening);
  return { door, handle, opening, lamp };
}

///////////////
// Building
///////////////

export function build({ zones }) {
  const zone = zones.hold;
  const m = materials();
  const b = batch();
  shell(b, m);
  bulkhead(b, m);
  floor(b, m);
  cargo(b, m);
  jumpSeat(b, m);
  const parts = cargoDoor(zone, b, m);
  b.done(zone, false);

  if (zones.cockpit) {
    const c = batch();
    cockpitFace(c, m);
    c.done(zones.cockpit, false);
  }

  // The light: three cool white lamps down the light line, each with its pool on the floor.
  const lamps = [];
  for (const [z, y] of [[0.3, C - 0.2], [-2.05, C - 0.1], [-4.25, C - 0.2]]) {
    const lamp = new THREE.PointLight('#EEF3FF', 1.35, 4.2, 1.2);
    lamp.position.set(0, y, z);
    zone.add(lamp);
    pool(zone, '#EEF3FF', 1.05, 0, F + 0.004, z).material.opacity = 0.26;
    lamps.push(lamp);
  }
  return { cargo: 0, ...parts, lamps, run: null, from: 0, to: 0, at: null };
}

// The door at `own.cargo`: swung on its hinge, the opening shown, the lamp lit while it is open.
function pose(own) {
  const open = clamp(own.cargo);
  own.door.rotation.z = CARGO.open * smooth(open);
  own.opening.visible = open > 0.004;
  own.lamp.material.color.set(open > 0.004 ? PAL.amber : '#3A2E1A');
}

export const controls = [
  {
    id: 'kestrel-cargo',
    part: 'kestrel-cargo',
    kind: 'handle',
    label: 'Cargo door: open or shut',
    tip: (own) => (motion.phase !== 'docked' ? 'Cargo door: locked shut in flight' : (own?.cargo ?? 0) > 0.5 ? 'Cargo door: open (shut it)' : 'Cargo door: shut (open it)'),
    seconds: 2.2,
    move: (p, own, state) => {
      if (!own?.door) return;
      if (own.run !== (state?.count ?? 0)) {
        own.run = state?.count ?? 0;
        own.from = own.cargo;
        own.to = motion.phase === 'docked' && own.cargo < 0.5 ? 1 : 0;
      }
      own.cargo = p >= 1 ? own.to : own.from + (own.to - own.from) * p;
      pose(own);
    },
  },
];

// Every frame aboard: in any phase but docked the door closes itself and stays shut.
export function idle(t, own, drive = {}) {
  if (!own?.door) return;
  const dt = clamp(t - (own.at ?? t), 0, 0.1);
  own.at = t;
  if ((drive.phase ?? 'docked') !== 'docked' && own.cargo > 0) {
    own.cargo = Math.max(0, own.cargo - dt / SHUT);
    own.to = 0;
  }
  pose(own);
}
