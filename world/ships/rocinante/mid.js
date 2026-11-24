// The three decks between the airlock and ops: the galley (the bolted-down table and its benches,
// the counter along the port wall with the coffee machine on it, the food dispensers, the water tap
// and the cabinets over them, and the two wall screens), the crew deck (the hall across it between
// the cabin fronts, Holden and Naomi's cabin through its open door with the crash-couch bunk, the
// locker, the desk screen and the photo; Alex's and Amos's cabins and the head behind their sliding
// doors, looked into), and the medical bay (the autodoc bed with its canopy head running on a rail,
// its arm and injector ring, the autodoc's display, the second bed, the cabinets and the drug
// dispensers). Each deck's shell, floor, ceiling, ladder, lift, placard and lamps are spine.js's.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the galley, the crew deck and the medical bay, and the hatchways up
//                          through them (plan.js)
//   build({ zones })       builds into zones.galley, zones.cabins and zones.medbay and returns what
//                          idle moves
//   controls               the coffee machine, the galley table, the three sliding doors, the bunk,
//                          the autodoc's display and its bed
//   idle(t, own, drive)    the autodoc's heartbeat, the bunk's straps and pad through the burn
import { THREE, basic, std, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { surfaces, lamps, bin, cube, rod, pipe, mesh, meshes, hitBox, handhold, stencil, screenFrame, placard, cabinDoor, FACE, SCREEN as INK, LAMPS, COLOURS, hash } from './kit.js';
import { AREAS as ALL, DOORWAYS as WAYS, DECKS, HEADROOM, LAYOUT, TABLE, BUNK, MEDBED, wall } from './plan.js';
import { SECONDS as BURN, stage } from './burn.js';

export const AREAS = ALL.mid;
export const DOORWAYS = WAYS.mid;

const PI = Math.PI;
const GALLEY = DECKS.galley;
const CREW = DECKS.cabins;
const MED = DECKS.medbay;
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const bump = (a, peak, b, x) => (x < peak ? ease(a, peak, x) : 1 - ease(peak, b, x));

const T = LAYOUT.table;
const K = LAYOUT.counter;
const A = LAYOUT.autodoc;
const { holden: HO, kamal: KA, burton: BU, head: HD, bunk: BK } = LAYOUT;
const DOOR_HIGH = 2.2;                              // a cabin doorway's height
const SLIDE = 0.8;                                  // how far a cabin door slides open
const WALL = 0.1;                                   // a cabin wall's thickness
const BED_REST = A.at[0] + A.half[0] - 0.3;         // the autodoc's canopy at rest, over the foot of the bed
const BED_HEAD = A.at[0] - A.half[0] + 0.3;         // and over the head of the bed, where a scan turns back
const CUP = 0.1;                                    // a cup's height

// The heaps a part of a deck is built in, one for each material it uses.
const heaps = () => ({
  bulkhead: bin(), lining: bin(), rib: bin(), deck: bin(), pad: bin(), gel: bin(), canvas: bin(), steel: bin(), trim: bin(), white: bin(),
  dark: bin(), black: bin(), yellow: bin(), orange: bin(), harness: bin(), strip: bin(), caution: bin(), cyan: bin(), green: bin(), amber: bin(), stencil: bin(),
});

// A group at [x, y, z] that moves, and the heaps its shapes are built in, made into its meshes by
// done().
function moving(parent, x, y, z, materials) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  const kept = {};
  const heap = (name) => (kept[name] ??= bin());
  const done = () => {
    for (const [name, into] of Object.entries(kept)) mesh(group, into, materials[name]);
    return group;
  };
  return { group, heap, done };
}

// Redraw a sign's face.
function redraw(made, draw) {
  const map = made?.material?.map;
  if (!map?.image?.getContext) return;
  draw(map.image.getContext('2d'), map.image.width, map.image.height);
  map.needsUpdate = true;
}

// A wall from x0 to x1 across the deck, WALL thick about z, floor to ceiling and clad in the
// lining's padded panels, with doorways [from, to] cut in it, each framed, and the lining's waist
// rib carried along both faces.
function wallAcross(bins, y, x0, x1, z, gaps = []) {
  const high = HEADROOM;
  const solid = [];
  let at = x0;
  for (const [a, b] of gaps) {
    solid.push([at, a]);
    cube(bins.bulkhead, b - a, high - DOOR_HIGH, WALL, (a + b) / 2, y + (high + DOOR_HIGH) / 2, z);
    for (const x of [a, b]) cube(bins.rib, 0.08, DOOR_HIGH, WALL + 0.05, x, y + DOOR_HIGH / 2, z);
    cube(bins.rib, b - a + 0.08, 0.08, WALL + 0.05, (a + b) / 2, y + DOOR_HIGH + 0.04, z);
    cube(bins.trim, b - a, 0.03, WALL + 0.06, (a + b) / 2, y + DOOR_HIGH + 0.1, z);
    at = b;
  }
  solid.push([at, x1]);
  for (const [a, b] of solid) {
    if (b - a < 0.01) continue;
    cube(bins.lining, b - a, high, WALL, (a + b) / 2, y + high / 2, z, [], true);
    cube(bins.rib, b - a, 0.08, WALL + 0.03, (a + b) / 2, y + 1.5, z);
  }
}

// A wall along the deck from z0 to z1, WALL thick about x, floor to ceiling, clad the same.
function wallAlong(bins, y, x, z0, z1) {
  cube(bins.lining, WALL, HEADROOM, z1 - z0, x, y + HEADROOM / 2, (z0 + z1) / 2, [], true);
  cube(bins.rib, WALL + 0.03, 0.08, z1 - z0, x, y + 1.5, (z0 + z1) / 2);
}

// A crew bunk: a crash couch laid flat, its tray on a gimbal post at either end and the gel pad in
// it, from x0 to x1 and z0 to z1, the pad's top `top` over the deck at y. The pad is built in
// `pad`, a group set on the tray, so it can squash under thrust.
function bunkTray(bins, y, [x0, x1], [z0, z1], top, along = 'z') {
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const [w, d] = [x1 - x0, z1 - z0];
  cube(bins.dark, w, 0.08, d, cx, y + top - 0.14, cz);
  for (const side of [-1, 1]) {
    if (along === 'z') {
      cube(bins.dark, 0.05, 0.12, d, side < 0 ? x0 + 0.025 : x1 - 0.025, y + top - 0.06, cz);
      const z = side < 0 ? z0 + 0.25 : z1 - 0.25;
      cube(bins.rib, w * 0.5, 0.06, 0.12, cx, y + top - 0.2, z);
      cube(bins.rib, 0.12, top - 0.2, 0.12, cx, y + (top - 0.2) / 2, z);
    } else {
      cube(bins.dark, w, 0.12, 0.05, cx, y + top - 0.06, side < 0 ? z0 + 0.025 : z1 - 0.025);
      const x = side < 0 ? x0 + 0.25 : x1 - 0.25;
      cube(bins.rib, 0.12, 0.06, d * 0.5, x, y + top - 0.2, cz);
      cube(bins.rib, 0.12, top - 0.2, 0.12, x, y + (top - 0.2) / 2, cz);
    }
  }
}

///////////////
// Faces of the screens and signs
///////////////

const font = (size, weight = 600) => `${weight} ${Math.round(size)}px ${FACE}`;

// The coffee machine's little screen: READY, the bar filling as it brews, then the cup's number.
function coffeeFace(pen, w, h, brew, cups) {
  pen.fillStyle = INK.glass;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = INK.rule;
  pen.lineWidth = 2;
  pen.strokeRect(2, 2, w - 4, h - 4);
  const busy = brew > 0 && brew < 1;
  text(pen, busy ? 'BREWING' : cups ? `CUP ${cups}` : 'READY', w * 0.5, h * 0.36, { font: font(h * 0.26, 700), color: busy ? INK.amber : INK.caption, align: 'center', base: 'middle', track: '2px' });
  pen.fillStyle = '#0F2229';
  pen.fillRect(w * 0.12, h * 0.64, w * 0.76, h * 0.14);
  pen.fillStyle = busy ? INK.amber : INK.cyan;
  pen.fillRect(w * 0.12, h * 0.64, w * 0.76 * (busy ? brew : cups ? 1 : 0), h * 0.14);
}

// The ship's news on the galley's dorsal wall.
function newsFace(pen, w, h) {
  screenFrame(pen, w, h, 'SHIPNET  ·  NEWS');
  pen.fillStyle = INK.amber;
  pen.fillRect(w * 0.82, h * 0.1, w * 0.12, h * 0.1);
  text(pen, 'LIVE', w * 0.88, h * 0.155, { font: font(h * 0.07, 700), color: INK.glass, align: 'center', base: 'middle' });
  // A picture of Jupiter beside the headlines.
  const [cx, cy, r] = [w * 0.2, h * 0.55, h * 0.26];
  pen.save();
  pen.beginPath();
  pen.arc(cx, cy, r, 0, PI * 2);
  pen.clip();
  ['#C9A27A', '#E6D2B2', '#A8774F', '#E1C9A2', '#B98A5E', '#EAD8BC', '#9C6C47'].forEach((band, i) => {
    pen.fillStyle = band;
    pen.fillRect(cx - r, cy - r + (i * 2 * r) / 7, 2 * r, (2 * r) / 7 + 1);
  });
  pen.fillStyle = '#B5523A';
  pen.beginPath();
  pen.ellipse(cx + r * 0.3, cy + r * 0.25, r * 0.2, r * 0.11, 0, 0, PI * 2);
  pen.fill();
  pen.restore();
  const lines = [
    ['0412', 'ICE HAULER CANTERBURY LOST'],
    ['0398', 'MCRN FLEET HOLDS AT JUPITER'],
    ['0371', 'CERES RAISES WATER RATION'],
    ['0355', 'TYCHO: NAUVOO ON SCHEDULE'],
    ['0340', 'PIRACY WARNING FOR THE BELT'],
  ];
  lines.forEach(([stamp, words], i) => {
    const y = h * (0.34 + i * 0.12);
    text(pen, stamp, w * 0.42, y, { font: font(h * 0.055, 600), color: INK.dim, base: 'middle', track: '1px' });
    text(pen, words, w * 0.5, y, { font: fitFont(pen, words, w * 0.45, Math.round(h * 0.06), FACE, 600, 1), color: i === 0 ? INK.caption : '#9FB8C0', base: 'middle', track: '1px' });
  });
}

