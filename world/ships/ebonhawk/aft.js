// The Ebon Hawk's after rooms, aft of the main hold, as Knights of the Old Republic shows them (17,
// 30, 35-37, 39-41): the aft corridor on the centre line, lit red, with the turret access widening
// it halfway and the ladder up through the hatch in its roof to the gun turret; the cargo hold in
// the port aft quarter and the garage (the swoop hangar) in the starboard aft quarter, each down a
// short passage through a round doorway in its curved inner wall; and the engine room across the
// stern at the corridor's end. Their floor plan is plan.js's (AREAS.aft, DOORWAYS.aft, LAYOUT).
//
// The aft corridor (30): dark plates on ribs, a red lamp strip along each top edge and four white
// bar lamps overhead; on the starboard wall a cyan four-circle panel over a wall console. In the
// access the ladder stands against the starboard wall and climbs through the hatch, its lid open,
// into the turret.
//
// The turret (41): a round pod under a canopy of curved dark frames with small red lamps on them,
// glazed between (the panes show what lies outside), the gunner's seat facing forward at the two
// round gauges, a column of amber lamps beside them, and the cannon's breech and ribbed barrel
// along the port side of the canopy.
//
// The cargo hold (37): dark, its roof falling outboard under the disc's chamfer; slatted racks of
// supplies down the outer wall with strip lamps on their posts, stacked crates by the forward wall,
// and in the bay beside the doorway the emergency stores, two dark containers lit along their edges.
//
// The garage (35, 36): the orange swoop bike parked along the forward wall, nose outboard, on its
// cradle; its maintenance droid parked beside it, powered down; a wide rack of parts along the
// outer wall and tall shelves on the aft wall; bar lamps under the low ceiling.
//
// The engine room (39, 40): big curved ribbed housings down both sides with round pale cyan lamps
// on their faces, four bar lamps on the end wall, and under them the hyperdrive: a dark angular
// block with a white light band under its top slab and green and blue lights on its pods. Worked,
// the drive spools up and its band and lamp brighten; in flight it runs bright, and flares in the
// jump.
//
// Every round doorway is kit.js's ringDoor. The garage's is set radially in its curved inner wall,
// the cargo hold's in a straight bulkhead with the stores' bay beside it; both stand a little in
// from plan.js's points so their frames keep clear of where the feet go.
//
// Everything is in the room's coordinates (plan.js): x to port, z forward, the deck at y = 0.
//
//   AREAS and DOORWAYS     the areas of the floor plan it builds (with its furniture's blocks)
//   build({ zones })       builds into zones.aft, turret, cargo, garage and engine
//   controls               up and down the turret's ladder, and the hyperdrive
//   idle(t, own, drive)    every frame aboard: the drive's band and lamp, the turret's tell-tales
import { THREE, std, basic, glow, sign, text, fitFont } from '../../../storyboard/rig.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, LADDER } from './plan.js';
import { LAMPS, DISPLAY, FACE, unit, bin, quad, block, cube, rod, mesh, meshes, hitBox, painted, surfaces, hash, ringDoor, ringCut, circlePanel, barLamp, gauge, blink } from './kit.js';

const P = Math.PI;
const D = P / 180;
const TAU = P * 2;
const UP = [0, 1, 0];
const DOWN = [0, -1, 0];
const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (p) => p * p * (3 - 2 * p);

const { aft: AFT, passages: PASS, turret: TUR, cargo: CAR, garage: GAR, engine: ENG, lamps: LAMP } = LAYOUT;
const SPAN = PLAN_DOORWAYS.aft.find((doorway) => doorway.id === 'd-aft').span;
const CUT = ringCut(SPAN);                          // the square a round doorway's collar fills
const DEEP = 0.22;                                  // a ring's half depth through its wall (kit.js)
const COLLAR = 0.16;                                // where its collar stands either side of its middle
const H = AFT.half;                                 // the corridor's half width
const ACC = AFT.access;                             // the turret access, widening it
const ROOF = AFT.roof;                              // the corridor's and the passages' ceiling
const PH = PASS.half;                               // the passages' half width
const [CX, CZ] = GAR.at;                            // the middle the after quarters are rings round

///////////////
// Where things stand
///////////////

// A point at bearing b and radius r round the after quarters' middle, moved t the way the bearing
// grows, at height y.
const pt = (b, r, t = 0, y = 0) => [CX + r * Math.sin(b) + t * Math.cos(b), y, CZ + r * Math.cos(b) - t * Math.sin(b)];
const bearingOf = (x, z) => Math.atan2(x - CX, z - CZ);
// The axes of something turned to a bearing: across it, up, and out along the bearing.
const axesAt = (b) => [[Math.cos(b), 0, -Math.sin(b)], UP, [Math.sin(b), 0, Math.cos(b)]];
const ground = (p) => [p[0], p[2]];

// The round doorways as built. The garage's stands on the garage passage's line, GARAGE_R out from
// the middle, its ring flat to the curved wall (looking out along its bearing); the cargo hold's at
// CARGO_AT, looking to port as plan.js has it.
const GARAGE_R = 4.35;
const GX = -Math.sqrt(GARAGE_R ** 2 - (PASS.garage.z - CZ) ** 2);
const GB = bearingOf(GX, PASS.garage.z);
const CARGO_AT = [2.4, 0, -6.6];
const RINGS = {
  aft: { at: [0, 0, AFT.z[1]], facing: 0 },
  engine: { at: ENG.door, facing: 0 },
  garage: { at: [GX, 0, PASS.garage.z], facing: GB + P },
  cargo: { at: CARGO_AT, facing: -P / 2 },
};
// A doorway's own axes: `along` its face, `look` through it; p(u, y, w) the point u along, y up and
// w through from its sill's middle; uAtZ(z, w) the u where the plane w meets the line of that z.
function frame({ at, facing }) {
  const look = [-Math.sin(facing), 0, -Math.cos(facing)];
  const along = [Math.cos(facing), 0, -Math.sin(facing)];
  const p = (u, y, w) => [at[0] + along[0] * u + look[0] * w, at[1] + y, at[2] + along[2] * u + look[2] * w];
  const uAtZ = (z, w) => (z - at[2] - look[2] * w) / along[2];
  return { look, along, p, uAtZ };
}
const FR = Object.fromEntries(Object.entries(RINGS).map(([name, ring]) => [name, frame(ring)]));

// The passages' side walls (z of each, fore then aft), and where each passage meets its ring's
// collar; the corridor's walls run from the hold door's collar to the engine room door's.
const GZ = [PASS.garage.z + PH, PASS.garage.z - PH];
const CGZ = [PASS.cargo.z + PH, PASS.cargo.z - PH];
const GEND = GZ.map((z) => FR.garage.p(FR.garage.uAtZ(z, -COLLAR), 0, -COLLAR));
const CEND = CARGO_AT[0] - COLLAR;
const AFT_FORE = AFT.z[1] - COLLAR;
const AFT_BACK = ENG.door[2] + COLLAR;
// The hold doorway's ring reaches past the corridor's starboard wall into the garage passage's
// mouth; the passage's fore wall steps back behind it there.
const LIP = AFT.z[1] - DEEP - 0.015;

// The hatch in the access roof and the turret's floor, the ladder under it, and where the feet
// pass on the way through it: going up, first to the ladder with the eye still under the roof,
// then straight up the well; going down, first over the hatch with the eye still in the turret,
// then down the well to the ladder's foot. Either way the eye keeps inside the hatch's well.
const TC = TUR.at;
const TF = TUR.floor;
const HATCH = { x: [TUR.ladder[0] - 0.2, TUR.ladder[0] + 0.4], z: [TC[1] - 0.3, TC[1] + 0.3] };
const LADDER_X = TUR.ladder[0] - 0.15;
const CLIMB_X = TUR.ladder[0] - 0.02;               // the line the eye keeps to through the well
const VIA_UP = [CLIMB_X, 0.7, TC[1]];
const VIA_DOWN = [CLIMB_X, 1.6, TC[1]];
const POD = { r: 1.2, base: 3.85 };                 // the turret's round wall, and where its canopy springs
const SEAT = [0, TC[1] + 0.5];                      // the gunner's seat, facing forward

// The after quarters' roofs over r: a header band along the inner wall high enough for the round
// doorway, down to the plan's roof, flat, then falling to the outer wall under the chamfer.
const HEADER = 2.55;
const profile = ({ r0, r1, roof }) => [[r0 - 0.25, HEADER], [r0 + 0.5, HEADER], [r0 + 0.9, roof[0]], [8.0, roof[0]], [r1, roof[1]]];
const roofAt = (prof, r) => {
  if (r <= prof[0][0]) return prof[0][1];
  for (let i = 0; i < prof.length - 1; i += 1) {
    const [[ra, ya], [rb, yb]] = [prof[i], prof[i + 1]];
    if (r <= rb) return ya + ((yb - ya) * (r - ra)) / (rb - ra);
  }
  return prof[prof.length - 1][1];
};
const G_ROOF = profile(GAR);
const C_ROOF = profile(CAR);

// The garage's furniture: the swoop along the forward wall, nose outboard; the droid beside it; the
// parts rack along the outer wall and the tall shelves on the aft wall.
const SWOOP = { b: -110 * D, r: 6.95, half: 0.6, long: 3.35 };
const DROID = { b: -117.5 * D, r: 7.6 };
const PARTS = { a0: -146 * D, a1: -121 * D, r: [8.7, GAR.r1] };
const RACK = { b: GAR.a0, r: [6.2, 7.6], deep: 0.45 };
// The cargo hold's: the racks down the outer wall, the crates by the forward wall, the stores in
// the bay by the doorway.
const RACKS = { a0: 112 * D, a1: 153 * D, r: [8.62, CAR.r1] };
const CRATES = { b: CAR.a0, r: [6.35, 7.45], deep: 0.95 };
const STORE = [{ at: [3.15, -5.6], half: [0.42, 0.3], high: 0.72 }, { at: [3.85, -5.42], half: [0.24, 0.2], high: 0.5 }];

