// The cryo-lab and the crew quarters (design.md, the hab part).
//
// The cryo-lab (24, 25, 26, 27), also the plans' sick bay, is tiled all over in small white square tiles, under rectangular
// ceiling lamps in white frames. Its aft wall is broken by three big rounded-square recesses in
// thick black bolted frames, lined in dark navy padding: the outer two each hold a steel equipment
// tower with its labels and outlets and a pair of drip pumps on a pole; the middle one the grey
// round-cornered pressure door, its round porthole and yellow arrow decals, in a grey surround, a
// fold-down seat either side of it and a stool before it. Beside them a wall panel of switches over
// a grey label board, a small monitor on an arm between the first two recesses, and a yellow
// defibrillator between the last two. The three hypersleep beds stand out in the floor, long along
// the room: long white boxes with a chamfered head, on a plinth of mesh with steel rails along it;
// each a solid white lid hinged on its long side, two round fittings and the steel head fitting with
// its round dial and cyan display on top, slot handles in its chamfers, and a round canister on the
// foot deck. Under the lid a wet clear sheet with a beige strip lies in a white frame. In the fore
// wall the teal-tiled window bay holds two rounded-square windows in thick white frames, a row of
// bags over them and a grey gas cylinder beside them.
//
// The crew quarters (23), beyond the round hatchway from the supply module in their -x wall: teal quilted walls,
// on its far wall a column of three rounded-square panels in white frames, the top one a window and
// the two under it hatch covers each crossed by a blue diagonal bar; white bags strapped up the wall
// beside them; and the bunk with its bedding in an alcove along the fore side, a white-tiled post at
// its end carrying three reels, a gauge and a grab-rail ladder.
//
// Working a bed lifts its lid on its hinge along the bed's long side; working it again lowers it.
//
// Everything is in the room's coordinates (plan.js).
import { THREE, std, basic, sign } from '../../../storyboard/rig.js';
import { AREAS as ALL, DOORWAYS as WAYS, LAYOUT, ROOMS, OPENINGS, RZ, BUNK_STORE } from './plan.js';
import {
  COLOURS, FACE, hash, unit, bin, quad, block, cube, rod, pipe, mesh, meshes, hitBox, plate, wall, rounded, openingHole,
  band, reveal, onWall, hatchRim, roundWindow, bag, lamp, fill, gate, painted, quilting, quiltRise, surfaces,
} from './kit.js';

export const AREAS = ALL.hab;
export const DOORWAYS = WAYS.hab;

const PI = Math.PI;
const TAU = PI * 2;
const ease = (p) => p * p * (3 - 2 * p);
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const xyz = ([x, y, z]) => ({ x, y, z });

///////////////
// Measures
///////////////

const CRYO = ROOMS.cryo;
const BUNKS = ROOMS.bunks;
const Y0 = CRYO.floor;         // both rooms' floor
const Y1 = CRYO.ceiling;       // and their ceiling
const AFT = RZ[0];             // the aft wall, with the recesses
const FORE = RZ[1];            // the fore wall, with the window bay

// The recesses in the aft wall (plan.js LAYOUT.recesses: `at` the middle of the sill): their rounded
// corners, the black bolted frame round each, how far it stands proud and how far its black runs in,
// how deep each runs back, and the bolts' spacing.
const RECESS = { corner: 0.26, frame: 0.12, proud: 0.04, black: 0.08, deep: [0.55, 0.45, 0.55], bolts: 0.13 };
// The pressure door in the middle recess and its grey surround (24): smaller than a room's door.
const PDOOR = { wide: 0.62, tall: 1.18, corner: 0.12, ring: 0.11, sill: 0.08, stand: 0.06 };

// The beds (LAYOUT.beds), heights over the floor: the plinth's top, the body's top where the lid
// shuts, the lid's thickness; the chamfer cut off the head's corners, the foot deck the lid stops
// short of, the rim round the tub; how far the lid lifts; the tub's floor and the sheet in it.
const BED = { plinth: 0.2, top: 0.8, lid: 0.07, chamfer: 0.2, deck: 0.24, rim: 0.07, open: (70 * PI) / 180, floor: 0.52, sheet: 0.62 };

// The window bay in the fore wall (27): its extent along the wall and up it, and its two windows.
const BAY = { x: [-13.25, -10.35], y: [Y0 + 0.55, Y0 + 2.05] };
const PANES = [-12.45, -11.15].map((x) => ({ a: x, y: Y0 + 1.3, w: 0.95, h: 0.65 }));

// The crew quarters' far wall: the column of three panels (23) about z, at heights ys, each `w` by `h`
// inside its frame; the top one a window.
const COLUMN = { z: 2.35, ys: [Y0 + 0.5, Y0 + 1.2, Y0 + 1.9], w: 0.56, h: 0.5, r: 0.1, frame: 0.08 };
// The bunk (LAYOUT.bunk): its front, the alcove's back (kept CLEAR inside the block, so the eye
// walking behind it keeps clear), the white-tiled post at its end, and the shelf's height.
const BUNK = (() => {
  const { at, half } = LAYOUT.bunk;
  return {
    x1: BUNKS.x[1],
    front: at[2] - half[1],
    wall: at[2] + half[1] - 0.17,
    post: [at[0] - half[0] + 0.25, at[0] - half[0] + 0.4],
    shelf: Y0 + 0.82,
  };
})();

///////////////
// Small makers
///////////////

// A shared material with a glow of its own: `colour` at `k`, through its pattern when it has one.
function lit(material, colour, k, patterned = true) {
  const made = material.clone();
  made.emissive = new THREE.Color(colour);
  if (patterned && made.map) made.emissiveMap = made.map;
  made.emissiveIntensity = k;
  return made;
}

// Any geometry of three.js, placed, turned and scaled, put into a heap of triangles.
const placing = new THREE.Matrix4();
const turning = new THREE.Quaternion();
const euler = new THREE.Euler();
function put(into, geometry, at, turn = [0, 0, 0], scale = [1, 1, 1]) {
  const shape = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  placing.compose(new THREE.Vector3(...at), turning.setFromEuler(euler.set(...turn)), new THREE.Vector3(...scale));
  shape.applyMatrix4(placing);
  into.position.push(...shape.attributes.position.array);
  into.normal.push(...shape.attributes.normal.array);
  into.uv.push(...shape.attributes.uv.array);
  shape.dispose();
  geometry.dispose();
}

// A flat sheet: the outline [[a, b], ...] with holes cut out of it, each point put in the room by
// `place(a, b)`, facing `normal`.
function sheet(into, outline, holes, place, normal) {
  const shape = new THREE.Shape(outline.map(([a, b]) => new THREE.Vector2(a, b)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([a, b]) => new THREE.Vector2(a, b))));
  const geometry = new THREE.ShapeGeometry(shape, 1);
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  for (let i = 0; i < index.length; i += 3) {
    const flat = [index[i], index[i + 1], index[i + 2]].map((k) => [p.getX(k), p.getY(k)]);
    const tri = flat.map(([a, b]) => place(a, b));
    const e1 = tri[1].map((v, d) => v - tri[0][d]);
    const e2 = tri[2].map((v, d) => v - tri[0][d]);
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const order = n[0] * normal[0] + n[1] * normal[1] + n[2] * normal[2] >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...tri[k]);
      into.normal.push(...normal);
      into.uv.push(flat[k][0], flat[k][1]);
    }
  }
  geometry.dispose();
}

// The edge of a run of points swept from d0 to d1, placed by `at(a, y, d)`, facing out from the run's
// middle: the outer edge of a frame standing proud of a wall.
function edge(into, outline, at, d0, d1) {
  const ca = outline.reduce((sum, [a]) => sum + a, 0) / outline.length;
  const cy = outline.reduce((sum, [, y]) => sum + y, 0) / outline.length;
  const middle = at(ca, cy, 0);
  for (let i = 0; i < outline.length; i += 1) {
    const [a0, y0] = outline[i];
    const [a1, y1] = outline[(i + 1) % outline.length];
    const out = unit(at((a0 + a1) / 2, (y0 + y1) / 2, 0).map((v, k) => v - middle[k]));
    quad(into, [at(a0, y0, d0), at(a1, y1, d0), at(a1, y1, d1), at(a0, y0, d1)], out);
  }
}

// A prism standing on a plan outline [[x, z], ...] from y0 to y1: its sides facing out, its top, and
// its underside if asked.
function prism(into, outline, y0, y1, { top = true, bottom = false } = {}) {
  const cx = outline.reduce((sum, [x]) => sum + x, 0) / outline.length;
  const cz = outline.reduce((sum, [, z]) => sum + z, 0) / outline.length;
  for (let i = 0; i < outline.length; i += 1) {
    const [x0, z0] = outline[i];
    const [x1, z1] = outline[(i + 1) % outline.length];
    const out = unit([(x0 + x1) / 2 - cx, 0, (z0 + z1) / 2 - cz]);
    quad(into, [[x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0]], out);
  }
  if (top) plate(into, outline, y1, 1);
  if (bottom) plate(into, outline, y0, -1);
}

