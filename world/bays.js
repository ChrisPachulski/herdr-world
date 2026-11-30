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
import { THREE, std, basic, box, cyl, canvasTex, text, fitFont } from '../storyboard/rig.js';
import { BAY, BAY_WORK, CZ, STREET, at, baysOf, galleryOf, laneDoorOf, inBay, doorId } from './bowl.js';
import { T, FACE } from './deck.js';
import { STATE_LABEL, nameOf, roster, sinceShort } from './words.js';
import { mirrorMaterials, mirrorGlass, tickMirror } from './mirror.js';
import { bannerMaterial } from './upright.js';
import { HAZARD, WALL_TEX, ceilingPanels, crate, floorPlates, hazard, keys, merge, pegboard, plate, pool, readout, ringPiece, seeded, stencil, thrusterSkin, wallBand, wallPanels } from './baykit.js';

const TAU = Math.PI * 2;
export const GLASS_TOP = 5.6;                       // metres: the glass's head; the terrace's face runs over it
const DOOR_H = 2.9;                                 // a doorway's height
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
    for (const y of [0.05, DOOR_H - 0.05]) box(parts, LEAF - 0.02, 0.1, 0.06, mats.frame, 0, y, 0.17, false);
    box(parts, 0.05, DOOR_H - 0.1, 0.06, mats.frame, k * (LEAF / 2 - 0.035), DOOR_H / 2, 0.17, false);
    box(parts, 0.04, DOOR_H - 0.1, 0.05, mats.accent, -k * (LEAF / 2 - 0.03), DOOR_H / 2, 0.14, false);
    box(parts, 0.025, 0.7, 0.025, mats.tool, -k * (LEAF / 2 - 0.14), 1.15, 0.24, false);   // the pull, inside
    for (const y of [0.85, 1.45]) box(parts, 0.025, 0.025, 0.05, mats.tool, -k * (LEAF / 2 - 0.14), y, 0.22, false);
    merge(parts);
    const [tx, tz] = [-nz, nx];                       // the way along the line, for a straight end
    return curved ? (shift) => { pivot.rotation.y = shift / line.R; } : (shift) => { pivot.position.set(tx * shift, 0, tz * shift); };
  });
  for (const u of [-LEAF - 0.08, LEAF + 0.08]) box(g, 0.18, GLASS_TOP, 0.36, mats.frame, u, GLASS_TOP / 2, 0.22, false);
  box(g, BAY.door + 0.36, 0.16, 0.36, mats.frame, 0, DOOR_H + 0.03, 0.22, false);
  box(g, BAY.door + 0.36, 0.12, 0.36, mats.frame, 0, GLASS_TOP - 0.06, 0.22, false);
  flat(g, BAY.door + 0.2, 0.5, mats.hazard, 0, 0.018, -0.45, { repeat: 0.5 });
  flat(g, BAY.door + 0.2, 0.5, mats.hazard, 0, 0.018, 0.95, { repeat: 0.5 });
  flat(g, BAY.door + 0.2, 0.5, mats.dark, 0, 0.016, 0.25);
  const light = basic('#FFB627', { fog: false });
  const state = box(g, 0.3, 0.06, 0.03, light, 0, DOOR_H + 0.25, 0.41, false);
  state.userData.keep = true;
  face(g, 1.6, 0.28, mats.plate(inside), 0, DOOR_H + 0.48, 0.42, 0);
  return { g, slides, light };
}

// A doorway's name beside it on the plaza's side, upright as every name in the hall is (upright.js):
// a narrow banner laid on the glass itself, following its curve, from near the floor to near the
// glass's head, on the door's `side` (1 or -1 along the line), clear of its jamb; no box, no frame.
const DOOR_NAME = { w: 0.8, gap: 0.3, foot: 0.45, head: 0.2 };  // metres: across, off the jamb, its foot over the floor, under the glass's head
const WALL_NAME = { w: 0.9, foot: 3.65 };                         // metres: the bay's name on its back wall, across and its foot over the racks
function doorSign(parent, line, s, side, face) {
  // Level over the doorway, the width of the opening and its jambs, between its head and the glass's.
  const half = BAY.door / 2 + 0.17;
  const [a, c] = [s - half, s + half];
  const foot = DOOR_H + 0.3;
  const h = Math.min(0.9, GLASS_TOP - DOOR_NAME.head - foot);
  const sign = new THREE.Mesh(band(line, a, c, foot, foot + h, { off: -0.02 }), bannerMaterial([c - a, h], 200, face, { onTop: false, side: THREE.FrontSide }));
  parent.add(sign);
}

