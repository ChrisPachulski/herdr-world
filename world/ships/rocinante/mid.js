// The living decks: the galley, crew corridor and cabins, and the medical bay. The spine
// owns the pressure shell, deck plates, ladder and lift. Here the room fittings, their
// lighting and the controls are built into the corresponding zones from plan.js.
import { THREE, basic, std, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { wear, roundedBox } from '../../../storyboard/shipkit.js';
import { surfaces, lamps, bin, cube, rod, pipe, quad, plate, mesh, meshes, hitBox, handhold, grating, screenFrame, placard, FACE, SCREEN as INK, LAMPS, hash } from './kit.js';
import { AREAS as ALL, DOORWAYS as WAYS, DECKS, HEADROOM, LAYOUT, REBUILD_LAYOUT, TABLE, BUNK, MEDBED, wall } from './plan.js';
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
const CUP = 0.1;                                    // a cup's height

// How this file's own surfaces are worn: in the ship's fill, with the ship's grime.
const ROOM = { ship: 'rocinante', room: 'room', ahead: 0, dirt: '#2A2622', bare: '#8C949A', scale: 1.3, chips: 0, relief: 0.15, spread: 0.2, contrast: 1 };

// The heaps a part of a deck is built in, one for each material it uses.
const heaps = () => ({
  bulkhead: bin(), rib: bin(), pad: bin(), gel: bin(), canvas: bin(), steel: bin(), trim: bin(), white: bin(),
  dark: bin(), black: bin(), pressureShell: bin(), paintedFrame: bin(), servicePanel: bin(), bareMetal: bin(), wornRed: bin(),
  strip: bin(), caution: bin(), cyan: bin(), grate: bin(), table: bin(), tabletop: bin(), cushion: bin(), leaf: bin(), paleLeaf: bin(),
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

// The coffered shell is shared with the other decks. Use each room's finish without changing
// the material or the geometry on any other deck.
function finishSpine(zone, mats, shared) {
  const tint = (material, color) => {
    const finish = material.clone();
    finish.color.set(color);
    return finish;
  };
  const swaps = new Map([
    [mats.lining, tint(mats.lining, '#526675')],
    [mats.ceiling, tint(mats.ceiling, '#45525D')],
    [mats.plating, tint(mats.plating, '#8295A2')],
    [mats.rib, mats.paintedFrame],
    [mats.trim, mats.bareMetal],
    [mats.orange, mats.bareMetal],
  ]);
  for (const child of zone.children) {
    if (!child.name.startsWith(`roci-${zone.userData.zone}-spine-`)) continue;
    child.material = swaps.get(child.material) ?? child.material;
    // The room builders supply the visible lamps. The spine still supplies their spill.
    if (child.material === shared.strip) child.visible = false;
  }
}

// A panel can be drawn facing +z at the origin, then laid into the room's static batches.
function place(bins, at, turn, draw, pitch = 0) {
  const local = {};
  const surface = (name) => (local[name] ??= bin());
  draw(surface);
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const rise = Math.sin(pitch);
  const along = Math.cos(pitch);
  const rotate = (x, y, z) => {
    const depth = y * rise + z * along;
    return [x * cos + depth * sin, y * along - z * rise, depth * cos - x * sin];
  };
  for (const [name, source] of Object.entries(local)) {
    const target = bins[name];
    for (let i = 0; i < source.position.length; i += 3) {
      const p = rotate(source.position[i], source.position[i + 1], source.position[i + 2]);
      target.position.push(p[0] + at[0], p[1] + at[1], p[2] + at[2]);
      target.normal.push(...rotate(source.normal[i], source.normal[i + 1], source.normal[i + 2]));
    }
    for (const uv of source.uv) target.uv.push(uv);
  }
}

// Three corners with a normal to each, wound to face the way the normals do.
function facet(into, points, normals, uvs) {
  const [a, b, c] = points;
  const [e, f] = [b, c].map((p) => p.map((v, k) => v - a[k]));
  const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
  if (Math.hypot(...n) < 1e-10) return;
  const lean = n.reduce((sum, v, k) => sum + v * (normals[0][k] + normals[1][k] + normals[2][k]), 0);
  for (const k of lean >= 0 ? [0, 1, 2] : [0, 2, 1]) {
    into.position.push(...points[k]);
    into.normal.push(...normals[k]);
    into.uv.push(...uvs[k]);
  }
}

// A skin over rows of { p, n } points, one shade running into the next: each row is a ring that
// closes on itself, left open where `skip` says so.
function loft(into, rows, skip = () => false) {
  for (let row = 1; row < rows.length; row += 1) {
    const [low, high] = [rows[row - 1], rows[row]];
    for (let i = 0; i < low.length; i += 1) {
      const j = (i + 1) % low.length;
      if (skip(i, j)) continue;
      const four = [low[i], high[i], high[j], low[j]];
      for (const three of [[0, 1, 2], [0, 2, 3]]) {
        facet(into, three.map((k) => four[k].p), three.map((k) => four[k].n), three.map((k) => [four[k].p[0], four[k].p[2]]));
      }
    }
  }
}

// A box with its edges rounded to `radius`: a cushion, a moulded case, a toolbox.
function soft(into, w, h, d, x, y, z, radius, steps = 1) {
  const geometry = roundedBox(w, h, d, radius, steps);
  const at = geometry.attributes.position.array;
  const n = geometry.attributes.normal.array;
  for (let i = 0; i < at.length; i += 9) {
    const lean = [0, 1, 2].map((k) => Math.abs(n[i + k] + n[i + 3 + k] + n[i + 6 + k]));
    const [across, up] = [[2, 1], [0, 2], [0, 1]][lean.indexOf(Math.max(...lean))];
    for (let k = i; k < i + 9; k += 3) {
      into.position.push(x + at[k], y + at[k + 1], z + at[k + 2]);
      into.normal.push(n[k], n[k + 1], n[k + 2]);
      into.uv.push(at[k + across], at[k + up]);
    }
  }
  geometry.dispose();
}

// The same rounded profile serves the galley table, mattresses, cushions and punched steel rims.
function roundRect(w, d, r, steps = 4) {
  const points = [];
  for (let corner = 0; corner < 4; corner += 1) {
    const centre = [[w / 2 - r, d / 2 - r], [-w / 2 + r, d / 2 - r], [-w / 2 + r, -d / 2 + r], [w / 2 - r, -d / 2 + r]][corner];
    for (let i = 0; i <= steps; i += 1) {
      const angle = (corner + i / steps) * PI / 2;
      points.push([centre[0] + r * Math.cos(angle), centre[1] + r * Math.sin(angle)]);
    }
  }
  return points;
}

// A slab with rounded corners, its top edge rolled over `bevel` high and `plush` times as far in (a
// cushion's crown); with `bottom`, closed below and rolled there too.
function roundedSlab(into, w, d, r, height, x, y, z, bevel = 0.015, bottom = false, plush = 1) {
  const steps = r < 0.05 ? 3 : 4;
  const turns = bevel < 0.012 ? 2 : 3;
  const inward = Math.min(bevel * plush, r * 0.9);
  const row = (level, inset, out, up) => {
    const long = Math.hypot(out, up);
    return roundRect(w - 2 * inset, d - 2 * inset, r - inset, steps).map(([u, v], i) => {
      const angle = (Math.floor(i / (steps + 1)) + (i % (steps + 1)) / steps) * PI / 2;
      return { p: [u + x, level, v + z], n: [Math.cos(angle) * out / long, up / long, Math.sin(angle) * out / long] };
    });
  };
  const rows = [];
  const under = bottom ? Math.min(bevel, height - bevel) * 0.8 : 0;
  if (under > 0) {
    const far = Math.min(under, r * 0.9);
    for (let i = 2; i > 0; i -= 1) {
      const t = (i / 2) * PI / 2;
      rows.push(row(y - height / 2 + under * (1 - Math.sin(t)), far * (1 - Math.cos(t)), Math.cos(t) / far, -Math.sin(t) / under));
    }
  }
  rows.push(row(y - height / 2 + under, 0, 1, 0));
  for (let i = 0; i <= turns; i += 1) {
    const t = (i / turns) * PI / 2;
    rows.push(row(y + height / 2 - bevel * (1 - Math.sin(t)), inward * (1 - Math.cos(t)), Math.cos(t) / inward, Math.sin(t) / bevel));
  }
  loft(into, rows);
  const face = (ring, up) => plate(into, ring.map(({ p }) => [p[0], p[2]]), ring[0].p[1], up);
  if (bottom) face(rows[0], -1);
  face(rows.at(-1), 1);
}

// A frame in the XY plane, its front edges rolled over so a lamp runs round them. The inner reveal
// catches the light from deeper in the passage.
function rim(into, outer, inner, z, depth, { openFloor = false, backFace = false } = {}) {
  const floor = Math.min(...inner.map(([, height]) => height));
  const wide = Math.min(...outer.map(([x, y], i) => Math.hypot(x - inner[i][0], y - inner[i][1])));
  const e = Math.min(0.014, wide * 0.3, depth * 0.5);
  const back = z - depth;
  const row = (inset, level, out, front) => outer.map(([x, y], i) => {
    const [u, v] = [x - inner[i][0], y - inner[i][1]];
    const long = Math.hypot(u, v);
    const [nx, ny] = [u / long, v / long];
    const at = inset > wide / 2 ? long - wide + inset : inset;
    return { p: [x - nx * at, y - ny * at, level], n: [nx * out, ny * out, front] };
  });
  const rows = [row(0, back, 1, 0), row(0, z - e, 1, 0), row(e, z, 0, 1),
    row(wide - e, z, 0, 1), row(wide, z - e, -1, 0), row(wide, back, -1, 0)];
  const skip = (i, j) => openFloor && inner[i][1] === inner[j][1] && inner[i][1] === floor;
  loft(into, rows, skip);
  if (backFace) loft(into, [row(0, back, 0, -1), row(wide, back, 0, -1)], skip);
}

function insetFrame(into, w, h, r, width, z, depth, openFloor = false, backFace = false) {
  const profile = (inset) => roundRect(w - 2 * inset, h - 2 * inset, r - inset)
    .map(([x, y]) => [x, y + h / 2 - (openFloor ? width : 0)]);
  rim(into, profile(0), profile(width), z, depth, { openFloor, backFace });
}

function ceilingStrip(bins, x, y, z, w, d) {
  cube(bins.pressureShell, w + 0.055, 0.036, d + 0.055, x, y, z);
  cube(bins.strip, w, 0.01, d, x, y - 0.021, z);
}

function bayPlate(pen, w, h, label) {
  pen.fillStyle = '#17242C';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#9EAA9E';
  pen.fillRect(w * 0.29, h * 0.12, w * 0.42, h * 0.43);
  pen.fillStyle = '#25333B';
  for (const x of [0.33, 0.55]) for (const y of [0.16, 0.36]) pen.fillRect(w * x, h * y, w * 0.12, h * 0.13);
  text(pen, label, w / 2, h * 0.77, { font: fitFont(pen, label, w * 0.84, Math.round(h * 0.21), FACE, 700, 1), color: '#B1BCBA', align: 'center', base: 'middle', track: '1px' });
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
    cube(bins.pressureShell, b - a, high, WALL, (a + b) / 2, y + high / 2, z, [], true);
    cube(bins.rib, b - a, 0.08, WALL + 0.03, (a + b) / 2, y + 1.5, z);
  }
}

// A wall along the deck from z0 to z1, WALL thick about x, floor to ceiling, clad the same.
function wallAlong(bins, y, x, z0, z1) {
  cube(bins.pressureShell, WALL, HEADROOM, z1 - z0, x, y + HEADROOM / 2, (z0 + z1) / 2, [], true);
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
  pen.fillStyle = '#86414B';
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

// Each treatment station shows readiness and the resting telemetry channels.
function bedMonitor(pen, w, h, index) {
  screenFrame(pen, w, h, `BED 0${index}`);
  text(pen, 'VACANT', w * 0.94, h * 0.16, { font: font(h * 0.085, 700), color: INK.dim, align: 'right', base: 'middle' });
  const channels = [['PULSE', '#8BC4AF'], ['OXYGEN', '#78AABF'], ['PRESSURE', '#A7839D']];
  for (const [i, [label, color]] of channels.entries()) {
    const y = h * (0.37 + i * 0.19);
    text(pen, label, w * 0.07, y, { font: font(h * 0.064, 700), color: INK.dim, base: 'middle' });
    pen.strokeStyle = '#294856';
    pen.strokeRect(w * 0.35, y - h * 0.071, w * 0.58, h * 0.13);
    pen.strokeStyle = color;
    pen.beginPath();
    pen.moveTo(w * 0.37, y);
    pen.lineTo(w * 0.55, y);
    pen.lineTo(w * 0.56, y - h * 0.02);
    pen.lineTo(w * 0.58, y + h * 0.02);
    pen.lineTo(w * 0.60, y);
    pen.lineTo(w * 0.91, y);
    pen.stroke();
  }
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

// A thrown bowl or cup, its lip rolled over, with a dark interior and a separate foot.
function vessel(outer, inside, x, y, z, r, h, base = 0.82) {
  const foot = r * base;
  const side = (t) => foot + (r - foot) * Math.sin(t * PI / 2);
  const wall = 0.006;
  const outline = [[foot * 0.9, 0], [foot, h * 0.09], [side(0.3), h * 0.3], [side(0.65), h * 0.65], [r, h - 0.003], [r - wall / 2, h],
    [r - wall, h - 0.003], [side(0.6) - wall, h * 0.6], [side(0.2) - wall, h * 0.24], [foot * 0.8, 0.011], [foot * 0.45, 0.008], [0.0005, 0.008]];
  const sides = r > 0.06 ? 28 : 20;
  const rows = outline.map(([radius, level], i) => {
    const [a, b] = [outline[Math.max(0, i - 1)], outline[Math.min(outline.length - 1, i + 1)]];
    const [out, up] = [b[1] - a[1], a[0] - b[0]];
    const long = Math.hypot(out, up);
    return Array.from({ length: sides }, (_, k) => {
      const [c, s] = [Math.cos(2 * PI * k / sides), Math.sin(2 * PI * k / sides)];
      return { p: [x + radius * c, y + level, z + radius * s], n: [c * out / long, up / long, s * out / long] };
    });
  });
  loft(outer, rows.slice(0, 7));
  loft(inside, rows.slice(6));
}

function diningTable(bins, y) {
  const { at: [x, z], size: [w, d] } = REBUILD_LAYOUT.galley.table;
  const top = y + T.top;
  roundedSlab(bins.paintedFrame, w, d, 0.15, 0.12, x, top - 0.066, z, 0.018, true);
  roundedSlab(bins.tabletop, w - 0.032, d - 0.032, 0.134, 0.014, x, top - 0.005, z, 0.006);
  roundedSlab(bins.pressureShell, 0.62, 0.34, 0.055, 0.06, x, y + 0.03, z);
  roundedSlab(bins.paintedFrame, 0.28, 0.20, 0.055, 0.56, x, y + 0.32, z);
  for (const side of [-1, 1]) {
    for (const edge of [-1, 1]) {
      pipe(bins.bareMetal, [
        [x + side * 0.19, y + 0.075, z + edge * 0.10], [x + side * 0.53, y + 0.075, z + edge * 0.10],
        [x + side * 0.65, y + 0.13, z + edge * 0.13], [x + side * 0.73, y + 0.34, z + edge * 0.23],
        [x + side * 0.83, top - 0.12, z + edge * 0.29],
      ], 0.037, 10);
    }
  }
  for (const bench of T.benches) {
    roundedSlab(bins.cushion, w - 0.23, 0.32, 0.08, 0.07, x, y + 0.42, bench, 0.026, false, 1.8);
    roundedSlab(bins.pressureShell, w - 0.19, 0.33, 0.065, 0.065, x, y + 0.354, bench);
    for (const offset of [-0.68, 0.68]) {
      cube(bins.bareMetal, 0.10, 0.33, 0.11, x + offset, y + 0.17, bench);
      cube(bins.paintedFrame, 0.23, 0.035, 0.23, x + offset, y + 0.018, bench);
    }
  }
  for (const [i, dx, dz] of [[0, -0.74, -0.18], [1, -0.25, 0.18], [2, 0.25, -0.18], [3, 0.74, 0.18]]) {
    const side = Math.sign(dz);
    place(bins, [x + dx, top + 0.003, z + dz], side * 0.14, (b) => {
      vessel(b('paintedFrame'), b('pressureShell'), 0, 0, 0, 0.111, 0.043);
      vessel(b(i === 2 ? 'wornRed' : 'bareMetal'), b('pressureShell'), 0.11, 0, -side * 0.18, 0.04, 0.086);
      roundedSlab(b('pad'), 0.14, 0.13, 0.023, 0.018, -0.20, 0.009, side * 0.015, 0.007);
      for (let fold = 0; fold < 3; fold += 1) {
        rod(b('canvas'), [-0.257, 0.019, -0.02 + fold * 0.021], [-0.143, 0.019, -0.02 + fold * 0.021], 0.002, 4);
      }
      rod(b('bareMetal'), [0.155, 0.007, -0.054], [0.155, 0.009, 0.074], 0.006, 5);
      cube(b('steel'), 0.018, 0.007, 0.035, 0.155, 0.008, 0.053);
    });
  }
}

// Drawer banks and backsplashes share a module across the turn of the counter.
function drawerBank(b, w, d, columns) {
  cube(b('pressureShell'), w, 0.80, d, 0, 0.48, -d / 2);
  cube(b('paintedFrame'), w + 0.015, 0.074, d + 0.025, 0, K.top - 0.037, -d / 2);
  const module = w / columns;
  for (let i = 0; i < columns; i += 1) {
    const x = (i + 0.5) * module - w / 2;
    for (const h of [0.284, 0.663]) {
      cube(b('paintedFrame'), module - 0.018, 0.36, 0.044, x, h, 0.012);
      cube(b('wornRed'), module - 0.108, 0.271, 0.013, x, h - 0.016, 0.039);
      cube(b('servicePanel'), module - 0.12, 0.253, 0.015, x, h - 0.016, 0.046);
      cube(b('black'), module * 0.32, 0.035, 0.016, x, h + 0.131, 0.041);
    }
    cube(b('strip'), module - 0.045, 0.024, 0.022, x, 0.081, -0.04);
  }
}

function scatterLeaves(b, cx, cy, z, rx, ry, count, key, ring = false) {
  for (let i = 0; i < count; i += 1) {
    const k = i * 9 + key;
    const angle = hash(k + 1) * PI * 2;
    const radial = ring ? 0.38 + hash(k + 2) * 0.50 : Math.sqrt(hash(k + 2));
    const u = cx + rx * Math.cos(angle) * radial;
    const v = cy + ry * Math.sin(angle) * radial;
    const forward = z + 0.085 * hash(k + 3);
    const long = 0.018 + 0.041 * hash(k + 4);
    const wide = long * (0.19 + 0.2 * hash(k + 5));
    const tilt = angle + 1.8 * (hash(k + 6) - 0.5);
    const [dx, dy] = [Math.cos(tilt), Math.sin(tilt)];
    // A blade in two halves about its midrib, widest a third of the way along, its tip drooping.
    const at = (along, across, lift) => ({
      p: [u + dx * long * along + dy * wide * across, v + dy * long * along - dx * wide * across, forward + lift],
      n: [dy * across * 0.55 + dx * 0.2, 0.3 - dx * across * 0.55 + dy * 0.2, 0.75],
    });
    const [stem, tip] = [at(-0.45, 0, -0.012), at(1.05, 0, -0.004)];
    const into = b(i % 4 ? 'leaf' : 'paleLeaf');
    for (const s of [-1, 1]) {
      const [low, rib, high, fold] = [at(0.0, s, 0.004), at(0.0, 0, 0), at(0.55, s * 0.72, 0.012), at(0.55, 0, 0.007)];
      for (const three of [[stem, low, rib], [low, high, fold], [low, fold, rib], [high, tip, fold]]) {
        facet(into, three.map(({ p }) => p), three.map(({ n }) => n), three.map(() => [0, 0]));
      }
    }
  }
}

function roundFace(into, [x, y, z], rx, ry, sides = 24) {
  const spoke = (i) => [Math.cos(2 * PI * i / sides), Math.sin(2 * PI * i / sides)];
  for (let i = 0; i < sides; i += 1) {
    const [a, b] = [spoke(i), spoke(i + 1)];
    facet(into, [[x, y, z], ...[a, b].map(([c, s]) => [x + rx * c, y + ry * s, z])], [[0, 0, 1], [0, 0, 1], [0, 0, 1]],
      [[0.5, 0.5], ...[a, b].map(([c, s]) => [0.5 + c / 2, 0.5 + s / 2])]);
  }
}

function planterWindow(b, y, rx, ry, key) {
  const ellipse = (inset) => Array.from({ length: 48 }, (_, i) => {
    const a = i * PI / 24;
    return [(rx - inset) * Math.cos(a), y + (ry - inset) * Math.sin(a)];
  });
  const edge = ellipse(0.022);
  rim(b('paintedFrame'), ellipse(0), edge, 0.05, 0.10);
  roundFace(b('table'), [0, y, 0], rx - 0.023, ry - 0.023, 48);
  for (let i = 0; i < 16; i += 1) {
    const a = i * PI / 8;
    rod(b('leaf'), [Math.cos(a) * rx * 0.96, y + Math.sin(a) * ry * 0.96, 0.075],
      [Math.cos(a + 0.2) * rx * 0.48, y + Math.sin(a + 0.2) * ry * 0.48, 0.10], 0.004, 4);
  }
  scatterLeaves(b, 0, y, 0.04, rx, ry, 430, key, true);
  for (const s of [-1, 1]) handhold(b('bareMetal'), [s * (rx + 0.085), y - 0.20, 0.034], [s * (rx + 0.085), y + 0.20, 0.034], [0, 0, 1], 0.04);
}

function galleyAppliances(zone, bins, y) {
  const yTop = y + K.top;
  place(bins, [-3.34, y, 0.20], PI / 2, (b) => drawerBank(b, 2.98, 0.60, 4));
  place(bins, [LAYOUT.galleyReturn.at[0], y, LAYOUT.galleyReturn.at[1]], 0, (b) => drawerBank(b, ...LAYOUT.galleyReturn.size, 2));

  const portFace = -3.76;
  place(bins, [portFace, y, 0.32], PI / 2, (b) => {
    cube(b('pressureShell'), 1.18, 1.38, 0.06, 0, 1.65, -0.045);
    planterWindow(b, 1.63, 0.46, 0.46, 37);
  });
  place(bins, [-2.57, y, -1.79], 0, (b) => {
    cube(b('pressureShell'), 0.74, 1.42, 0.08, 0, 1.66, -0.045);
    planterWindow(b, 1.65, 0.24, 0.60, 105);
    cube(b('paintedFrame'), 0.74, 0.06, 0.09, 0, 2.37, 0.025);
  });
  sign(zone, 0.28, 0.18, (pen, w, h) => {
    pen.fillStyle = '#18252B';
    pen.fillRect(0, 0, w, h);
    ['KEEP THIS', 'AREA CLEAN'].forEach((label, i) => text(pen, label, w / 2, h * (0.35 + i * 0.32), {
      font: fitFont(pen, label, w * 0.86, Math.round(h * 0.26), FACE, 700, 1),
      color: '#A6B5B2', align: 'center', base: 'middle', track: '1px',
    }));
  }, { x: portFace + 0.055, y: y + 2.17, z: 0.025, ry: PI / 2, ppm: 480, fog: false });

  // Backlit provision rack and the two pendant dispensers above the ribbed drawers.
  place(bins, [-3.72, yTop, 1.23], PI / 2, (b) => {
    cube(b('pressureShell'), 0.75, 1.12, 0.22, 0, 0.58, -0.08);
    cube(b('table'), 0.72, 0.76, 0.018, 0, 0.56, 0.04);
    for (let row = 0; row < 2; row += 1) for (let i = 0; i < 4; i += 1) {
      const x = -0.29 + 0.12 * i;
      const h = 0.31 + 0.15 * row;
      rod(b('white'), [x, h, 0.05], [x, h, 0.21], 0.046, 12);
      rod(b('bareMetal'), [x, h, 0.21], [x, h, 0.23], 0.043, 12);
      roundFace(b('white'), [x, h, 0.231], 0.043, 0.043);
      cube(b('paintedFrame'), 0.072, 0.019, 0.012, x, h - 0.059, 0.232);
    }
    for (const x of [-0.13, 0.14]) {
      pipe(b('bareMetal'), [[x, 0.94, 0.105], [x, 0.86, 0.18], [x, 0.67, 0.18]], 0.026, 8);
      rod(b('pressureShell'), [x, 0.68, 0.18], [x, 0.63, 0.18], 0.057, 10);
      for (const dx of [-0.03, 0.03]) rod(b('steel'), [x + dx, 0.64, 0.18], [x + dx, 0.61, 0.18], 0.011, 6);
    }
    for (let i = 0; i < 5; i += 1) {
      cube(b('paintedFrame'), 0.72, 0.029, 0.025, 0, 0.036 + i * 0.038, 0.168);
      cube(b('strip'), 0.69, 0.008, 0.013, 0, 0.049 + i * 0.038, 0.178);
    }
  });
  for (let i = 0; i < 2; i += 1) {
    sign(zone, 0.12, 0.17, (pen, w, h) => {
      screenFrame(pen, w, h, '');
      text(pen, i === 0 ? 'HOT' : 'COLD', w * 0.5, h * 0.29,
        { font: font(h * 0.19, 700), align: 'center', base: 'middle', color: '#F19B94' });
      for (let k = 0; k < 4; k += 1) {
        pen.fillStyle = k < 3 ? '#8E4640' : '#4A2929';
        pen.fillRect(w * 0.2, h * (0.46 + k * 0.1), w * 0.60, h * 0.048);
      }
    }, { x: -3.66, y: yTop + 0.977, z: 1.36 - 0.27 * i, ry: PI / 2, ppm: 500, fog: false });
  }

  const cabinet = [wall(y + 1.5).hw * -1 + 0.35, y, 1.72];
  place(bins, cabinet, PI / 2, (b) => {
    cube(b('paintedFrame'), 0.61, 2.37, 0.22, 0, 1.19, -0.07);
    for (const h of [0.53, 1.32, 2.03]) {
      cube(b('bulkhead'), 0.55, h === 2.03 ? 0.55 : 0.73, 0.036, 0, h, 0.052);
      cube(b('paintedFrame'), 0.49, h === 2.03 ? 0.48 : 0.66, 0.022, 0, h, 0.078);
      handhold(b('bareMetal'), [0.18, h - 0.12, 0.099], [0.18, h + 0.12, 0.099], [0, 0, 1], 0.023);
    }
  });
  place(bins, [-3.58, yTop, -0.96], PI / 2, (b) => {
    cube(b('paintedFrame'), 0.52, 0.31, 0.36, 0.00, 0.64, -0.05);
    cube(b('pressureShell'), 0.49, 0.268, 0.034, 0, 0.64, 0.141);
    cube(b('bulkhead'), 0.34, 0.17, 0.013, -0.058, 0.64, 0.161);
    for (let i = 0; i < 8; i += 1) cube(b('servicePanel'), 0.31, 0.006, 0.005, -0.058, 0.573 + i * 0.018, 0.169);
    cube(b('cyan'), 0.065, 0.022, 0.006, 0.18, 0.71, 0.164);
    for (const h of [0.6, 0.64, 0.67]) cube(b('bareMetal'), 0.04, 0.012, 0.006, 0.18, h, 0.165);
    cube(b('table'), 0.52, 0.42, 0.016, 0, 1.12, -0.07);
    for (const h of [0.90, 1.30]) cube(b('paintedFrame'), 0.55, 0.05, 0.25, 0, h, 0.015);
    for (let i = 0; i < 4; i += 1) {
      const x = -0.17 + i * 0.105;
      const h = 1.04 + 0.025 * (i % 3);
      const material = i % 2 ? 'leaf' : 'paintedFrame';
      rod(b(material), [x, 0.925, 0.047], [x, h, 0.047], 0.032, 10);
      rod(b(material), [x, h, 0.047], [x, h + 0.052, 0.047], 0.014, 8);
      rod(b('bareMetal'), [x, h + 0.05, 0.047], [x, h + 0.069, 0.047], 0.017, 8);
      cube(b('white'), 0.037, 0.052, 0.005, x, 0.979, 0.078);
    }
  });

  // The sink at the end of the short return.
  cube(bins.pressureShell, 0.28, 0.008, 0.23, -2.20, yTop + 0.002, -1.53);
  pipe(bins.bareMetal, [[-2.20, yTop, -1.68], [-2.20, yTop + 0.18, -1.68],
    [-2.20, yTop + 0.23, -1.61], [-2.20, yTop + 0.18, -1.56]], 0.012, 8);
}

// An incoming relay with no picture: the dim field, its static and its scan lines, all drawn here.
function incomingRelay(pen, left, top, width, tall, time) {
  pen.save();
  pen.translate(left, top);
  pen.scale(width, tall);
  pen.beginPath();
  pen.rect(0, 0, 1, 1);
  pen.clip();
  const fade = pen.createLinearGradient(0, 0, 0.9, 1);
  fade.addColorStop(0, '#291F1F');
  fade.addColorStop(0.49, '#413432');
  fade.addColorStop(1, '#0E2630');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 1, 1);
  for (let i = 0; i < 115; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(12,19,24,0.22)' : 'rgba(179,176,153,0.16)';
    pen.fillRect(hash(3801 + i), hash(5601 + i), 0.005 + 0.016 * hash(4201 + i), 0.006);
  }
  pen.fillStyle = 'rgba(2,11,19,0.24)';
  for (let i = 2; i < 48; i += 2) pen.fillRect(0, (i + time * 2 % 2) / 48, 1, 0.005);
  pen.restore();
}

function commsFace(pen, w, h, time = 0) {
  screenFrame(pen, w, h, 'COMMUNICATIONS');
  const label = (words, x, y, size, color = '#B5D3D9', align = 'left') => text(pen, words, w * x, h * y,
    { font: font(h * size, 700), color, align, base: 'middle' });
  label('ROCINANTE', 0.945, 0.15, 0.061, INK.caption, 'right');
  const left = w * 0.05;
  const top = h * 0.23;
  const width = w * 0.59;
  const tall = h * 0.68;
  incomingRelay(pen, left, top, width, tall, time);
  pen.strokeStyle = '#6FA9B5';
  pen.lineWidth = 2;
  pen.strokeRect(left, top, width, tall);
  label('LIVE FEED', 0.067, 0.86, 0.052);
  label('INCOMING  /  WIDE BAND', 0.62, 0.29, 0.045, '#DCECF0', 'right');
  label('RELAY 03   •   CARRIER LOCKED', 0.62, 0.86, 0.039, '#8BCAD8', 'right');
  label('COMMS ARRAY', 0.95, 0.255, 0.046, INK.caption, 'right');
  for (const [i, line] of ['WIDE BAND', 'TIGHT BEAM', 'INTERNAL', 'ARCHIVE'].entries()) {
    const y = 0.28 + i * 0.10;
    pen.strokeStyle = '#365762';
    pen.strokeRect(w * 0.665, h * y, w * 0.137, h * 0.075);
    label(line, 0.673, y + 0.04, 0.043);
    for (let j = 0; j < 3; j += 1) {
      pen.strokeStyle = (i + j) % 3 ? '#436876' : '#73BFCD';
      pen.lineWidth = 2;
      pen.beginPath();
      pen.arc(w * (0.84 + j * 0.045), h * (y + 0.045), h * 0.025, 0.12, 5.3);
      pen.stroke();
    }
  }
  label('BAND PRESETS', 0.67, 0.72, 0.052, INK.caption);
  for (let i = 0; i < 6; i += 1) {
    const x = 0.671 + i * 0.045;
    pen.strokeStyle = '#3E6A76';
    pen.strokeRect(w * x, h * 0.775, w * 0.038, h * 0.095);
    label(`0${i + 1}`, x + 0.019, 0.828, 0.048, INK.caption, 'center');
  }
}

function galleyComms(zone, bins, y) {
  const x = -0.98;
  const z = wall(y + 1.65).zf - 0.18;
  place(bins, [x, y, z], PI, (b) => {
    cube(b('pressureShell'), 1.59, 1.22, 0.16, 0, 1.58, 0);
    cube(b('paintedFrame'), 1.38, 0.76, 0.055, 0, 1.79, 0.095);
    cube(b('white'), 1.39, 0.25, 0.028, 0, 1.02, 0.092);
    cube(b('paintedFrame'), 1.44, 0.074, 0.20, 0, 0.905, 0.145);
    cube(b('strip'), 1.38, 0.024, 0.04, 0, 1.165, 0.145);
    for (let i = 0; i < 6; i += 1) scatterLeaves(b, (i - 2.5) * 0.215, 1.015, 0.121, 0.11, 0.085, 44, 189 + i * 100);
  });
  const display = sign(zone, 1.30, 0.69, commsFace, { x, y: y + 1.79, z: z - 0.127, ry: PI, ppm: 440, fog: false });
  display.userData.relayAt = 0;
  hitBox(zone, 'roci-galley-comms', 1.38, 0.76, 0.21, x, y + 1.79, z - 0.14);
  const rotaX = wall(y + 1.6).hw - 0.22;
  cube(bins.paintedFrame, 0.07, 0.58, 0.83, rotaX, y + 1.55, 0.85);
  sign(zone, 0.77, 0.51, rotaFace, { x: rotaX - 0.038, y: y + 1.55, z: 0.85, ry: -PI / 2, ppm: 300, fog: false });
  return display;
}

function galley(zone, lit) {
  const y = GALLEY;
  const bins = heaps();
  diningTable(bins, y);
  galleyAppliances(zone, bins, y);
  const display = galleyComms(zone, bins, y);
  const coffee = coffeeMachine(zone, bins, y);
  for (const x of [-2.62, -1.32, 0.92]) ceilingStrip(bins, x, y + 2.66, 1.0, 0.07, 1.52);
  for (let i = 0; i < 3; i += 1) {
    const x = -2.53 + i * 1.53;
    cube(bins.paintedFrame, 1.31, 0.052, 1.36, x, y + 2.72, 0.98);
    cube(bins.grate, 1.22, 0.032, 1.25, x, y + 2.686, 0.98, [], true);
  }
  grating(bins, y, [-2.91, -0.04, 0.38, 2.31]);
  const { at: [x, z], size: [width] } = REBUILD_LAYOUT.galley.table;
  const seat = hitBox(zone, 'roci-table', width, 0.88, T.benches[1] - T.benches[0] + 0.4, x, y + 0.45, z);
  meshes(zone, bins, lit, 'galley-mid');
  return { seats: { galley: seat }, coffee, comms: display };
}

function coffeeMachine(zone, bins, y) {
  // The coffee machine: its steel body, the brew bay with the spout and the drip tray, the little
  // screen and its two lamps.
  const [cx, cy, cz] = [LAYOUT.coffee[0], y + K.top, -0.49];
  const [cw, ch, cd] = [0.24, 0.46, 0.35];
  const front = cx + cd / 2;
  const port = cz - 0.26;
  cube(bins.paintedFrame, cd, ch, cw, cx, cy + ch / 2, cz, ['+u']);
  cube(bins.paintedFrame, 0.02, 0.2, cw, front - 0.01, cy + ch - 0.1, cz);
  for (const side of [-1, 1]) cube(bins.paintedFrame, 0.02, ch - 0.2, 0.033, front - 0.01, cy + (ch - 0.2) / 2, cz + side * (cw / 2 - 0.016));
  cube(bins.black, 0.02, ch - 0.2, cw - 0.07, front - 0.14, cy + (ch - 0.2) / 2, cz);
  cube(bins.dark, 0.14, 0.02, cw - 0.07, front - 0.07, cy + ch - 0.21, cz);
  soft(bins.dark, cd + 0.02, 0.04, cw + 0.02, cx, cy + ch + 0.02, cz, 0.016);
  const spoutY = cy + 0.24;
  cube(bins.paintedFrame, cd, ch, cw, cx, cy + ch / 2, port, ['+u']);
  cube(bins.paintedFrame, 0.36, 0.18, cw, cx, cy + ch - 0.09, port);
  cube(bins.servicePanel, 0.023, 0.27, 0.192, front - 0.14, cy + 0.144, port);
  cube(bins.black, 0.16, 0.025, 0.195, front - 0.058, cy + 0.017, port);
  cube(bins.bareMetal, 0.06, 0.022, 0.068, front - 0.073, cy + 0.263, port);
  rod(bins.dark, [front - 0.072, cy + 0.263, port], [front - 0.072, cy + 0.24, port], 0.014, 8);
  for (const side of [-1, 1]) cube(bins.paintedFrame, 0.14, 0.28, 0.034, front - 0.06, cy + 0.14, port + side * 0.103);
  cube(bins.cyan, 0.013, 0.016, 0.15, front + 0.007, cy + 0.278, port);
  sign(zone, 0.16, 0.085, (pen, w, h) => coffeeFace(pen, w, h, 0, 0), { x: front + 0.02, y: cy + ch - 0.1, z: port, ry: PI / 2, ppm: 550, fog: false });
  cube(bins.dark, 0.06, 0.04, 0.06, front - 0.07, spoutY + 0.03, cz);
  rod(bins.black, [front - 0.07, spoutY + 0.01, cz], [front - 0.07, spoutY - 0.01, cz], 0.012, 6);
  cube(bins.rib, 0.18, 0.015, cw - 0.05, front - 0.04, cy + 0.008, cz);
  for (let i = 0; i < 4; i += 1) cube(bins.black, 0.16, 0.004, 0.012, front - 0.04, cy + 0.017, cz - 0.075 + i * 0.05);
  const face = sign(zone, 0.16, 0.09, (pen, w, h) => coffeeFace(pen, w, h, 0, 0), { x: front + 0.001, y: cy + ch - 0.1, z: cz, ry: PI / 2, ppm: 600, fog: false });
  const ready = basic(LAMPS.green, { fog: false });
  const brewing = basic('#3A2A14', { fog: false });
  const lamp = (material, z) => {
    const made = new THREE.Mesh(roundedBox(0.012, 0.025, 0.025, 0.005, 2), material);
    made.position.set(front + 0.006, cy + ch - 0.1, z);
    zone.add(made);
    return made;
  };
  lamp(ready, cz - 0.10);
  lamp(brewing, cz + 0.10);
  // The cup, the stream of coffee, the coffee rising in the cup, and the steam off it.
  const cupMat = wear(std('#E9EEF0', { rough: 0.45, side: THREE.DoubleSide, flat: false }), { ...ROOM, grime: 0.1, set: 'plastic', setScale: 0.25 });
  const cup = new THREE.Group();
  cup.position.set(front - 0.07, cy + 0.016, cz);
  zone.add(cup);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, CUP, 28, 1, true), cupMat);
  body.position.y = CUP / 2;
  cup.add(body);
  const base = new THREE.Mesh(new THREE.CircleGeometry(0.03, 28), cupMat);
  base.rotation.x = -PI / 2;
  base.position.y = 0.004;
  cup.add(base);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 8, 16, PI), cupMat);
  handle.rotation.z = -PI / 2;
  handle.position.set(0, CUP / 2, 0.036);
  handle.rotation.y = PI / 2;
  cup.add(handle);
  const brown = std('#3B2416', { rough: 0.3 });
  const surface = new THREE.Mesh(new THREE.CircleGeometry(0.033, 28), brown);
  surface.rotation.x = -PI / 2;
  surface.visible = false;
  cup.add(surface);
  cup.visible = false;
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 10, 1, true), brown);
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
  hitBox(zone, 'roci-coffee', 0.47, 0.50, 0.51, cx + 0.06, cy + ch / 2, cz - 0.13);

  return { face, cup, surface, stream, steam, steamMat, ready, brewing, spoutY, cupY: cy + 0.016, key: '' };
}

