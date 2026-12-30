// The crew gallery: one walk under the terrace all the way round behind its face, where the
// station's droids keep the ships, and each machine's stretch of it, its crew bay. The owner
// walks in from the plaza through a sliding door beside a machine's ramp, or from the stores
// lane through a door at either end, with no cut and no load: the gallery is part of the hall.
// From inside the glass is clear and the hangar is seen through it; from the plaza the same glass
// is a dark mirror, as one-way glass is, so the hall's face stays sleek. That is done with two
// sheets back to back, each drawn from one side only: the outer one reflects the hall (mirror.js),
// the inner one is all but clear. The glass is one smooth sheet with no frames, posts or seams on
// the plaza's side: from the back of one lane end along it, round a rounded corner onto the face,
// all the way round the face, and round the other corner to the back of the other lane end. The
// doors' leaves are cut from the same sheet and slide just behind it.
//
// The gallery is built as a working space: plated floor with its markings, a panelled back wall
// with ribs that carry the ceiling's beams, cable trays and conduits, lit section numbers and
// service points along the walk. In each bay: a console by the glass beside its door that shows
// the machine's sessions and opens the most urgent of them (F, as a ship is boarded), a bench at
// each end of the back wall with racks of parts between them, and a thruster in a cradle under a
// hoist, being worked on, each lit by its own lamp and signed in the machine's colour. Where each
// thing stands is in bowl.js (baysOf, BAY_PARTS), so the walker and the droids keep off it too;
// everything here stays inside those footprints, on the walls, or overhead.
//
// deck.js builds the gallery with the terrace whenever the fleet is laid out again, so the
// module keeps what it built last, for the doors and the consoles.
import { THREE, basic, box, cyl, canvasTex, text, fitFont } from '../storyboard/rig.js';
import { BAY, BAY_WORK, CZ, DOOR_H, STREET, at, baysOf, galleryOf, laneDoorOf, inBay, doorId } from './bowl.js';
import { T, FACE } from './deck.js';
import { STATE_LABEL, nameOf, roster, sinceShort } from './words.js';
import { mirrorMaterials, mirrorGlass, tickMirror } from './mirror.js';
import { bannerMaterial } from './upright.js';
import { CRATE_CELL, HAZARD, WALL_TEX, bar, crateNumbers, dataPlate, dyed, floorPlates, hazard, merge, pegboard, plate, pool, readout, ringPiece, seeded, stencil, wallBand, wallPanels } from './baykit.js';
import { finish, paint as painted, piece } from './blender/models.js';
import { wear, relief } from '../storyboard/wear/wear.js';
import { roundedBox, smoothed } from '../storyboard/wear/round.js';

const TAU = Math.PI * 2;
export const GLASS_TOP = 5.6;                       // metres: the glass's head; the terrace's face runs over it
const LEAF = BAY.door / 2;                          // each leaf's width
const OUT = 0.2;                                    // metres the glass stands out past the plaza's edge
const CORNER = 1.2;                                 // metres: the radius of the rounded corners where the face meets the lane ends
const STEP = 0.1;                                   // metres, at most, between the glass's columns along its line
const BEHIND = 0.03;                                // metres the doors' leaves stand behind the glass, so they slide behind it
const RIB = WALL_TEX.w;                             // metres between the back wall's ribs, one panel of its plating
const OPEN_NEAR = 3.2;                              // metres from a doorway at which it opens for the owner or a droid
const OPEN_TIME = 0.55;                             // seconds for the leaves to slide all the way
const PASS = 0.6;                                   // how far open the doors must be for the feet to go through, as in cabin.js
const SCREEN = { w: 2.5, h: 1.25, tilt: 0.28 };     // the console's screen: metres, and its lean back from upright
// The ceiling's rows of plates, from the glass: which part of the wall's plating (metres up it) each
// is, the second with grilles.
const CEILING = [[0.31, 2.6], [2.6, 4.98], [0.31, 2.6], [0.31, 2.6]];
const TRAY_Y = 5.35;                                // the back wall's cable tray
const PIPES = [4.9, 5.06];                          // and the two conduits under it
const HOIST_Y = BAY.h - 0.95;                       // the hoist's beam, hung under the ceiling's beams
const WARM = '#FFE2BC';                             // the bench lamps' light
const COOL = '#D6EAFF';                             // the floodlights' over the cradle

let built = [];                                     // the bays last built: { bay, name, accent, screen, ... }
let doors = [];                                     // every door last built: { id (bowl.js doorId), at: [x, z], leaves, open, light }
let gallery = null;                                 // the gallery last built (bowl.js galleryOf)
let drawnFor = null;
let lamp = null;                                    // the one real light in the gallery, kept by the owner
// That light, dark until the owner is in the gallery. The hangar has it in the scene from its first
// picture, before there is a gallery: a light more is another shader for everything it could fall on,
// so its coming with the ships had every shader made till then made again.
export function galleryLamp() {
  lamp ??= new THREE.PointLight('#E4F0FF', 0, 18, 1.2);
  return lamp;
}

// The glass's line in plan, as the plaza and the lane see it: from the back of the right-hand
// lane end (x > 0) along that end, round a rounded corner onto the face, all the way round the
// face, and round the other corner to the back of the left-hand end. Each piece is straight or an
// arc, so the sheet is one smooth surface: at(s) gives the point s metres along it and the way the
// glass faces there (toward the plaza or the lane), [x, z, nx, nz]. faceAt(phi) is how far along
// the face's bearing phi is, endAt(side, z) how far along a lane end's z is.
export function glassLine(plan) {
  const { r0, r1 } = galleryOf(plan);
  const R = r0 + OUT;
  const X = STREET + 0.3;
  const fx = X + CORNER;
  const fr = R + CORNER;
  const fz = Math.sqrt(fr * fr - fx * fx);           // each corner's middle, from the hall's middle
  const turn = Math.asin(fx / fr);                    // the bearing where the face meets a corner
  const back = Math.sqrt(r1 * r1 - X * X);            // where each end meets the back wall
  const straight = (x0, z0, x1, z1, nx, nz) => {
    const long = Math.hypot(x1 - x0, z1 - z0);
    return { long, at: (u) => [x0 + ((x1 - x0) * u) / long, z0 + ((z1 - z0) * u) / long, nx, nz] };
  };
  const bend = (cx, cz, r, b0, b1, out) => {
    const long = r * Math.abs(b1 - b0);
    return {
      long,
      r,
      at: (u) => {
        const a = b0 + ((b1 - b0) * u) / long;
        return [cx + r * Math.sin(a), cz + r * Math.cos(a), out * Math.sin(a), out * Math.cos(a)];
      },
    };
  };
  const pieces = [
    straight(X, CZ + back, X, CZ + fz, -1, 0),
    bend(fx, CZ + fz, CORNER, 1.5 * Math.PI, Math.PI + turn, 1),
    bend(0, CZ, R, turn, TAU - turn, -1),
    bend(-fx, CZ + fz, CORNER, Math.PI - turn, 0.5 * Math.PI, 1),
    straight(-X, CZ + fz, -X, CZ + back, 1, 0),
  ];
  let length = 0;
  for (const piece of pieces) {
    piece.s0 = length;
    length += piece.long;
  }
  const at = (s) => {
    const piece = pieces.find((item) => s <= item.s0 + item.long) ?? pieces[pieces.length - 1];
    return piece.at(Math.min(piece.long, Math.max(0, s - piece.s0)));
  };
  return {
    length,
    pieces,
    at,
    R,
    turn,
    faceAt: (phi) => pieces[2].s0 + R * (norm(phi) - turn),
    endAt: (side, z) => (side > 0 ? back - (z - CZ) : pieces[4].s0 + (z - CZ) - fz),
  };
}