// The feet kept off the furniture; and at the garage passage's mouth, off the hold doorway's ring.
const midOf = (b, r0, r1, t) => ground(pt(b, (r0 + r1) / 2, t));
const EXTRA = {
  aft: [{ kind: 'rect', at: [-1.125, LIP - 0.03], half: [0.525, 0.15], turn: 0 }],
  turret: [{ kind: 'rect', at: [SEAT[0], SEAT[1] + 0.12], half: [0.38, 0.46], turn: 0 }],
  garage: [
    { kind: 'rect', at: midOf(SWOOP.b, SWOOP.r, SWOOP.r, 0), half: [SWOOP.half + 0.15, SWOOP.long / 2 + 0.15], turn: SWOOP.b },
    { kind: 'circle', at: ground(pt(DROID.b, DROID.r)), r: 0.42 },
    { kind: 'ring', at: GAR.at, r0: PARTS.r[0] - 0.2, r1: GAR.r1 + 0.1, a0: PARTS.a0 - 0.02, a1: PARTS.a1 + 0.02 },
    { kind: 'rect', at: midOf(RACK.b, RACK.r[0], RACK.r[1], RACK.deep / 2), half: [RACK.deep / 2 + 0.22, (RACK.r[1] - RACK.r[0]) / 2 + 0.3], turn: RACK.b },
  ],
  cargo: [
    { kind: 'ring', at: CAR.at, r0: RACKS.r[0] - 0.17, r1: CAR.r1 + 0.1, a0: RACKS.a0 - 0.02, a1: RACKS.a1 + 0.02 },
    { kind: 'rect', at: midOf(CRATES.b, CRATES.r[0], CRATES.r[1], CRATES.deep / 2), half: [CRATES.deep / 2 + 0.15, (CRATES.r[1] - CRATES.r[0]) / 2 + 0.15], turn: CRATES.b },
  ],
};

export const AREAS = PLAN_AREAS.aft.map((area) => ({ ...area, blocks: [...(area.blocks ?? []), ...(EXTRA[area.id] ?? [])] }));
export const DOORWAYS = PLAN_DOORWAYS.aft;

// The lamps.
const RED = { color: '#C8D6DE', power: 1.8, reach: 7, decay: 1.4 };
const ACCESS = { at: [-0.3, 2.3, TC[1]], color: '#D8E6EE', power: 1.4, reach: 4.5, decay: 1.4 };
const TURRET = { color: '#FF4A3A', power: 1.6, reach: 3.2, decay: 1.4 };
const CARGO = { color: '#D6E2EA', power: 3.2, reach: 8.5, decay: 1.3 };
const GARAGE = [{ at: LAMP.garage, color: '#E8EEF2', power: 3.4, reach: 8, decay: 1.3 }, { at: pt(-109 * D, 6.6, 0, 2.05), color: '#FFE2C0', power: 2.2, reach: 6, decay: 1.4 }];
const ENGINE = { color: '#C8DCE8', power: 3.0, reach: 8, decay: 1.3 };
const DRIVE = { at: [0, 1.45, ENG.drive.at[1] + 0.95], color: '#BFE6FF', power: 1.8, reach: 5, decay: 1.4 };
const SPOOL = 2.4;                                  // seconds to spool the hyperdrive up, or down

///////////////
// Heaps and shapes
///////////////

// The heaps of a zone, one for each shared material.
const heaps = () => Object.fromEntries(Object.keys(surfaces()).map((name) => [name, bin()]));

// Any geometry of three.js, placed, turned (Euler angles) and scaled, put into a heap.
const placing = new THREE.Matrix4();
const turning = new THREE.Quaternion();
const euler = new THREE.Euler();
function put(into, geometry, at, turn = [0, 0, 0], scale = [1, 1, 1]) {
  const shape = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  placing.compose(new THREE.Vector3(...at), turning.setFromEuler(euler.set(turn[0], turn[1], turn[2], 'YXZ')), new THREE.Vector3(...scale));
  shape.applyMatrix4(placing);
  into.position.push(...shape.attributes.position.array);
  into.normal.push(...shape.attributes.normal.array);
  into.uv.push(...shape.attributes.uv.array);
  shape.dispose();
  geometry.dispose();
}

// A box turned to bearing b about `c`: `w` across, `h` up, `d` out along the bearing.
const boxAt = (into, c, b, w, h, d, skip = []) => block(into, c, axesAt(b), [w / 2, h / 2, d / 2], skip);

// An upright face over the floor from a to b ([x, z]), from y0 up to y1 (or [at a, at b]).
function wallAB(into, a, b, y0, y1, facing) {
  const [ya, yb] = Array.isArray(y1) ? y1 : [y1, y1];
  quad(into, [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], yb, b[1]], [a[0], ya, a[1]]], facing);
}
// A level rectangle at y over x0..x1 and z0..z1.
const flat = (into, x0, x1, z0, z1, y, facing = UP) => quad(into, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], facing);

// A round wall seen from inside, about [x, z], radius r, from y0 to y1.
function tube(into, x, z, r, y0, y1, sides) {
  for (let k = 0; k < sides; k += 1) {
    const [a, b] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
    const na = [-Math.sin(a), 0, -Math.cos(a)];
    const nb = [-Math.sin(b), 0, -Math.cos(b)];
    quad(into, [[x - r * na[0], y0, z - r * na[2]], [x - r * nb[0], y0, z - r * nb[2]], [x - r * nb[0], y1, z - r * nb[2]], [x - r * na[0], y1, z - r * na[2]]], unit([na[0] + nb[0], 0, na[2] + nb[2]]), undefined, [na, nb, nb, na]);
  }
}

// A band bent round the after quarters' middle at radius r, from bearing a0 to a1: `deep`
// radially, from y0 to y1, in `steps` straight pieces.
function arcBox(into, r, a0, a1, deep, y0, y1, steps) {
  for (let k = 0; k < steps; k += 1) {
    const a = a0 + ((a1 - a0) * (k + 0.5)) / steps;
    boxAt(into, pt(a, r, 0, (y0 + y1) / 2), a, (Math.abs(a1 - a0) / steps) * r + 0.01, y1 - y0, deep);
  }
}

///////////////
// Painters
///////////////

// Lettering kept inside `width` pixels, centred on x.
function label(pen, words, x, y, width, size, color, weight = 700, track = 2) {
  text(pen, words, x, y, { font: fitFont(pen, words, width, size, FACE, weight, track), color, align: 'center', base: 'middle', track: `${track}px` });
}

// The aft corridor's wall console: the after rooms in plan with the turret's hatch lit, and bars
// for the air, the power and the coolant.
function corridorFace(pen, w, h) {
  pen.fillStyle = DISPLAY.back;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#2E3A46';
  pen.lineWidth = 4;
  pen.strokeRect(5, 5, w - 10, h - 10);
  label(pen, 'AFT SECTION', w / 2, h * 0.1, w * 0.8, h * 0.08, DISPLAY.pale, 700, 3);
  pen.strokeStyle = DISPLAY.ink;
  pen.lineWidth = 3;
  const [cx, top] = [w * 0.5, h * 0.2];
  pen.strokeRect(cx - w * 0.05, top, w * 0.1, h * 0.38);
  pen.strokeRect(cx - w * 0.12, top + h * 0.15, w * 0.24, h * 0.08);
  pen.strokeRect(cx - w * 0.16, top + h * 0.38, w * 0.32, h * 0.13);
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.arc(cx + side * w * 0.2, top + h * 0.16, w * 0.13, 0, TAU);
    pen.stroke();
  }
  pen.fillStyle = DISPLAY.red;
  pen.fillRect(cx - w * 0.1, top + h * 0.165, w * 0.035, h * 0.05);
  for (const [i, word] of ['AIR', 'PWR', 'CLNT'].entries()) {
    const x = w * (0.12 + i * 0.27);
    const level = 0.55 + 0.4 * hash(i + 17);
    pen.fillStyle = '#1C2630';
    pen.fillRect(x, h * 0.74, w * 0.2, h * 0.07);
    pen.fillStyle = i === 2 ? DISPLAY.amber : DISPLAY.ink;
    pen.fillRect(x, h * 0.74, w * 0.2 * level, h * 0.07);
    label(pen, word, x + w * 0.1, h * 0.88, w * 0.2, h * 0.07, DISPLAY.pale, 600, 1);
  }
}

// The turret's two round gauges side by side (41): the targeting scope, a red cross in its rings
// with a blip or two; and the power gauge, a blue ring round a red arc.
// The targeting crosshair on the turret's glass (41): pale blue-white bars round an open middle,
// a small tick under it.
function crosshair(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const [cx, cy, gap, arm] = [w / 2, h / 2, w * 0.08, w * 0.3];
  pen.strokeStyle = 'rgba(190, 205, 255, 0.85)';
  pen.lineWidth = Math.max(2, w * 0.018);
  pen.beginPath();
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    pen.moveTo(cx + dx * gap, cy + dy * gap);
    pen.lineTo(cx + dx * arm, cy + dy * arm);
  }
  pen.moveTo(cx - arm * 0.6, cy + arm * 0.55);
  pen.lineTo(cx - arm * 0.6, cy + arm * 0.35);
  pen.moveTo(cx + arm * 0.6, cy + arm * 0.55);
  pen.lineTo(cx + arm * 0.6, cy + arm * 0.35);
  pen.stroke();
}

function turretGauges(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const r = h * 0.4;
  const [lx, rx, y] = [w * 0.27, w * 0.73, h * 0.5];
  for (const x of [lx, rx]) {
    pen.fillStyle = '#3A4044';
    pen.beginPath();
    pen.arc(x, y, r * 1.14, 0, TAU);
    pen.fill();
    pen.fillStyle = '#05080C';
    pen.beginPath();
    pen.arc(x, y, r, 0, TAU);
    pen.fill();
  }
  pen.strokeStyle = 'rgba(255, 90, 70, 0.6)';
  pen.lineWidth = 2;
  for (const k of [0.35, 0.7]) {
    pen.beginPath();
    pen.arc(lx, y, r * k, 0, TAU);
    pen.stroke();
  }
  pen.strokeStyle = DISPLAY.red;
  pen.lineWidth = 4;
  pen.beginPath();
  pen.moveTo(lx - r * 0.85, y);
  pen.lineTo(lx + r * 0.85, y);
  pen.moveTo(lx, y - r * 0.85);
  pen.lineTo(lx, y + r * 0.85);
  pen.stroke();
  pen.fillStyle = '#FF8A70';
  for (const [dx, dy] of [[0.45, -0.3], [-0.2, 0.55]]) pen.fillRect(lx + dx * r - 4, y + dy * r - 4, 8, 8);
  gauge(pen, rx, y, r * 0.8, DISPLAY.blue, 2.15);
  pen.lineWidth = r * 0.2;
  pen.strokeStyle = DISPLAY.red;
  pen.beginPath();
  pen.arc(rx, y, r * 0.5, P * 0.1, P * 0.9);
  pen.stroke();
}