// A rack of shelving against the back wall: perforated uprights braced across each end, beams
// in safety orange with a label at each slot, steel decks, crates and bins, and its sign on top.
function rack(g, part, mats, seed, sign) {
  const w = part.hu * 2;
  const d = part.hv * 2;
  const h = part.h;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(g, 0.08, h, 0.07, mats.upright, sx * (w / 2 - 0.04), h / 2, sz * (d / 2 - 0.035), false);
      box(g, 0.16, 0.02, 0.14, mats.frame, sx * (w / 2 - 0.04), 0.01, sz * (d / 2 - 0.05), false);
    }
    for (let k = 0; k < 4; k += 1) {
      const y0 = 0.25 + k * 0.8;
      const brace = box(g, 0.025, Math.hypot(0.8, d - 0.1), 0.025, mats.frame, sx * (w / 2 - 0.04), y0 + 0.4, 0, false);
      brace.rotation.x = (k % 2 ? 1 : -1) * Math.atan2(d - 0.1, 0.8);
    }
  }
  const rand = seeded(seed);
  for (let k = 0; k < 4; k += 1) {
    const y = 0.15 + k * 0.85;
    for (const sz of [-1, 1]) box(g, w - 0.08, 0.1, 0.05, mats.beam, 0, y - 0.04, sz * (d / 2 - 0.035), false);
    box(g, w - 0.1, 0.025, d - 0.08, mats.deck, 0, y + 0.0125, 0, false);
    for (let x = -w / 2 + 0.35; x < w / 2 - 0.2; x += 0.55) box(g, 0.14, 0.05, 0.006, mats.label, x, y - 0.04, -d / 2 + 0.006, false);
    for (let x = -w / 2 + 0.2; x < w / 2 - 0.3;) {
      const cw = 0.32 + rand() * 0.5;
      const ch = 0.22 + rand() * 0.42;
      const roll = rand();
      if (roll < 0.62) box(g, cw, ch, d * 0.8, [mats.crate, mats.crate12, mats.crate23, mats.crateWarm][Math.floor(rand() * 4)], x + cw / 2, y + 0.025 + ch / 2, 0, false);
      else if (roll < 0.86) {
        // An open bin: its back and sides, its low front with a label, and the parts showing over it.
        const bh = Math.min(0.32, ch);
        box(g, cw, bh, d * 0.75, mats.bin, x + cw / 2, y + 0.025 + bh / 2, 0.02, false);
        box(g, cw * 0.4, 0.06, 0.006, mats.label, x + cw / 2, y + 0.025 + bh * 0.55, 0.02 - d * 0.375 - 0.004, false);
        for (let p = 0; p < 3; p += 1) cyl(g, 0.035, 0.035, 0.12, mats.tool, x + cw * (0.25 + p * 0.25), y + 0.025 + bh + 0.03, -0.05 + p * 0.05, 8, false).rotation.z = 0.4 * p;
      }
      x += cw + 0.08;
    }
  }
  face(g, w * 0.7, 0.24, sign, 0, h + 0.17, -d / 2 + 0.02);
  box(g, w * 0.72, 0.28, 0.06, mats.case, 0, h + 0.17, -d / 2 + 0.06, false);
  box(g, w, 0.035, 0.035, mats.accent, 0, h + 0.02, -d / 2, false);
}

