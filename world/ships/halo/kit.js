// The Halo's own materials and fittings, shared by every file in this folder: the palette and the
// paint, the surfaces each part is finished in, lamps that glow in their own colour, and the
// shapes the ship is built from: a rod and a bar between two points, a flat pane, a loft through
// rings of points, a ring of revolution round the spine's axis, the superellipse the spine's
// sections are drawn with, and the canvas drawings its skin and markings are made of (panel lines
// and rivet rows, hazard stripes, stencil lettering).
//
// The paint scheme is the ship's own: a gloss off-white spine with a graphite anti-glare panel
// ahead of the canopy and a thin blue and black cheat line along each flank (as the ER-2 wears
// its line, frames 07, 44), the ring in bare brushed aluminium (as the Coleoptere, frame 09) with
// the Halo's blue painted on part of its outer skin and a polished lip, dark steel nozzles with a
// heat tint, the ring engines' white ceramic channels (frames 15, 16), gear in light grey with
// chromed oleos. Rescue and warning markings in red and yellow. No real agency's insignia, words
// or numbers anywhere: the name is HALO, the registry RS-07, the roundel a blue ring round a white
// point.
import { THREE, std, basic, text, canvasTex } from '../../../storyboard/rig.js';
import { palette, roundedBox, wear } from '../../../storyboard/shipkit.js';
import { AXIS } from './plan.js';

export const PAL = {
  hull: '#E3E6E9',                                  // the spine's gloss off-white
  plate: '#C9CED4',                                 // panels a shade darker
  dark: '#2E3339',                                  // trim, frames, the anti-glare panel
  graphite: '#262A2F',
  alloy: '#B7BDC4',                                 // the ring's bare aluminium
  lip: '#D9DDE2',                                   // its polished leading lip
  accent: '#5FB8FF',                                // the Halo's blue
  cheat: '#2F7FD0',                                 // the cheat line's blue
  steel: '#3A3E44',                                 // nozzles and engine bodies
  heat: '#8A6A4A',                                  // heat tint on the nozzles
  ceramic: '#ECEAE3',                               // the ring engines' channel rings
  gear: '#C8CDD3',
  chrome: '#E6EAEE',
  tyre: '#1E2124',
  red: '#C8322B',                                   // rescue and warning markings
  yellow: '#F2C21B',
  black: '#16181B',
  glass: '#9CC8E6',                                 // the canopy's tint
  tub: '#7D8A97',                                   // the cockpit's blue-grey
  panel: '#A7B5C0',
  cushion: '#A3322B',
  burn: '#7FE3FF',                                  // the ring engines' cyan firing glow
  flame: '#FFE6C2',                                 // the main engine's white flame
  green: '#6DFFA8',
  blue: '#7CCBFF',
  amber: '#FFB627',
  lamp: '#FFF4DE',
};
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';
export const STENCIL = '"DIN Condensed", "Avenir Next Condensed", "Arial Narrow", sans-serif';
// The hull's paint, as halo.js hands it to the ship kit.
export const PAINT = { hull: PAL.hull, plate: PAL.plate, dark: PAL.dark, rough: 0.35, metal: 0.1 };
export const NAME = 'HALO';
export const REGISTRY = 'RS-07';

const TAU = Math.PI * 2;
export const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
export const smooth = (k) => {
  const c = clamp(k);
  return c * c * (3 - 2 * c);
};
// A fixed scatter: the same number every time for the same i.
export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

///////////////
// Materials
///////////////

// The dim light between the lamps, on what is worn: the hangar's cool sky over the open tub, the
// deck's grey from below. Kept low, for the hull outside wears the same surfaces.
palette('halo', {
  sky: new THREE.Color('#B9C6D6').multiplyScalar(0.3),
  ground: new THREE.Color('#5E636B').multiplyScalar(0.2),
  ahead: new THREE.Color('#000000'),
});

