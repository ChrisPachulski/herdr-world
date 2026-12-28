// The Medical Bay (37–43): three recessed berths, the care arm on its ceiling rail, the
// padded aft pressure hatch, and the ladder up to the lab and down to observation.
import { THREE, std, basic, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { relief, roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { COLOURS, surfaces, bin, mesh, meshes, quad, block, cube, rod, pipe, plate, room, roundHole, wall, floorRing, hitBox, lamp, circle, tiled, pillows, titled, overlay, unit, hash, MONO, SCREEN } from './kit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, DECKS, CEILING, BOXES, HATCH, BED, LADDER, REFERENCE_OPENINGS } from './plan.js';

export const AREAS = PLAN_AREAS.dorm;
export const DOORWAYS = PLAN_DOORWAYS.dorm;

const PI = Math.PI;
const TAU = PI * 2;
const Y = DECKS.dorm;
const TOP = CEILING.dorm;
const B = BOXES.dorm;
const X0 = B.x[0];
const G = LAYOUT.berths[1];
const TRUSS = { x: [-0.84, -0.46], y: [15.41, LAYOUT.arm.y], z: [B.z[0] + 0.12, 0.54] };
const SHOW = { y: 15.11, w: 0.32, h: 0.17 };
const SIDES = 48;
const H = [HATCH.x, HATCH.z];
const NIGHT = new THREE.Color('#E6A45D');
const ENTRY = { x: -0.36, y: Y + 1.21, z: B.z[1], r: REFERENCE_OPENINGS.medicalApproach.radius };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

///////////////
// The bay's own surfaces
///////////////

// The padded floor (37): tufted pillows 0.3 by 0.15 m, as deep as the walls' quilting.
function padding(pen, w, h) {
  pillows(pen, w, h, 4, [222, 221, 215]);
}

// The faces of the bay, painted plates and screens, all drawn once on one canvas: [x, y, w, h] in its pixels.
const ATLAS = [1024, 512];
const AT = {
  unit: [512, 0, 256, 192],                         // the robot's unit: its lamps
  console: [768, 0, 256, 128],                      // a bed's head console
  yao: [768, 128, 256, 160],                        // the berth displays of the two who died
  ilyukhina: [512, 192, 256, 160],
  plaque: [512, 352, 192, 64],                      // the wheel hatch's plate
  panel: [768, 288, 256, 160],                      // the small panel by the wheel hatch
};

// The robot's unit (39): white, two columns of round lamps, a small screen, a red label.
function unitFace(pen, w, h) {
  pen.fillStyle = '#E4E3DD';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#A6A8A6';
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
  const ink = ['#7DFF9E', '#FFB627', '#F4F8FF', '#7DFF9E', '#FF6A4A', '#F4F8FF', '#FFB627', '#7CCBFF'];
  for (let i = 0; i < 8; i += 1) {
    const [x, y] = [w * (0.14 + (i % 2) * 0.17), h * (0.2 + Math.floor(i / 2) * 0.2)];
    pen.fillStyle = '#3B4045';
    pen.beginPath();
    pen.arc(x, y, h * 0.075, 0, TAU);
    pen.fill();
    pen.fillStyle = ink[i];
    pen.beginPath();
    pen.arc(x, y, h * 0.052, 0, TAU);
    pen.fill();
  }
  pen.fillStyle = SCREEN.glass;
  pen.fillRect(w * 0.48, h * 0.12, w * 0.44, h * 0.36);
  text(pen, 'MED 1', w * 0.52, h * 0.25, { font: fitFont(pen, 'MED 1', w * 0.36, Math.round(h * 0.1), MONO, 600), color: SCREEN.green, base: 'middle' });
  text(pen, 'READY', w * 0.52, h * 0.39, { font: fitFont(pen, 'READY', w * 0.36, Math.round(h * 0.09), MONO, 600), color: SCREEN.amber, base: 'middle' });
  pen.fillStyle = '#C3332A';
  pen.fillRect(w * 0.5, h * 0.62, w * 0.4, h * 0.22);
  text(pen, 'MED-2', w * 0.7, h * 0.73, { font: fitFont(pen, 'MED-2', w * 0.34, Math.round(h * 0.13), MONO, 700), color: '#F4F2EC', align: 'center', base: 'middle' });
}

// A bed's head console (39, 40): white, a column of lit keys, a label with the stripe, a knob and a
// red sticker.
function consoleFace(pen, w, h) {
  pen.fillStyle = '#E2E1DB';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#9EA19F';
  pen.lineWidth = 3;
  pen.strokeRect(2, 2, w - 4, h - 4);
  const keys = ['#F4F8FF', '#FFB627', '#7DFF9E', '#F4F8FF'];
  keys.forEach((ink, i) => {
    pen.fillStyle = '#3B4045';
    pen.fillRect(w * 0.06, h * (0.1 + i * 0.21), w * 0.1, h * 0.16);
    pen.fillStyle = ink;
    pen.fillRect(w * 0.075, h * (0.13 + i * 0.21), w * 0.07, h * 0.1);
  });
  pen.fillStyle = '#F6F5F0';
  pen.fillRect(w * 0.24, h * 0.18, w * 0.42, h * 0.5);
  pen.fillStyle = '#2F6FA8';
  pen.fillRect(w * 0.27, h * 0.24, w * 0.12, h * 0.1);
  pen.fillStyle = '#C3332A';
  pen.fillRect(w * 0.39, h * 0.24, w * 0.12, h * 0.1);
  text(pen, 'BERTH UNIT', w * 0.27, h * 0.52, { font: fitFont(pen, 'BERTH UNIT', w * 0.36, Math.round(h * 0.14), MONO, 600), color: '#3A3E42', base: 'middle' });
  pen.fillStyle = '#2A2D31';
  pen.beginPath();
  pen.arc(w * 0.8, h * 0.36, h * 0.15, 0, TAU);
  pen.fill();
  pen.fillStyle = '#FF6A4A';
  pen.beginPath();
  pen.arc(w * 0.8, h * 0.36, h * 0.05, 0, TAU);
  pen.fill();
  pen.fillStyle = '#C3332A';
  pen.fillRect(w * 0.72, h * 0.66, w * 0.18, h * 0.2);
}

// The display over the berth of one who died: the name, a flat trace, NO VITAL SIGNS in red.
const deadFace = (name) => (pen, w, h) => {
  titled(pen, w, h, name, SCREEN.dim);
  pen.strokeStyle = SCREEN.red;
  pen.lineWidth = Math.max(2, h * 0.02);
  pen.beginPath();
  pen.moveTo(w * 0.06, h * 0.5);
  pen.lineTo(w * 0.94, h * 0.5);
  pen.stroke();
  text(pen, 'NO VITAL SIGNS', w * 0.06, h * 0.8, { font: fitFont(pen, 'NO VITAL SIGNS', w * 0.88, Math.round(h * 0.13), MONO, 600), color: SCREEN.red, base: 'middle' });
};

// The wheel hatch's plate, MD-479 (37).
function plaqueFace(pen, w, h) {
  pen.fillStyle = '#B9BDBF';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#6C7175';
  pen.lineWidth = 3;
  pen.strokeRect(2, 2, w - 4, h - 4);
  text(pen, 'MD-479', w / 2, h * 0.55, { font: fitFont(pen, 'MD-479', w * 0.8, Math.round(h * 0.6), MONO, 700), color: '#25282B', align: 'center', base: 'middle' });
}

// The small panel beside the wheel hatch (37): a dark screen of green bars in a white frame.
function panelFace(pen, w, h) {
  pen.fillStyle = '#E2E1DB';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = SCREEN.glass;
  pen.fillRect(w * 0.1, h * 0.1, w * 0.8, h * 0.55);
  for (let i = 0; i < 6; i += 1) {
    const tall = h * 0.4 * (0.3 + 0.7 * hash(i + 40));
    pen.fillStyle = i === 4 ? SCREEN.amber : SCREEN.green;
    pen.fillRect(w * (0.16 + i * 0.12), h * 0.6 - tall, w * 0.07, tall);
  }
  pen.fillStyle = '#2F6FA8';
  pen.fillRect(w * 0.1, h * 0.74, w * 0.36, h * 0.14);
  pen.fillStyle = '#3B4045';
  pen.fillRect(w * 0.56, h * 0.74, w * 0.34, h * 0.14);
}

// Grace's monitor, over his berth: his vitals, and the computer's coma check when it is worked. `word`
// is 'live' (watching), 'ask' (the check put to him) or 'pass' (answered).
function comaFace(pen, w, h, word) {
  titled(pen, w, h, 'GRACE, R.  BERTH 2', SCREEN.green);
  pen.strokeStyle = SCREEN.green;
  pen.lineWidth = Math.max(2, h * 0.018);
  pen.beginPath();
  const beat = [0, 0, 0.05, -0.08, 0.5, -0.3, 0.06, 0, 0.1, 0];
  for (let i = 0; i <= 40; i += 1) {
    const x = w * (0.06 + (i / 40) * 0.88);
    const y = h * (0.42 - 0.13 * beat[i % beat.length]);
    if (i) pen.lineTo(x, y);
    else pen.moveTo(x, y);
  }
  pen.stroke();
  text(pen, 'HR 61   SPO2 97   T 36.4', w * 0.06, h * 0.64, { font: fitFont(pen, 'HR 61   SPO2 97   T 36.4', w * 0.88, Math.round(h * 0.1), MONO, 600), color: SCREEN.green, base: 'middle' });
  const line = { ask: ['WAKE CHECK: 2 + 2 = ?', SCREEN.amber], pass: ['RESPONSE: 4   CORRECT', SCREEN.green] }[word] ?? ['COMA: MONITORING', SCREEN.dim];
  text(pen, line[0], w * 0.06, h * 0.84, { font: fitFont(pen, line[0], w * 0.88, Math.round(h * 0.12), MONO, 700), color: line[1], base: 'middle' });
}

// What of the atlas's painted plates shines: the lamps, keys and small screens, as circles [x, y, r] and
// rectangles [x, y, w, h] in its pixels. The paint round them is lit by the room like any other.
function litParts() {
  const [ux, uy, uw, uh] = AT.unit;
  const [cx, cy, cw, ch] = AT.console;
  const [px, py, pw, ph] = AT.panel;
  return [
    ...Array.from({ length: 8 }, (_, i) => [ux + uw * (0.14 + (i % 2) * 0.17), uy + uh * (0.2 + Math.floor(i / 2) * 0.2), uh * 0.052]),
    [ux + uw * 0.48, uy + uh * 0.12, uw * 0.44, uh * 0.36],
    ...Array.from({ length: 4 }, (_, i) => [cx + cw * 0.075, cy + ch * (0.13 + i * 0.21), cw * 0.07, ch * 0.1]),
    [cx + cw * 0.8, cy + ch * 0.36, ch * 0.05],
    [px + pw * 0.1, py + ph * 0.1, pw * 0.8, ph * 0.55],
  ];
}

// How the bay's stuffs are used and what each is made of (storyboard/wear): a photographed set laid over
// the colour it has. A sick bay a few years out: clean, handled, never grimy.
const USED = { ship: 'hailmary', ahead: 0, room: 'room', grime: 0.18, spread: 0.06, chips: 0, relief: 0.12, dirt: '#2C2824', fill: 1.3 };
const ENAMEL = { set: 'plastic', setScale: 0.6, setStrength: [1.2, 2.8, 2], mirror: 0.25 };
const BRUSHED = { set: 'metal', setScale: 0.35, setStrength: [1.5, 2, 1.4], mirror: 0.55 };
const HIDE = { set: 'leather', setScale: 0.4, setStrength: [0.8, 4, 1.8], mirror: 0.15, fill: 1.8 };
const CANVAS = { set: 'canvas', setScale: 0.22, setStrength: [0.7, 1.8, 0.7] };
const CLOTH = { set: 'suede', setScale: 0.35, setStrength: [0.9, 2.4, 0.8] };

// The material worn so; `deep` presses the drawing on its map into it, seams sunk and pillows raised.
function worn(material, how, deep = 0) {
  material.flatShading = false;
  const bump = deep ? relief(material.map?.image, { strength: deep, wrap: true }) : null;
  if (bump) {
    bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
    bump.repeat.copy(material.map.repeat);
    material.normalMap = bump;
  }
  return wear(material, { ...USED, ...how });
}

// The bay's own materials, made once: the padded floor, the atlas of faces, the paint, cloth and metal.
let made = null;
function local() {
  if (made) return made;
  const atlas = canvasTex(ATLAS[0], ATLAS[1], (pen) => {
    for (const [key, draw] of [['unit', unitFace], ['console', consoleFace], ['yao', deadFace('YAO')], ['ilyukhina', deadFace('ILYUKHINA')], ['plaque', plaqueFace], ['panel', panelFace]]) {
      const [x, y, w, h] = AT[key];
      pen.save();
      pen.translate(x, y);
      pen.beginPath();
      pen.rect(0, 0, w, h);
      pen.clip();
      draw(pen, w, h);
      pen.restore();
    }
  });
  const shining = canvasTex(ATLAS[0], ATLAS[1], (pen, w, h) => {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, w, h);
    pen.beginPath();
    for (const part of litParts()) {
      pen.moveTo(part[0] + (part.length === 3 ? part[2] : 0), part[1]);
      if (part.length === 3) pen.arc(...part, 0, TAU);
      else pen.rect(...part);
    }
    pen.clip();
    pen.drawImage(atlas.image, 0, 0);
  });
  made = {
    white: worn(std('#DAD8CC', { rough: 0.72 }), ENAMEL),
    porcelain: worn(std('#C4C7BB', { rough: 0.62 }), ENAMEL),
    gasket: worn(std('#292F30', { rough: 0.74 }), { ...HIDE, setScale: 0.25, fill: 3 }),
    liner: worn(Object.assign(std('#A5A49D', { rough: 0.92 }), {
      map: tiled(256, 256, (pen, w, h) => pillows(pen, w, h, 4, [214, 211, 196]), [0.72, 0.82]),
    }), CANVAS, 4),
    leaf: worn(std('#77736A', { rough: 0.8 }), { ...HIDE, setScale: 0.5, fill: 1.3 }),  // the wheel hatch's stuffed skin
    gold: worn(std('#A87943', { rough: 0.5, metal: 0.32 }), { set: 'foil', setScale: 0.7, setStrength: [0.5, 0.8, 0.6], mirror: 0.6 }),
    cuff: worn(std('#BFA981', { rough: 0.45, metal: 0.24 }), BRUSHED),
    flange: worn(std('#777B76', { rough: 0.55, metal: 0.38 }), BRUSHED),
    cushion: worn(std('#514D44', { rough: 0.75 }), { ...HIDE, setStrength: [1, 6, 2.6], fill: 2.6, tint: '#FFE9CE' }),
    linen: worn(std('#B8B3A5', { rough: 0.91 }), CANVAS),
    blanket: worn(std(COLOURS.red, { rough: 0.92 }), CLOTH),
    webbing: worn(Object.assign(std('#5C91AD', { rough: 0.88 }), {
      map: canvasTex(64, 256, (pen, w, h) => {
        pen.fillStyle = '#B2CCD6';
        pen.fillRect(0, 0, w, h);
        pen.fillStyle = '#546776';
        for (let y = 0; y < h; y += 4) pen.fillRect(0, y, w, 1);
        pen.fillRect(3, 0, 3, h);
        pen.fillRect(w - 6, 0, 3, h);
      }),
    }), { ...CANVAS, setScale: 0.12, setStrength: [0.3, 1.8, 0.7], fill: 5, tint: '#C4E2FF' }),
    lens: new THREE.MeshBasicMaterial({ color: '#D1C6FF' }),
    pad: worn(Object.assign(std('#FFFFFF', { rough: 0.8 }), { map: tiled(256, 128, padding, [1.2, 0.6]) }), { ...HIDE, setStrength: [0.7, 2.4, 1.4], fill: 1.2, grime: 0.3 }, 4),
    plates: worn(Object.assign(std('#FFFFFF', { rough: 0.6, emissive: '#FFFFFF', ei: 0.7 }), { map: atlas, emissiveMap: shining }), ENAMEL),
    faces: new THREE.MeshBasicMaterial({ map: atlas, toneMapped: false }),
  };
  return made;
}

///////////////
// Shapes the bay is built of
///////////////

// What `draw` puts in heaps, each reached through `to(heap)`, with the light rolling over every edge that
// turns less than `crease`, from one material's part to the next.
function eased(crease, draw) {
  const heaps = new Map();
  draw((into) => heaps.get(into) ?? heaps.set(into, bin()).get(into));
  const loose = new THREE.BufferGeometry();
  loose.setAttribute('position', new THREE.Float32BufferAttribute([...heaps.values()].flatMap((heap) => heap.position), 3));
  const normals = smoothed(loose, crease).attributes.normal.array;
  let at = 0;
  for (const [into, { position, uv }] of heaps) {
    for (const value of position) into.position.push(value);
    for (const value of uv) into.uv.push(value);
    for (let i = 0; i < position.length; i += 1) into.normal.push(normals[at + i]);
    at += position.length;
  }
}

// A box about c, its first two axes along `u` and `v`, its edges and corners rounded to `radius`.
function rounded(into, c, [u, v], size, radius, steps = 2) {
  const w = cross(u, v);
  const { position, normal } = roundedBox(...size, radius, steps).attributes;
  const turn = (from, i) => add(add(u.map((x) => x * from.getX(i)), v, from.getY(i)), w, from.getZ(i));
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(...add(c, turn(position, i)));
    into.normal.push(...turn(normal, i));
    into.uv.push(0, 0);
  }
}

