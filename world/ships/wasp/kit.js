// The Wasp's own kit: its colours and paint, the shape of its pod and canopy as every part reads
// them from plan.js (section, flank, bubbleAt, loft), the few fittings more than one part builds
// (rods, bars, lathes, decals), the stencils that make any cockpit believable (frames 17, 22, 23,
// 24, 41) and the lettering WASP 01. Nothing here builds a part of the ship by itself; hull.js,
// aboard.js, markings.js, cockpit.js, bays.js and burn.js do, each from these.
import { THREE, std, basic, sign, text, fitFont } from '../../../storyboard/rig.js';
import { roundedBox } from '../../../storyboard/shipkit.js';
import { BODY, BUBBLE } from './plan.js';

///////////////
// Colours
///////////////

// The livery: warm white over a light grey belly, black for the anti-glare panel, the bands and the
// lettering, and the Wasp's yellow (frames 01-05: white with one strong colour on the cowls, tips
// and spats; 41: a line along the body; 07: a dark panel round the canopy).
export const PAL = {
  hull: '#E8E4D8',                                  // the upper body, warm white
  plate: '#B9B7AF',                                 // the belly, the access panels, the beam's underside
  dark: '#2A2E34',                                  // the gear, the intakes' insides, the cockpit's frames
  accent: '#FFD23F',                                // the Wasp's yellow: cowls, beam tips, fin, waist band
  black: '#16181B',                                 // the bands, the anti-glare panel, the lettering
  metal: '#A9AFB5',                                 // bare metal: intake lips, nozzle petals, the pitot
  burnt: '#6B5444',                                 // heat stain on the nozzles
  red: '#C8281E',                                   // the danger triangle, the streamers, the guards
  rubber: '#1C1D1F',                                // tyres, seals, the stick's grip
  glass: '#9FC4D8',                                 // the canopy's tint
  ink: '#1A1C20',                                   // stencil ink on the white
  cockpit: '#59606A',                               // the tub's grey (frames 26, 27)
  lit: { amber: '#FFB627', green: '#6DFFA8', blue: '#7CCBFF', red: '#FF5A36', white: '#F4F7FA' },
};
// What shipkit's kit() paints the hull with: hull, plate, dark, and how they shine.
export const PAINT = { hull: PAL.hull, plate: PAL.plate, dark: PAL.dark, rough: 0.45, metal: 0.05 };
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';
export const REGISTRATION = 'WASP 01';

// Materials the hull's parts share beyond shipkit's five, made once for each set it hands out.
const SHARED = new WeakMap();
export function extra(m) {
  if (!SHARED.has(m)) {
    SHARED.set(m, {
      black: std(PAL.black, { rough: 0.7 }),
      metal: std(PAL.metal, { rough: 0.3, metal: 0.8 }),
      burnt: std(PAL.burnt, { rough: 0.5, metal: 0.6 }),
      red: std(PAL.red, { rough: 0.5 }),
      rubber: std(PAL.rubber, { rough: 0.95 }),
      tint: tinted(),
    });
  }
  return SHARED.get(m);
}

// The canopy's glass: tinted, clear enough to see the seat and the headbox through (frames 01, 04,
// 05), drawn after what is behind it and never hiding it.
export function tinted(opacity = 0.28) {
  const made = std(PAL.glass, { rough: 0.08, metal: 0.4, opacity, flat: false, side: THREE.DoubleSide });
  made.depthWrite = false;
  return made;
}

// A lamp or a lit face: its own colour, unlit by anything, unfogged.
export const lit = (color) => basic(color, { fog: false });

