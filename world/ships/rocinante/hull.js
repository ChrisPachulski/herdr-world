// The Rocinante's hull: Corvette-class light frigate, once the MCRN Tachi, modelled on the
// Rocinante (The Expanse). The real ship is about 46 m long; scaled to 19.8 m it fits the 20 m
// limit, so it stands on its tail as it lands, drive down and nose toward +y, its decks stacked
// like a tower. Its dorsal face, with the cockpit windows in the sloping nose, looks toward +z; the
// keel and the railgun run up its ventral face at -z; port is -x.
//
// The Tachi lines: a lean wedge, widest at the flared drive skirt and the engineering block, its
// octagonal section narrowing steadily up the crew section into a long flat chisel bow, the top
// third of her, over a straight keel; the shoulder step where the big manoeuvring pods sit and the
// cockpit band set in. Two sets of lines: RINGS, the pressure hull the decks are fitted to, and
// SKIN, the armour over it, which is what is seen from outside and never comes inside RINGS.
// Layered armour slabs, bevelled at their ends and stepped proud of each other, along both flanks
// and the dorsal face; a heavy skirt over the drive and a ledge at the shoulder. Six point-defence
// cannons, a pair of torpedo tubes either side of the bow, the keel railgun with its muzzle proud
// under the chin, the wide drive bell with its rings, four landing legs. The Tachi has no windows:
// where the cockpit sits under the sloping nose the hull is armour plate with a sensor cluster set
// in it, and the cockpit's displays carry the hull cameras' picture. Dark gunmetal with near-black
// plate, the Martian navy's red bands, ROCINANTE up the dorsal face and the hull number on the bow.
//
// The way in: the crew airlock low on the port flank of the engineering block, reached from the
// hangar deck by a dock stair and platform with Tycho-style umbilicals, which stay on the berth.
//
// The lofts, the doorway, the cockpit's screens (WINDOWS, where the panes of a windowed ship would
// be) and the seat are exported for plan.js, which lines the rooms up with them, and for the files
// that build the inside to the same lines.
import { THREE, std, basic, box, cyl, ball, glow, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { strut, nav } from '../../../storyboard/shipkit.js';
import { leg, ground } from '../stock.js';

const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';
const RED = '#C8452C';                              // the Martian navy's red

// The hull's own colours, as the ship file paints it.
export const PAINT = { hull: '#53575C', plate: '#3E4246', dark: '#1F2226', rough: 0.55, metal: 0.25 };
export const ACCENT = RED;

const smooth = (p) => p * p * (3 - 2 * p);
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));

///////////////
// The loft
///////////////

// The dorsal face of the nose slopes back from y = 14.6 to the tip at this rate (z lost a metre
// risen), so the cockpit windows lie in one flat face; `zf(y)` is that face's z at height y.
const SLOPE = { y0: 14.6, z0: 1.85, k: 0.3567 };
const zf = (y) => SLOPE.z0 - (y - SLOPE.y0) * SLOPE.k;
export const TILT = Math.atan(SLOPE.k);             // how far the slope leans back from upright

// The hull's cross-sections, tail to nose: [y, half beam, dorsal z, ventral z, chamfer].
export const RINGS = [
  [2.3, 2.2, 1.7, -1.7, 0.9],                       // the drive shroud's bevel
  [2.75, 2.6, 2.0, -1.9, 0.8],
  [3.1, 2.75, 2.1, -2.0, 0.75],                     // the engineering block
  [7.0, 2.75, 2.1, -2.0, 0.75],
  [7.45, 2.55, 1.98, -1.94, 0.7],                   // the shoulder step, where the big manoeuvring pods sit
  [8.3, 2.25, 1.8, -1.85, 0.6],                     // a slight waist
  [12.6, 2.31, 1.9, -1.85, 0.62],                   // the crew section swelling a little
  [14.4, 2.22, 1.86, -1.85, 0.6],                   // and drawn in again
  [SLOPE.y0, 2.2, zf(SLOPE.y0), -1.85, 0.6],        // the nose's dorsal slope begins
  [14.95, 2.16, zf(14.95), -1.85, 0.59],
  [15.0, 2.08, zf(15.0), -1.85, 0.58],              // the cockpit band, set in
  [16.6, 1.86, zf(16.6), -1.84, 0.52],
  [16.65, 1.93, zf(16.65), -1.84, 0.52],
  [17.6, 1.75, zf(17.6), -1.8, 0.5],
  [19.3, 1.05, 0.18, -1.62, 0.32],                  // the chisel nose, the keel straight under it
  [19.7, 0.62, 0.0, -1.5, 0.18],
];

// The hull's section at height y, read off RINGS.
export function section(y) {
  let i = 0;
  while (i < RINGS.length - 2 && y > RINGS[i + 1][0]) i += 1;
  const [a, b] = [RINGS[i], RINGS[i + 1]];
  const k = clamp((y - a[0]) / (b[0] - a[0]));
  const at = (j) => a[j] + (b[j] - a[j]) * k;
  return { hw: at(1), zf: at(2), zb: at(3), c: at(4) };
}

// The armour skin over RINGS, tail to nose, in the same columns: the skirt flared out over the
// drive, the engineering block (its port flank, with the airlock in it, exactly the pressure
// hull's), then a steady taper in beam and depth to the chisel, where the dorsal face turns down
// the cockpit's slope to the tip. It stands outside RINGS at every height, so no deck shows through.
const CHISEL = 13.6;                                // where the dorsal face turns down into the bow's slope
export const SKIN = [
  [2.2, 2.55, 2.05, -1.95, 0.95],                   // the skirt's lip, drawn in round the drive bell
  [2.45, 2.92, 2.5, -2.32, 0.9],                    // the skirt, flared out over the drive
  [3.1, 2.75, 2.3, -2.0, 0.75],                     // the engineering block
  [7.0, 2.75, 2.3, -2.0, 0.75],
  [7.35, 2.66, 2.28, -1.97, 0.72],                  // the shoulder step, where the big manoeuvring pods sit
  [8.3, 2.62, 2.26, -1.85, 0.7],                    // the crew section, narrowing
  [CHISEL, 2.3, zf(CHISEL), -1.85, 0.62],           // the chisel: the dorsal face turns down the slope
  [SLOPE.y0, 2.24, zf(SLOPE.y0), -1.85, 0.6],
  [14.95, 2.2, zf(14.95), -1.85, 0.59],
  [15.0, 2.13, zf(15.0), -1.85, 0.58],              // the cockpit band, set in
  [16.6, 1.95, zf(16.6), -1.84, 0.52],
  [16.65, 2.0, zf(16.65), -1.84, 0.52],
  [17.6, 1.8, zf(17.6), -1.8, 0.5],
  [19.3, 1.07, 0.18, -1.62, 0.32],                  // the tip, the keel straight under it
  [19.7, 0.64, 0.0, -1.5, 0.18],
];