// A moulded or stuffed pad about c, `w` along `u`, `d` along `v` and `h` thick: its outline's corners
// rounded to `corner`, its rim rolled over `roll`, its middle standing `crown` over the rim, and its
// underside rolled too when `under`.
function pad(into, c, [u, v], [w, d, h], { corner, roll, crown = 0, under = false, turns = 4 }) {
  const n = cross(u, v);
  const outline = ([inset, height]) => {
    const [a, b] = [w / 2 - inset, d / 2 - inset];
    const r = Math.min(Math.max(corner - inset, 0.003), a, b);
    return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([i, j], q) => Array.from({ length: turns + 1 }, (_, k) => {
      const t = (q + k / turns) * (PI / 2);
      return add(add(add(c, u, i * (a - r) + r * Math.cos(t)), v, j * (b - r) + r * Math.sin(t)), n, height);
    }));
  };
  const top = h / 2 - crown;
  const levels = under ? [[roll * 0.6, -h / 2], [roll * 0.18, -h / 2 + roll * 0.25], [0, -h / 2 + roll * 0.7]] : [[0, -h / 2]];
  for (const t of [0, PI / 6, PI / 3, PI / 2]) levels.push([roll * (1 - Math.cos(t)), top - roll * (1 - Math.sin(t))]);
  if (crown) for (const k of [0.25, 0.6]) levels.push([roll + (Math.min(w, d) / 2 - roll) * k, top + crown * (1 - (1 - k) ** 2)]);
  const rings = levels.map(outline);
  eased(0.9, (to) => {
    const heap = to(into);
    const count = rings[0].length;
    for (let k = 1; k < rings.length; k += 1) {
      const [rise, lean] = [levels[k][1] - levels[k - 1][1], levels[k][0] - levels[k - 1][0]];
      for (let i = 0; i < count; i += 1) {
        const j = (i + 1) % count;
        const out = unit(cross(sub(rings[0][j], rings[0][i]), n));
        quad(heap, [rings[k - 1][i], rings[k - 1][j], rings[k][j], rings[k][i]], add(out.map((x) => x * rise), n, lean));
      }
    }
    const last = rings.at(-1);
    const middle = add(c, n, h / 2);
    for (let i = 0; i < count; i += 1) {
      const j = (i + 1) % count;
      quad(heap, [last[i], last[j], middle, middle], n);
    }
  });
}