// The hyperdrive's screen on its starboard pod (40): a blue panel of readout bars over two rows of
// orange keys.
function driveScreen(pen, w, h) {
  pen.fillStyle = '#0A1220';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1A4FA8';
  pen.fillRect(w * 0.1, h * 0.06, w * 0.8, h * 0.42);
  pen.fillStyle = DISPLAY.ink;
  for (let i = 0; i < 5; i += 1) pen.fillRect(w * 0.18, h * (0.1 + i * 0.07), w * (0.25 + 0.4 * hash(i + 71)), h * 0.035);
  label(pen, 'HYPERDRIVE', w / 2, h * 0.56, w * 0.82, h * 0.07, DISPLAY.pale, 700, 1);
  for (let row = 0; row < 2; row += 1) for (let k = 0; k < 3; k += 1) {
    pen.fillStyle = row === 1 && k === 2 ? '#FF6A3A' : '#FFA060';
    pen.beginPath();
    pen.arc(w * (0.3 + k * 0.2), h * (0.7 + row * 0.15), w * 0.06, 0, TAU);
    pen.fill();
  }
}

// A face of a cargo crate: a dark frame round a panel in the crate's colour, a stencil and a code,
// a hazard band low on it, and scuffs.
function crateFace(base, words, code, band = true) {
  return (pen, w, h) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = 'rgba(20, 20, 18, 0.75)';
    pen.lineWidth = w * 0.05;
    pen.strokeRect(w * 0.025, h * 0.025, w * 0.95, h * 0.95);
    pen.fillStyle = 'rgba(0, 0, 0, 0.22)';
    for (const x of [0.33, 0.66]) pen.fillRect(w * x - 2, h * 0.05, 4, h * 0.9);
    label(pen, code, w / 2, h * 0.6, w * 0.5, h * 0.05, 'rgba(20, 20, 18, 0.7)', 700, 1);
    if (band) {
      for (let i = 0; i < 12; i += 1) {
        pen.fillStyle = i % 2 ? '#D6A23A' : '#2A2826';
        pen.fillRect(w * (0.06 + i * 0.0733), h * 0.76, w * 0.0733, h * 0.1);
      }
    }
    for (let i = 0; i < 50; i += 1) {
      pen.fillStyle = `rgba(30, 26, 20, ${0.08 + 0.14 * hash(i + 501)})`;
      pen.fillRect(w * hash(i + 11), h * hash(i + 97), 2 + 16 * hash(i + 3), 1.5);
    }
  };
}

// The garage's rack of parts (35): rows of grey pigeonholes, each with a part or a box in it.
function partsFace(pen, w, h) {
  pen.fillStyle = '#6E7276';
  pen.fillRect(0, 0, w, h);
  const [cols, rows] = [12, 4];
  const [cw, ch] = [w / cols, h / rows];
  for (let i = 0; i < cols; i += 1) for (let j = 0; j < rows; j += 1) {
    const [x, y] = [i * cw, j * ch];
    pen.fillStyle = '#24282B';
    pen.fillRect(x + 4, y + 4, cw - 8, ch - 8);
    const k = hash(i * 7 + j * 13 + 3);
    if (k < 0.2) continue;
    pen.fillStyle = k > 0.75 ? '#9A855E' : k > 0.5 ? '#7C8690' : k > 0.35 ? '#8E4A2E' : '#B6B9B6';
    const fill = 0.35 + 0.5 * hash(i * 3 + j * 5 + 1);
    pen.fillRect(x + cw * 0.15, y + ch * (0.92 - fill * 0.75), cw * 0.7, ch * fill * 0.75);
    pen.fillStyle = 'rgba(255, 255, 255, 0.16)';
    pen.fillRect(x + cw * 0.15, y + ch * (0.92 - fill * 0.75), cw * 0.7, 2);
  }
  pen.fillStyle = 'rgba(255, 255, 255, 0.12)';
  for (let j = 0; j <= rows; j += 1) pen.fillRect(0, j * ch, w, 2);
}

// A slatted rack's back (37): dark horizontal slats with the gaps between them darker still.
function slats(pen, w, h) {
  pen.fillStyle = '#0E1011';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 10; i += 1) {
    pen.fillStyle = i % 2 ? '#454B4C' : '#3C4244';
    pen.fillRect(0, (i * h) / 10 + 3, w, h / 10 - 8);
    pen.fillStyle = 'rgba(255, 255, 255, 0.1)';
    pen.fillRect(0, (i * h) / 10 + 3, w, 2);
  }
}

///////////////
// Materials
///////////////

// The after rooms' own materials, made once.
let made = null;
function materials() {
  if (made) return made;
  made = {
    housing: std('#3A4246', { rough: 0.5, metal: 0.5, flat: false }),
    hoop: std('#262B2E', { rough: 0.5, metal: 0.55 }),
    drive: std('#353B3E', { rough: 0.55, metal: 0.5 }),
    lamp: basic('#A8F6FF'),
    lit: basic(LAMPS.green),
    swoop: std('#B85A2A', { rough: 0.45, metal: 0.25 }),
    swoopGrey: std('#8E918E', { rough: 0.5, metal: 0.45, flat: false }),
    silver: std('#C9CDD1', { rough: 0.25, metal: 0.85, flat: false }),
    dark: std('#2C3033', { rough: 0.5, metal: 0.55 }),
    seat: std('#4A3430', { rough: 0.85 }),
    droid: std('#C0702E', { rough: 0.5, metal: 0.3, flat: false }),
    lens: basic('#5FB8FF'),
    canopy: std('#33383C', { rough: 0.45, metal: 0.6, flat: false }),
    pane: basic('#0B1220', { side: THREE.DoubleSide }),
    barrel: std('#7C8084', { rough: 0.4, metal: 0.7, flat: false }),
    container: std('#454C50', { rough: 0.6, metal: 0.4 }),
    edge: basic('#EAF6FF'),
    turretRed: basic(LAMPS.red),
    czerka: painted(crateFace('#8A7A58', 'CZERKA', 'CZ-4471 RATIONS'), [256, 256], { rough: 0.8, metal: 0.15 }),
    medpac: painted(crateFace('#5C6A74', 'MEDPACS', 'MED STORES'), [256, 256], { rough: 0.75, metal: 0.2 }),
    plain: painted(crateFace('#6E6658', 'SPARES', 'SWOOP PARTS', false), [128, 128], { rough: 0.85, metal: 0.1 }),
    parts: painted(partsFace, [768, 256], { rough: 0.7, metal: 0.2 }),
    slats: painted(slats, [256, 256], { rough: 0.75, metal: 0.3 }),
  };
  return made;
}

// Every heap of `own` made into a mesh of its own material, in `parent`.
function ownMeshes(parent, own, prefix) {
  const mats = materials();
  for (const [name, into] of Object.entries(own)) mesh(parent, into, mats[name], `${prefix}-${name}`);
}

// A point light.
function lamp(zone, { color, power, reach, decay }, at) {
  const light = new THREE.PointLight(color, power, reach, decay);
  light.position.set(...at);
  zone.add(light);
  return light;
}

///////////////
// Round doorways
///////////////

// A round doorway's frame and the plate under its sill; and on its narrow side (`side`, the sign
// of w there) the plates that close off its bore past that side's walls, seen from the wide side
// through the ring: u from `open[0]` to `open[1]` is the passage, `roof` its ceiling.
function roundDoor(b, ring, f, side, open, roof) {
  ringDoor(b, ring.at, ring.facing, SPAN);
  quad(b.gunmetal, [f.p(-0.62, 0.006, -0.3), f.p(0.62, 0.006, -0.3), f.p(0.62, 0.006, 0.3), f.p(-0.62, 0.006, 0.3)], UP);
  const w = side * (DEEP + 0.006);
  const facing = f.look.map((v) => -side * v);
  const plate = (u0, u1, y0, y1) => quad(b.wall, [f.p(u0, y0, w), f.p(u1, y0, w), f.p(u1, y1, w), f.p(u0, y1, w)], facing);
  plate(-CUT.half, open[0], 0, CUT.high);
  plate(open[1], CUT.half, 0, CUT.high);
  plate(open[0], open[1], roof, CUT.high);
}

///////////////
// The aft corridor and the turret access
///////////////