///////////////
// Numbers
///////////////

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (k) => k * k * (3 - 2 * k);
export const ease = (a, b, x) => smooth(clamp((x - a) / (b - a)));
// A fixed scatter: the same number every time for the same i.
export const hash = (i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const spline = (p0, p1, p2, p3, s) => 0.5 * (2 * p1 + (p2 - p0) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s * s + (3 * p1 - p0 - 3 * p2 + p3) * s * s * s);

// A smooth run through rows of [z, ...values] ordered by z, high to low or low to high: the values
// at z, by a Catmull-Rom curve through the rows, held at the ends.
function through(rows, z) {
  const up = rows[0][0] < rows[rows.length - 1][0];
  const list = up ? rows : [...rows].reverse();
  if (z <= list[0][0]) return list[0].slice(1);
  if (z >= list[list.length - 1][0]) return list[list.length - 1].slice(1);
  let i = 0;
  while (z > list[i + 1][0]) i += 1;
  const at = (k) => list[Math.min(list.length - 1, Math.max(0, k))];
  const s = (z - list[i][0]) / (list[i + 1][0] - list[i][0]);
  return list[i].slice(1).map((_, n) => spline(at(i - 1)[n + 1], at(i)[n + 1], at(i + 1)[n + 1], at(i + 2)[n + 1], s));
}

///////////////
// The pod's shape
///////////////

// The pod's cross-section is a rounded square: |x / hw|^SQUARE + |y / h|^SQUARE = 1, with h the
// height above or below the middle. 2 would be an ellipse; this is fuller in the shoulders.
export const SQUARE = 2.6;

// The pod at z: { cy, hw, up, down }, the middle's height, the half-width and the heights above and
// below the middle.
export function section(z) {
  const [cy, hw, up, down] = through(BODY, z);
  return { cy, hw: Math.max(0.01, hw), up: Math.max(0.01, up), down: Math.max(0.01, down) };
}

// A point of the pod's skin at z, `turn` radians round from the top (PI / 2 is the port flank, +x;
// PI the keel; -PI / 2 the starboard flank), as [x, y, z].
export function skin(z, turn) {
  const { cy, hw, up, down } = section(z);
  const s = Math.sin(turn);
  const c = Math.cos(turn);
  const k = 2 / SQUARE;
  return [hw * Math.sign(s) * Math.abs(s) ** k, cy + (c >= 0 ? up : down) * Math.sign(c) * Math.abs(c) ** k, z];
}

// How far out the pod's port skin stands at z and height y (0 above its top or below its belly).
export function flank(z, y) {
  const { cy, hw, up, down } = section(z);
  const v = (y - cy) / (y >= cy ? up : down);
  if (Math.abs(v) >= 1) return 0;
  return hw * (1 - Math.abs(v) ** SQUARE) ** (1 / SQUARE);
}

// The pod's top and belly at z.
export const topAt = (z) => {
  const { cy, up } = section(z);
  return cy + up;
};
export const bellyAt = (z) => {
  const { cy, down } = section(z);
  return cy - down;
};

// The pose of a flat decal laid on the port (side 1) or starboard (side -1) flank at z and height
// y: its middle a hair proud of the skin, and the turn that faces it outward along the skin's
// slope. A sign faces +z; ry turns it.
export function onFlank(z, y, side = 1, proud = 0.004) {
  const x = flank(z, y);
  const slope = (flank(z + 0.05, y) - flank(z - 0.05, y)) / 0.1;
  return { x: side * (x + proud), y, z, ry: side * (Math.PI / 2 - Math.atan(slope)) };
}

// The canopy at z (in the hull): { hw, sill, crown }, the half-width at the sill, the sill's height
// and the crown's height over the sill.
export function bubbleAt(z) {
  const [hw, sill, crown] = through(BUBBLE, z);
  return { hw: Math.max(0.01, hw), sill, crown: Math.max(0, crown) };
}

///////////////
// Fittings
///////////////

// A skin through rings of points, each ring the same count, ring to ring and round each ring
// (closed), with flat shading off so it reads as one smooth surface. Each ring is a list of
// [x, y, z]; `open` leaves out the faces of ring segments for which open(i, j) is true (i the
// ring, j the segment round it), to cut an opening.
export function loft(rings, material, open = null, closed = true) {
  const around = rings[0].length;
  const positions = [];
  for (const ring of rings) for (const p of ring) positions.push(...p);
  const index = [];
  const last = closed ? around : around - 1;
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let j = 0; j < last; j += 1) {
      if (open?.(i, j)) continue;
      const a = i * around + j;
      const b = i * around + ((j + 1) % around);
      const c = (i + 1) * around + j;
      const d = (i + 1) * around + ((j + 1) % around);
      index.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

// A shape turned about the z axis: `profile` is [[r, z], ...] from back to front, laid round in
// `segments` (never fewer than TURNED, so its rim is a circle and not a polygon), its middle at [x, y].
const TURNED = 40;
export function lathe(parent, profile, material, x = 0, y = 0, segments = 16, shadow = false) {
  const geometry = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(Math.max(0.0005, r), z)), Math.max(TURNED, segments));
  geometry.rotateX(Math.PI / 2);                    // LatheGeometry turns about y; lay it along z
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, 0);
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  parent.add(mesh);
  return mesh;
}