// The glass as a sheet along its line from s0 to s1 metres, y0 to y1 high, "off" metres behind the
// line (toward the gallery), facing the plaza's side ("out") or the gallery's ("in"), with the
// doorways ([s0, s1, top]) left open from the floor to their top. Each vertex's normal is the
// line's own, so the sheet reflects as one smooth surface. Its uv runs as text on it reads from
// the plaza's side.
function band(line, s0, s1, y0, y1, { off = 0, side = 'out', holes = [] } = {}) {
  const cuts = [s0, s1];
  for (let s = Math.ceil(s0 / STEP) * STEP; s < s1; s += STEP) cuts.push(s);
  for (const piece of line.pieces) cuts.push(piece.s0);
  for (const [a, c] of holes) cuts.push(a, c);
  const cols = [...new Set(cuts.filter((s) => s >= s0 && s <= s1).map((s) => Math.round(s * 1e5) / 1e5))].sort((a, c) => a - c);
  const rows = [...new Set([y0, y1, ...holes.map((hole) => hole[2]).filter((y) => y > y0 && y < y1)])].sort((a, c) => a - c);
  const position = [];
  const normal = [];
  const uv = [];
  for (const s of cols) {
    const [x, z, nx, nz] = line.at(s);
    const k = side === 'out' ? 1 : -1;
    for (const y of rows) {
      position.push(x - off * nx, y, z - off * nz);
      normal.push(k * nx, 0, k * nz);
      uv.push((s1 - s) / (s1 - s0), (y - y0) / (y1 - y0));
    }
  }
  const index = [];
  const n = rows.length;
  for (let i = 0; i + 1 < cols.length; i += 1) {
    const mid = (cols[i] + cols[i + 1]) / 2;
    for (let j = 0; j + 1 < n; j += 1) {
      const y = (rows[j] + rows[j + 1]) / 2;
      if (holes.some(([a, c, top]) => mid > a && mid < c && y < top)) continue;
      const [a, c, d, e] = [i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1];
      if (side === 'out') index.push(a, d, c, a, e, d);
      else index.push(a, c, d, a, d, e);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}

// A flat piece lying on whatever is under it (a floor, a bench top), w along x by d along z, at
// height y; "repeat" lays its texture once each that many metres along x.
function flat(parent, w, d, material, x, y, z, { turn = 0, repeat = 0 } = {}) {
  const geometry = new THREE.PlaneGeometry(w, d);
  if (repeat) {
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * (w / repeat));
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.set(-Math.PI / 2, 0, turn);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// An upright face, w by h, its middle at (x, y, z), facing -z (toward the glass from a holder in a
// bay, toward the plaza from a door).
function face(parent, w, h, material, x, y, z, turn = Math.PI) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.rotation.y = turn;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// A holder in a bay at (u, v), turned with the gallery's curve there: +x along the gallery, +z in
// toward the back wall.
function holder(parent, bay, u, v) {
  const g = new THREE.Group();
  const [x, z] = inBay(bay, u, v);
  g.position.set(x, 0, z);
  g.rotation.y = bay.phi + u / (bay.front + v);
  parent.add(g);
  return g;
}

// A holder at bearing a and radius r round the hall's middle, turned the same way.
function onRing(parent, a, r, y = 0) {
  const g = new THREE.Group();
  const [x, z] = at(a, r);
  g.position.set(x, y, z);
  g.rotation.y = a;
  parent.add(g);
  return g;
}

// A straight piece between two bearings at radius r (a chord), as a box w deep and h high, its
// middle at height y.
function chord(parent, r, a, b, w, h, y, material) {
  const [x0, z0] = at(a, r);
  const [x1, z1] = at(b, r);
  const long = Math.hypot(x1 - x0, z1 - z0);
  const mesh = box(parent, long, h, w, material, (x0 + x1) / 2, y, (z0 + z1) / 2, false);
  mesh.rotation.y = (a + b) / 2;
  return mesh;
}
// A rod between two bearings at radius r and height y, as a cylinder of radius "rod".
function chordRod(parent, r, a, b, rod, y, material) {
  const [x0, z0] = at(a, r);
  const [x1, z1] = at(b, r);
  const long = Math.hypot(x1 - x0, z1 - z0);
  const mesh = cyl(parent, rod, rod, long, material, (x0 + x1) / 2, y, (z0 + z1) / 2, 8, false);
  mesh.rotation.set(0, (a + b) / 2, Math.PI / 2);
  return mesh;
}

// An arc of thin tube at radius r and height y, from bearing a to b.
function arc(parent, r, y, a, b, material, tube = 0.03) {
  const points = [];
  const n = Math.max(2, Math.ceil(((b - a) * r) / 2));
  for (let i = 0; i <= n; i += 1) {
    const [x, z] = at(a + ((b - a) * i) / n, r);
    points.push(new THREE.Vector3(x, y, z));
  }
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), n * 2, tube, 5), material);
  parent.add(mesh);
  return mesh;
}

// A doorway in the glass at s along its line: the opening, two leaves cut from the same sheet
// that slide just behind it (round the hall's middle on the face, straight along a lane end), and
// inside, behind the glass, deep jambs, a head with the door's state lamp, the leaves' rails, pulls
// and stiles in the machine's colour, and a hazard plate across the threshold either side. On the
// plaza's side nothing stands proud of the glass. "glass" collects the outer leaves for the mirror.
// Returns the group the doorway is built in (+z runs in from the glass, +x along it), each leaf's
// slide (metres along the line) and the state lamp's material.
function doorway(parent, line, s, mats, inside, curved, glass) {
  const g = new THREE.Group();
  const [x, z, nx, nz] = line.at(s);
  g.position.set(x, 0, z);
  g.rotation.y = Math.atan2(-nx, -nz);
  parent.add(g);
  const slides = [-1, 1].map((k) => {
    const pivot = new THREE.Group();
    pivot.userData.keep = true;
    if (curved) pivot.position.set(0, 0, CZ);
    parent.add(pivot);
    const [a, c] = k < 0 ? [s - LEAF - 0.03, s] : [s, s + LEAF + 0.03];
    for (const [material, off, side] of [[mats.mirror, BEHIND, 'out'], [mats.clear, BEHIND + 0.02, 'in']]) {
      const geometry = band(line, a, c, 0, DOOR_H + 0.03, { off, side });
      geometry.translate(-pivot.position.x, 0, -pivot.position.z);
      const sheet = new THREE.Mesh(geometry, material);
      sheet.userData.keep = true;
      if (side === 'in') sheet.renderOrder = 2;
      else glass.push(sheet);
      pivot.add(sheet);
    }
    const holder = new THREE.Group();
    const [hx, hz, hnx, hnz] = line.at(s + (k * LEAF) / 2);
    holder.position.set(hx - pivot.position.x, 0, hz - pivot.position.z);
    holder.rotation.y = Math.atan2(-hnx, -hnz);
    pivot.add(holder);
    const parts = new THREE.Group();
    holder.add(parts);
    for (const y of [0.05, DOOR_H - 0.05]) rail(parts, LEAF - 0.02, 0.1, 0.06, 'x', 0.015, mats.frame, 0, y, 0.17);
    rail(parts, 0.05, DOOR_H - 0.1, 0.06, 'y', 0.015, mats.frame, k * (LEAF / 2 - 0.035), DOOR_H / 2, 0.17);
    box(parts, 0.04, DOOR_H - 0.1, 0.05, mats.accent, -k * (LEAF / 2 - 0.03), DOOR_H / 2, 0.14, false);
    rail(parts, 0.025, 0.7, 0.025, 'y', 0.0125, mats.tool, -k * (LEAF / 2 - 0.14), 1.15, 0.24);   // the pull, inside
    for (const y of [0.85, 1.45]) box(parts, 0.025, 0.025, 0.05, mats.tool, -k * (LEAF / 2 - 0.14), y, 0.22, false);
    merge(parts);
    const [tx, tz] = [-nz, nx];                       // the way along the line, for a straight end
    return curved ? (shift) => { pivot.rotation.y = shift / line.R; } : (shift) => { pivot.position.set(tx * shift, 0, tz * shift); };
  });
  for (const u of [-LEAF - 0.08, LEAF + 0.08]) rail(g, 0.18, GLASS_TOP, 0.36, 'y', 0.035, mats.frame, u, GLASS_TOP / 2, 0.22);
  rail(g, BAY.door + 0.36, 0.16, 0.36, 'x', 0.035, mats.frame, 0, DOOR_H + 0.03, 0.22);
  rail(g, BAY.door + 0.36, 0.12, 0.36, 'x', 0.035, mats.frame, 0, GLASS_TOP - 0.06, 0.22);
  flat(g, BAY.door + 0.2, 0.5, mats.hazard, 0, 0.018, -0.45, { repeat: 0.5 });
  flat(g, BAY.door + 0.2, 0.5, mats.hazard, 0, 0.018, 0.95, { repeat: 0.5 });
  flat(g, BAY.door + 0.2, 0.5, mats.dark, 0, 0.016, 0.25);
  const light = basic('#FFB627', { fog: false });
  const state = box(g, 0.3, 0.06, 0.03, light, 0, DOOR_H + 0.25, 0.41, false);
  state.userData.keep = true;
  face(g, 1.6, 0.28, mats.plate(inside), 0, DOOR_H + 0.48, 0.42, 0);
  return { g, slides, light };
}

// A doorway's name on the plaza's side (upright.js draws it): a banner laid on the glass itself
// over the doorway, following its curve, as wide as the opening and its jambs, from 0.3 m over the
// door's head to at most 0.9 m higher and short of the glass's head; no box, no frame. `side` is
// not used: the callers still pass which way along the line the name once stood beside the door
// (since 3a2ee72 it hangs over it).
const DOOR_NAME = { w: 0.8, gap: 0.3, foot: 0.45, head: 0.2 };  // metres; only head is read (how far under the glass's head the name stops): w, gap and foot are from when it stood beside the door
const WALL_NAME = { w: 0.9, foot: 3.65 };                         // metres: the bay's name on its back wall, across and its foot over the racks
// Gives back its material and the size it is drawn at, for tintBays.
function doorSign(parent, line, s, side, face) {
  // Level over the doorway, the width of the opening and its jambs, between its head and the glass's.
  const half = BAY.door / 2 + 0.17;
  const [a, c] = [s - half, s + half];
  const foot = DOOR_H + 0.3;
  const h = Math.min(0.9, GLASS_TOP - DOOR_NAME.head - foot);
  const sign = new THREE.Mesh(band(line, a, c, foot, foot + h, { off: -0.02 }), bannerMaterial([c - a, h], 200, face, { onTop: false, side: THREE.FrontSide }));
  parent.add(sign);
  return { material: sign.material, size: [c - a, h] };
}