// The photographed grain each surface wears (wear.js) over the colour it has. A scout kept in good
// order: moulded enamel on its paint, brushed metal, stitched-hide leather on the seat and a
// non-slip coat on the graphite; little grime, no rust and no chips.
const KEPT = { ship: 'halo', room: 'room', ahead: 0, scale: 1.2, grime: 0.12, chips: 0, relief: 0.1, spread: 0.12, dirt: '#1B1F26' };
const ENAMEL = { set: 'plastic', setScale: 0.45, setStrength: [1.4, 4, 1.8], mirror: 0.2, fill: 0.6 };
const BRUSHED = { set: 'metal', setScale: 0.3, setStrength: [1.4, 1.8, 1.2], mirror: 0.6 };
const GRAIN = {
  hull: ENAMEL,
  plate: ENAMEL,
  dark: { ...ENAMEL, fill: 3 },
  graphite: { set: 'grit', setScale: 0.6, setStrength: [1.2, 2.4, 1], fill: 5 },
  steel: BRUSHED,
  gear: ENAMEL,
  chrome: { ...BRUSHED, setStrength: [0.6, 0.8, 0.8], mirror: 0.9 },
  red: ENAMEL,
  yellow: ENAMEL,
  tub: ENAMEL,
  panel: ENAMEL,
  cushion: { set: 'leather', setScale: 0.32, setStrength: [1.6, 9, 3], fill: 0.5 },
};

// A material worn as `how` says. A copy of it (the ring's and the coaming's are copies) is worn the
// same way: the wear is in its shader, which a plain copy leaves behind.
function worn(material, how) {
  const plain = material.userData;
  wear(material, how);
  material.clone = () => {
    const kept = material.userData;
    material.userData = plain;
    const copy = new material.constructor().copy(material);
    material.userData = kept;
    return worn(copy, how);
  };
  return material;
}

let shared = null;
// The surfaces the ship is finished in, made once and shared by every part. Smooth-shaded
// throughout, so that a rounded edge rolls the light.
export function surfaces() {
  if (shared) return shared;
  shared = {
    hull: std(PAL.hull, { rough: 0.35, metal: 0.1, flat: false }),
    plate: std(PAL.plate, { rough: 0.45, metal: 0.1, flat: false }),
    dark: std(PAL.dark, { rough: 0.6, metal: 0.2, flat: false }),
    graphite: std(PAL.graphite, { rough: 0.8, metal: 0.1, flat: false }),
    alloy: std(PAL.alloy, { rough: 0.38, metal: 0.65, flat: false }),
    lip: std(PAL.lip, { rough: 0.2, metal: 0.85, flat: false }),
    accent: std(PAL.accent, { rough: 0.4, metal: 0.1, flat: false }),
    steel: std(PAL.steel, { rough: 0.45, metal: 0.7, flat: false }),
    heat: std(PAL.heat, { rough: 0.4, metal: 0.75, flat: false }),
    ceramic: std(PAL.ceramic, { rough: 0.7, flat: false }),
    gear: std(PAL.gear, { rough: 0.5, metal: 0.3, flat: false }),
    chrome: std(PAL.chrome, { rough: 0.12, metal: 0.95, flat: false }),
    tyre: std(PAL.tyre, { rough: 0.9, flat: false }),
    red: std(PAL.red, { rough: 0.5, flat: false }),
    yellow: std(PAL.yellow, { rough: 0.5, flat: false }),
    tub: std(PAL.tub, { rough: 0.7, metal: 0.1, flat: false }),
    panel: std(PAL.panel, { rough: 0.6, metal: 0.05, flat: false }),
    cushion: std(PAL.cushion, { rough: 0.85, flat: false }),
    // The canopy's glazing from outside: a tinted pane the seat and headbox show through.
    glazing: std(PAL.glass, { rough: 0.08, metal: 0.4, opacity: 0.32, flat: false }),
  };
  shared.glazing.depthWrite = false;
  for (const [name, grain] of Object.entries(GRAIN)) worn(shared[name], { ...KEPT, ...grain });
  return shared;
}

const lamps = new Map();
// A lamp or a lit face that glows in its own colour, unlit by the room. One material a colour.
export function lit(color, opacity) {
  const key = `${color}/${opacity ?? 1}`;
  if (!lamps.has(key)) lamps.set(key, basic(color, opacity === undefined ? { fog: false } : { opacity, fog: false }));
  return lamps.get(key);
}