///////////////
// The crew deck
///////////////

function doorPanel(b, width, height) {
  insetFrame(b('pressureShell'), width, height, 0.17, 0.055, 0.033, 0.03);
  insetFrame(b('paintedFrame'), width - 0.14, height - 0.04, 0.145, 0.035, 0.039, 0.012);
  const recess = roundRect(width - 0.25, height - 0.13, 0.105).map(([x, y]) => [x, y + height / 2]);
  const line = recess.map(([x, y]) => [x * 0.946, (y - height / 2) * 0.965 + height / 2]);
  rim(b('wornRed'), recess, line, 0.044, 0.010);
  // Two pressed panels fill the leaf inside the red line.
  const split = height * 0.47;
  for (const [from, to] of [[0.15, split - 0.03], [split + 0.03, height - 0.15]]) {
    soft(b('servicePanel'), width - 0.37, to - from, 0.044, 0, (from + to) / 2, 0.028, 0.018);
  }
  handhold(b('bareMetal'), [width * 0.31, 0.94, 0.04], [width * 0.31, 1.24, 0.04], [0, 0, 1], 0.035);
}

function crewDoorFrame(b, w) {
  insetFrame(b('paintedFrame'), w + 0.13, DOOR_HIGH + 0.10, 0.20, 0.068, 0.048, 0.094, true);
  insetFrame(b('bareMetal'), w + 0.02, DOOR_HIGH + 0.02, 0.15, 0.018, 0.054, 0.02, true);
  cube(b('pressureShell'), w * 0.50, 0.09, 0.06, 0, DOOR_HIGH + 0.145, 0.029);
  cube(b('strip'), w * 0.45, 0.036, 0.017, 0, DOOR_HIGH + 0.145, 0.065);
}