function corridor(zone, b) {
  const [a0, a1] = [ACC.z[0] - 0.12, ACC.z[1]];         // the access's aft end wall stands a little back, clear of the plan's floor
  const stbd = [1, 0, 0];
  const port = [-1, 0, 0];
  // The deck: the corridor, the access either side, the two passages.
  flat(b.deck, -H, H, AFT_BACK - 0.1, AFT_FORE + 0.1, 0);
  for (const s of [-1, 1]) flat(b.deck, s * H, s * ACC.half, a0, a1, 0);
  quad(b.deck, [[-H, 0, GZ[0]], [-H, 0, GZ[1]], FR.garage.p(FR.garage.uAtZ(GZ[1], 0), 0, 0), FR.garage.p(FR.garage.uAtZ(GZ[0], 0), 0, 0)], UP);
  flat(b.deck, H, CARGO_AT[0], CGZ[1], CGZ[0], 0);
  // The ceiling, with the hatch cut out of the access to starboard.
  flat(b.ceiling, -H, H, AFT_BACK, HATCH.z[0], ROOF, DOWN);
  flat(b.ceiling, -H, H, HATCH.z[1], AFT_FORE, ROOF, DOWN);
  flat(b.ceiling, HATCH.x[1], H, HATCH.z[0], HATCH.z[1], ROOF, DOWN);
  flat(b.ceiling, -H, HATCH.x[0], HATCH.z[0], HATCH.z[1], ROOF, DOWN);
  flat(b.ceiling, H, ACC.half, a0, CGZ[0], ROOF, DOWN);
  flat(b.ceiling, -ACC.half, -H, a0, a1, ROOF, DOWN);
  const atRoof = (p) => [p[0], ROOF, p[2]];
  quad(b.ceiling, [[-H, ROOF, LIP], [-H, ROOF, GZ[1]], atRoof(GEND[1]), [-CUT.half, ROOF, LIP]], DOWN);
  quad(b.ceiling, [[-CUT.half, ROOF, GZ[0]], [-CUT.half, ROOF, GZ[1]], atRoof(GEND[1]), atRoof(GEND[0])], DOWN);
  flat(b.ceiling, H, CEND, CGZ[1], CGZ[0], ROOF, DOWN);
  // The hatch's well, from the corridor's roof up to the turret's floor.
  wallAB(b.rib, [HATCH.x[1], HATCH.z[0]], [HATCH.x[1], HATCH.z[1]], ROOF, TF, port);
  wallAB(b.rib, [HATCH.x[0], HATCH.z[0]], [HATCH.x[1], HATCH.z[0]], ROOF, TF, [0, 0, 1]);
  wallAB(b.rib, [HATCH.x[0], HATCH.z[1]], [HATCH.x[1], HATCH.z[1]], ROOF, TF, [0, 0, -1]);
  wallAB(b.rib, [HATCH.x[0], HATCH.z[0]], [HATCH.x[0], HATCH.z[1]], ROOF, TF, stbd);
  cube(b.hazard, 0.04, 0.03, 0.62, HATCH.x[1] + 0.02, ROOF - 0.015, TC[1], ['+v']);
  // The walls. Starboard: open to the garage passage, then the access, then plain to the engine
  // door. Port: open on the med bay's round doorway (its collar is the wall there; the quarters
  // build it), the access, then the cargo passage's mouth.
  wallAB(b.wall, [-H, GZ[1]], [-H, a1], 0, ROOF, stbd);
  wallAB(b.wall, [-H, a0], [-H, AFT_BACK], 0, ROOF, stbd);
  wallAB(b.wall, [-ACC.half, a1], [-ACC.half, a0], 0, ROOF, stbd);
  wallAB(b.wall, [-ACC.half, a1], [-H, a1], 0, ROOF, [0, 0, -1]);
  wallAB(b.wall, [-ACC.half, a0], [-H, a0], 0, ROOF, [0, 0, 1]);
  wallAB(b.wall, [ACC.half, a1], [ACC.half, CGZ[0]], 0, ROOF, port);
  wallAB(b.wall, [H, a1], [ACC.half, a1], 0, ROOF, [0, 0, -1]);
  wallAB(b.wall, [H, CGZ[1]], [H, AFT_BACK], 0, ROOF, port);
  // The passages' walls, to their rings' collars; at the garage passage's mouth, the step back
  // behind the hold doorway's ring.
  wallAB(b.wall, [ACC.half, CGZ[0]], [CEND, CGZ[0]], 0, ROOF, [0, 0, -1]);
  wallAB(b.wall, [H, CGZ[1]], [CEND, CGZ[1]], 0, ROOF, [0, 0, 1]);
  wallAB(b.wall, [-H, GZ[1]], ground(GEND[1]), 0, ROOF, [0, 0, 1]);
  wallAB(b.wall, [-CUT.half, GZ[0]], ground(GEND[0]), 0, ROOF, [0, 0, -1]);
  wallAB(b.wall, [-H, LIP], [-CUT.half, LIP], 0, ROOF, [0, 0, -1]);
  wallAB(b.wall, [-CUT.half, LIP], [-CUT.half, GZ[0]], 0, ROOF, port);
  // Ribs up the plain walls, beams across the roof, a kick strip, and the red lamp strip along both
  // top edges on its beam.
  for (const z of [a0 - 0.06, AFT_BACK + 0.06]) cube(b.rib, 0.08, ROOF, 0.1, -H + 0.04, ROOF / 2, z, ['-u']);
  cube(b.rib, 0.08, ROOF, 0.1, H - 0.04, ROOF / 2, CGZ[1] - 0.06, ['+u']);
  for (const [z, half] of [[-4.25, H], [a1, ACC.half], [a0, ACC.half], [-7.0, H]]) cube(b.rib, half * 2, 0.08, 0.12, 0, ROOF - 0.04, z, ['+v']);
  cube(b.rib, 0.03, 0.12, a0 - AFT_BACK, -H + 0.015, 0.06, (a0 + AFT_BACK) / 2, ['-u', '-v']);
  for (const s of [-1, 1]) {
    cube(b.rib, 0.08, 0.06, AFT_FORE - AFT_BACK, s * (H - 0.04), ROOF - 0.03, (AFT_FORE + AFT_BACK) / 2, ['+v']);
  }
  // Four white bar lamps overhead, two pairs.
  for (const z of [-4.6, -6.6]) for (const x of [-0.3, 0.3]) barLamp(b, [x, ROOF - 0.09, z], [0, 0, 1], 0.55);
  // The round doorway at the hold's end of the corridor (the engine room's builds its own).
  roundDoor(b, RINGS.aft, FR.aft, 1, [-H, H], ROOF);
  // A hazard plate on the deck at the ladder's foot.
  quad(b.hazard, [[HATCH.x[0], 0.004, HATCH.z[0]], [HATCH.x[1], 0.004, HATCH.z[0]], [HATCH.x[1], 0.004, HATCH.z[1]], [HATCH.x[0], 0.004, HATCH.z[1]]], UP, [[0, 0], [1, 0], [1, 4], [0, 4]]);
  // On the starboard wall aft of the access, the cyan four-circle panel over the wall console: its
  // housing, a ledge of keys, its screen.
  const kz = (a0 + AFT_BACK) / 2;
  circlePanel(zone, 4, { size: 0.28, x: -H + 0.008, y: 1.86, z: kz, ry: P / 2, name: 'ebonhawk-aft-circles' });
  cube(b.console, 0.12, 0.62, 0.62, -H + 0.06, 1.15, kz, ['-u']);
  cube(b.trim, 0.13, 0.03, 0.64, -H + 0.065, 1.475, kz);
  cube(b.gunmetal, 0.18, 0.05, 0.56, -H + 0.09, 0.82, kz);
  ['amber', 'blue', 'red', 'amber', 'blue'].forEach((name, i) => cube(b[name], 0.01, 0.012, 0.05, -H + 0.181, 0.85, kz - 0.18 + i * 0.09));
  const face = sign(zone, 0.5, 0.48, corridorFace, { x: -H + 0.122, y: 1.15, z: kz, ry: P / 2, ppm: 600 });
  face.name = 'ebonhawk-aft-console';
}

// The ladder up the access's starboard wall and through the hatch: two rails, the rungs between,
// stand-offs to the wall, the rails' tops bent over the turret's floor, and the hatch's lid swung
// open against the turret's wall. The part under the corridor's roof goes in `low` (the
// aft-ladder-up control), the rest in `high` (aft-ladder-down).
function ladder(low, high) {
  const mats = materials();
  const [z0, z1] = [TC[1] - 0.22, TC[1] + 0.22];
  const lo = bin();
  const hi = bin();
  for (const z of [z0, z1]) {
    rod(lo, [LADDER_X, 0, z], [LADDER_X, ROOF, z], 0.025, 6);
    rod(hi, [LADDER_X, ROOF, z], [LADDER_X, TF + 0.75, z], 0.025, 6);
    rod(hi, [LADDER_X, TF + 0.75, z], [LADDER_X + 0.25, TF + 0.95, z], 0.022, 6);
    for (const y of [0.4, 1.6]) rod(lo, [LADDER_X, y, z], [-ACC.half, y, z], 0.015, 4);
    cube(lo, 0.08, 0.04, 0.08, LADDER_X, 0.02, z);
  }
  for (let y = 0.3; y < TF + 0.6; y += 0.3) rod(y < ROOF ? lo : hi, [LADDER_X, y, z0], [LADDER_X, y, z1], 0.016, 5);
  const lid = bin();
  cube(lid, 0.4, 0.6, 0.04, (HATCH.x[0] + HATCH.x[1]) / 2, TF + 0.3, HATCH.z[0] - 0.03);
  cube(lid, 0.44, 0.05, 0.05, (HATCH.x[0] + HATCH.x[1]) / 2, TF + 0.025, HATCH.z[0] - 0.03);
  for (const k of [-1, 1]) cube(lid, 0.05, 0.4, 0.015, (HATCH.x[0] + HATCH.x[1]) / 2 + k * 0.1, TF + 0.32, HATCH.z[0] - 0.005);
  mesh(low, lo, mats.silver, 'ebonhawk-ladder-low');
  mesh(high, hi, mats.silver, 'ebonhawk-ladder-high');
  mesh(high, lid, mats.dark, 'ebonhawk-hatch-lid');
  hitBox(low, 'ebonhawk-ladder-reach', 0.4, 2.3, 0.6, LADDER_X + 0.05, 1.2, TC[1]);
  hitBox(high, 'ebonhawk-hatch-reach', 0.5, 0.5, 0.7, (HATCH.x[0] + HATCH.x[1]) / 2 + 0.1, TF + 0.25, TC[1]);
}

///////////////
// The turret
///////////////

