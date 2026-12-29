// The crew deck: its corridor and cabins. The spine
// owns the pressure shell, deck plates, ladder and lift. Here the room fittings, their
// lighting and the controls are built into the corresponding zones from plan.js.
import { THREE, basic, std, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { wear, roundedBox } from '../../../storyboard/shipkit.js';
import { surfaces, lamps, bin, cube, rod, pipe, quad, plate, mesh, meshes, hitBox, handhold, grating, screenFrame, FACE, SCREEN as INK, LAMPS, hash } from './kit.js';
import { AREAS as ALL, DOORWAYS as WAYS, DECKS, HEADROOM, LAYOUT, REBUILD_LAYOUT, BUNK, wall } from './plan.js';
import { SECONDS as BURN, stage } from './burn.js';

export const AREAS = ALL.mid;
export const DOORWAYS = WAYS.mid;

const PI = Math.PI;
const CREW = DECKS.cabins;
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const { holden: HO, kamal: KA, burton: BU, head: HD, bunk: BK } = LAYOUT;
const DOOR_HIGH = 2.2;                              // a cabin doorway's height
const SLIDE = 0.8;                                  // how far a cabin door slides open
const WALL = 0.1;                                   // a cabin wall's thickness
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

// The same rounded profile serves the mattresses, cushions and punched steel rims.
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
// Building, working and idling
///////////////

// The big plain walls of these rooms take the enamel set more lightly and at a wider repeat: at the
// ship's strength its few dark spots come round again and again as blots.
function cleaner(material) {
  const copy = material.clone();
  return wear(copy, { ...copy.userData.wearWith, setScale: 0.95, setStrength: [0.5, 1.5, 1.2] });
}

// How this file's own surfaces are worn: in the ship's fill, with the ship's grime.
const ROOM = { ship: 'rocinante', room: 'room', ahead: 0, dirt: '#2A2622', bare: '#8C949A', scale: 1.3, chips: 0, relief: 0.15, spread: 0.2, contrast: 1 };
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

export function build({ zones, parts }) {
  if (!zones?.cabins) return {};
  const ship = surfaces();
  const mats = { ...ship, pressureShell: cleaner(ship.pressureShell), servicePanel: cleaner(ship.servicePanel) };
  const shared = lamps();
  const lit = { ...mats, ...interiorPaint(), strip: shared.strip, caution: shared.caution, cyan: shared.cyan };
  const casts = {
    cabins: { color: '#86BEE7', power: 4.7 },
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
  const made = cabins(zones.cabins, mats, lit);
  return {
    ...made,
    seats: { cabins: made.seat },
    now: 0,
    last: 0,
    burnAt: null,
  };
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
];

// Every frame: the bunk's straps come across while it is lain on and go back up after; its pad
// squashes under the drive's push, and its juice lamp turns amber once the drive is lit.
export function idle(t, own, drive = {}) {
  if (!own?.bunk) return;
  const dt = Math.min(0.1, Math.max(0, t - (own.last ?? t)));
  own.last = t;
  own.now = t;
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