// A rack of shelving against the back wall (bay.glb 'rack'), stocked shelf by shelf with the
// set's crates and bins by the seeded dice, each crate's stencilled number drawn on the flat place
// its front leaves, and the rack's sign on the case over it.
const STOCK = [                                     // bay.glb's crates and bins: width, height, how far back its front's flat place is
  { name: 'crate_a', w: 0.4, h: 0.26, front: -0.28 },
  { name: 'crate_b', w: 0.55, h: 0.34, front: -0.27 },
  { name: 'crate_c', w: 0.7, h: 0.42, front: -0.265 },
  { name: 'crate_d', w: 0.8, h: 0.6, front: -0.265 },
  { name: 'crate_e', w: 0.36, h: 0.5, front: -0.28 },
  { name: 'crate_f', w: 0.62, h: 0.24, front: -0.27 },
  { name: 'bin_a', w: 0.4, h: 0.3 },
  { name: 'bin_b', w: 0.6, h: 0.3 },
];
const SHELVES = [0.175, 1.025, 1.875, 2.725];       // the shelves' tops, as bay/measures.py has them
const SHELF = 1.5;                                  // metres either side of the middle a shelf is clear
function rack(g, part, mats, seed, sign) {
  g.add(painted(piece('bay', 'rack'), { ...mats.models, accent: mats.accent }));
  const rand = seeded(seed);
  for (const y of SHELVES) {
    for (let x = -SHELF;;) {
      if (rand() < 0.14) x += 0.1 + rand() * 0.25;   // now and then a gap
      const item = STOCK[Math.floor(rand() * STOCK.length)];
      if (x + item.w > SHELF) break;
      const thing = painted(piece('bay', item.name), mats.models);
      thing.position.set(x + item.w / 2, y, 0);
      g.add(thing);
      if (item.front) {
        // The number, as wide as the flat place allows at the stencil's own shape.
        const w = Math.min(item.w * 0.6, item.h * 0.45 * CRATE_CELL.aspect);
        crateNumber(g, Math.floor(rand() * CRATE_CELL.count), w, x + item.w / 2, y + item.h / 2, item.front - 0.003, mats.crateNumbers);
      }
      x += item.w + 0.04;
    }
  }
  face(g, 2.24, 0.24, sign, 0, 3.57, -0.332);
}

// A crate's stencilled number: one cell of the numbers' sheet (baykit.js crateNumbers) on a face w
// wide, its middle at (x, y, z), facing -z.
function crateNumber(parent, n, w, x, y, z, material) {
  const geometry = new THREE.PlaneGeometry(w, w / CRATE_CELL.aspect);
  const uv = geometry.attributes.uv;
  const [cx, cy] = [(n % CRATE_CELL.cols) / CRATE_CELL.cols, 1 - (Math.floor(n / CRATE_CELL.cols) + 1) / CRATE_CELL.rows];
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, cx + uv.getX(i) / CRATE_CELL.cols, cy + uv.getY(i) / CRATE_CELL.rows);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.y = Math.PI;
  mesh.position.set(x, y, z);
  parent.add(mesh);
}

// The bench's framing (its tool board's frame and all else in that paint) with the light rolling
// round its bevels, worked out once for the shape every bench shares.
const eased = new WeakMap();
function ease(geometry) {
  if (!eased.has(geometry)) eased.set(geometry, smoothed(geometry, 0.9));
  return eased.get(geometry);
}

// One of the tool board's two steel sheets, w by h, its edges eased and its face at z, its outer
// edges let into the frame: brightest under the bench's lamp and darker toward its foot, laid in its
// corners' colours.
function boardSheet(parent, w, h, material, x, y, z) {
  const deep = 0.012;
  const sheet = block(parent, w, h, deep, 0.005, material, x, y, z + deep / 2);
  const at = sheet.geometry.attributes.position;
  const shade = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i += 1) {
    const up = at.getY(i) / h + 0.5;
    shade.set([0.6 + 0.55 * up, 0.6 + 0.47 * up, 0.6 + 0.35 * up], i * 3);
  }
  sheet.geometry.setAttribute('color', new THREE.BufferAttribute(shade, 3));
}

// A bench along the back wall (bay.glb 'bench', built for the right-hand end and mirrored for the
// left): the tool board's two sheets with their holes and words drawn on them, its sign and the
// diagnostic screen on the flat places it leaves, and its lamp's pool on the top and the floor. Its
// tools are bright steel. +x along the wall, +z to the wall.
function bench(g, part, mats, sign, screen, side) {
  const model = piece('bay', 'bench');
  model.traverse((o) => { if (o.isMesh && o.material.name === 'frame') o.geometry = ease(o.geometry); });
  painted(model, { ...mats.models, steel: mats.toolSteel, frame: mats.benchFrame, accent: mats.accent, lamp: mats.warmLamp });
  model.scale.x = side;
  g.add(model);
  for (const s of [-1, 1]) boardSheet(g, 1.254, 1.262, mats.board, s * 0.629, 1.9, 0.667);
  const glass = face(g, 0.52, 0.32, screen, 0.05 * side, 1.37, 0.337);
  glass.rotation.x = 0.18;
  face(g, 2.5, 1.25, mats.pegboard, 0, 1.9, 0.6665);
  face(g, 1.43, 0.22, sign, 0, 2.72, 0.667);
  flat(g, part.hu * 2 + 0.2, part.hv * 2 + 0.1, mats.warmPool, 0, part.h + 0.004, 0);
  flat(g, part.hu * 2 + 1.2, 1.9, mats.warmPoolFloor, 0, 0.026, -part.hv - 0.8);
}

// The cradle (bay.glb 'cradle', 'thruster' and 'hoist', all on the cradle's origin): the thruster
// lying in two saddles on a low plinth, strapped down, its service panel off and leaning on the
// plinth, a diagnostic unit wired to it, under a hoist that runs on a beam from the glass to the
// back wall and holds it in slings from its lugs. Drawn on the flat places the models leave: the
// plinth's hazard edge and its sign, the unit's screen, the beam's load tag and its striped ends,
// and the thruster's data plate. +x along the gallery, +z to the back wall.
function cradle(g, part, mats, v, signTex, screen) {
  const W = part.hu * 2;
  const D = part.hv * 2;
  g.add(painted(piece('bay', 'cradle'), { ...mats.models, accent: mats.accent, lamp: mats.coolLamp }));
  g.add(painted(piece('bay', 'thruster'), { ...mats.models, accent: mats.accent, lamp: mats.glow }));
  g.add(painted(piece('bay', 'hoist'), { ...mats.models, accent: mats.accent, lamp: mats.coolLamp }));
  for (const [w, d, x, z, turn] of [[W, 0.09, 0, -D / 2 - 0.001, 0], [W, 0.09, 0, D / 2 + 0.001, Math.PI], [D, 0.09, -W / 2 - 0.001, 0, -Math.PI / 2], [D, 0.09, W / 2 + 0.001, 0, Math.PI / 2]]) {
    const stripe = face(g, w, d, mats.hazard, x, 0.19, z, turn);
    const uv = stripe.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * (w / 0.5));
  }
  face(g, 1.5, 0.1, signTex, -0.5, 0.09, -D / 2 - 0.002, Math.PI);
  face(g, 0.36, 0.22, screen, -W / 2 + 0.3, 0.68, -D / 2 + 0.085).rotation.x = 0.35;
  face(g, 0.22, 0.1, mats.dataPlate, -0.98, 1.466, -0.549).rotation.x = Math.PI / 6;
  block(g, 0.9, 0.04, 0.6, 0.015, mats.models.hull, 0.2, 0.35, -(part.hv - 0.05)).rotation.x = 0.2;   // the service panel, off
  const run = BAY.d - 0.9;
  const mid = BAY.d / 2 - v + 0.15;
  for (const s of [-1, 1]) face(g, 0.5, 0.12, mats.hoistTag, s * 0.016, HOIST_Y, mid - run / 2 + 1.2, s > 0 ? Math.PI / 2 : -Math.PI / 2);
  for (const z of [mid - run / 2 + 0.25, mid + run / 2 - 0.25]) {
    for (const s of [-1, 1]) face(g, 0.36, 0.2, mats.hazard, s * 0.017, HOIST_Y, z, s > 0 ? Math.PI / 2 : -Math.PI / 2);
  }
  flat(g, W + 2.4, D + 2.0, mats.coolPool, 0, 0.024, 0);
}

// The console by the glass (bay.glb 'console': pedestals, the sloped top with its keys, the
// screen's housing and the readouts' stands), its screen standing on its glass-side edge facing
// into the gallery (so the owner reads it with the hangar beyond it), a small readout either side,
// and its lamp's pool.
function desk(g, part, mats, screenTex, readoutTex) {
  const W = part.hu * 2;
  const D = part.hv * 2;
  const h = part.h;
  g.add(painted(piece('bay', 'console'), { ...mats.models, top: mats.models.wiped, accent: mats.accent, lamp: mats.lamp }));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
  screen.position.set(0, h + 0.15 + (SCREEN.h / 2) * Math.cos(SCREEN.tilt), -part.hv + 0.25 - (SCREEN.h / 2) * Math.sin(SCREEN.tilt));
  screen.rotation.x = -SCREEN.tilt;
  screen.userData.keep = true;
  g.add(screen);
  for (const s of [-1, 1]) {
    const side = face(g, 0.42, 0.26, readoutTex, s * (W / 2 - 0.2), h + 0.24, -0.05, 0);
    side.rotation.set(-0.5, -s * 0.35, 0, 'YXZ');
  }
  flat(g, W + 1.0, 1.6, mats.coolPoolDim, 0, 0.025, D / 2 + 0.7);
  return screen;
}

