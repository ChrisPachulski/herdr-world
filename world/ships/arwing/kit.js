// The Arwing's own materials and fittings, shared by every file in this folder: the palette, the
// cockpit's surfaces, a batch that merges static parts by material, the solids the airframe is
// lofted from (the pod, the blades, the wing panels, the tail fin), which the hull and the flight's
// wingmen both build from so they keep one silhouette, the canopy's glass and frame, which the hull
// and the room both hang on the hinge, the plain canvas drawings the HUD and the screens are made of
// (a framed screen, a bar, corner brackets, stencil lettering), and `motion`: what the canopy, the
// boost and the barrel roll are doing, which the hull, the cockpit, the HUD and the flight all read.
//
// Everything is built from generic shapes and this world's own wording: bars, rings, brackets and
// plain text. No emblem, logo, lettering or character from the games is drawn anywhere; the
// markings are plain discs, dashes and plates in the source's places and colours.
import { THREE, std, basic, place, text } from '../../../storyboard/rig.js';
import { palette, roundedBox, wear } from '../../../storyboard/shipkit.js';
import { OPEN, BUBBLE, HINGE, STAND, DECK, LANDING, SKIN, SPINE, BLADE, TAILFIN, wingAt, WALKER_RISE } from './plan.js';

// The colours. Outside (frames 01-08): the white airframe with grey panel lines and inset plates,
// the bare metal of the nose cap, the saturated royal blue of the blades with their darker blue
// lines and grey slots, the yellow-gold wing spikes, the dark blue canopy glass in its white frame,
// the green lamp at the canopy's aft top, the orange and red marks, the engine's blue-white bloom.
// Inside (25, 26): charcoal walls and seat, the silver frame, the amber lamp behind the seat, the
// green and cyan screens, the hazard plates, the teal of the canopy's bars seen from the seat, the
// pink-capped grips and green hoses of the lineage cockpit (29). The HUD (11, 12): orange-yellow
// shield, cyan hits with gold rings, a pale blue boost bar, green corner brackets. The bolts follow
// the laser's level: blue, green, pink-red, each with a white core (09, 10, 12).
//
// The keys the files not yet rebuilt still read (hud, green, blue, glass, pane, pod, podGlow,
// diffuser, stand, tub, lining, trim) are kept until no file reads them.
export const PAL = {
  hull: '#EEF0F2',
  plate: '#C3C9D0',
  line: '#8E96A0',
  dark: '#363C46',
  metal: '#9AA0A8',
  blade: '#2C5BD6',
  bladeLine: '#1C3C9A',
  slot: '#8E96A2',
  spike: '#E2B630',
  canopy: '#10284A',
  frame: '#F2F4F6',
  lamp: '#3DFF7A',
  orange: '#F08A1E',
  mark: '#D8262C',
  bloom: '#BFE4FF',
  charcoal: '#2E3238',
  wall: '#3A3F47',
  seat: '#1E2126',
  silver: '#B9C0C8',
  amberLamp: '#FFB43A',
  screenGreen: '#6CFF6A',
  screenCyan: '#39E0FF',
  teal: '#3FD6B0',
  pink: '#FF6FA8',
  hose: '#4E8A5A',
  shield: '#FFB21E',
  hits: '#39E6FF',
  ring: '#E8C048',
  boostBar: '#9AD8FF',
  reticle: '#6DFF6A',
  swirl: '#BFE6FF',
  liftGreen: '#3E8E3A',
  deckBlue: '#2A5FB0',
  tub: '#2A2E34',
  lining: '#3A3F47',
  trim: '#4A5059',
  accent: '#2C5BD6',
  pod: '#2C5BD6',
  podGlow: '#0A1A40',
  diffuser: '#5AA8FF',
  hud: '#6DFF6A',
  green: '#6DFFA8',
  blue: '#7CCBFF',
  red: '#FF4B3E',
  amber: '#FFB627',
  white: '#E6EEFF',
  stand: '#6E7682',
  hazard: '#E8C21E',
  glass: '#10284A',
  pane: '#6F96BE',
  screen: '#04101C',
};
// The bolts' colours at each laser level, and their white core.
export const BOLTS = { blue: '#4FA8FF', green: '#5CFF6A', pink: '#FF4F7A', core: '#FFFFFF' };
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';
// The hull's paint, as arwing.js hands it to the ship kit.
export const PAINT = { hull: PAL.hull, plate: PAL.plate, dark: PAL.dark, rough: 0.4, metal: 0.05 };

const TAU = Math.PI * 2;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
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

// The light that fills the cockpit between its lamps: the cool sky over the glass, the tub's grey below.
palette('arwing', {
  sky: new THREE.Color('#B7C1D2').multiplyScalar(0.5),
  ground: new THREE.Color('#65717D').multiplyScalar(0.35),
  ahead: new THREE.Color('#000000'),
});