// A picture from the atlas, `w` by `h` about c, its right and up along `right` and `up`, from the
// atlas rectangle `at`.
function face(into, c, right, up, w, h, at) {
  const [x, y, pw, ph] = at;
  const [u0, u1, v0, v1] = [x / ATLAS[0], (x + pw) / ATLAS[0], 1 - (y + ph) / ATLAS[1], 1 - y / ATLAS[1]];
  const corner = (i, j) => add(add(c, right, (i * w) / 2), up, (j * h) / 2);
  quad(into, [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], cross(right, up), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

// A square-sectioned beam from a to b, `w` across (toward `across`) and `d` deep.
function beam(into, a, b, w, d, across = [1, 0, 0], skip = []) {
  const along = unit(sub(b, a));
  const side = unit(cross(along, across));
  const over = cross(side, along);
  const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const long = Math.hypot(...sub(b, a));
  // A limb thick enough to show it is rounded further than a kit box is.
  if (Math.min(w, d) >= 0.05) rounded(into, c, [over, along], [w, long, d], Math.min(w, d) * 0.32);
  else block(into, c, [over, along, side], [w / 2, long / 2, d / 2], skip);
}

// The two directions across `n`.
function across(n) {
  const u = unit(cross(n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  return [u, cross(n, u)];
}

// A flat ring round c, from r0 to r1, in the plane across `n`, facing `n`.
function ring(into, c, n, r0, r1, sides = 28) {
  const [u, v] = across(n);
  const p = (r, k) => add(add(c, u, r * Math.cos((k / sides) * TAU)), v, r * Math.sin((k / sides) * TAU));
  for (let i = 0; i < sides; i += 1) quad(into, [p(r0, i), p(r1, i), p(r1, i + 1), p(r0, i + 1)], n);
}

// A band of radius r round the line from a to b, facing in toward it or out from it.
function band(into, a, b, r, { inward = true, sides = 28 } = {}) {
  const [u, v] = across(unit(sub(b, a)));
  const dir = (k) => add(u.map((x) => x * Math.cos((k / sides) * TAU)), v, Math.sin((k / sides) * TAU));
  eased(0.5, (to) => {
    for (let i = 0; i < sides; i += 1) {
      const mid = dir(i + 0.5);
      const [s0, s1] = [(i / sides) * TAU * r, ((i + 1) / sides) * TAU * r];
      quad(to(into), [add(a, dir(i), r), add(a, dir(i + 1), r), add(b, dir(i + 1), r), add(b, dir(i), r)], inward ? mid.map((x) => -x) : mid, [[s0, 0], [s1, 0], [s1, 1], [s0, 1]]);
    }
  });
}

// A round disc of radius r round c, facing `n`, its picture laid a metre to a metre.
function disc(into, c, n, r, sides = 28) {
  const [u, v] = across(n);
  const p = (k) => add(add(c, u, r * Math.cos((k / sides) * TAU)), v, r * Math.sin((k / sides) * TAU));
  const pic = (k) => [r * Math.cos((k / sides) * TAU), r * Math.sin((k / sides) * TAU)];
  for (let i = 0; i < sides; i += 1) {
    into.position.push(...c, ...p(i), ...p(i + 1));
    into.normal.push(...n, ...n, ...n);
    into.uv.push(0, 0, ...pic(i), ...pic(i + 1));
  }
}

// A continuous turned profile, from the outside edge toward the bore. The offsets are
// measured along the face normal. Each corner between two bands is rolled, so the light
// runs over the lip from one to the next.
function collar(c, n, profile, sides = SIDES) {
  const [u, v] = across(n);
  const at = (r, h, a) => add(add(add(c, n, h), u, r * Math.cos(a)), v, r * Math.sin(a));
  const run = [profile[0]];
  for (let f = 1; f < profile.length; f += 1) {
    const [r, h, into] = profile[f];
    if (f === profile.length - 1) {
      run.push(profile[f]);
      continue;
    }
    const toward = ([r1, h1]) => {
      const k = Math.min(0.3, 0.008 / (Math.hypot(r1 - r, h1 - h) || 1));
      return [r + (r1 - r) * k, h + (h1 - h) * k, into];
    };
    run.push(toward(profile[f - 1]), toward(profile[f + 1]));
  }
  eased(1, (to) => {
    for (let f = 1; f < run.length; f += 1) {
      const [r0, h0] = run[f - 1];
      const [r1, h1, into] = run[f];
      if (!into) continue;
      for (let i = 0; i < sides; i += 1) {
        const [a, b] = [(i / sides) * TAU, ((i + 1) / sides) * TAU];
        const mid = (a + b) / 2;
        const radial = add(u.map((x) => x * Math.cos(mid)), v, Math.sin(mid));
        const normal = add(n.map((x) => x * (r0 - r1)), radial, h1 - h0);
        quad(to(into), [at(r0, h0, a), at(r0, h0, b), at(r1, h1, b), at(r1, h1, a)], normal,
          [[a * r0, h0], [b * r0, h0], [b * r1, h1], [a * r1, h1]]);
      }
    }
  });
}

// The deep berth has a padded outer lip, a dark pressure seal and an independent ribbed liner.
function berth(into, z) {
  const { y, r, deep } = LAYOUT.berth;
  const c = [X0, y, z];
  const n = [1, 0, 0];
  collar(c, n, [
    [r + 0.064, 0.016], [r + 0.09, 0.042, into.flange], [r + 0.084, 0.085, into.porcelain],
    [r + 0.061, 0.119, into.white], [r + 0.014, 0.125, into.porcelain],
    [r - 0.018, 0.096, into.porcelain], [r - 0.026, 0.032, into.gasket],
    [r - 0.013, -0.15, into.flange],
  ]);
  const front = [X0 - 0.15, y, z];
  const back = [X0 - deep, y, z];
  band(into.liner, front, back, r - 0.013, { sides: SIDES });
  for (const x of [-0.34, -0.78, -1.29, -1.79]) {
    collar([X0 + x, y, z], n, [
      [r - 0.012, 0.023], [r - 0.035, 0.015, into.flange],
      [r - 0.012, -0.023, into.gasket],
    ]);
  }
  disc(into.liner, back, n, r - 0.014, 32);
  for (const sz of [-1, 1]) for (const sy of [-1, 1]) {
    const a = 0.63;
    const q = [X0 + 0.128, y + sy * (r + 0.034) * Math.sin(a), z + sz * (r + 0.034) * Math.cos(a)];
    disc(into.flange, q, n, 0.011, 14);
  }
  for (const sz of [-1, 1]) {
    const j = z + sz * 0.68;
    cube(into.flange, 0.045, 0.09, 0.03, X0 + 0.087, y + 0.21, j);
    cube(into.porcelain, 0.056, 0.055, 0.022, X0 + 0.092, y + 0.208, j);
  }
}

// Stuffed, upholstered pads on a stepped bed chassis: rolled at the rim, fuller toward the
// middle. The sleeves project independently below the fascia, exposing the telescoping
// runners and the braced crossmember.
function mattress(into, center, [w, h, d], stuffing) {
  pad(into, center, [[0, 0, 1], [1, 0, 0]], [d, w, h], { under: true, ...stuffing });
}

function bed(into, faces, z, xOut, extended) {
  const { wide, long, top } = LAYOUT.bed;
  const x0 = xOut - long;
  const cx = (x0 + xOut) / 2;
  cube(into.flange, long - 0.1, 0.10, wide - 0.04, cx - 0.045, top - 0.17, z);
  rounded(into.white, [cx - 0.04, top - 0.10, z], [[1, 0, 0], [0, 1, 0]], [long - 0.08, 0.12, wide], 0.03);
  mattress(into.cushion, [cx - 0.06, top + 0.004, z], [long - 0.21, 0.13, wide - 0.13], { corner: 0.09, roll: 0.042, crown: 0.012 });
  mattress(into.blanket, [xOut - 0.40, top + 0.065, z], [0.45, 0.075, wide - 0.146], { corner: 0.05, roll: 0.026, crown: 0.006 });
  mattress(into.linen, [xOut - 0.50, top + 0.121, z], [0.34, 0.095, wide - 0.225], { corner: 0.085, roll: 0.042, crown: 0.022, turns: 5 });
  for (const s of [-1, 1]) {
    const edge = z + s * (wide * 0.5 - 0.024);
    rod(into.flange, [x0 + 0.17, top + 0.035, edge], [xOut - 0.13, top + 0.035, edge], 0.025, 8);
    cube(into.gasket, long - 0.31, 0.042, 0.008, cx - 0.043, top - 0.13, z + s * (wide / 2 + 0.002));
    for (let k = 0; k < 5; k += 1) {
      const x = x0 + 0.26 + k * 0.32;
      cube(into.flange, 0.077, 0.022, 0.012, x, top - 0.13, z + s * (wide / 2 + 0.005));
    }
    const runner = z + s * 0.247;
    cube(into.gasket, long - 0.18, 0.07, 0.104, cx - 0.09, top - 0.261, runner);
    cube(into.flange, long - 0.15, 0.035, 0.055, cx - 0.08, top - 0.276, runner);
    beam(into.white, [xOut - 0.22, top - 0.17, runner], [xOut - 0.48, top - 0.34, runner], 0.10, 0.075, [0, 0, 1]);
    beam(into.flange, [xOut - 0.15, top - 0.20, runner], [xOut - 0.40, top - 0.31, runner], 0.034, 0.028, [0, 0, 1]);
    if (extended) {
      cable(into.gasket, [[xOut - 0.18, top - 0.14, edge], [xOut - 0.14, top - 0.26, edge],
        [xOut - 0.32, top - 0.38, edge], [xOut - 0.52, top - 0.30, runner]], 0.013);
    }
  }
  cube(into.flange, 0.06, 0.047, wide - 0.08, xOut - 0.42, top - 0.325, z);
  cube(into.gasket, 0.055, 0.23, wide + 0.012, xOut - 0.045, top - 0.076, z);
  cube(into.white, 0.038, 0.194, wide, xOut - 0.019, top - 0.066, z);
  face(faces, [xOut + 0.002, top - 0.065, z], [0, 0, -1], [0, 1, 0], wide - 0.045, 0.163, AT.console);
}

// A slack cable along a run of points, curving through them.
function cable(into, points, radius) {
  const run = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  pipe(into, run.getPoints((points.length - 1) * 5).map((p) => p.toArray()), radius);
}

function pin(into, c, axis, r, half) {
  const a = add(c, axis, half);
  const b = add(c, axis, -half);
  rod(into.porcelain, a, b, r, 28);
  for (const s of [-1, 1]) {
    const n = axis.map((v) => v * s);
    const end = add(c, n, half);
    disc(into.flange, end, n, r, 28);
    ring(into.gasket, add(end, n, 0.002), n, r * 0.61, r * 0.74, 24);
    disc(into.porcelain, add(end, n, 0.005), n, r * 0.42, 24);
  }
}

// The care arm hangs clear of the bed eye from an offset carriage. The main actuator
// and four-finger tool have separate links, with a cable loop down to the wrist.
function careArm(zone, materials) {
  const into = Object.fromEntries(['white', 'porcelain', 'flange', 'gasket', 'red', 'blue', 'lens'].map((id) => [id, bin()]));
  const x = (TRUSS.x[0] + TRUSS.x[1]) / 2;
  const z = G.z + 0.09;
  const rail = G.z + LAYOUT.bed.wide / 2 - 0.024;
  const joint = [0, 0, 1];
  const S = [x + 0.01, 14.98, z];
  const E = [x + 0.15, 14.59, z + 0.10];
  const W = [x + 0.26, 14.36, z - 0.02];
  const H = [x + 0.47, LAYOUT.bed.top + 0.49, rail + 0.20];
  cube(into.flange, 0.39, 0.06, 0.40, x, TRUSS.y[0] - 0.035, z);
  pin(into, [x, 15.28, z], [0, 1, 0], 0.18, 0.09);
  pin(into, [x, 15.14, z], joint, 0.13, 0.126);
  cube(into.gasket, 0.226, 0.042, 0.23, x, 15.067, z);
  pin(into, S, joint, 0.135, 0.138);
  for (const s of [-1, 1]) {
    const offset = [0, 0, s * 0.121];
    beam(into.porcelain, add(S, offset), add(E, offset), 0.18, 0.063);
    beam(into.white, add(S, [0.048, 0, s * 0.155]), add(E, [0.054, 0, s * 0.144]), 0.05, 0.027);
  }
  beam(into.flange, S, E, 0.14, 0.16);
  pin(into, E, joint, 0.117, 0.135);
  for (const s of [-1, 1]) {
    const offset = [0, 0, s * 0.092];
    beam(into.white, add(E, offset), add(W, offset), 0.147, 0.076);
  }
  beam(into.flange, add(E, [-0.13, -0.05, 0.17]), add(W, [-0.06, 0.03, 0.14]), 0.066, 0.054);
  rod(into.porcelain, add(E, [-0.13, -0.05, 0.17]), add(W, [-0.06, 0.13, 0.14]), 0.040, 10);
  pin(into, W, joint, 0.081, 0.104);
  beam(into.red, add(W, [0.005, 0.014, 0]), add(W, [-0.02, 0.07, 0.02]), 0.168, 0.193);
  beam(into.porcelain, W, H, 0.136, 0.148, [1, 0, 0]);
  cube(into.blue, 0.15, 0.042, 0.13, ...H);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const base = add(H, [sx * 0.054, -0.018, sz * 0.045]);
    const knuckle = add(base, [sx * 0.039, -0.054, sz * 0.039]);
    const tip = [knuckle[0] - sx * 0.013, H[1] - 0.124, knuckle[2] + sz * 0.006];
    beam(into.porcelain, base, knuckle, 0.027, 0.032);
    beam(into.flange, knuckle, tip, 0.026, 0.024);
  }
  const camera = [S[0] + 0.14, S[1] + 0.021, z];
  cube(into.gasket, 0.054, 0.096, 0.175, ...camera);
  for (const [offset, radius, fill] of [[-0.043, 0.029, into.lens], [0.043, 0.025, into.flange]]) {
    const lens = add(camera, [0.031, 0, offset]);
    ring(into.flange, lens, [1, 0, 0], radius * 0.69, radius, 24);
    disc(fill, add(lens, [0.003, 0, 0]), [1, 0, 0], radius * 0.59, 24);
    disc(into.gasket, add(lens, [0.004, 0.006, 0.004]), [1, 0, 0], radius * 0.16, 8);
  }
  cable(into.gasket, [add(E, [0.08, 0.002, 0.14]), add(E, [0.21, -0.12, 0.15]),
    add(W, [0.16, -0.02, 0.11]), add(W, [0.11, -0.12, 0.04]), add(H, [0.05, 0.013, 0.014])], 0.019);
  const pivot = new THREE.Group();
  pivot.name = 'hm-care-arm';
  pivot.position.set(x, 15.28, z);
  zone.add(pivot);
  const arm = new THREE.Group();
  arm.position.copy(pivot.position).negate();
  meshes(arm, into, materials, 'dorm-arm');
  pivot.add(arm);
  return pivot;
}

// Open triangular webs along the rail leave the padded shoulder visible between the links.
function truss(into) {
  const [x0, x1] = TRUSS.x;
  const [y0, y1] = TRUSS.y;
  const [z0, z1] = TRUSS.z;
  const run = z1 - z0;
  for (const x of [x0, x1]) {
    for (const y of [y0, y1]) cube(into.porcelain, 0.045, 0.038, run, x, y, (z0 + z1) / 2);
    for (let i = 0; i < 20; i += 1) {
      const a = z0 + (i / 20) * run;
      const b = z0 + ((i + 1) / 20) * run;
      beam(into.white, [x, i % 2 ? y1 : y0, a], [x, i % 2 ? y0 : y1, b], 0.026, 0.034);
    }
  }
  cube(into.flange, 0.14, 0.036, run, (x0 + x1) / 2, y0 - 0.018, (z0 + z1) / 2);
  cube(into.gasket, 0.045, 0.007, run - 0.04, (x0 + x1) / 2, y0 - 0.038, (z0 + z1) / 2);
  for (let z = z0 + 0.13; z < z1; z += 0.78) {
    cube(into.white, x1 - x0 + 0.05, 0.054, 0.049, (x0 + x1) / 2, y0, z);
    cube(into.flange, x1 - x0 + 0.05, TOP - y1, 0.064, (x0 + x1) / 2, (TOP + y1) / 2, z);
  }
}

// The padded cove where the berth wall meets the ceiling (37, 38): a quarter round of quilting along
// z, from the far wall to short of the ladder's hatch, and its end.
function cove(into, r = 0.49, z0 = B.z[0], z1 = 0.54, steps = 12) {
  const p = (t, z) => [X0 + r * (1 - Math.cos(t)), TOP - r * (1 - Math.sin(t)), z];
  eased(0.5, (to) => {
    for (let i = 0; i < steps; i += 1) {
      const [a, b] = [(i / steps) * (PI / 2), ((i + 1) / steps) * (PI / 2)];
      const mid = (a + b) / 2;
      quad(to(into), [p(a, z0), p(b, z0), p(b, z1), p(a, z1)], [Math.cos(mid), -Math.sin(mid), 0], [[-z0, a * r], [-z0, b * r], [-z1, b * r], [-z1, a * r]]);
      quad(to(into), [[X0, TOP, z1], p(a, z1), p(b, z1), [X0, TOP, z1]], [0, 0, 1]);
    }
  });
}

// The wheel hatch's rolled flange, recessed gasket and four separately padded lobes.
function wheel(into, faces) {
  const c = LAYOUT.wheel.at;
  const [x, y, z] = c;
  const r = LAYOUT.wheel.r;
  const n = [0, 0, 1];
  collar(c, n, [
    [r + 0.018, 0.004], [r + 0.016, 0.069, into.flange], [r - 0.021, 0.107, into.porcelain],
    [r - 0.069, 0.107, into.white], [r - 0.091, 0.065, into.flange], [r - 0.104, 0.039, into.gasket],
    [r - 0.112, 0.072, into.porcelain], [r - 0.14, 0.061, into.white],
  ]);
  disc(into.leaf, [x, y, z + 0.06], n, r - 0.137, SIDES);
  for (let i = 0; i < 4; i += 1) {
    const a = PI / 4 + (i * PI) / 2;
    const dir = [Math.cos(a), Math.sin(a), 0];
    const tang = [-dir[1], dir[0], 0];
    const tip = add([x, y, z + 0.082], dir, 0.39);
    const foot = add([x, y, z + 0.083], dir, 0.18);
    const waist = add([x, y, z + 0.117], dir, 0.282);
    const corners = [add(foot, tang, -0.014), add(waist, tang, -0.09), add(tip, tang, -0.068),
      add(tip, tang, 0.068), add(waist, tang, 0.09), add(foot, tang, 0.014)];
    // A stuffed lobe: the outline drawn through those corners, its skin domed over the waist.
    const outline = new THREE.CatmullRomCurve3(corners.map((p) => new THREE.Vector3(...p)), true, 'centripetal').getPoints(24).slice(0, 24).map((p) => p.toArray());
    const rings = [1, 0.94, 0.8, 0.58, 0.3, 0].map((k) => outline.map((p) => add(add(waist, sub(p, waist), k), n, 0.055 * Math.sqrt(1 - k * k))));
    eased(1.1, (to) => {
      for (let k = 1; k < rings.length; k += 1) {
        for (let j = 0; j < outline.length; j += 1) {
          const next = (j + 1) % outline.length;
          quad(to(into.porcelain), [rings[k - 1][j], rings[k - 1][next], rings[k][next], rings[k][j]], n);
        }
      }
    });
  }
  collar([x, y, z + 0.065], n, [[0.151, 0], [0.134, 0.033, into.flange], [0.113, 0.046, into.porcelain]]);
  disc(into.leaf, [x, y, z + 0.105], n, 0.113, 32);
  pipe(into.porcelain, [[x - 0.11, y + 0.35, z + 0.08], [x - 0.11, y + 0.35, z + 0.13],
    [x + 0.11, y + 0.35, z + 0.13], [x + 0.11, y + 0.35, z + 0.08]], 0.021, 8);
  pin(into, [x, y - 0.16, z + 0.079], n, 0.052, 0.03);
  cable(into.flange, [[x, y - 0.16, z + 0.10], [x + 0.025, y - 0.21, z + 0.145],
    [x + 0.019, y - 0.34, z + 0.13], [x, y - 0.385, z + 0.085]], 0.014);
  face(faces, [x, y + 0.255, z + 0.063], [1, 0, 0], [0, 1, 0], 0.128, 0.042, AT.plaque);
  for (const s of [-1, 1]) {
    cube(into.flange, 0.063, 0.135, 0.031, x + s * 0.495, y, z + 0.057);
    cube(into.porcelain, 0.039, 0.12, 0.05, x + s * 0.488, y, z + 0.080);
  }
}

function strap(into, a, b, crosswise) {
  const t = unit(sub(b, a));
  const u = unit(cross(t, crosswise));
  const w = cross(u, t);
  const width = 0.037;
  const at = (p, s) => add(p, u, s * width / 2);
  quad(into.webbing, [at(a, -1), at(a, 1), at(b, 1), at(b, -1)], w);
  quad(into.webbing, [at(a, 1), at(a, -1), at(b, -1), at(b, 1)], w.map((v) => -v));
  for (const p of [a, b]) {
    block(into.flange, p, [u, t, w], [0.026, 0.032, 0.010]);
    block(into.gasket, add(p, w, 0.011), [u, t, w], [0.015, 0.009, 0.003]);
  }
  const buckle = add(a, sub(b, a), 0.23);
  block(into.flange, buckle, [u, t, w], [0.023, 0.022, 0.008]);
  block(into.blue, add(buckle, w, 0.009), [u, t, w], [0.014, 0.012, 0.003]);
}

function deck(into, floor, quilt) {
  const box = [[B.x[0], B.z[0]], [B.x[1], B.z[0]], [B.x[1], B.z[1]], [B.x[0], B.z[1]]];
  const hole = circle(HATCH.r, SIDES, H);
  plate(floor, box, Y, 1, [hole]);
  plate(quilt, box, TOP, -1, [hole]);
  const span = B.z[1] - B.z[0];
  const mid = (B.z[1] + B.z[0]) / 2;
  floorRing(into.blue, H, Y + 0.004, HATCH.r, HATCH.r + 0.1, 1, { bolts: 12, boltInto: into.flange, sides: SIDES });
  for (const x of [-0.10, 0.56]) {
    const start = x < 0 ? 0.71 : 1.77;
    const length = start - B.z[0] - 0.07;
    const z = start - length / 2;
    cube(into.flange, 0.087, 0.016, length, x, Y + 0.008, z, ['-v']);
    cube(into.gasket, 0.035, 0.004, length, x, Y + 0.018, z, ['-v']);
    for (let k = B.z[0] + 0.20; k < start - 0.14; k += 0.35) {
      cube(into.porcelain, 0.034, 0.003, 0.026, x, Y + 0.021, k, ['+u', '-u', '-v', '+w', '-w']);
    }
  }
  for (const z of [-3.89, -3.15, -0.87]) {
    for (const [a, b] of [[-1.16, -0.21], [-0.16, -1.15]]) {
      strap(into, [a, Y + 0.022, z], [b, Y + 0.022, z + 0.45], [0, 1, 0]);
    }
  }
  for (const x of [-0.28, 0.67, 0.91]) {
    cube(into.flange, 0.095, 0.044, span - 0.12, x, TOP - 0.022, mid, ['+v']);
    cube(into.gasket, 0.044, 0.008, span - 0.16, x, TOP - 0.047, mid, ['+v']);
    for (let z = B.z[0] + 0.23; z < B.z[1] - 0.1; z += 0.42) {
      cube(into.white, 0.073, 0.014, 0.028, x, TOP - 0.051, z, ['+v', '+u', '-u']);
    }
  }
  for (let z = B.z[0] + 0.52; z < 1.0; z += 0.82) {
    const down = [[1, 0, 0], [0, 0, 1]];
    pad(into.white, [0.18, TOP - 0.02, z], down, [0.66, 0.74, 0.034], { corner: 0.06, roll: 0.012 });
    pad(into.gasket, [0.18, TOP - 0.038, z], down, [0.61, 0.69, 0.006], { corner: 0.045, roll: 0.002 });
    pad(into.porcelain, [0.18, TOP - 0.0415, z], down, [0.565, 0.65, 0.011], { corner: 0.035, roll: 0.006 });
  }
  for (const z of [-4.19, -2.34, 0.50]) {
    cube(into.flange, 0.158, 0.034, 0.64, 0.99, TOP - 0.027, z);
    cube(into.lamp, 0.116, 0.017, 0.57, 0.99, TOP - 0.051, z);
  }
}

function panelSeams(into) {
  const rear = B.z[0];
  for (const y of [13.48, 13.95, 14.54, 15.10, 15.53]) {
    const breaks = y > 13.65 && y < 14.94 ? [[X0, -0.395], [0.89, B.x[1]]] : [[X0, B.x[1]]];
    for (const [a, b] of breaks) {
      cube(into.flange, b - a, 0.021, 0.018, (a + b) / 2, y, rear + 0.012);
      cube(into.porcelain, b - a, 0.010, 0.019, (a + b) / 2, y + 0.014, rear + 0.016);
    }
  }
  for (const x of [-0.91, -0.42, 0.92, 1.30]) {
    cube(into.porcelain, 0.027, TOP - Y - 0.17, 0.020, x, (Y + TOP) / 2, rear + 0.015);
  }
  for (const z of [-4.32, -3.9, -3.05, -2.44, -1.59, -0.98, -0.12, 0.48]) {
    cube(into.flange, 0.024, 0.65, 0.02, X0 + 0.021, 15.16, z);
    cube(into.white, 0.031, 0.65, 0.009, X0 + 0.025, 15.16, z);
  }
}

function ladderBay(into) {
  const { at } = REFERENCE_OPENINGS.labFwd;
  const [x, y, z] = at;
  const tube = [x, TOP, z];
  band(into.gold, tube, at, HATCH.r, { sides: SIDES });
  collar(tube, [0, -1, 0], [
    [0.77, 0.002], [0.72, 0.035, into.flange], [0.665, 0.091, into.cuff],
    [0.585, 0.095, into.gold], [0.55, 0.081, into.cuff], [HATCH.r, 0.042, into.gasket],
    [HATCH.r, -0.005, into.flange],
  ]);
  // The lab owns the upper collar and its two grilles. The gold skin meets their steel
  // liner at the common bore, and the blue rails continue through both decks.

  const back = B.z[1];
  const rung = LAYOUT.ladder.rungs;
  const radius = ENTRY.r;
  const edge = roundHole(ENTRY.x - X0, ENTRY.y, radius, 56);
  wall(into.gasket, [X0, back + 0.006], [B.x[1], back + 0.006], Y, TOP, [ENTRY.x, back + 1], [edge]);
  for (const side of [-1, 1]) {
    const center = [ENTRY.x, ENTRY.y, back + (side < 0 ? 0.031 : 0.008)];
    collar(center, [0, 0, side], [
      [radius + 0.113, 0.006], [radius + 0.104, 0.035, into.flange],
      [radius + 0.078, 0.044, into.gasket], [radius + 0.063, 0.065, into.gold],
      [radius + 0.012, 0.069, into.cuff], [radius, 0.030, into.gold],
    ], 56);
  }
  for (const dx of [-0.25, 0.25]) {
    const px = x + dx;
    cube(into.flange, 0.089, TOP - Y - 0.09, 0.033, px, (Y + TOP) / 2, back - 0.026);
    cube(into.gasket, 0.037, TOP - Y - 0.12, 0.005, px, (Y + TOP) / 2, back - 0.046);
    rod(into.blue, [px, Y + 0.12, rung], [px, y, rung], 0.026, 10);
    for (let h = Y + 0.28; h < TOP; h += 0.36) {
      cube(into.flange, 0.064, 0.046, back - rung - 0.02, px, h, (rung + back - 0.02) / 2);
      disc(into.porcelain, [px, h, rung - 0.028], [0, 0, -1], 0.014, 14);
    }
  }
  for (let h = Y + 0.31; h < y - 0.065; h += 0.32) {
    rod(into.flange, [x - 0.25, h, rung], [x + 0.25, h, rung], 0.019, 8);
    rod(into.porcelain, [x - 0.16, h + 0.013, rung - 0.008], [x + 0.16, h + 0.013, rung - 0.008], 0.007, 6);
  }
  for (const px of [-1.34, -1.13, -0.07, 0.44, 0.93, 1.38]) {
    cube(into.flange, 0.025, 2.14, 0.023, px, Y + 1.16, back - 0.017);
    cube(into.white, 0.012, 2.14, 0.030, px + 0.016, Y + 1.16, back - 0.02);
  }
  for (const h of [Y + 0.22, Y + 0.86, Y + 1.51, TOP - 0.19]) {
    cube(into.flange, 1.65, 0.033, 0.029, 0.64, h, back - 0.028);
    cube(into.gasket, 1.59, 0.009, 0.006, 0.64, h, back - 0.046);
    for (let px = -0.14; px < 1.44; px += 0.125) {
      cube(into.porcelain, 0.014, 0.010, 0.006, px, h, back - 0.051, ['+u', '-u', '+v', '-v', '+w']);
    }
  }
  for (const [a, b] of [[0.03, 0.38], [0.40, 0.47], [0.48, 0.91], [0.96, 1.04], [1.40, 1.15]]) {
    const p = [a, TOP - 0.25, back - 0.021];
    const q = [b, Y + 0.25, back - 0.021];
    strap(into, p, q, [0, 0, -1]);
    cube(into.red, 0.027, 0.027, 0.017, b + 0.032, q[1], q[2] - 0.01);
  }
  for (const px of [-1.18, 0.15, 1.04]) {
    pipe(into.blue, [[px, Y + 0.67, back - 0.03], [px, Y + 0.70, back - 0.109],
      [px, Y + 1.44, back - 0.109], [px, Y + 1.48, back - 0.03]], 0.023, 9);
  }
}

function controlUnit(into, faces) {
  const [x, z] = [-1.18, -4.27];
  cube(into.gasket, 0.55, 0.062, 0.32, x, Y + 0.039, z);
  cube(into.porcelain, 0.55, 0.75, 0.35, x, Y + 0.42, z);
  cube(into.flange, 0.48, 0.53, 0.018, x, Y + 0.41, z + 0.181);
  cube(into.white, 0.448, 0.48, 0.020, x, Y + 0.41, z + 0.192);
  for (let i = 0; i < 5; i += 1) {
    cube(into.gasket, 0.275, 0.011, 0.004, x - 0.041, Y + 0.41 + i * 0.027, z + 0.205);
  }
  cube(into.gasket, 0.57, 0.043, 0.37, x, Y + 0.813, z);
  cube(into.white, 0.57, 0.327, 0.37, x, Y + 0.99, z);
  face(faces, [x, Y + 0.99, z + 0.187], [1, 0, 0], [0, 1, 0], 0.52, 0.29, AT.unit);
  for (let i = 0; i < 7; i += 1) {
    cube(into.gasket, 0.008, 0.013, 0.19, x + 0.288, Y + 0.535 + i * 0.022, z);
  }
  cable(into.gasket, [[x + 0.11, Y + 1.085, z - 0.015], [x + 0.14, Y + 1.25, z],
    [x + 0.19, Y + 1.38, z - 0.20], [x + 0.19, Y + 1.65, z - 0.29]], 0.019);
}

function examinationLamp(zone, into) {
  const [x, y, z] = [-1.25, 14.53, -3.09];
  pipe(into.flange, [[-0.68, TRUSS.y[0], z + 0.13], [-1.46, 15.42, z + 0.13],
    [-1.46, y + 0.18, z], [x, y + 0.05, z]], 0.025, 8);
  cube(into.gasket, 0.162, 0.181, 0.24, x, y, z);
  rounded(into.porcelain, [x + 0.016, y, z], [[1, 0, 0], [0, 1, 0]], [0.158, 0.164, 0.224], 0.034);
  cube(into.flange, 0.024, 0.136, 0.20, x + 0.095, y, z);
  const lenses = bin();
  for (const dz of [-0.054, 0.054]) {
    const lens = [x + 0.11, y, z + dz];
    ring(into.gasket, lens, [1, 0, 0], 0.03, 0.043, 24);
    disc(lenses, add(lens, [-0.002, 0, 0]), [1, 0, 0], 0.030, 24);
  }
  mesh(zone, lenses, basic('#FFE5AE', { fog: false }), 'hm-medical-examination-lamp');
}

function stores(into) {
  const x = B.x[1] - 0.125;
  const z0 = -4.13;
  const z1 = -0.73;
  for (const y of [Y + 0.19, Y + 0.83, Y + 1.47]) {
    cube(into.flange, 0.067, 0.033, z1 - z0, x, y, (z0 + z1) / 2);
    cube(into.gasket, 0.005, 0.011, z1 - z0, x - 0.037, y, (z0 + z1) / 2);
  }
  for (let z = z0 + 0.34; z < z1; z += 0.67) {
    for (const y of [Y + 0.48, Y + 1.12]) {
      rounded(into.linen, [x + 0.030, y, z], [[1, 0, 0], [0, 1, 0]], [0.17, 0.48, 0.56], 0.055);
      pad(into.porcelain, [x - 0.059, y + 0.005, z], [[0, 1, 0], [0, 0, -1]], [0.43, 0.52, 0.014], { corner: 0.05, roll: 0.009 });
      cube(into.flange, 0.018, 0.042, 0.20, x - 0.069, y - 0.12, z);
    }
    strap(into, [x - 0.078, Y + 0.20, z - 0.23], [x - 0.078, Y + 1.44, z + 0.21], [-1, 0, 0]);
    strap(into, [x - 0.08, Y + 0.20, z + 0.21], [x - 0.08, Y + 1.44, z - 0.23], [-1, 0, 0]);
  }
}

function medicalMonitor(zone, into, scene, lights) {
  const x = B.x[1] - 0.055;
  const [y, z] = [14.93, 0.18];
  const [w, h] = [0.70, 0.43];
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#D9EBEE', fog: false }));
  const feed = new THREE.WebGLRenderTarget(448, 276, { type: THREE.HalfFloatType });
  screen.material.map = feed.texture;
  screen.material.addEventListener('dispose', () => feed.dispose());
  screen.name = 'hm-medical-feed';
  screen.position.set(x, y, z);
  screen.rotation.y = -PI / 2;
  zone.add(screen);
  const hud = sign(zone, w, h, overlay('MEDICAL BAY', 'WC.4'), {
    x: x - 0.002, y, z, ry: -PI / 2, ppm: 850, transparent: true, fog: false,
  });
  hud.name = 'hm-medical-feed-overlay';
  pad(into.gasket, [x + 0.032, y, z + 0.021], [[0, 1, 0], [0, 0, -1]], [h + 0.078, w + 0.145, 0.058], { corner: 0.034, roll: 0.014 });
  cube(into.flange, 0.046, h + 0.023, 0.076, x + 0.010, y, z + w / 2 + 0.043);
  for (let i = 0; i < 5; i += 1) {
    cube(into.porcelain, 0.012, 0.037, 0.039, x - 0.016, y + 0.152 - i * 0.074, z + w / 2 + 0.043);
  }

  const wc4 = new THREE.PerspectiveCamera(67, 448 / 276, 0.045, 12);
  wc4.position.set(1.13, 15.29, 1.60);
  wc4.lookAt(-0.83, 14.01, -2.36);
  const view = new THREE.Frustum();
  const viewMatrix = new THREE.Matrix4();
  const screenPosition = new THREE.Vector3();
  const screenBounds = new THREE.Sphere();
  const previous = scene.onBeforeRender;
  const cool = new THREE.Color('#B8DAE7');
  let tick = -1;
  const monitor = { tick: 0, camera: wc4 };
  scene.onBeforeRender = function (renderer, root, camera, currentTarget) {
    if (camera === wc4) return;
    previous.call(this, renderer, root, camera, currentTarget);
    if (!zone.visible || !screen.visible || tick === monitor.tick) return;
    screenPosition.setFromMatrixPosition(screen.matrixWorld);
    if (camera.matrixWorld.elements[12] >= screenPosition.x) return;
    viewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    view.setFromProjectionMatrix(viewMatrix);
    if (!view.intersectsSphere(screenBounds.set(screenPosition, 0.44))) return;

    const hidden = scene.children.filter((child) => child !== zone && child.visible);
    const present = lights.map((light) => ({ visible: light.visible, color: light.color.clone(), intensity: light.intensity }));
    const face = renderer.getActiveCubeFace();
    const mip = renderer.getActiveMipmapLevel();
    const shadows = renderer.shadowMap.autoUpdate;
    const screenVisible = screen.visible;
    const hudVisible = hud.visible;
    for (const child of hidden) child.visible = false;
    screen.visible = false;
    hud.visible = false;
    for (const light of lights) {
      light.visible = true;
      light.color.lerp(cool, 0.67);
      light.intensity *= 0.72;
    }
    try {
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(feed);
      if (!renderer.autoClear) renderer.clear();
      renderer.render(scene, wc4);
      tick = monitor.tick;
    } finally {
      renderer.setRenderTarget(currentTarget, face, mip);
      for (const child of hidden) child.visible = true;
      renderer.shadowMap.autoUpdate = shadows;
      screen.visible = screenVisible;
      hud.visible = hudVisible;
      for (const [i, light] of lights.entries()) {
        light.visible = present[i].visible;
        light.color.copy(present[i].color);
        light.intensity = present[i].intensity;
      }
    }
  };
  return monitor;
}

// The same glazing and crew meshes as the lab pod, staged on this deck.
function medicalPod(zone, source) {
  const group = source.clone();
  group.name = 'hm-medical-pod';
  for (const child of group.children) {
    child.name = child.name.replace('hm-lab-pod', 'hm-medical-pod');
  }
  group.position.set(0.71, Y + source.position.y - DECKS.lab, -3.31);
  group.rotation.y = -0.48;
  group.visible = false;
  zone.add(group);
  return group;
}

export function build({ scene, zones, parts }) {
  const zone = zones.dorm;
  const mats = surfaces();
  const mine = local();
  const materials = { ...mats, ...mine };
  const into = Object.fromEntries([
    'white', 'porcelain', 'gasket', 'flange', 'liner', 'leaf', 'gold', 'cuff', 'blue', 'red',
    'linen', 'cushion', 'blanket', 'webbing', 'lamp',
  ].map((id) => [id, bin()]));
  const quilt = bin();
  const floor = bin();
  const faces = bin();
  const plates = bin();
  const lining = bin();
  const { berth: R } = LAYOUT;
  const holes = LAYOUT.berths.map(({ z }) => roundHole(z, R.y, R.r + 0.01, SIDES));
  room(lining, B, Y, TOP, { '-x': holes, '+z': [roundHole(ENTRY.x, ENTRY.y, ENTRY.r, 56)] });
  cove(quilt);
  deck(into, floor, quilt);
  panelSeams(into);
  ladderBay(into);
  const coma = sign(zone, SHOW.w, SHOW.h, (pen, w, h) => comaFace(pen, w, h, 'live'), {
    x: X0 + 0.066, y: SHOW.y, z: G.z + 0.37, ry: PI / 2, ppm: 800, fog: false,
  });
  coma.name = 'hm-coma-screen';
  for (const { name, z } of LAYOUT.berths) {
    const isGrace = name === 'GRACE';
    berth(into, z);
    bed(into, plates, z, isGrace ? LAYOUT.bed.out : X0 - 0.06, isGrace);
    const display = z + 0.37;
    const inward = [[0, 1, 0], [0, 0, 1]];
    pad(into.flange, [X0 + 0.036, SHOW.y, display], inward, [SHOW.h + 0.055, SHOW.w + 0.067, 0.043], { corner: 0.026, roll: 0.011 });
    // The seal's face lies a hair behind the picture, so it frames it and never covers it.
    pad(into.gasket, [X0 + 0.0585, SHOW.y, display], inward, [SHOW.h + 0.013, SHOW.w + 0.015, 0.011], { corner: 0.008, roll: 0.002, turns: 2 });
    cube(into.blue, 0.033, 0.11, 0.025, X0 + 0.039, SHOW.y + 0.007, display + 0.235);
    if (!isGrace) face(faces, [X0 + 0.068, SHOW.y, display], [0, 0, -1], [0, 1, 0],
      SHOW.w, SHOW.h, AT[name.toLowerCase()]);
  }
  truss(into);
  const arm = careArm(zone, materials);
  controlUnit(into, plates);
  examinationLamp(zone, into);
  wheel(into, plates);
  const rear = B.z[0];
  cube(into.flange, 0.17, 0.20, 0.033, -0.49, 14.45, rear + 0.027);
  face(plates, [-0.49, 14.45, rear + 0.045], [1, 0, 0], [0, 1, 0], 0.13, 0.16, AT.panel);
  pipe(into.blue, [[X0 + 0.15, 15.24, rear + 0.043], [B.x[1] - 0.07, 15.24, rear + 0.043],
    [B.x[1] - 0.07, 15.24, -0.11]], 0.014, 8);
  stores(into);

  const lights = [
    lamp(zone, [0.61, TOP - 0.18, 0.57], '#D4E3E0', { power: 1.6, distance: 4.5, decay: 1.5, lens: false }),
    lamp(zone, [0.34, TOP - 0.21, -2.03], '#F2E6CB', { power: 2.1, distance: 5.4, decay: 1.5, lens: false }),
    lamp(zone, [0.23, TOP - 0.18, -4.16], '#DCEAE7', { power: 2.8, distance: 4.5, decay: 1.5, lens: false }),
  ];
  const monitor = medicalMonitor(zone, into, scene, lights);
  const pod = medicalPod(zone, parts.lab.shell);

  meshes(zone, into, materials, 'dorm');
  mesh(zone, lining, mats.quilt, 'hm-dorm-lining');
  mesh(zone, quilt, mats.quilt, 'hm-dorm-quilt');
  mesh(zone, floor, mine.pad, 'hm-dorm-floor');
  mesh(zone, faces, mine.faces, 'hm-dorm-faces');
  mesh(zone, plates, mine.plates, 'hm-dorm-plates');

  hitBox(zone, 'hm-coma', 0.13, SHOW.h + 0.06, SHOW.w + 0.06, X0 + 0.08, SHOW.y, G.z + 0.37);
  hitBox(zone, 'hm-bed-grace', 1.2, 0.3, LAYOUT.bed.wide, LAYOUT.bed.out - 0.5, LAYOUT.bed.top, G.z);
  hitBox(zone, 'hm-ladder-dorm-up', 0.8, 1.2, 0.4, HATCH.x, Y + 1.4, LAYOUT.ladder.rungs);
  hitBox(zone, 'hm-well-dorm', 1.0, 0.6, 1.0, HATCH.x, Y + 0.3, HATCH.z);
  return { coma: { word: 'live', k: 0, screen: coma }, monitor, medicalPod: pod, arm, scene, lights: lights.map((light) => ({ light, color: light.color.clone(), intensity: light.intensity })) };
}

// Grace's monitor redrawn for what it says now, only when that changes.
function showComa(coma, word) {
  if (!coma?.screen || coma.drawn === word) return;
  const map = coma.screen.material.map;
  const canvas = map.image;
  comaFace(canvas.getContext('2d'), canvas.width, canvas.height, word);
  map.needsUpdate = true;
  coma.drawn = word;
}

export const controls = [
  {
    id: 'coma',
    part: 'hm-coma',
    kind: 'monitor',
    label: "Grace's monitor: the coma check",
    seconds: 1.6,
    move(p, own, state) {
      if (!own?.coma) return;
      own.coma.word = state.on ? 'ask' : 'pass';
      own.coma.k = state.on ? p : 1 - p;
      showComa(own.coma, own.coma.word);
    },
  },
  {
    id: 'bed',
    part: 'hm-bed-grace',
    kind: 'bed',
    act: 'sit',
    label: "Grace's bed: lie down",
    seat: { eye: BED.eye, look: BED.look, stand: BED.stand },
  },
  { id: 'ladder-up-lab', part: 'hm-ladder-dorm-up', kind: 'ladder', act: 'go', label: 'Ladder: up to the lab', to: LADDER(DECKS.dorm, DECKS.lab).up },
  { id: 'ladder-down-observation', part: 'hm-well-dorm', kind: 'ladder', act: 'go', label: 'Ladder: down to the observation room', to: LADDER(DECKS.observation, DECKS.dorm).down },
];

export function idle(t, own) {
  if (!own) return;
  own.monitor.tick = Math.floor(t * 8);
  const story = own.scene.userData.hailmaryStory;
  own.arm.rotation.y = 0.09 * Math.sin(PI * own.coma.k);
  const warm = story === 'medical-warm';
  if (own.warm === warm) return;
  own.warm = warm;
  for (const { light, color, intensity } of own.lights) {
    light.color.copy(warm ? NIGHT : color);
    light.intensity = intensity * (warm ? 0.62 : 1);
  }
}

export function cockpit() {
  return {};
}