// The watch rota on the galley's starboard wall: who has the watch in each six hours.
function rotaFace(pen, w, h) {
  screenFrame(pen, w, h, 'WATCH ROTA');
  const names = ['HOLDEN', 'NAGATA', 'KAMAL', 'BURTON'];
  const hours = ['00', '06', '12', '18'];
  hours.forEach((hour, j) => text(pen, hour, w * (0.42 + j * 0.14), h * 0.3, { font: font(h * 0.07), color: INK.dim, align: 'center', base: 'middle' }));
  names.forEach((name, i) => {
    const y = h * (0.42 + i * 0.13);
    text(pen, name, w * 0.06, y, { font: font(h * 0.075, 700), color: INK.caption, base: 'middle', track: '2px' });
    hours.forEach((hour, j) => {
      const on = (i + j) % 4 === 0;
      pen.fillStyle = on ? INK.cyan : '#0F2229';
      pen.fillRect(w * (0.36 + j * 0.14), y - h * 0.04, w * 0.12, h * 0.08);
    });
  });
  text(pen, 'BURN ALARM: STRAP IN', w * 0.06, h * 0.93, { font: font(h * 0.06, 600), color: INK.amber, base: 'middle', track: '2px' });
}

// The label strip over the food dispensers.
function dispenserLabels(pen, w, h) {
  pen.fillStyle = '#12171C';
  pen.fillRect(0, 0, w, h);
  ['PROTEIN', 'NOODLES', 'FLAVOUR'].forEach((words, i) => {
    text(pen, words, w * (i + 0.5) / 3, h * 0.55, { font: fitFont(pen, words, w * 0.3, Math.round(h * 0.55), FACE, 700, 2), color: '#E8ECEF', align: 'center', base: 'middle', track: '2px' });
  });
}

// The desk screen in Holden's cabin.
function deskFace(pen, w, h) {
  screenFrame(pen, w, h, 'J. HOLDEN');
  const lines = [['MSG', 'TYCHO STATION', INK.amber], ['MSG', 'N. NAGATA', INK.caption], ['LOG', 'CAPTAIN 0412', INK.caption], ['SYS', 'REACTOR NOMINAL', INK.dim]];
  lines.forEach(([kind, words, color], i) => {
    const y = h * (0.36 + i * 0.15);
    text(pen, kind, w * 0.06, y, { font: font(h * 0.08, 700), color: INK.dim, base: 'middle', track: '2px' });
    text(pen, words, w * 0.24, y, { font: font(h * 0.08, 600), color, base: 'middle', track: '1px' });
  });
}

// The cabin's panel on the wall across from the bunk: its lights, the comms line, the push the ship
// is under and the burn alarm.
function cabinPanel(pen, w, h) {
  screenFrame(pen, w, h, 'CABIN 1');
  const rows = [['LIGHTS', 'DIM', INK.caption], ['COMMS', 'OPS  ·  OPEN', INK.caption], ['THRUST', '0.0 G', INK.dim], ['BURN ALARM', 'ARMED', INK.amber]];
  rows.forEach(([label, value, color], i) => {
    const y = h * (0.38 + i * 0.15);
    text(pen, label, w * 0.07, y, { font: font(h * 0.085, 700), color: INK.dim, base: 'middle', track: '2px' });
    text(pen, value, w * 0.93, y, { font: font(h * 0.085, 700), color, align: 'right', base: 'middle', track: '1px' });
  });
}

// The photo on Holden's desk: the family farm in Montana, eight parents and a boy in front of it.
function familyPhoto(pen, w, h) {
  pen.fillStyle = '#F1ECE0';
  pen.fillRect(0, 0, w, h);
  const [x0, y0, x1, y1] = [w * 0.07, h * 0.08, w * 0.93, h * 0.92];
  const sky = pen.createLinearGradient(0, y0, 0, y1);
  sky.addColorStop(0, '#7FA6C9');
  sky.addColorStop(0.55, '#CFDDE6');
  sky.addColorStop(0.56, '#9A9A58');
  sky.addColorStop(1, '#6E7A3C');
  pen.fillStyle = sky;
  pen.fillRect(x0, y0, x1 - x0, y1 - y0);
  pen.fillStyle = '#5F6B7A';
  pen.beginPath();
  pen.moveTo(x0, y0 + (y1 - y0) * 0.55);
  [[0.2, 0.36], [0.38, 0.47], [0.58, 0.3], [0.8, 0.44], [1, 0.38]].forEach(([u, v]) => pen.lineTo(x0 + (x1 - x0) * u, y0 + (y1 - y0) * v));
  pen.lineTo(x1, y0 + (y1 - y0) * 0.55);
  pen.fill();
  pen.fillStyle = '#E9E2D2';
  pen.fillRect(x0 + (x1 - x0) * 0.66, y0 + (y1 - y0) * 0.42, (x1 - x0) * 0.2, (y1 - y0) * 0.14);
  pen.fillStyle = '#8C3B2E';
  pen.beginPath();
  pen.moveTo(x0 + (x1 - x0) * 0.64, y0 + (y1 - y0) * 0.43);
  pen.lineTo(x0 + (x1 - x0) * 0.76, y0 + (y1 - y0) * 0.33);
  pen.lineTo(x0 + (x1 - x0) * 0.88, y0 + (y1 - y0) * 0.43);
  pen.fill();
  for (let i = 0; i < 9; i += 1) {
    const small = i === 4;
    const x = x0 + (x1 - x0) * (0.12 + i * 0.075);
    const tall = (y1 - y0) * (small ? 0.2 : 0.3 + 0.04 * hash(i + 3));
    const foot = y0 + (y1 - y0) * 0.94;
    pen.fillStyle = ['#3B4A5C', '#6B4B3A', '#2F3B2C', '#7A6A55', '#B5463A', '#4F5960', '#5B3C49', '#384A42', '#6F5A3F'][i];
    pen.fillRect(x - w * 0.022, foot - tall, w * 0.044, tall * 0.8);
    pen.fillStyle = '#C9A487';
    pen.beginPath();
    pen.arc(x, foot - tall - h * 0.025, h * 0.03, 0, PI * 2);
    pen.fill();
  }
}

// The photo over Alex's bunk: a dome on the red plain of Mars under a butterscotch sky.
function marsPhoto(pen, w, h) {
  pen.fillStyle = '#EDE6D8';
  pen.fillRect(0, 0, w, h);
  const [x0, y0, x1, y1] = [w * 0.07, h * 0.08, w * 0.93, h * 0.92];
  const sky = pen.createLinearGradient(0, y0, 0, y1);
  sky.addColorStop(0, '#C79A66');
  sky.addColorStop(0.6, '#E2B98A');
  sky.addColorStop(0.61, '#9C4A2C');
  sky.addColorStop(1, '#6E2F1E');
  pen.fillStyle = sky;
  pen.fillRect(x0, y0, x1 - x0, y1 - y0);
  pen.fillStyle = '#D9E0E4';
  pen.beginPath();
  pen.arc(x0 + (x1 - x0) * 0.45, y0 + (y1 - y0) * 0.61, (y1 - y0) * 0.24, PI, 0);
  pen.fill();
  pen.strokeStyle = '#8E9AA2';
  pen.lineWidth = 1;
  for (let i = 1; i < 4; i += 1) {
    pen.beginPath();
    pen.arc(x0 + (x1 - x0) * 0.45, y0 + (y1 - y0) * 0.61, (y1 - y0) * 0.24 * (i / 4), PI, 0);
    pen.stroke();
  }
}

// A nameplate by a doorway.
function nameplate(pen, w, h, words) {
  pen.fillStyle = '#12171C';
  pen.fillRect(0, 0, w, h);
  text(pen, words, w * 0.5, h * 0.52, { font: fitFont(pen, words, w * 0.86, Math.round(h * 0.6), FACE, 700, 3), color: '#E8ECEF', align: 'center', base: 'middle', track: '3px' });
  pen.fillStyle = COLOURS.trim;
  pen.fillRect(w * 0.07, h * 0.86, w * 0.86, h * 0.06);
}