// Points spaced about `step` apart round a closed run of points.
function around(outline, step) {
  const lengths = outline.map((p, i) => Math.hypot(outline[(i + 1) % outline.length][0] - p[0], outline[(i + 1) % outline.length][1] - p[1]));
  const total = lengths.reduce((sum, l) => sum + l, 0);
  const count = Math.max(4, Math.round(total / step));
  const points = [];
  let i = 0;
  let run = 0;
  for (let k = 0; k < count; k += 1) {
    const want = (k / count) * total;
    while (i < lengths.length - 1 && run + lengths[i] < want) {
      run += lengths[i];
      i += 1;
    }
    const f = (want - run) / (lengths[i] || 1);
    const [a0, y0] = outline[i];
    const [a1, y1] = outline[(i + 1) % outline.length];
    points.push([a0 + (a1 - a0) * f, y0 + (y1 - y0) * f]);
  }
  return points;
}

// A flat panel `w` by `h` whose face is drawn on a canvas and lit like the wall it hangs on (a sign
// glows): a label board, a decal, a tower's face.
function decal(parent, w, h, draw, { at, rx = 0, ry = 0, ppm = 300, transparent = false, name = '' }) {
  const material = painted(draw, [Math.max(2, Math.round(w * ppm)), Math.max(2, Math.round(h * ppm))], { rough: 0.6, metal: 0.05 });
  material.map.wrapS = material.map.wrapT = THREE.ClampToEdgeWrapping;
  if (transparent) {
    material.transparent = true;
    material.depthWrite = false;
  }
  const made = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  made.position.set(...at);
  made.rotation.set(rx, ry, 0);
  made.name = name;
  parent.add(made);
  return made;
}

// A rectangular ceiling lamp in its white frame (24), `w` by `d` about [x, z] under the ceiling y: the
// frame's face and its edge, the lit panel set up in it, and the white bars across the panel.
function ceilingLamp(bins, x, z, y, [w, d] = [1.0, 0.34]) {
  const box = (hx, hz) => [[x - hx, z - hz], [x + hx, z - hz], [x + hx, z + hz], [x - hx, z + hz]];
  const outer = box(w / 2, d / 2);
  const inner = box(w / 2 - 0.07, d / 2 - 0.06);
  plate(bins.frame, outer, y - 0.03, -1, [inner]);
  prism(bins.frame, outer, y - 0.03, y, { top: false });
  plate(bins.cool, inner, y - 0.012, -1);
  for (const f of [-0.32, 0, 0.32]) cube(bins.frame, 0.025, 0.012, d - 0.12, x + f * (w - 0.14), y - 0.02, z);
}

///////////////
// The cryo-lab
///////////////

// A recess's outline in the aft wall, [a, y] along it, grown `grow` all round: the opening, and its
// black frame's outside.
const recessHole = (r, grow = 0) => rounded(r.at[0], r.at[1] + r.tall / 2, r.wide + 2 * grow, r.tall + 2 * grow, RECESS.corner + grow, 5);

// The floor and ceiling in white tile, the four walls: the recesses cut in the aft wall, the window
// bay's outline in the fore wall, the round hatchways in the end walls with their black bolted rims;
// a dark skirting along the long walls.
function cryoShell(bins) {
  const { x, z } = CRYO;
  const box = [[x[0], z[0]], [x[1], z[0]], [x[1], z[1]], [x[0], z[1]]];
  plate(bins.tile, box, Y0, 1);
  plate(bins.ceil, box, Y1, -1);
  wall(bins.tile, { across: 'z', at: AFT, from: x[0], to: x[1], low: Y0, high: Y1, facing: 1, holes: LAYOUT.recesses.map((r) => recessHole(r)) });
  const bay = rounded((BAY.x[0] + BAY.x[1]) / 2, (BAY.y[0] + BAY.y[1]) / 2, BAY.x[1] - BAY.x[0], BAY.y[1] - BAY.y[0], 0.05, 2);
  wall(bins.tile, { across: 'z', at: FORE, from: x[0], to: x[1], low: Y0, high: Y1, facing: -1, holes: [bay] });
  for (const side of ['-x', '+x']) {
    const holes = OPENINGS.filter((o) => o.room === 'cryo' && o.wall === side).map((o) => openingHole(o));
    wall(bins.tile, { across: 'x', at: side === '-x' ? x[0] : x[1], from: z[0], to: z[1], low: Y0, high: Y1, facing: side === '-x' ? 1 : -1, holes });
  }
  for (const o of OPENINGS.filter((entry) => entry.room === 'cryo')) hatchRim(bins.rim, bins.bolt, o);
  for (const [zz, s] of [[AFT, 1], [FORE, -1]]) cube(bins.rim, x[1] - x[0], 0.05, 0.012, (x[0] + x[1]) / 2, Y0 + 0.025, zz + s * 0.006, [s > 0 ? '-w' : '+w']);
}

// The window bay (27): teal tile inside a thin white trim, two rounded-square windows in thick white
// frames, white bags and a labelled box strapped in a row over them, and a grey gas cylinder beside.
function windowBay(bins, zone) {
  const [a0, a1] = BAY.x;
  const [b0, b1] = BAY.y;
  const holes = PANES.map(({ a, y, w, h }) => rounded(a, y, w, h, 0.14));
  wall(bins.tealTile, { across: 'z', at: FORE, from: a0, to: a1, low: b0, high: b1, facing: -1, holes });
  const bay = rounded((a0 + a1) / 2, (b0 + b1) / 2, a1 - a0, b1 - b0, 0.05, 2);
  const trim = rounded((a0 + a1) / 2, (b0 + b1) / 2, a1 - a0 + 0.1, b1 - b0 + 0.1, 0.1, 2);
  const { at } = onWall('cryo', '+z');
  band(bins.frame, bay, trim, (a, y) => at(a, y, 0.015), [0, 0, -1]);
  edge(bins.frame, trim, at, 0, 0.015);
  const panes = PANES.map(({ a, y, w, h }, i) => roundWindow(zone, bins.frame, 'cryo', '+z', a, y, w, h, { r: 0.14, frame: 0.1, name: `endurance-hab-cryo-window${i + 1}` }));
  // Over the windows, a row of bags and a box with its label, kept shallow where the eye passes.
  bag(bins.bagCloth, bins.strap, [-13.0, Y0 + 1.9, FORE - 0.065], [0.48, 0.24, 0.12], [0, 0, -1]);
  bag(bins.bagCloth, bins.strap, [-11.8, Y0 + 1.92, FORE - 0.065], [0.56, 0.26, 0.12], [0, 0, -1]);
  cube(bins.frame, 0.4, 0.22, 0.1, -10.85, Y0 + 1.9, FORE - 0.05, ['+w']);
  decal(zone, 0.22, 0.08, boxLabel, { at: [-10.85, Y0 + 1.9, FORE - 0.101], ry: PI, ppm: 500, name: 'endurance-hab-bay-label' });
  // The gas cylinder, upright in two brackets at the bay's end: its valve, its handle, its label.
  const [gx, gz] = [-10.55, FORE - 0.11];
  put(bins.door, new THREE.CylinderGeometry(0.085, 0.085, 0.62, 14), [gx, Y0 + 0.88, gz]);
  put(bins.door, new THREE.SphereGeometry(0.085, 14, 4, 0, TAU, 0, PI / 2), [gx, Y0 + 1.19, gz]);
  put(bins.door, new THREE.SphereGeometry(0.085, 14, 4, 0, TAU, PI / 2, PI / 2), [gx, Y0 + 0.57, gz]);
  put(bins.steel, new THREE.CylinderGeometry(0.022, 0.026, 0.1, 8), [gx, Y0 + 1.31, gz]);
  rod(bins.steel, [gx - 0.07, Y0 + 1.33, gz], [gx + 0.07, Y0 + 1.33, gz], 0.012, 6);
  for (const y of [Y0 + 0.7, Y0 + 1.08]) cube(bins.rim, 0.2, 0.03, 0.03, gx, y, FORE - 0.015);
  decal(zone, 0.12, 0.2, cylinderLabel, { at: [gx, Y0 + 0.86, gz - 0.087], ry: PI, ppm: 600, name: 'endurance-hab-cylinder-label' });
  return panes;
}