function turret(zone, b) {
  const mats = materials();
  const [x0, z0] = TC;
  // The floor, in cells, the hatch left open.
  for (let i = 0; i < 14; i += 1) for (let j = 0; j < 13; j += 1) {
    const [u0, v0] = [-1.4 + i * 0.2, -1.3 + j * 0.2];
    if (Math.hypot(u0 + 0.1, v0 + 0.1) > POD.r + 0.12) continue;
    if (x0 + u0 + 0.1 > HATCH.x[0] && x0 + u0 + 0.1 < HATCH.x[1] && v0 + 0.1 > -0.3 && v0 + 0.1 < 0.3) continue;
    flat(b.deck, x0 + u0, x0 + u0 + 0.2, z0 + v0, z0 + v0 + 0.2, TF);
  }
  // The round wall up to the canopy, a rib round its foot and its top.
  tube(b.wall, x0, z0, POD.r, TF, POD.base, 24);
  for (const [y, h] of [[TF + 0.06, 0.12], [POD.base - 0.04, 0.08]]) for (let k = 0; k < 24; k += 1) {
    const a = ((k + 0.5) / 24) * TAU;
    block(b.rib, [x0 + (POD.r - 0.03) * Math.sin(a), y, z0 + (POD.r - 0.03) * Math.cos(a)], axesAt(a), [POD.r * 0.135, h / 2, 0.03]);
  }
  // The canopy, glazed between its frames from where it springs to the ring at its top; the panes
  // show what lies outside. Its frames: curved ribs up from the wall with small red lamps on them,
  // a ring at its foot and one at its top, and a cap over that.
  const top = 1.25;                                 // from level to the top ring, seen from the canopy's middle
  const rows = 7;
  const sides = 24;
  const at = (a, e, r = POD.r - 0.01) => [x0 + r * Math.cos(e) * Math.sin(a), POD.base + r * Math.sin(e), z0 + r * Math.cos(e) * Math.cos(a)];
  const glass = bin();
  for (let k = 0; k < sides; k += 1) for (let j = 0; j < rows; j += 1) {
    const [a, c] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
    const [e, f] = [(j / rows) * top, ((j + 1) / rows) * top];
    const mid = at((a + c) / 2, (e + f) / 2);
    quad(glass, [at(a, e), at(c, e), at(c, f), at(a, f)], unit([x0 - mid[0], POD.base - mid[1], z0 - mid[2]]));
  }
  const panes = mesh(zone, glass, mats.pane, 'ebonhawk-turret-canopy');
  panes.userData.outside = 'window';
  const frames = bin();
  const red = bin();
  const ribs = [-0.7, 0.7, P / 2 + 0.3, P - 0.35, P + 0.35, -P / 2 - 0.3];
  for (const a of ribs) {
    for (let j = 0; j < rows; j += 1) rod(frames, at(a, (j / rows) * top, POD.r - 0.05), at(a, ((j + 1) / rows) * top, POD.r - 0.05), 0.014, 6);
    for (const e of [0.3, 0.8]) {
      const [x, y, z] = at(a, e, POD.r - 0.1);
      cube(red, 0.012, 0.012, 0.012, x, y, z);
    }
  }
  for (const e of [0.02, top]) for (let k = 0; k < sides; k += 1) rod(frames, at((k / sides) * TAU, e, POD.r - 0.04), at(((k + 1) / sides) * TAU, e, POD.r - 0.04), e > 1 ? 0.03 : 0.035, 5);
  put(frames, new THREE.CircleGeometry((POD.r - 0.02) * Math.cos(top), 16), [x0, POD.base + (POD.r - 0.04) * Math.sin(top), z0], [P / 2, 0, 0]);
  // The gunner's seat, facing forward: pedestal, cushion, back and arms.
  const [sx, sz] = SEAT;
  const seat = bin();
  put(frames, new THREE.CylinderGeometry(0.07, 0.12, 0.42, 10), [sx, TF + 0.21, sz]);
  cube(seat, 0.5, 0.1, 0.48, sx, TF + 0.47, sz);
  cube(seat, 0.5, 0.62, 0.1, sx, TF + 0.82, sz - 0.24);
  for (const s of [-1, 1]) cube(frames, 0.06, 0.06, 0.38, sx + s * 0.27, TF + 0.66, sz + 0.02);
  // The gauges' console before it, the column of amber lamps on its port edge and green tell-tales
  // under the gauges; the grips either side.
  const gz = z0 + 1.02;
  const gy = TF + 1.3;                              // the gauges' middle, under the eye line in the seated view
  cube(b.console, 0.7, 0.06, 0.3, sx, gy - 0.2, gz + 0.06, ['-v']);
  for (const s of [-1, 1]) rod(frames, [sx + s * 0.33, TF + 0.5, gz + 0.1], [sx + s * 0.33, gy - 0.17, gz + 0.06], 0.02, 6);
  const gauges = sign(zone, 0.62, 0.3, turretGauges, { x: sx, y: gy, z: gz - 0.09, rx: -0.25, ry: P, ppm: 700, transparent: true });
  gauges.name = 'ebonhawk-turret-gauges';
  const lit = bin();
  for (let i = 0; i < 3; i += 1) cube(lit, 0.03, 0.015, 0.01, sx - 0.05 + i * 0.05, gy - 0.18, gz - 0.11);
  // The targeting crosshair, hung on the glass ahead in the middle of the view.
  const cross = sign(zone, 0.22, 0.22, crosshair, { x: sx, y: TF + 1.72, z: z0 + POD.r - 0.06, ry: P, ppm: 600, transparent: true });
  cross.name = 'ebonhawk-turret-crosshair';
  // The cannon: its breech at the port side of the canopy's foot and the ribbed barrel forward.
  const barrel = bin();
  const [bx, by] = [x0 + 0.62, POD.base + 0.12];
  cube(barrel, 0.26, 0.28, 0.42, bx, by, z0 - 0.05);
  rod(barrel, [bx, by, z0 + 0.1], [bx, by + 0.02, z0 + 1.6], 0.06, 12);
  for (let k = 0; k < 9; k += 1) rod(barrel, [bx, by, z0 + 0.2 + k * 0.13], [bx, by, z0 + 0.26 + k * 0.13], 0.085, 12);
  ownMeshes(zone, { canopy: frames, seat, barrel, lit }, 'ebonhawk-turret');
  const lamps = mesh(zone, red, mats.turretRed, 'ebonhawk-turret-lamps');
  const light = lamp(zone, TURRET, LAMP.turret);
  return { lamps, light };
}

///////////////
// The after quarters' shells
///////////////

// The floor, the ceiling to `prof` and the outer wall of a quarter, round its middle from r0 to r1
// between bearings a0 and a1, in `steps` slices; and its radial walls over the spans of r given.
function sector(b, { r0, r1, a0, a1 }, prof, { radial0 = [r0, r1], radial1 = [r0, r1], steps = 12 } = {}) {
  const rs = [r0, ...prof.map(([r]) => r).filter((r) => r > r0 + 1e-6 && r < r1 - 1e-6), r1];
  for (let k = 0; k < steps; k += 1) {
    const [a, c] = [a0 + ((a1 - a0) * k) / steps, a0 + ((a1 - a0) * (k + 1)) / steps];
    for (let j = 0; j < rs.length - 1; j += 1) {
      const [ra, rb] = [rs[j], rs[j + 1]];
      quad(b.deck, [pt(a, ra), pt(c, ra), pt(c, rb), pt(a, rb)], UP);
      const [ya, yb] = [roofAt(prof, ra), roofAt(prof, rb)];
      quad(b.ceiling, [pt(a, ra, 0, ya), pt(c, ra, 0, ya), pt(c, rb, 0, yb), pt(a, rb, 0, yb)], DOWN);
    }
    const mid = (a + c) / 2;
    wallAB(b.wall, ground(pt(a, r1)), ground(pt(c, r1)), 0, roofAt(prof, r1), [-Math.sin(mid), 0, -Math.cos(mid)]);
  }
  radial(b, a0, radial0, prof, 1);
  radial(b, a1, radial1, prof, -1);
}

// A radial wall at bearing a over r from ra to rb, its top following the roof, facing the way the
// bearing grows (side 1) or falls (-1).
function radial(b, a, [ra, rb], prof, side) {
  const rs = [ra, ...prof.map(([r]) => r).filter((r) => r > ra + 1e-6 && r < rb - 1e-6), rb];
  const facing = [side * Math.cos(a), 0, -side * Math.sin(a)];
  for (let j = 0; j < rs.length - 1; j += 1) wallAB(b.wall, ground(pt(a, rs[j])), ground(pt(a, rs[j + 1])), 0, [roofAt(prof, rs[j]), roofAt(prof, rs[j + 1])], facing);
}

// The inner curved wall at r between bearings a0 and a1, up to y.
function innerArc(b, r, a0, a1, y, steps) {
  for (let k = 0; k < steps; k += 1) {
    const [a, c] = [a0 + ((a1 - a0) * k) / steps, a0 + ((a1 - a0) * (k + 1)) / steps];
    const mid = (a + c) / 2;
    wallAB(b.wall, ground(pt(a, r)), ground(pt(c, r)), 0, y, [Math.sin(mid), 0, Math.cos(mid)]);
  }
}

// Ribs under a quarter's ceiling, radial at each of `bearings`, as far out as its roof stays level;
// and a kick strip along its outer wall.
function ceilingRibs(b, { r0, r1, a0, a1 }, prof, bearings) {
  const stations = [r0 + 0.05, r0 + 0.5, r0 + 0.9, 8.0];
  for (const a of bearings) {
    for (let j = 0; j < stations.length - 1; j += 1) {
      const [p, q] = [stations[j], stations[j + 1]].map((r) => pt(a, r, 0, roofAt(prof, r) - 0.025));
      const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      block(b.rib, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], [axesAt(a)[0], UP, unit(d)], [0.05, 0.025, Math.hypot(...d) / 2], ['+v']);
    }
  }
  arcBox(b.rib, r1 - 0.015, a0, a1, 0.03, 0, 0.12, 8);
}

// A crate standing at `at` (the middle of its foot), turned to bearing b: `w` across, `h` up, `d`
// deep; its faces painted in `faces`, its corners framed in `edges`.
function crate(faces, edges, at, b, w, h, d) {
  const axes = axesAt(b);
  const [ac, , al] = axes;
  const c = [at[0], at[1] + h / 2, at[2]];
  block(faces, c, axes, [w / 2, h / 2, d / 2]);
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    const k = [ac[0] * s * (w / 2 - 0.012) + al[0] * t * (d / 2 - 0.012), ac[2] * s * (w / 2 - 0.012) + al[2] * t * (d / 2 - 0.012)];
    block(edges, [c[0] + k[0], c[1], c[2] + k[1]], axes, [0.02, h / 2 + 0.003, 0.02], ['-v']);
  }
}

///////////////
// The cargo hold
///////////////