// A bench along the back wall: legs and a low shelf, a pedestal of drawers, a worktop edged in the
// machine's colour, a vice, work on it and a diagnostic screen, the tool board on the wall over
// it with its sign, and a lamp on an arm over the top with its pool of light. +x along the wall,
// +z to the wall.
function bench(g, part, mats, sign, screen, side) {
  const L = part.hu * 2;
  const D = part.hv * 2;
  const h = part.h;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.07, h - 0.06, 0.07, mats.frame, sx * (L / 2 - 0.06), (h - 0.06) / 2, sz * (D / 2 - 0.06), false);
  box(g, L - 0.14, 0.03, D - 0.16, mats.body, 0, 0.2, 0, false);
  for (const sz of [-1, 1]) box(g, L - 0.12, 0.06, 0.04, mats.frame, 0, 0.2, sz * (D / 2 - 0.06), false);
  const px = side * (L / 2 - 0.38);
  box(g, 0.64, h - 0.14, D - 0.1, mats.body, px, (h - 0.14) / 2 + 0.02, 0, false);
  for (let k = 0; k < 4; k += 1) {
    const y = 0.1 + k * 0.2;
    box(g, 0.58, 0.17, 0.02, mats.case, px, y + 0.09, -D / 2 + 0.04, false);
    box(g, 0.24, 0.022, 0.03, mats.tool, px, y + 0.15, -D / 2 + 0.02, false);
  }
  box(g, L, 0.06, D, mats.top, 0, h - 0.03, 0, false);
  box(g, L, 0.03, 0.02, mats.accent, 0, h - 0.04, -D / 2 - 0.01, false);
  box(g, L, 0.14, 0.03, mats.frame, 0, h + 0.07, D / 2 - 0.015, false);
  // The vice at the other end from the drawers.
  const vx = -side * (L / 2 - 0.28);
  box(g, 0.18, 0.12, 0.24, mats.nozzle, vx, h + 0.06, -D / 2 + 0.18, false);
  for (const dz of [-0.07, 0.07]) box(g, 0.22, 0.11, 0.035, mats.case, vx, h + 0.17, -D / 2 + 0.18 + dz, false);
  cyl(g, 0.018, 0.018, 0.42, mats.tool, vx, h + 0.1, -D / 2 - 0.02, 8, false).rotation.x = Math.PI / 2;
  cyl(g, 0.012, 0.012, 0.3, mats.tool, vx, h + 0.1, -D / 2 - 0.22, 6, false).rotation.z = Math.PI / 2;
  // The work: an actuator half stripped, a coil of cable, a case, a tray of fittings.
  cyl(g, 0.07, 0.07, 0.42, mats.hullPlain, 0.1 * side, h + 0.08, -0.05, 16, false).rotation.z = Math.PI / 2;
  cyl(g, 0.045, 0.045, 0.2, mats.toolWarm, 0.1 * side + 0.3, h + 0.08, -0.05, 12, false).rotation.z = Math.PI / 2;
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 6, 18), mats.cable);
  coil.rotation.x = Math.PI / 2;
  coil.position.set(-0.45 * side, h + 0.025, 0.15);
  g.add(coil);
  box(g, 0.36, 0.2, 0.26, mats.case, 0.55 * side, h + 0.1, 0.12, false);
  box(g, 0.4, 0.04, 0.26, mats.frame, -0.1 * side, h + 0.02, 0.22, false);
  for (let k = 0; k < 6; k += 1) cyl(g, 0.02, 0.02, 0.03, k % 2 ? mats.tool : mats.toolWarm, -0.1 * side - 0.15 + k * 0.06, h + 0.055, 0.22, 6, false);
  // The diagnostic screen on its stand at the back of the top.
  box(g, 0.05, 0.3, 0.05, mats.frame, 0.6 * side - 0.55 * side, h + 0.15, D / 2 - 0.12, false);
  const glass = face(g, 0.52, 0.32, screen, 0.05 * side, h + 0.42, D / 2 - 0.16);
  glass.rotation.x = 0.18;
  box(g, 0.56, 0.36, 0.03, mats.frame, 0.05 * side, h + 0.42, D / 2 - 0.13, false).rotation.x = -0.18;
  // The tool board, framed, with its tools, and the bench's sign over it.
  const by = h + 0.95;
  face(g, L - 0.1, 1.25, mats.pegboard, 0, by, D / 2 + 0.17);
  for (const sx of [-1, 1]) box(g, 0.05, 1.33, 0.05, mats.frame, sx * (L / 2 - 0.05), by, D / 2 + 0.18, false);
  for (const sy of [-1, 1]) box(g, L - 0.05, 0.05, 0.05, mats.frame, 0, by + sy * 0.64, D / 2 + 0.18, false);
  for (let k = 0; k < 9; k += 1) {
    const x = -L / 2 + 0.05 + (L - 0.1) * ((70 + k * 105) / 1024);
    const tall = (150 + (k % 3) * 50) / 512 * 1.25;
    box(g, 0.05, tall * 0.9, 0.025, k % 3 === 1 ? mats.toolWarm : mats.tool, x, by + 0.62 - (110 / 512) * 1.25 - tall * 0.45, D / 2 + 0.15, false);
  }
  face(g, L * 0.55, 0.22, sign, 0, by + 0.82, D / 2 + 0.17);
  box(g, L * 0.57, 0.26, 0.04, mats.case, 0, by + 0.82, D / 2 + 0.19, false);
  // The lamp: an arm out from the board's head and a long shade over the top, lit under.
  const ly = by + 0.95;
  box(g, 0.05, 0.05, 0.55, mats.frame, 0, ly, D / 2 - 0.08, false);
  box(g, L * 0.7, 0.07, 0.16, mats.case, 0, ly - 0.03, -0.02, false);
  box(g, L * 0.66, 0.012, 0.11, mats.warmLamp, 0, ly - 0.07, -0.02, false);
  flat(g, L + 0.2, D + 0.1, mats.warmPool, 0, h + 0.004, 0);
  flat(g, L + 1.2, 1.9, mats.warmPoolFloor, 0, 0.026, -D / 2 - 0.8);
}