// One recess in the aft wall (24): its black bolted frame standing proud of the tile, the black
// carried a little way in, the navy padded lining back to its back wall, and the bolts round it.
function recess(bins, r, deep) {
  const { at } = onWall('cryo', '-z');
  const inner = recessHole(r);
  const outer = recessHole(r, RECESS.frame);
  const middle = [r.at[0], r.at[1] + r.tall / 2];
  band(bins.rim, inner, outer, (a, y) => at(a, y, RECESS.proud), [0, 0, 1]);
  edge(bins.rim, outer, at, 0, RECESS.proud);
  reveal(bins.rim, inner, (a, y, d) => at(a, y, RECESS.proud - d), RECESS.proud + RECESS.black, middle);
  reveal(bins.navy, inner, (a, y, d) => at(a, y, -RECESS.black - d), deep - RECESS.black, middle);
  sheet(bins.navy, inner, [], (a, y) => at(a, y, -deep), [0, 0, 1]);
  for (const [a, y] of around(recessHole(r, RECESS.frame / 2), RECESS.bolts)) {
    block(bins.bolt, at(a, y, RECESS.proud + 0.008), [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.016, 0.016, 0.008], ['-w']);
  }
}

// An equipment tower at the back of a recess (24, 25): a steel column with its face of labels, tags
// and outlets; two drip pumps with their small screens on a pole beside it; a hose looped off a hook;
// a dial on the lining.
function tower(bins, zone, r, deep, side, n) {
  const back = AFT - deep;
  const x = r.at[0] + side * 0.17;
  const y0 = r.at[1];
  cube(bins.steel, 0.34, 1.42, 0.1, x, y0 + 0.73, back + 0.05, ['-w']);
  cube(bins.dark, 0.38, 0.04, 0.12, x, y0 + 1.46, back + 0.06);
  decal(zone, 0.32, 1.36, towerFace, { at: [x, y0 + 0.74, back + 0.101], ppm: 260, name: `endurance-hab-tower${n}` });
  const px = r.at[0] - side * 0.32;
  rod(bins.steel, [px, y0 + 0.2, back + 0.14], [px, y0 + 1.42, back + 0.14], 0.012, 6);
  for (const [k, y] of [[0, y0 + 0.86], [1, y0 + 1.16]]) {
    cube(bins.frame, 0.11, 0.2, 0.08, px - side * 0.07, y, back + 0.16);
    sign(zone, 0.06, 0.05, pumpScreen, { x: px - side * 0.07, y: y + 0.04, z: back + 0.201, ppm: 900, fog: false });
    cube(bins.steel, 0.04, 0.02, 0.02, px - side * 0.02, y, back + 0.15);
    put(bins.rail, new THREE.CylinderGeometry(0.006, 0.006, 0.18, 4), [px - side * 0.07, y - 0.19, back + 0.16 + 0.01 * k]);
  }
  pipe(bins.dark, [[px + side * 0.12, y0 + 1.32, back + 0.04], [px + side * 0.14, y0 + 1.0, back + 0.1], [px + side * 0.1, y0 + 0.82, back + 0.12], [px + side * 0.05, y0 + 1.05, back + 0.08], [px + side * 0.08, y0 + 1.32, back + 0.04]], 0.012, 5);
  cube(bins.frame, 0.12, 0.12, 0.02, x + side * 0.3, y0 + 1.05, back + 0.01, ['-w']);
  decal(zone, 0.1, 0.1, dial, { at: [x + side * 0.3, y0 + 1.05, back + 0.021], ppm: 600, name: `endurance-hab-dial${n}` });
}

// The middle recess (24): the grey pressure door at its back in a grey surround standing out from it,
// its round porthole in a white ring and its decals, latches and handle; a fold-down seat either side
// on its grey post with a back bar over it; the stool before the door.
function pressureDoor(bins, zone, r, deep) {
  const back = AFT - deep;
  const cx = r.at[0];
  const cy = r.at[1] + PDOOR.sill + PDOOR.tall / 2;
  const leaf = rounded(cx, cy, PDOOR.wide, PDOOR.tall, PDOOR.corner, 4);
  const ring = rounded(cx, cy, PDOOR.wide + 2 * PDOOR.ring, PDOOR.tall + 2 * PDOOR.ring, PDOOR.corner + PDOOR.ring, 4);
  const at = (a, y, d = 0) => [a, y, back + d];
  sheet(bins.door, leaf, [], (a, y) => at(a, y, 0.02), [0, 0, 1]);
  band(bins.door, leaf, ring, (a, y) => at(a, y, 0.02 + PDOOR.stand), [0, 0, 1]);
  edge(bins.door, ring, at, 0, 0.02 + PDOOR.stand);
  reveal(bins.door, leaf, (a, y, d) => at(a, y, 0.02 + PDOOR.stand - d), PDOOR.stand, [cx, cy]);
  const py = cy + 0.06;
  put(bins.frame, new THREE.TorusGeometry(0.115, 0.022, 6, 24), [cx, py, back + 0.03]);
  const pane = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), basic('#B4CCE4', { fog: false }));
  pane.position.set(cx, py, back + 0.021);
  pane.name = 'endurance-hab-door-porthole';
  zone.add(pane);
  decal(zone, PDOOR.wide - 0.04, PDOOR.tall - 0.04, doorFace, { at: [cx, cy, back + 0.022], ppm: 300, transparent: true, name: 'endurance-hab-door' });
  for (const s of [-1, 1]) cube(bins.dark, 0.06, 0.05, 0.02, cx + s * 0.2, cy + 0.44, back + 0.03);
  rod(bins.steel, [cx + 0.2, cy - 0.12, back + 0.07], [cx + 0.2, cy + 0.1, back + 0.07], 0.012, 6);
  for (const y of [cy - 0.12, cy + 0.1]) rod(bins.steel, [cx + 0.2, y, back + 0.02], [cx + 0.2, y, back + 0.07], 0.008, 4);
  for (const s of [-1, 1]) {
    const px = cx + s * 0.59;
    cube(bins.door, 0.05, 1.35, 0.05, px, r.at[1] + 0.7, back + 0.08);
    cube(bins.frame, 0.22, 0.035, 0.32, cx + s * 0.5, r.at[1] + 0.58, back + 0.2);
    cube(bins.frame, 0.2, 0.06, 0.035, cx + s * 0.5, r.at[1] + 1.05, back + 0.06);
    rod(bins.door, [px, r.at[1] + 0.4, back + 0.08], [px, r.at[1] + 0.56, back + 0.32], 0.012, 4);
  }
  const [sx, sz] = [cx + 0.12, AFT - 0.2];
  const floor = r.at[1];
  put(bins.steel, new THREE.CylinderGeometry(0.13, 0.15, 0.025, 16), [sx, floor + 0.0125, sz]);
  put(bins.steel, new THREE.CylinderGeometry(0.026, 0.026, 0.44, 8), [sx, floor + 0.245, sz]);
  put(bins.blue, new THREE.CylinderGeometry(0.16, 0.16, 0.05, 18), [sx, floor + 0.49, sz]);
  put(bins.rim, new THREE.CylinderGeometry(0.162, 0.162, 0.015, 18), [sx, floor + 0.46, sz]);
}

// The fittings between and beside the recesses (24, 25): the switch panel over the grey label board,
// the small monitor on its arm, the yellow defibrillator in its holder.
function aftFittings(bins, zone) {
  const [r0, r1, r2] = LAYOUT.recesses;
  const z = AFT;
  const px = (CRYO.x[0] + r0.at[0] - r0.wide / 2 - RECESS.frame) / 2 + 0.04;
  cube(bins.door, 0.46, 0.3, 0.025, px, Y0 + 1.62, z + 0.0125, ['-w']);
  decal(zone, 0.44, 0.28, switchPanel, { at: [px, Y0 + 1.62, z + 0.026], ppm: 500, name: 'endurance-hab-switch-panel' });
  for (let i = 0; i < 4; i += 1) rod(bins.steel, [px - 0.12 + i * 0.07, Y0 + 1.6, z + 0.026], [px - 0.12 + i * 0.07, Y0 + 1.63, z + 0.05], 0.006, 4);
  cube(bins.door, 0.4, 0.46, 0.02, px, Y0 + 1.12, z + 0.01, ['-w']);
  decal(zone, 0.38, 0.44, labelBoard, { at: [px, Y0 + 1.12, z + 0.021], ppm: 500, name: 'endurance-hab-label-board' });
  const mx = (r0.at[0] + r1.at[0]) / 2;
  cube(bins.door, 0.05, 0.5, 0.03, mx, Y0 + 1.15, z + 0.015, ['-w']);
  cube(bins.door, 0.05, 0.04, 0.06, mx, Y0 + 1.42, z + 0.03);
  cube(bins.frame, 0.34, 0.27, 0.07, mx, Y0 + 1.6, z + 0.065);
  sign(zone, 0.28, 0.2, monitorScreen, { x: mx, y: Y0 + 1.61, z: z + 0.1005, ppm: 600, fog: false });
  cube(bins.dark, 0.3, 0.035, 0.01, mx, Y0 + 1.48, z + 0.1);
  const dx = (r1.at[0] + r2.at[0]) / 2 + 0.05;
  cube(bins.rim, 0.27, 0.12, 0.1, dx, Y0 + 1.5, z + 0.05, ['-w']);
  cube(bins.rim, 0.27, 0.36, 0.02, dx, Y0 + 1.27, z + 0.01, ['-w']);
  cube(bins.yellow, 0.24, 0.3, 0.085, dx, Y0 + 1.25, z + 0.0625);
  decal(zone, 0.22, 0.28, defibFace, { at: [dx, Y0 + 1.25, z + 0.106], ppm: 600, name: 'endurance-hab-defibrillator' });
}