///////////////
// Shapes
///////////////

// A round bar from point a to point b, `r` thick, in ten sides or more.
export function rod(parent, a, b, r, material, sides = 8, shadow = false) {
  const from = new THREE.Vector3(...a);
  const run = new THREE.Vector3(...b).sub(from);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, run.length(), Math.max(10, sides), 1), material);
  mesh.position.copy(from).addScaledVector(run, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), run.normalize());
  mesh.castShadow = shadow;
  parent.add(mesh);
  return mesh;
}

// A square bar from point a to point b, `w` wide and `h` deep, its edges rounded.
export function bar(parent, a, b, w, h, material, shadow = false) {
  const from = new THREE.Vector3(...a);
  const run = new THREE.Vector3(...b).sub(from);
  const mesh = new THREE.Mesh(roundedBox(w, h, run.length(), Math.min(0.012, Math.min(w, h) * 0.3)), material);
  mesh.position.copy(from).addScaledVector(run, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), run.normalize());
  mesh.castShadow = shadow;
  parent.add(mesh);
  return mesh;
}

// A flat four-cornered pane whose drawn side faces the point `toward`.
export function pane(parent, corners, material, toward) {
  const [a, b, c, d] = corners.map((p) => new THREE.Vector3(...p));
  const facing = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a));
  const order = facing.dot(new THREE.Vector3(...toward).sub(a)) > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c];
  const geometry = new THREE.BufferGeometry().setFromPoints(order);
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

// A point of a superellipse section `w` wide either side, `up` above its centre and `down` below,
// of squareness n (2 round, 4 a rounded box), at angle t from the top toward port (+x).
export function superellipse(w, up, down, n, t) {
  const s = Math.sin(t);
  const c = Math.cos(t);
  const e = 2 / n;
  return [w * Math.sign(s) * Math.abs(s) ** e, (c >= 0 ? up : down) * Math.sign(c) * Math.abs(c) ** e];
}