// The console's face: the machine's name and its sessions, most urgent first, each with its
// state; or a word that none are open.
function paintScreen(g, w, h, name, rows, accent) {
  g.fillStyle = '#05080D';
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(124,203,255,0.04)';
  for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
  g.fillStyle = accent;
  g.fillRect(28, 28, 8, 64);
  text(g, name.toUpperCase(), 52, 82, { font: fitFont(g, name.toUpperCase(), w - 360, 64, FACE), color: T.wallInk, track: '2px' });
  text(g, 'CREW BAY  ·  SESSIONS', w - 28, 82, { font: `700 28px ${FACE}`, color: T.wallSub, align: 'right', track: '3px' });
  g.fillStyle = T.lineDim;
  g.fillRect(28, 112, w - 56, 2);
  if (!rows.length) {
    text(g, 'NO SESSIONS OPEN ON THIS MACHINE', 52, 200, { font: `700 34px ${FACE}`, color: T.wallSub, track: '2px' });
    return;
  }
  rows.slice(0, 6).forEach((row, i) => {
    const y = 168 + i * 56;
    const color = T.visor[row.status] ?? T.visor.idle;
    g.fillStyle = color;
    g.beginPath();
    g.arc(46, y - 11, 8, 0, Math.PI * 2);
    g.fill();
    text(g, row.name, 70, y, { font: fitFont(g, row.name, w - 470, 34, FACE), color: T.wallInk });
    text(g, `${row.label}  ${row.since}`, w - 28, y, { font: `700 28px ${FACE}`, color, align: 'right', track: '2px' });
  });
  if (rows.length > 6) text(g, `+ ${rows.length - 6} MORE`, 70, 168 + 6 * 56, { font: `700 26px ${FACE}`, color: T.wallSub, track: '2px' });
  text(g, 'F  OPENS THE FIRST', w - 28, h - 26, { font: `700 24px ${FACE}`, color: T.wallSub, align: 'right', track: '3px' });
}