// A bed's plan outline, [x, z], its head (toward the aft wall) chamfered, from the head to z1, shrunk
// by `inset` all round.
function bedOutline(b, z1, inset = 0) {
  const [x] = b.at;
  const w = b.half[0] - inset;
  const z0 = b.at[2] - b.half[1] + inset;
  const c = BED.chamfer;
  return [[x - w, z1], [x - w, z0 + c], [x - w + c, z0], [x + w - c, z0], [x + w, z0 + c], [x + w, z1]];
}

// One bed (24, 25, 26): the plinth of mesh set in under the body, a steel rail along each side of it,
// the white body with its top round the tub, the slot handle in its side; the tub's white walls and
// dark floor, the wet sheet in it with its beige strip, the steel cradle at its head; and on the foot
// deck the round canister and its cyan tag.
function bed(bins, b) {
  const [x, , z] = b.at;
  const [hw, hl] = b.half;
  const foot = z + hl;
  const head = z - hl;
  const deck = foot - BED.deck;
  const y = (h) => Y0 + h;
  prism(bins.mesh, bedOutline(b, foot - 0.07, 0.07), y(0), y(BED.plinth), { top: false });
  for (const s of [-1, 1]) {
    rod(bins.steel, [x + s * (hw - 0.05), y(0.1), head + 0.25], [x + s * (hw - 0.05), y(0.1), foot - 0.12], 0.016, 6);
    for (const zz of [head + 0.25, foot - 0.12]) rod(bins.steel, [x + s * (hw - 0.05), y(0.1), zz], [x + s * (hw - 0.1), y(0.1), zz], 0.012, 4);
  }
  const outline = bedOutline(b, foot);
  prism(bins.frame, outline, y(BED.plinth), y(BED.top), { top: false, bottom: true });
  const tub = bedOutline(b, deck - 0.02, BED.rim);
  plate(bins.frame, outline, y(BED.top), 1, [tub]);
  const cx = tub.reduce((sum, [px]) => sum + px, 0) / tub.length;
  const cz = tub.reduce((sum, [, pz]) => sum + pz, 0) / tub.length;
  for (let k = 0; k < tub.length; k += 1) {
    const [x0, z0] = tub[k];
    const [x1, z1] = tub[(k + 1) % tub.length];
    const toward = unit([cx - (x0 + x1) / 2, 0, cz - (z0 + z1) / 2]);
    quad(bins.frame, [[x0, y(BED.floor), z0], [x1, y(BED.floor), z1], [x1, y(BED.top), z1], [x0, y(BED.top), z0]], toward);
  }
  plate(bins.dark, tub, y(BED.floor), 1);
  sheetOver(bins.sheet, bins.strap, x, head + BED.rim + 0.05, deck - 0.06, hw - BED.rim - 0.03);
  const hz = head + BED.rim + 0.12;
  pipe(bins.steel, [[x - 0.2, y(BED.sheet - 0.02), hz + 0.25], [x - 0.2, y(BED.sheet + 0.06), hz], [x + 0.2, y(BED.sheet + 0.06), hz], [x + 0.2, y(BED.sheet - 0.02), hz + 0.25]], 0.012, 5);
  cube(bins.dark, 0.012, 0.045, 0.2, x + hw + 0.004, y(BED.top - 0.12), foot - 0.35);
  cube(bins.steel, 0.006, 0.012, 0.16, x + hw + 0.009, y(BED.top - 0.11), foot - 0.35);
  put(bins.steel, new THREE.CylinderGeometry(0.105, 0.105, 0.09, 18), [x - 0.17, y(BED.top + 0.045), foot - BED.deck / 2]);
  put(bins.dark, new THREE.CylinderGeometry(0.06, 0.06, 0.004, 14), [x - 0.17, y(BED.top + 0.092), foot - BED.deck / 2]);
  cube(bins.cyan, 0.12, 0.012, 0.05, x + 0.04, y(BED.top + 0.006), foot - BED.deck / 2 - 0.03);
}

// The wet clear sheet over a bed (26): a shallow mound in the tub from z0 to z1, `half` either side
// of x, each cell its own facet so the light breaks on it, and the beige strip along it.
function sheetOver(into, stripInto, x, z0, z1, half) {
  const [nu, nv] = [6, 12];
  const at = (u, v) => {
    const px = x + (u * 2 - 1) * half;
    const pz = z0 + v * (z1 - z0);
    const rise = 0.07 * Math.pow(Math.sin(PI * u), 0.8) * Math.pow(Math.sin(PI * clamp(v * 1.05)), 0.4) + 0.006 * (hash(Math.round(u * 13) * 7 + Math.round(v * 29)) - 0.5);
    return [px, Y0 + BED.sheet + rise, pz];
  };
  for (let i = 0; i < nu; i += 1) {
    for (let j = 0; j < nv; j += 1) {
      const [u0, u1, v0, v1] = [i / nu, (i + 1) / nu, j / nv, (j + 1) / nv];
      quad(into, [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], [0, 1, 0]);
    }
  }
  const lift = (p) => [p[0], p[1] + 0.004, p[2]];
  for (let j = 0; j < nv; j += 1) {
    const [v0, v1] = [j / nv, (j + 1) / nv];
    quad(stripInto, [lift(at(0.34, v0)), lift(at(0.5, v0)), lift(at(0.5, v1)), lift(at(0.34, v1))], [0, 1, 0]);
  }
}

// A bed's lid (25, 26): a solid white slab over the tub, hinged along the bed's -x side, chamfered at
// the head; on top, two round fittings and the steel head fitting with its round dial and cyan
// display; a slot handle in each chamfer and one in the foot edge. Its group and an unseen box over
// the bed make the bed's control, so the bed is pointed at with its lid up or down. Returns the hinge.
function lid(zone, s, b, n) {
  const part = new THREE.Group();
  part.name = `pod${n}Lid`;
  zone.add(part);
  const [x, , z] = b.at;
  const [hw, hl] = b.half;
  const head = z - hl;
  const foot = z + hl - BED.deck;
  hitBox(part, `endurance-hab-pod${n}-bed`, 2 * hw, BED.top, 2 * hl, x, Y0 + BED.top / 2, z);
  const hinge = new THREE.Group();
  hinge.name = `endurance-hab-pod${n}-hinge`;
  const pivot = [x - hw, Y0 + BED.top, 0];
  hinge.position.set(...pivot);
  part.add(hinge);
  const white = bin();
  const steel = bin();
  const dark = bin();
  const y0 = Y0 + BED.top;
  const y1 = y0 + BED.lid;
  prism(white, bedOutline(b, foot), y0, y1, { bottom: true });
  for (const fz of [z - 0.15, z + 0.45]) {
    put(steel, new THREE.CylinderGeometry(0.075, 0.075, 0.012, 18), [x + 0.06, y1 + 0.006, fz]);
    put(dark, new THREE.CylinderGeometry(0.05, 0.05, 0.004, 16), [x + 0.06, y1 + 0.013, fz]);
    cube(steel, 0.07, 0.006, 0.014, x + 0.06, y1 + 0.016, fz);
  }
  const [hx, hz] = [x + 0.12, head + 0.36];
  put(steel, new THREE.CylinderGeometry(0.085, 0.085, 0.022, 20), [hx, y1 + 0.011, hz]);
  put(dark, new THREE.CylinderGeometry(0.062, 0.062, 0.006, 18), [hx, y1 + 0.024, hz]);
  cube(steel, 0.1, 0.01, 0.024, hx, y1 + 0.029, hz);
  cube(steel, 0.12, 0.02, 0.17, hx, y1 + 0.01, hz + 0.15);
  const c = BED.chamfer;
  for (const sx of [-1, 1]) {
    const mid = [x + sx * (hw - c / 2), y0 + BED.lid / 2, head + c / 2];
    const out = unit([sx, 0, -1]);
    block(dark, mid.map((v, k) => v + out[k] * 0.003), [unit([1, 0, sx]), [0, 1, 0], out], [0.08, 0.016, 0.004]);
  }
  cube(dark, 0.18, 0.03, 0.008, x + 0.1, y0 + BED.lid / 2, foot + 0.002);
  for (const [into, material, name] of [[white, s.frame, 'lid'], [steel, s.steel, 'fittings'], [dark, s.dark, 'slots']]) {
    into.position = into.position.map((v, k) => v - pivot[k % 3]);
    mesh(hinge, into, material, `endurance-hab-pod${n}-${name}`);
  }
  const local = [hx - pivot[0], y1 + 0.0205 - pivot[1], hz + 0.16 - pivot[2]];
  sign(hinge, 0.09, 0.12, (pen, w, h) => display(pen, w, h, n), { ...xyz(local), rx: -PI / 2, ppm: 900, fog: false });
  hitBox(hinge, `endurance-hab-pod${n}-reach`, 2 * hw, 0.12, 2 * hl - BED.deck, hw, BED.lid / 2, z - BED.deck / 2);
  return hinge;
}