// The skin's section at height y, read off SKIN as `section` reads RINGS.
export function outer(y) {
  let i = 0;
  while (i < SKIN.length - 2 && y > SKIN[i + 1][0]) i += 1;
  const [a, b] = [SKIN[i], SKIN[i + 1]];
  const k = clamp((y - a[0]) / (b[0] - a[0]));
  const at = (j) => a[j] + (b[j] - a[j]) * k;
  return { hw: at(1), zf: at(2), zb: at(3), c: at(4) };
}

// How far the skin's half beam (or another column) leans in for each metre risen at y.
const lean = (y, key = 'hw') => (outer(y - 0.05)[key] - outer(y + 0.05)[key]) / 0.1;

// Eight corners [x, z] of a chamfered section, going round; `grow` moves them out (in, below 0).
export function corners({ hw, zf: f, zb: b, c }, grow = 0) {
  const [w, front, back] = [hw + grow, f + grow, b - grow];
  return [[w - c, front], [w, front - c], [w, back + c], [w - c, back], [-w + c, back], [-w, back + c], [-w, front - c], [-w + c, front]];
}

// A hull lofted through sections: each band is eight flat facets, both ends capped unless `caps`
// is false. `skip` leaves out one facet, [band, facet], to cut a doorway.
function loft(parent, rings, material, { grow = 0, caps = true, skip = null } = {}) {
  const points = [];
  const faces = [];
  rings.forEach(([y, hw, f, b, c]) => {
    for (const [x, z] of corners({ hw, zf: f, zb: b, c }, grow)) points.push(x, y, z);
  });
  for (let r = 0; r < rings.length - 1; r += 1) {
    for (let k = 0; k < 8; k += 1) {
      if (skip && skip[0] === r && skip[1] === k) continue;
      const a = r * 8 + k;
      const b = r * 8 + ((k + 1) % 8);
      faces.push(a, b, b + 8, a, b + 8, a + 8);
    }
  }
  for (const [r, flip] of caps ? [[0, true], [rings.length - 1, false]] : []) {
    for (let k = 1; k < 7; k += 1) {
      const [a, b, c] = [r * 8, r * 8 + k, r * 8 + k + 1];
      faces.push(...(flip ? [a, c, b] : [a, b, c]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// The middle of a chamfer face of the skin at height y and its outward direction; sx and sz pick
// the corner.
function chamfer(y, sx, sz, out = 0) {
  const s = outer(y);
  const n = [sx * Math.SQRT1_2, 0, sz * Math.SQRT1_2];
  const x = sx * (s.hw - s.c / 2) + n[0] * out;
  const z = (sz > 0 ? s.zf : s.zb) - sz * (s.c / 2) + n[2] * out;
  return { at: [x, y, z], n };
}

// An armour slab lying on a flat face of the hull, which may lean as it rises: `from` and `to` the
// middles of its underside's two ends, `wide` across, `thick` proud of the face, its two ends
// bevelled back by `bevel`. `out` is the face's outward direction, square to y.
function armour(parent, material, from, to, out, wide, thick, bevel = 0.1) {
  const side = [out[2], 0, -out[0]];
  const long = Math.hypot(...[0, 1, 2].map((d) => to[d] - from[d]));
  const p = (t, across, up) => [0, 1, 2].map((d) => from[d] + (to[d] - from[d]) * t + side[d] * across + out[d] * up);
  const [b, w] = [bevel / long, wide / 2];
  const points = [
    p(0, -w, 0), p(0, w, 0), p(1, w, 0), p(1, -w, 0),
    p(b, -w, thick), p(b, w, thick), p(1 - b, w, thick), p(1 - b, -w, thick),
  ];
  const faces = [4, 5, 6, 4, 6, 7, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  // The face's winding is checked once: if the top faces in, turn every face round.
  const n = new THREE.Vector3();
  const [a, c, e] = [4, 5, 6].map((i) => new THREE.Vector3(...points[i]));
  n.crossVectors(c.clone().sub(a), e.clone().sub(a));
  if (n.dot(new THREE.Vector3(...out)) < 0) {
    for (let i = 0; i < faces.length; i += 3) [faces[i + 1], faces[i + 2]] = [faces[i + 2], faces[i + 1]];
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
  }
  return mesh;
}

// The flat faces of the skin at height y: the middle of each and its outward way.
const faceOf = (y, which) => {
  const s = outer(y);
  if (which === 'dorsal') return { at: [0, y, s.zf], out: [0, 0, 1], span: (s.hw - s.c) * 2 };
  if (which === 'ventral') return { at: [0, y, s.zb], out: [0, 0, -1], span: (s.hw - s.c) * 2 };
  const side = which === 'port' ? -1 : 1;
  return { at: [side * s.hw, y, (s.zf + s.zb) / 2], out: [side, 0, 0], span: s.zf - s.zb - s.c * 2 };
};

// A slab on one flat face from y0 to y1, `across` the face's middle and `wide`, following the face
// as it leans in.
function slabOn(g, material, which, y0, y1, across, wide, thick = 0.12) {
  const [a, b] = [faceOf(y0, which), faceOf(y1, which)];
  const side = [a.out[2], 0, -a.out[0]];
  const end = (f) => [f.at[0] + side[0] * across, f.at[1], f.at[2] + side[2] * across];
  return armour(g, material, end(a), end(b), a.out, wide, thick, Math.min(0.14, (y1 - y0) * 0.06));
}

///////////////
// Fittings
///////////////

// A point-defence cannon: a squat mount on a chamfer, a ball turret and twin barrels.
function pdc(g, m, y, sx, sz) {
  const { at, n } = chamfer(y, sx, sz, 0.04);
  const mount = new THREE.Group();
  mount.position.set(...at);
  mount.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...n));
  g.add(mount);
  cyl(mount, 0.4, 0.5, 0.2, m.dark, 0, 0.1, 0, 10, false);
  cyl(mount, 0.41, 0.41, 0.06, m.accent, 0, 0.23, 0, 10, false);
  ball(mount, 0.34, m.plate, 0, 0.36, 0, 10, 6, false);
  const centre = at.map((v, i) => v + n[i] * 0.36);
  for (const side of [-1, 1]) {
    const across = [-n[2] * 0.09 * side, 0, n[0] * 0.09 * side];
    const from = centre.map((v, i) => v + across[i]);
    const to = [from[0] + n[0] * 1.0, from[1] + 0.42, from[2] + n[2] * 1.0];
    strut(g, from, to, 0.085, m.dark).castShadow = false;
  }
}

// A cluster of manoeuvring thrusters on a chamfer: a block, its red cap and three nozzles.
// `big` grows it for the four large pods at the shoulder.
function rcs(g, m, y, sx, sz, big = 1) {
  const { at, n } = chamfer(y, sx, sz, 0.12 * big);
  const yaw = Math.atan2(-n[0], n[2]);
  box(g, 0.36 * big, 0.42 * big, 0.36 * big, m.plate, at[0], y, at[2], false).rotation.y = yaw;
  box(g, 0.38 * big, 0.06, 0.38 * big, m.accent, at[0], y + 0.18 * big, at[2], false).rotation.y = yaw;
  cyl(g, 0.06 * big, 0.09 * big, 0.14 * big, m.dark, at[0] + n[0] * 0.24 * big, y, at[2] + n[2] * 0.24 * big, 6, false).rotation.set(Math.PI / 2, 0, yaw);
  cyl(g, 0.06 * big, 0.09 * big, 0.14 * big, m.dark, at[0], y + 0.27 * big, at[2], 6, false);
  cyl(g, 0.06 * big, 0.09 * big, 0.14 * big, m.dark, at[0], y - 0.27 * big, at[2], 6, false);
}

// A group lying on the skin's flat flank (side -1 port, 1 starboard) at height y, leaned in with
// it: its x runs out of the face, its y up the face, its z along the hull's depth.
function flank(g, side, y) {
  const group = new THREE.Group();
  group.position.set(side * outer(y).hw, y, 0);
  group.rotation.z = side * Math.atan(lean(y));
  g.add(group);
  return group;
}

// A band of the navy's red round the hull from y0 to y1.
function band(g, m, y0, y1) {
  const a = outer(y0);
  const b = outer(y1);
  loft(g, [[y0, a.hw, a.zf, a.zb, a.c], [y1, b.hw, b.zf, b.zb, b.c]], m.accent, { grow: 0.025, caps: false });
}

///////////////
// The airlock and its dock
///////////////

// The outer airlock doorway in the port flank of the engineering block: its sill, the middle of
// the sill outside, and its height and half width.
export const DOOR = { y0: 3.3, y1: 5.4, half: 0.62 };
export const SILL = [-2.75, DOOR.y0, 0];
const WALL = -SKIN[2][1];                           // the port flank's face at the doorway
const SOCKET = -1.25;                               // the dock socket's z, aft of the doorway

// The dock stair and platform up to the airlock: the stair's two sides, where its foot and head
// are (its risers run from FOOT down to HEAD), how high each step is, and the platform at the
// sill's height.
export const GANTRY = {
  x: [-5.3, -4.3],
  foot: 5.96,
  head: 1.2,
  rise: 0.22,
  steps: 15,
  platform: { x: [-5.3, -2.85], z: [-1.0, 1.2], y: DOOR.y0 },
};
const TREAD = (GANTRY.foot - GANTRY.head) / (GANTRY.steps - 1);

// The dock stair's height at z: a step up at each riser, from the deck at its foot to the
// platform at its head.
export function stairY(z) {
  const risen = Math.floor(GANTRY.steps - (z - GANTRY.head) / TREAD + 1e-9);
  return GANTRY.rise * clamp(risen, 0, GANTRY.steps);
}

// The parts of a rectangle [y from, y to, z from, z to] on the port flank that lie outside the
// outer doorway.
function aroundDoor([ya, yb, za, zb]) {
  const low = Math.max(ya, DOOR.y0);
  const high = Math.min(yb, DOOR.y1);
  if (low >= high || za >= DOOR.half || zb <= -DOOR.half) return [[ya, yb, za, zb]];
  return [
    [ya, low, za, zb],
    [high, yb, za, zb],
    [low, high, za, -DOOR.half],
    [low, high, DOOR.half, zb],
  ].filter(([a, b, c, d]) => b - a > 1e-6 && d - c > 1e-6);
}

// The same skin with the doorway open in its port flank: the flat port facet of the engineering
// block is left out and laid again round the doorway. Hidden at rest, it stands in for the whole
// hull while the doors are apart.
function holed(parent, material) {
  const group = new THREE.Group();
  group.visible = false;
  parent.add(group);
  loft(group, SKIN, material, { skip: [2, 5] });
  const facet = [SKIN[2][0], SKIN[3][0], SKIN[2][3] + SKIN[2][4], SKIN[2][2] - SKIN[2][4]];
  for (const [ya, yb, za, zb] of aroundDoor(facet)) {
    const piece = new THREE.Mesh(new THREE.PlaneGeometry(zb - za, yb - ya), material);
    piece.rotation.y = -Math.PI / 2;               // faces out of the port flank
    piece.position.set(WALL, (ya + yb) / 2, (za + zb) / 2);
    piece.castShadow = true;
    piece.receiveShadow = true;
    group.add(piece);
  }
  // The doorway's reveal: its jambs, head and sill, through the hull's skin.
  const lining = std('#3A4048', { rough: 0.7, metal: 0.3 });
  for (const side of [-1, 1]) box(group, 0.3, DOOR.y1 - DOOR.y0, 0.04, lining, WALL + 0.15, (DOOR.y0 + DOOR.y1) / 2, side * DOOR.half, false);
  box(group, 0.3, 0.04, DOOR.half * 2, lining, WALL + 0.15, DOOR.y1, 0, false);
  return group;
}

// Black and yellow caution stripes, drawn once.
let stripes = null;
function caution() {
  if (stripes) return stripes;
  stripes = std('#FFFFFF', { rough: 0.6, metal: 0.2 });
  stripes.map = canvasTex(512, 128, (pen, w, h) => {
    pen.fillStyle = '#1A1C1E';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#D9A520';
    for (let x = -h; x < w + h; x += h) {
      pen.beginPath();
      pen.moveTo(x, h);
      pen.lineTo(x + h / 2, h);
      pen.lineTo(x + h, 0);
      pen.lineTo(x + h / 2, 0);
      pen.fill();
    }
  });
  stripes.map.wrapS = THREE.RepeatWrapping;
  stripes.map.generateMipmaps = true;
  stripes.map.minFilter = THREE.LinearMipmapLinearFilter;
  stripes.map.anisotropy = 16;
  return stripes;
}

// A box of caution stripes, its stripes the same width on every face: the texture laid along
// `along` (0 x, 1 y, 2 z) a tile to every four `band` metres, and once across the face.
function striped(g, w, h, d, material, x, y, z, along, band) {
  const made = box(g, w, h, d, material, x, y, z, false);
  const geometry = made.geometry;
  const { position, normal, uv } = geometry.attributes;
  const size = [w, h, d];
  for (let i = 0; i < position.count; i += 1) {
    const p = [position.getX(i), position.getY(i), position.getZ(i)];
    const n = [normal.getX(i), normal.getY(i), normal.getZ(i)].map(Math.abs);
    const facing = n.indexOf(Math.max(...n));
    const a = facing === along ? (along + 1) % 3 : along;
    const b = [0, 1, 2].find((k) => k !== facing && k !== a);
    uv.setXY(i, (p[a] + size[a] / 2) / (band * 4), (p[b] + size[b] / 2) / size[b]);
  }
  uv.needsUpdate = true;
  return made;
}

// The dock: the caution-striped collar round the doorway, the AIRLOCK board and the navy's
// lettering over it, the socket the umbilicals plug into, and the two door leaves.
function airlock(g, m) {
  const lit = (color) => basic(color, { fog: false });
  const x = WALL - 0.05;
  const stripe = caution();
  const [mid, high] = [(DOOR.y0 + DOOR.y1) / 2, DOOR.y1 - DOOR.y0];
  for (const side of [-1, 1]) striped(g, 0.1, high + 0.36, 0.18, stripe, x, mid, side * (DOOR.half + 0.09), 1, 0.18);
  striped(g, 0.1, 0.18, DOOR.half * 2 + 0.36, stripe, x, DOOR.y1 + 0.09, 0, 2, 0.18);
  box(g, 0.12, 0.08, DOOR.half * 2 + 0.36, m.dark, x, DOOR.y0 - 0.04, 0, false);
  sign(g, 1.1, 0.26, (pen, w, h) => {
    pen.fillStyle = RED;
    pen.fillRect(0, 0, w, h);
    text(pen, 'AIRLOCK', w * 0.5, h * 0.55, { font: `700 ${Math.round(h * 0.6)}px ${FACE}`, color: '#F2EEE6', align: 'center', base: 'middle', track: '3px' });
  }, { x: WALL - 0.06, y: 6.2, z: 0, ry: -Math.PI / 2, ppm: 120 });
  // The navy's board, worn: the Tachi's old name ghosting through the patch painted over it, the
  // new number stencilled on the patch, the paint chipped and streaked.
  sign(g, 1.1, 0.2, (pen, w, h) => {
    pen.fillStyle = '#20262C';
    pen.fillRect(0, 0, w, h);
    text(pen, 'MCRN  ·  TACHI', w * 0.5, h * 0.55, { font: `600 ${Math.round(h * 0.5)}px ${FACE}`, color: '#3A4148', align: 'center', base: 'middle', track: '3px' });
    pen.fillStyle = 'rgba(30, 34, 39, 0.82)';
    pen.fillRect(w * 0.36, h * 0.1, w * 0.5, h * 0.8);
    text(pen, 'MCRN  ·  ECF 270', w * 0.5, h * 0.55, { font: `600 ${Math.round(h * 0.5)}px ${FACE}`, color: 'rgba(216, 220, 224, 0.85)', align: 'center', base: 'middle', track: '3px' });
    for (let i = 0; i < 40; i += 1) {
      const [cx, cy] = [Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, Math.abs(Math.sin(i * 78.233) * 43758.5453) % 1];
      pen.fillStyle = i % 3 === 0 ? 'rgba(120, 112, 100, 0.55)' : 'rgba(10, 12, 14, 0.5)';
      pen.fillRect(cx * w, cy * h, 1 + (i % 4), 1 + (i % 3));
    }
    for (let i = 0; i < 6; i += 1) {
      pen.fillStyle = 'rgba(70, 58, 44, 0.25)';
      pen.fillRect(w * (0.1 + i * 0.15), h * 0.6, 2, h * 0.4);
    }
  }, { x: WALL - 0.06, y: 5.82, z: 0, ry: -Math.PI / 2, ppm: 120 });
  nav(g, WALL - 0.12, 6.55, 0.62, '#FFB13B');
  // The dock socket beside the doorway, where the umbilicals plug in, with its lamp.
  box(g, 0.14, 0.5, 0.36, m.dark, WALL - 0.07, 3.75, SOCKET, false);
  for (const z of [SOCKET - 0.1, SOCKET + 0.1]) cyl(g, 0.07, 0.07, 0.08, m.plate, WALL - 0.16, 3.7, z, 8, false).rotation.z = Math.PI / 2;
  box(g, 0.02, 0.05, 0.12, lit('#5BFF8E'), WALL - 0.15, 3.95, SOCKET, false);
  // The two leaves, parting along z: each a plate with its seam, its frame and its hand-hold.
  const leaves = [-1, 1].map((side) => {
    const leaf = new THREE.Group();
    leaf.position.set(WALL - 0.06, mid, side * DOOR.half / 2);
    g.add(leaf);
    box(leaf, 0.06, high, DOOR.half, m.plate, 0, 0, 0, false);
    sign(leaf, DOOR.half - 0.04, high - 0.04, (pen, w, h) => {
      pen.fillStyle = '#5A626A';
      pen.fillRect(0, 0, w, h);
      pen.strokeStyle = '#2A3036';
      pen.lineWidth = w * 0.04;
      pen.strokeRect(w * 0.1, h * 0.05, w * 0.8, h * 0.9);
      pen.fillStyle = '#C8452C';
      pen.fillRect(w * 0.1, h * 0.46, w * 0.8, h * 0.03);
      pen.fillStyle = '#20262C';
      pen.fillRect(side < 0 ? w * 0.72 : w * 0.12, h * 0.36, w * 0.16, h * 0.24);
    }, { x: -0.032, ry: -Math.PI / 2, ppm: 100 });
    return leaf;
  });
  return leaves;
}

// The dock stair and platform, left on the berth when the ship flies: stringers and treads with
// yellow nosings, handrails both sides, the grated platform on four columns, its rail and two lamp
// posts, and the two umbilicals from the platform to the socket beside the doorway.
function gantry(g, m) {
  const lit = (color) => basic(color, { fog: false });
  const dock = ground(g);
  const steel = std('#4A5058', { rough: 0.6, metal: 0.5 });
  const grate = std('#3B4148', { rough: 0.7, metal: 0.4 });
  const yellow = std('#D9A520', { rough: 0.6, metal: 0.2 });
  const { x: [x0, x1], foot, head, rise, steps, platform: P } = GANTRY;
  const cx = (x0 + x1) / 2;
  const wide = x1 - x0;
  // Stringers either side, from the deck at the foot to the platform at the head.
  for (const x of [x0 + 0.04, x1 - 0.04]) strut(dock, [x, 0.12, foot + 0.3], [x, P.y - 0.1, head - 0.05], 0.12, steel);
  // Treads, each with its nosing, each reaching under the riser of the next so no gap is left.
  for (let k = 1; k < steps; k += 1) {
    const z = foot - (k - 1) * TREAD - TREAD / 2;
    box(dock, wide - 0.1, 0.05, TREAD + 0.01, grate, cx, k * rise - 0.025, z, false);
    box(dock, wide - 0.1, 0.03, 0.05, yellow, cx, k * rise - 0.01, z + TREAD / 2 - 0.03, false);
  }
  // Handrails: posts and a rail up each side, the newel posts at the foot.
  for (const x of [x0, x1]) {
    strut(dock, [x, 1.0, foot + 0.2], [x, P.y + 1.0, head], 0.05, yellow);
    for (let k = 0; k <= 3; k += 1) {
      const z = foot + 0.2 - (k * (foot + 0.2 - head)) / 3;
      const y = stairY(z - 0.01);
      box(dock, 0.05, 1.0, 0.05, steel, x, y + 0.5, z, false);
    }
  }
  // The platform: a grated deck on its frame, four columns and their cross braces.
  const [pw, pd] = [P.x[1] - P.x[0], P.z[1] - P.z[0]];
  const [px, pz] = [(P.x[0] + P.x[1]) / 2, (P.z[0] + P.z[1]) / 2];
  box(dock, pw, 0.08, pd, grate, px, P.y - 0.04, pz);
  box(dock, pw + 0.04, 0.16, 0.06, steel, px, P.y - 0.12, P.z[0], false);
  box(dock, pw + 0.04, 0.16, 0.06, steel, px, P.y - 0.12, P.z[1], false);
  for (let x = P.x[0] + 0.3; x < P.x[1]; x += 0.45) box(dock, 0.02, 0.01, pd - 0.1, steel, x, P.y + 0.005, pz, false);
  for (const [x, z] of [[P.x[0] + 0.1, P.z[0] + 0.1], [P.x[0] + 0.1, P.z[1] - 0.1], [P.x[1] - 0.15, P.z[0] + 0.1], [P.x[1] - 0.15, P.z[1] - 0.1]]) box(dock, 0.14, P.y - 0.08, 0.14, steel, x, (P.y - 0.08) / 2, z);
  strut(dock, [P.x[0] + 0.1, 0.3, P.z[0] + 0.1], [P.x[1] - 0.15, P.y - 0.3, P.z[0] + 0.1], 0.06, steel);
  strut(dock, [P.x[0] + 0.1, 0.3, P.z[1] - 0.1], [P.x[1] - 0.15, P.y - 0.3, P.z[1] - 0.1], 0.06, steel);
  // Its rail on the three open sides, leaving the stair's head and the doorway open.
  const rail = (a, b) => {
    strut(dock, [a[0], P.y + 1.0, a[1]], [b[0], P.y + 1.0, b[1]], 0.05, yellow);
    strut(dock, [a[0], P.y + 0.5, a[1]], [b[0], P.y + 0.5, b[1]], 0.035, steel);
  };
  rail([P.x[0], P.z[0]], [P.x[0], P.z[1]]);
  rail([P.x[0], P.z[0]], [P.x[1], P.z[0]]);
  rail([x1, P.z[1]], [P.x[1] - 0.9, P.z[1]]);
  for (const [x, z] of [[P.x[0], P.z[0]], [P.x[1], P.z[0]], [P.x[1] - 0.9, P.z[1]], [x1, P.z[1]]]) box(dock, 0.05, 1.0, 0.05, steel, x, P.y + 0.5, z, false);
  // Two lamp posts at the platform's outer corners.
  for (const z of [P.z[0], P.z[1]]) {
    box(dock, 0.06, 1.7, 0.06, steel, P.x[0] + 0.05, P.y + 0.85, z, false);
    box(dock, 0.16, 0.08, 0.16, m.dark, P.x[0] + 0.05, P.y + 1.74, z, false);
    box(dock, 0.12, 0.02, 0.12, lit('#FFE9C8'), P.x[0] + 0.05, P.y + 1.69, z, false);
  }
  // The umbilicals: two heavy hoses from a junction box at the platform's aft corner, along its
  // aft edge, clear of the way from the stair to the door, up to the dock socket.
  box(dock, 0.4, 0.5, 0.4, m.dark, P.x[0] + 0.35, P.y + 0.25, P.z[0] + 0.3, false);
  box(dock, 0.02, 0.06, 0.12, lit('#FFB13B'), P.x[0] + 0.56, P.y + 0.38, P.z[0] + 0.3, false);
  const hose = std('#23272B', { rough: 0.8, metal: 0.1, flat: false });
  for (const [k, z] of [[0, SOCKET - 0.1], [1, SOCKET + 0.1]]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(P.x[0] + 0.56, P.y + 0.2, P.z[0] + 0.22 + k * 0.16),
      new THREE.Vector3(P.x[0] + 1.2, P.y + 0.08, P.z[0] + 0.12 + k * 0.1),
      new THREE.Vector3(P.x[1] - 0.3, P.y + 0.12, P.z[0] + 0.12 + k * 0.1),
      new THREE.Vector3(WALL - 0.2, 3.7, z),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.055, 6), hose);
    dock.add(tube);
  }
  return dock;
}

///////////////
// The cockpit windows
///////////////

// The armoured windows in the sloping dorsal face of the nose, in the hull's coordinates: the wide
// main pane, a side pane either side of it, and the slit above, behind the armoured bar. Each is
// [x from, x to, y from, y to] on the slope. plan.js carries them into the room.
export const WINDOWS = {
  slope: SLOPE,
  main: [-0.74, 0.74, 15.56, 16.42],
  sides: [[-1.34, -0.86, 15.64, 16.32], [0.86, 1.34, 15.64, 16.32]],
  slit: [-0.66, 0.66, 16.56, 16.76],
  bar: [16.44, 16.54],
};

// A point on the slope at x and height y, `out` metres beyond it along its outward way.
export function onSlope(x, y, out = 0) {
  return [x, y + out * Math.sin(TILT), zf(y) + out * Math.cos(TILT)];
}

// A flat piece lying in the slope from [x0, x1] and [y0, y1], `out` beyond its face.
function slopePlate(parent, material, [x0, x1, y0, y1], out, thick = 0) {
  const long = (y1 - y0) / Math.cos(TILT);
  const at = onSlope((x0 + x1) / 2, (y0 + y1) / 2, out);
  const mesh = thick > 0 ? box(parent, x1 - x0, long, thick, material, ...at, false) : new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, long), material);
  if (!(thick > 0)) {
    mesh.position.set(...at);
    parent.add(mesh);
  }
  mesh.rotation.x = -TILT;
  return mesh;
}