// A part of the gallery with its edges rounded, set down as box() sets one: a rod or a post along
// one axis, its ends flat (rail), or a case standing free, rounded all over (block).
function rail(parent, w, h, d, along, r, material, x, y, z) {
  const mesh = new THREE.Mesh(bar(w, h, d, along, r), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
function block(parent, w, h, d, r, material, x, y, z, steps = 1) {
  const mesh = new THREE.Mesh(roundedBox(w, h, d, r, steps), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// What the gallery's ordinary surfaces are made of, worn (storyboard/wear/wear.js) under the
// hangar's own name, as the grand ramps are (deck.js): scuffed painted steel, bare brushed metal,
// enamel, dark fittings and webbing, each one material whatever the colour (baykit.js dyed), and
// the plating of the back wall and the ceiling, whose drawn seams, fixings and grilles are cut into
// it. Made once and kept however often the gallery is laid out again, so no layout compiles them
// anew.
const HANGAR_WEAR = { ship: 'hangar', ahead: 0, chips: 0, mirror: 0, dirt: '#15181D', bare: '#8A929C' };
let kept = null;
function surfaces(shine) {
  if (kept?.shine === shine) return kept;
  const surface = (rough, metal, shown, how) => {
    const m = wear(new THREE.MeshStandardMaterial({ color: '#FFFFFF', vertexColors: true, roughness: rough, metalness: metal, envMap: shine, envMapIntensity: shown }), { ...HANGAR_WEAR, ...how });
    m.userData.keep = true;
    return m;
  };
  const wallMap = wallPanels();
  wallMap.repeat.set(1 / WALL_TEX.w, 1 / WALL_TEX.h);
  const cut = relief(wallMap.image, { strength: 5, wrap: true });
  if (cut) {
    cut.wrapS = cut.wrapT = THREE.RepeatWrapping;
    cut.repeat.copy(wallMap.repeat);
  }
  const wall = new THREE.MeshStandardMaterial({ vertexColors: true, map: wallMap, normalMap: cut, color: new THREE.Color(1, 1.08, 1.22), roughness: 0.62, metalness: 0.4, envMap: shine, envMapIntensity: 0.45 });
  wear(wall, { ...HANGAR_WEAR, scale: 0.4, grime: 0.3, relief: 0.08, spread: 0.3, fill: 1.6, set: 'steel', setScale: 2.6, setStrength: [1.1, 0.8, 1.2] });
  wall.userData.keep = true;
  kept = {
    shine,
    wall,
    steel: surface(0.5, 0.5, 0.7, { scale: 0.7, grime: 0.35, relief: 0.12, spread: 0.3, fill: 1.6, set: 'steel', setScale: 1.6, setStrength: [1.3, 1, 1.2] }),
    bare: surface(0.36, 0.85, 0.95, { scale: 1, grime: 0.25, relief: 0.1, spread: 0.2, set: 'metal', setScale: 0.6, setStrength: [1, 0.7, 1] }),
    enamel: surface(0.5, 0.2, 0.8, { scale: 1, grime: 0.3, relief: 0.15, spread: 0.25, set: 'steel', setScale: 1.2, setStrength: [0.45, 0.6, 0.9] }),
    dark: surface(0.7, 0.2, 0.5, { scale: 1.5, grime: 0.25, relief: 0.1, spread: 0.2, set: 'plastic', setScale: 0.5, setStrength: [1, 0.8, 1] }),
    web: surface(0.8, 0.05, 0.4, { scale: 1.5, grime: 0.3, relief: 0, spread: 0.1, set: 'canvas', setScale: 0.3, setStrength: [0.8, 1, 1] }),
  };
  return kept;
}

// What the whole gallery is made of; each bay adds its machine's colour and its own signs.
function materials(shine) {
  const worn = surfaces(shine);
  const floorMap = floorPlates();
  floorMap.repeat.set(1 / 2.4, 1 / 2.4);
  floorMap.userData.rough.repeat.copy(floorMap.repeat);
  const glass = mirrorMaterials(shine);
  const lit = (map, o = {}) => new THREE.MeshBasicMaterial({ map, toneMapped: false, fog: false, ...o });
  const light = (color, opacity) => new THREE.MeshBasicMaterial({ map: pool(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const model = (color, rough, metal, o = {}) => finish(color, shine, { rough, metal, ...o });
  const heat = model('#1C1A1A', 0.45, 0.9);
  heat.emissive = new THREE.Color('#FF7A2A');        // the nozzle's metal, still a little warm
  heat.emissiveIntensity = 0.02;
  const paint = (color, opacity = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.1, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  return {
    // bay.glb's paints by name (bay/measures.py PAINTS), as the gallery's own where it has the same
    // thing; its accent and its lit paints are each bay's and each thing's (bench, cradle, console).
    models: {
      body: dyed(worn.steel, '#323B47'),
      frame: dyed(worn.steel, '#444E5B'),
      case: dyed(worn.steel, '#525C69'),
      top: dyed(worn.bare, '#7C8591'),
      wiped: dyed(worn.steel, '#3C444E'),            // the console's top
      dark: dyed(worn.dark, '#1B2026'),
      steel: dyed(worn.bare, '#A7B0BB'),
      brass: dyed(worn.bare, '#C08A3A'),
      yellow: dyed(worn.enamel, HAZARD),
      blue: dyed(worn.enamel, '#3D5A78'),
      rubber: dyed(worn.dark, '#17191C'),
      strap: dyed(worn.web, '#D9781E'),
      sling: dyed(worn.web, '#2F8C48'),
      hull: dyed(worn.enamel, '#D3D7DC'),
      heat,
      glass: model('#05070A', 0.05, 0, { mirror: 1.4, plain: true }),
      crate_grey: dyed(worn.enamel, '#7D8796'),
      crate_green: dyed(worn.enamel, '#6F7D62'),
      crate_tan: dyed(worn.enamel, '#B88A48'),
      crate_blue: dyed(worn.enamel, '#3E6A8E'),
      label: dyed(worn.enamel, '#9AA3AE'),
      chain: dyed(worn.bare, '#5A6069'),
    },
    crateNumbers: new THREE.MeshStandardMaterial({ map: crateNumbers(), transparent: true, depthWrite: false, roughness: 0.8, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -1 }),
    dataPlate: new THREE.MeshStandardMaterial({ map: dataPlate(), roughness: 0.5, metalness: 0.4, envMap: shine, envMapIntensity: 0.6 }),
    mirror: glass.outer,
    clear: glass.inner,
    wallIn: worn.wall,
    ceiling: dyed(worn.wall, new THREE.Color(5.2, 4.3, 3.3)),   // the wall's plating in a lighter paint: it faces away from every light but the gallery's lamp
    floor: new THREE.MeshStandardMaterial({ map: floorMap, roughnessMap: floorMap.userData.rough, color: '#E2E8F0', roughness: 0.95, metalness: 0.45, envMap: shine, envMapIntensity: 0.55 }),
    frame: dyed(worn.steel, '#3A4450'),
    deck: dyed(worn.steel, '#343C47'),
    body: dyed(worn.steel, '#343D49'),
    dark: dyed(worn.steel, '#1A1F27'),
    tool: dyed(worn.bare, '#8FA0B4'),
    case: dyed(worn.steel, '#465060'),
    cable: dyed(worn.dark, '#1E2126'),
    cableBlue: dyed(worn.dark, '#2F5F8F'),
    toolSteel: dyed(worn.bare, '#F4F1EA'),
    benchFrame: dyed(worn.steel, '#5E6976'),
    board: dyed(worn.steel, '#3E4752'),
    pegboard: new THREE.MeshStandardMaterial({ map: pegboard(), transparent: true, depthWrite: false, roughness: 0.75, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -1 }),
    hazard: new THREE.MeshStandardMaterial({ map: hazard(), roughness: 0.7, metalness: 0.15, polygonOffset: true, polygonOffsetFactor: -1 }),
    hoistTag: lit(plate('swl', 512, 128, HAZARD, [['SWL 2 T  ·  HOIST 1', 72, '#F2F5F8', 'center']], { bar: 'under' })),
    paint: paint('#C9D1DB', 0.55),
    yellow: paint(HAZARD, 0.8),
    glow: basic('#9FD8FF', { fog: false }),
    strip: basic('#BFE0FF', { opacity: 0.9, fog: false }),
    lamp: basic('#EAF4FF', { fog: false }),
    warmLamp: basic('#FFE9CC', { fog: false }),
    coolLamp: basic('#EAF4FF', { fog: false }),
    warmPool: light(WARM, 0.22),
    warmPoolFloor: light(WARM, 0.2),
    coolPool: light(COOL, 0.08),
    coolPoolDim: light(COOL, 0.06),
    led: basic('#6DFFA8', { fog: false }),
    ledWarm: basic('#FFB627', { fog: false }),
    fire: dyed(worn.enamel, '#A3231B'),
  };
}

// The bay's own: its colour as a lit line and as floor paint, and its plates. Each plate and
// readout has its colour drawn in: LABELS and READOUTS say how, so tintBays draws the same.
const LABELS = { benchA: [':benchA', 'BENCH A'], benchB: [':benchB', 'BENCH B'], rackA: [':rackA', 'SPARES  ·  RACK 1'], rackB: [':rackB', 'SPARES  ·  RACK 2'], cradleSign: [':cradle', 'THRUSTER SERVICE  ·  KEEP CLEAR'] };
const READOUTS = { readout: 1, readout2: 2 };
const labelMap = (machine, key, words, accent) => plate(machine + key, 512, 96, accent, [[words, 46, '#E8F1FB']]);
function bayMaterials(base, machine, accent, number) {
  const own = {
    ...base,
    accent: basic(accent, { fog: false }),
    accentPaint: new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -1 }),
  };
  for (const [name, [key, words]] of Object.entries(LABELS)) own[name] = new THREE.MeshBasicMaterial({ map: labelMap(machine, key, words, accent), toneMapped: false, fog: false });
  for (const [name, k] of Object.entries(READOUTS)) own[name] = new THREE.MeshBasicMaterial({ map: readout(accent, number * 7 + k), toneMapped: false, fog: false });
  return own;
}

// What a machine's bay shows, from its wedge: its colour while it answers, and its name.
function lookOf(wedges, machine) {
  const wedge = wedges.find((item) => item.machine === machine);
  return { accent: wedge?.lit ? wedge.accent : '#8FB8E0', name: wedge?.name ?? machine };
}

// Words lying on a floor, read from the side -z faces, "h" high.
function floorStencil(parent, words, h, colour, x, z, turn = 0) {
  const map = stencil(words, colour);
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -1 });
  return flat(parent, h * map.userData.aspect, h, material, x, 0.02, z, { turn: turn + Math.PI });
}

// A droid's place of work on the floor: a ring of the bay's colour with ticks round it, an arrow
// to what it faces, and the word.
function station(parent, bay, work, mats) {
  const g = holder(parent, bay, work.u, work.v);
  const turn = Math.atan2(work.lu - work.u, work.lv - work.v);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.56, 40), mats.accentPaint);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.021;
  g.add(ring);
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * TAU;
    const tick = flat(g, 0.04, 0.14, mats.accentPaint, Math.sin(a) * 0.66, 0.021, Math.cos(a) * 0.66);
    tick.rotation.z = -a;
  }
  const arrow = new THREE.Mesh(new THREE.CircleGeometry(0.14, 3), mats.accentPaint);
  arrow.rotation.set(-Math.PI / 2, 0, turn + Math.PI / 2);
  arrow.position.set(Math.sin(turn) * 0.78, 0.021, Math.cos(turn) * 0.78);
  g.add(arrow);
  floorStencil(g, 'DROID', 0.2, '#D8DEE6', -Math.sin(turn) * 0.78, -Math.cos(turn) * 0.78, turn);
}

const turnOf = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const norm = (a) => ((a % TAU) + TAU) % TAU;

// The section numbers on the ribs, one texture of 100 cells, so every plate shares a material.
let numbers = null;
function numberPlate(parent, n, x, y, z, turn) {
  if (!numbers) {
    numbers = new THREE.MeshBasicMaterial({ map: canvasTex(1024, 512, (g) => {
      g.fillStyle = '#0A0D12';
      g.fillRect(0, 0, 1024, 512);
      for (let i = 0; i < 100; i += 1) {
        const cx = (i % 10) * 102.4;
        const cy = Math.floor(i / 10) * 51.2;
        g.fillStyle = '#8FB8E0';
        g.fillRect(cx + 4, cy + 4, 5, 43);
        text(g, 'G ' + String(i).padStart(2, '0'), cx + 56, cy + 40, { font: `700 34px ${FACE}`, color: '#DCEBFF', align: 'center', track: '2px' });
      }
    }), toneMapped: false, fog: false });
  }
  const geometry = new THREE.PlaneGeometry(0.34, 0.17);
  const uv = geometry.attributes.uv;
  const cx = (n % 10) / 10;
  const cy = 1 - (Math.floor(n / 10) + 1) / 10;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, cx + uv.getX(i) * 0.1, cy + uv.getY(i) * 0.1);
  const mesh = new THREE.Mesh(geometry, numbers);
  mesh.position.set(x, y, z);
  mesh.rotation.y = turn;
  parent.add(mesh);
}