///////////////
// The crew quarters
///////////////

// The crew quarters' floor, ceiling and walls in teal quilting: the hatchway from the supply module in
// its near wall with its rim, the column's window cut in the far wall.
function bunkShell(bins) {
  const { x, z } = BUNKS;
  const box = [[x[0], z[0]], [x[1], z[0]], [x[1], z[1]], [x[0], z[1]]];
  plate(bins.floor, box, Y0, 1);
  plate(bins.tealQuilt, box, Y1, -1);
  const pane = rounded(COLUMN.z, COLUMN.ys[2], COLUMN.w, COLUMN.h, COLUMN.r);
  wall(bins.tealQuilt, { across: 'x', at: x[0], from: z[0], to: z[1], low: Y0, high: Y1, facing: 1, holes: OPENINGS.filter((o) => o.room === 'bunks').map((o) => openingHole(o)) });
  wall(bins.tealQuilt, { across: 'x', at: x[1], from: z[0], to: z[1], low: Y0, high: Y1, facing: -1, holes: [pane] });
  wall(bins.tealQuilt, { across: 'z', at: z[0], from: x[0], to: x[1], low: Y0, high: Y1, facing: 1 });
  wall(bins.tealQuilt, { across: 'z', at: z[1], from: x[0], to: x[1], low: Y0, high: Y1, facing: -1 });
  for (const o of OPENINGS.filter((entry) => entry.room === 'bunks')) hatchRim(bins.rim, bins.bolt, o);
}

// The column of three panels on the far wall (23): the window at the top; under it two hatch covers,
// each a dark panel in the same thick white frame crossed corner to corner by a blue bar on two steel
// bosses, small label plates by it; and the blue hose running down beside them.
function column(bins, zone) {
  const { at } = onWall('bunks', '+x');
  const pane = roundWindow(zone, bins.frame, 'bunks', '+x', COLUMN.z, COLUMN.ys[2], COLUMN.w, COLUMN.h, { r: COLUMN.r, frame: COLUMN.frame, name: 'endurance-hab-bunks-window' });
  for (const y of COLUMN.ys.slice(0, 2)) {
    const inner = rounded(COLUMN.z, y, COLUMN.w, COLUMN.h, COLUMN.r);
    const outer = rounded(COLUMN.z, y, COLUMN.w + 2 * COLUMN.frame, COLUMN.h + 2 * COLUMN.frame, COLUMN.r + COLUMN.frame);
    band(bins.frame, inner, outer, (a, b) => at(a, b, 0.03), [-1, 0, 0]);
    edge(bins.frame, outer, at, 0, 0.03);
    reveal(bins.frame, inner, (a, b, d) => at(a, b, 0.03 - d), 0.02, [COLUMN.z, y]);
    sheet(bins.cover, inner, [], (a, b) => at(a, b, 0.01), [-1, 0, 0]);
    const lo = at(COLUMN.z + COLUMN.w / 2 - 0.08, y - COLUMN.h / 2 + 0.08, 0.035);
    const hi = at(COLUMN.z - COLUMN.w / 2 + 0.08, y + COLUMN.h / 2 - 0.08, 0.035);
    rod(bins.barBlue, lo, hi, 0.016, 6);
    for (const p of [lo, hi]) put(bins.steel, new THREE.CylinderGeometry(0.026, 0.026, 0.03, 10), [p[0] + 0.005, p[1], p[2]], [0, 0, PI / 2]);
    cube(bins.frame, 0.004, 0.03, 0.14, BUNKS.x[1] - 0.012, y + COLUMN.h / 2 - 0.05, COLUMN.z - 0.12);
    cube(bins.frame, 0.004, 0.03, 0.14, BUNKS.x[1] - 0.012, y - COLUMN.h / 2 + 0.04, COLUMN.z + 0.1);
  }
  pipe(bins.barBlue, [[BUNKS.x[1] - 0.02, Y0 + 2.1, COLUMN.z + 0.42], [BUNKS.x[1] - 0.04, Y0 + 1.4, COLUMN.z + 0.4], [BUNKS.x[1] - 0.03, Y0 + 0.6, COLUMN.z + 0.44], [BUNKS.x[1] - 0.06, Y0 + 0.05, COLUMN.z + 0.5]], 0.012, 5);
  return pane;
}

// The white bags (23): a column strapped up the far wall beside the panels on a steel strap rail,
// two over the bunk's head, and two by the hatch on the aft wall; all kept shallow at eye height.
function bunkBags(bins) {
  const xw = BUNKS.x[1];
  rod(bins.steel, [xw - 0.015, Y0 + 0.2, 1.68], [xw - 0.015, Y0 + 2.25, 1.68], 0.012, 4);
  [[Y0 + 0.42, 0.5, 0.36], [Y0 + 0.86, 0.46, 0.4], [Y0 + 1.32, 0.5, 0.38], [Y0 + 1.78, 0.46, 0.4]].forEach(([y, w, h], k) => {
    bag(bins.bagCloth, bins.strap, [xw - 0.055, y, 1.3 + (k % 2) * 0.03], [w, h, 0.1], [-1, 0, 0]);
  });
  bag(bins.bagCloth, bins.strap, [xw - 0.055, Y0 + 1.62, 3.15], [0.42, 0.34, 0.1], [-1, 0, 0]);
  bag(bins.bagCloth, bins.strap, [xw - 0.055, Y0 + 2.02, 3.2], [0.46, 0.3, 0.1], [-1, 0, 0]);
  bag(bins.bagCloth, bins.strap, [2.75, Y0 + 1.6, AFT + 0.055], [0.48, 0.38, 0.1], [0, 0, 1]);
  bag(bins.bagCloth, bins.strap, [3.3, Y0 + 1.15, AFT + 0.055], [0.44, 0.34, 0.1], [0, 0, 1]);
  // The aft wall kept close (23): a low row of strapped duffels and cases on the floor along it, a
  // rail over them and more bags packed up the wall to the ceiling; bags either side of the hatchway
  // in the inboard wall; so the gear is at arm's length on every side (plan.js BUNK_STORE).
  const [s0, s1] = BUNK_STORE.x;
  rod(bins.steel, [s0, Y0 + 0.62, AFT + 0.5], [s1, Y0 + 0.62, AFT + 0.5], 0.014, 5);
  for (let x = s0, k = 0; x < s1 - 0.3; k += 1) {
    const w = 0.5 + hash(k * 5 + 7) * 0.3;
    const h = 0.34 + hash(k * 3 + 1) * 0.18;
    bag(bins.bagCloth, bins.strap, [x + w / 2, Y0 + h / 2, AFT + 0.25], [w - 0.04, h, 0.42], [0, 0, 1]);
    x += w;
  }
  for (const [y, h] of [[Y0 + 0.82, 0.3], [Y0 + 2.08, 0.32]]) {
    for (let x = s0 + 0.05, k = 0; x < s1 - 0.3; k += 1) {
      const w = 0.4 + hash(k * 7 + y) * 0.25;
      if (!(y < Y0 + 1 || x + w / 2 < 2.5 || x + w / 2 > 3.55)) {
        x += w;
        continue;
      }
      bag(bins.bagCloth, bins.strap, [x + w / 2, y, AFT + 0.1], [w - 0.04, h, 0.16], [0, 0, 1]);
      x += w;
    }
  }
  const xi = BUNKS.x[0];
  for (const z of [0.95, 1.55, 4.85, 5.45]) {
    for (const [y, h] of [[Y0 + 0.5, 0.4], [Y0 + 1.15, 0.42], [Y0 + 1.8, 0.4]]) {
      bag(bins.bagCloth, bins.strap, [xi + 0.08, y, z], [0.5, h, 0.14], [1, 0, 0]);
    }
  }
}