// The autodoc's display: the patient's outline with the scan line over it, the vitals drawn left to
// right as they are read, and the state; the box at the lower right is left dark for the heartbeat
// trace, which scrolls over it. `scan` is where the canopy is along the bed (0 the foot, 1 the head),
// `read` how far the vitals are drawn, `state` 'standby', 'scan' or 'done'.
function autodocFace(pen, w, h, { scan = -1, read = 0, state = 'standby' } = {}) {
  screenFrame(pen, w, h, 'AUTODOC');
  const status = { standby: ['STANDBY', INK.dim], scan: ['SCANNING', INK.amber], done: ['SCAN COMPLETE', LAMPS.green] }[state];
  text(pen, status[0], w * 0.95, h * 0.15, { font: font(h * 0.075, 700), color: status[1], align: 'right', base: 'middle', track: '2px' });
  // The outline, head at the top.
  const [bx, by, bw, bh] = [w * 0.06, h * 0.26, w * 0.24, h * 0.68];
  const cx = bx + bw / 2;
  pen.strokeStyle = state === 'standby' ? '#2E5B66' : INK.cyan;
  pen.lineWidth = 2;
  pen.beginPath();
  pen.arc(cx, by + bh * 0.07, bh * 0.06, 0, PI * 2);
  pen.moveTo(cx - bw * 0.18, by + bh * 0.16);
  pen.lineTo(cx + bw * 0.18, by + bh * 0.16);
  pen.lineTo(cx + bw * 0.13, by + bh * 0.52);
  pen.lineTo(cx + bw * 0.16, by + bh * 0.98);
  pen.lineTo(cx + bw * 0.03, by + bh * 0.98);
  pen.lineTo(cx, by + bh * 0.58);
  pen.lineTo(cx - bw * 0.03, by + bh * 0.98);
  pen.lineTo(cx - bw * 0.16, by + bh * 0.98);
  pen.lineTo(cx - bw * 0.13, by + bh * 0.52);
  pen.closePath();
  pen.moveTo(cx - bw * 0.2, by + bh * 0.17);
  pen.lineTo(cx - bw * 0.36, by + bh * 0.5);
  pen.moveTo(cx + bw * 0.2, by + bh * 0.17);
  pen.lineTo(cx + bw * 0.36, by + bh * 0.5);
  pen.stroke();
  if (scan >= 0 && scan <= 1) {
    const y = by + bh * (1 - scan);
    pen.fillStyle = 'rgba(95, 211, 232, 0.25)';
    pen.fillRect(bx, y - h * 0.03, bw, h * 0.06);
    pen.fillStyle = INK.cyan;
    pen.fillRect(bx, y - 1, bw, 2);
  }
  // The vitals.
  const rows = [['HR', '64', 0], ['BP', '118/76', 1], ['SPO2', '98', 2]];
  for (const [label, value, i] of rows) {
    const y = h * (0.33 + i * 0.12);
    text(pen, label, w * 0.36, y, { font: font(h * 0.065, 700), color: INK.dim, base: 'middle', track: '1px' });
    if (read > 0) text(pen, value, w * 0.95, y, { font: font(h * 0.07, 700), color: INK.caption, align: 'right', base: 'middle' });
    pen.strokeStyle = '#1D4652';
    pen.lineWidth = 1;
    pen.beginPath();
    pen.moveTo(w * 0.47, y);
    pen.lineTo(w * 0.8, y);
    pen.stroke();
    if (read <= 0) continue;
    pen.strokeStyle = INK.cyan;
    pen.lineWidth = 2;
    pen.beginPath();
    const steps = 30;
    for (let k = 0; k <= steps * read; k += 1) {
      const x = w * (0.47 + 0.33 * (k / steps));
      const v = Math.sin(k * (0.9 + i * 0.4) + i) * 0.5 + (k % 7 === 3 && i === 0 ? -1.4 : 0);
      if (k === 0) pen.moveTo(x, y + v * h * 0.03);
      else pen.lineTo(x, y + v * h * 0.03);
    }
    pen.stroke();
  }
  if (state === 'done') text(pen, 'NO TRAUMA', w * 0.36, h * 0.69, { font: font(h * 0.08, 700), color: LAMPS.green, base: 'middle', track: '3px' });
  pen.strokeStyle = INK.rule;
  pen.lineWidth = 1;
  pen.strokeRect(w * 0.36, h * 0.76, w * 0.59, h * 0.16);
}

// The heartbeat trace, one beat to the width; scrolled along by idle.
function heartbeat(pen, w, h) {
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = LAMPS.green;
  pen.lineWidth = 2;
  pen.beginPath();
  const mid = h * 0.6;
  const beat = [[0, 0], [0.3, 0], [0.34, -0.12], [0.38, 0], [0.44, 0], [0.47, 0.18], [0.5, -0.9], [0.53, 0.4], [0.56, 0], [0.68, 0], [0.74, -0.2], [0.8, 0], [1, 0]];
  beat.forEach(([u, v], i) => (i ? pen.lineTo(u * w, mid + v * h * 0.5) : pen.moveTo(u * w, mid + v * h * 0.5)));
  pen.stroke();
}

// The monitor over the second bed, standing by.
function bedMonitor(pen, w, h) {
  screenFrame(pen, w, h, 'BED 2');
  text(pen, 'VACANT', w * 0.5, h * 0.55, { font: font(h * 0.14, 700), color: INK.dim, align: 'center', base: 'middle', track: '3px' });
  pen.strokeStyle = '#2E5B66';
  pen.lineWidth = 2;
  pen.beginPath();
  pen.moveTo(w * 0.08, h * 0.8);
  pen.lineTo(w * 0.92, h * 0.8);
  pen.stroke();
}

// The drug dispensers' face: a rack of cartridges, each with its coloured cap and its name, and the
// stock line.
function drugFace(pen, w, h) {
  pen.fillStyle = '#E4E9EC';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#12171C';
  pen.fillRect(0, 0, w, h * 0.14);
  text(pen, 'PHARMACY', w * 0.05, h * 0.075, { font: font(h * 0.08, 700), color: '#E8ECEF', base: 'middle', track: '3px' });
  text(pen, 'STOCK OK', w * 0.95, h * 0.075, { font: font(h * 0.07, 700), color: LAMPS.green, align: 'right', base: 'middle', track: '2px' });
  const names = ['ANTI-RAD', 'ANTICANCER', 'ANALGESIC', 'COAGULANT', 'ANTIBIOTIC', 'SEDATIVE', 'STIMULANT', 'ANTI-NAUSEA', 'JUICE', 'SALINE', 'ADRENALINE', 'IMMUNO'];
  const caps = ['#C8452C', '#D9A520', '#5FD3E8', '#5BFF8E', '#3E6FB0', '#9A6BC2', '#E07A2F', '#7FA6A0', '#E8ECEF'];
  const [cols, rows] = [4, 3];
  names.forEach((name, i) => {
    const [c, r] = [i % cols, Math.floor(i / cols)];
    const x = w * (0.05 + c * 0.23);
    const y = h * (0.2 + r * 0.26);
    pen.fillStyle = '#C3CBD0';
    pen.fillRect(x, y, w * 0.2, h * 0.22);
    pen.fillStyle = caps[Math.floor(hash(i + 11) * caps.length)];
    pen.fillRect(x + w * 0.02, y + h * 0.02, w * 0.16, h * 0.06);
    text(pen, name, x + w * 0.1, y + h * 0.15, { font: fitFont(pen, name, w * 0.18, Math.round(h * 0.06), FACE, 700, 1), color: '#1A1C1E', align: 'center', base: 'middle', track: '1px' });
  });
}

///////////////
// The galley
///////////////