// A round tube through [x, y, z] points, curved between them, never of fewer than ROUND sides.
const ROUND = 9;
export function rod(parent, points, radius, material, closed = false, sides = 6) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed, 'centripetal');
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(2, points.length * 5), radius, Math.max(ROUND, sides), closed), material);
  parent.add(mesh);
  return mesh;
}

// A square bar from a to b, its edges and ends eased so a lamp runs along them.
const ALONG = new THREE.Vector3(0, 0, 1);
export function bar(parent, a, b, thick, material, deep = thick) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const mesh = new THREE.Mesh(roundedBox(thick, deep, Math.max(0.001, from.distanceTo(to)), Math.min(thick, deep) * 0.3), material);
  mesh.position.copy(from).lerp(to, 0.5);
  mesh.quaternion.setFromUnitVectors(ALONG, to.clone().sub(from).normalize());
  parent.add(mesh);
  return mesh;
}

// A decal: a flat picture laid on the hull, drawn over the skin it lies on without fighting it.
// `place` is sign()'s { x, y, z, rx, ry, rz }.
export function decal(parent, w, h, draw, place, ppm = 160) {
  const mesh = sign(parent, w, h, draw, { ...place, ppm, transparent: true });
  mesh.material.polygonOffset = true;
  mesh.material.polygonOffsetFactor = -2;
  mesh.material.polygonOffsetUnits = -2;
  mesh.renderOrder = 1;
  return mesh;
}

///////////////
// Stencils and lettering
///////////////

// The registration in plain black capitals (frames 01, 02, 05, 06), filling the picture's height.
export function registration(pen, w, h, words = REGISTRATION, color = PAL.ink) {
  const font = fitFont(pen, words, w * 0.96, Math.round(h * 0.86), FACE, 700, Math.round(h * 0.08));
  text(pen, words, w / 2, h * 0.54, { font, color, align: 'center', base: 'middle', track: `${Math.round(h * 0.08)}px` });
}

// The RESCUE arrow: an outlined arrow pointing right with RESCUE in it (frames 16, 17, 22, 23, 41).
// Turn the decal to point it where the release is.
export function rescueArrow(pen, w, h, color = PAL.ink) {
  const t = Math.max(1, h * 0.06);
  pen.strokeStyle = color;
  pen.lineWidth = t;
  pen.beginPath();
  pen.moveTo(t, h * 0.25);
  pen.lineTo(w * 0.78, h * 0.25);
  pen.lineTo(w * 0.78, t);
  pen.lineTo(w - t, h / 2);
  pen.lineTo(w * 0.78, h - t);
  pen.lineTo(w * 0.78, h * 0.75);
  pen.lineTo(t, h * 0.75);
  pen.closePath();
  pen.stroke();
  const font = fitFont(pen, 'RESCUE', w * 0.6, Math.round(h * 0.36), FACE, 700, 2);
  text(pen, 'RESCUE', w * 0.41, h * 0.52, { font, color, align: 'center', base: 'middle', track: '2px' });
}