// How the photographed sets are laid aboard: a military fighter kept in good order, so little grime
// and hardly a chip. The sets move the relief and the shine; each surface keeps its own colour.
const KEPT = { ship: 'arwing', ahead: 0, dirt: '#1B1F26', scale: 1.4, grime: 0.12, chips: 0.002, relief: 0.12, spread: 0.12 };
const ENAMEL = { ...KEPT, set: 'plastic', setScale: 0.4, setStrength: [0.8, 3, 1.4] };
const BRUSHED = { ...KEPT, set: 'metal', setScale: 0.3, setStrength: [1.5, 2, 1.4], mirror: 0.5 };
const HIDE = { ...KEPT, set: 'leather', setScale: 0.35, setStrength: [0.9, 5, 2], chips: 0 };
const STEEL = { ...KEPT, set: 'steel', setScale: 0.8, setStrength: [0.5, 1.4, 1] };
const fitted = (color, look, how) => wear(std(color, { flat: false, ...look }), how);

let shared = null;
// The surfaces the cockpit is lined and fitted with (frames 25, 26): charcoal walls and tub, a
// slightly lighter grey for the console faces, near-black frames, the dark seat cushions, the
// silver canopy frame as seen from inside; the canopy's tint, seen from inside, a cool blue-grey
// over what lies beyond. The screens and lamps light the room; these surfaces stay dark.
export function surfaces() {
  if (shared) return shared;
  shared = {
    tub: fitted(PAL.charcoal, { rough: 0.8, side: THREE.BackSide }, ENAMEL),
    lining: fitted(PAL.wall, { rough: 0.8 }, ENAMEL),
    panel: fitted(PAL.trim, { rough: 0.6, metal: 0.15 }, ENAMEL),
    dark: fitted('#24272C', { rough: 0.6, metal: 0.2 }, ENAMEL),
    frame: fitted('#1A1D21', { rough: 0.5, metal: 0.4 }, BRUSHED),
    silver: fitted(PAL.silver, { rough: 0.35, metal: 0.6 }, BRUSHED),
    cushion: fitted(PAL.seat, { rough: 0.85 }, HIDE),
    stand: fitted(PAL.stand, { rough: 0.7, metal: 0.25 }, STEEL),
    hazard: fitted(PAL.hazard, { rough: 0.6 }, ENAMEL),
    pane: basic(PAL.pane, { opacity: 0.18, side: THREE.BackSide, fog: false }),
  };
  return shared;
}

const lamps = new Map();
// A lamp that glows in its own colour, unlit by the room.
export function lit(color) {
  if (!lamps.has(color)) lamps.set(color, basic(color, { fog: false }));
  return lamps.get(color);
}

///////////////
// Building
///////////////

// Whether `parent` is part of the room (stock.js zones), not of the hull or of what stands beside it.
function aboard(parent) {
  for (let at = parent; at; at = at.parent) if (at.userData.zone) return true;
  return false;
}

// A placed box (BoxGeometry's corners, un-indexed) with its edges eased, the same size in the same
// place. One that `runs` on along its depth into the next length keeps its two ends square, so no
// notch opens at the joint. Slivers, and the heavy scenery far outside the glass, are returned as
// they were.
function eased(box, runs) {
  const at = box.attributes.position;
  const [all, low, back, across, over] = [0, 1, 2, 4, 8].map((i) => new THREE.Vector3().fromBufferAttribute(at, i));
  const sides = [over, low, back].map((other) => all.clone().sub(other));
  const size = sides.map((side) => side.length());
  const thin = Math.min(...size);
  if (thin < 0.01 || thin > 0.1 || Math.max(...size) > 3) return box;
  const middle = across.add(over).multiplyScalar(0.5);
  const placed = new THREE.Matrix4().makeBasis(...sides.map((side) => side.normalize())).setPosition(middle);
  const radius = Math.min(0.012, thin * 0.3);
  return (runs ? easedLength(...size, radius) : roundedBox(...size, radius)).applyMatrix4(placed);
}

// A length of w by h along z, d long: its four long edges rounded, its ends square.
function easedLength(w, h, d, r) {
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  const round = corners.flatMap(([sx, sy], quarter) => [0, 1, 2].map((step) => {
    const angle = (quarter + step / 2) * (Math.PI / 2);
    const n = [Math.cos(angle), Math.sin(angle), 0];
    return { n, p: [sx * (w / 2 - r) + r * n[0], sy * (h / 2 - r) + r * n[1]] };
  }));
  const positions = [];
  const normals = [];
  const face = (...ends) => {
    for (const [p, z, n] of ends) {
      positions.push(...p, z);
      normals.push(...n);
    }
  };
  const z = d / 2;
  round.forEach((a, i) => {
    const b = round[(i + 1) % round.length];
    face([a.p, -z, a.n], [b.p, -z, b.n], [b.p, z, b.n], [a.p, -z, a.n], [b.p, z, b.n], [a.p, z, a.n]);
    if (i < 1 || i > round.length - 2) return;
    face([round[0].p, z, [0, 0, 1]], [a.p, z, [0, 0, 1]], [b.p, z, [0, 0, 1]]);
    face([round[0].p, -z, [0, 0, -1]], [b.p, -z, [0, 0, -1]], [a.p, -z, [0, 0, -1]]);
  });
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
}