function cabinDoorFace(pen, w, h, name) {
  pen.fillStyle = '#28363E';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#18252B';
  pen.fillRect(0, 0, w, h * 0.22);
  text(pen, name, w * 0.08, h * 0.12, { font: fitFont(pen, name, w * 0.84, Math.round(h * 0.13), FACE, 700, 1), color: '#B9CACE', base: 'middle', track: '1px' });
  pen.fillStyle = '#86414B';
  pen.fillRect(w * 0.08, h * 0.34, w * 0.84, 2);
  pen.fillStyle = '#597078';
  for (let i = 0; i < 5; i += 1) pen.fillRect(w * 0.08, h * (0.47 + i * 0.075), w * (0.51 - (i % 3) * 0.09), 1);
  pen.fillStyle = '#87C7D5';
  pen.fillRect(w * 0.79, h * 0.50, w * 0.12, h * 0.11);
}

function crewCorridor(zone, bins, y) {
  const { corridor, ends } = REBUILD_LAYOUT.cabins;
  const centre = (corridor.z[0] + corridor.z[1]) / 2;
  const width = corridor.z[1] - corridor.z[0];
  grating(bins, y, [-3.02, 3.07, centre - width / 2 + 0.045, centre + width / 2 - 0.045]);
  const lockerPanels = [[-2.76, corridor.z[1] - 0.055, PI], [-0.40, corridor.z[1] - 0.055, PI],
    [2.42, corridor.z[1] - 0.055, PI], [-2.71, corridor.z[0], 0], [1.94, corridor.z[0], 0]];
  for (const [x, z, turn] of lockerPanels) {
    place(bins, [x, y, z], turn, (b) => {
      for (const h of [0.45, 1.18, 1.94]) {
        cube(b('paintedFrame'), 0.42, 0.692, 0.021, 0, h, 0.017);
        cube(b('servicePanel'), 0.39, 0.65, 0.021, 0, h, 0.025);
      }
      handhold(b('bareMetal'), [0.096, 1.07, 0.042], [0.096, 1.33, 0.042], [0, 0, 1], 0.029);
    });
  }
  for (const [i, x] of [2.03, 0.29, -0.72, -2.50].entries()) {
    place(bins, [x, y, centre], PI / 2, (b) => {
      insetFrame(b('paintedFrame'), width + 0.10, 2.72, 0.32, 0.128, 0.072, 0.17, true, true);
      insetFrame(b('pressureShell'), width - 0.11, 2.47, 0.24, 0.022, 0.081, 0.021, true);
      for (const s of [-1, 1]) {
        const u = s * (width / 2 - 0.013);
        cube(b('pressureShell'), 0.061, 1.39, 0.032, u, 1.30, 0.093);
        cube(b('cyan'), 0.027, 1.32, 0.014, u, 1.30, 0.113);
      }
      cube(b('strip'), 0.58, 0.022, 0.022, 0, 2.513, 0.08);
    });
    const name = ['DL-880', 'CT-709', 'DL-880', 'CT-709'][i];
    sign(zone, 0.125, 0.13, (pen, w, h) => bayPlate(pen, w, h, name), {
      x: x + 0.085, y: y + 2.03, z: centre + width * 0.47, ry: PI / 2, ppm: 750, fog: false,
    });
  }
  for (const [from, to] of [[ends[0], -0.81], [-0.62, 0.20], [0.36, 1.92], [2.12, 2.99]]) {
    for (const offset of [-0.18, 0.18]) ceilingStrip(bins, (from + to) / 2, y + 2.54, centre + offset, to - from, 0.071);
  }
  for (const x of [1.49, 0.71]) {
    cube(bins.paintedFrame, 0.48, 0.019, 0.51, x, y + 0.014, centre);
    cube(bins.pressureShell, 0.41, 0.020, 0.43, x, y + 0.017, centre);
    cube(bins.table, 0.37, 0.012, 0.39, x, y + 0.027, centre);
    for (let i = 0; i < 9; i += 1) cube(bins.bareMetal, 0.37, 0.01, 0.008, x, y + 0.031, centre - 0.17 + i * 0.043);
  }

  // The lift shares the landing with the ladder. Its shoulder lamps and the collar mark the turn.
  const well = LAYOUT.well;
  const wx = (well.x[0] + well.x[1]) / 2;
  const wz = (well.z[0] + well.z[1]) / 2;
  for (const z of [0.14, -0.53]) {
    place(bins, [wx, y + 2.20, z], 0, (b) => insetFrame(b('paintedFrame'), 1.63, 0.51, 0.18, 0.087, 0, 0.075, true, true));
  }
  for (const x of [wx - 0.22, wx + 0.22]) {
    cube(bins.black, 0.091, 0.038, 1.00, x, y + 2.65, -0.27);
    cube(bins.strip, 0.051, 0.012, 0.94, x, y + 2.625, -0.27);
  }
  for (const z of [-0.22, -0.58]) {
    cube(bins.paintedFrame, 0.46, 0.017, 0.26, wx, y + 0.009, z);
    cube(bins.table, 0.40, 0.010, 0.20, wx, y + 0.018, z);
    for (let i = -2; i <= 2; i += 1) cube(bins.bareMetal, 0.39, 0.007, 0.011, wx, y + 0.026, z + i * 0.039);
  }
  const outside = roundRect(1.27, 1.72, 0.23).map(([x, z]) => [x + wx, z + wz]);
  const inside = roundRect(1.02, 1.52, 0.06).map(([x, z]) => [x + wx, z + wz]);
  plate(bins.paintedFrame, outside, y + 2.77, -1, [inside]);
  for (let i = 0; i < outside.length; i += 1) {
    const j = (i + 1) % outside.length;
    quad(bins.pressureShell, [[outside[i][0], y + 2.77, outside[i][1]], [outside[j][0], y + 2.77, outside[j][1]],
      [outside[j][0], y + 2.93, outside[j][1]], [outside[i][0], y + 2.93, outside[i][1]]],
    [outside[i][0] + outside[j][0] - 2 * wx, 0, outside[i][1] + outside[j][1] - 2 * wz]);
  }
  cube(bins.strip, 0.76, 0.015, 0.041, wx, y + 2.758, well.z[1] + 0.077);
  const keel = wall(y + 1.5).zb + 0.026;
  place(bins, [wx, y, keel], 0, (b) => {
    cube(b('pressureShell'), 1.25, 2.36, 0.043, 0, 1.18, 0);
    cube(b('servicePanel'), 0.94, 2.03, 0.025, 0, 1.05, 0.027);
    doorPanel(b, 0.94, 2.03);
    crewDoorFrame(b, 0.94);
  });
  for (const dx of [-0.57, 0.57]) {
    cube(bins.paintedFrame, 0.065, 2.33, 0.096, wx + dx, y + 1.22, well.z[0] + 0.44);
    cube(bins.cyan, 0.025, 1.22, 0.018, wx + dx, y + 1.42, well.z[0] + 0.491);
  }
  const end = -wall(y + 1.25).hw + 0.21;
  place(bins, [end, y, centre], PI / 2, (b) => {
    cube(b('pressureShell'), width + 0.13, 2.70, 0.065, 0, 1.35, -0.025);
    cube(b('servicePanel'), 0.86, 2.14, 0.024, 0, 1.10, 0.02);
    doorPanel(b, 0.86, 2.14);
    crewDoorFrame(b, 0.86);
  });
}