// A skin lofted through rings of [x, y, z] points, every ring the same count. `closed` joins each
// ring's last point to its first. uv runs round each ring (u) and along the rings (v), each 0 to 1,
// so a skin drawing (panelSkin) wraps it. Faces point outward when each ring runs from the top
// toward port and the rings run from the nose aft.
export function loft(rings, material, { closed = true, caps = false } = {}) {
  const count = rings[0].length;
  const around = closed ? count : count - 1;
  const points = [];
  const uv = [];
  const index = [];
  rings.forEach((ring, i) => {
    for (let j = 0; j <= around; j += 1) {
      points.push(...ring[j % count]);
      uv.push(j / around, 1 - i / (rings.length - 1));
    }
  });
  const row = around + 1;
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let j = 0; j < around; j += 1) {
      const a = i * row + j;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      index.push(a, b, c, b, d, c);
    }
  }
  if (caps) {
    for (const [i, flip] of [[0, false], [rings.length - 1, true]]) {
      const ring = rings[i];
      const centre = ring.reduce((sum, p) => sum.map((v, k) => v + p[k] / count), [0, 0, 0]);
      const at = points.length / 3;
      points.push(...centre);
      uv.push(0.5, 0.5);
      for (let j = 0; j < around; j += 1) {
        const a = i * row + j;
        index.push(...(flip ? [at, a, a + 1] : [at, a + 1, a]));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  if (closed) joined(geometry.attributes.normal, rings.length, row);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// The first and last point of each closed ring are one place with one normal between them, so no
// crease shows along the join.
function joined(normal, rings, row) {
  const [first, last] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < rings; i += 1) {
    const [a, b] = [i * row, i * row + row - 1];
    first.fromBufferAttribute(normal, a).add(last.fromBufferAttribute(normal, b)).normalize();
    for (const at of [a, b]) normal.setXYZ(at, first.x, first.y, first.z);
  }
}

// A ring of revolution round the spine's axis: the section `profile` is a list of [r, z] points
// (radius from the axis, station along it), swept round `segments` times from angle a0 to a1
// (whole by default). Faces point outward when the profile runs from the outer skin's leading
// edge aft, round the trailing edge and forward along the inner skin.
export function revolve(profile, segments, material, { a0 = 0, a1 = TAU, y = AXIS } = {}) {
  const whole = Math.abs(a1 - a0 - TAU) < 1e-9;
  const rings = profile.map(([r, z]) => {
    const ring = [];
    const n = whole ? segments : segments + 1;
    for (let j = 0; j < n; j += 1) {
      const a = a0 + ((a1 - a0) * j) / segments;
      ring.push([r * Math.sin(a), y + r * Math.cos(a), z]);
    }
    return ring;
  });
  return loft(rings, material, { closed: whole });
}

///////////////
// Drawings
///////////////

// A skin drawing: a base colour with panel lines on a grid (`cols` across, `rows` along), rivet
// rows along each line, and a few access panels. The same seed draws the same skin every time.
export function panelSkin({ size = [1024, 512], base = PAL.hull, line = 'rgba(40, 48, 56, 0.45)', rivet = 'rgba(40, 48, 56, 0.35)', cols = 12, rows = 6, access = 6, seed = 1 } = {}) {
  return canvasTex(size[0], size[1], (pen, w, h) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = line;
    pen.lineWidth = 2;
    for (let i = 1; i < cols; i += 1) {
      const x = (i / cols) * w + (hash(seed * 31 + i) - 0.5) * (w / cols) * 0.3;
      pen.beginPath();
      pen.moveTo(x, 0);
      pen.lineTo(x, h);
      pen.stroke();
      pen.fillStyle = rivet;
      for (let y = 4; y < h; y += 9) pen.fillRect(x + 4, y, 2, 2);
    }
    for (let i = 1; i < rows; i += 1) {
      const y = (i / rows) * h;
      pen.beginPath();
      pen.moveTo(0, y);
      pen.lineTo(w, y);
      pen.stroke();
      pen.fillStyle = rivet;
      for (let x = 3; x < w; x += 9) pen.fillRect(x, y + 4, 2, 2);
    }
    for (let i = 0; i < access; i += 1) {
      const x = hash(seed * 17 + i) * (w - 80) + 20;
      const y = hash(seed * 23 + i) * (h - 60) + 15;
      const pw = 30 + hash(seed * 29 + i) * 40;
      const ph = 18 + hash(seed * 37 + i) * 24;
      pen.strokeRect(x, y, pw, ph);
      pen.fillStyle = rivet;
      for (const [rx, ry] of [[x + 4, y + 4], [x + pw - 6, y + 4], [x + 4, y + ph - 6], [x + pw - 6, y + ph - 6]]) pen.fillRect(rx, ry, 2, 2);
    }
  });
}

// Diagonal hazard stripes, for the ejection handles and the canopy-release plate.
export function stripes(pen, x, y, w, h, a = PAL.yellow, b = PAL.black, band = 0.25) {
  pen.save();
  pen.beginPath();
  pen.rect(x, y, w, h);
  pen.clip();
  pen.fillStyle = a;
  pen.fillRect(x, y, w, h);
  pen.fillStyle = b;
  const step = Math.max(w, h) * band;
  for (let s = -h; s < w + h; s += step * 2) {
    pen.beginPath();
    pen.moveTo(x + s, y + h);
    pen.lineTo(x + s + step, y + h);
    pen.lineTo(x + s + step + h, y);
    pen.lineTo(x + s + h, y);
    pen.closePath();
    pen.fill();
  }
  pen.restore();
}

// Stencil lettering: `words` in the stencil face at `size` pixels, tracked out, in `color`.
export function stencil(pen, words, x, y, size, color = PAL.black, align = 'left', track = 1) {
  text(pen, words, x, y, { font: `700 ${Math.round(size)}px ${STENCIL}`, color, align, base: 'middle', track: `${track}px` });
}

// A decal: a drawn sign that lies on the skin, drawn only where it is painted, never fighting the
// face it lies on.
export function decal(material) {
  material.transparent = true;
  material.depthWrite = false;
  material.polygonOffset = true;
  material.polygonOffsetFactor = -2;
  material.polygonOffsetUnits = -2;
  return material;
}