function cargo(zone, b) {
  const ring = RINGS.cargo;
  const [cx, , cz] = ring.at;
  const face = cx + COLLAR;                         // the bulkhead's face: the doorway's collar
  const zr = cz + CUT.half;                         // the stores' bay's fore wall
  const xr = Math.sqrt(CAR.r0 ** 2 - (zr - CZ) ** 2);
  const zA = CZ - Math.sqrt(CAR.r0 ** 2 - face ** 2);
  const rB = face / Math.sin(CAR.a1);               // where the bulkhead meets the aft radial wall
  const bR = bearingOf(xr, zr);
  const bA = bearingOf(face, zA);
  sector(b, CAR, C_ROOF, { radial1: [rB, CAR.r1] });
  innerArc(b, CAR.r0, CAR.a0, bR, HEADER, 6);
  // The bay by the doorway, open to the hold along the curve: its fore wall, its floor and ceiling,
  // and the bulkhead over the doorway's collar up to the ceiling.
  wallAB(b.wall, [face, zr], [xr, zr], 0, HEADER, [0, 0, -1]);
  for (let i = 0; i < 6; i += 1) {
    const [p, q] = [pt(bR + ((bA - bR) * i) / 6, CAR.r0), pt(bR + ((bA - bR) * (i + 1)) / 6, CAR.r0)];
    quad(b.deck, [[face, 0, zr], p, q, q], UP);
    quad(b.ceiling, [[face, HEADER, zr], [p[0], HEADER, p[2]], [q[0], HEADER, q[2]], [q[0], HEADER, q[2]]], DOWN);
  }
  quad(b.wall, [[face + 0.004, CUT.high, zr], [face + 0.004, CUT.high, cz - CUT.half], [face + 0.004, HEADER + 0.01, cz - CUT.half], [face + 0.004, HEADER + 0.01, zr]], [1, 0, 0]);
  roundDoor(b, ring, FR.cargo, -1, [CGZ[1] - cz, CGZ[0] - cz], ROOF);
  ceilingRibs(b, CAR, C_ROOF, [116, 124, 132, 140, 148].map((a) => a * D));
  for (const a of [124, 140]) barLamp(b, pt(a * D, 7.0, 0, CAR.roof[0] - 0.09), [Math.sin(a * D), 0, Math.cos(a * D)], 1.0);
  // The racks down the outer wall (37): posts, slatted shelves, a dark slatted back, strip lamps on
  // two posts, and boxes on the shelves.
  const own = { slats: bin(), czerka: bin(), medpac: bin(), plain: bin(), container: bin(), edge: bin() };
  const bays = 5;
  const [ri, ro] = RACKS.r;
  const high = 1.45;
  for (let k = 0; k <= bays; k += 1) {
    const a = RACKS.a0 + ((RACKS.a1 - RACKS.a0) * k) / bays;
    boxAt(b.rib, pt(a, (ri + ro) / 2, 0, high / 2), a, 0.07, high, ro - ri);
    if (k === 1 || k === 4) boxAt(b.strip, pt(a, ri - 0.012, 0, 0.95), a, 0.03, 0.9, 0.012);
  }
  for (const y of [0.08, 0.42, 0.76, 1.1, 1.42]) arcBox(b.gunmetal, (ri + ro) / 2, RACKS.a0, RACKS.a1, ro - ri, y - 0.02, y + 0.02, 10);
  for (let k = 0; k < 10; k += 1) {
    const [a, c] = [RACKS.a0 + ((RACKS.a1 - RACKS.a0) * k) / 10, RACKS.a0 + ((RACKS.a1 - RACKS.a0) * (k + 1)) / 10];
    const [p, q] = [pt(a, ro - 0.03), pt(c, ro - 0.03)];
    const mid = (a + c) / 2;
    quad(own.slats, [[p[0], 0.06, p[2]], [q[0], 0.06, q[2]], [q[0], 1.44, q[2]], [p[0], 1.44, p[2]]], [-Math.sin(mid), 0, -Math.cos(mid)], [[0, 0], [1.5, 0], [1.5, 2], [0, 2]]);
  }
  const kinds = ['czerka', 'plain', 'medpac'];
  for (let k = 0; k < 20; k += 1) {
    if (hash(k + 41) < 0.2) continue;
    const shelf = [0.1, 0.44, 0.78, 1.12][k % 4];
    const a = RACKS.a0 + ((RACKS.a1 - RACKS.a0) * (k + 0.5)) / 20;
    const size = 0.2 + 0.08 * hash(k + 9);
    crate(own[kinds[k % 3]], b.rib, pt(a, (ri + ro) / 2 + 0.02, 0, shelf), a, size + 0.08, size, 0.3);
  }
  // The crates by the forward wall, stacked, with straps over them.
  const [c0, c1] = CRATES.r;
  crate(own.czerka, b.rib, pt(CRATES.b, c0 + 0.32, 0.45), CRATES.b, 0.8, 0.75, 0.6);
  crate(own.czerka, b.rib, pt(CRATES.b, c0 + 0.3, 0.42, 0.75), CRATES.b + 0.06, 0.66, 0.55, 0.52);
  crate(own.medpac, b.rib, pt(CRATES.b, c1 - 0.32, 0.48), CRATES.b, 0.84, 0.65, 0.6);
  crate(own.plain, b.rib, pt(CRATES.b, c1 - 0.3, 0.45, 0.65), CRATES.b - 0.05, 0.5, 0.38, 0.45);
  for (const dr of [0.18, 0.46]) boxAt(b.amber, pt(CRATES.b, c0 + dr, 0.45, 0.65), CRATES.b, 0.82, 1.3, 0.03, ['-v']);
  // The stores in the bay (37): two dark containers with their edges lit white.
  for (const { at, half, high: tall } of STORE) {
    cube(own.container, half[0] * 2, tall, half[1] * 2, at[0], tall / 2, at[1], ['-v']);
    for (const s of [-1, 1]) {
      cube(own.edge, half[0] * 2 + 0.02, 0.05, 0.03, at[0], tall - 0.03, at[1] + s * half[1]);
      cube(own.edge, 0.03, 0.05, half[1] * 2, at[0] + s * half[0], tall - 0.03, at[1]);
      cube(own.edge, 0.03, tall - 0.08, 0.03, at[0] + s * half[0], tall / 2 - 0.02, at[1] - half[1]);
    }
    cube(b.rib, half[0] * 2 - 0.1, 0.02, half[1] * 2 - 0.1, at[0], tall + 0.01, at[1], ['-v']);
  }
  ownMeshes(zone, own, 'ebonhawk-cargo');
  glow(zone, '#DDF2FF', 1.4, STORE[0].at[0], STORE[0].high + 0.12, STORE[0].at[1], 0.35);
  return { light: lamp(zone, CARGO, LAMP.cargo) };
}

///////////////
// The garage
///////////////

function garage(zone, b) {
  const ring = RINGS.garage;
  const f = FR.garage;
  // The inner wall: the curved wall either side of the doorway, its collar the wall between, and
  // the short steps out from the curve to the collar's ends; the floor and ceiling in the gap
  // between the collar and the curve.
  const ends = [-1, 1].map((s) => f.p(s * CUT.half, 0, COLLAR));
  const bears = ends.map((e) => bearingOf(e[0], e[2]));
  const [aft, fore] = bears[0] < bears[1] ? [0, 1] : [1, 0];
  sector(b, GAR, G_ROOF);
  innerArc(b, GAR.r0, GAR.a0, bears[aft], HEADER, 5);
  innerArc(b, GAR.r0, bears[fore], GAR.a1, HEADER, 5);
  for (const [i, s] of [[aft, -1], [fore, 1]]) {
    const a = bears[i];
    wallAB(b.wall, ground(pt(a, GAR.r0)), ground(ends[i]), 0, HEADER, [s * Math.cos(a), 0, -s * Math.sin(a)]);
  }
  const reach = Math.sqrt(GAR.r0 ** 2 - (GARAGE_R + COLLAR) ** 2);
  const arcW = (u) => Math.sqrt(GAR.r0 ** 2 - u * u) - GARAGE_R + 0.01;
  for (let k = 0; k < 6; k += 1) {
    const [u, v] = [-reach + (2 * reach * k) / 6, -reach + (2 * reach * (k + 1)) / 6];
    quad(b.deck, [f.p(u, 0, COLLAR - 0.02), f.p(v, 0, COLLAR - 0.02), f.p(v, 0, arcW(v)), f.p(u, 0, arcW(u))], UP);
    quad(b.ceiling, [f.p(u, HEADER, COLLAR - 0.02), f.p(v, HEADER, COLLAR - 0.02), f.p(v, HEADER, arcW(v)), f.p(u, HEADER, arcW(u))], DOWN);
  }
  quad(b.wall, [f.p(-CUT.half, CUT.high, COLLAR + 0.004), f.p(CUT.half, CUT.high, COLLAR + 0.004), f.p(CUT.half, HEADER + 0.01, COLLAR + 0.004), f.p(-CUT.half, HEADER + 0.01, COLLAR + 0.004)], f.look);
  const open = GZ.map((z) => f.uAtZ(z, -(DEEP + 0.006))).sort((p, q) => p - q);
  roundDoor(b, ring, f, -1, open, ROOF);
  ceilingRibs(b, GAR, G_ROOF, [-142, -130, -118, -106].map((a) => a * D));
  for (const a of [-136, -124, -112]) barLamp(b, pt(a * D, 6.7, 0, GAR.roof[0] - 0.09), [Math.sin(a * D), 0, Math.cos(a * D)], 1.0);
  // The swoop on its cradle, and its droid parked beside it, facing the doorway.
  const bike = new THREE.Group();
  bike.name = 'ebonhawk-swoop';
  const swoopAt = pt(SWOOP.b, SWOOP.r + 0.12);
  bike.position.set(swoopAt[0], 0, swoopAt[2]);
  bike.rotation.y = SWOOP.b;
  zone.add(bike);
  swoop(bike);
  const bot = new THREE.Group();
  bot.name = 'ebonhawk-swoop-droid';
  const droidAt = pt(DROID.b, DROID.r);
  bot.position.set(droidAt[0], 0, droidAt[2]);
  bot.rotation.y = Math.atan2(ring.at[0] - droidAt[0], ring.at[2] - droidAt[2]);
  zone.add(bot);
  droid(bot);
  // The rack of parts along the outer wall (35): a cabinet, its painted pigeonholes, a frame.
  const own = { parts: bin(), plain: bin(), czerka: bin() };
  const [pi, po] = PARTS.r;
  const steps = 8;
  for (let k = 0; k < steps; k += 1) {
    const [a, c] = [PARTS.a0 + ((PARTS.a1 - PARTS.a0) * k) / steps, PARTS.a0 + ((PARTS.a1 - PARTS.a0) * (k + 1)) / steps];
    const [p, q] = [pt(a, pi + 0.03), pt(c, pi + 0.03)];
    const mid = (a + c) / 2;
    quad(own.parts, [[p[0], 0.56, p[2]], [q[0], 0.56, q[2]], [q[0], 1.45, q[2]], [p[0], 1.45, p[2]]], [-Math.sin(mid), 0, -Math.cos(mid)], [[k / steps, 0], [(k + 1) / steps, 0], [(k + 1) / steps, 1], [k / steps, 1]]);
  }
  arcBox(b.panel, (pi + po) / 2, PARTS.a0, PARTS.a1, po - pi, 0, 0.5, steps);
  arcBox(b.trim, pi + 0.03, PARTS.a0, PARTS.a1, 0.06, 0.5, 0.56, steps);
  arcBox(b.rib, (pi + po) / 2, PARTS.a0, PARTS.a1, po - pi, 1.45, 1.5, steps);
  for (let k = 0; k <= 4; k += 1) {
    const a = PARTS.a0 + ((PARTS.a1 - PARTS.a0) * k) / 4;
    boxAt(b.rib, pt(a, pi + 0.02, 0, 0.75), a, 0.06, 1.5, 0.05);
  }
  // The tall shelves on the aft wall: posts, four shelves, boxes and spares on them.
  const [r0, r1] = RACK.r;
  for (const r of [r0, r1]) for (const t of [0.04, RACK.deep - 0.04]) {
    const [x, , z] = pt(RACK.b, r, t);
    cube(b.rib, 0.05, 2.1, 0.05, x, 1.05, z);
  }
  for (const y of [0.3, 0.8, 1.3, 1.8]) boxAt(b.gunmetal, pt(RACK.b, (r0 + r1) / 2, RACK.deep / 2, y), RACK.b, RACK.deep, 0.03, r1 - r0);
  for (let k = 0; k < 9; k += 1) {
    if (hash(k + 5) < 0.2) continue;
    const shelf = [0.315, 0.815, 1.315, 1.815][k % 4];
    const r = r0 + 0.22 + ((r1 - r0 - 0.44) * (k + 0.5)) / 9;
    crate(own[k % 3 === 0 ? 'czerka' : 'plain'], b.rib, pt(RACK.b, r, RACK.deep / 2, shelf), RACK.b, 0.32, 0.22 + 0.12 * hash(k + 3), 0.3);
  }
  ownMeshes(zone, own, 'ebonhawk-garage');
  return { lights: GARAGE.map((spec) => lamp(zone, spec, spec.at)) };
}