// The bunk (23) in its alcove: the quilted wall at its back, the steel shelf on its legs with its lip,
// the mattress and the rumpled bedding and pillow on it, a duffel under it; at its end the white-tiled
// post with three reels, the gauge plate under them and the grab-rail ladder.
function bunk(bins, zone) {
  const { x1, front, wall: back, post, shelf } = BUNK;
  const [b0, b1] = [back - 0.06, back];
  wall(bins.tealQuilt, { across: 'z', at: b0, from: post[0], to: x1, low: Y0, high: Y1, facing: -1 });
  wall(bins.tealQuilt, { across: 'z', at: b1, from: post[0], to: x1, low: Y0, high: Y1, facing: 1 });
  const [p0, p1] = post;
  const pz0 = front + 0.17;
  cube(bins.tile, p1 - p0, Y1 - Y0, b1 - pz0, (p0 + p1) / 2, (Y0 + Y1) / 2, (pz0 + b1) / 2, ['+w']);
  const [s0, s1] = [p1, x1];
  const [sz0, sz1] = [front + 0.03, b0];
  cube(bins.steel, s1 - s0, 0.04, sz1 - sz0, (s0 + s1) / 2, shelf - 0.02, (sz0 + sz1) / 2);
  cube(bins.steel, s1 - s0, 0.07, 0.02, (s0 + s1) / 2, shelf + 0.005, sz0 + 0.01);
  for (const lx of [s0 + 0.08, (s0 + s1) / 2, s1 - 0.1]) cube(bins.steel, 0.04, shelf - Y0 - 0.04, 0.04, lx, (Y0 + shelf - 0.04) / 2, sz0 + 0.04);
  cube(bins.bedding, s1 - s0 - 0.04, 0.1, sz1 - sz0 - 0.04, (s0 + s1) / 2, shelf + 0.05, (sz0 + sz1) / 2);
  // The bedding, rumpled: a fixed scatter of folds over the mattress, and the pillow at the wall end.
  const [nu, nv] = [12, 5];
  const fold = (u, v) => {
    const px = s0 + 0.03 + u * (s1 - s0 - 0.36);
    const pz = sz0 + 0.02 + v * (sz1 - sz0 - 0.04);
    const rise = Math.min(1, v * 6, (1 - v) * 6, u * 8);
    return [px, shelf + 0.1 + rise * (0.04 + 0.05 * hash(Math.round(u * nu) * 17 + Math.round(v * nv) * 5) + 0.03 * Math.sin(u * 19 + v * 7)), pz];
  };
  for (let i = 0; i < nu; i += 1) {
    for (let j = 0; j < nv; j += 1) quad(bins.bedding, [fold(i / nu, j / nv), fold((i + 1) / nu, j / nv), fold((i + 1) / nu, (j + 1) / nv), fold(i / nu, (j + 1) / nv)], [0, 1, 0]);
  }
  put(bins.bedding, new THREE.SphereGeometry(1, 10, 6), [s1 - 0.22, shelf + 0.17, (sz0 + sz1) / 2], [0, 0.1, 0], [0.18, 0.07, 0.26]);
  bag(bins.bagCloth, bins.strap, [(s0 + s1) / 2 + 0.2, Y0 + 0.16, (sz0 + sz1) / 2 + 0.05], [0.7, 0.3, 0.36], [0, 0, -1]);
  cube(bins.dark, s1 - s0, shelf - Y0 - 0.1, 0.02, (s0 + s1) / 2, (Y0 + shelf - 0.1) / 2, b0 - 0.012);
  const face = p0;
  const rz = pz0 + 0.17;
  for (const y of [Y0 + 0.72, Y0 + 0.98, Y0 + 1.24]) {
    put(bins.frame, new THREE.CylinderGeometry(0.11, 0.11, 0.09, 18), [face - 0.045, y, rz], [0, 0, PI / 2]);
    put(bins.steel, new THREE.CylinderGeometry(0.03, 0.03, 0.1, 10), [face - 0.05, y, rz], [0, 0, PI / 2]);
    for (let k = 0; k < 3; k += 1) {
      const a = (k / 3) * PI;
      block(bins.dark, [face - 0.092, y, rz], [[0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)], [1, 0, 0]], [0.09, 0.007, 0.003]);
    }
  }
  cube(bins.frame, 0.015, 0.3, 0.26, face - 0.0075, Y0 + 0.38, rz);
  decal(zone, 0.24, 0.28, gaugePlate, { at: [face - 0.016, Y0 + 0.38, rz], ry: -PI / 2, ppm: 500, name: 'endurance-hab-bunk-gauge' });
  const lz = [b1 - 0.22, b1 - 0.04];
  for (const rail of lz) rod(bins.steel, [face - 0.04, Y0 + 0.12, rail], [face - 0.04, Y1 - 0.1, rail], 0.014, 6);
  for (let y = Y0 + 0.35; y < Y1 - 0.2; y += 0.3) {
    rod(bins.steel, [face - 0.04, y, lz[0]], [face - 0.04, y, lz[1]], 0.011, 5);
    for (const rail of lz) rod(bins.steel, [face, y, rail], [face - 0.04, y, rail], 0.008, 4);
  }
}

///////////////
// Painters
///////////////

const fillRound = (pen, x, y, w, h, r, colour) => {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.roundRect(x, y, w, h, r);
  pen.fill();
};
const words = (pen, text, x, y, size, colour, align = 'center') => {
  pen.fillStyle = colour;
  pen.font = `700 ${Math.max(6, Math.round(size))}px ${FACE}`;
  pen.textAlign = align;
  pen.textBaseline = 'middle';
  pen.fillText(text, x, y);
};

// The mesh under a bed (26): a dark steel grille, a metre of it a repeat.
function grille(pen, w, h) {
  pen.fillStyle = '#2C3034';
  pen.fillRect(0, 0, w, h);
  const n = 32;
  pen.fillStyle = '#0E1012';
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      pen.beginPath();
      pen.arc((i + 0.5 + (j % 2) * 0.5) * (w / n), (j + 0.5) * (h / n), (w / n) * 0.32, 0, TAU);
      pen.fill();
    }
  }
}

// The box's label plate in the window bay: white, a thin border, two lines.
function boxLabel(pen, w, h) {
  pen.fillStyle = '#F2F0EA';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = COLOURS.ink;
  pen.lineWidth = Math.max(2, h * 0.05);
  pen.strokeRect(pen.lineWidth, pen.lineWidth, w - 2 * pen.lineWidth, h - 2 * pen.lineWidth);
  words(pen, 'MED STORES 14', w / 2, h * 0.38, h * 0.26, COLOURS.ink);
  words(pen, 'CRYO 01-C', w / 2, h * 0.7, h * 0.2, '#4A4E52');
}

// The gas cylinder's label: a grey sleeve, a dark band with the gas, and a table of figures.
function cylinderLabel(pen, w, h) {
  pen.fillStyle = '#8F9599';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#2A2D30';
  pen.fillRect(0, h * 0.06, w, h * 0.14);
  words(pen, 'NITROGEN', w / 2, h * 0.13, h * 0.08, '#E8E8E2');
  pen.fillStyle = '#1C1F22';
  pen.fillRect(w * 0.12, h * 0.3, w * 0.76, h * 0.42);
  pen.fillStyle = '#E8E8E2';
  for (let k = 0; k < 7; k += 1) pen.fillRect(w * 0.18, h * (0.34 + k * 0.053), w * (0.3 + 0.3 * hash(k + 41)), h * 0.02);
}