function galley(zone, mats, lit) {
  const y = GALLEY;
  const bins = heaps();

  // The table, bolted to the deck on two pedestals, its top steel with a dark edge, and the benches
  // either side of it, padded, on their own posts.
  const [tx, tz] = T.at;
  const [hx, hz] = T.half;
  cube(bins.steel, hx * 2, 0.04, hz * 2, tx, y + T.top - 0.02, tz);
  cube(bins.rib, hx * 2 + 0.04, 0.05, hz * 2 + 0.04, tx, y + T.top - 0.065, tz);
  for (const dx of [-0.62, 0.62]) {
    rod(bins.rib, [tx + dx, y, tz], [tx + dx, y + T.top - 0.09, tz], 0.055, 8);
    cube(bins.dark, 0.36, 0.03, 0.4, tx + dx, y + 0.015, tz);
    for (const [bx, bz] of [[-0.13, -0.15], [0.13, -0.15], [-0.13, 0.15], [0.13, 0.15]]) cube(bins.steel, 0.03, 0.02, 0.03, tx + dx + bx, y + 0.04, tz + bz);
    cube(bins.rib, 0.1, 0.04, hz * 2 - 0.1, tx + dx, y + T.top - 0.1, tz);
  }
  for (const bz of T.benches) {
    cube(bins.pad, hx * 2 - 0.1, 0.07, 0.34, tx, y + 0.425, bz);
    cube(bins.dark, hx * 2 - 0.04, 0.05, 0.38, tx, y + 0.365, bz);
    for (const dx of [-0.72, 0.72]) {
      cube(bins.rib, 0.07, 0.34, 0.07, tx + dx, y + 0.17, bz);
      cube(bins.dark, 0.24, 0.02, 0.24, tx + dx, y + 0.01, bz);
    }
    rod(bins.rib, [tx - 0.72, y + 0.12, bz], [tx + 0.72, y + 0.12, bz], 0.018, 5);
  }
  // Two squeeze mugs and a bulb left on the table.
  for (const [mx, mz, i] of [[tx - 0.55, tz - 0.18, 0], [tx + 0.48, tz + 0.12, 1]]) {
    rod(i ? bins.white : bins.trim, [mx, y + T.top, mz], [mx, y + T.top + 0.09, mz], 0.035, 8);
    cube(bins.dark, 0.06, 0.01, 0.06, mx, y + T.top + 0.095, mz);
    cube(bins.black, 0.015, 0.05, 0.02, mx + 0.045, y + T.top + 0.045, mz);
  }

  // The counter along the port wall: its cabinets, their steel doors and handles, the steel top and
  // the splash plate behind it.
  const [kx0, kx1] = K.x;
  const [kz0, kz1] = K.z;
  const kcx = (kx0 + kx1) / 2;
  const kcz = (kz0 + kz1) / 2;
  const long = kz1 - kz0;
  const top = y + K.top;
  cube(bins.dark, kx1 - kx0 - 0.02, K.top - 0.1, long, kcx - 0.01, y + 0.05 + (K.top - 0.1) / 2, kcz);
  cube(bins.black, kx1 - kx0 - 0.08, 0.1, long, kcx - 0.04, y + 0.05, kcz);
  const doors = 5;
  for (let i = 0; i < doors; i += 1) {
    const z = kz0 + (long / doors) * (i + 0.5);
    cube(bins.steel, 0.02, 0.68, long / doors - 0.04, kx1 + 0.005, y + 0.48, z);
    cube(bins.black, 0.03, 0.025, 0.22, kx1 + 0.02, y + 0.76, z);
  }
  cube(bins.steel, kx1 - kx0 + 0.06, 0.05, long + 0.04, kcx + 0.02, top - 0.025, kcz);
  cube(bins.trim, 0.02, 0.05, long + 0.04, kx1 + 0.05, top - 0.025, kcz);
  cube(bins.steel, 0.02, 0.6, long, kx0 - 0.01, top + 0.3, kcz);

  // The wall cabinets over it, clear of the coffee machine and the dispensers, and a red rail under
  // them to hold on by.
  const [ux0, ux1] = [kx0 + 0.04, kx0 + 0.38];
  cube(bins.bulkhead, ux1 - ux0, 0.6, long, (ux0 + ux1) / 2, y + 1.92, kcz);
  for (let i = 0; i < doors; i += 1) {
    const z = kz0 + (long / doors) * (i + 0.5);
    cube(bins.steel, 0.02, 0.54, long / doors - 0.04, ux1 + 0.005, y + 1.92, z);
    cube(bins.black, 0.03, 0.18, 0.025, ux1 + 0.02, y + 1.76, z + (long / doors) * 0.36);
    cube(bins.green, 0.012, 0.02, 0.04, ux1 + 0.018, y + 2.14, z - (long / doors) * 0.36);
  }
  rod(bins.trim, [ux1 + 0.06, y + 1.58, kz0 + 0.1], [ux1 + 0.06, y + 1.58, kz1 - 0.1], 0.018, 6);
  for (const z of [kz0 + 0.1, kz1 - 0.1]) cube(bins.rib, 0.08, 0.03, 0.03, ux1 + 0.02, y + 1.58, z);
  cube(bins.strip, 0.04, 0.015, long - 0.2, ux1 - 0.05, y + 1.615, kcz);

  // The food dispensers: three hoppers on the splash plate with their windows, nozzles and buttons,
  // and the label strip over them.
  const hoppers = [-0.95, -0.62, -0.29];
  for (const z of hoppers) {
    cube(bins.steel, 0.24, 0.42, 0.28, kx0 + 0.14, y + 1.36, z);
    cube(bins.black, 0.01, 0.16, 0.18, kx0 + 0.265, y + 1.44, z);
    cube(bins.dark, 0.1, 0.06, 0.08, kx0 + 0.21, y + 1.12, z);
    rod(bins.black, [kx0 + 0.23, y + 1.09, z], [kx0 + 0.23, y + 1.05, z], 0.015, 5);
    cube(bins.amber, 0.012, 0.035, 0.035, kx0 + 0.266, y + 1.25, z);
  }
  sign(zone, 0.96, 0.08, dispenserLabels, { x: kx0 + 0.27, y: y + 1.62, z: (hoppers[0] + hoppers[2]) / 2, ry: PI / 2, ppm: 300, fog: false });
  // The water tap and its basin.
  const sink = 1.3;
  cube(bins.black, 0.32, 0.005, 0.34, kcx, top + 0.002, sink);
  pipe(bins.steel, [[kx0 + 0.02, top + 0.32, sink], [kx0 + 0.2, top + 0.32, sink], [kx0 + 0.24, top + 0.24, sink]], 0.016, 6);
  cube(bins.steel, 0.05, 0.05, 0.05, kx0 + 0.04, top + 0.32, sink);
  for (const dz of [-0.07, 0.07]) cube(bins.trim, 0.04, 0.03, 0.03, kx0 + 0.05, top + 0.2, sink + dz);

  // The coffee machine: its steel body, the brew bay with the spout and the drip tray, the little
  // screen and its two lamps.
  const [cx, cy, cz] = LAYOUT.coffee;
  const [cw, ch, cd] = [0.4, 0.55, 0.45];
  const front = cx + cd / 2;
  cube(bins.steel, cd, ch, cw, cx, cy + ch / 2, cz, ['+u']);
  cube(bins.steel, 0.02, 0.2, cw, front - 0.01, cy + ch - 0.1, cz);
  for (const side of [-1, 1]) cube(bins.steel, 0.02, ch - 0.2, 0.08, front - 0.01, cy + (ch - 0.2) / 2, cz + side * (cw / 2 - 0.04));
  cube(bins.black, 0.02, ch - 0.2, cw - 0.16, front - 0.14, cy + (ch - 0.2) / 2, cz);
  cube(bins.dark, 0.14, 0.02, cw - 0.16, front - 0.07, cy + ch - 0.21, cz);
  cube(bins.dark, cd + 0.02, 0.04, cw + 0.02, cx, cy + ch + 0.02, cz);
  const spoutY = cy + 0.3;
  cube(bins.dark, 0.06, 0.04, 0.06, front - 0.07, spoutY + 0.03, cz);
  rod(bins.black, [front - 0.07, spoutY + 0.01, cz], [front - 0.07, spoutY - 0.01, cz], 0.012, 6);
  cube(bins.rib, 0.18, 0.015, cw - 0.12, front - 0.04, cy + 0.008, cz);
  for (let i = 0; i < 4; i += 1) cube(bins.black, 0.16, 0.004, 0.012, front - 0.04, cy + 0.017, cz - 0.09 + i * 0.06);
  const face = sign(zone, 0.16, 0.09, (pen, w, h) => coffeeFace(pen, w, h, 0, 0), { x: front + 0.001, y: cy + ch - 0.1, z: cz, ry: PI / 2, ppm: 600, fog: false });
  const ready = basic(LAMPS.green, { fog: false });
  const brewing = basic('#3A2A14', { fog: false });
  const lamp = (material, z) => {
    const made = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.025, 0.025), material);
    made.position.set(front + 0.006, cy + ch - 0.1, z);
    zone.add(made);
    return made;
  };
  lamp(ready, cz - 0.13);
  lamp(brewing, cz + 0.13);
  // The cup, the stream of coffee, the coffee rising in the cup, and the steam off it.
  const cupMat = std('#E9EEF0', { rough: 0.45, side: THREE.DoubleSide });
  const cup = new THREE.Group();
  cup.position.set(front - 0.07, cy + 0.016, cz);
  zone.add(cup);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, CUP, 10, 1, true), cupMat);
  body.position.y = CUP / 2;
  cup.add(body);
  const base = new THREE.Mesh(new THREE.CircleGeometry(0.03, 10), cupMat);
  base.rotation.x = -PI / 2;
  base.position.y = 0.004;
  cup.add(base);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 4, 8, PI), cupMat);
  handle.rotation.z = -PI / 2;
  handle.position.set(0, CUP / 2, 0.036);
  handle.rotation.y = PI / 2;
  cup.add(handle);
  const brown = std('#3B2416', { rough: 0.3 });
  const surface = new THREE.Mesh(new THREE.CircleGeometry(0.033, 10), brown);
  surface.rotation.x = -PI / 2;
  surface.visible = false;
  cup.add(surface);
  cup.visible = false;
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 5, 1, true), brown);
  stream.position.set(front - 0.07, spoutY, cz);
  stream.visible = false;
  zone.add(stream);
  const wisp = canvasTex(32, 64, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h * 0.6, 0, w / 2, h * 0.6, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  });
  const steamMat = new THREE.MeshBasicMaterial({ map: wisp, color: '#C9D3DA', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const steam = new THREE.Group();
  steam.position.set(front - 0.07, cy + 0.016 + CUP, cz);
  zone.add(steam);
  for (const turn of [0, PI / 2]) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.16), steamMat);
    plane.rotation.y = turn;
    plane.position.y = 0.08;
    steam.add(plane);
  }
  steam.visible = false;
  hitBox(zone, 'roci-coffee', 0.5, 0.62, 0.5, cx + 0.04, cy + ch / 2, cz);

  // The two wall screens: the ship's news over the table on the dorsal wall, and the watch rota on
  // the starboard wall.
  const news = { w: 1.1, h: 0.62, y: y + 1.62 };
  const dorsal = wall(news.y).zf;
  cube(bins.dark, news.w + 0.08, news.h + 0.08, 0.06, tx, news.y, dorsal - 0.03);
  sign(zone, news.w, news.h, newsFace, { x: tx, y: news.y, z: dorsal - 0.065, ry: PI, ppm: 360, fog: false });
  const rota = { w: 0.8, h: 0.55, y: y + 1.55, z: 1.05 };
  const starboard = wall(rota.y).hw;
  cube(bins.dark, 0.06, rota.h + 0.08, rota.w + 0.08, starboard - 0.03, rota.y, rota.z);
  sign(zone, rota.w, rota.h, rotaFace, { x: starboard - 0.065, y: rota.y, z: rota.z, ry: -PI / 2, ppm: 260, fog: false });

  // The galley's stencil on the dorsal wall beside the news, under where the lining leans in.
  sign(zone, 0.7, 0.21, (pen, w, h) => placard(pen, w, h, 'GALLEY', 'SECURE FOR BURN'), { x: tx + 1.3, y: y + 1.85, z: dorsal - 0.01, ry: PI, ppm: 220, fog: false });

  const seat = hitBox(zone, 'roci-table', hx * 2, 0.9, T.benches[1] - T.benches[0] + 0.4, tx, y + 0.45, tz);

  meshes(zone, bins, { ...mats, strip: lit.strip, caution: lit.caution, cyan: lit.cyanStatic, green: lit.greenStatic, amber: lit.amberStatic }, 'galley-mid');
  return { seats: { galley: seat }, coffee: { face, cup, surface, stream, steam, steamMat, ready, brewing, spoutY, cupY: cy + 0.016, cups: 0, key: '' } };
}