// KOTOR's swoop bike (35, 36), in its own metres, nose toward +z: a flat wedge of a body in rust
// orange over a grey under-plate, sharpening to the nose; aft, two long ribbed engines side by side
// under orange cowls, their silver nozzles; the low saddle and the bars; a low cradle under it all,
// and a hazard frame on the deck round its bay.
function swoop(part) {
  const own = { swoop: bin(), swoopGrey: bin(), silver: bin(), dark: bin(), seat: bin() };
  const wedge = (half, z0, z1, nose) => {
    const s = new THREE.Shape();
    s.moveTo(-half, -z0);
    s.lineTo(half, -z0);
    s.lineTo(half * 0.8, -(z1 - nose));
    s.lineTo(0.05, -z1);
    s.lineTo(-0.05, -z1);
    s.lineTo(-half * 0.8, -(z1 - nose));
    s.closePath();
    return s;
  };
  // A plan outline (x, -z) stood up into a slab from y0, `thick` deep.
  const slab = (shape, y0, thick, into) => put(into, new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }), [0, y0, 0], [-P / 2, 0, 0]);
  slab(wedge(0.5, -0.65, 1.4, 1.0), 0.34, 0.08, own.swoopGrey);
  slab(wedge(0.44, -0.55, 1.3, 0.95), 0.42, 0.09, own.swoop);
  slab(wedge(0.16, -0.4, 1.0, 0.6), 0.51, 0.1, own.swoop);
  for (const s of [-1, 1]) block(own.swoop, [s * 0.47, 0.42, 0.2], [[Math.cos(0.5), -s * Math.sin(0.5), 0], [s * Math.sin(0.5), Math.cos(0.5), 0], [0, 0, 1]], [0.1, 0.012, 0.55]);
  // The engines: long ribbed cylinders, cowled, with nozzles aft and intake rings forward.
  for (const s of [-1, 1]) {
    const x = s * 0.25;
    put(own.swoopGrey, new THREE.CylinderGeometry(0.15, 0.15, 1.45, 14), [x, 0.6, -0.95], [P / 2, 0, 0]);
    for (let k = 0; k < 7; k += 1) put(own.dark, new THREE.CylinderGeometry(0.162, 0.162, 0.05, 14, 1, true), [x, 0.6, -1.55 + k * 0.17], [P / 2, 0, 0]);
    put(own.silver, new THREE.CylinderGeometry(0.17, 0.13, 0.16, 14, 1, true), [x, 0.6, -1.75], [P / 2, 0, 0]);
    put(own.dark, new THREE.CircleGeometry(0.13, 14), [x, 0.6, -1.8], [0, P, 0]);
    put(own.silver, new THREE.TorusGeometry(0.15, 0.02, 6, 16), [x, 0.6, -0.22]);
    cube(own.swoop, 0.26, 0.05, 1.1, x, 0.77, -0.75);
    block(own.swoop, [x + s * 0.13, 0.7, -0.75], [[Math.cos(0.9), -s * Math.sin(0.9), 0], [s * Math.sin(0.9), Math.cos(0.9), 0], [0, 0, 1]], [0.07, 0.02, 0.5]);
  }
  // The saddle, the bars and the low screen.
  cube(own.seat, 0.2, 0.12, 0.56, 0, 0.78, -0.6);
  rod(own.silver, [0, 0.66, -0.15], [0, 0.82, -0.25], 0.02, 6);
  rod(own.silver, [-0.24, 0.84, -0.3], [0.24, 0.84, -0.3], 0.016, 6);
  for (const s of [-1, 1]) rod(own.dark, [s * 0.24, 0.84, -0.3], [s * 0.32, 0.86, -0.36], 0.026, 6);
  block(own.dark, [0, 0.7, -0.05], [[1, 0, 0], [0, Math.cos(0.9), Math.sin(0.9)], [0, -Math.sin(0.9), Math.cos(0.9)]], [0.12, 0.08, 0.008]);
  // The cradle.
  for (const z of [-1.1, 0.6]) {
    cube(own.dark, 0.7, 0.06, 0.12, 0, 0.03, z, ['-v']);
    for (const s of [-1, 1]) cube(own.dark, 0.06, 0.3, 0.08, s * 0.25, 0.18, z);
  }
  for (const s of [-1, 1]) cube(own.dark, 0.06, 0.04, 1.9, s * 0.32, 0.02, -0.25, ['-v']);
  ownMeshes(part, own, 'ebonhawk-swoop');
  const bay = bin();
  for (const z of [-1.95, 1.55]) quad(bay, [[-0.68, 0.003, z], [0.68, 0.003, z], [0.68, 0.003, z + 0.1], [-0.68, 0.003, z + 0.1]], UP, [[0, 0], [8, 0], [8, 1], [0, 1]]);
  mesh(part, bay, surfaces().hazard, 'ebonhawk-swoop-bay');
}

// The swoop's droid (36), parked: a squat round body in orange on three short legs, a domed head
// with its one blue eye.
function droid(part) {
  const own = { droid: bin(), dark: bin(), lens: bin() };
  for (let k = 0; k < 3; k += 1) {
    const a = (k / 3) * TAU + P / 3;
    rod(own.dark, [Math.sin(a) * 0.14, 0.3, Math.cos(a) * 0.14], [Math.sin(a) * 0.24, 0.03, Math.cos(a) * 0.24], 0.035, 6);
    cube(own.dark, 0.1, 0.03, 0.12, Math.sin(a) * 0.25, 0.015, Math.cos(a) * 0.25);
  }
  put(own.droid, new THREE.CylinderGeometry(0.2, 0.17, 0.34, 16), [0, 0.45, 0]);
  put(own.dark, new THREE.CylinderGeometry(0.205, 0.205, 0.04, 16, 1, true), [0, 0.5, 0]);
  put(own.droid, new THREE.SphereGeometry(0.19, 16, 6, 0, TAU, 0, P / 2), [0, 0.62, 0]);
  put(own.dark, new THREE.CylinderGeometry(0.05, 0.06, 0.06, 10), [0, 0.82, 0]);
  rod(own.dark, [0.08, 0.8, -0.05], [0.1, 0.98, -0.06], 0.008, 4);
  put(own.dark, new THREE.CylinderGeometry(0.06, 0.06, 0.04, 14), [0, 0.7, 0.16], [P / 2, 0, 0]);
  put(own.lens, new THREE.CircleGeometry(0.04, 14), [0, 0.7, 0.181]);
  for (const s of [-1, 1]) cube(own.dark, 0.04, 0.16, 0.06, s * 0.21, 0.42, 0.02);
  ownMeshes(part, own, 'ebonhawk-droid');
}

///////////////
// The engine room
///////////////

// How far the housings bulge in from each side wall at each height.
const BULGE = [[0, 0.5], [0.15, 0.62], [0.5, 0.75], [1.2, 0.75], [1.75, 0.6], [2.2, 0.38], [ENG.roof, 0.15]];
const bulgeAt = (y) => {
  for (let i = 0; i < BULGE.length - 1; i += 1) {
    const [[ya, fa], [yb, fb]] = [BULGE[i], BULGE[i + 1]];
    if (y <= yb) return fa + ((fb - fa) * (y - ya)) / (yb - ya);
  }
  return BULGE[BULGE.length - 1][1];
};