// Builds the gallery for plan: its shell, the glass of the terrace's face with a door into each
// bay and one at each end, and what stands in each bay, in its machine's colour from wedges.
// Keeps the bays and doors for the consoles and the doors, and gives the mirror its glass.
// Returns one group: the gallery, and the lamp that follows the owner in it.
export function buildBays(plan, wedges, { shine = null } = {}) {
  const root = new THREE.Group();
  const all = new THREE.Group();                    // the gallery behind the glass, and the glass
  const outside = new THREE.Group();                // the doorways' names laid on the glass on the plaza's side
  root.add(all, outside);
  gallery = galleryOf(plan);
  const { r0, r1, ends } = gallery;
  const bays = baysOf(plan);
  const base = materials(shine);
  const look = (machine) => lookOf(wedges, machine);
  const signs = new Map();
  base.plate = (words) => {
    if (!signs.has(words)) signs.set(words, new THREE.MeshBasicMaterial({ map: plate('door:' + words, 512, 96, '#8FB8E0', [[words, 46, '#E8F1FB', 'center']], { bar: 'under' }), toneMapped: false, fog: false }));
    return signs.get(words);
  };
  const order = [...bays].sort((a, b) => norm(a.phi) - norm(b.phi));
  const bayMats = new Map(order.map((bay, i) => {
    const { accent } = look(bay.machine);
    return [bay.machine, bayMaterials(base, bay.machine, accent, i + 1)];
  }));
  // Whose glass a bearing is, for the colour of its doors: the machine whose door is nearest.
  const glassAt = (a) => {
    const bay = bays.reduce((best, item) => (!best || Math.abs(turnOf(a, item.phi)) < Math.abs(turnOf(a, best.phi)) ? item : best), null);
    return bay ? bayMats.get(bay.machine) : { ...base, accent: basic('#8FB8E0', { fog: false }) };
  };

  // The shell: the plated floor, the ceiling and the panelled back wall, laid in metres along the
  // curve, cut straight where they meet the lane. The ceiling is the wall's plating too, four rows
  // of plates from the glass to the wall, their joints under the beams.
  const edge = STREET + 0.6;
  const cut = (r) => Math.asin(Math.min(1, edge / r));
  const floor = new THREE.Mesh(ringPiece(r0, r1, cut, (r) => TAU - cut(r), 0.012, { segments: 360 }), base.floor);
  floor.receiveShadow = true;
  floor.userData.keep = true;
  all.add(floor);
  const deep = (r1 - r0) / CEILING.length;
  CEILING.forEach(([v0, v1], k) => {
    const near = r0 + deep * k;
    const row = ringPiece(near, near + deep, cut, (r) => TAU - cut(r), BAY.h, { down: true, segments: 360, rows: 1 });
    const uv = row.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (uv.getX(i) / near) * r1, v0 + (uv.getY(i) / deep) * (v1 - v0));   // its plates run with the ribs
    all.add(new THREE.Mesh(row, base.ceiling));
  });
  const back = Math.asin(edge / r1);
  all.add(new THREE.Mesh(wallBand(r1, back, TAU - back, 0, BAY.h, { segments: 360 }), base.wallIn));
  all.add(new THREE.Mesh(wallBand(r1 - 0.03, back, TAU - back, 0, 0.3, { segments: 360 }), base.dark));
  for (const y of [0.34, 2.6]) arc(all, r1 - 0.05, y, back, TAU - back, base.strip, 0.02);

  // The ribs: a pilaster on the back wall every RIB metres, carrying a beam across the ceiling
  // to the glass; a section number on every third; the services along the wall between them (a
  // cable tray on brackets and two conduits in clamps); a ladder tray of cables hung near the
  // glass; and the long lamp down the middle, hung under the beams.
  const step = RIB / r1;
  const first = Math.ceil(back / step) * step;
  const ribs = [];
  for (let a = first; a < TAU - back - step * 0.3; a += step) ribs.push(a);
  const lampR = r0 + BAY.d * 0.55;
  const ladderR = r0 + 1.4;
  ribs.forEach((a, i) => {
    const g = onRing(all, a, r1);
    rail(g, 0.3, BAY.h, 0.14, 'y', 0.035, base.frame, 0, BAY.h / 2, -0.07);
    block(g, 0.34, 0.3, 0.18, 0.03, base.dark, 0, 0.15, -0.09);
    box(g, 0.06, BAY.h - 0.6, 0.02, base.dark, 0, BAY.h / 2, -0.15, false);
    if (i % 3 === 0) numberPlate(g, (i / 3) % 100, 0, 3.2, -0.165, Math.PI);
    box(g, 0.05, 0.05, 0.48, base.frame, 0, TRAY_Y - 0.06, -0.38, false);
    for (const y of PIPES) box(g, 0.08, 0.1, 0.26, base.frame, 0, y, -0.2, false);
    const beam = new THREE.Group();
    beam.position.copy(g.position);
    beam.rotation.copy(g.rotation);
    all.add(beam);
    rail(beam, 0.2, 0.34, r1 - r0 - 0.3, 'z', 0.03, base.frame, 0, BAY.h - 0.17, -(r1 - r0) / 2 - 0.1);
    box(beam, 0.24, 0.03, r1 - r0 - 0.3, base.dark, 0, BAY.h - 0.35, -(r1 - r0) / 2 - 0.1, false);
    cyl(beam, 0.012, 0.012, 0.42, base.frame, 0, BAY.h - 0.55, -(r1 - lampR), 6, false);
    cyl(beam, 0.012, 0.012, 0.5, base.frame, 0, BAY.h - 0.6, -(r1 - ladderR) - 0.2, 6, false);
    cyl(beam, 0.012, 0.012, 0.5, base.frame, 0, BAY.h - 0.6, -(r1 - ladderR) + 0.2, 6, false);
    cyl(beam, 0.03, 0.04, 0.05, base.tool, 0, BAY.h - 0.38, -(r1 - r0) * 0.3, 8, false);   // a sprinkler
    if (i + 1 < ribs.length) {
      const b = ribs[i + 1];
      chord(all, r1 - 0.38, a, b, 0.44, 0.025, TRAY_Y, base.deck);
      chord(all, r1 - 0.6, a, b, 0.02, 0.1, TRAY_Y + 0.05, base.frame);
      for (const [k, rr] of [[0, 0.28], [1, 0.38], [2, 0.48]]) chordRod(all, r1 - rr, a, b, 0.03 + k * 0.006, TRAY_Y + 0.045, k === 1 ? base.cableBlue : base.cable);
      PIPES.forEach((y, k) => chordRod(all, r1 - 0.24, a, b, 0.045 - k * 0.01, y, k ? base.tool : base.case));
      for (const rr of [ladderR - 0.2, ladderR + 0.2]) chord(all, rr, a, b, 0.03, 0.09, BAY.h - 0.85, base.frame);
      for (let k = 0; k < 8; k += 1) {
        const m = a + ((b - a) * (k + 0.5)) / 8;
        const rung = onRing(all, m, ladderR, BAY.h - 0.88);
        box(rung, 0.04, 0.02, 0.42, base.frame, 0, 0, 0, false);
      }
      for (const [k, rr] of [[0, ladderR - 0.08], [1, ladderR + 0.06]]) chordRod(all, rr, a, b, 0.028, BAY.h - 0.84, k ? base.cableBlue : base.cable);
    }
  });
  arc(all, lampR, BAY.h - 0.78, back + 0.01, TAU - back - 0.01, base.lamp, 0.045);
  arc(all, lampR, BAY.h - 0.74, back + 0.01, TAU - back - 0.01, base.dark, 0.06);

  // The glass: one sheet along its line (glassLine), from the back of one lane end round the face
  // to the back of the other, open where a door stands; the ramps lean on it. Inside, behind it,
  // a sill and a head run along it with a lit line along the sill, and where a ramp lands the
  // gallery's side is panelled like the back wall.
  const line = glassLine(plan);
  const glass = [];
  const cuts = [
    ...plan.ramps.map((ramp) => ({ kind: 'ramp', mid: norm(ramp.phi), half: (ramp.half + 0.7) / r0 })),
    ...bays.map((bay) => ({ kind: 'door', mid: norm(bay.phi), half: (LEAF + 0.12) / r0 })),
  ].map((item) => ({ ...item, lo: item.mid - item.half, hi: item.mid + item.half })).sort((a, b) => a.lo - b.lo);
  const runs = [];
  let from = ends;
  for (const item of cuts) {
    if (item.lo > from) runs.push([from, Math.min(item.lo, TAU - ends)]);
    from = Math.max(from, item.hi);
    if (item.kind === 'ramp') {
      all.add(new THREE.Mesh(wallBand(line.R + 0.08, item.lo, item.hi, 0, GLASS_TOP, { inward: false, segments: 12 }), base.wallIn));
      all.add(new THREE.Mesh(wallBand(line.R + 0.11, item.lo, item.hi, 0, 0.3, { inward: false, segments: 12 }), base.dark));
      all.add(new THREE.Mesh(wallBand(line.R + 0.115, item.lo, item.hi, 0.3, 0.32, { inward: false, segments: 12 }), base.strip));
    }
  }
  if (TAU - ends > from) runs.push([from, TAU - ends]);
  const doorsAt = [
    ...bays.map((bay) => ({ s: line.faceAt(bay.phi), curved: true, bay })),
    ...[-1, 1].map((side) => ({ s: line.endAt(side, laneDoorOf(plan, side).z), curved: false, side })),
  ];
  const holes = doorsAt.map((item) => [item.s - BAY.door / 2, item.s + BAY.door / 2, DOOR_H]);
  const sheet = new THREE.Mesh(band(line, 0, line.length, 0, GLASS_TOP, { holes }), base.mirror);
  sheet.userData.keep = true;
  all.add(sheet);
  glass.push(sheet);
  const clear = new THREE.Mesh(band(line, 0, line.length, 0, GLASS_TOP, { holes, off: 0.01, side: 'in' }), base.clear);
  clear.renderOrder = 2;
  clear.userData.keep = true;
  all.add(clear);
  // The sill and the head inside, in short straight pieces along the line between the doorways:
  // within each piece of the line, as many as keep each under 1.5 m long and turning under a
  // tenth of a radian, so round the corners none cuts in off the curve onto the walk. Round the
  // corners the walk comes nearer the glass (bowl.js keeps it off the face and the lane ends, not
  // off their rounding), so there a piece given "tight" ([off, deep]) is set nearer and made
  // shallower.
  const bendOf = (a, b) => {
    let bend = 0;
    for (let u = a; u < b; u += 0.5) {
      const [, , ax, az] = line.at(u);
      const [, , bx, bz] = line.at(Math.min(b, u + 0.5));
      bend += Math.acos(Math.min(1, ax * bx + az * bz));
    }
    return bend;
  };
  const inside = (s0, s1, offAt, y, deepAt, high, material, tight = [offAt, deepAt], r = 0) => {
    const marks = [s0, ...line.pieces.map((piece) => piece.s0).filter((s) => s > s0 && s < s1), s1];
    for (let k = 0; k + 1 < marks.length; k += 1) {
      const [a, b] = [marks[k], marks[k + 1]];
      const piece = line.pieces.find((item) => (a + b) / 2 <= item.s0 + item.long) ?? line.pieces[line.pieces.length - 1];
      const [off, deep] = piece.r === CORNER ? tight : [offAt, deepAt];
      const n = Math.max(1, Math.ceil((b - a) / 1.5), Math.ceil(bendOf(a, b) / 0.1));
      for (let i = 0; i < n; i += 1) {
        const [x0, z0, ax, az] = line.at(a + ((b - a) * i) / n);
        const [x1, z1, bx, bz] = line.at(a + ((b - a) * (i + 1)) / n);
        const [p0, p1] = [[x0 - off * ax, z0 - off * az], [x1 - off * bx, z1 - off * bz]];
        const [long, x, z] = [Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + 0.01, (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
        const piece = r ? rail(all, long, high, deep, 'x', r, material, x, y, z) : box(all, long, high, deep, material, x, y, z, false);
        piece.rotation.y = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]) - Math.PI / 2;
      }
    }
  };
  const open = [...holes.map(([a, c]) => [a - 0.2, c + 0.2]), ...cuts.filter((item) => item.kind === 'ramp').map((item) => [line.faceAt(item.lo), line.faceAt(item.hi)])].sort((p, q) => p[0] - q[0]);
  let at0 = 0;
  for (const [a, c] of [...open, [line.length, line.length]]) {
    if (a > at0 + 0.05) {
      inside(at0, a, 0.2, 0.08, 0.36, 0.16, base.frame, [0.13, 0.22], 0.03);
      inside(at0, a, 0.32, 0.165, 0.02, 0.012, base.strip, [0.2, 0.02]);
      inside(at0, a, 0.15, GLASS_TOP - 0.08, 0.28, 0.16, base.frame, [0.15, 0.28], 0.03);
    }
    at0 = Math.max(at0, c);
  }

  // The doors: one into each bay from the plaza, with its machine's name upright beside it outside
  // on the side away from its ramp, and one at each end from the lane.
  doors = [];
  built = order.map((bay, index) => {
    const { accent, name } = look(bay.machine);
    const mats = bayMats.get(bay.machine);
    const s = line.faceAt(bay.phi);
    const made = doorway(all, line, s, mats, 'PLAZA', true, glass);
    doors.push({ id: doorId(bay.machine), at: [made.g.position.x, made.g.position.z], leaves: made.slides, light: made.light, open: 0 });
    const ramp = plan.ramps.find((item) => item.machine === bay.machine);
    const away = ramp && Math.sin(bay.phi - ramp.phi) < 0 ? -1 : 1;   // along the glass, away from the ramp
    const sign = doorSign(outside, line, s, away, { name: name.toUpperCase(), under: 'CREW BAY', accent });

    // What stands in it, each turned with the gallery's curve where it stands.
    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = 1024;
    screenCanvas.height = 512;
    const screenTex = new THREE.CanvasTexture(screenCanvas);
    screenTex.colorSpace = THREE.SRGBColorSpace;
    screenTex.anisotropy = 8;
    let screen = null;
    const things = new THREE.Group();               // what stands in the bay, merged on its own and drawn only when it can be seen (seeBays)
    things.userData.keep = true;
    things.userData.spec = { bay: bay.machine };     // mirror.js gathers what is under a spec as a root of its own, so hiding a bay leaves the hall's gathered set as it is
    all.add(things);
    bay.parts.forEach((part) => {
      const g2 = holder(things, bay, part.u, part.v);
      if (part.name === 'console') screen = desk(g2, part, mats, screenTex, mats.readout);
      else if (part.name === 'bench-left') bench(g2, part, mats, mats.benchA, mats.readout2, -1);
      else if (part.name === 'bench-right') bench(g2, part, mats, mats.benchB, mats.readout, 1);
      else if (part.name === 'rack-left') rack(g2, part, mats, 4049 + index * 97, mats.rackA);
      else if (part.name === 'rack-right') rack(g2, part, mats, 5051 + index * 89, mats.rackB);
      else if (part.name === 'cradle') {
        cradle(g2, part, mats, part.v, mats.cradleSign, mats.readout2);
        // Its zone on the floor: a box of hazard paint round it, the words on the walk's side.
        const zone = holder(all, bay, part.u, part.v);
        const [hu, hv] = [part.hu + 0.35, part.hv + 0.35];
        for (const s of [-1, 1]) {
          flat(zone, hu * 2 + 0.1, 0.1, base.yellow, 0, 0.022, s * hv);
          flat(zone, 0.1, hv * 2 - 0.1, base.yellow, s * hu, 0.022, 0);
        }
        floorStencil(zone, 'KEEP CLEAR', 0.26, HAZARD, 0, -hv - 0.35);
      }
    });
    // The bay's name upright on the back wall over the racks, as every name in the hall is.
    const wallSign = holder(all, bay, -0.1, BAY.d - 0.2);
    const tall = Math.min(0.9, BAY.h - 0.3 - WALL_NAME.foot);
    const wide = 3.4;
    const wallName = face(wallSign, wide, tall, bannerMaterial([wide, tall], 200, { name: name.toUpperCase(), under: `BAY ${String(index + 1).padStart(2, '0')}`, accent }, { onTop: false, side: THREE.FrontSide }), 0, WALL_NAME.foot + tall / 2, 0);
    wallName.userData.keep = true;
    block(wallSign, wide + 0.1, tall + 0.1, 0.05, 0.015, base.dark, 0, WALL_NAME.foot + tall / 2, 0.03);
    // Where the droids work, and the walk's line past the door.
    for (const work of BAY_WORK) station(all, bay, work, mats);
    merge(things);
    return { bay, name, accent, screen, screenCanvas, screenTex, things, door: doors[doors.length - 1], number: index + 1, mats, sign, wallName, wallSize: [wide, tall] };
  });

  // Along the walk between the bays: the line down the middle, the edge kept clear of the glass,
  // and on the back wall a service point every few ribs: a power panel, a droid's charging dock,
  // or a fire point.
  const lineR = r0 + 3.3;
  const dash = 1.2 / lineR;
  const near = (a, half) => bays.some((bay) => Math.abs(turnOf(a, bay.phi)) * r0 < half);
  for (let a = ends + 0.02; a < TAU - ends - 0.02; a += dash * 2) {
    if (near(a, 1.8)) continue;
    const g = onRing(all, a + dash / 2, lineR);
    flat(g, 1.2, 0.08, base.paint, 0, 0.021, 0);
  }
  for (const [a, b] of runs) {
    for (let s = a; s < b - 0.001; s += 4 / r0) {
      const e = Math.min(b, s + 4 / r0);
      const g = onRing(all, (s + e) / 2, r0 + 0.62);
      flat(g, (e - s) * (r0 + 0.62), 0.07, base.yellow, 0, 0.021, 0);
    }
  }
  const kinds = ['panel', 'dock', 'panel', 'fire'];
  let unit = 0;
  ribs.forEach((a, i) => {
    if (i % 4 !== 2 || i + 1 >= ribs.length) return;
    const m = (a + ribs[i + 1]) / 2;
    if (bays.some((bay) => Math.abs(turnOf(m, bay.phi)) * r1 < 8.5)) return;
    const g = onRing(all, m, r1);
    const kind = kinds[unit % kinds.length];
    unit += 1;
    if (kind === 'panel') {
      block(g, 0.75, 1.05, 0.16, 0.025, base.case, 0, 1.55, -0.08, 2);
      box(g, 0.7, 0.012, 0.01, base.dark, 0, 1.55, -0.165, false);
      block(g, 0.02, 0.18, 0.03, 0.008, base.tool, 0.3, 1.55, -0.175);
      box(g, 0.05, 0.03, 0.01, base.led, -0.25, 1.98, -0.165, false);
      box(g, 0.05, 0.03, 0.01, base.ledWarm, -0.17, 1.98, -0.165, false);
      face(g, 0.18, 0.16, base.yellow, 0, 1.85, -0.162);
      cyl(g, 0.04, 0.04, TRAY_Y - 2.1, base.case, 0.2, (TRAY_Y + 2.1) / 2, -0.1, 8, false);
    } else if (kind === 'dock') {
      block(g, 0.9, 1.5, 0.12, 0.03, base.body, 0, 0.75, -0.06, 2);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 6, 28), base.glow);
      halo.position.set(0, 0.95, -0.125);
      g.add(halo);
      for (const s of [-1, 1]) box(g, 0.06, 0.12, 0.05, base.tool, s * 0.12, 0.5, -0.14, false);
      flat(g, 1.1, 0.7, base.dark, 0, 0.018, -0.5);
      for (const s of [-1, 1]) flat(g, 0.06, 0.7, base.yellow, s * 0.55, 0.021, -0.5);
      floorStencil(g, 'CHARGE', 0.18, '#D8DEE6', 0, -0.95);
    } else {
      block(g, 0.5, 0.85, 0.18, 0.03, base.fire, 0, 1.2, -0.09, 2);
      box(g, 0.42, 0.6, 0.01, base.dark, 0, 1.22, -0.185, false);
      face(g, 0.5, 0.16, base.plate('FIRE POINT'), 0, 1.8, -0.02);
    }
  });

  // The ends: the lane's wall where the gallery meets it, the same glass with a door in its middle.
  for (const side of [-1, 1]) {
    const end = laneDoorOf(plan, side);
    const mats = glassAt(side < 0 ? TAU - ends : ends);
    const s = line.endAt(side, end.z);
    const made = doorway(all, line, s, mats, 'STORES LANE', false, glass);
    doors.push({ id: doorId(null, side), at: [end.x, end.z], leaves: made.slides, light: made.light, open: 0 });
    doorSign(outside, line, s, side, { name: 'CREW GALLERY', accent: '#8FB8E0' });
  }
  drawnFor = null;
  merge(all);
  merge(outside);
  // Each door's name is merged into a mesh of its own material: tintBays finds it by that.
  for (const item of built) outside.traverse((child) => {
    if (child.isMesh && child.material === item.sign.material) item.sign.mesh = child;
  });
  root.userData.built = built;
  root.userData.mirror = { meshes: glass, line, top: GLASS_TOP, hide: [clear] };
  mirrorGlass(root.userData.mirror);
  root.add(galleryLamp());
  return root;
}