// A stuffed pad facing +z, `depth` either side of z.
function seatPad(into, width, height, x, y, z, depth) {
  soft(into, width, height, depth * 2, x, y, z, depth * 0.9, 3);
}

function foldedSeat(b) {
  cube(b('pressureShell'), 0.59, 1.20, 0.12, 0, 0.67, -0.02);
  for (const x of [-0.255, 0.255]) {
    cube(b('paintedFrame'), 0.088, 1.26, 0.08, x, 0.665, 0.035);
    quad(b('caution'), [[x - 0.036, 0.04, 0.077], [x + 0.036, 0.04, 0.077],
      [x + 0.036, 1.17, 0.077], [x - 0.036, 1.17, 0.077]], [0, 0, 1], [[0, 0], [0, 1], [5.5, 1], [5.5, 0]]);
  }
  cube(b('bareMetal'), 0.46, 0.057, 0.12, 0, 0.11, 0.075);
  seatPad(b('cushion'), 0.37, 0.68, 0, 0.68, 0.116, 0.035);
  seatPad(b('gel'), 0.25, 0.23, 0, 1.045, 0.118, 0.04);
  seatPad(b('cushion'), 0.39, 0.14, 0, 0.91, 0.15, 0.045);
  for (const x of [-0.092, 0.092]) {
    cube(b('canvas'), 0.053, 0.54, 0.018, x, 0.68, 0.171);
    cube(b('bareMetal'), 0.062, 0.055, 0.025, x, 0.61, 0.193);
    cube(b('black'), 0.035, 0.022, 0.012, x, 0.61, 0.208);
  }
  for (const x of [-0.188, 0.188]) rod(b('bareMetal'), [x, 0.24, 0.074], [x, 0.59, 0.137], 0.02, 6);
}