///////////////
// The crew deck
///////////////

function cabins(zone, mats, lit) {
  const y = CREW;
  const bins = heaps();
  const zf = wall(y + 1.5).zf;
  const zb = wall(y + 1.5).zb;
  const hw = wall(y + 1.5).hw + 0.1;

  // The cabin fronts across the deck either side of the hall, and the walls between the cabins.
  // Holden's door stands open, slid back into the wall; Burton's side wall stands just off the
  // ladder well's rail, and a filler closes the gap between the lift's shaft and the head.
  const front = HO.z[0] + WALL / 2;
  const back = BU.z[1] - WALL / 2;
  wallAcross(bins, y, -hw, KA.x[0] - WALL / 2, front, [HO.door]);
  wallAcross(bins, y, KA.x[0] - WALL / 2, hw, front, [KA.door]);
  wallAlong(bins, y, KA.x[0], front + WALL / 2, zf + 0.1);
  const wellSide = LAYOUT.well.x[0] - 0.12;
  wallAcross(bins, y, -hw, wellSide, back, [BU.door]);
  wallAlong(bins, y, wellSide - WALL / 2 + 0.02, zb - 0.1, back - WALL / 2);
  wallAcross(bins, y, HD.x[0], hw, back, [HD.door]);
  wallAlong(bins, y, HD.x[0] + WALL / 2, zb - 0.1, back - WALL / 2);
  const shaft = LAYOUT.lift;
  cube(bins.bulkhead, HD.x[0] - shaft.x[1], HEADROOM, 0.06, (HD.x[0] + shaft.x[1]) / 2, y + HEADROOM / 2, shaft.z[1]);
  sign(zone, 0.5, 0.12, (pen, w, h) => nameplate(pen, w, h, 'HOLDEN  ·  NAGATA'), { x: (HO.door[1] + KA.x[0]) / 2, y: y + 1.6, z: front - WALL / 2 - 0.004, ry: PI, ppm: 400, fog: false });
  sign(zone, 0.8, 0.24, (pen, w, h) => placard(pen, w, h, 'CREW BERTHING', 'STRAP IN FOR BURNS'), { x: -hw + 0.12, y: y + 2.2, z: (front + back) / 2, ry: PI / 2, ppm: 220, fog: false });
  // The hall's handholds between the doors, and its stencils.
  for (const [x, z, n] of [[-0.5, front - WALL / 2, -1], [-2.75, back + WALL / 2, 1]]) handhold(bins.orange, [x, y + 1.0, z], [x, y + 1.75, z], [0, 0, n], 0.08);
  stencil(bins.stencil, 7, [-2.75, y + 2.4, back + WALL / 2], [0, 0, 1], [0, 1, 0], 0.5);
  stencil(bins.stencil, 8, [0.25, y + 2.4, front - WALL / 2], [0, 0, -1], [0, 1, 0], 0.55);
  stencil(bins.stencil, 0, [1.2, y + 2.4, back + WALL / 2], [0, 0, 1], [0, 1, 0], 0.62);

  // The sliding doors: Alex's, Amos's and the head's, each with its nameplate on the hall side,
  // shut, in the middle of the wall's thickness so each slides into the wall.
  const door = (span, z, facing, name, dir) => {
    const w = span[1] - span[0];
    const group = new THREE.Group();
    group.position.set((span[0] + span[1]) / 2, y + (DOOR_HIGH - 0.02) / 2, z);
    zone.add(group);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(w, DOOR_HIGH - 0.02, 0.04), mats.bulkhead);
    group.add(leaf);
    const face = sign(group, w - 0.02, DOOR_HIGH - 0.04, (pen, pw, ph) => cabinDoor(pen, pw, ph, name), { z: facing * 0.021, ry: facing > 0 ? 0 : PI, ppm: 120, fog: false });
    face.name = `roci-door-face-${name.toLowerCase()}`;
    group.userData = { rest: group.position.x, dir };
    hitBox(zone, `roci-door-${name.toLowerCase()}`, w, DOOR_HIGH, 0.3, (span[0] + span[1]) / 2, y + DOOR_HIGH / 2, z + facing * 0.1);
    return group;
  };
  const doors = {
    kamal: door(KA.door, front, -1, 'KAMAL', 1),
    burton: door(BU.door, back, 1, 'BURTON', -1),
    head: door(HD.door, back, 1, 'HEAD', 1),
  };

  // Holden and Naomi's cabin. The crash-couch bunk along the hull wall, its pad squashing under
  // thrust, its straps stowed up on the wall and buckled across while it is lain on, and the juice
  // port by its head; the locker and the desk with its screen and the photo, on the dorsal wall.
  const [bx0, bx1] = BK.x;
  const [bz0, bz1] = [BK.z[0] - 0.2, BK.z[1] - 0.45];
  const padTop = 0.52;
  bunkTray(bins, y, [bx0, bx1], [bz0, bz1], padTop);
  const pad = moving(zone, (bx0 + bx1) / 2, y + padTop - 0.1, (bz0 + bz1) / 2, mats);
  cube(pad.heap('gel'), bx1 - bx0 - 0.08, 0.1, bz1 - bz0 - 0.06, 0, 0.05, 0);
  for (let i = 0; i < 4; i += 1) cube(pad.heap('black'), bx1 - bx0 - 0.1, 0.004, 0.015, 0, 0.101, -0.5 + i * 0.3);
  const pillow = bz1 - 0.2;
  cube(pad.heap('gel'), bx1 - bx0 - 0.14, 0.1, 0.32, 0, 0.14, pillow - (bz0 + bz1) / 2);
  pad.done();
  const straps = [0.75, 1.05, 1.35].map((z) => {
    const hinge = moving(zone, bx0 + 0.05, y + padTop + 0.01, z, mats);
    cube(hinge.heap('canvas'), bx1 - bx0 - 0.12, 0.012, 0.07, (bx1 - bx0 - 0.12) / 2, 0, 0);
    cube(hinge.heap('steel'), 0.06, 0.02, 0.09, bx1 - bx0 - 0.15, 0.008, 0);
    hinge.done();
    return hinge.group;
  });
  const juiceMat = basic(LAMPS.green, { fog: false });
  cube(bins.dark, 0.06, 0.22, 0.16, wall(y + 0.9).hw * -1 + 0.03, y + 0.9, bz0 + 0.2);
  const juice = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.06), juiceMat);
  juice.position.set(-wall(y + 0.9).hw + 0.065, y + 0.98, bz0 + 0.2);
  zone.add(juice);
  pipe(bins.canvas, [[-wall(y + 0.9).hw + 0.065, y + 0.85, bz0 + 0.2], [bx0 + 0.06, y + 0.75, bz0 + 0.35], [bx0 + 0.1, y + padTop + 0.02, bz0 + 0.45]], 0.012, 5);
  cube(bins.strip, 0.03, 0.02, 0.6, -wall(y + 1.6).hw + 0.03, y + 1.6, (bz0 + bz1) / 2);
  rod(bins.trim, [-wall(y + 1.2).hw + 0.08, y + 1.2, bz0 + 0.1], [-wall(y + 1.2).hw + 0.08, y + 1.2, bz0 + 0.7], 0.018, 6);
  const seat = hitBox(zone, 'roci-bunk', bx1 - bx0 + 0.1, 0.6, bz1 - bz0, (bx0 + bx1) / 2, y + 0.3, (bz0 + bz1) / 2);

  const dz = wall(y + 1).zf;
  const locker = { x: [-0.78, -0.26], d: 0.26 };
  const lx = (locker.x[0] + locker.x[1]) / 2;
  cube(bins.rib, locker.x[1] - locker.x[0], 2.0, locker.d, lx, y + 1.0, dz - locker.d / 2);
  cube(bins.bulkhead, locker.x[1] - locker.x[0] - 0.04, 1.94, 0.02, lx, y + 1.0, dz - locker.d - 0.005);
  for (let i = 0; i < 5; i += 1) cube(bins.black, 0.3, 0.012, 0.01, lx, y + 1.7 + i * 0.04, dz - locker.d - 0.016);
  cube(bins.steel, 0.03, 0.2, 0.03, locker.x[0] + 0.06, y + 1.05, dz - locker.d - 0.025);
  sign(zone, 0.3, 0.08, (pen, w, h) => nameplate(pen, w, h, 'J. HOLDEN'), { x: lx, y: y + 1.5, z: dz - locker.d - 0.018, ry: PI, ppm: 400, fog: false });
  const desk = { x: [-1.98, -0.92], d: 0.28, top: 0.74 };
  const dx = (desk.x[0] + desk.x[1]) / 2;
  cube(bins.dark, desk.x[1] - desk.x[0], 0.04, desk.d, dx, y + desk.top - 0.02, dz - desk.d / 2);
  cube(bins.trim, desk.x[1] - desk.x[0], 0.02, 0.02, dx, y + desk.top - 0.03, dz - desk.d - 0.005);
  for (const x of [desk.x[0] + 0.06, desk.x[1] - 0.06]) cube(bins.rib, 0.04, 0.2, desk.d - 0.04, x, y + desk.top - 0.14, dz - desk.d / 2);
  const screenY = y + 1.47;                         // over the lining's waist rib
  cube(bins.dark, 0.58, 0.38, 0.03, dx, screenY, wall(screenY).zf - 0.015);
  sign(zone, 0.52, 0.32, deskFace, { x: dx, y: screenY, z: wall(screenY).zf - 0.032, ry: PI, ppm: 360, fog: false });
  const photo = { x: desk.x[1] - 0.2, z: dz - 0.12 };
  const frame = new THREE.Group();
  frame.position.set(photo.x, y + desk.top + 0.08, photo.z);
  frame.rotation.set(-0.15, PI + 0.3, 0);
  zone.add(frame);
  frame.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.012), mats.dark));
  sign(frame, 0.18, 0.14, familyPhoto, { z: -0.007, ry: PI, ppm: 700, fog: false });
  cube(bins.black, 0.08, 0.02, 0.06, photo.x, y + desk.top + 0.01, photo.z);
  // Holden's coffee mug and his hand terminal on the desk, and Naomi's knitted scarf on a hook on
  // the locker's side.
  const mug = [desk.x[0] + 0.22, dz - 0.14];
  rod(bins.white, [mug[0], y + desk.top, mug[1]], [mug[0], y + desk.top + 0.1, mug[1]], 0.04, 8);
  pipe(bins.white, [[mug[0] + 0.04, y + desk.top + 0.08, mug[1]], [mug[0] + 0.07, y + desk.top + 0.065, mug[1]], [mug[0] + 0.07, y + desk.top + 0.035, mug[1]], [mug[0] + 0.04, y + desk.top + 0.025, mug[1]]], 0.008, 4);
  cube(bins.dark, 0.09, 0.01, 0.15, desk.x[0] + 0.45, y + desk.top + 0.005, dz - 0.16);
  cube(bins.cyan, 0.075, 0.002, 0.12, desk.x[0] + 0.45, y + desk.top + 0.011, dz - 0.16);
  rod(bins.steel, [locker.x[0] - 0.01, y + 1.78, dz - 0.14], [locker.x[0] - 0.06, y + 1.8, dz - 0.14], 0.01, 4);
  cube(bins.trim, 0.014, 0.74, 0.13, locker.x[0] - 0.03, y + 1.4, dz - 0.14);
  for (let i = 0; i < 6; i += 1) cube(bins.orange, 0.016, 0.03, 0.13, locker.x[0] - 0.03, y + 1.12 + i * 0.1, dz - 0.14);
  // The cabin's panel, on the wall the bunk looks across at.
  const across = KA.x[0] - WALL / 2;
  cube(bins.dark, 0.03, 0.3, 0.44, across - 0.015, y + 1.4, BUNK.eye[2]);
  sign(zone, 0.4, 0.26, cabinPanel, { x: across - 0.032, y: y + 1.4, z: BUNK.eye[2], ry: -PI / 2, ppm: 360, fog: false });

  // Alex's cabin, through its door: his bunk across the dorsal wall with the photo of Mars over
  // it, and his locker by the door.
  const kz = wall(y + 0.5).zf;
  bunkTray(bins, y, [0.2, 2.15], [kz - 0.72, kz - 0.02], 0.52, 'x');
  cube(bins.gel, 1.87, 0.1, 0.64, 1.175, y + 0.47, kz - 0.37);
  cube(bins.gel, 0.3, 0.1, 0.56, 1.95, y + 0.57, kz - 0.37);
  for (const x of [0.75, 1.25]) cube(bins.canvas, 0.07, 0.012, 0.66, x, y + 0.525, kz - 0.37);
  sign(zone, 0.3, 0.21, marsPhoto, { x: 1.05, y: y + 1.35, z: wall(y + 1.35).zf - 0.005, ry: PI, ppm: 500, fog: false });
  cube(bins.rib, 0.5, 2.0, 0.26, KA.x[0] + 0.33, y + 1.0, front + 0.2 + 0.13);
  cube(bins.bulkhead, 0.02, 1.94, 0.22, KA.x[0] + 0.585, y + 1.0, front + 0.33);
  cube(bins.strip, 0.5, 0.02, 0.03, 1.05, y + 2.3, kz - 0.05);
  // Alex's MCRN flight jacket on a hook on the wall by his door, its orange patch on the shoulder.
  const jx = KA.x[0] + WALL / 2 + 0.05;
  rod(bins.steel, [jx - 0.05, y + 1.82, 1.6], [jx + 0.01, y + 1.84, 1.6], 0.01, 4);
  cube(bins.dark, 0.08, 0.62, 0.4, jx, y + 1.47, 1.6);
  for (const dz of [-0.24, 0.24]) cube(bins.dark, 0.07, 0.52, 0.09, jx - 0.005, y + 1.5, 1.6 + dz);
  cube(bins.orange, 0.006, 0.08, 0.08, jx + 0.043, y + 1.62, 1.72);

  // Amos's cabin, through his door: his bunk along the keel wall, his locker on the port wall, and
  // his red toolbox on the deck.
  const az = wall(y + 0.5).zb;
  bunkTray(bins, y, [-2.25, -0.85], [az + 0.02, az + 0.72], 0.52, 'x');
  cube(bins.gel, 1.32, 0.1, 0.64, -1.55, y + 0.47, az + 0.37);
  cube(bins.gel, 0.3, 0.1, 0.56, -2.0, y + 0.57, az + 0.37);
  cube(bins.canvas, 1.3, 0.012, 0.6, -1.5, y + 0.53, az + 0.4);
  const port = -wall(y + 1).hw;
  cube(bins.rib, 0.26, 2.0, 0.42, port + 0.13, y + 1.0, back - 0.35);
  cube(bins.bulkhead, 0.02, 1.94, 0.38, port + 0.27, y + 1.0, back - 0.35);
  cube(bins.trim, 0.5, 0.24, 0.24, -1.75, y + 0.12, back - 0.4);
  cube(bins.dark, 0.5, 0.02, 0.24, -1.75, y + 0.245, back - 0.4);
  rod(bins.black, [-1.9, y + 0.3, back - 0.4], [-1.6, y + 0.3, back - 0.4], 0.012, 5);
  for (const x of [-1.9, -1.6]) cube(bins.black, 0.02, 0.06, 0.02, x, y + 0.27, back - 0.4);
  // Amos's wrenches on a board over the toolbox, and a pair of dumbbells on the deck.
  cube(bins.dark, 0.62, 0.42, 0.02, -1.75, y + 1.3, back - WALL / 2 - 0.01);
  for (let i = 0; i < 5; i += 1) {
    const x = -1.99 + i * 0.12;
    rod(bins.steel, [x, y + 1.46, back - WALL / 2 - 0.035], [x, y + 1.18 + i * 0.02, back - WALL / 2 - 0.035], 0.011, 4);
    cube(bins.steel, 0.05, 0.04, 0.012, x, y + 1.46, back - WALL / 2 - 0.035);
  }
  for (const z of [-1.85, -2.05]) {
    rod(bins.steel, [-1.3, y + 0.07, z], [-1.02, y + 0.07, z], 0.014, 5);
    for (const x of [-1.3, -1.06]) rod(bins.black, [x, y + 0.07, z], [x + 0.04, y + 0.07, z], 0.07, 8);
  }

  // The head, through its door: the vacuum toilet with its lid up and its suction line, the basin
  // and mirror on the starboard wall, and a grab rail.
  const hz = wall(y + 0.4).zb;
  const [px, pz] = [HD.x[0] + 0.42, hz + 0.42];
  cube(bins.steel, 0.36, 0.38, 0.42, px, y + 0.19, pz);
  cube(bins.white, 0.42, 0.04, 0.46, px, y + 0.4, pz);
  cube(bins.white, 0.4, 0.44, 0.03, px, y + 0.64, pz - 0.22);
  pipe(bins.steel, [[px + 0.18, y + 0.1, pz - 0.1], [px + 0.35, y + 0.1, pz - 0.2], [px + 0.35, y + 0.6, pz - 0.3]], 0.03, 6);
  const sx = wall(y + 0.9).hw;
  cube(bins.steel, 0.38, 0.1, 0.42, sx - 0.19, y + 0.88, back - 0.5);
  cube(bins.black, 0.3, 0.005, 0.32, sx - 0.2, y + 0.932, back - 0.5);
  pipe(bins.steel, [[sx - 0.02, y + 1.06, back - 0.5], [sx - 0.14, y + 1.06, back - 0.5], [sx - 0.17, y + 1.0, back - 0.5]], 0.012, 5);
  cube(bins.steel, 0.02, 0.5, 0.42, sx - 0.01, y + 1.5, back - 0.5);
  rod(bins.trim, [sx - 0.06, y + 1.0, back - 0.95], [sx - 0.06, y + 1.0, back - 1.25], 0.018, 6);

  meshes(zone, bins, { ...mats, strip: lit.strip, caution: lit.caution, cyan: lit.cyanStatic, green: lit.greenStatic, amber: lit.amberStatic }, 'cabins-mid');
  return { seat, doors, bunk: { pad: pad.group, straps, juice, juiceMat, strap: 0 } };
}