// The consoles' faces, drawn again when the sessions change.
export function drawBays(state, now = Date.now()) {
  if (!state) return;
  const list = roster(state);
  for (const item of built) {
    if (!item.screen) continue;
    const rows = list.filter((entry) => entry.machine.id === item.bay.machine).map((entry) => ({ name: nameOf(entry.agent), status: entry.status, label: STATE_LABEL[entry.status] ?? '', since: sinceShort(entry.agent, now) }));
    const key = rows.map((row) => `${row.name}:${row.status}:${row.since}`).join('|');
    if (item.drawn === key) continue;
    item.drawn = key;
    paintScreen(item.screenCanvas.getContext('2d'), 1024, 512, item.name, rows, item.accent);
    item.screenTex.needsUpdate = true;
  }
  drawnFor = state;
}

// The bays of the gallery buildBays built ("root") shown for "wedges" on the same layout. A bay
// whose colour or name changed has the colour set on its own materials, its plates and readouts
// given the ones drawn in its new colour, its two names drawn again in materials of their own (the
// old disposed), and its console drawn again on the next tick. No other bay is touched: every
// material set here is the bay's own (bayMaterials), the lane ends' doors aside, which take the
// nearest bay's, as buildBays gives them. And the glass takes its probes again, as for a new
// gallery, for the hall it reflects has changed: deck.js calls this only when something has.
export function tintBays(root, wedges) {
  // Each material changed is marked so, so what keeps copies by its version (gather.js) lays it anew.
  const swap = (material, map) => {
    if (material.map === map) return;
    material.map?.dispose();
    material.map = map;
    material.needsUpdate = true;
  };
  const redraw = (mesh, material) => {
    mesh.material.map?.dispose();
    mesh.material.dispose();
    mesh.material = material;
  };
  const shown = { onTop: false, side: THREE.FrontSide };
  for (const item of root?.userData.built ?? []) {
    const { accent, name } = lookOf(wedges, item.bay.machine);
    if (accent === item.accent && name === item.name) continue;
    const { mats } = item;
    if (accent !== item.accent) {
      for (const material of [mats.accent, mats.accentPaint]) {
        material.color.set(accent);
        material.needsUpdate = true;
      }
      for (const [key, [suffix, words]] of Object.entries(LABELS)) swap(mats[key], labelMap(item.bay.machine, suffix, words, accent));
      for (const [key, k] of Object.entries(READOUTS)) swap(mats[key], readout(accent, item.number * 7 + k));
    }
    redraw(item.sign.mesh, bannerMaterial(item.sign.size, 200, { name: name.toUpperCase(), under: 'CREW BAY', accent }, shown));
    item.sign.material = item.sign.mesh.material;
    redraw(item.wallName, bannerMaterial(item.wallSize, 200, { name: name.toUpperCase(), under: `BAY ${String(item.number).padStart(2, '0')}`, accent }, shown));
    item.accent = accent;
    item.name = name;
    item.drawn = null;                              // its console is drawn again with them
    drawnFor = null;
  }
  mirrorGlass(root.userData.mirror);              // its probes taken again
}