// The cradle: a thruster lying in two saddles on a low plinth edged in hazard paint, strapped
// down, its service panel off and its works lit inside, a diagnostic unit wired to it, under a
// hoist that runs on a beam from the glass to the back wall and holds it in slings. +x along the
// gallery, +z to the back wall.
function cradle(g, part, mats, h, v, signTex, screen) {
  const W = part.hu * 2;
  const D = part.hv * 2;
  box(g, W, 0.25, D, mats.body, 0, 0.125, 0, false);
  for (const [w, d, x, z, turn] of [[W, 0.09, 0, -D / 2 - 0.001, 0], [W, 0.09, 0, D / 2 + 0.001, Math.PI], [D, 0.09, -W / 2 - 0.001, 0, -Math.PI / 2], [D, 0.09, W / 2 + 0.001, 0, Math.PI / 2]]) {
    const stripe = face(g, w, d, mats.hazard, x, 0.2, z, turn);
    const uv = stripe.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * (w / 0.5));
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, 0.06, 0.08, 0.06, mats.nozzle, sx * (W / 2 - 0.1), 0.28, sz * (D / 2 - 0.1), 10, false);
  face(g, 1.5, 0.1, signTex, -0.5, 0.09, -D / 2 - 0.004, Math.PI);
  // The saddles: a block, two pads leaning in to hold the barrel, rubber on them, and the strap.
  for (const s of [-1, 1]) {
    const x = s * 0.78;
    box(g, 0.24, 0.42, D * 0.72, mats.frame, x, 0.46, 0, false);
    for (const sz of [-1, 1]) {
      const pad = box(g, 0.26, 0.42, 0.12, mats.frame, x, 0.78, sz * 0.5, false);
      pad.rotation.x = sz * 0.75;
      const rubber = box(g, 0.27, 0.3, 0.03, mats.rubber, x, 0.8, sz * 0.44, false);
      rubber.rotation.x = sz * 0.75;
    }
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.645, 0.012, 4, 28, Math.PI), mats.strap);
    strap.rotation.y = Math.PI / 2;
    strap.scale.set(1, 1, 3);
    strap.position.set(x, 1.15, 0);
    g.add(strap);
    box(g, 0.09, 0.08, 0.07, mats.toolWarm, x, 0.62, -0.66, false);
  }
  // The thruster, lying along the gallery, its nozzle to +x.
  const body = new THREE.Group();
  body.position.set(-0.12, 1.15, 0);              // its nozzle's bell kept inside the cradle's floor
  body.rotation.z = Math.PI / 2;
  g.add(body);
  cyl(body, 0.62, 0.62, 2.2, mats.hull, 0, 0, 0, 32, false);
  cyl(body, 0.68, 0.62, 0.18, mats.frame, 0, 1.0, 0, 32, false);
  cyl(body, 0.56, 0.6, 0.12, mats.nozzle, 0, 1.15, 0, 32, false);
  for (let k = 0; k < 3; k += 1) cyl(body, 0.42 - k * 0.12, 0.42 - k * 0.12, 0.02, k % 2 ? mats.frame : mats.nozzle, 0, 1.22 + k * 0.01, 0, 24, false);   // the intake's grille
  cyl(body, 0.5, 0.78, 0.7, mats.nozzle, 0, -1.45, 0, 32, false);
  const throat = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.72, 0.66, 32, 1, true), mats.heat);
  throat.position.set(0, -1.46, 0);
  body.add(throat);
  cyl(body, 0.4, 0.4, 0.04, mats.heat, 0, -1.2, 0, 24, false);
  const gimbal = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.05, 8, 32), mats.frame);
  gimbal.rotation.x = Math.PI / 2;
  gimbal.position.y = -1.12;
  body.add(gimbal);
  for (const y of [-0.5, 0.2, 0.7]) cyl(body, 0.64, 0.64, 0.05, mats.frame, 0, y, 0, 32, false);
  for (const a of [0.6, 2.2, 4.0]) {
    const rod = cyl(body, 0.025, 0.025, 0.5, mats.tool, Math.cos(a) * 0.6, -1.0, Math.sin(a) * 0.6, 8, false);
    rod.rotation.x = Math.sin(a) * 0.35;
    rod.rotation.z = -Math.cos(a) * 0.35;
  }
  // Fuel lines along the barrel's top, clamped at each ring.
  for (const k of [-1, 1]) {
    cyl(body, 0.03, 0.03, 1.9, k > 0 ? mats.toolWarm : mats.tool, 0.65, 0, k * 0.16, 10, false);
  }
  // The service bay: a dark opening in its frame, the works inside it (a run of pipes and a
  // bundle of lines across, a valve block) and a work light strip along its top edge.
  box(g, 0.5, 0.36, 0.01, mats.dark, 0.15, 1.2, -0.63, false);
  box(g, 0.46, 0.015, 0.012, mats.glow, 0.15, 1.36, -0.637, false);
  for (const y of [1.0, 1.4]) box(g, 0.6, 0.05, 0.04, mats.frame, 0.15, y, -0.645, false);
  for (const x of [-0.13, 0.43]) box(g, 0.05, 0.45, 0.04, mats.frame, x, 1.2, -0.645, false);
  for (const [y, r, m] of [[1.08, 0.022, mats.tool], [1.15, 0.016, mats.toolWarm], [1.21, 0.022, mats.tool], [1.27, 0.012, mats.cableBlue]]) cyl(g, r, r, 0.46, m, 0.15, y, -0.645, 8, false).rotation.z = Math.PI / 2;
  box(g, 0.08, 0.1, 0.05, mats.case, 0.3, 1.15, -0.65, false);
  box(g, 0.9, 0.04, 0.6, mats.hullPlain, 0.2, 0.35, -(part.hv - 0.05), false).rotation.x = 0.2;
  // The diagnostic unit on the plinth's corner, wired to the bay.
  box(g, 0.42, 0.5, 0.32, mats.case, -W / 2 + 0.3, 0.5, -D / 2 + 0.25, false);
  face(g, 0.36, 0.22, screen, -W / 2 + 0.3, 0.68, -D / 2 + 0.085).rotation.x = -0.35;
  const lead = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-W / 2 + 0.3, 0.45, -D / 2 + 0.4), new THREE.Vector3(-0.6, 0.35, -0.55), new THREE.Vector3(-0.1, 0.8, -0.72), new THREE.Vector3(0.1, 1.05, -0.62)]), 20, 0.018, 6), mats.cable);
  g.add(lead);
  // The hoist: an I-beam on hangers from the glass to the back wall, its ends striped, a trolley
  // and a hoist block over the thruster, the chain down to a spreader and slings round the barrel.
  const run = BAY.d - 0.9;
  const mid = BAY.d / 2 - v + 0.15;
  box(g, 0.03, 0.26, run, mats.beam, 0, HOIST_Y, mid, false);
  for (const y of [HOIST_Y + 0.13, HOIST_Y - 0.13]) box(g, 0.2, 0.025, run, mats.beam, 0, y, mid, false);
  for (const z of [mid - run / 2 + 0.05, mid + run / 2 - 0.05]) box(g, 0.24, 0.3, 0.06, mats.dark, 0, HOIST_Y, z, false);
  for (const z of [mid - run / 2 + 0.3, mid, mid + run / 2 - 0.6]) cyl(g, 0.02, 0.02, h - HOIST_Y - 0.15, mats.frame, 0, (h + HOIST_Y) / 2 + 0.06, z, 6, false);
  for (const s of [-1, 1]) {
    const tag = face(g, 0.5, 0.12, mats.hoistTag, s * 0.0155, HOIST_Y, mid - run / 2 + 1.2, s > 0 ? Math.PI / 2 : -Math.PI / 2);
    tag.position.x = s * 0.016;
  }
  for (const z of [mid - run / 2 + 0.25, mid + run / 2 - 0.25]) {
    for (const s of [-1, 1]) {
      const stripe = face(g, 0.36, 0.2, mats.hazard, s * 0.017, HOIST_Y, z, s > 0 ? Math.PI / 2 : -Math.PI / 2);
      stripe.position.x = s * 0.017;
    }
  }
  box(g, 0.34, 0.12, 0.42, mats.case, 0, HOIST_Y - 0.21, 0, false);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, 0.05, 0.05, 0.04, mats.dark, sx * 0.13, HOIST_Y - 0.1, sz * 0.14, 10, false).rotation.z = Math.PI / 2;
  box(g, 0.38, 0.42, 0.34, mats.beamDark, 0, HOIST_Y - 0.5, 0, false);
  cyl(g, 0.12, 0.12, 0.3, mats.case, 0.26, HOIST_Y - 0.48, 0, 14, false).rotation.z = Math.PI / 2;
  box(g, 0.06, 0.03, 0.01, mats.accent, 0, HOIST_Y - 0.42, -0.176, false);
  const hookY = 2.55;
  for (const sx of [-0.04, 0.04]) cyl(g, 0.012, 0.012, HOIST_Y - 0.71 - hookY, mats.chain, sx, (HOIST_Y - 0.71 + hookY) / 2, 0, 6, false);
  box(g, 0.16, 0.2, 0.12, mats.beam, 0, hookY - 0.05, 0, false);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 14, Math.PI * 1.4), mats.nozzle);
  hook.position.set(0, hookY - 0.24, 0);
  hook.rotation.z = Math.PI * 0.8;
  g.add(hook);
  box(g, 1.8, 0.08, 0.08, mats.beam, 0, hookY - 0.36, 0, false);
  for (const x of [-0.72, 0.72]) {
    const sling = cyl(g, 0.008, 0.008, hookY - 0.36 - 1.8, mats.strap, x, (hookY - 0.36 + 1.8) / 2, 0, 6, false);
    sling.scale.z = 4;
  }
  // The floodlights on the beam either side of the trolley, and their pool round the cradle.
  for (const z of [-1.3, 1.3]) {
    box(g, 0.32, 0.12, 0.22, mats.case, 0, HOIST_Y - 0.2, z, false);
    box(g, 0.28, 0.01, 0.18, mats.coolLamp, 0, HOIST_Y - 0.265, z, false);
  }
  flat(g, W + 2.4, D + 2.0, mats.coolPool, 0, 0.024, 0);
}