function engine(zone, b) {
  const [, x1] = ENG.x;
  const [z0, z1] = ENG.z;
  const roof = ENG.roof;
  const fore = z1 - 0.005;
  // The shell: deck, ceiling, aft wall, the fore wall round its doorway's collar, and the doorway.
  flat(b.deck, -x1, x1, z0, fore, 0);
  flat(b.ceiling, -x1, x1, z0, fore, roof, DOWN);
  wallAB(b.wall, [-x1, z0], [x1, z0], 0, roof, [0, 0, 1]);
  for (const s of [-1, 1]) wallAB(b.wall, [s * CUT.half, fore], [s * x1, fore], 0, roof, [0, 0, -1]);
  wallAB(b.wall, [-CUT.half, fore], [CUT.half, fore], CUT.high, roof, [0, 0, -1]);
  roundDoor(b, RINGS.engine, FR.engine, -1, [-H, H], ROOF);
  // The housings down both sides (39): curved, ribbed with hoops, a conduit along each, three round
  // pale cyan lamps on each face by the door.
  const own = { housing: bin(), hoop: bin(), lamp: bin(), drive: bin(), lit: bin() };
  const [za, zb] = [fore - 0.03, z0 + 0.03];
  const cols = 8;
  const zAt = (k) => za + ((zb - za) * k) / cols;
  for (const s of [-1, 1]) {
    for (let i = 0; i < BULGE.length - 1; i += 1) {
      const [[ya, fa], [yb, fb]] = [BULGE[i], BULGE[i + 1]];
      const [pa, pb] = [s * (x1 - fa), s * (x1 - fb)];
      quad(own.housing, [[pa, ya, za], [pa, ya, zb], [pb, yb, zb], [pb, yb, za]], [-s, 0, 0]);
      for (let k = 0; k <= cols; k += 1) {
        const [qa, qb] = [pa - s * 0.035, pb - s * 0.035];
        const d = [qb - qa, yb - ya, 0];
        block(own.hoop, [(qa + qb) / 2, (ya + yb) / 2, zAt(k)], [unit(d), unit([-(yb - ya), qb - qa, 0]), [0, 0, 1]], [Math.hypot(...d) / 2 + 0.012, 0.035, 0.05]);
      }
    }
    for (const y of [0.85, 2.0]) rod(b.pipe, [s * (x1 - bulgeAt(y) - 0.03), y, za], [s * (x1 - bulgeAt(y) - 0.03), y, zb], 0.035, 6);
    for (let k = 0; k < cols; k += 1) for (const y of [1.25, 1.6]) {
      const z = zAt(k + 0.5);
      const x = s * (x1 - bulgeAt(y) - 0.04);
      put(b.rib, new THREE.CircleGeometry(0.11, 16), [x + s * 0.008, y, z], [0, -s * P / 2, 0]);
      put(own.lamp, new THREE.CircleGeometry(0.085, 16), [x, y, z], [0, -s * P / 2, 0]);
    }
  }
  // Beams across the ceiling and two bar lamps along it; four bar lamps on the end wall.
  for (const z of [-8.4, -9.4, -10.4]) cube(b.rib, x1 * 2, 0.08, 0.14, 0, roof - 0.04, z, ['+v']);
  for (const x of [-0.55, 0.55]) barLamp(b, [x, roof - 0.09, -8.9], [0, 0, 1], 0.9);
  for (const y of [1.6, 1.88]) for (const x of [-0.32, 0.32]) {
    cube(b.rib, 0.5, 0.15, 0.05, x, y, z0 + 0.025, ['-w']);
    cube(b.strip, 0.44, 0.09, 0.012, x, y, z0 + 0.056);
  }
  // A strip of grating down the deck's middle from the door to the drive.
  const dz = ENG.drive.at[1] + ENG.drive.half[1] + 0.2;
  for (let k = 0; k < 9; k += 1) cube(b.rib, 0.05, 0.008, fore - 0.2 - dz, -0.4 + k * 0.1, 0.004, (fore - 0.2 + dz) / 2, ['-v']);
  // The hyperdrive (40): its body against the end wall, the slab over it with the white light band
  // under its front edge, the sloping front between two ribs, and the pods either side with their
  // green lights and the starboard one's screen.
  const [dx, dzc] = ENG.drive.at;
  const [hx, hz] = ENG.drive.half;
  const back = dzc - hz;
  const tilt = (t) => [[1, 0, 0], [0, Math.cos(t), -Math.sin(t)], [0, Math.sin(t), Math.cos(t)]];
  cube(own.drive, 1.0, 0.78, 0.6, dx, 0.39, back + 0.3, ['-v', '-w']);
  cube(own.drive, 1.24, 0.26, 0.84, dx, 0.93, back + 0.42, ['-w']);
  block(own.drive, [dx, 0.82, back + 0.86], tilt(0.5), [0.6, 0.04, 0.06]);
  block(own.drive, [dx, 0.33, back + 0.82], tilt(0.75), [0.4, 0.04, 0.3]);
  for (const s of [-1, 1]) {
    block(own.drive, [dx + s * 0.22, 0.34, back + 0.86], tilt(0.75), [0.06, 0.07, 0.34]);
    cube(own.drive, 0.24, 0.76, 0.64, dx + s * (hx - 0.12), 0.38, back + 0.45, ['-v', '-w']);
    block(own.drive, [dx + s * (hx - 0.12), 0.8, back + 0.42], tilt(0.6), [0.12, 0.05, 0.28]);
  }
  for (let i = 0; i < 2; i += 1) for (let j = 0; j < 2; j += 1) cube(own.lit, 0.04, 0.04, 0.01, dx - hx + 0.08 + i * 0.08, 0.5 + j * 0.08, back + 0.775);
  const screen = sign(zone, 0.2, 0.3, driveScreen, { x: dx + hx - 0.12, y: 0.42, z: back + 0.775, ppm: 700 });
  screen.name = 'ebonhawk-hyperdrive-screen';
  ownMeshes(zone, own, 'ebonhawk-engine');
  const part = new THREE.Group();
  part.name = 'aft-hyperdrive';
  zone.add(part);
  const glowing = bin();
  cube(glowing, 1.0, 0.13, 0.02, dx, 0.735, back + 0.611);
  for (const s of [-1, 1]) cube(glowing, 0.02, 0.13, 0.6, dx + s * 0.511, 0.735, back + 0.3);
  for (let k = 0; k < 9; k += 1) cube(own.drive, 0.025, 0.1, 0.012, dx - 0.44 + k * 0.11, 0.75, back + 0.624);   // the band's ribs
  const band = mesh(part, glowing, basic('#FFFFFF', { fog: false }), 'ebonhawk-hyperdrive-band');
  band.material.toneMapped = false;
  hitBox(part, 'ebonhawk-hyperdrive-reach', hx * 2, 1.1, hz * 2, dx, 0.55, dzc);
  const halo = glow(zone, '#DDF2FF', 1.4, dx, 0.76, back + 0.75, 0.3);
  lamp(zone, ENGINE, LAMP.engine);
  const light = lamp(zone, DRIVE, DRIVE.at);
  return { band, halo, light, power: DRIVE.power, want: false, spool: 0, last: null };
}

///////////////
// Building
///////////////

// A control's group moved to `at`, its children kept where they are: where the owner is seen to
// stand beside it is measured from the group.
function anchor(group, at) {
  group.position.set(...at);
  for (const child of group.children) child.position.sub(group.position);
}

export function build({ zones }) {
  const bins = Object.fromEntries(['aft', 'turret', 'cargo', 'garage', 'engine'].map((zone) => [zone, heaps()]));
  corridor(zones.aft, bins.aft);
  const low = new THREE.Group();
  low.name = 'aft-ladder-up';
  zones.aft.add(low);
  const high = new THREE.Group();
  high.name = 'aft-ladder-down';
  zones.turret.add(high);
  ladder(low, high);
  anchor(low, [LADDER_X, 1.2, TC[1]]);
  anchor(high, [(HATCH.x[0] + HATCH.x[1]) / 2, TF + 0.3, TC[1]]);
  lamp(zones.aft, RED, LAMP.aft);
  lamp(zones.aft, ACCESS, ACCESS.at);
  const gun = turret(zones.turret, bins.turret);
  cargo(zones.cargo, bins.cargo);
  garage(zones.garage, bins.garage);
  const drive = engine(zones.engine, bins.engine);
  for (const [zone, heap] of Object.entries(bins)) meshes(zones[zone], heap, `ebonhawk-${zone}`);
  // The aft corridor's plates run darker than the rest of the ship's (30): the wall's material, its
  // own copy, dimmed.
  for (const name of ['wall', 'ceiling']) {
    const plates = zones.aft.getObjectByName(`ebonhawk-aft-${name}`);
    if (!plates) continue;
    plates.material = plates.material.clone();
    plates.material.color.multiplyScalar(0.42);
  }
  return { turret: gun, drive };
}

///////////////
// Controls, and every frame aboard
///////////////

export const controls = [
  { id: 'aft-ladder-up', label: 'Ladder: climb to the gun turret', part: 'aft-ladder-up', kind: 'ladder', act: 'go', to: { at: LADDER.head, from: VIA_UP, facing: P, seconds: 2.4, how: 'climb' } },
  { id: 'aft-ladder-down', label: 'Hatch: climb down to the aft corridor', part: 'aft-ladder-down', kind: 'ladder', act: 'go', to: { at: LADDER.foot, from: VIA_DOWN, facing: P / 2, seconds: 2.4, how: 'climb' } },
  {
    id: 'engine-hyperdrive',
    part: 'aft-hyperdrive',
    kind: 'switch',
    label: 'Hyperdrive: spool it up, or down',
    seconds: 0.6,
    move: (p, own, state) => {
      if (own?.drive) own.drive.want = !!state?.on;
    },
    tip: (own) => (own?.drive.want ? 'Hyperdrive: spool it down' : 'Hyperdrive: spool it up'),
  },
];

const DIM = new THREE.Color('#FFFFFF');           // the band lit pure white at rest (40), the brightest thing in the room
const BRIGHT = new THREE.Color('#FFFFFF');
const FLARE = new THREE.Color('#FFFFFF');
const RED_ON = new THREE.Color(LAMPS.red);
const RED_OFF = new THREE.Color('#4A1612');

// Every frame: the hyperdrive spools toward what its control asks, its band and lamp brightening
// with it and with the flight and flaring in the jump; the turret's red lamps blink while a
// session waits on the owner.
export function idle(t, own, drive = {}) {
  if (!own?.drive) return;
  const d = own.drive;
  const dt = d.last === null ? 0 : Math.min(0.1, Math.max(0, t - d.last));
  d.last = t;
  d.spool = clamp(d.spool + (d.want ? 1 : -1) * (dt / SPOOL));
  const flight = clamp(drive.flight ?? 0);
  const flare = drive.phase === 'jump' ? 0.75 + 0.25 * Math.sin(t * 18) : 0;
  const level = Math.max(flight, smooth(d.spool));
  const beat = 0.85 + 0.15 * Math.sin(t * (1.2 + 5 * level));
  d.band.material.color.copy(DIM).lerp(BRIGHT, level * beat).lerp(FLARE, flare);
  d.light.intensity = d.power * (0.4 + 0.9 * level + 0.8 * flare);
  d.halo.material.opacity = 0.3 + 0.3 * level + 0.3 * flare;
  own.turret.lamps.material.color.copy(!drive.cloister || blink(t, drive.cloister) ? RED_ON : RED_OFF);
}