// The session a bay's console opens: the machine's most urgent, as the fleet wall ranks them.
export function bayLead(state, machine) {
  if (!state) return null;
  return roster(state).find((entry) => entry.machine.id === machine)?.agent.key ?? null;
}

// Each console's screen in the world, for the HUD to tell when it is faced: its machine, the
// middle of its face, the way it faces, its right and up directions, and its size.
export function bayConsoles() {
  return built.filter((item) => item.screen).map((item) => {
    item.screen.updateWorldMatrix(true, false);
    const where = item.screen.getWorldPosition(new THREE.Vector3());
    const facing = new THREE.Vector3(0, 0, 1).transformDirection(item.screen.matrixWorld);
    const right = new THREE.Vector3(1, 0, 0).transformDirection(item.screen.matrixWorld);
    const up = new THREE.Vector3(0, 1, 0).transformDirection(item.screen.matrixWorld);
    return { machine: item.bay.machine, name: item.name, at: where, face: facing, right, up, w: SCREEN.w, h: SCREEN.h };
  });
}

// Whether the doorway named id (bowl.js doorId, as the walk plan marks its floor) has its doors
// open far enough for the feet to go through: the walker steps onto its floor only then.
export function doorOpen(id) {
  const item = doors.find((entry) => entry.id === id);
  return !!item && item.open >= PASS;
}

// Each frame: the doors open for the owner or a droid near them and close behind (their lamps
// green when they can be walked through), the gallery's light keeps by the owner, and the
// mirror takes the next view of its capture if one is due. "eye" is the owner's camera.
export function tickBays(dt, { owner, eye = null, crew = [], renderer = null, scene = null, seconds = 0, state = null, moving = false }) {
  for (const item of doors) {
    const [dx, dz] = item.at;
    const near = (x, z, y = 0) => y < 4.5 && Math.hypot(x - dx, z - dz) < OPEN_NEAR;
    const want = near(owner.x, owner.z, owner.y - 1.7) || crew.some((member) => near(member.x, member.z)) ? 1 : 0;
    item.open += Math.sign(want - item.open) * Math.min(Math.abs(want - item.open), dt / OPEN_TIME);
    const k = item.open * item.open * (3 - 2 * item.open);
    item.leaves.forEach((slide, i) => slide((i ? 1 : -1) * k * (LEAF + 0.05)));
    item.light.color.set(item.open >= PASS ? '#6DFFA8' : '#FFB627');
  }
  if (state && state !== drawnFor) drawBays(state);
  if (!gallery) return;
  seeBays(eye ? eye.getWorldPosition(seat) : owner);
  // The light: over the owner's place along the gallery, kept out of the lane, while the owner
  // is in the gallery or just outside its glass.
  const r = Math.hypot(owner.x, owner.z - CZ);
  const mid = gallery.r0 + BAY.d * 0.55;
  const keep = Math.asin(Math.min(1, (STREET + 2) / mid));
  const held = Math.min(TAU - keep, Math.max(keep, norm(Math.atan2(owner.x, owner.z - CZ))));
  if (lamp) {
    const [lx, lz] = at(held, mid);
    lamp.position.set(lx, BAY.h - 1.0, lz);
    lamp.intensity = r > gallery.r0 - 6 && r < gallery.r1 + 1 && owner.y < 5 ? 7 : 0;
  }
  if (renderer && scene && eye) tickMirror(renderer, scene, eye, seconds, moving);
}

// Which bays' things are drawn. From inside the gallery a bay can be seen while a straight line
// from the eye reaches it without crossing the glass (the glass is clear from inside, a mirror from
// the plaza, so no line goes out through it and back in): the gallery's curve hides the rest. From
// outside a bay is seen only through an open doorway, so a bay is drawn when some doorway opening
// onto it is open or opening, or the eye is near enough that it may open. Counted generously (the
// glass taken at the plaza's edge, the bay's things at the back wall, SEE.margin more round the
// curve), so a thing is always there before it can come into view.
const SEE = { margin: 0.06, door: 10, half: 7.2 };  // radians more round the curve; metres from a doorway at which its bays are drawn; metres either side of a bay's middle its things reach
const seat = new THREE.Vector3();
function seeBays(eye) {
  if (!gallery || !built.length) return;
  const { r0, r1 } = gallery;
  const reach = (r) => Math.acos(Math.min(1, r0 / Math.max(r0, r))) + Math.acos(r0 / r1) + SEE.margin;
  const from = [];                                  // [bearing, how far round the curve can be seen from there]
  const r = Math.hypot(eye.x, eye.z - CZ);
  if (r > r0 && r < r1 + 0.5 && eye.y < BAY.h) from.push([Math.atan2(eye.x, eye.z - CZ), reach(r)]);
  for (const door of doors) {
    if (door.open > 0 || Math.hypot(eye.x - door.at[0], eye.z - door.at[1]) < SEE.door) from.push([Math.atan2(door.at[0], door.at[1] - CZ), reach(r0 + 0.3)]);
  }
  for (const item of built) {
    const half = SEE.half / r0;
    item.things.visible = from.some(([a, far]) => Math.max(0, Math.abs(turnOf(a, item.bay.phi)) - half) < far);
  }
}

// Each bay and whether its things are drawn, for checks from outside.
export function bayShown() {
  return built.map((item) => ({ machine: item.bay.machine, phi: item.bay.phi, shown: item.things.visible }));
}

// Every door and how far open it is, for checks from outside.
export function bayReport() {
  return doors.map((item) => ({ door: item.at.map((v) => Number(v.toFixed(2))), open: Number(item.open.toFixed(2)) }));
}