function cabinSeatLattice(pen, w, h) {
  const glow = pen.createLinearGradient(0, 0, 0, h);
  glow.addColorStop(0, '#E2EEF0');
  glow.addColorStop(0.6, '#F1F8F8');
  glow.addColorStop(1, '#A8C4C8');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#455863';
  const size = w / 8;
  pen.lineWidth = size * 0.16;
  for (let row = -1; row < h / size + 1; row += 1) {
    for (let col = -1; col < 9; col += 1) {
      const x = (col + (row % 2) * 0.5) * size;
      const y = row * size * 0.87;
      pen.beginPath();
      for (let edge = 0; edge < 6; edge += 1) {
        const angle = (edge + 0.5) * PI / 3;
        const u = x + size * 0.47 * Math.cos(angle);
        const v = y + size * 0.51 * Math.sin(angle);
        if (edge === 0) pen.moveTo(u, v);
        else pen.lineTo(u, v);
      }
      pen.closePath();
      pen.stroke();
    }
  }
}

function bunkStack(zone, bins, mats, y) {
  const [bx0, bx1] = BK.x;
  const [bz0, bz1] = [0.49, 2.12];
  const x = (bx0 + bx1) / 2 + 0.055;
  const z = (bz0 + bz1) / 2;
  const w = bx1 - bx0 - 0.10;
  const d = bz1 - bz0;
  const face = bx1 + 0.021;
  place(bins, [face, y, z], PI / 2, (b) => {
    cube(b('pressureShell'), d + 0.20, 2.36, 0.05, 0, 1.22, -0.687);
    for (const side of [-1, 1]) cube(b('paintedFrame'), 0.081, 2.36, 0.64, side * (d / 2 + 0.055), 1.22, -0.321);
    cube(b('servicePanel'), d + 0.22, 0.29, 0.69, 0, 0.186, -0.327);
    cube(b('paintedFrame'), d + 0.22, 0.17, 0.69, 0, 2.47, -0.327);
    cube(b('paintedFrame'), d + 0.20, 0.14, 0.69, 0, 1.30, -0.327);
    cube(b('strip'), 0.73, 0.018, 0.069, 0, 1.209, -0.38);
    for (const u of [-0.51, 0.51]) {
      cube(b('paintedFrame'), 0.42, 0.22, 0.018, u, 0.17, 0.036);
      handhold(b('bareMetal'), [u - 0.065, 0.21, 0.051], [u + 0.065, 0.21, 0.051], [0, 0, 1], 0.024);
    }
  });
  for (const [height, tall] of [[0.35, 0.91], [1.36, 1.02]]) {
    place(bins, [face, y + height, z], PI / 2, (b) => insetFrame(b('bareMetal'), d + 0.08, tall, 0.13, 0.068, 0.004, 0.15));
  }
  const mattress = (surface, height, origin) => {
    const [u, v] = origin;
    roundedSlab(surface('pad'), w, d - 0.08, 0.103, 0.108, u, height, v, 0.037, true, 1.3);
    roundedSlab(surface('gel'), w - 0.07, d - 0.18, 0.067, 0.026, u, height + 0.052, v, 0.010);
    roundedSlab(surface('pad'), w - 0.11, 0.31, 0.125, 0.12, u, height + 0.096, v + 0.57, 0.062, true, 1.7);
    for (const offset of [-0.04, 0.04]) {
      rod(surface('canvas'), [u - w * 0.29, height + 0.157, v + 0.57 + offset],
        [u + w * 0.29, height + 0.157, v + 0.57 + offset], 0.003, 4);
    }
    roundedSlab(surface('canvas'), w, 0.34, 0.057, 0.08, u, height + 0.057, v - 0.52, 0.026, true, 1.5);
    for (const offset of [-0.06, 0.10]) cube(surface('pressureShell'), w + 0.007, 0.008, 0.043, u, height + 0.101, v - 0.52 + offset);
  };
  const pad = moving(zone, x, y + 0.43, z, mats);
  mattress(pad.heap, 0.08, [0, 0]);
  pad.done();
  mattress((name) => bins[name], y + 1.51, [x, z]);
  const straps = [0.76, 1.08, 1.40].map((at) => {
    const strap = moving(zone, bx0 + 0.12, y + 0.575, at, mats);
    cube(strap.heap('canvas'), w - 0.10, 0.012, 0.057, (w - 0.10) / 2, 0, 0);
    cube(strap.heap('bareMetal'), 0.065, 0.02, 0.066, w - 0.13, 0.008, 0);
    strap.group.rotation.z = PI / 2 - 0.12;
    strap.done();
    return strap.group;
  });
  const juiceMat = basic(LAMPS.green, { fog: false });
  cube(bins.pressureShell, 0.03, 0.135, 0.13, bx0 + 0.08, y + 0.88, 0.62);
  const juice = new THREE.Mesh(roundedBox(0.012, 0.025, 0.053, 0.005, 2), juiceMat);
  juice.position.set(bx0 + 0.105, y + 0.903, 0.62);
  zone.add(juice);
  pipe(bins.canvas, [[bx0 + 0.11, y + 0.82, 0.62], [bx0 + 0.15, y + 0.67, 0.62], [bx0 + 0.16, y + 0.54, 0.73]], 0.010, 5);
  const seat = hitBox(zone, 'roci-bunk', w + 0.10, 0.58, d, x, y + 0.29, z);
  return { seat, bunk: { pad: pad.group, straps, juiceMat, strap: 0 } };
}