// The red-and-white danger triangle below the canopy's back edge (frames 16, 17, 23, 29, 41),
// point down, with DANGER and CANOPY in it.
export function dangerTriangle(pen, w, h) {
  pen.fillStyle = PAL.red;
  pen.beginPath();
  pen.moveTo(0, 0);
  pen.lineTo(w, 0);
  pen.lineTo(w / 2, h);
  pen.closePath();
  pen.fill();
  pen.fillStyle = '#F4F2EC';
  pen.beginPath();
  pen.moveTo(w * 0.17, h * 0.1);
  pen.lineTo(w * 0.83, h * 0.1);
  pen.lineTo(w / 2, h * 0.8);
  pen.closePath();
  pen.fill();
  const font = fitFont(pen, 'DANGER', w * 0.5, Math.round(h * 0.13), FACE, 700, 1);
  text(pen, 'DANGER', w / 2, h * 0.22, { font, color: PAL.red, align: 'center', base: 'middle' });
  const small = fitFont(pen, 'CANOPY', w * 0.36, Math.round(h * 0.1), FACE, 700, 1);
  text(pen, 'CANOPY', w / 2, h * 0.38, { font: small, color: PAL.ink, align: 'center', base: 'middle' });
}

// Small print: lines of black capitals, left-aligned, as many as fit.
export function smallPrint(lines, color = PAL.ink) {
  return (pen, w, h) => {
    const row = h / lines.length;
    for (const [i, line] of lines.entries()) {
      const font = fitFont(pen, line, w * 0.98, Math.round(row * 0.72), FACE, 600, 1);
      text(pen, line, w * 0.01, row * (i + 0.55), { font, color, base: 'middle' });
    }
  };
}
// The canopy release's instructions beside its door (frames 16, 17, 23).
export const RELEASE_TEXT = ['CANOPY RELEASE', '1. PUSH BUTTON TO OPEN DOOR', '2. PULL HANDLE OUT TO RAISE CANOPY'];

// A plain word in a box, as WARNING round the sill (frame 24), NO STEP and WALK.
export function boxedWord(word, color = PAL.ink, fill = null) {
  return (pen, w, h) => {
    if (fill) {
      pen.fillStyle = fill;
      pen.fillRect(0, 0, w, h);
    }
    pen.strokeStyle = color;
    pen.lineWidth = Math.max(1, h * 0.08);
    pen.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
    const font = fitFont(pen, word, w * 0.86, Math.round(h * 0.62), FACE, 700, 2);
    text(pen, word, w / 2, h * 0.54, { font, color, align: 'center', base: 'middle', track: '2px' });
  };
}

// Yellow and black diagonal stripes, as on the emergency handles (frames 26, 27) and the Wasp's
// bands.
export function hazard(pen, w, h, width = h * 0.5, a = PAL.accent, b = PAL.black) {
  pen.fillStyle = a;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = b;
  for (let x = -h; x < w + h; x += width * 2) {
    pen.beginPath();
    pen.moveTo(x, h);
    pen.lineTo(x + width, h);
    pen.lineTo(x + width + h, 0);
    pen.lineTo(x + h, 0);
    pen.closePath();
    pen.fill();
  }
}

// A red REMOVE BEFORE FLIGHT streamer (frames 18, 20, 43), the words in white on both faces.
export function streamer(pen, w, h) {
  pen.fillStyle = PAL.red;
  pen.fillRect(0, 0, w, h);
  const font = fitFont(pen, 'REMOVE BEFORE FLIGHT', w * 0.92, Math.round(h * 0.5), FACE, 700, 1);
  text(pen, 'REMOVE BEFORE FLIGHT', w / 2, h * 0.54, { font, color: '#F4F2EC', align: 'center', base: 'middle' });
}