// An equipment tower's face (24, 25): brushed steel, the agency's blue plate at the top, coloured
// tags over the gas outlets, a dial, grey blanking plates, two rows of red power outlets and a strip
// of labels at its foot.
function towerFace(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, '#9EA4A8');
  g.addColorStop(0.5, '#C8CCCE');
  g.addColorStop(1, '#9AA0A4');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i += 1) {
    pen.fillStyle = `rgba(255, 255, 255, ${0.05 + 0.06 * hash(i + 9)})`;
    pen.fillRect(w * hash(i + 11), 0, 1, h);
  }
  pen.strokeStyle = 'rgba(40, 44, 48, 0.6)';
  pen.lineWidth = 2;
  pen.strokeRect(2, 2, w - 4, h - 4);
  fillRound(pen, w * 0.18, h * 0.02, w * 0.64, h * 0.045, 4, '#1F3F8A');
  words(pen, 'NASA', w / 2, h * 0.043, h * 0.03, '#F2F2EE');
  [['#3E9A4C', 0.25, 'O2'], ['#E2B935', 0.5, 'VAC'], ['#F0EEE6', 0.75, 'AIR']].forEach(([colour, f, gas]) => {
    fillRound(pen, w * f - w * 0.1, h * 0.12, w * 0.2, h * 0.07, 3, colour);
    pen.fillStyle = 'rgba(20, 22, 24, 0.8)';
    pen.beginPath();
    pen.arc(w * f, h * 0.155, w * 0.04, 0, TAU);
    pen.fill();
    pen.fillStyle = '#5C6266';
    pen.beginPath();
    pen.arc(w * f, h * 0.24, w * 0.06, 0, TAU);
    pen.fill();
    pen.fillStyle = '#2A2E31';
    pen.beginPath();
    pen.arc(w * f, h * 0.24, w * 0.03, 0, TAU);
    pen.fill();
    words(pen, gas, w * f, h * 0.29, h * 0.018, '#1C1F22');
  });
  pen.fillStyle = '#F2F0EA';
  pen.beginPath();
  pen.arc(w * 0.5, h * 0.39, w * 0.13, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#1C1F22';
  pen.lineWidth = 2;
  pen.stroke();
  pen.beginPath();
  pen.moveTo(w * 0.5, h * 0.39);
  pen.lineTo(w * 0.58, h * 0.37);
  pen.stroke();
  for (let k = 0; k < 3; k += 1) fillRound(pen, w * 0.14, h * (0.47 + k * 0.06), w * 0.72, h * 0.045, 3, '#B0B5B8');
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const [cx, cy] = [w * (0.25 + col * 0.25), h * (0.7 + row * 0.08)];
      fillRound(pen, cx - w * 0.08, cy - h * 0.025, w * 0.16, h * 0.05, 3, '#B8322A');
      pen.fillStyle = '#3A0E0A';
      pen.fillRect(cx - w * 0.04, cy - h * 0.01, w * 0.02, h * 0.02);
      pen.fillRect(cx + w * 0.02, cy - h * 0.01, w * 0.02, h * 0.02);
    }
  }
  fillRound(pen, w * 0.1, h * 0.88, w * 0.8, h * 0.07, 3, '#E9E7E0');
  pen.fillStyle = '#2A2E31';
  for (let k = 0; k < 4; k += 1) {
    pen.fillRect(w * (0.14 + k * 0.19), h * 0.9, w * 0.15, h * 0.012);
    pen.fillRect(w * (0.14 + k * 0.19), h * 0.925, w * 0.1, h * 0.01);
  }
}

// A drip pump's small screen.
function pumpScreen(pen, w, h) {
  pen.fillStyle = '#7FC4E8';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#14324A';
  pen.fillRect(w * 0.1, h * 0.2, w * 0.5, h * 0.18);
  pen.fillRect(w * 0.1, h * 0.55, w * 0.7, h * 0.12);
}

// A round dial on a white plate.
function dial(pen, w, h) {
  pen.fillStyle = '#ECEAE4';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#FAFAF6';
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.4, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#1C1F22';
  pen.lineWidth = Math.max(1.5, w * 0.03);
  pen.stroke();
  for (let k = 0; k < 12; k += 1) {
    const a = (k / 12) * TAU;
    pen.beginPath();
    pen.moveTo(w / 2 + Math.cos(a) * w * 0.32, h / 2 + Math.sin(a) * h * 0.32);
    pen.lineTo(w / 2 + Math.cos(a) * w * 0.38, h / 2 + Math.sin(a) * h * 0.38);
    pen.stroke();
  }
  pen.strokeStyle = COLOURS.red;
  pen.beginPath();
  pen.moveTo(w / 2, h / 2);
  pen.lineTo(w / 2 + w * 0.22, h / 2 - h * 0.14);
  pen.stroke();
}

// The pressure door's face (24): the wear of hands, the yellow arrow decals round the porthole, small
// black notices. Drawn over the grey leaf.
function doorFace(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  for (let i = 0; i < 260; i += 1) {
    pen.fillStyle = `rgba(${i % 3 ? '60, 64, 68' : '230, 232, 230'}, ${0.08 + 0.1 * hash(i + 5)})`;
    pen.fillRect(w * hash(i + 21), h * hash(i + 77), 2 + 6 * hash(i + 3), 1 + 2 * hash(i + 4));
  }
  const cx = w / 2;
  const cy = h / 2 - h * 0.05;
  const arrow = (x, y, angle, long) => {
    pen.save();
    pen.translate(x, y);
    pen.rotate(angle);
    pen.fillStyle = COLOURS.yellow;
    pen.fillRect(-long / 2, -long * 0.13, long * 0.7, long * 0.26);
    pen.beginPath();
    pen.moveTo(long * 0.2, -long * 0.28);
    pen.lineTo(long / 2, 0);
    pen.lineTo(long * 0.2, long * 0.28);
    pen.fill();
    pen.restore();
  };
  arrow(cx + w * 0.26, cy - h * 0.11, -0.7, w * 0.17);
  arrow(cx + w * 0.3, cy + h * 0.02, 0, w * 0.12);
  arrow(cx + w * 0.2, cy + h * 0.13, 0.8, w * 0.17);
  arrow(cx - w * 0.28, cy - h * 0.1, PI + 0.6, w * 0.14);
  pen.fillStyle = '#2A2D30';
  pen.fillRect(cx - w * 0.36, cy + h * 0.2, w * 0.18, h * 0.045);
  pen.fillRect(cx + w * 0.16, cy - h * 0.3, w * 0.16, h * 0.04);
  words(pen, 'PRESS', cx - w * 0.27, cy + h * 0.29, h * 0.022, '#2A2D30');
}

// The switch panel by the first recess (24, 25): a light grey plate of toggles, a knob, lamps, a red
// readout and small labels.
function switchPanel(pen, w, h) {
  pen.fillStyle = '#C9CCCB';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#6E7376';
  pen.lineWidth = 3;
  pen.strokeRect(2, 2, w - 4, h - 4);
  ['MAIN', 'AUX', 'O2', 'TEMP'].forEach((label, k) => {
    const x = w * (0.18 + k * 0.16);
    pen.fillStyle = '#3A3E42';
    pen.beginPath();
    pen.arc(x, h * 0.52, w * 0.025, 0, TAU);
    pen.fill();
    words(pen, label, x, h * 0.75, h * 0.07, '#2A2D30');
  });
  pen.fillStyle = '#2A2D30';
  pen.beginPath();
  pen.arc(w * 0.84, h * 0.5, w * 0.06, 0, TAU);
  pen.fill();
  pen.fillStyle = '#1A0606';
  pen.fillRect(w * 0.6, h * 0.12, w * 0.3, h * 0.16);
  words(pen, '21.4', w * 0.75, h * 0.2, h * 0.12, '#FF4A3A');
  [['#5FD66A', 0.12], ['#E2B935', 0.2], ['#FF4A3A', 0.28], ['#5FD66A', 0.36]].forEach(([colour, f]) => {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.arc(w * f, h * 0.2, h * 0.04, 0, TAU);
    pen.fill();
  });
  words(pen, 'CRYO 01  POWER', w * 0.3, h * 0.92, h * 0.065, '#4A4E52');
}

// The grey label board under it: three columns of small white labels, a red lamp by some.
function labelBoard(pen, w, h) {
  pen.fillStyle = '#A9AEB0';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#5E6366';
  pen.lineWidth = 3;
  pen.strokeRect(2, 2, w - 4, h - 4);
  words(pen, 'CIRCUIT', w / 2, h * 0.06, h * 0.045, '#2A2D30');
  for (let col = 0; col < 3; col += 1) {
    for (let row = 0; row < 9; row += 1) {
      const x = w * (0.08 + col * 0.31);
      const y = h * (0.13 + row * 0.095);
      pen.fillStyle = '#EDEBE4';
      pen.fillRect(x, y, w * 0.2, h * 0.05);
      pen.fillStyle = '#3A3E42';
      pen.fillRect(x + w * 0.02, y + h * 0.02, w * (0.08 + 0.08 * hash(col * 9 + row)), h * 0.012);
      if (hash(col * 31 + row * 7) > 0.45) {
        pen.fillStyle = '#E0402E';
        pen.beginPath();
        pen.arc(x + w * 0.25, y + h * 0.025, h * 0.014, 0, TAU);
        pen.fill();
      }
    }
  }
}

// The small monitor's screen (25): a pale field of figures and a trace.
function monitorScreen(pen, w, h) {
  pen.fillStyle = '#C8DCE4';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#2C5A78';
  pen.fillRect(0, 0, w, h * 0.16);
  words(pen, 'POD STATUS', w * 0.06, h * 0.08, h * 0.1, '#EAF4F8', 'left');
  for (let k = 0; k < 3; k += 1) {
    const y = h * (0.3 + k * 0.17);
    words(pen, `0${k + 1}`, w * 0.08, y, h * 0.1, '#1E3A4E', 'left');
    pen.fillStyle = '#2C5A78';
    pen.fillRect(w * 0.22, y - h * 0.035, w * (0.32 + 0.2 * hash(k + 3)), h * 0.07);
    words(pen, `${(2.1 + k * 0.4).toFixed(1)} C`, w * 0.94, y, h * 0.09, '#1E3A4E', 'right');
  }
  pen.strokeStyle = '#1E6A4A';
  pen.lineWidth = 2;
  pen.beginPath();
  for (let k = 0; k <= 30; k += 1) {
    const x = w * (0.06 + (0.88 * k) / 30);
    const y = h * 0.88 - (k % 10 === 5 ? h * 0.08 : 0);
    if (k) pen.lineTo(x, y);
    else pen.moveTo(x, y);
  }
  pen.stroke();
}