function featuredCabin(zone, bins, mats, y) {
  const bunk = bunkStack(zone, bins, mats, y);
  const { x: seatSlots, z: rear } = LAYOUT.foldedSeats;
  for (const x of seatSlots) {
    place(bins, [x, y, rear], PI, (b) => {
      cube(b('pressureShell'), 0.615, 2.51, 0.095, 0, 1.28, -0.07);
      cube(b('paintedFrame'), 0.565, 0.59, 0.036, 0, 1.55, 0.018);
      cube(b('servicePanel'), 0.565, 0.59, 0.038, 0, 2.19, 0.008);
      foldedSeat(b);
    });
    sign(zone, 0.50, 0.525, cabinSeatLattice, { x, y: y + 1.55, z: rear - 0.039, ry: PI, ppm: 410, fog: false });
  }
  cube(bins.pressureShell, 0.102, 2.51, 0.084, -2.27, y + 1.26, rear - 0.09);
  cube(bins.cyan, 0.024, 1.52, 0.016, -2.27, y + 1.27, rear - 0.138);
  ceilingStrip(bins, -2.15, y + 2.68, 0.99, 1.19, 0.07);
  ceilingStrip(bins, -1.48, y + 2.68, 2.01, 0.62, 0.055);

  // The recessed service door and the cabin station share the inner partition.
  const partition = KA.x[0] - WALL / 2;
  place(bins, [partition - 0.018, y, 1.30], -PI / 2, (b) => {
    cube(b('servicePanel'), 0.89, 2.17, 0.033, 0, 1.096, 0.017);
    doorPanel(b, 0.89, 2.17);
    crewDoorFrame(b, 0.89);
  });
  const screenX = partition - 0.059;
  cube(bins.pressureShell, 0.05, 0.30, 0.39, screenX + 0.02, y + 1.53, 0.59);
  sign(zone, 0.35, 0.24, cabinPanel, { x: screenX - 0.008, y: y + 1.53, z: 0.59, ry: -PI / 2, ppm: 420, fog: false });

  // A bolted side table with the desk terminal and its personal fittings.
  const dx = -0.60;
  const dz = 2.27;
  roundedSlab(bins.bareMetal, 0.72, 0.40, 0.06, 0.043, dx, y + 0.72, dz, 0.009);
  for (const x of [dx - 0.25, dx + 0.25]) cube(bins.paintedFrame, 0.062, 0.687, 0.06, x, y + 0.344, dz);
  cube(bins.paintedFrame, 0.55, 0.054, 0.056, dx, y + 0.125, dz);
  vessel(bins.bareMetal, bins.black, dx - 0.20, y + 0.745, dz - 0.095, 0.039, 0.079);
  cube(bins.pressureShell, 0.14, 0.012, 0.105, dx - 0.015, y + 0.747, dz - 0.09);
  cube(bins.cyan, 0.109, 0.002, 0.075, dx - 0.015, y + 0.755, dz - 0.09);
  cube(bins.pressureShell, 0.48, 0.32, 0.04, dx, y + 1.33, dz + 0.11);
  sign(zone, 0.43, 0.27, deskFace, { x: dx, y: y + 1.33, z: dz + 0.087, ry: PI, ppm: 440, fog: false });
  sign(zone, 0.16, 0.115, familyPhoto, { x: dx + 0.18, y: y + 0.81, z: dz + 0.075, rx: -0.10, ry: PI, ppm: 520, fog: false });
  return bunk;
}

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
  const door = (span, z, facing, name, dir) => {
    const w = span[1] - span[0];
    const group = new THREE.Group();
    group.position.set((span[0] + span[1]) / 2, y + (DOOR_HIGH - 0.02) / 2, z);
    zone.add(group);
    const leaf = new THREE.Mesh(roundedBox(w, DOOR_HIGH - 0.02, 0.04, 0.012, 2), mats.servicePanel);
    group.add(leaf);
    const turn = facing > 0 ? 0 : PI;
    const leafBins = heaps();
    place(leafBins, [0, -(DOOR_HIGH - 0.02) / 2, facing * 0.024], turn, (b) => doorPanel(b, w - 0.015, DOOR_HIGH - 0.035));
    meshes(group, leafBins, lit, 'crew-door-leaf');
    place(bins, [group.position.x, y, z + facing * 0.07], turn, (b) => crewDoorFrame(b, w));
    sign(group, w * 0.65, 0.23, (pen, pw, ph) => cabinDoorFace(pen, pw, ph, name),
      { y: 0.56, z: facing * 0.078, ry: turn, ppm: 410, fog: false });
    group.userData = { rest: group.position.x, dir };
    hitBox(zone, `roci-door-${name.toLowerCase()}`, w, DOOR_HIGH, 0.3, (span[0] + span[1]) / 2, y + DOOR_HIGH / 2, z + facing * 0.1);
    return group;
  };
  for (const facing of [-1, 1]) {
    place(bins, [(HO.door[0] + HO.door[1]) / 2, y, front + facing * 0.079], facing > 0 ? 0 : PI,
      (b) => crewDoorFrame(b, HO.door[1] - HO.door[0]));
  }
  const doors = {
    kamal: door(KA.door, front, -1, 'KAMAL', 1),
    burton: door(BU.door, back, 1, 'BURTON', -1),
    head: door(HD.door, back, 1, 'HEAD', 1),
  };

  const featured = featuredCabin(zone, bins, mats, y);
  const hall = heaps();
  crewCorridor(zone, hall, y);
  meshes(zone, hall, lit, 'crew-corridor');

  // Alex's cabin, through its door: his bunk across the dorsal wall with the photo of Mars over
  // it, and his locker by the door.
  const kz = wall(y + 0.5).zf;
  bunkTray(bins, y, [0.2, 2.15], [kz - 0.72, kz - 0.02], 0.52, 'x');
  soft(bins.gel, 1.87, 0.1, 0.64, 1.175, y + 0.47, kz - 0.37, 0.04, 3);
  soft(bins.gel, 0.3, 0.1, 0.56, 1.95, y + 0.57, kz - 0.37, 0.046, 3);
  for (const x of [0.75, 1.25]) cube(bins.canvas, 0.07, 0.012, 0.66, x, y + 0.525, kz - 0.37);
  sign(zone, 0.3, 0.21, marsPhoto, { x: 1.05, y: y + 1.35, z: wall(y + 1.35).zf - 0.005, ry: PI, ppm: 500, fog: false });
  cube(bins.rib, 0.5, 2.0, 0.26, KA.x[0] + 0.33, y + 1.0, front + 0.2 + 0.13);
  cube(bins.bulkhead, 0.02, 1.94, 0.22, KA.x[0] + 0.585, y + 1.0, front + 0.33);
  cube(bins.strip, 0.5, 0.02, 0.03, 1.05, y + 2.3, kz - 0.05);
  // Alex's MCRN flight jacket on a hook on the wall by his door, its orange patch on the shoulder.
  const jx = KA.x[0] + WALL / 2 + 0.05;
  rod(bins.steel, [jx - 0.05, y + 1.82, 1.6], [jx + 0.01, y + 1.84, 1.6], 0.01, 4);
  soft(bins.dark, 0.08, 0.62, 0.4, jx, y + 1.47, 1.6, 0.036, 3);
  for (const dz of [-0.24, 0.24]) soft(bins.dark, 0.07, 0.52, 0.09, jx - 0.005, y + 1.5, 1.6 + dz, 0.032, 3);
  cube(bins.wornRed, 0.006, 0.08, 0.08, jx + 0.043, y + 1.62, 1.72);

  // Amos's cabin, through his door: his bunk along the keel wall, his locker on the port wall, and
  // his red toolbox on the deck.
  const az = wall(y + 0.5).zb;
  bunkTray(bins, y, [-2.25, -0.85], [az + 0.02, az + 0.72], 0.52, 'x');
  soft(bins.gel, 1.32, 0.1, 0.64, -1.55, y + 0.47, az + 0.37, 0.04, 3);
  soft(bins.gel, 0.3, 0.1, 0.56, -2.0, y + 0.57, az + 0.37, 0.046, 3);
  cube(bins.canvas, 1.3, 0.012, 0.6, -1.5, y + 0.53, az + 0.4);
  const port = -wall(y + 1).hw;
  cube(bins.rib, 0.26, 2.0, 0.42, port + 0.13, y + 1.0, back - 0.35);
  cube(bins.bulkhead, 0.02, 1.94, 0.38, port + 0.27, y + 1.0, back - 0.35);
  soft(bins.trim, 0.5, 0.24, 0.24, -1.75, y + 0.12, back - 0.4, 0.022);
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
  soft(bins.steel, 0.36, 0.38, 0.42, px, y + 0.19, pz, 0.06, 3);
  roundedSlab(bins.white, 0.42, 0.46, 0.14, 0.04, px, y + 0.4, pz, 0.016, true);
  soft(bins.white, 0.4, 0.44, 0.03, px, y + 0.64, pz - 0.22, 0.013);
  pipe(bins.steel, [[px + 0.18, y + 0.1, pz - 0.1], [px + 0.35, y + 0.1, pz - 0.2], [px + 0.35, y + 0.6, pz - 0.3]], 0.03, 6);
  const sx = wall(y + 0.9).hw;
  soft(bins.steel, 0.38, 0.1, 0.42, sx - 0.19, y + 0.88, back - 0.5, 0.03, 3);
  cube(bins.black, 0.3, 0.005, 0.32, sx - 0.2, y + 0.932, back - 0.5);
  pipe(bins.steel, [[sx - 0.02, y + 1.06, back - 0.5], [sx - 0.14, y + 1.06, back - 0.5], [sx - 0.17, y + 1.0, back - 0.5]], 0.012, 5);
  cube(bins.steel, 0.02, 0.5, 0.42, sx - 0.01, y + 1.5, back - 0.5);
  rod(bins.trim, [sx - 0.06, y + 1.0, back - 0.95], [sx - 0.06, y + 1.0, back - 1.25], 0.018, 6);

  meshes(zone, bins, lit, 'cabins-mid');
  return { ...featured, doors };
}

///////////////
// The medical bay
///////////////

// The recliners share a treatment wall. Their backs lean toward the wall at positive z.
const MED_CHAIRS = LAYOUT.medRecliners.x;
const MED_WALL = 2.42;
const SCANNER_FOOT = 0.57;
const SCANNER_HEAD = -0.55;
const MED_SEAT = { eye: [MEDBED.eye[0], MED + 1.20, MEDBED.eye[2]], look: [MEDBED.eye[0], MED + 1.05, -1.8], stand: [A.at[0], MED, 0.86] };

function chairCushion(bins, at, size, angle) {
  const [w, depth] = size;
  place(bins, at, 0, (b) => {
    roundedSlab(b('white'), w, depth, 0.106, 0.075, 0, 0, 0, 0.017, true);
    roundedSlab(b('cushion'), w - 0.044, depth - 0.045, 0.09, 0.11, 0, 0.078, 0, 0.038, false, 2);
    for (const s of [-1, 1]) rod(b('canvas'), [s * (w / 2 - 0.084), 0.142, -depth * 0.30],
      [s * (w / 2 - 0.084), 0.142, depth * 0.30], 0.002, 5);
  }, angle);
}