///////////////
// The medical bay
///////////////

function medbay(zone, mats, lit) {
  const y = MED;
  const bins = heaps();
  const [ax, az] = A.at;
  const [ahx, ahz] = A.half;
  const dorsal = wall(y + 2.3).zf;

  // The autodoc bed against the dorsal wall: its plinth, the white frame and pad, the headrest, the
  // rails either side and the cyan lamp strip under its edge.
  cube(bins.dark, ahx * 2 - 0.5, 0.58, ahz * 2 - 0.3, ax, y + 0.29, az);
  cube(bins.dark, ahx * 2 - 0.3, 0.03, ahz * 2 - 0.1, ax, y + 0.015, az);
  cube(bins.white, ahx * 2, 0.14, ahz * 2, ax, y + A.top - 0.15, az);
  cube(bins.gel, ahx * 2 - 0.08, 0.08, ahz * 2 - 0.1, ax, y + A.top - 0.04, az);
  cube(bins.white, 0.32, 0.06, ahz * 2 - 0.3, ax - ahx + 0.2, y + A.top + 0.03, az);
  for (const side of [-1, 1]) {
    const z = az + side * (ahz - 0.03);
    rod(bins.steel, [ax - ahx + 0.45, y + A.top + 0.12, z], [ax + ahx - 0.25, y + A.top + 0.12, z], 0.015, 5);
    for (const x of [ax - ahx + 0.45, ax + ahx - 0.25]) rod(bins.steel, [x, y + A.top - 0.08, z], [x, y + A.top + 0.12, z], 0.015, 5);
  }
  cube(bins.cyan, ahx * 2 - 0.1, 0.015, 0.01, ax, y + A.top - 0.2, az - ahz - 0.003);
  const seat = hitBox(zone, 'roci-autodoc-bed', ahx * 2, 0.95, ahz * 2, ax, y + 0.47, az);

  // The rail along the dorsal wall over the display, on its brackets, that the autodoc's head runs on.
  const railY = y + 2.32;
  const railZ = dorsal - 0.14;
  cube(bins.steel, ahx * 2 + 0.3, 0.08, 0.08, ax, railY, railZ);
  cube(bins.dark, ahx * 2 + 0.3, 0.02, 0.1, ax, railY - 0.05, railZ);
  for (const x of [ax - ahx - 0.05, ax, ax + ahx + 0.05]) cube(bins.rib, 0.08, 0.14, dorsal - railZ + 0.02, x, railY + 0.03, (dorsal + railZ) / 2);

  // The autodoc's head: the carriage on the rail, the arm out over the bed and down, the canopy
  // arched over it with its rims, the blue band lamp round its middle, and the injector ring hanging
  // inside its crown.
  const head = new THREE.Group();
  head.position.set(BED_REST, y, 0);
  zone.add(head);
  const add = (geometry, material, x, hy, z) => {
    const made = new THREE.Mesh(geometry, material);
    made.position.set(x, hy, z);
    head.add(made);
    return made;
  };
  const hoodR = 0.46;
  const hoodY = A.top + 0.36;
  add(new THREE.BoxGeometry(0.34, 0.14, 0.14), mats.steel, 0, railY - y - 0.1, railZ);
  add(new THREE.BoxGeometry(0.1, 0.08, railZ - az + 0.05), mats.white, 0, railY - y - 0.18, (railZ + az) / 2);
  add(new THREE.BoxGeometry(0.12, 0.12, 0.12), mats.dark, 0, railY - y - 0.18, az);
  const drop = railY - y - 0.24 - (hoodY + hoodR);
  add(new THREE.BoxGeometry(0.08, drop, 0.08), mats.white, 0, hoodY + hoodR + drop / 2, az);
  const hoodMat = std(COLOURS.white, { rough: 0.5, side: THREE.DoubleSide });
  const hood = add(new THREE.CylinderGeometry(hoodR, hoodR, 0.5, 14, 1, true, 0, PI), hoodMat, 0, hoodY, az);
  hood.rotation.z = PI / 2;
  for (const side of [-1, 1]) {
    const rim = add(new THREE.TorusGeometry(hoodR + 0.01, 0.025, 5, 14, PI), mats.dark, side * 0.25, hoodY, az);
    rim.rotation.y = PI / 2;
  }
  const bandMat = basic('#22313A', { fog: false });
  const band = add(new THREE.CylinderGeometry(hoodR + 0.012, hoodR + 0.012, 0.05, 14, 1, true, 0, PI), bandMat, 0, hoodY, az);
  band.rotation.z = PI / 2;
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 6), mats.steel, 0, hoodY + hoodR - 0.05, az);
  const ring = add(new THREE.TorusGeometry(0.09, 0.014, 5, 14), mats.steel, 0, hoodY + hoodR - 0.11, az);
  ring.rotation.x = PI / 2;
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * PI * 2;
    add(new THREE.BoxGeometry(0.008, 0.05, 0.008), mats.black, Math.cos(a) * 0.09, hoodY + hoodR - 0.14, az + Math.sin(a) * 0.09);
  }

  // The autodoc's display on the wall over the bed, in its frame, and the heartbeat trace over its
  // lower right.
  const [ux, uy, uz] = A.display;
  const [uw, uh] = [0.9, 0.55];
  cube(bins.dark, uw + 0.08, uh + 0.08, wall(uy).zf - uz + 0.02, ux, uy, (uz + wall(uy).zf) / 2 + 0.01);
  const display = sign(zone, uw, uh, (pen, w, h) => autodocFace(pen, w, h), { x: ux, y: uy, z: uz - 0.002, ry: PI, ppm: 300, fog: false });
  const traceMap = canvasTex(256, 32, heartbeat);
  traceMap.wrapS = THREE.RepeatWrapping;
  const trace = new THREE.Mesh(new THREE.PlaneGeometry(uw * 0.57, uh * 0.14), new THREE.MeshBasicMaterial({ map: traceMap, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
  trace.position.set(ux - uw * (0.655 - 0.5), uy - uh * (0.84 - 0.5), uz - 0.006);
  trace.rotation.y = PI;
  zone.add(trace);
  hitBox(zone, 'roci-autodoc-display', uw + 0.1, uh + 0.1, 0.3, ux, uy, uz - 0.1);

  // The second bed along the port wall: its plinth, frame, pad and headrest, two restraint straps,
  // and the monitor on its arm over the head.
  const { at: [mx, mz], half: [mhx, mhz] } = LAYOUT.medBed;
  cube(bins.dark, mhx * 2 - 0.2, 0.55, mhz * 2 - 0.4, mx, y + 0.275, mz);
  cube(bins.white, mhx * 2, 0.12, mhz * 2, mx, y + 0.62, mz);
  cube(bins.gel, mhx * 2 - 0.08, 0.08, mhz * 2 - 0.08, mx, y + 0.72, mz);
  cube(bins.white, mhx * 2 - 0.3, 0.06, 0.3, mx, y + 0.79, mz + mhz - 0.2);
  for (const z of [mz - 0.45, mz + 0.1]) cube(bins.canvas, mhx * 2 - 0.02, 0.012, 0.08, mx, y + 0.765, z);
  const mw = -wall(y + 1.6).hw;
  cube(bins.rib, 0.3, 0.06, 0.06, mw + 0.15, y + 1.6, mz + 0.6);
  cube(bins.dark, 0.04, 0.32, 0.44, mw + 0.31, y + 1.6, mz + 0.6);
  sign(zone, 0.4, 0.28, bedMonitor, { x: mw + 0.332, y: y + 1.6, z: mz + 0.6, ry: PI / 2, ppm: 300, fog: false });
  cube(bins.strip, 0.04, 0.02, 1.4, mw + 0.03, y + 2.3, mz);

  // The starboard wall: the cabinets with their drawers and the worktop over them; the wall cabinet
  // above them, kept under the deck's placard; and the drug dispensers beside it, with a lamp over
  // their face.
  const { x: [cx0, cx1], z: [cz0, cz1] } = LAYOUT.cabinets;
  const sw = wall(y + 1).hw;
  const ccx = (cx0 + sw) / 2;
  cube(bins.white, sw - cx0, 0.9, cz1 - cz0, ccx, y + 0.47, (cz0 + cz1) / 2);
  cube(bins.black, sw - cx0 - 0.06, 0.06, cz1 - cz0, ccx + 0.03, y + 0.03, (cz0 + cz1) / 2);
  cube(bins.steel, sw - cx0 + 0.04, 0.04, cz1 - cz0 + 0.04, ccx - 0.02, y + 0.94, (cz0 + cz1) / 2);
  const [cols, rows] = [4, 3];
  for (let c = 0; c < cols; c += 1) {
    for (let r = 0; r < rows; r += 1) {
      const z = cz0 + ((cz1 - cz0) / cols) * (c + 0.5);
      const dy = y + 0.2 + r * 0.26;
      cube(bins.white, 0.02, 0.22, (cz1 - cz0) / cols - 0.04, cx0 - 0.01, dy, z);
      cube(bins.steel, 0.03, 0.02, 0.18, cx0 - 0.03, dy + 0.07, z);
    }
  }
  const upper = { z: [cz0 + 0.05, 0.3], y: [y + 1.15, y + 1.95] };
  const uw2 = wall(y + 1.6).hw;
  cube(bins.white, 0.32, upper.y[1] - upper.y[0], upper.z[1] - upper.z[0], uw2 - 0.16, (upper.y[0] + upper.y[1]) / 2, (upper.z[0] + upper.z[1]) / 2);
  for (const z of [upper.z[0] + (upper.z[1] - upper.z[0]) * 0.25, upper.z[0] + (upper.z[1] - upper.z[0]) * 0.75]) {
    cube(bins.steel, 0.02, upper.y[1] - upper.y[0] - 0.06, (upper.z[1] - upper.z[0]) / 2 - 0.04, uw2 - 0.33, (upper.y[0] + upper.y[1]) / 2, z);
  }
  const drugs = { z: [0.45, cz1 - 0.05], y: [y + 1.1, y + 2.0] };
  const dzc = (drugs.z[0] + drugs.z[1]) / 2;
  const dyc = (drugs.y[0] + drugs.y[1]) / 2;
  cube(bins.dark, 0.2, drugs.y[1] - drugs.y[0] + 0.06, drugs.z[1] - drugs.z[0] + 0.06, uw2 - 0.1, dyc, dzc);
  sign(zone, drugs.z[1] - drugs.z[0], drugs.y[1] - drugs.y[0], drugFace, { x: uw2 - 0.202, y: dyc, z: dzc, ry: -PI / 2, ppm: 260, fog: false });
  cube(bins.dark, 0.14, 0.04, drugs.z[1] - drugs.z[0] - 0.1, uw2 - 0.27, drugs.y[0] - 0.08, dzc);
  for (let i = 0; i < 4; i += 1) rod(bins.black, [uw2 - 0.3, drugs.y[0] - 0.1, drugs.z[0] + 0.15 + i * 0.22], [uw2 - 0.3, drugs.y[0] - 0.14, drugs.z[0] + 0.15 + i * 0.22], 0.012, 5);
  cube(bins.strip, 0.04, 0.02, drugs.z[1] - drugs.z[0], uw2 - 0.22, drugs.y[1] + 0.06, dzc);
  sign(zone, 0.7, 0.21, (pen, w, h) => placard(pen, w, h, 'AUTODOC', 'MEDICAL CREW ONLY'), { x: ax + ahx + 0.55, y: y + 2.0, z: wall(y + 2.0).zf - 0.01, ry: PI, ppm: 220, fog: false });

  meshes(zone, bins, { ...mats, strip: lit.strip, caution: lit.caution, cyan: lit.cyanStatic, green: lit.greenStatic, amber: lit.amberStatic }, 'medbay-mid');
  return { seat, autodoc: { head, bandMat, display, trace: traceMap, doneAt: null, key: '' } };
}

///////////////
// Building, working and idling
///////////////

export function build({ zones }) {
  if (!zones?.galley) return {};
  const mats = surfaces();
  const shared = lamps();
  const lit = {
    strip: shared.strip,
    caution: shared.caution,
    cyanStatic: basic(LAMPS.cyan, { fog: false }),
    greenStatic: basic(LAMPS.green, { fog: false }),
    amberStatic: basic(LAMPS.amber, { fog: false }),
  };
  const made = { galley: galley(zones.galley, mats, lit), cabins: cabins(zones.cabins, mats, lit), medbay: medbay(zones.medbay, mats, lit) };
  return {
    ...made.galley,
    ...made.cabins,
    ...made.medbay,
    seats: { galley: made.galley.seats.galley, cabins: made.cabins.seat, medbay: made.medbay.seat },
    now: 0,
    last: 0,
    burnAt: null,
  };
}

// The coffee machine pouring a cup, at p of the pour: the cup drops into the bay, the stream runs
// and the cup fills, the screen's bar fills as it brews and then shows the cup's number, and the
// steam rises off it and fades.
function pour(p, own, count) {
  const c = own?.coffee;
  if (!c) return;
  const [cx] = [c.cup.position.x];
  const tray = c.cupY;
  const fill = ease(0.22, 0.75, p);
  c.cup.visible = true;
  c.cup.position.y = tray + 0.14 * (1 - ease(0, 0.12, p));
  const level = 0.012 + fill * (CUP - 0.025);
  c.surface.visible = fill > 0.01;
  c.surface.position.y = level;
  const surfaceY = tray + level;
  const bottom = p < 0.26 ? c.spoutY - (c.spoutY - surfaceY) * ease(0.2, 0.26, p) : surfaceY;
  const topY = p < 0.72 ? c.spoutY : c.spoutY - (c.spoutY - surfaceY) * ease(0.72, 0.77, p);
  const long = topY - bottom;
  c.stream.visible = p > 0.2 && long > 0.003;
  c.stream.scale.y = Math.max(long, 0.001);
  c.stream.position.set(cx, (topY + bottom) / 2, c.stream.position.z);
  const rise = ease(0.6, 1, p);
  c.steam.visible = p > 0.6 && p < 1;
  c.steam.position.y = tray + CUP + 0.02 + rise * 0.12;
  c.steam.scale.setScalar(0.7 + rise * 0.6);
  c.steamMat.opacity = 0.45 * bump(0.6, 0.72, 1, p);
  const busy = p < 0.78;
  c.brewing.color.set(busy ? LAMPS.amber : '#3A2A14');
  c.ready.color.set(busy ? '#14361F' : LAMPS.green);
  const brew = busy ? ease(0.05, 0.75, p) : 1;
  const key = busy ? `b${Math.round(brew * 24)}` : `c${count}`;
  if (key !== c.key) {
    c.key = key;
    redraw(c.face, (pen, w, h) => coffeeFace(pen, w, h, busy ? Math.max(0.02, brew) : 1, count));
  }
}

// The autodoc running a scan, at p of it: the band lamp lights, the canopy runs along its rail from
// the foot of the bed to the head and back, the scan line follows it down the outline on the
// display, the vitals draw as they are read, and it settles on SCAN COMPLETE / NO TRAUMA.
function scan(p, own) {
  const a = own?.autodoc;
  if (!a) return;
  const along = ease(0.1, 0.5, p) - ease(0.55, 0.92, p);
  a.head.position.x = BED_REST + (BED_HEAD - BED_REST) * along;
  a.bandMat.color.set(LAMPS.cyan);
  const state = p >= 0.95 ? 'done' : 'scan';
  const read = ease(0.15, 0.9, p);
  const where = p < 0.95 ? along : -1;
  const key = `${state}${Math.round(where * 30)}${Math.round(read * 20)}`;
  if (key !== a.key) {
    a.key = key;
    redraw(a.display, (pen, w, h) => autodocFace(pen, w, h, { scan: where, read, state }));
  }
  if (p >= 1) a.doneAt = own.now ?? 0;
}

// Slide a cabin door: open as the control is turned on, shut as it is turned off.
const slide = (name) => (p, own, state) => {
  const leaf = own?.doors?.[name];
  if (!leaf) return;
  const open = state?.on ? ease(0, 1, p) : 1 - ease(0, 1, p);
  leaf.position.x = leaf.userData.rest + leaf.userData.dir * SLIDE * open;
};

export const controls = [
  {
    id: 'galley-coffee',
    part: 'roci-coffee',
    kind: 'button',
    label: 'Coffee machine: pour a cup',
    seconds: 3.5,
    move: (p, own, state) => pour(p, own, state?.count ?? 1),
  },
  {
    id: 'galley-table',
    part: 'roci-table',
    kind: 'seat',
    act: 'sit',
    label: 'Galley table: sit down',
    seat: { eye: TABLE.eye, look: TABLE.look, stand: [T.at[0], GALLEY, T.benches[0] - 0.5] },
  },
  {
    id: 'cabins-kamal',
    part: 'roci-door-kamal',
    kind: 'door',
    label: "Kamal's cabin: open or shut the door",
    seconds: 0.9,
    move: slide('kamal'),
  },
  {
    id: 'cabins-burton',
    part: 'roci-door-burton',
    kind: 'door',
    label: "Burton's cabin: open or shut the door",
    seconds: 0.9,
    move: slide('burton'),
  },
  {
    id: 'cabins-head',
    part: 'roci-door-head',
    kind: 'door',
    label: 'Head: open or shut the door',
    seconds: 0.9,
    move: slide('head'),
  },
  {
    id: 'cabins-bunk',
    part: 'roci-bunk',
    kind: 'seat',
    act: 'sit',
    label: 'Crash-couch bunk: lie back',
    seat: { eye: BUNK.eye, look: BUNK.look, stand: [-1.55, CREW, 1.1] },
  },
  {
    id: 'medbay-autodoc',
    part: 'roci-autodoc-display',
    kind: 'screen',
    label: 'Autodoc: run a scan',
    seconds: 4,
    move: (p, own) => scan(p, own),
  },
  {
    id: 'medbay-bed',
    part: 'roci-autodoc-bed',
    kind: 'seat',
    act: 'sit',
    label: 'Autodoc bed: lie back',
    seat: { eye: MEDBED.eye, look: MEDBED.look, stand: [A.at[0], MED, A.at[1] - A.half[1] - 0.5] },
  },
];

// Every frame: the heartbeat scrolls on the autodoc's display, which goes back to standby a while
// after a scan; the bunk's straps come across while it is lain on and go back up after; its pad
// squashes under the drive's push, and its juice lamp turns amber once the drive is lit.
export function idle(t, own, drive = {}) {
  if (!own?.autodoc) return;
  const dt = Math.min(0.1, Math.max(0, t - (own.last ?? t)));
  own.last = t;
  own.now = t;
  const a = own.autodoc;
  a.trace.offset.x = (t * 0.4) % 1;
  if (a.doneAt !== null && t - a.doneAt > 12) {
    a.doneAt = null;
    a.key = '';
    a.bandMat.color.set('#22313A');
    redraw(a.display, (pen, w, h) => autodocFace(pen, w, h));
  }
  const phase = drive.phase ?? 'docked';
  if (phase === 'jump' && own.burnAt === null) own.burnAt = t;
  if (phase !== 'jump') own.burnAt = null;
  const p = own.burnAt === null ? 0 : clamp((t - own.burnAt) / BURN);
  const push = phase === 'jump' ? stage(p).push : 0;
  const b = own.bunk;
  const lying = !!drive.seated && drive.zone === 'cabins';
  b.strap += ((lying ? 1 : 0) - b.strap) * Math.min(1, dt * 4);
  const k = b.strap * b.strap * (3 - 2 * b.strap);
  for (const strap of b.straps) strap.rotation.z = (PI / 2 - 0.12) * (1 - k);
  b.pad.scale.y = 1 - 0.3 * push;
  const flying = phase === 'lift' || phase === 'jump' || phase === 'drop';
  b.juiceMat.color.set(flying ? LAMPS.amber : LAMPS.green);
  // Each deck's seat is put out of the pointer's reach while it is sat in, so what is round it can
  // be pointed at; each deck here has one.
  for (const [deck, box] of Object.entries(own.seats ?? {})) if (box) box.visible = !(drive.seated && drive.zone === deck);
}