// The defibrillator's face (25): the yellow case, its black panel with the heart and bolt, a label.
function defibFace(pen, w, h) {
  pen.fillStyle = COLOURS.yellow;
  pen.fillRect(0, 0, w, h);
  fillRound(pen, w * 0.12, h * 0.16, w * 0.76, h * 0.5, w * 0.08, '#1C1F22');
  pen.strokeStyle = '#F2F0EA';
  pen.lineWidth = Math.max(2, w * 0.03);
  const [cx, cy, r] = [w / 2, h * 0.4, w * 0.16];
  pen.beginPath();
  pen.moveTo(cx, cy + r);
  pen.bezierCurveTo(cx - r * 1.6, cy - r * 0.2, cx - r * 0.6, cy - r * 1.3, cx, cy - r * 0.4);
  pen.bezierCurveTo(cx + r * 0.6, cy - r * 1.3, cx + r * 1.6, cy - r * 0.2, cx, cy + r);
  pen.stroke();
  pen.fillStyle = COLOURS.yellow;
  pen.beginPath();
  pen.moveTo(cx + r * 0.1, cy - r * 0.6);
  pen.lineTo(cx - r * 0.3, cy + r * 0.05);
  pen.lineTo(cx, cy + r * 0.05);
  pen.lineTo(cx - r * 0.15, cy + r * 0.6);
  pen.lineTo(cx + r * 0.3, cy - r * 0.1);
  pen.lineTo(cx, cy - r * 0.1);
  pen.fill();
  fillRound(pen, w * 0.2, h * 0.74, w * 0.6, h * 0.12, 4, '#1C1F22');
  words(pen, 'AED 01', w / 2, h * 0.8, h * 0.07, '#F2F0EA');
}

// A bed's head display (26): cyan, its lines of figures.
function display(pen, w, h, n) {
  pen.fillStyle = '#5FD6E8';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#2A8FA2';
  pen.lineWidth = 3;
  pen.strokeRect(1.5, 1.5, w - 3, h - 3);
  words(pen, `HS-0${n}`, w * 0.1, h * 0.16, h * 0.1, '#0C3A44', 'left');
  for (let k = 0; k < 5; k += 1) {
    pen.fillStyle = '#0C3A44';
    pen.fillRect(w * 0.1, h * (0.3 + k * 0.13), w * (0.35 + 0.4 * hash(n * 11 + k)), h * 0.045);
  }
}

// The gauge plate on the bunk's post (23): white, a round dial, a few labels.
function gaugePlate(pen, w, h) {
  pen.fillStyle = '#E2E2DC';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#5E6366';
  pen.lineWidth = 3;
  pen.strokeRect(2, 2, w - 4, h - 4);
  pen.fillStyle = '#FAFAF6';
  pen.beginPath();
  pen.arc(w * 0.62, h * 0.55, w * 0.26, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#1C1F22';
  pen.lineWidth = 3;
  pen.stroke();
  pen.beginPath();
  pen.moveTo(w * 0.62, h * 0.55);
  pen.lineTo(w * 0.74, h * 0.42);
  pen.stroke();
  pen.fillStyle = '#3A3E42';
  for (let k = 0; k < 4; k += 1) pen.fillRect(w * 0.08, h * (0.2 + k * 0.16), w * 0.2, h * 0.04);
}

///////////////
// Build
///////////////

// The rooms last built, whose lids' tips are asked for when a tip is asked with nothing. Each build
// keeps its own lids' state (`open`).
let current = null;

export function build({ zones }) {
  const s = surfaces();
  // This part's own materials, beside the shared ones: the navy padding of the recesses, the mesh
  // under the beds, the defibrillator's yellow, the wet sheet, the hatch covers and their blue bars,
  // the bedding, and the cyan of the tags.
  const own = {
    navy: painted(quilting('#1E2A3A', 5), [256, 256], { rough: 0.95, metal: 0, rise: quiltRise(5), metre: true }),
    mesh: painted(grille, [256, 256], { rough: 0.6, metal: 0.5, metre: true }),
    yellow: std(COLOURS.yellow, { rough: 0.5, metal: 0.05 }),
    sheet: std('#A7B2B9', { rough: 0.16, metal: 0.25 }),
    cover: lit(std('#2E4648', { rough: 0.6, metal: 0.15 }), '#2E5558', 0.7, false),
    barBlue: std('#3E7DBE', { rough: 0.4, metal: 0.3, flat: false }),
    bedding: std('#C4C8CB', { rough: 0.95, metal: 0 }),
    cyan: basic(COLOURS.cyan, { fog: false }),
    // The ceiling, the frames, the pressure door and the teal walls take a little light of their own, so
    // the rooms read as lit by their lamps all round (24: a white ceiling) and not by a lamp's grazing.
    ceil: lit(s.tile, '#8E9291', 1),
    frame: lit(s.frame, '#3A3A38', 0.6, false),
    door: lit(s.door, '#34383A', 0.6, false),
    tealQuilt: lit(s.tealQuilt, COLOURS.teal, 0.55),
    tealTile: lit(s.tealTile, COLOURS.teal, 0.5),
  };
  const materials = { ...s, ...own };
  const heaps = () => Object.fromEntries(Object.keys(materials).map((name) => [name, bin()]));

  // The cryo-lab.
  const cryo = heaps();
  cryoShell(cryo);
  const panes = windowBay(cryo, zones.cryo);
  LAYOUT.recesses.forEach((r, i) => recess(cryo, r, RECESS.deep[i]));
  tower(cryo, zones.cryo, LAYOUT.recesses[0], RECESS.deep[0], 1, 1);
  tower(cryo, zones.cryo, LAYOUT.recesses[2], RECESS.deep[2], -1, 2);
  pressureDoor(cryo, zones.cryo, LAYOUT.recesses[1], RECESS.deep[1]);
  aftFittings(cryo, zones.cryo);
  const beds = LAYOUT.beds.map((b, i) => {
    bed(cryo, b);
    return { hinge: lid(zones.cryo, materials, b, i + 1), q: 0 };
  });
  for (const lx of [-14.8, -13.0, -11.2, -9.4]) for (const lz of [1.6, 4.8]) ceilingLamp(cryo, lx, lz, Y1);
  meshes(zones.cryo, cryo, materials, 'hab-cryo');
  const lights = LAYOUT.cryoLamps.map(([x, y, z]) => lamp(zones.cryo, [x, y - 0.5, z], '#E6EEF2', { power: 1.1, reach: 8, decay: 1.6 }));

  // The crew quarters.
  const bunks = heaps();
  bunkShell(bunks);
  panes.push(column(bunks, zones.bunks));
  bunkBags(bunks);
  bunk(bunks, zones.bunks);
  for (const [x, , z] of LAYOUT.bunkLamps) ceilingLamp(bunks, x, z, Y1, [0.8, 0.3]);
  meshes(zones.bunks, bunks, materials, 'hab-bunks');
  lights.push(...LAYOUT.bunkLamps.map(([x, y, z]) => lamp(zones.bunks, [x, y - 0.5, z], '#E6EEF2', { power: 1.0, reach: 6, decay: 1.8 })));

  const fills = { cryo: fill(zones.cryo, 0.45), bunks: fill(zones.bunks, 0.35) };
  current = { beds, lids: beds.map((b) => b.hinge), panes, lights, fills, open: LAYOUT.beds.map(() => false) };
  return current;
}

// A bed with its lid `q` of the way open (0 shut, 1 open): the lid turned up on its hinge along the
// bed's long side.
function pose(own, i, q) {
  const b = own?.beds?.[i];
  if (!b) return;
  b.q = q;
  b.hinge.rotation.z = BED.open * ease(clamp(q));
}

export const controls = LAYOUT.beds.map((b, i) => ({
  id: `pod${i + 1}`,
  part: `pod${i + 1}Lid`,
  kind: 'lid',
  label: 'Hypersleep bed',
  seconds: 1.6,
  tip: (own) => `Hypersleep bed ${i + 1}: ${(own ?? current)?.open?.[i] ? 'lower the lid' : 'lift the lid'}`,
  move: (p, own, state) => {
    if (own?.open) own.open[i] = !!state.on;
    pose(own, i, state.on ? p : 1 - p);
  },
}));

// Every frame: each room's fill while the owner is in it.
export function idle(t, own, drive = {}) {
  if (!own?.fills) return;
  gate(own.fills, drive);
}