function treatmentChair(zone, bins, x, y, z, index) {
  roundedSlab(bins.pressureShell, 0.62, 0.56, 0.07, 0.056, x, y + 0.035, z + 0.023);
  roundedSlab(bins.paintedFrame, 0.42, 0.46, 0.095, 0.205, x, y + 0.153, z + 0.085, 0.018);
  for (const s of [-1, 1]) {
    rod(bins.bareMetal, [x + s * 0.135, y + 0.16, z + 0.18], [x + s * 0.22, y + 0.62, z - 0.098], 0.037, 8);
    rod(bins.pressureShell, [x + s * 0.18, y + 0.17, z - 0.16], [x + s * 0.24, y + 0.51, z + 0.14], 0.050, 8);
    rod(bins.bareMetal, [x + s * 0.196, y + 0.49, z + 0.12], [x + s * 0.303, y + 0.86, z + 0.068], 0.026, 8);
    roundedSlab(bins.white, 0.128, 0.45, 0.059, 0.050, x + s * 0.30, y + 0.83, z - 0.085, 0.015, true);
    roundedSlab(bins.cushion, 0.118, 0.41, 0.047, 0.055, x + s * 0.30, y + 0.872, z - 0.085, 0.022, false, 1.6);
  }
  chairCushion(bins, [x, y + 0.598, z - 0.034], [0.63, 0.48], 0.15);
  chairCushion(bins, [x, y + 0.91, z + 0.308], [0.61, 0.67], -0.91);
  chairCushion(bins, [x, y + 1.245, z + 0.55], [0.39, 0.36], -1.05);
  chairCushion(bins, [x, y + 0.454, z - 0.38], [0.54, 0.38], -0.62);
  chairCushion(bins, [x, y + 0.295, z - 0.54], [0.51, 0.23], -0.48);

  const cx = x + 0.269;
  const cy = y + 0.985;
  const cz = z - 0.09;
  // The cuff is open through the middle. Its lip and lining are visible from the aisle.
  const sides = 32;
  const ring = (rx, ry, level, out, front) => Array.from({ length: sides }, (_, i) => {
    const [c, s] = [Math.cos(2 * PI * i / sides), Math.sin(2 * PI * i / sides)];
    return { p: [cx + rx * c, cy + ry * s, cz + level], n: [c * out, s * out, front] };
  });
  const h = Math.SQRT1_2;
  loft(bins.white, [ring(0.116, 0.108, -0.111, h, -h), ring(0.121, 0.113, -0.104, 1, 0), ring(0.115, 0.106, 0.092, 1, 0),
    ring(0.109, 0.100, 0.10, 0, 1), ring(0.088, 0.081, 0.10, 0, 1), ring(0.082, 0.075, 0.09, -h, h)]);
  loft(bins.bareMetal, [ring(0.116, 0.108, -0.111, 0, -1), ring(0.099, 0.091, -0.111, 0, -1), ring(0.095, 0.087, -0.107, -h, -h)]);
  loft(bins.paintedFrame, [ring(0.095, 0.087, -0.107, -1, 0), ring(0.082, 0.075, 0.09, -1, 0)]);
  soft(bins.white, 0.192, 0.074, 0.12, cx, cy + 0.094, cz + 0.006, 0.024, 3);
  cube(bins.pressureShell, 0.148, 0.006, 0.083, cx, cy + 0.134, cz + 0.006);
  for (let i = 0; i < 5; i += 1) cube(bins.cyan, 0.014, 0.003, 0.021 + 0.006 * (i % 3), cx - 0.051 + 0.025 * i, cy + 0.139, cz + 0.008);
  for (const [w, h] of [[0.063, 0.014], [0.014, 0.063]]) cube(bins.wornRed, w, h, 0.008, cx, cy + 0.092, cz - 0.074);
  cube(bins.paintedFrame, 0.15, 0.075, 0.08, cx, cy - 0.12, cz);
  pipe(bins.black, [[cx, cy - 0.13, cz + 0.11], [cx + 0.043, cy - 0.21, cz + 0.22], [cx + 0.036, y + 0.18, z + 0.38]], 0.009, 6);

  const lampX = x - 0.25;
  const lampZ = z + 0.21;
  cube(bins.paintedFrame, 0.10, 0.30, 0.078, lampX, y + 1.83, MED_WALL - 0.085);
  const path = [[lampX, y + 1.72, MED_WALL - 0.14], [lampX, y + 2.08, MED_WALL - 0.16],
    [lampX, y + 2.22, MED_WALL - 0.23], [lampX, y + 2.25, MED_WALL - 0.38],
    [lampX, y + 2.25, lampZ + 0.161], [lampX + 0.037, y + 2.20, lampZ + 0.067]];
  pipe(bins.white, path, 0.022, 10);
  const lampY = y + 2.16;
  roundedSlab(bins.white, 0.27, 0.19, 0.082, 0.069, lampX + 0.074, lampY, lampZ);
  roundedSlab(bins.paintedFrame, 0.222, 0.145, 0.058, 0.025, lampX + 0.074, lampY - 0.04, lampZ, 0.008);
  for (const [dx, dz] of [[-0.052, 0.018], [0.052, 0.018], [0, -0.031]]) {
    rod(bins.strip, [lampX + 0.074 + dx, lampY - 0.054, lampZ + dz], [lampX + 0.074 + dx, lampY - 0.06, lampZ + dz], 0.024, 10);
    // A thin box behind each lens closes the lamp face from below.
    cube(bins.table, 0.037, 0.006, 0.037, lampX + 0.074 + dx, lampY - 0.059, lampZ + dz);
  }

  const panelZ = MED_WALL - 0.105;
  cube(bins.paintedFrame, 0.47, 0.243, 0.061, x, y + 2.43, panelZ);
  sign(zone, 0.431, 0.207, (pen, w, h) => bedMonitor(pen, w, h, index + 1),
    { x, y: y + 2.43, z: panelZ - 0.032, ry: PI, ppm: 440, fog: false });
}

function treatmentWall(zone, bins, y) {
  const z = MED_WALL;
  for (const [i, x] of MED_CHAIRS.entries()) {
    place(bins, [x, y, z], PI, (b) => {
      cube(b('pressureShell'), 0.823, 2.55, 0.10, 0, 1.28, 0);
      for (const h of [0.68, 1.78]) {
        cube(b('wornRed'), 0.72, 1.01, 0.022, 0, h, 0.068);
        cube(b('servicePanel'), 0.70, 0.98, 0.025, 0, h, 0.077);
        handhold(b('bareMetal'), [-0.245, h - 0.15, 0.094], [-0.245, h + 0.15, 0.094], [0, 0, 1], 0.026);
      }
    });
    treatmentChair(zone, bins, x, y, LAYOUT.medRecliners.z, i);
  }
  for (const x of [-1.70, -0.82, 0.02, 0.87]) {
    cube(bins.paintedFrame, 0.07, 2.56, 0.105, x, y + 1.28, z - 0.051);
    cube(bins.strip, 0.018, 1.66, 0.016, x, y + 1.18, z - 0.112);
  }

  // Gauge dock, oxygen lines and the spiral tube beside the treatment wall.
  const gx = 1.18;
  const gz = 2.26;
  cube(bins.pressureShell, 0.45, 1.00, 0.14, gx, y + 1.48, gz + 0.05);
  for (let i = 0; i < 3; i += 1) {
    const h = y + 1.29 + i * 0.25;
    for (const dx of [-0.116, 0.114]) {
      cube(bins.paintedFrame, 0.155, 0.147, 0.045, gx + dx, h, gz - 0.038);
      rod(bins.bareMetal, [gx + dx, h, gz - 0.066], [gx + dx, h, gz - 0.077], 0.057, 12);
      sign(zone, 0.102, 0.102, (pen, w, size) => gaugeFace(pen, w, size, i),
        { x: gx + dx, y: h, z: gz - 0.081, ry: PI, ppm: 650, fog: false, transparent: true });
      rod(bins.white, [gx + dx, h - 0.099, gz - 0.060], [gx + dx, h - 0.066, gz - 0.06], 0.028, 8);
    }
  }
  for (const dx of [-0.14, 0.0, 0.14]) {
    pipe(bins.bareMetal, [[gx + dx, y + 1.22, gz - 0.055], [gx + dx, y + 0.76, gz - 0.048],
      [gx + dx + 0.04, y + 0.66, gz - 0.083], [gx + dx, y + 0.56, gz - 0.134]], 0.012, 6);
  }
  const coil = Array.from({ length: 41 }, (_, i) => {
    const angle = i * PI / 2;
    return [1.51 + 0.044 * Math.cos(angle), y + 1.10 + i * 0.018, 2.21 + 0.044 * Math.sin(angle)];
  });
  pipe(bins.white, coil, 0.007, 4);
  pipe(bins.canvas, [[1.54, y + 1.10, 2.21], [1.57, y + 0.71, 2.17], [1.51, y + 0.37, 2.04],
    [1.38, y + 0.27, 1.99], [1.26, y + 0.32, 1.84]], 0.010, 6);
}

function gaugeFace(pen, w, h, index) {
  const r = Math.min(w, h) / 2;
  pen.fillStyle = '#23343C';
  pen.beginPath();
  pen.arc(w / 2, h / 2, r - 1, 0, PI * 2);
  pen.fill();
  for (let i = 0; i < 9; i += 1) {
    const a = PI * (0.2 + i * 0.2);
    pen.strokeStyle = '#B8C6C9';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(w / 2 + r * 0.63 * Math.cos(a), h / 2 + r * 0.63 * Math.sin(a));
    pen.lineTo(w / 2 + r * 0.86 * Math.cos(a), h / 2 + r * 0.86 * Math.sin(a));
    pen.stroke();
  }
  const needle = PI * (1.2 + index * 0.18);
  pen.strokeStyle = '#80C4CF';
  pen.lineWidth = 2;
  pen.beginPath();
  pen.moveTo(w / 2, h / 2);
  pen.lineTo(w / 2 + r * 0.72 * Math.cos(needle), h / 2 + r * 0.72 * Math.sin(needle));
  pen.stroke();
}

function medHatch(zone, bins, y) {
  const x = LAYOUT.ladder.x;
  const z = REBUILD_LAYOUT.medbay.entry.at[2] - 0.20;
  place(bins, [x, y, z], 0, (b) => {
    insetFrame(b('paintedFrame'), 3.14, 2.77, 0.41, 0.13, 0.10, 0.12, true);
    insetFrame(b('bareMetal'), 1.20, 2.29, 0.18, 0.046, 0.124, 0.06, true);
    cube(b('pressureShell'), 0.90, 2.49, 0.096, -1.028, 1.25, 0);
    cube(b('servicePanel'), 0.69, 1.64, 0.032, -1.018, 1.05, 0.06);
    handhold(b('bareMetal'), [-1.13, 1.04, 0.080], [-1.13, 1.38, 0.080], [0, 0, 1], 0.028);
    for (const side of [-1, 1]) {
      cube(b('strip'), 0.026, 1.78, 0.017, side * 1.455, 1.22, 0.102);
      rod(b('strip'), [side * 1.45, 2.13, 0.118], [side * 1.24, 2.39, 0.118], 0.010, 5);
    }
    cube(b('wornRed'), 0.062, 0.021, 0.016, -0.85, 1.81, 0.079);
    cube(b('pressureShell'), 2.70, 0.31, 0.125, 0, 2.42, 0);
    cube(b('strip'), 2.45, 0.017, 0.024, 0, 2.56, 0.118);
    cube(b('wornRed'), 0.40, 0.026, 0.019, 0, 2.38, 0.076);
  });
  sign(zone, 0.13, 0.145, (pen, w, h) => bayPlate(pen, w, h, 'SP-047'),
    { x: x - 1.14, y: y + 1.71, z: z + 0.087, ppm: 650, fog: false });
}