// Static parts, gathered by material and merged into one mesh each when done: a cockpit with many
// small parts stays at a few draw calls. Boxes and bars laid aboard come out with eased edges;
// the hull's and the hangar deck's, seen from metres off, stay square, and so does a box that takes
// no light or carries a picture.
export function batch() {
  const lots = new Map();
  const boxes = new Map();                          // each box laid, and whether it runs on into the next
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const spot = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  // Add a geometry, placed at x, y, z and turned (yaw ry, then pitch rx, then roll rz).
  function add(geometry, material, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    euler.set(rx, ry, rz, 'YXZ');
    g.applyMatrix4(matrix.compose(spot.set(x, y, z), turn.setFromEuler(euler), one));
    if (!g.attributes.normal) g.computeVertexNormals();
    if (geometry.type === 'BoxGeometry') boxes.set(g, false);
    if (!lots.has(material)) lots.set(material, []);
    lots.get(material).push(g);
    return g;
  }
  // Add a geometry already placed by a matrix.
  function put(geometry, material, placed) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.applyMatrix4(placed);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (geometry.type === 'BoxGeometry') boxes.set(g, false);
    if (!lots.has(material)) lots.set(material, []);
    lots.get(material).push(g);
    return g;
  }
  // A box of w by h running from a to b, longer by `grow` so that corners close.
  function bar(a, b, w, h, material, grow = 0) {
    boxes.set(put(new THREE.BoxGeometry(w, h, 1), material, barMatrix(a, b, grow)), grow < 0.024);
  }
  // Merge everything added into `parent`, one mesh for each material. Returns the meshes.
  function done(parent, shadow = true) {
    const made = [];
    const near = aboard(parent);
    for (const [material, laid] of lots) {
      const ease = near && material.isMeshStandardMaterial && !material.map;
      const list = laid.map((g) => (ease && boxes.has(g) ? eased(g, boxes.get(g)) : g));
      const count = list.reduce((sum, g) => sum + g.attributes.position.count, 0);
      const position = new Float32Array(count * 3);
      const normal = new Float32Array(count * 3);
      const uv = new Float32Array(count * 2);
      let k = 0;
      for (const g of list) {
        position.set(g.attributes.position.array, k * 3);
        normal.set(g.attributes.normal.array, k * 3);
        if (g.attributes.uv) uv.set(g.attributes.uv.array, k * 2);
        k += g.attributes.position.count;
        g.dispose();
      }
      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
      merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
      merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      merged.computeBoundingSphere();
      made.push(place(parent, new THREE.Mesh(merged, material), 0, 0, 0, shadow));
    }
    lots.clear();
    boxes.clear();
    return made;
  }
  return { add, put, bar, done };
}

const ALONG = new THREE.Vector3(0, 0, 1);
// The matrix that stretches a unit-long box along z into a bar from a to b.
export function barMatrix(a, b, grow = 0) {
  const from = new THREE.Vector3(...a);
  const way = new THREE.Vector3(...b).sub(from);
  const length = way.length() + grow;
  const at = from.clone().addScaledVector(way, 0.5);
  const turn = new THREE.Quaternion().setFromUnitVectors(ALONG, way.normalize());
  return new THREE.Matrix4().compose(at, turn, new THREE.Vector3(1, 1, length));
}

// A bar of w by h running from a to b, as its own mesh.
export function bar(parent, a, b, w, h, material, grow = 0, shadow = true) {
  const mesh = place(parent, new THREE.Mesh(new THREE.BoxGeometry(w, h, 1), material), 0, 0, 0, shadow);
  barMatrix(a, b, grow).decompose(mesh.position, mesh.quaternion, mesh.scale);
  return mesh;
}

// A square bar t across from a to b, in the parent's own coordinates.
export function rod(parent, a, b, t, material) {
  return bar(parent, a, b, t, t, material, 0, false);
}