///////////////
// The seat
///////////////

// Alex's crash couch on the flight deck leans back, so the pilot looks up the slope through the
// armoured windows, this far above level.
export const UP = 0.39;
const EYE = [0, 15.8, 0.1];
export const SEAT = { eye: EYE, look: [0, EYE[1] + 20 * Math.sin(UP), EYE[2] + 20 * Math.cos(UP)], light: { color: '#D8E6FF', intensity: 1.1 } };

///////////////
// Build
///////////////

export function build(g, m) {
  const lit = (color) => basic(color, { fog: false });
  const shell = loft(g, SKIN, m.hull);
  const opened = holed(g, m.hull);
  const slab = m.plate.clone();                    // the upper layer of armour, a shade darker
  slab.color.offsetHSL(0, 0, -0.04);

  // The engineering block's armour: the starboard flank whole, the port flank fore and aft of
  // the airlock (its face's middle is 0.15 to dorsal of the doorway's), and the dorsal and ventral
  // faces.
  slabOn(g, slab, 'starboard', 3.5, 6.8, 0, 2.3);
  slabOn(g, m.plate, 'starboard', 3.8, 6.5, 0, 1.5, 0.22);
  slabOn(g, slab, 'port', 3.5, 6.8, -1.08, 0.3);
  slabOn(g, slab, 'port', 3.5, 6.8, 0.88, 0.3);
  slabOn(g, slab, 'port', 5.95, 6.8, -0.15, 1.6, 0.05);
  for (const which of ['dorsal', 'ventral']) {
    slabOn(g, slab, which, 3.5, 5.0, 0, 2.3);
    slabOn(g, slab, which, 5.2, 6.8, 0, 2.3);
    slabOn(g, m.plate, which, 5.45, 6.55, 0, 1.4, 0.2);
  }
  // The crew section's: two long slabs up each flank, layered, and two up the dorsal face either
  // side of the name.
  for (const which of ['port', 'starboard']) {
    slabOn(g, m.plate, which, 8.6, 12.3, 0, 2.2);
    slabOn(g, slab, which, 9.0, 11.9, 0.1, 1.5, 0.22);
    slabOn(g, m.plate, which, 9.4, 11.5, 0.15, 0.9, 0.3);
    slabOn(g, m.plate, which, 12.55, 14.25, 0, 2.2);
    slabOn(g, slab, which, 12.75, 14.05, 0, 1.4, 0.2);
  }
  for (const side of [-1, 1]) {
    slabOn(g, m.plate, 'dorsal', 8.6, 12.3, side * 0.98, 1.0);
    slabOn(g, m.plate, 'dorsal', 12.5, CHISEL - 0.1, side * 0.98, 1.0);
    slabOn(g, slab, 'ventral', 8.6, 14.25, side * 1.05, 0.8);
  }

  // The navy's red bands: at the shoulder, and under the cockpit band. Under the shoulder's band,
  // the heavy ledge the crew section steps in from; and round the top of the drive, the skirt, a
  // deep collar of plate over the bell with its ribs.
  band(g, m, 8.0, 8.25);
  band(g, m, 14.45, 14.6);
  for (const [y0, y1, grow] of [[7.55, 8.0, 0.16], [7.8, 8.0, 0.24]]) {
    const [a, b] = [outer(y0), outer(y1)];
    loft(g, [[y0, a.hw, a.zf, a.zb, a.c], [y1, b.hw, b.zf, b.zb, b.c]], m.plate, { grow, caps: true });
  }
  for (const [y0, y1, grow] of [[2.2, 3.1, 0.14], [2.2, 2.45, 0.24]]) {
    const [a, b] = [outer(y0), outer(y1)];
    loft(g, [[y0, a.hw, a.zf, a.zb, a.c], [y1, b.hw, b.zf, b.zb, b.c]], grow > 0.2 ? m.dark : m.plate, { grow, caps: true });
  }

  // Over the cockpit, no windows: a field of armour plate in its frame, the plates stepped, and a
  // sensor cluster set in it (the hull cameras the cockpit's displays carry, two domes and the
  // range finder's lens).
  const W = WINDOWS;
  slopePlate(g, m.dark, [-1.5, 1.5, 15.48, 16.84], 0.01);
  slopePlate(g, m.plate, [W.main[0], W.main[1], W.main[2], (W.main[2] + W.main[3]) / 2 - 0.02], 0.05, 0.08);
  slopePlate(g, slab, [W.main[0], W.main[1], (W.main[2] + W.main[3]) / 2 + 0.02, W.main[3]], 0.05, 0.11);
  for (const pane of W.sides) slopePlate(g, slab, pane, 0.05, 0.1);
  slopePlate(g, m.plate, W.slit, 0.05, 0.08);
  slopePlate(g, m.plate, [-1.42, 1.42, W.bar[0], W.bar[1]], 0.06, 0.12);
  const lens = lit('#0E2A36');
  for (const [x, y, r] of [[-0.42, 16.0, 0.09], [0.42, 16.0, 0.09], [0, 16.16, 0.06]]) {
    const at = onSlope(x, y, 0.12);
    ball(g, r, m.dark, ...at, 8, 6, false);
    ball(g, r * 0.55, lens, at[0], at[1] + r * 0.4 * Math.sin(TILT), at[2] + r * 0.6, 8, 6, false);
  }
  slopePlate(g, m.dark, [-0.14, 0.14, 15.74, 15.86], 0.12, 0.06);
  slopePlate(g, lens, [-0.1, 0.1, 15.76, 15.84], 0.155);
  // The chisel face of the bow over it: two plates stepped one on the other up the slope to the
  // nose.
  slopePlate(g, slab, [-1.25, 1.25, 17.05, 18.7], 0.04, 0.14);
  slopePlate(g, m.plate, [-0.85, 0.85, 17.25, 19.1], 0.12, 0.1);
  slopePlate(g, m.accent, [-1.0, 1.0, 16.9, 16.98], 0.03, 0.03);
  for (const x of [-0.8, 0.8]) slopePlate(g, m.plate, [x - 0.06, x + 0.06, 15.5, 16.44], 0.05, 0.07);
  for (const x of [-1.42, 1.42]) slopePlate(g, m.plate, [x - 0.05, x + 0.05, 15.4, 16.9], 0.05, 0.1);
  slopePlate(g, m.plate, [-1.42, 1.42, 15.4, 15.5], 0.05, 0.09);

  // The keel railgun runs up the ventral face and stands proud under the chin.
  const keel = outer(10).zb;
  box(g, 0.6, 14.4, 0.7, m.dark, 0, 12.35, keel + 0.04);
  box(g, 0.8, 0.6, 0.56, m.plate, 0, 19.5, keel - 0.12);
  for (const side of [-1, 1]) box(g, 0.06, 0.3, 0.6, m.accent, side * 0.42, 19.62, keel - 0.12, false);
  box(g, 0.3, 0.02, 0.3, lit('#0E1C26'), 0, 19.81, keel - 0.12, false);
  for (const y of [7.0, 10.0, 13.0, 16.0]) box(g, 0.74, 0.3, 0.5, m.plate, 0, y, keel - 0.12, false);

  // On each flank of the bow, leaning in with it: the red bar, the hull number, and the torpedo
  // launcher door over them, a black recess in a pale raised frame with a red lip.
  const rim = std('#A2A8AE', { rough: 0.5, metal: 0.3 });
  const recess = std('#0A0C0E', { rough: 0.9, metal: 0.1 });
  for (const side of [-1, 1]) {
    const bow = flank(g, side, 17.15);
    box(bow, 0.03, 0.08, 1.1, m.accent, side * 0.015, -0.32, -0.45, false);
    sign(bow, 1.1, 0.34, (pen, w, h) => {
      const font = fitFont(pen, 'ECF 270', w * 0.86, Math.round(h * 0.7), FACE, 700, 4);
      text(pen, 'ECF 270', w * 0.5, h * 0.55, { font, color: '#E4E2DA', align: 'center', base: 'middle', track: '4px' });
    }, { x: side * 0.012, z: -0.45, ry: side * Math.PI / 2, ppm: 120, transparent: true });
    // The two torpedo tubes, side by side in their armoured housing: each a round mouth with its
    // rim standing out of the flank and the dark bore behind it.
    const [tall, wide] = [0.66, 0.78];
    const tubes = flank(g, side, 18.0);
    box(tubes, 0.1, tall, wide, m.plate, side * 0.05, 0, -0.62, false);
    box(tubes, 0.11, 0.07, wide + 0.06, m.accent, side * 0.055, tall / 2 + 0.035, -0.62, false);
    for (const dz of [-0.19, 0.19]) {
      cyl(tubes, 0.17, 0.17, 0.16, rim, side * 0.12, 0, -0.62 + dz, 12, false).rotation.z = Math.PI / 2;
      cyl(tubes, 0.13, 0.13, 0.02, recess, side * 0.205, 0, -0.62 + dz, 12, false).rotation.z = Math.PI / 2;
    }
  }

  // Point-defence cannons: a pair at the bow by the keel, a pair amidships, a pair aft.
  for (const sx of [-1, 1]) {
    pdc(g, m, 16.6, sx, -1);
    pdc(g, m, 11.4, sx, 1);
    pdc(g, m, 5.6, sx, -1);
  }
  // Manoeuvring thrusters: the four big pods at the shoulder, and clusters at all four corners
  // fore and aft.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      rcs(g, m, 7.65, sx, sz, 1.45);
      rcs(g, m, 18.4, sx, sz);
      rcs(g, m, 4.2, sx, sz);
    }
  }

  // The name up the dorsal face, lying in it as it leans back.
  const NAME = { y: 10.9, long: 4.4 };
  const name = sign(g, NAME.long, 0.62, (pen, w, h) => {
    const font = fitFont(pen, 'ROCINANTE', w * 0.86, Math.round(h * 0.72), FACE, 700, 6);
    text(pen, 'ROCINANTE', w * 0.5, h * 0.62, { font, color: '#E4E2DA', align: 'center', base: 'middle', track: '6px' });
    pen.fillStyle = RED;
    pen.fillRect(w * 0.05, h * 0.08, w * 0.9, h * 0.08);
  }, { x: 0, y: NAME.y, z: outer(NAME.y).zf + 0.02, rz: Math.PI / 2, ppm: 120, transparent: true });
  name.rotation.x = -Math.atan(lean(NAME.y, 'zf'));

  // The Epstein drive: the shroud ring under the skirt's lip, the wide bell flaring nearly to the
  // deck with its two reinforcing rings and its heavy lip, and the inner disc that glows when it
  // burns.
  const BELL = { top: 2.0, foot: 0.24, neck: 1.3, mouth: 2.35 };
  const bellR = (y) => BELL.mouth + (BELL.neck - BELL.mouth) * (y - BELL.foot) / (BELL.top - BELL.foot);
  const bell = std('#2B2E32', { rough: 0.4, metal: 0.65 });
  cyl(g, 1.75, 1.75, 0.22, m.plate, 0, 2.1, 0, 20);
  cyl(g, BELL.neck, BELL.mouth, BELL.top - BELL.foot, bell, 0, (BELL.top + BELL.foot) / 2, 0, 28);
  for (const y of [1.0, 1.6]) cyl(g, bellR(y) + 0.05, bellR(y) + 0.05, 0.1, m.plate, 0, y, 0, 28, false);
  cyl(g, BELL.mouth + 0.12, BELL.mouth + 0.12, 0.18, m.plate, 0, BELL.foot + 0.09, 0, 28);
  cyl(g, BELL.mouth + 0.13, BELL.mouth + 0.13, 0.04, m.accent, 0, BELL.foot + 0.2, 0, 28, false);
  const core = basic('#1A2C3C', { fog: false });
  cyl(g, BELL.mouth - 0.1, BELL.mouth - 0.1, 0.02, core, 0, BELL.foot - 0.02, 0, 28, false);
  const flame = glow(g, '#BFE4FF', 4.5, 0, 0.1, 0, 0);
  flame.visible = false;
  flame.scale.setScalar(0.001);                    // out, so the berth measures the hull, not the plume

  // Four landing legs at the corners of the engineering block, each folding up into its root.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const top = [sx * 2.3, 3.8, sz * 1.65];
      const foot = [sx * 3.3, 0.22, sz * 2.55];
      const gear = leg(g, top);
      strut(gear, top, foot, 0.3, m.dark);
      strut(gear, [sx * 1.7, 2.35, sz * 1.25], [sx * 2.95, 1.45, sz * 2.25], 0.18, m.plate);
      cyl(gear, 0.45, 0.5, 0.18, m.dark, foot[0], 0.09, foot[2], 10);
    }
  }

  // The airlock with its dock, and the dock stair and platform on the berth.
  const leaves = airlock(g, m);
  gantry(g, m);

  nav(g, -outer(9).hw - 0.08, 9.0, 0, '#FF4B3E');
  nav(g, outer(9).hw + 0.08, 9.0, 0, '#52FF8A');
  ball(g, 0.09, lit('#F4F7FF'), 0, 19.72, -0.7, 8, 6, false);  // the white light on the nose, its halo kept under 20 m
  glow(g, '#F4F7FF', 0.55, 0, 19.72, -0.7, 0.9);
  return { leaves, crossing: [shell], opened, drive: { core, flame } };
}

///////////////
// What moves
///////////////

// The outer airlock doors: the leaves part over the first 0.6 of `ajar`, and while they are apart
// the hull with the doorway cut stands in for the whole one.
export function doors(ajar, parts) {
  if (!parts?.leaves) return;
  const open = smooth(clamp(ajar / 0.6));
  parts.leaves.forEach((leaf, i) => {
    leaf.position.z = (i ? 1 : -1) * (DOOR.half / 2 + (DOOR.half + 0.06) * open);
  });
  const apart = ajar > 0.005;
  for (const mesh of parts.crossing) mesh.visible = !apart;
  parts.opened.visible = apart;
}

// The drive's glow: dark at 0, the inner disc white-blue and a flare under the bell at 1.
const COLD = new THREE.Color('#1A2C3C');
const HOT = new THREE.Color('#DDF2FF');
export function burn(parts, level) {
  const drive = parts?.drive;
  if (!drive) return;
  const k = clamp(level);
  drive.core.color.copy(COLD).lerp(HOT, k);
  drive.flame.visible = k > 0.02;
  drive.flame.material.opacity = k;
  drive.flame.scale.setScalar(k > 0.02 ? 4.5 * (0.6 + 0.8 * k) : 0.001);
}