function medicalCabinets(zone, bins, y) {
  // These lockers occupy the footprint of the former side bunk and preserve the pharmacy.
  const px = -2.36;
  place(bins, [px, y, 0], PI / 2, (b) => {
    cube(b('pressureShell'), 2.03, 2.57, 0.61, 0, 1.27, -0.25);
    for (const dx of [-0.66, 0.0, 0.66]) {
      cube(b('paintedFrame'), 0.64, 1.45, 0.045, dx, 0.83, 0.064);
      cube(b('servicePanel'), 0.55, 1.34, 0.021, dx, 0.83, 0.096);
      handhold(b('bareMetal'), [dx + 0.19, 0.90, 0.109], [dx + 0.19, 1.09, 0.109], [0, 0, 1], 0.026);
      cube(b('servicePanel'), 0.62, 0.46, 0.045, dx, 2.29, 0.065);
    }
    cube(b('paintedFrame'), 1.49, 0.68, 0.064, 0.0, 1.78, 0.081);
    cube(b('strip'), 1.46, 0.016, 0.026, 0, 2.09, 0.123);
  });
  sign(zone, 1.40, 0.58, (pen, w, h) => autodocFace(pen, w, h, { read: 0.7 }),
    { x: px + 0.118, y: y + 1.78, z: 0, ry: PI / 2, ppm: 350, fog: false });

  const { x: [cx0], z: [z0, z1] } = LAYOUT.cabinets;
  const wz = (z0 + z1) / 2;
  place(bins, [cx0, y, wz], -PI / 2, (b) => {
    drawerBank(b, z1 - z0, 0.49, 4);
    cube(b('pressureShell'), 2.28, 1.30, 0.19, 0, 1.68, -0.24);
    cube(b('paintedFrame'), 0.88, 0.69, 0.08, -0.45, 1.64, -0.09);
    cube(b('strip'), 1.98, 0.022, 0.067, 0, 2.33, -0.09);
    for (const x of [0.29, 0.54, 0.79]) {
      cube(b('paintedFrame'), 0.19, 0.69, 0.079, x, 1.54, -0.085);
      rod(b('white'), [x, 1.31, -0.031], [x, 1.70, -0.031], 0.046, 10);
      rod(b('bareMetal'), [x, 1.46, -0.02], [x, 1.51, -0.02], 0.057, 10);
      pipe(b('canvas'), [[x, 1.30, -0.02], [x + 0.05, 1.22, 0.0], [x + 0.055, 1.14, -0.012]], 0.008, 6);
    }
  });
  sign(zone, 0.81, 0.62, drugFace, { x: cx0 + 0.047, y: y + 1.64, z: wz - 0.45, ry: -PI / 2, ppm: 330, fog: false });
}

function autodoc(zone, bins, mats, y, x, z) {
  const rail = new THREE.Group();
  rail.position.set(x - 0.34, y, z);
  rail.rotation.y = PI / 2;
  zone.add(rail);
  const head = new THREE.Group();
  head.position.x = SCANNER_FOOT;
  rail.add(head);
  const bandMat = basic('#284550', { fog: false });
  const scanHead = heaps();
  soft(scanHead.white, 0.19, 0.10, 0.13, 0, 1.29, 0.037, 0.03, 3);
  soft(scanHead.paintedFrame, 0.21, 0.07, 0.136, 0, 1.23, 0.075, 0.022);
  soft(scanHead.bareMetal, 0.16, 0.057, 0.33, 0, 1.248, 0.200, 0.018);
  soft(scanHead.servicePanel, 0.19, 0.108, 0.12, 0, 1.22, 0.371, 0.03, 3);
  cube(scanHead.bareMetal, 0.13, 0.024, 0.092, 0, 1.158, 0.371);
  mesh(head, scanHead.white, mats.white);
  mesh(head, scanHead.paintedFrame, mats.paintedFrame);
  mesh(head, scanHead.bareMetal, mats.bareMetal);
  mesh(head, scanHead.servicePanel, mats.servicePanel);
  const line = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.015, 0.022), bandMat);
  line.position.set(0, 1.21, 0.435);
  head.add(line);
  cube(bins.paintedFrame, 0.073, 0.087, 1.28, x - 0.34, y + 1.314, z);
  cube(bins.bareMetal, 0.02, 0.015, 1.23, x - 0.297, y + 1.283, z);
  for (const q of [-0.58, 0.58]) {
    cube(bins.paintedFrame, 0.045, 0.60, 0.062, x - 0.34, y + 1.016, z + q);
  }

  const [ux, uy, uz] = [x - 0.44, y + 1.43, z - 0.47];
  const [uw, uh] = [0.57, 0.38];
  const armZ = uz + 0.12;
  pipe(bins.bareMetal, [[ux - 0.12, y + 0.50, armZ + 0.26], [ux - 0.13, y + 1.21, armZ + 0.10],
    [ux, y + 1.36, armZ]], 0.025, 9);
  soft(bins.paintedFrame, uw + 0.045, uh + 0.045, 0.067, ux, uy, uz + 0.035, 0.02);
  const display = sign(zone, uw, uh, (pen, w, h) => autodocFace(pen, w, h),
    { x: ux, y: uy, z: uz - 0.001, ry: PI, ppm: 520, fog: false });
  const seatDisplay = new THREE.Mesh(display.geometry, display.material);
  seatDisplay.position.set(ux, uy, uz + 0.071);
  zone.add(seatDisplay);
  const traceMap = canvasTex(256, 32, heartbeat);
  traceMap.wrapS = THREE.RepeatWrapping;
  const trace = new THREE.Mesh(new THREE.PlaneGeometry(uw * 0.57, uh * 0.14),
    new THREE.MeshBasicMaterial({ map: traceMap, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
  trace.position.set(ux - uw * 0.155, uy - uh * 0.34, uz - 0.004);
  trace.rotation.y = PI;
  zone.add(trace);
  const seatTrace = new THREE.Mesh(trace.geometry, trace.material);
  seatTrace.position.set(ux + uw * 0.155, uy - uh * 0.34, uz + 0.073);
  zone.add(seatTrace);
  hitBox(zone, 'roci-autodoc-display', uw + 0.04, uh + 0.04, 0.21, ux, uy, uz + 0.032);
  return { head, bandMat, display, trace: traceMap, doneAt: null, key: '' };
}

function medbay(zone, mats, lit) {
  const y = MED;
  const bins = heaps();
  medHatch(zone, bins, y);
  treatmentWall(zone, bins, y);
  medicalCabinets(zone, bins, y);
  const centerX = MED_CHAIRS[1];
  const centerZ = LAYOUT.medRecliners.z;
  const doc = autodoc(zone, bins, mats, y, centerX, centerZ);

  for (const z of [-0.84, 0.59, 1.82]) {
    ceilingStrip(bins, 0.1, y + 2.70, z, 4.37, 0.044);
    for (const x of [-1.57, -0.41, 0.75, 1.91]) {
      cube(bins.pressureShell, 1.12, 0.11, 0.69, x, y + 2.79, z + 0.36);
      cube(bins.grate, 1.04, 0.031, 0.53, x, y + 2.725, z + 0.36, [], true);
    }
  }
  const seat = hitBox(zone, 'roci-autodoc-bed', 0.66, 1.15, 1.22, centerX, y + 0.58, centerZ);
  meshes(zone, bins, lit, 'medbay-mid');
  return { seat, autodoc: doc };
}

///////////////
// Building, working and idling
///////////////

// Light through a moulded diffuser: brightest over its tubes, falling off to its edges.
function diffuser(pen, w, h) {
  const glow = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.72);
  glow.addColorStop(0, '#F4FBF8');
  glow.addColorStop(0.45, '#CFE2E2');
  glow.addColorStop(1, '#7F9FA8');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(40,66,76,0.06)';
  for (let i = 0; i < w; i += 8) {
    pen.fillRect(i, 0, 2, h);
    pen.fillRect(0, i, w, 2);
  }
}

// The rooms' own surfaces: the lit panels, the moulded table (dimly lit from within, as the ship's
// is), the leather of the chairs and benches, and the plants.
let painted = null;
function interiorPaint() {
  if (painted) return painted;
  const table = basic('#D0E8ED', { fog: false });
  table.map = canvasTex(256, 256, diffuser);
  painted = {
    table,
    tabletop: wear(std('#7E98A2', { rough: 0.42, metal: 0, flat: false, emissive: '#7FA6B2', ei: 0.3 }), { ...ROOM, grime: 0.22, mirror: 0.35, set: 'plastic', setScale: 0.7, setStrength: [1.5, 2.5, 1.6] }),
    cushion: wear(std('#3C5159', { rough: 0.7, metal: 0, flat: false }), { ...ROOM, grime: 0.2, mirror: 0.25, set: 'leather', setScale: 0.4, setStrength: [0.5, 3, 2] }),
    leaf: wear(std('#28401F', { rough: 0.7, metal: 0, flat: false, side: THREE.DoubleSide }), { ...ROOM, grime: 0 }),
    paleLeaf: wear(std('#566B34', { rough: 0.7, metal: 0, flat: false, side: THREE.DoubleSide }), { ...ROOM, grime: 0 }),
  };
  return painted;
}

// The big plain walls of these rooms take the enamel set more lightly and at a wider repeat: at the
// ship's strength its few dark spots come round again and again as blots.
function cleaner(material) {
  const copy = material.clone();
  return wear(copy, { ...copy.userData.wearWith, setScale: 0.95, setStrength: [0.5, 1.5, 1.2] });
}

export function build({ zones, parts }) {
  if (!zones?.galley) return {};
  const ship = surfaces();
  const mats = { ...ship, pressureShell: cleaner(ship.pressureShell), servicePanel: cleaner(ship.servicePanel) };
  const shared = lamps();
  const lit = { ...mats, ...interiorPaint(), strip: shared.strip, caution: shared.caution, cyan: shared.cyan };
  const casts = {
    galley: { color: '#B5D7EB', power: 5.8 },
    cabins: { color: '#86BEE7', power: 4.7 },
    medbay: { color: '#EDF4F5', power: 3.1 },
  };
  for (const [name, cast] of Object.entries(casts)) {
    finishSpine(zones[name], mats, shared);
    for (const light of parts?.spine?.lights?.[name] ?? []) {
      light.color.set(cast.color);
      light.intensity = cast.power;
      light.userData.rest.copy(light.color);
      light.userData.power = cast.power;
    }
  }
  for (const [i, light] of (parts?.spine?.lights?.medbay ?? []).entries()) {
    const x = [-1.59, -0.32, 0.94, 0.63][i];
    light.position.set(x, MED + (i === 3 ? 2.31 : 2.11), i === 3 ? -0.89 : LAYOUT.medRecliners.z + 0.1);
    light.distance = i === 3 ? 4.6 : 3.8;
    light.decay = 2;
  }
  const hatchLight = parts?.spine?.lights?.medbay?.[3];
  if (hatchLight) {
    hatchLight.position.set(0.75, MED + 1.94, -0.35);
    hatchLight.userData.rest.set('#D7F3F4');
    hatchLight.userData.power = 7;
  }
  const made = { galley: galley(zones.galley, lit), cabins: cabins(zones.cabins, mats, lit), medbay: medbay(zones.medbay, mats, lit) };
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
  const cx = c.cup.position.x;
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

// The autodoc running a scan, at p of it: the band lamp lights, the carriage runs along its rail from
// the foot of the chair to the head and back, the scan line follows it down the outline on the
// display, the vitals draw as they are read, and it settles on SCAN COMPLETE / NO TRAUMA.
function scan(p, own) {
  const a = own?.autodoc;
  if (!a) return;
  const along = ease(0.1, 0.5, p) - ease(0.55, 0.92, p);
  a.head.position.x = SCANNER_FOOT + (SCANNER_HEAD - SCANNER_FOOT) * along;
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
    id: 'galley-comms',
    part: 'roci-galley-comms',
    kind: 'screen',
    label: 'Communications: switch between live feed and ShipNet',
    move: (p, own, state) => {
      if (p < 1 || !own?.comms) return;
      own.comms.userData.news = state.on;
      redraw(own.comms, state.on ? newsFace : commsFace);
    },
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
    seat: MED_SEAT,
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
  if (drive.zone === 'galley' && !own.comms.userData.news && t >= own.comms.userData.relayAt) {
    redraw(own.comms, (pen, w, h) => commsFace(pen, w, h, t));
    own.comms.userData.relayAt = t + 0.28;
  }
  const a = own.autodoc;
  a.trace.offset.x = (t * 0.4) % 1;
  if (a.doneAt !== null && t - a.doneAt > 12) {
    a.doneAt = null;
    a.key = '';
    a.bandMat.color.set('#284550');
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