// The console by the glass: two pedestals and a modesty panel on a kick plinth, a sloped top with
// a lit key deck and a lip of the machine's colour, the screen standing on its glass-side edge
// facing into the gallery (so the owner reads it with the hangar beyond it), on a stand, with a
// small readout either side, and its lamp's pool.
function desk(g, part, mats, screenTex, readoutTex) {
  const W = part.hu * 2;
  const D = part.hv * 2;
  const h = part.h;
  box(g, W - 0.12, 0.08, D - 0.3, mats.dark, 0, 0.04, -0.1, false);
  for (const s of [-1, 1]) {
    box(g, 0.62, h - 0.18, D - 0.22, mats.body, s * (W / 2 - 0.36), (h - 0.18) / 2 + 0.08, -0.1, false);
    for (const y of [0.3, 0.6]) box(g, 0.5, 0.012, 0.01, mats.dark, s * (W / 2 - 0.36), y, D / 2 - 0.205, false);
    for (let k = 0; k < 5; k += 1) box(g, 0.4, 0.012, 0.01, mats.dark, s * (W / 2 - 0.36), 0.72 + k * 0.04, D / 2 - 0.205, false);
  }
  box(g, W - 1.4, h - 0.35, 0.04, mats.body, 0, (h - 0.35) / 2 + 0.2, 0.1, false);
  const top = box(g, W + 0.1, 0.06, D + 0.1, mats.top, 0, h, 0, false);
  top.rotation.x = 0.12;
  const deck = face(g, W - 0.8, 0.34, mats.keys, 0, h + 0.012, D / 2 - 0.3, 0);
  deck.rotation.set(-Math.PI / 2 + 0.12, 0, 0);
  box(g, W - 0.2, 0.025, 0.05, mats.accent, 0, h + 0.01, part.hv + 0.03, false);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
  screen.position.set(0, h + 0.15 + (SCREEN.h / 2) * Math.cos(SCREEN.tilt), -part.hv + 0.25 - (SCREEN.h / 2) * Math.sin(SCREEN.tilt));
  screen.rotation.x = -SCREEN.tilt;
  screen.userData.keep = true;
  g.add(screen);
  const tilt = new THREE.Vector3(1, 0, 0);
  const back = box(g, SCREEN.w + 0.12, SCREEN.h + 0.12, 0.06, mats.frame, 0, 0, 0, false);
  back.position.copy(screen.position).add(new THREE.Vector3(0, 0, -0.04).applyAxisAngle(tilt, -SCREEN.tilt));
  back.rotation.x = -SCREEN.tilt;
  const bezel = box(g, SCREEN.w + 0.12, 0.04, 0.03, mats.accent, 0, 0, 0, false);
  bezel.position.copy(screen.position).add(new THREE.Vector3(0, -SCREEN.h / 2 - 0.04, 0.0).applyAxisAngle(tilt, -SCREEN.tilt));
  bezel.rotation.x = -SCREEN.tilt;
  box(g, 0.3, 0.5, 0.08, mats.frame, 0, h + 0.22, -part.hv + 0.05, false);
  for (const s of [-1, 1]) {
    const side = face(g, 0.42, 0.26, readoutTex, s * (W / 2 - 0.2), h + 0.24, -0.05, 0);
    side.rotation.set(-0.5, -s * 0.35, 0, 'YXZ');
    box(g, 0.05, 0.2, 0.05, mats.frame, s * (W / 2 - 0.2), h + 0.08, -0.12, false);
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

// What the whole gallery is made of; each bay adds its machine's colour and its own signs.
function materials(shine) {
  const steel = (color, rough = 0.5, metal = 0.55, side = THREE.FrontSide) => {
    const m = std(color, { rough, metal, side });
    m.envMap = shine;
    m.envMapIntensity = 0.7;
    return m;
  };
  const smooth = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.6, envMap: shine, envMapIntensity: 0.8, ...o });
  const floorMap = floorPlates();
  floorMap.repeat.set(1 / 2.4, 1 / 2.4);
  floorMap.userData.rough.repeat.copy(floorMap.repeat);
  const wallMap = wallPanels();
  wallMap.repeat.set(1 / WALL_TEX.w, 1 / WALL_TEX.h);
  const ceilingMap = ceilingPanels();
  ceilingMap.repeat.set(1 / RIB, 1 / 3);
  const glass = mirrorMaterials(shine);
  const lit = (map, o = {}) => new THREE.MeshBasicMaterial({ map, toneMapped: false, fog: false, ...o });
  const light = (color, opacity) => new THREE.MeshBasicMaterial({ map: pool(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const paint = (color, opacity = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.1, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  return {
    mirror: glass.outer,
    clear: glass.inner,
    wall: steel('#1F252E', 0.6, 0.45, THREE.DoubleSide),
    wallIn: new THREE.MeshStandardMaterial({ map: wallMap, roughness: 0.68, metalness: 0.4, envMap: shine, envMapIntensity: 0.45 }),
    floor: new THREE.MeshStandardMaterial({ map: floorMap, roughnessMap: floorMap.userData.rough, color: '#E2E8F0', roughness: 0.95, metalness: 0.45, envMap: shine, envMapIntensity: 0.55 }),
    ceiling: new THREE.MeshStandardMaterial({ map: ceilingMap, roughness: 0.85, metalness: 0.3 }),
    frame: steel('#2E3640', 0.4, 0.7),
    post: smooth('#39424E', { roughness: 0.3, metalness: 0.8 }),
    upright: steel('#3D5A78', 0.45, 0.5),
    beam: steel('#E0A91C', 0.45, 0.35),
    beamDark: steel('#A87A12', 0.5, 0.4),
    deck: steel('#2C333C', 0.5, 0.6),
    body: steel('#2A313B', 0.55, 0.5),
    top: steel('#3A434F', 0.35, 0.6),
    dark: steel('#14181E', 0.6, 0.5),
    hull: smooth('#FFFFFF', { map: thrusterSkin(), roughness: 0.42 }),
    hullPlain: steel('#AEB6C2', 0.4, 0.6),
    nozzle: smooth('#3B3F46', { roughness: 0.3, metalness: 0.85 }),
    heat: new THREE.MeshStandardMaterial({ color: '#1C1410', emissive: '#FF7A2A', emissiveIntensity: 0.35, roughness: 0.6, metalness: 0.7, side: THREE.DoubleSide }),
    crate: new THREE.MeshStandardMaterial({ map: crate(7), color: '#7D8796', roughness: 0.7, metalness: 0.25 }),
    crate12: new THREE.MeshStandardMaterial({ map: crate(12), color: '#6F8299', roughness: 0.7, metalness: 0.25 }),
    crate23: new THREE.MeshStandardMaterial({ map: crate(23), color: '#7E8A7A', roughness: 0.72, metalness: 0.2 }),
    crateWarm: new THREE.MeshStandardMaterial({ map: crate(31), color: '#B88A48', roughness: 0.7, metalness: 0.2 }),
    bin: steel('#3E6A8E', 0.6, 0.2),
    label: basic('#DDE4EC', { fog: false, toneMapped: false }),
    tool: steel('#8FA0B4', 0.35, 0.8),
    toolWarm: steel('#C08A3A', 0.45, 0.5),
    case: steel('#3C4450', 0.5, 0.5),
    rubber: steel('#121417', 0.9, 0.0),
    strap: steel('#D9A21E', 0.8, 0.05),
    cable: steel('#1A1D22', 0.7, 0.1),
    cableBlue: steel('#2F5F8F', 0.6, 0.1),
    chain: steel('#7B828C', 0.35, 0.9),
    pegboard: new THREE.MeshStandardMaterial({ map: pegboard(), roughness: 0.75, metalness: 0.3 }),
    keys: lit(keys()),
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
    fire: steel('#A3231B', 0.5, 0.3),
  };
}

// The bay's own: its colour as a lit line and as floor paint, and its plates.
function bayMaterials(base, machine, accent, number) {
  const label = (key, words, sub) => new THREE.MeshBasicMaterial({ map: plate(machine + key, 512, 96, accent, [[words, 46, '#E8F1FB'], ...(sub ? [[sub, 0, '#000']] : [])]), toneMapped: false, fog: false });
  return {
    ...base,
    accent: basic(accent, { fog: false }),
    accentPaint: new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -1 }),
    benchA: label(':benchA', 'BENCH A'),
    benchB: label(':benchB', 'BENCH B'),
    rackA: label(':rackA', 'SPARES  ·  RACK 1'),
    rackB: label(':rackB', 'SPARES  ·  RACK 2'),
    cradleSign: label(':cradle', 'THRUSTER SERVICE  ·  KEEP CLEAR'),
    readout: new THREE.MeshBasicMaterial({ map: readout(accent, number * 7 + 1), toneMapped: false, fog: false }),
    readout2: new THREE.MeshBasicMaterial({ map: readout(accent, number * 7 + 2), toneMapped: false, fog: false }),
  };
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
  const look = (machine) => {
    const wedge = wedges.find((item) => item.machine === machine);
    return { accent: wedge?.lit ? wedge.accent : '#8FB8E0', name: wedge?.name ?? machine };
  };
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

  // The shell: the plated floor, the coffered ceiling and the panelled back wall, laid in metres
  // along the curve, cut straight where they meet the lane.
  const edge = STREET + 0.6;
  const cut = (r) => Math.asin(Math.min(1, edge / r));
  const floor = new THREE.Mesh(ringPiece(r0, r1, cut, (r) => TAU - cut(r), 0.012, { segments: 360 }), base.floor);
  floor.receiveShadow = true;
  floor.userData.keep = true;
  all.add(floor);
  const ceiling = ringPiece(r0, r1, cut, (r) => TAU - cut(r), BAY.h, { down: true, segments: 360 });
  const uv = ceiling.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setX(i, (uv.getX(i) / r0) * r1);   // its coffers run with the ribs
  all.add(new THREE.Mesh(ceiling, base.ceiling));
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
    box(g, 0.3, BAY.h, 0.14, base.frame, 0, BAY.h / 2, -0.07, false);
    box(g, 0.34, 0.3, 0.18, base.dark, 0, 0.15, -0.09, false);
    box(g, 0.06, BAY.h - 0.6, 0.02, base.dark, 0, BAY.h / 2, -0.15, false);
    if (i % 3 === 0) numberPlate(g, (i / 3) % 100, 0, 3.2, -0.165, Math.PI);
    box(g, 0.05, 0.05, 0.48, base.frame, 0, TRAY_Y - 0.06, -0.38, false);
    for (const y of PIPES) box(g, 0.08, 0.1, 0.26, base.frame, 0, y, -0.2, false);
    const beam = new THREE.Group();
    beam.position.copy(g.position);
    beam.rotation.copy(g.rotation);
    all.add(beam);
    box(beam, 0.2, 0.34, r1 - r0 - 0.3, base.frame, 0, BAY.h - 0.17, -(r1 - r0) / 2 - 0.1, false);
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
  const inside = (s0, s1, offAt, y, deepAt, high, material, tight = [offAt, deepAt]) => {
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
        const piece = box(all, Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + 0.01, high, deep, material, (p0[0] + p1[0]) / 2, y, (p0[1] + p1[1]) / 2, false);
        piece.rotation.y = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]) - Math.PI / 2;
      }
    }
  };
  const open = [...holes.map(([a, c]) => [a - 0.2, c + 0.2]), ...cuts.filter((item) => item.kind === 'ramp').map((item) => [line.faceAt(item.lo), line.faceAt(item.hi)])].sort((p, q) => p[0] - q[0]);
  let at0 = 0;
  for (const [a, c] of [...open, [line.length, line.length]]) {
    if (a > at0 + 0.05) {
      inside(at0, a, 0.2, 0.08, 0.36, 0.16, base.frame, [0.13, 0.22]);
      inside(at0, a, 0.32, 0.165, 0.02, 0.012, base.strip, [0.2, 0.02]);
      inside(at0, a, 0.15, GLASS_TOP - 0.08, 0.28, 0.16, base.frame);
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
    doorSign(outside, line, s, away, { name: name.toUpperCase(), under: 'CREW BAY', accent });

    // What stands in it, each turned with the gallery's curve where it stands.
    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = 1024;
    screenCanvas.height = 512;
    const screenTex = new THREE.CanvasTexture(screenCanvas);
    screenTex.colorSpace = THREE.SRGBColorSpace;
    screenTex.anisotropy = 8;
    let screen = null;
    bay.parts.forEach((part) => {
      const g2 = holder(all, bay, part.u, part.v);
      if (part.name === 'console') screen = desk(g2, part, mats, screenTex, mats.readout);
      else if (part.name === 'bench-left') bench(g2, part, mats, mats.benchA, mats.readout2, -1);
      else if (part.name === 'bench-right') bench(g2, part, mats, mats.benchB, mats.readout, 1);
      else if (part.name === 'rack-left') rack(g2, part, mats, 4049 + index * 97, mats.rackA);
      else if (part.name === 'rack-right') rack(g2, part, mats, 5051 + index * 89, mats.rackB);
      else if (part.name === 'cradle') {
        cradle(g2, part, mats, BAY.h, part.v, mats.cradleSign, mats.readout2);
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
    face(wallSign, wide, tall, bannerMaterial([wide, tall], 200, { name: name.toUpperCase(), under: `BAY ${String(index + 1).padStart(2, '0')}`, accent }, { onTop: false, side: THREE.FrontSide }), 0, WALL_NAME.foot + tall / 2, 0).userData.keep = true;
    box(wallSign, wide + 0.1, tall + 0.1, 0.05, base.dark, 0, WALL_NAME.foot + tall / 2, 0.03, false);
    // Where the droids work, and the walk's line past the door.
    for (const work of BAY_WORK) station(all, bay, work, mats);
    return { bay, name, accent, screen, screenCanvas, screenTex };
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
      box(g, 0.75, 1.05, 0.16, base.case, 0, 1.55, -0.08, false);
      box(g, 0.7, 0.012, 0.01, base.dark, 0, 1.55, -0.165, false);
      box(g, 0.02, 0.18, 0.03, base.tool, 0.3, 1.55, -0.175, false);
      box(g, 0.05, 0.03, 0.01, base.led, -0.25, 1.98, -0.165, false);
      box(g, 0.05, 0.03, 0.01, base.ledWarm, -0.17, 1.98, -0.165, false);
      face(g, 0.18, 0.16, base.yellow, 0, 1.85, -0.162);
      cyl(g, 0.04, 0.04, TRAY_Y - 2.1, base.case, 0.2, (TRAY_Y + 2.1) / 2, -0.1, 8, false);
    } else if (kind === 'dock') {
      box(g, 0.9, 1.5, 0.12, base.body, 0, 0.75, -0.06, false);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 6, 28), base.glow);
      halo.position.set(0, 0.95, -0.125);
      g.add(halo);
      for (const s of [-1, 1]) box(g, 0.06, 0.12, 0.05, base.tool, s * 0.12, 0.5, -0.14, false);
      flat(g, 1.1, 0.7, base.dark, 0, 0.018, -0.5);
      for (const s of [-1, 1]) flat(g, 0.06, 0.7, base.yellow, s * 0.55, 0.021, -0.5);
      floorStencil(g, 'CHARGE', 0.18, '#D8DEE6', 0, -0.95);
    } else {
      box(g, 0.5, 0.85, 0.18, base.fire, 0, 1.2, -0.09, false);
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
  mirrorGlass({ meshes: glass, line, top: GLASS_TOP, hide: [clear] });
  if (!lamp) lamp = new THREE.PointLight('#E4F0FF', 0, 18, 1.2);
  root.add(lamp);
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

// Every door and how far open it is, for checks from outside.
export function bayReport() {
  return doors.map((item) => ({ door: item.at.map((v) => Number(v.toFixed(2))), open: Number(item.open.toFixed(2)) }));
}