// One ring of the body: eight points, anticlockwise seen from the nose: the side, the shoulder, the
// top, the other shoulder and side, and three round the belly. `flat` 0 rounds the belly; 1 lays
// it flat, so the side is a hard chine over a flat underside.
export function ring(hw, yc, top, bot, sx, sy, flat = 0) {
  const out = 0.8 + 0.15 * flat;
  const low = 0.92 + 0.08 * flat;
  return [
    [hw, yc], [hw * sx, yc + top * sy], [0, yc + top], [-hw * sx, yc + top * sy],
    [-hw, yc], [-hw * out, yc - bot * low], [0, yc - bot], [hw * out, yc - bot * low],
  ];
}

// The geometry of a skin stretched through rings that run from tail to nose, each { z, pts }.
// open(i, j) leaves out the face between rings i and i + 1 along edge j. Both ends are capped.
export function loftShape(rings, open = () => false) {
  const points = [];
  const face = (a, b, c) => points.push(...a, ...b, ...c);
  const at = (r, j) => [r.pts[j % r.pts.length][0], r.pts[j % r.pts.length][1], r.z];
  for (let i = 0; i + 1 < rings.length; i += 1) {
    for (let j = 0; j < rings[i].pts.length; j += 1) {
      if (open(i, j)) continue;
      face(at(rings[i], j), at(rings[i], j + 1), at(rings[i + 1], j));
      face(at(rings[i], j + 1), at(rings[i + 1], j + 1), at(rings[i + 1], j));
    }
  }
  for (const [r, aft] of [[rings[0], true], [rings[rings.length - 1], false]]) {
    const n = r.pts.length;
    const mid = [r.pts.reduce((s, p) => s + p[0], 0) / n, r.pts.reduce((s, p) => s + p[1], 0) / n, r.z];
    for (let j = 0; j < n; j += 1) {
      if (aft) face(mid, at(r, j + 1), at(r, j));
      else face(mid, at(r, j), at(r, j + 1));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// The same skin as a mesh in `parent`.
export function loft(parent, rings, material, open, shadow = true) {
  return place(parent, new THREE.Mesh(loftShape(rings, open), material), 0, 0, 0, shadow);
}

// The canopy bubble's section at one ring, from the left sill over the top to the right: `n` + 1
// points on a half ellipse of half-width hw over the sill at yb, h high.
export function arc(hw, yb, h, n = 6) {
  return Array.from({ length: n + 1 }, (_, k) => [hw * Math.cos((k * Math.PI) / n), yb + h * Math.sin((k * Math.PI) / n)]);
}

// The canopy's section at one ring: the left sill, the left edge of the flat top, its middle, its
// right edge, the right sill; the sides lean in to the top, whose half-width is `top` of the sill's
// (plan.js BUBBLE). Five points, so its faces are 0 the left side, 1 and 2 the top's halves, 3 the
// right side.
export const TOP = 0.62;                            // the top's half-width as a share of the sill's, where a row gives none
export function facets(hw, yb, h, top = TOP) {
  return [[hw, yb], [hw * top, yb + h], [0, yb + h], [-hw * top, yb + h], [-hw, yb]];
}

// The canopy's rows, with a row added at each z in `cuts` (each value of it in line between its
// neighbours), so a pane can be cut there.
function bubbleRows(cuts = []) {
  const rows = BUBBLE.map((row) => [...row]);
  for (const z of cuts) {
    const i = rows.findIndex((row) => row[0] > z);
    if (i <= 0) continue;
    const [a, b] = [rows[i - 1], rows[i]];
    const k = (z - a[0]) / (b[0] - a[0]);
    rows.splice(i, 0, a.map((v, j) => v + (b[j] - v) * k));
  }
  return rows;
}

// The canopy's rings in the hinge's own coordinates, grown by `grow` about the sill's middle and
// raised by `lift` (just under 1 sits inside the hull's glass), with a ring added at each z in
// `cuts` so a pane can be cut there.
export function canopyRings(grow = 1, cuts = [], lift = 0) {
  const [hx, hy, hz] = HINGE;
  return bubbleRows(cuts).map(([z, hw, yb, h, top]) => ({ z: z - hz, pts: facets(hw * grow, yb + lift, h * grow, top).map(([x, y]) => [x - hx, y - hy]) }));
}

// The canopy's frame, in the hinge's own coordinates, into a batch (frames 01, 05, 08, 25): a broad
// flat rail along each sill, a bar along each edge of the flat top, a broad band across the top
// where it breaks down into the front pane, the front pane's two side bars down to the nose, the
// band across the aft end against the tail fin, and two ribs across the top over and behind the
// seat. The hull uses the full frame. The room's fitting uses a slim translucent profile for the
// structure above the sill, with the separate exterior frame left out of the window pass.
const pilotFrame = basic(PAL.teal, { opacity: 0.28, fog: false, depthWrite: false });
export function canopyFrame(kit, material, thick = 0, wide = 1) {
  const [hx, hy, hz] = HINGE;
  const at = (x, y, z) => [x - hx, y - hy, z - hz];
  const rows = BUBBLE;
  const pilot = thick > 0;
  const edgeMaterial = pilot ? pilotFrame : material;
  const rail = 0.07 * wide + thick;
  const edge = pilot ? 0.02 : 0.04;
  for (const side of [-1, 1]) {
    for (let i = 0; i + 1 < rows.length; i += 1) {
      const [za, wa, ya, ha, ta] = rows[i];
      const [zb, wb, yb, hb, tb] = rows[i + 1];
      kit.bar(at(side * wa, ya + 0.02, za), at(side * wb, yb + 0.02, zb), rail, rail * 0.6, material, rail);
      const [ea, eb] = [facets(wa, ya, ha, ta)[1], facets(wb, yb, hb, tb)[1]];
      kit.bar(at(side * ea[0], ea[1], za), at(side * eb[0], eb[1], zb), edge, edge, edgeMaterial, edge);
    }
  }
  // The bands across: the aft end, two ribs over the seat and behind it, and the broad one where
  // the flat top breaks down into the front pane.
  const crown = rows.findIndex((row) => row[0] >= 0.95);
  const ends = [[rows[0][0] + 0.03, 0.08], [rows[crown][0], 0.09]];
  const bands = pilot ? ends : [...ends, [-1.2, 0.05], [-0.25, 0.05]];
  for (const [z, band] of bands) {
    const [, hw, yb, h, top] = bubbleRows([z]).find((row) => Math.abs(row[0] - z) < 1e-9) ?? rows[crown];
    kit.put(ribShape(facets(hw, yb, h, top), pilot ? edge : band * wide, pilot ? edge : 0.05), edgeMaterial, new THREE.Matrix4().makeTranslation(-hx, -hy, z - hz));
  }
}

///////////////
// The airframe's solids
///////////////

// One section of the pod (plan.js SKIN): nine points, over the top from the left shoulder chine to
// the right one, then down the right flank and under the flat keel back to the left. Same order as
// `ring` below, so loftShape faces it outward.
export function skinRing([, b, yb, c, yc, s, ys, t, yt]) {
  return [[s, ys], [t, yt], [0, yt + SPINE * Math.min(1, t / 0.3)], [-t, yt], [-s, ys], [-c, yc], [-b, yb], [b, yb], [c, yc]];
}
// The pod's rings from tail to nose, as loftShape takes them. Faces j 1 and 2 between rings i and
// i + 1 are the flat top's two halves; open(i, j) leaves them out over the cockpit well (WELL lies
// between rings 3 and 5).
export const skinRings = () => SKIN.map((row) => ({ z: row[0], pts: skinRing(row) }));
export const WELL_RINGS = [3, 5];

// One section of a blade (plan.js BLADE) about its own middle, `side` +1 for the blade on the
// pilot's left: the widest point of the face toward +x, the ridge, the widest point of the face
// toward -x, and the blunt keel's two corners. Five points, in the same turning order as the pod's
// on either side (moving the middle mirrors nothing).
export function bladeRing([, w, yb, ym, yt], side = 1) {
  const keel = w * BLADE.keel;
  const x = side * BLADE.x;
  return [[x + w, ym], [x, yt], [x - w, ym], [x - keel, yb], [x + keel, yb]];
}
// A blade's rings from its aft point to its fore point.
export const bladeRings = (side = 1) => BLADE.rows.map((row) => ({ z: row[0], pts: bladeRing(row, side) }));

// A wing panel (plan.js WINGS inner, outer or spike) on the pilot's left (side +1) or its mirror:
// its outline laid at the wing's middle height and thickness along the span (plan.js wingAt), as a
// closed slab with a top, a bottom and its edges. `proud` lifts it by that much (a plate laid on
// the wing's top or bottom), `thick` overrides the thickness.
export function wingPanel(outline, side = 1, { proud = 0, thick = null } = {}) {
  const tris = THREE.ShapeUtils.triangulateShape(outline.map(([x, z]) => new THREE.Vector2(x, z)), []);
  const at = ([x, z], up) => {
    const { y, thick: t } = wingAt(x);
    return [side * x, y + proud + (up * (thick ?? t)) / 2, z];
  };
  const solid = slabFaces();
  for (const [a, b, c] of tris) {
    solid.face(...[a, b, c].map((k) => at(outline[k], 1)), [0, 1, 0]);
    solid.face(...[a, b, c].map((k) => at(outline[k], -1)), [0, -1, 0]);
  }
  rim(outline, (p, q, [nx, nz]) => solid.face(at(p, 1), at(q, 1), at(q, -1), [side * nx, 0, nz], at(p, -1)));
  return solid.done();
}

export function finHalf(z, y) {
  const { outline, root, top } = TAILFIN;
  const ys = outline.map(([, y]) => y);
  const [low, high] = [Math.min(...ys), Math.max(...ys)];
  const taper = clamp((z + 4.62) / 0.53, 0.14, 1);
  return taper * (root + (top - root) * ((y - low) / (high - low)));
}

// The tail fin is a closed wedge that thins at its trailing point.
export function finShape() {
  const { outline } = TAILFIN;
  const tris = THREE.ShapeUtils.triangulateShape(outline.map(([z, y]) => new THREE.Vector2(z, y)), []);
  const at = ([z, y], side) => [side * finHalf(z, y), y, z];
  const solid = slabFaces();
  for (const [a, b, c] of tris) {
    solid.face(...[a, b, c].map((k) => at(outline[k], 1)), [1, 0, 0]);
    solid.face(...[a, b, c].map((k) => at(outline[k], -1)), [-1, 0, 0]);
  }
  rim(outline, (p, q, [nz, ny]) => solid.face(at(p, 1), at(q, 1), at(q, -1), [0, ny, nz], at(p, -1)));
  return solid.done();
}

// Faces gathered one at a time, each turned to face `want` (a direction it should face outward);
// a fourth point makes it a quad of two faces.
function slabFaces() {
  const v = [];
  const [ab, ac, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  function tri(a, b, c, want) {
    ab.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    ac.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    n.crossVectors(ab, ac);
    if (n.x * want[0] + n.y * want[1] + n.z * want[2] < 0) v.push(...a, ...c, ...b);
    else v.push(...a, ...b, ...c);
  }
  function face(a, b, c, want, d = null) {
    tri(a, b, c, want);
    if (d) tri(a, c, d, want);
  }
  function done() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    geometry.computeVertexNormals();
    return geometry;
  }
  return { face, done };
}

// Each edge of a flat outline with the way out of it, in the outline's own two coordinates.
function rim(outline, each) {
  let area = 0;
  for (let k = 0; k < outline.length; k += 1) {
    const [p, q] = [outline[k], outline[(k + 1) % outline.length]];
    area += p[0] * q[1] - q[0] * p[1];
  }
  const turn = area > 0 ? 1 : -1;
  for (let k = 0; k < outline.length; k += 1) {
    const [p, q] = [outline[k], outline[(k + 1) % outline.length]];
    each(p, q, [turn * (q[1] - p[1]), -turn * (q[0] - p[0])]);
  }
}

// A rib round a section: the band between the section's points and the same points drawn in by
// `deep` toward its middle, `wide` along z, its corners mitred so the segments meet without steps.
export function ribShape(points, wide, deep) {
  const n = points.length;
  const inner = points.map(([x, y], i) => {
    const [px, py] = points[Math.max(0, i - 1)];
    const [nx, ny] = points[Math.min(n - 1, i + 1)];
    const [tx, ty] = [nx - px, ny - py];
    const len = Math.hypot(tx, ty) || 1;
    let [ox, oy] = [ty / len, -tx / len];
    if (ox * x + oy * (y - points[0][1]) > 0) [ox, oy] = [-ox, -oy];
    return [x + ox * deep, y + oy * deep];
  });
  const v = [];
  const quad = (a, b, c, d) => v.push(...a, ...b, ...c, ...a, ...c, ...d);
  const front = wide / 2;
  for (let i = 0; i + 1 < n; i += 1) {
    const [o0, o1, i0, i1] = [points[i], points[i + 1], inner[i], inner[i + 1]];
    quad([...o0, front], [...o1, front], [...i1, front], [...i0, front]);
    quad([...o1, -front], [...o0, -front], [...i0, -front], [...i1, -front]);
    quad([...i0, front], [...i1, front], [...i1, -front], [...i0, -front]);
    quad([...o1, front], [...o0, front], [...o0, -front], [...o1, -front]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geometry.computeVertexNormals();
  return geometry;
}

///////////////
// Drawings
///////////////

// A screen: a dark face, a thin border, and a title along its top in small stencil letters.
export function hudFrame(pen, w, h, { title = '', color = '#3A5570', back = PAL.screen, edge = '#1C3550' } = {}) {
  pen.fillStyle = back;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = edge;
  pen.lineWidth = Math.max(1, Math.min(w, h) * 0.012);
  pen.strokeRect(pen.lineWidth, pen.lineWidth, w - 2 * pen.lineWidth, h - 2 * pen.lineWidth);
  if (title) stencil(pen, title, w * 0.06, h * 0.13, h * 0.09, color);
}

// A bar gauge from (x, y), w by h, filled to `value` (0 to 1): `segments` cells with gaps, or one
// solid bar when none, over a dark back, in `color`.
export function barGauge(pen, x, y, w, h, value, { segments = 0, color = PAL.hud, back = '#0A1A14', edge = null } = {}) {
  pen.fillStyle = back;
  pen.fillRect(x, y, w, h);
  const v = clamp(value);
  pen.fillStyle = color;
  if (!segments) {
    pen.fillRect(x, y, w * v, h);
  } else {
    const gap = w * 0.012;
    const cell = (w - gap * (segments - 1)) / segments;
    const lit = Math.round(v * segments);
    for (let k = 0; k < lit; k += 1) pen.fillRect(x + k * (cell + gap), y, cell, h);
  }
  if (edge) {
    pen.strokeStyle = edge;
    pen.lineWidth = Math.max(1, h * 0.08);
    pen.strokeRect(x, y, w, h);
  }
}

// Four corner brackets round a square `half` either side of (cx, cy), each arm `arm` long.
export function brackets(pen, cx, cy, half, arm, color = PAL.hud, width = 2) {
  pen.strokeStyle = color;
  pen.lineWidth = width;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    pen.beginPath();
    pen.moveTo(cx + sx * half, cy + sy * (half - arm));
    pen.lineTo(cx + sx * half, cy + sy * half);
    pen.lineTo(cx + sx * (half - arm), cy + sy * half);
    pen.stroke();
  }
}

// Plain stencil lettering, `size` pixels high.
export function stencil(pen, words, x, y, size, color = '#9FB6CC', align = 'left') {
  text(pen, words, x, y, { font: `700 ${Math.round(size)}px ${FACE}`, color, align, track: `${Math.max(1, Math.round(size * 0.12))}px` });
}

// The boost bar's colour as it empties: blue, then amber, then red.
export function boostColor(meter) {
  if (meter > 0.5) return PAL.blue;
  if (meter > 0.2) return PAL.amber;
  return PAL.red;
}

///////////////
// Motion
///////////////

// What the Arwing is doing, kept here so that the hull, the cockpit, the HUD and the flight all
// read the same numbers. `track` brings it up to date every frame aboard (arwing.js idle); the
// controls set the rest.
//   now       seconds, the last frame seen
//   phase     drive.phase
//   inside    the feet are in the cockpit: on the sill pad inboard of the gate, on the seat pad, or
//             on the way between them over the rim
//   ajar      how open the engine has the "doors", eased, 0 to 1 (hull.js doors)
//   shut      how far the canopy has come down over the seated owner, 0 open to 1 shut
//   padAt     when the feet were first seen on the seat pad, or null
//   leaving   the climb out is under way: the canopy pops open
//   boostAt   when the last boost was fired
//   boost     the boost's strength now, 0 to 1
//   meter     the boost meter, 1 full, draining as a boost fires and refilling after
//   denied    when the boost button was last pressed with the meter not full
//   pressed   the boost button's count at its last press, so a press fires once
//   boosts    how many boosts have fired; rolls, how many barrel rolls have finished
//   roll      the barrel roll's turn now, radians, 0 at rest
//   firedAt   when the twin lasers last fired; shots, how many times
export const motion = {
  now: 0,
  phase: 'docked',
  inside: false,
  ajar: 0,
  shut: 0,
  padAt: null,
  leaving: false,
  boostAt: -Infinity,
  boost: 0,
  meter: 1,
  denied: -Infinity,
  pressed: 0,
  boosts: 0,
  roll: 0,
  rolls: 0,
  rolling: 0,
  firedAt: -Infinity,
  shots: 0,
  trigger: 0,
};

// The boost: the meter drains over DRAIN seconds and refills over FILL; the push comes on over
// RISE, holds while the meter drains, and eases off over EASE. Only a full meter fires.
export const BOOST = { drain: 1.4, fill: 3.0, rise: 0.15, ease: 0.6 };
// The canopy: how long the feet are on the seat pad before it comes down, how long it takes to
// come down, how long to pop open on the climb out; and the height under which the feet are on
// the seat pad (the sill is at 2.66, the pad at 1.50), and how near its middle they stand.
export const CANOPY = { wait: 0.6, down: 1.6, up: 0.7, pad: 2.0 + WALKER_RISE, near: 0.25 };
// The barrel roll's time.
export const ROLL = 1.1;
// The twin lasers: how long a pair of bolts takes to reach where they meet ahead of the nose.
export const LASERS = { flight: 0.35 };

// The boost meter and the push, `since` seconds after a boost was fired.
export function surge(since) {
  if (!(since >= 0)) return { boost: 0, meter: 1 };
  const meter = since < BOOST.drain ? 1 - since / BOOST.drain : clamp((since - BOOST.drain) / BOOST.fill);
  let boost = 0;
  if (since < BOOST.rise) boost = smooth(since / BOOST.rise);
  else if (since < BOOST.drain) boost = 1;
  else boost = 1 - smooth((since - BOOST.drain) / BOOST.ease);
  return { boost, meter };
}

// Fire a boost at t, if the meter is full; `force` fires it anyway (the take-off). Returns whether
// it fired.
export function fire(t = motion.now, force = false) {
  if (!force && surge(t - motion.boostAt).meter < 1) {
    motion.denied = t;
    return false;
  }
  motion.boostAt = t;
  motion.boosts += 1;
  const now = surge(0);
  motion.boost = now.boost;
  motion.meter = now.meter;
  return true;
}

// Controls count presses within a cockpit instance. Shot time feeds the shared exterior effects.
export function shoot(count = 1, t = motion.now, pressed = motion) {
  if (pressed.trigger === count) return false;
  pressed.trigger = count;
  motion.firedAt = t;
  motion.shots += 1;
  return true;
}

// The barrel roll at p (0 to 1) of its time: one full turn, eased in and out, to the left on the
// first and alternately after (`count`, the control's), and back at rest at the end.
export function rollAt(p, count = 1) {
  const side = count % 2 ? 1 : -1;
  if (p >= 1) {
    if (motion.rolling !== count) motion.rolls += 1;
    motion.rolling = count;
    motion.roll = 0;
    return 0;
  }
  motion.roll = side * TAU * smooth(p);
  return motion.roll;
}

// The climb out: the canopy pops open while it is under way.
export function leave(p) {
  motion.leaving = p < 1;
  if (motion.leaving) motion.padAt = null;
}

// How far open the canopy stands, 0 shut to 1 at OPEN. From outside it follows the engine's
// "doors"; with the owner in the cockpit it stands open until they have been on the seat pad a
// moment, and comes down over them.
export function opened() {
  if (motion.phase !== 'docked') return 0;
  return (motion.inside ? 1 : motion.ajar) * (1 - smooth(motion.shut));
}

// The canopy's turn about its hinge now.
export const canopyTurn = () => -OPEN * opened();

// Where the feet are, by their own place and not by the zone the cabin last named (which it keeps
// as the owner steps back out through the gate): in the cockpit, inboard of the gate at the sill
// or below it over the tub; on the seat pad, low and over its middle.
export function inCockpit(feet) {
  if (!feet) return false;
  return feet.x < STAND.gate && feet.x > -1.0 && feet.z > -0.8 && feet.z < STAND.z1 + 0.05 && feet.y > LANDING.seat[1] - 0.2 && feet.y < DECK + 0.3;
}
export function onPad(feet) {
  if (!feet) return false;
  return feet.y < CANOPY.pad && feet.y > LANDING.seat[1] - 0.2 && Math.abs(feet.x - LANDING.seat[0]) < CANOPY.near && Math.abs(feet.z - LANDING.seat[2]) < CANOPY.near;
}

// Bring `motion` up to date at t with what the cabin is doing (contract.md, drive): fire the
// take-off boost as the lift starts, run the boost's meter, and bring the canopy down over the
// owner once they have stood a moment on the seat pad, up again for the climb out or whenever the
// feet are off the pad, and shut it for every phase but docked.
export function track(t, drive = {}) {
  const dt = clamp(t - motion.now, 0, 0.1);
  motion.now = t;
  const phase = drive.phase ?? 'docked';
  if (phase === 'lift' && motion.phase === 'docked') fire(t, true);
  motion.phase = phase;
  const now = surge(t - motion.boostAt);
  motion.boost = now.boost;
  motion.meter = now.meter;
  if (drive.seated || drive.feet) motion.inside = !!drive.seated || inCockpit(drive.feet);
  else if (drive.zone !== undefined) motion.inside = drive.zone === 'cockpit';
  let shut = motion.shut;
  if (phase !== 'docked') {
    shut += dt / CANOPY.down;
  } else if (motion.leaving) {
    shut -= dt / CANOPY.up;
  } else if (drive.seated || (drive.feet ? onPad(drive.feet) : motion.inside)) {
    motion.padAt ??= t;
    if (t - motion.padAt >= CANOPY.wait) shut += dt / CANOPY.down;
  } else {
    motion.padAt = null;
    shut = motion.inside ? shut - dt / CANOPY.up : 0;
  }
  if (!motion.inside && phase === 'docked') {
    motion.padAt = null;
    motion.leaving = false;
  }
  motion.shut = clamp(shut);
  return motion;
}

// Put `motion` back as it is with no one aboard (the tests start from here).
export function rest() {
  Object.assign(motion, { now: 0, phase: 'docked', inside: false, ajar: 0, shut: 0, padAt: null, leaving: false, boostAt: -Infinity, boost: 0, meter: 1, denied: -Infinity, pressed: 0, boosts: 0, roll: 0, rolls: 0, rolling: 0, firedAt: -Infinity, shots: 0, trigger: 0 });
}
