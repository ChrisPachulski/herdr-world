// The alcove forward of the hold, and the corridor on to the foot of the ladder (frames 35, 36, 42,
// 44, 45, 01, 12).
//
// Through the hold's forward bulkhead frame lies the alcove: Mando's berth along its starboard wall,
// a low padded shelf with a striped blanket and a rolled pillow, and slung over it from two hooks a
// hammock of dark woven strapping under a row of white strip lamps (frame 45); the refresher, a grey
// bowl on a plinth with its tall back, in the port forward corner under a perforated strip lamp
// (frames 35, 36); and in the port wall the side hatch, a chamfered octagon in a heavy frame, its
// inner door hinged on its sill, opened and shut by a lever on the wall beside it. While it is open
// the opening shows the hangar, as a window (it is not walked through; the stern ramp is the way in
// and out). The hull's own hatch swings from how far open this one is (own.hatch), and it is held
// shut in flight and in orbit.
//
// Forward of the alcove, through a narrower frame, the corridor runs on under the cockpit's floor to
// the ladder, which rises through the well into the cockpit (frame 42): dark rails and rungs, three
// oval lamps high on the wall behind it, and on the port wall a control box with a column of white
// lamps and the session list on its face, which is where the list of sessions is shown. The
// corridor is lit at its far end, as frame 44 shows it from the hold.
//
// Both rooms are in the hold's zone: the alcove's floor touches the hold's at the bulkhead frame,
// and the corridor's the alcove's; the ladder is the way up. Everything is in the room's
// coordinates (plan.js): the hold's deck at y = 0, +x port, +z forward.
import { THREE, basic, canvasTex } from '../../../storyboard/rig.js';
import { ALCOVE, CORRIDOR, COCKPIT, LADDER, HATCH, DECK, FIT, alcoveWall } from './plan.js';
import { LAMPS, bin, quad, block, cube, rod, mesh, hitBox, painted, surfaces, sessionList, sessionKey, blink, hash, unit } from './kit.js';

const A0 = ALCOVE.aft + 0.09;                       // the alcove's aft face, forward of the hold's frame at ALCOVE.aft
const A1 = ALCOVE.fore;                             // its forward face, round the corridor's opening
const ROOF = ALCOVE.roof;
const CAP = 1.9;                                    // how far out the alcove's walls stand at most, upright
const KNEE = 1.8;                                   // where they turn in toward the roof
const C0 = CORRIDOR.aft;
const C1 = CORRIDOR.fore;
const CW = CORRIDOR.half + 0.1;                     // the corridor's walls
const CROOF = CORRIDOR.roof;
const DOOR = { half: CORRIDOR.opening.half, high: 2.0, knee: 1.72 };     // the corridor's frame, as built

// Where the feet may go. The eye, 1.7 m over them, is kept KEEP off every face: the walking
// camera's near plane, 5 cm, and a little more. Through the hold's bulkhead frame (BULK thick) and
// the corridor's (its band FRAME_D deep either side of A1) the floor narrows to a throat clear of
// their jambs and chamfers; the alcove's floor stops short of the cables and ribs at its forward
// face, and the nook short of where the hull draws its wall in.
const KEEP = 0.16;
const BULK = 0.12;                                  // the hold's forward bulkhead, as hold.js builds it
const FRAME_D = 0.1;
const SPAN = {
  alcove: ALCOVE.floor - 0.15,
  aftThroat: ALCOVE.opening.half - KEEP,
  aftIn: ALCOVE.aft + BULK + KEEP,
  foreIn: A1 - 0.4,
  throat: DOOR.half - 0.2,
  corridor: CORRIDOR.half - 0.25,
  corridorIn: A1 + FRAME_D + KEEP,
  corridorEnd: C1 - KEEP,
  nookTo: ALCOVE.nookTo - 0.25,
};
const span = (x0, x1, z0, z1) => ({ kind: 'rect', at: [(x0 + x1) / 2, (z0 + z1) / 2], half: [(x1 - x0) / 2, (z1 - z0) / 2], y: 0 });
const WELL = { x: LADDER.well.half[0], z0: LADDER.well.at[1] - LADDER.well.half[1], z1: LADDER.well.at[1] + LADDER.well.half[1] };

// The side hatch, inside: its octagon in the plane of the port wall's panel, the reveal running out
// to the hull's hatch at HATCH.x, the door hinged on the sill there.
const PX = 1.66;                                    // the port wall's upright panel round the hatch
const PZ = [A0, 3.85];                              // and its run fore and aft
const H0 = HATCH.from;
const H1 = HATCH.to;
const HT = HATCH.high - 0.02;                       // the opening's height, kept under the roof
const HC = HATCH.chamfer;
const OCT = [[H0 + HC, 0], [H1 - HC, 0], [H1, HC], [H1, HT - HC], [H1 - HC, HT], [H0 + HC, HT], [H0, HT - HC], [H0, HC]];  // [z, y], counter-clockwise
const SWING = Math.PI / 2 + Math.asin(DECK / HATCH.ramp);                  // the door's turn, down to its lip on the deck outside
const OPEN_S = 2.4;                                 // seconds to open or shut

const BERTH = FIT.berth;
const HAM = FIT.hammock;
const REF = FIT.refresher;
const REF_YAW = 0.35;                               // the bowl faces aft and a little inboard, toward the hold (frames 35, 36)
const LEVER = FIT.hatchControl;
const BOX = FIT.ladderBox;
const LIGHT = { alcove: 3.0, corridor: 2.4 };
const LOW = 0.2;                                    // the berth's strip lamps turned down

const GREEN = new THREE.Color('#5BFF8E');
const AMBER = new THREE.Color('#FFB23A');
const RED = new THREE.Color('#FF3A24');
const DIM = new THREE.Color('#2A1C10');
const STRIP_ON = new THREE.Color(LAMPS.strip);
const STRIP_OFF = new THREE.Color('#3A3C38');

const ease = (p) => p * p * (3 - 2 * p);
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));

// How far out the alcove's wall stands on `side` at z and height y: on the hull's lines
// (alcoveWall), but upright at CAP above the lower flank, and turning in over KNEE to the roof, as
// the hold's frames do.
const cap = (y) => (y <= KNEE ? CAP : CAP - (y - KNEE) * 0.5);
const wallAt = (z, y, side) => Math.min(alcoveWall(z, y, side), cap(y));

export const AREAS = [
  {
    id: 'alcove',
    name: 'The alcove',
    zone: 'hold',
    budget: 10000,
    lights: 1,
    spawn: { at: [0, 0, 3.0], facing: Math.PI },
    shapes: [
      span(-SPAN.aftThroat, SPAN.aftThroat, ALCOVE.aft - 0.05, SPAN.aftIn + 0.05),         // through the bulkhead frame, overlapping the hold's floor
      span(-SPAN.alcove, SPAN.alcove, SPAN.aftIn, SPAN.foreIn),
      span(-SPAN.throat, SPAN.throat, SPAN.foreIn - 0.05, A1 + 0.05),                      // up to the corridor's frame, overlapping its floor
      span(ALCOVE.nook, -SPAN.alcove + 0.1, ALCOVE.nookFrom, SPAN.nookTo),                 // the starboard nook past the berth's head
    ],
    blocks: [
      { kind: 'rect', at: [(BERTH.x[0] + BERTH.x[1] + 0.1) / 2, (BERTH.from + BERTH.to) / 2], half: [(BERTH.x[1] - BERTH.x[0] + 0.1) / 2, (BERTH.to - BERTH.from) / 2 + 0.05] },  // the berth, its blanket hanging over its edge
      { kind: 'rect', at: [REF.at[0] - 0.04, REF.at[2] + 0.02], half: [0.42, 0.45] },                                                                // the refresher on its plinth
    ],
  },
  {
    id: 'corridor',
    name: 'The corridor to the ladder',
    zone: 'hold',
    budget: 4000,
    lights: 1,
    spawn: { at: [0, 0, 6.3], facing: Math.PI },
    shapes: [
      span(-SPAN.throat, SPAN.throat, C0 - 0.05, SPAN.corridorIn + 0.05),                  // through its frame, overlapping the alcove's floor
      span(-SPAN.corridor, SPAN.corridor, SPAN.corridorIn, SPAN.corridorEnd),
    ],
    blocks: [
      { kind: 'rect', at: [0, (LADDER.z - 0.02 - KEEP + C1) / 2], half: [0.5, (C1 - LADDER.z + 0.02 + KEEP) / 2] },          // the ladder
      { kind: 'rect', at: [CORRIDOR.half, BOX.at[2]], half: [0.1, BOX.size[0] / 2 + 0.02] },        // the control box
    ],
  },
];
export const DOORWAYS = [];

///////////////
// Pieces
///////////////

// Any geometry of three.js, put through a matrix into a heap of triangles.
function put(into, geometry, matrix) {
  const shape = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  shape.applyMatrix4(matrix);
  into.position.push(...shape.attributes.position.array);
  into.normal.push(...shape.attributes.normal.array);
  into.uv.push(...shape.attributes.uv.array);
  shape.dispose();
  geometry.dispose();
}

// A matrix that places, turns (Euler) and scales.
function placed(at, turn = [0, 0, 0], scale = [1, 1, 1]) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn));
  return new THREE.Matrix4().compose(new THREE.Vector3(...at), q, new THREE.Vector3(...scale));
}

// A flat ribbon along `points`, `wide` across `sides` (a unit vector at each point), both faces,
// lifted `lift` off its line.
function ribbon(into, points, sides, wide, lift = 0) {
  for (let i = 0; i < points.length - 1; i += 1) {
    const [a, b] = [points[i], points[i + 1]];
    const [sa, sb] = [sides[i], sides[i + 1]];
    const along = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const s = unit([sa[0] + sb[0], sa[1] + sb[1], sa[2] + sb[2]]);
    const n = unit([along[1] * s[2] - along[2] * s[1], along[2] * s[0] - along[0] * s[2], along[0] * s[1] - along[1] * s[0]]);
    const up = n[1] < 0 ? n.map((v) => -v) : n;
    const off = (p, q, k) => [p[0] + q[0] * k + up[0] * lift, p[1] + q[1] * k + up[1] * lift, p[2] + q[2] * k + up[2] * lift];
    const corners = [off(a, sa, -wide / 2), off(a, sa, wide / 2), off(b, sb, wide / 2), off(b, sb, -wide / 2)];
    quad(into, corners, up);
    quad(into, corners, up.map((v) => -v));
  }
}

// A band round an outline of [z, y] corners (counter-clockwise as z and y run) standing out of a
// wall at x toward `inward` (-1: toward -x), `thick` wide and `deep` out of the wall; the edge along
// the deck left open.
function band(into, outline, x, inward, thick, deep) {
  const n = outline.length;
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [outline[i], outline[(i + 1) % n]];
    if (a[1] <= 0 && b[1] <= 0) continue;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    const out = [u[1], -u[0]];
    const c = [x + (inward * deep) / 2, (a[1] + b[1]) / 2 + (out[1] * thick) / 2, (a[0] + b[0]) / 2 + (out[0] * thick) / 2];
    block(into, c, [[0, u[1], u[0]], [0, out[1], out[0]], [1, 0, 0]], [long / 2 + thick * 0.4, thick / 2, deep / 2]);
  }
}

// A frame across the ship at z round an outline of [x, y] corners, as kit.portal builds the hold's.
function frameAcross(into, z, outline, thick, depth) {
  const n = outline.length;
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [outline[i], outline[(i + 1) % n]];
    if (a[1] <= 0 && b[1] <= 0) continue;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u = [(b[0] - a[0]) / long, (b[1] - a[1]) / long, 0];
    const out = [u[1], -u[0], 0];
    block(into, [(a[0] + b[0]) / 2 + (out[0] * thick) / 2, (a[1] + b[1]) / 2 + (out[1] * thick) / 2, z], [u, out, [0, 0, 1]], [long / 2 + thick * 0.4, thick / 2, depth / 2]);
  }
}

// A flat convex outline of [z, y] in the plane x, as a fan, facing `facing`, drawn in by `inset`.
function fan(into, outline, x, facing, inset = 0) {
  const mid = outline.reduce((s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length], [0, 0]);
  const pts = outline.map(([z, y]) => {
    const d = Math.hypot(z - mid[0], y - mid[1]) || 1;
    return [z - ((z - mid[0]) / d) * inset, y - ((y - mid[1]) / d) * inset];
  });
  for (let i = 0; i < pts.length; i += 1) {
    const [a, b] = [pts[i], pts[(i + 1) % pts.length]];
    quad(into, [[x, mid[1], mid[0]], [x, a[1], a[0]], [x, b[1], b[0]], [x, mid[1], mid[0]]], facing);
  }
}

///////////////
// Surfaces
///////////////

// The perforated strip lamps over the refresher and down the corridor (frames 35, 42): a white
// panel behind a dark plate drilled in rows.
function perforated(pen, w, h) {
  pen.fillStyle = '#F2F4EC';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(46, 48, 44, 0.78)';
  const step = w / 16;
  for (let r = 0; r < h / step; r += 1) {
    for (let c = 0; c < 16; c += 1) {
      pen.fillRect(c * step + step * 0.62, r * step, step * 0.38, step);
      pen.fillRect(c * step, r * step + step * 0.62, step, step * 0.38);
    }
  }
}

// The berth's blanket: red and off-white stripes, worn (frame 35).
function stripes(pen, w, h) {
  pen.fillStyle = '#6A6458';
  pen.fillRect(0, 0, w, h);
  const bands = [['#8E2A22', 0.08, 0.1], ['#D8D0BE', 0.2, 0.06], ['#8E2A22', 0.3, 0.1], ['#D8D0BE', 0.44, 0.04], ['#8E2A22', 0.52, 0.12], ['#D8D0BE', 0.7, 0.06], ['#8E2A22', 0.8, 0.1]];
  for (const [colour, at, wide] of bands) {
    pen.fillStyle = colour;
    pen.fillRect(0, h * at, w, h * wide);
  }
  for (let i = 0; i < 80; i += 1) {
    pen.fillStyle = 'rgba(30, 24, 20, 0.18)';
    pen.fillRect(w * hash(i + 7), h * hash(i + 41), 1 + 4 * hash(i + 3), 1);
  }
}

// The hammock's webbing: dark maroon-brown strapping woven close, its edges frayed lighter
// (frame 45). Across the canvas is across the strap.
function webbing(pen, w, h) {
  pen.fillStyle = '#3F2824';
  pen.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 3) {
    pen.fillStyle = y % 6 ? 'rgba(104, 70, 60, 0.55)' : 'rgba(24, 14, 12, 0.5)';
    pen.fillRect(0, y, w, 1);
  }
  for (let x = 0; x < w; x += 4) {
    pen.fillStyle = 'rgba(20, 12, 10, 0.35)';
    pen.fillRect(x, 0, 1, h);
  }
  for (let i = 0; i < 60; i += 1) {
    const edge = hash(i + 5) < 0.5 ? 0 : w - 4;
    pen.fillStyle = 'rgba(150, 132, 112, 0.6)';
    pen.fillRect(edge + 4 * hash(i + 17), h * hash(i + 29), 2, 1 + 3 * hash(i + 31));
  }
  pen.fillStyle = 'rgba(140, 120, 100, 0.45)';
  pen.fillRect(0, 0, 2, h);
  pen.fillRect(w - 2, 0, 2, h);
}

///////////////
// The alcove
///////////////

// The z stations from `from` to `to` about every 0.3 m, with `extra` among them.
function stations(from, to, extra = []) {
  const zs = [];
  for (let z = from; z < to - 1e-6; z += 0.3) zs.push(z);
  zs.push(to, ...extra.filter((z) => z > from && z < to));
  return [...new Set(zs.map((z) => +z.toFixed(4)))].sort((p, q) => p - q);
}
const YS = [0, 0.3, 0.6, 1.0, 1.4, 1.8, 2.0, ROOF];
const STEPS = [ALCOVE.nookFrom - 0.101, ALCOVE.nookFrom - 0.099, ALCOVE.nookTo + 0.099, ALCOVE.nookTo + 0.101];

// The alcove's shell: the deck from wall to wall, the walls on the hull's lines with the starboard
// nook's step, the upright panel round the side hatch on the port side, the roof, the aft face round
// the hold's opening and the forward face round the corridor's with its frame, and ribs down the
// walls and over the roof.
function alcoveShell(b) {
  const nookMid = [0, 1.1, (ALCOVE.nookFrom + ALCOVE.nookTo) / 2];
  // The walls: starboard all along, port forward of the hatch's panel.
  for (const [side, zs] of [[-1, stations(A0, A1, STEPS)], [1, stations(PZ[1], A1)]]) {
    for (let i = 0; i < zs.length - 1; i += 1) {
      for (let j = 0; j < YS.length - 1; j += 1) {
        const [z0, z1, y0, y1] = [zs[i], zs[i + 1], YS[j], YS[j + 1]];
        const c = [[side * wallAt(z0, y0, side), y0, z0], [side * wallAt(z1, y0, side), y0, z1], [side * wallAt(z1, y1, side), y1, z1], [side * wallAt(z0, y1, side), y1, z0]];
        const mid = c.reduce((s, p) => s.map((v, k) => v + p[k] / 4), [0, 0, 0]);
        quad(b.olive, c, [nookMid[0] - mid[0], 0, nookMid[2] - mid[2]]);
      }
    }
  }
  // The port panel round the hatch, upright: the octagon cut out of it, and its forward edge
  // returned to the wall on the hull's lines.
  const [pz0, pz1] = PZ;
  const panel = (cs) => quad(b.olive, cs.map(([z, y]) => [PX, y, z]), [-1, 0, 0]);
  panel([[pz0, 0], [H0, 0], [H0, ROOF], [pz0, ROOF]]);
  panel([[H1, 0], [pz1, 0], [pz1, ROOF], [H1, ROOF]]);
  panel([[H0, HT], [H1, HT], [H1, ROOF], [H0, ROOF]]);
  panel([[H0, HT - HC], [H0 + HC, HT], [H0, HT], [H0, HT]]);
  panel([[H1 - HC, HT], [H1, HT - HC], [H1, HT], [H1, HT]]);
  panel([[H0, 0], [H0 + HC, 0], [H0, HC], [H0, HC]]);
  panel([[H1 - HC, 0], [H1, 0], [H1, HC], [H1, HC]]);
  for (let j = 0; j < YS.length - 1; j += 1) {
    const [y0, y1] = [YS[j], YS[j + 1]];
    const [w0, w1] = [wallAt(pz1, y0, 1), wallAt(pz1, y1, 1)];
    quad(b.olive, [[PX, y0, pz1], [w0, y0, pz1], [w1, y1, pz1], [PX, y1, pz1]], [0, 0, (w0 + w1) / 2 - PX]);
  }
  // The deck and the roof, wall to wall, and a worn strip down the middle where boots go.
  const port = (z, y) => (z >= PZ[0] && z <= PZ[1] ? PX : wallAt(z, y, 1));
  const deck = stations(ALCOVE.aft, A1, STEPS);
  for (let i = 0; i < deck.length - 1; i += 1) {
    const [z0, z1] = [deck[i], deck[i + 1]];
    quad(b.deck, [[-wallAt(z0, 0, -1), 0, z0], [port(z0, 0), 0, z0], [port(z1, 0), 0, z1], [-wallAt(z1, 0, -1), 0, z1]], [0, 1, 0]);
  }
  const roof = stations(A0, A1, STEPS);
  for (let i = 0; i < roof.length - 1; i += 1) {
    const [z0, z1] = [roof[i], roof[i + 1]];
    quad(b.olive, [[-wallAt(z0, ROOF, -1), ROOF, z0], [wallAt(z0, ROOF, 1), ROOF, z0], [wallAt(z1, ROOF, 1), ROOF, z1], [-wallAt(z1, ROOF, -1), ROOF, z1]], [0, -1, 0]);
  }
  quad(b.worn, [[-0.45, 0.002, ALCOVE.aft], [0.45, 0.002, ALCOVE.aft], [0.45, 0.002, A1], [-0.45, 0.002, A1]], [0, 1, 0]);
  // The aft face round the hold's opening, and the forward face round the corridor's.
  for (const [z, half, high, facing] of [[A0, ALCOVE.opening.half, ALCOVE.opening.high, 1], [A1, DOOR.half, DOOR.high, -1]]) {
    for (let j = 0; j < YS.length - 1; j += 1) {
      const [y0, y1] = [YS[j], YS[j + 1]];
      for (const side of [-1, 1]) {
        const wall = (y) => (side > 0 && z <= PZ[1] && z >= PZ[0] ? PX : wallAt(z, y, side));
        if (y1 <= high) quad(b.olive, [[side * half, y0, z], [side * wall(y0), y0, z], [side * wall(y1), y1, z], [side * half, y1, z]], [0, 0, facing]);
        else if (y0 >= high) quad(b.olive, [[0, y0, z], [side * wall(y0), y0, z], [side * wall(y1), y1, z], [0, y1, z]], [0, 0, facing]);
        else {
          quad(b.olive, [[side * half, y0, z], [side * wall(y0), y0, z], [side * wall(high), high, z], [side * half, high, z]], [0, 0, facing]);
          quad(b.olive, [[0, high, z], [side * wall(high), high, z], [side * wall(y1), y1, z], [0, y1, z]], [0, 0, facing]);
        }
      }
    }
  }
  // The corridor's frame on the forward face: a heavy band with chamfered top corners, as the
  // hold's frames have (frames 35, 44), the corners behind its chamfers filled.
  frameAcross(b.frame, A1, DOOR_OUTLINE, 0.09, 0.2);
  for (const side of [-1, 1]) quad(b.olive, [[side * DOOR.half, DOOR.knee, A1 - 0.001], [side * DOOR.half, DOOR.high, A1 - 0.001], [side * (DOOR.half - 0.25), DOOR.high, A1 - 0.001], [side * (DOOR.half - 0.25), DOOR.high, A1 - 0.001]], [0, 0, -1]);
  // Ribs: up the walls and over the roof, where the panels meet.
  for (const [z, sides] of [[3.62, [-1]], [4.95, [-1, 1]]]) {
    for (const side of sides) {
      for (let j = 0; j < YS.length - 1; j += 1) {
        const [y0, y1] = [YS[j], YS[j + 1]];
        const [x0, x1] = [side * wallAt(z, y0, side), side * wallAt(z, y1, side)];
        const long = Math.hypot(x1 - x0, y1 - y0);
        const u = [(x1 - x0) / long, (y1 - y0) / long, 0];
        const normal = [-u[1], u[0], 0];
        const v = Math.sign(normal[0]) === -side ? normal : normal.map((k) => -k);
        block(b.rib, [(x0 + x1) / 2 + v[0] * 0.03, (y0 + y1) / 2 + v[1] * 0.03, z], [u, v, [0, 0, 1]], [long / 2 + 0.02, 0.03, 0.05]);
      }
    }
  }
  for (const z of [2.62, 3.62, 4.95]) cube(b.rib, wallAt(z, ROOF, -1) + wallAt(z, ROOF, 1), 0.06, 0.1, (wallAt(z, ROOF, 1) - wallAt(z, ROOF, -1)) / 2, ROOF - 0.03, z, ['+v']);
}
const DOOR_OUTLINE = [[-DOOR.half, 0], [DOOR.half, 0], [DOOR.half, DOOR.knee], [DOOR.half - 0.25, DOOR.high], [-DOOR.half + 0.25, DOOR.high], [-DOOR.half, DOOR.knee]];

// Mando's berth along the starboard wall: a dark base with drawers, the padded shelf on it piped
// along its edge, the striped blanket thrown over its foot, the rolled pillow at its head, and the
// wall over it panelled in louvres (frame 35).
function berth(b) {
  const [x0, x1] = BERTH.x;
  const { from, to, top } = BERTH;
  const mid = (from + to) / 2;
  const long = to - from;
  const base = top - 0.13;
  const outer = Math.max(x0, -wallAt(to, 0, -1) + 0.02);
  // The base, its toe kick set back, two drawers with their pulls.
  cube(b.frame, x1 - outer, base - 0.08, long, (outer + x1) / 2, 0.08 + (base - 0.08) / 2, mid, ['-v']);
  cube(b.rim, x1 - outer - 0.06, 0.08, long - 0.04, (outer + x1) / 2 - 0.03, 0.04, mid, ['-v']);
  for (const z of [mid - long / 4, mid + long / 4]) {
    cube(b.raised, 0.015, base - 0.16, long / 2 - 0.1, x1 + 0.008, 0.08 + (base - 0.08) / 2, z, ['-u']);
    cube(b.chrome, 0.02, 0.025, 0.2, x1 + 0.025, base - 0.07, z, ['-u']);
  }
  // The pad, its open edge piped, and the blanket and pillow on it.
  const padOut = Math.max(x0, -wallAt(to, top, -1) + 0.02);
  cube(b.quilt, x1 - padOut + 0.03, top - base, long, (padOut + x1 + 0.03) / 2, (top + base) / 2, mid, ['-v']);
  rod(b.quilt, [x1 + 0.03, top - 0.01, from], [x1 + 0.03, top - 0.01, to], 0.02, 6);
  const [f0, f1] = [from + 0.05, from + 0.95];
  quad(b.blanket, [[padOut + 0.04, top + 0.04, f0], [x1 + 0.03, top + 0.04, f0], [x1 + 0.03, top + 0.04, f1], [padOut + 0.04, top + 0.04, f1]], [0, 1, 0]);
  quad(b.blanket, [[x1 + 0.03, top + 0.04, f0], [x1 + 0.06, top - 0.2, f0], [x1 + 0.06, top - 0.2, f1], [x1 + 0.03, top + 0.04, f1]], [1, 0, 0], [[0, 0], [0, 0.25], [1, 0.25], [1, 0]]);
  cube(b.cover, x1 - padOut - 0.04, 0.04, 0.02, (padOut + x1) / 2, top + 0.02, f1, ['-v']);
  const roll = [(padOut + x1) / 2 - 0.02, top + 0.08, to - 0.2];
  put(b.cover, new THREE.CylinderGeometry(0.085, 0.085, x1 - padOut - 0.1, 14, 1), placed(roll, [0, 0, Math.PI / 2], [1, 0.85, 1]));
  for (const dx of [-0.18, 0.18]) put(b.strap, new THREE.CylinderGeometry(0.088, 0.088, 0.03, 14, 1, true), placed([roll[0] + dx, roll[1], roll[2]], [0, 0, Math.PI / 2], [1, 0.85, 1]));
  // The louvred panel over it, and a rail along its top.
  const lx = -Math.min(1.84, wallAt(to, 0.75, -1) - 0.03);
  quad(b.louvre, [[lx, 0.72, from + 0.05], [lx, 0.72, to - 0.05], [lx, 1.78, to - 0.05], [lx, 1.78, from + 0.05]], [1, 0, 0]);
  for (const z of [from + 0.03, to - 0.03]) cube(b.rib, 0.05, 1.1, 0.06, lx + 0.02, 1.25, z);
  cube(b.rib, 0.05, 0.05, long, lx + 0.02, 1.8, mid);
  rod(b.pipe, [lx + 0.07, 1.86, from + 0.05], [lx + 0.07, 1.86, to - 0.05], 0.014, 6);
}

// The hammock of dark woven strapping slung over the berth from its two hooks: straps running its
// length gathering at the hooks, straps woven across them, its edges curling up, two loose ends
// hanging (frame 45). Built in a group of its own, so it can sway.
function hammock(zone, m) {
  const group = new THREE.Group();
  group.name = 'razorcrest-hammock';
  const halfLong = (HAM.to - HAM.from) / 2;
  group.position.set(HAM.x, HAM.hooks, (HAM.from + HAM.to) / 2);
  zone.add(group);
  const b = { strap: bin(), cloth: bin(), metal: bin() };
  const at = (u, v) => {
    const narrow = 0.18 + 0.82 * Math.sqrt(Math.max(0, 1 - u * u));
    const belly = 1 - u * u;
    return [v * 0.3 * narrow, -HAM.sag * belly + 0.14 * v * v * belly, u * halfLong];
  };
  const along = 14;
  for (const v of [-0.92, -0.46, 0, 0.46, 0.92]) {
    const pts = [];
    const sides = [];
    for (let i = 0; i <= along; i += 1) {
      const u = -1 + (2 * i) / along;
      pts.push(at(u, v));
      const [p, q] = [at(u, v - 0.05), at(u, v + 0.05)];
      sides.push(unit([q[0] - p[0], q[1] - p[1], q[2] - p[2]]));
    }
    ribbon(b.strap, pts, sides, 0.1);
  }
  for (let j = 0; j < 7; j += 1) {
    const u = -0.85 + (1.7 * j) / 6;
    const pts = [];
    const sides = [];
    for (let i = 0; i <= 6; i += 1) {
      const v = -1.02 + (2.04 * i) / 6;
      pts.push(at(u, v));
      const [p, q] = [at(u - 0.04, v), at(u + 0.04, v)];
      sides.push(unit([q[0] - p[0], q[1] - p[1], q[2] - p[2]]));
    }
    ribbon(b.strap, pts, sides, 0.11, j % 2 ? 0.014 : -0.014);
  }
  // The cloth of the sling under the straps, sagging a little lower between them.
  const [nu, nv] = [12, 4];
  for (let i = 0; i < nu; i += 1) {
    for (let k = 0; k < nv; k += 1) {
      const [u0, u1, v0, v1] = [-0.94 + (1.88 * i) / nu, -0.94 + (1.88 * (i + 1)) / nu, -0.9 + (1.8 * k) / nv, -0.9 + (1.8 * (k + 1)) / nv];
      const c = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)].map((p) => [p[0], p[1] - 0.018, p[2]]);
      const uv = [[v0 * 2, u0 * 4], [v0 * 2, u1 * 4], [v1 * 2, u1 * 4], [v1 * 2, u0 * 4]];
      quad(b.cloth, c, [0, 1, 0], uv);
      quad(b.cloth, c, [0, -1, 0], uv);
    }
  }
  // Two loose ends hanging from its edge.
  for (const [u, v, long] of [[0.3, -1, 0.34], [-0.4, 1, 0.26]]) {
    const top = at(u, v);
    const pts = [top, [top[0] + v * 0.03, top[1] - long * 0.5, top[2] + 0.02], [top[0] + v * 0.02, top[1] - long, top[2] + 0.05]];
    ribbon(b.strap, pts, pts.map(() => [0, 0, 1]), 0.06);
  }
  // The rings at the hooks.
  for (const z of [-halfLong, halfLong]) put(b.metal, new THREE.TorusGeometry(0.05, 0.012, 5, 10), placed([0, 0, z], [0, Math.PI / 2, 0]));
  mesh(group, b.strap, m.webbing, 'razorcrest-hammock-straps');
  mesh(group, b.cloth, m.sling, 'razorcrest-hammock-sling');
  mesh(group, b.metal, m.pipe, 'razorcrest-hammock-rings');
  return group;
}

// What the hammock hangs from, a bar off the aft face and a drop from the roof, and the white strip
// lamps over it in a dark housing on the roof, their bars set at a slant (frame 45). The bars are
// the berth lamp's, turned up or down by its switch.
function hammockFittings(b, lamp) {
  const y = HAM.hooks + 0.05;
  rod(b.pipe, [HAM.x, y, A0], [HAM.x, y, HAM.from], 0.016, 6);
  cube(b.frame, 0.12, 0.12, 0.03, HAM.x, y, A0 + 0.015);
  rod(b.pipe, [HAM.x, ROOF, HAM.to], [HAM.x, y, HAM.to], 0.016, 6);
  const [z0, z1] = [HAM.from - 0.05, HAM.to + 0.1];
  const wide = 0.62;
  cube(b.charcoal, wide + 0.08, 0.06, z1 - z0 + 0.08, HAM.x, ROOF - 0.03, (z0 + z1) / 2, ['+v']);
  const bars = 9;
  for (let i = 0; i < bars; i += 1) {
    const z = z0 + 0.06 + ((z1 - z0 - 0.12) * i) / (bars - 1);
    block(lamp, [HAM.x, ROOF - 0.062, z], [unit([1, 0, -0.35]), [0, 1, 0], unit([0.35, 0, 1])], [wide / 2 - 0.03, 0.004, 0.022]);
  }
}

// The refresher in the port forward corner: a grey bowl on its pedestal on a plinth, its seat ring,
// the tall back rising behind it with pipes into the wall, a hose coiled on the wall aft of it
// (frames 35, 36). Over it, a perforated strip lamp on the roof.
function refresher(b) {
  const base = placed(REF.at, [0, REF_YAW, 0]);
  const at = (p, turn = [0, 0, 0], scale = [1, 1, 1]) => base.clone().multiply(placed(p, turn, scale));
  put(b.frame, new THREE.BoxGeometry(0.56, 0.1, 0.66), at([0, 0.05, 0.02]));
  put(b.bowl, new THREE.CylinderGeometry(0.11, 0.16, 0.28, 12, 1, true), at([0, 0.24, 0.04]));
  const profile = [[0.1, 0], [0.19, 0.04], [0.235, 0.12], [0.25, 0.2], [0.215, 0.215], [0.19, 0.17], [0.12, 0.11], [0.02, 0.09]].map(([r, y]) => new THREE.Vector2(r, y));
  put(b.bowl, new THREE.LatheGeometry(profile, 14), at([0, 0.36, 0], [0, 0, 0], [1, 1, 1.28]));
  put(b.pipe, new THREE.TorusGeometry(0.22, 0.03, 6, 16), at([0, 0.585, -0.01], [Math.PI / 2, 0, 0], [1, 1.3, 1]));
  put(b.bowl, new THREE.BoxGeometry(0.44, 0.8, 0.07), at([0, 0.82, 0.31], [0.12, 0, 0]));
  put(b.bowl, new THREE.CylinderGeometry(0.22, 0.22, 0.07, 14, 1, false, Math.PI / 2, Math.PI), at([0, 1.22, 0.36], [Math.PI / 2 + 0.12, 0, 0]));
  put(b.frame, new THREE.BoxGeometry(0.5, 0.06, 0.12), at([0, 0.55, 0.3]));
  put(b.pipe, new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8), at([0.12, 0.7, 0.45], [Math.PI / 2, 0, 0]));
  put(b.pipe, new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), at([-0.14, 0.32, 0.4], [Math.PI / 2, 0, 0]));
  // The hose on the wall aft of it, coiled on a hook.
  const hook = [1.5, 1.45, 3.98];
  put(b.strap, new THREE.TorusGeometry(0.13, 0.022, 6, 14), placed([hook[0] - 0.03, hook[1] - 0.14, hook[2]], [0, Math.PI / 2, 0], [1, 1.2, 1]));
  put(b.strap, new THREE.TorusGeometry(0.12, 0.022, 6, 14), placed([hook[0] - 0.06, hook[1] - 0.17, hook[2] + 0.02], [0, Math.PI / 2 + 0.2, 0.1], [1, 1.2, 1]));
  cube(b.frame, 0.12, 0.05, 0.05, hook[0], hook[1], hook[2]);
  rod(b.strap, [hook[0] - 0.08, hook[1] - 0.32, hook[2] + 0.04], [REF.at[0] + 0.15, 0.5, REF.at[2] - 0.1], 0.02, 6);
  // The perforated lamp high on the forward face over it, leaning out to light it, in a housing.
  const [lx0, lx1, ly0, ly1] = [0.82, 1.52, 1.84, 2.16];
  const lean = 0.14;
  const lampFace = [[lx1, ly0, A1 - 0.03 - lean], [lx0, ly0, A1 - 0.03 - lean], [lx0, ly1, A1 - 0.03], [lx1, ly1, A1 - 0.03]];
  quad(b.perforated, lampFace, [0, 0.6, -1], [[0, 0], [3, 0], [3, 1.4], [0, 1.4]]);
  for (const x of [lx0 - 0.02, lx1 + 0.02]) quad(b.charcoal, [[x, ly0 - 0.02, A1 - 0.03 - lean - 0.02], [x, ly0 - 0.02, A1], [x, ly1 + 0.02, A1], [x, ly1 + 0.02, A1 - 0.02]], [x < 1 ? -1 : 1, 0, 0]);
  cube(b.charcoal, lx1 - lx0 + 0.06, 0.03, lean + 0.05, (lx0 + lx1) / 2, ly0 - 0.03, A1 - (lean + 0.05) / 2);
}

// Cables hanging slack from the roof over the refresher and in the starboard forward corner, and a
// shallow wall cabinet high over the nook, with its latches and vents (frame 35).
function clutter(b) {
  const drops = [[1.35, 4.65, 1.55, -0.06], [1.48, 4.4, 1.4, 0.04], [1.25, 4.85, 1.7, -0.05], [-1.4, 5.0, 1.6, 0.05]];
  for (const [x, z, low, swing] of drops) {
    const pts = [[x, ROOF, z], [x + swing * 0.5, (ROOF + low) / 2 + 0.05, z - 0.06], [x + swing, low, z - 0.02], [x + swing * 0.6, low + 0.15, z + 0.05]];
    for (let i = 0; i < pts.length - 1; i += 1) rod(b.hose, pts[i], pts[i + 1], 0.016, 5);
  }
  const [cz0, cz1] = [ALCOVE.nookFrom + 0.05, ALCOVE.nookTo - 0.05];
  const deep = 0.11;                                // shallow: the nook is stood in under it
  const cx = -wallAt((cz0 + cz1) / 2, 1.6, -1) + deep / 2;
  const face = cx + deep / 2;
  cube(b.raised, deep, 0.55, cz1 - cz0, cx, 1.78, (cz0 + cz1) / 2, ['-u']);
  for (const z of [cz0 + 0.02, (cz0 + cz1) / 2, cz1 - 0.02]) cube(b.rib, 0.02, 0.57, 0.025, face + 0.005, 1.78, z, ['-u']);
  for (const z of [(cz0 * 3 + cz1) / 4, (cz0 + cz1 * 3) / 4]) {
    cube(b.chrome, 0.02, 0.06, 0.03, face + 0.01, 1.92, z, ['-u']);
    cube(b.grille, 0.012, 0.16, 0.3, face + 0.006, 1.68, z, ['-u']);
  }
}

///////////////
// The side hatch
///////////////

// The hatch from inside: the heavy frame round the octagon on the panel, bolted, the reveal out to
// the hull's hatch with its sill plate striped, and the lever's box beside it.
function hatchFrame(b) {
  band(b.frame, OCT, PX, -1, 0.12, 0.09);
  const centre = [(H0 + H1) / 2, HT / 2];
  for (let i = 0; i < OCT.length; i += 1) {
    const [a, c] = [OCT[i], OCT[(i + 1) % OCT.length]];
    const mid = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
    const into = a[1] <= 0 && c[1] <= 0 ? b.hazard : b.frame;
    quad(into, [[PX, a[1], a[0]], [HATCH.x, a[1], a[0]], [HATCH.x, c[1], c[0]], [PX, c[1], c[0]]], [0, centre[1] - mid[1], centre[0] - mid[0]], [[0, 0], [1.5, 0], [1.5, 1], [0, 1]]);
  }
  for (const [z, y] of OCT) {
    if (y <= 0) continue;
    const out = unit([0, y - centre[1], z - centre[0]]);
    cube(b.chrome, 0.02, 0.035, 0.035, PX - 0.1, y + out[1] * 0.06, z + out[2] * 0.06);
  }
  const [lx, ly, lz] = LEVER;
  cube(b.charcoal, PX - lx + 0.04, 0.46, 0.24, (PX + lx) / 2 - 0.02, ly + 0.03, lz, ['+u']);
  cube(b.plate, 0.006, 0.4, 0.2, lx - 0.043, ly + 0.03, lz);
  cube(b.hazard, 0.006, 0.05, 0.2, lx - 0.047, ly - 0.15, lz);
  cube(b.rib, 0.012, 0.3, 0.025, lx - 0.05, ly - 0.0, lz - 0.065);
}

// The hatch's inner door, hinged on the sill at the hull's hatch: an octagon with treads across its
// inner face, which is the ramp's top when it is down; and the opening behind it that shows the
// hangar while it is open.
function hatchDoor(zone, m) {
  const hinge = new THREE.Group();
  hinge.name = 'razorcrest-hatch-door';
  hinge.position.set(HATCH.x, 0, 0);
  zone.add(hinge);
  const b = { plate: bin(), tread: bin() };
  const leaf = OCT.map(([z, y]) => [z, Math.max(0.01, y)]);
  fan(b.plate, leaf, -0.08, [-1, 0, 0], 0.02);
  fan(b.plate, leaf, -0.02, [1, 0, 0], 0.02);
  for (let k = 0; k < 6; k += 1) {
    const y = 0.25 + k * 0.3;
    const cut = y < HC ? HC - y : y > HT - HC ? y - (HT - HC) : 0;
    cube(b.tread, 0.025, 0.04, H1 - H0 - 0.16 - 2 * cut, -0.095, y, (H0 + H1) / 2);
  }
  cube(b.tread, 0.04, 0.3, 0.06, -0.11, 1.05, H1 - 0.22);
  mesh(hinge, b.plate, m.raised, 'razorcrest-hatch-leaf');
  mesh(hinge, b.tread, m.frame, 'razorcrest-hatch-treads');
  const glass = bin();
  fan(glass, OCT, HATCH.x - 0.005, [-1, 0, 0]);
  const opening = mesh(zone, glass, basic('#7F8A92', { side: THREE.DoubleSide }), 'razorcrest-hatch-window');
  opening.userData.outside = 'window';
  opening.visible = false;
  return { hinge, window: opening };
}

// The lever beside the hatch: a handle on a pivot, up while the hatch is shut, swung down to open
// it, and the lamp over it: red shut, amber blinking while it moves, green open.
function hatchLever(zone, m) {
  const [lx, ly, lz] = LEVER;
  const pivot = new THREE.Group();
  pivot.position.set(lx - 0.05, ly, lz);
  zone.add(pivot);
  const b = { arm: bin(), grip: bin() };
  rod(b.arm, [-0.02, 0, 0], [-0.02, 0.2, 0], 0.016, 6);
  cube(b.arm, 0.05, 0.06, 0.06, 0, 0, 0);
  rod(b.grip, [-0.02, 0.19, 0], [-0.11, 0.2, 0], 0.026, 8);
  mesh(pivot, b.arm, m.chrome, 'razorcrest-hatch-lever-arm');
  mesh(pivot, b.grip, m.redCase, 'razorcrest-hatch-lever-grip');
  hitBox(zone, 'razorcrest-hatch-lever', 0.18, 0.5, 0.3, lx - 0.08, ly + 0.02, lz);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.06), m.signal);
  lamp.position.set(lx - 0.048, ly + 0.2, lz + 0.06);
  zone.add(lamp);
  return { pivot };
}

///////////////
// The corridor
///////////////

// The corridor's shell: deck, upright walls, the forward wall, the roof with the ladder's well cut
// in it and its lining up to the cockpit's floor, the aft face round the frame from the alcove;
// louvred panels low on its walls, ribs, conduits along the roof's edges (frames 42, 44).
function corridorShell(b) {
  const span = C1 - C0;
  const mz = (C0 + C1) / 2;
  quad(b.deck, [[-CW, 0, C0], [CW, 0, C0], [CW, 0, C1], [-CW, 0, C1]], [0, 1, 0]);
  quad(b.worn, [[-0.4, 0.002, C0], [0.4, 0.002, C0], [0.4, 0.002, C1], [-0.4, 0.002, C1]], [0, 1, 0]);
  for (const side of [-1, 1]) quad(b.olive, [[side * CW, 0, C0], [side * CW, 0, C1], [side * CW, CROOF, C1], [side * CW, CROOF, C0]], [-side, 0, 0]);
  quad(b.olive, [[-CW, 0, C1], [CW, 0, C1], [CW, CROOF, C1], [-CW, CROOF, C1]], [0, 0, -1]);
  // The roof, round the well, and the well's lining up to the cockpit's floor, rimmed below.
  const roof = (x0, x1, z0, z1) => quad(b.olive, [[x0, CROOF, z0], [x1, CROOF, z0], [x1, CROOF, z1], [x0, CROOF, z1]], [0, -1, 0]);
  roof(-CW, CW, C0, WELL.z0);
  roof(-CW, -WELL.x, WELL.z0, WELL.z1);
  roof(WELL.x, CW, WELL.z0, WELL.z1);
  roof(-CW, CW, WELL.z1, C1);
  const top = COCKPIT.floor - 0.015;
  for (const side of [-1, 1]) quad(b.frame, [[side * WELL.x, CROOF, WELL.z0], [side * WELL.x, CROOF, WELL.z1], [side * WELL.x, top, WELL.z1], [side * WELL.x, top, WELL.z0]], [-side, 0, 0]);
  quad(b.frame, [[-WELL.x, CROOF, WELL.z0], [WELL.x, CROOF, WELL.z0], [WELL.x, top, WELL.z0], [-WELL.x, top, WELL.z0]], [0, 0, 1]);
  quad(b.frame, [[-WELL.x, CROOF, WELL.z1], [WELL.x, CROOF, WELL.z1], [WELL.x, top, WELL.z1], [-WELL.x, top, WELL.z1]], [0, 0, -1]);
  for (const side of [-1, 1]) cube(b.rim, 0.06, 0.06, WELL.z1 - WELL.z0 + 0.12, side * (WELL.x + 0.03), CROOF - 0.03, (WELL.z0 + WELL.z1) / 2, ['+v']);
  for (const z of [WELL.z0 - 0.03, WELL.z1 + 0.03]) cube(b.rim, 2 * WELL.x + 0.12, 0.06, 0.06, 0, CROOF - 0.03, z, ['+v']);
  // The aft face, round the frame from the alcove, the corners behind its chamfers filled.
  const face = (cs) => quad(b.olive, cs.map(([x, y]) => [x, y, C0 + 0.001]), [0, 0, 1]);
  for (const side of [-1, 1]) {
    face([[side * DOOR.half, 0], [side * CW, 0], [side * CW, CROOF], [side * DOOR.half, CROOF]]);
    face([[side * DOOR.half, DOOR.knee], [side * DOOR.half, DOOR.high], [side * (DOOR.half - 0.25), DOOR.high], [side * (DOOR.half - 0.25), DOOR.high]]);
  }
  face([[-DOOR.half, DOOR.high], [DOOR.half, DOOR.high], [DOOR.half, CROOF], [-DOOR.half, CROOF]]);
  // Louvred panels low on both walls, between ribs; a rail over them; conduits and a cable along
  // the roof's edges.
  for (const side of [-1, 1]) {
    for (const [z0, z1] of [[C0 + 0.25, 6.3], [6.45, side > 0 ? BOX.at[2] - BOX.size[0] / 2 - 0.1 : 7.7]]) {
      const x = side * (CW - 0.006);
      quad(b.louvre, [[x, 0.12, z0], [x, 0.12, z1], [x, 1.0, z1], [x, 1.0, z0]], [-side, 0, 0]);
    }
    for (const z of [C0 + 0.18, 6.38, 7.78]) cube(b.rib, 0.06, CROOF, 0.08, side * (CW - 0.03), CROOF / 2, z, [side > 0 ? '+u' : '-u']);
    cube(b.rib, 0.03, 0.05, span, side * (CW - 0.015), 1.04, mz);
    rod(b.pipe, [side * (CW - 0.07), CROOF - 0.07, C0 + 0.05], [side * (CW - 0.07), CROOF - 0.07, C1 - 0.05], 0.022, 6);
    rod(b.hose, [side * (CW - 0.12), CROOF - 0.05, C0 + 0.05], [side * (CW - 0.12), CROOF - 0.05, WELL.z0 - 0.1], 0.012, 5);
  }
  cube(b.rib, 2 * CW, 0.06, 0.08, 0, CROOF - 0.03, 6.38, ['+v']);
}

// The corridor's lamps: a white strip across the roof midway, a perforated one on the roof near the
// far end, and the three oval lamps high on the forward wall behind the ladder (frame 42).
function corridorLamps(b) {
  cube(b.charcoal, 0.9, 0.04, 0.12, 0, CROOF - 0.02, 5.85, ['+v']);
  cube(b.strip, 0.8, 0.012, 0.05, 0, CROOF - 0.045, 5.85);
  cube(b.charcoal, 1.3, 0.04, 0.42, 0, CROOF - 0.02, 6.88, ['+v']);
  quad(b.perforated, [[-0.6, CROOF - 0.042, 6.7], [0.6, CROOF - 0.042, 6.7], [0.6, CROOF - 0.042, 7.06], [-0.6, CROOF - 0.042, 7.06]], [0, -1, 0], [[0, 0], [5, 0], [5, 1.5], [0, 1.5]]);
  for (const x of [-0.5, 0, 0.5]) {
    const ring = [];
    const lens = [];
    for (let k = 0; k < 14; k += 1) {
      const a = (k / 14) * Math.PI * 2;
      ring.push([x + Math.cos(a) * 0.15, 1.82 + Math.sin(a) * 0.075]);
      lens.push([x + Math.cos(a) * 0.12, 1.82 + Math.sin(a) * 0.055]);
    }
    for (let k = 0; k < 14; k += 1) {
      const j = (k + 1) % 14;
      quad(b.rim, [[ring[k][0], ring[k][1], C1 - 0.01], [ring[j][0], ring[j][1], C1 - 0.01], [lens[j][0], lens[j][1], C1 - 0.02], [lens[k][0], lens[k][1], C1 - 0.02]], [0, 0, -1]);
      quad(b.lens, [[lens[k][0], lens[k][1], C1 - 0.02], [lens[j][0], lens[j][1], C1 - 0.02], [x, 1.82, C1 - 0.022], [x, 1.82, C1 - 0.022]], [0, 0, -1]);
    }
  }
}

// The ladder in the corridor: two dark rails from the deck up through the well to the cockpit's
// floor, the rungs between them, brackets to the forward wall, and a scuffed plate at its foot
// (frame 42). Its head, the grips over the well, is the cockpit's.
function ladder(b) {
  const z = LADDER.z;
  const r = LADDER.rail;
  const top = COCKPIT.floor - 0.03;
  for (const side of [-1, 1]) {
    rod(b.rim, [side * r, 0, z], [side * r, top, z], 0.024, 8);
    for (const y of [0.45, 1.45]) cube(b.frame, 0.05, 0.05, C1 - z, side * r, y, (z + C1) / 2);
    cube(b.frame, 0.09, 0.03, 0.12, side * r, 0.015, z);
  }
  for (let y = 0.3; y < top - 0.1; y += 0.3) rod(b.rung, [-r, y, z], [r, y, z], 0.017, 6);
  quad(b.rib, [[-0.4, 0.003, z - 0.45], [0.4, 0.003, z - 0.45], [0.4, 0.003, z + 0.08], [-0.4, 0.003, z + 0.08]], [0, 1, 0]);
}

// The control box on the port wall by the ladder: its body and hood, the session list on its face,
// two columns of white lamps beside it and a vent under them, and a red tell-tale on top that blinks
// while a session waits on the owner (frame 42).
function controlBox(zone, b, m) {
  const [bx, by, bz] = BOX.at;
  const [wide, tall] = BOX.size;
  const deep = CW - bx;
  cube(b.charcoal, deep, tall, wide, bx + deep / 2, by, bz, ['+u']);
  cube(b.frame, deep + 0.05, 0.03, wide + 0.04, bx + deep / 2 - 0.025, by + tall / 2 + 0.015, bz);
  for (const s of [-1, 1]) cube(b.frame, deep + 0.04, tall, 0.02, bx + deep / 2 - 0.02, by, bz + s * (wide / 2 + 0.01));
  for (let row = 0; row < 4; row += 1) {
    for (const dz of [0.135, 0.165]) cube(b.white, 0.006, 0.022, 0.022, bx - 0.003, by + 0.12 - row * 0.06, bz + dz);
  }
  cube(b.grille, 0.006, 0.1, 0.07, bx - 0.003, by - 0.17, bz + 0.15);
  const canvas = document.createElement('canvas');
  canvas.width = 300;
  canvas.height = 408;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.38), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  screen.position.set(bx - 0.004, by, bz - 0.045);
  screen.rotation.y = -Math.PI / 2;
  screen.name = 'razorcrest-ladder-box';
  zone.add(screen);
  const tell = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.012, 0.04), m.tell);
  tell.position.set(bx + 0.03, by + tall / 2 + 0.036, bz + 0.12);
  zone.add(tell);
  return screen;
}

///////////////
// Build
///////////////

export function build({ zones }) {
  const zone = zones.hold;
  const s = surfaces();
  const holes = canvasTex(128, 128, perforated);
  holes.wrapS = holes.wrapT = THREE.RepeatWrapping;
  const m = {
    ...s,
    blanket: painted(stripes, [64, 128], { rough: 0.95, metal: 0 }),
    perforated: new THREE.MeshBasicMaterial({ map: holes, toneMapped: false }),
    webbing: painted(webbing, [32, 64], { rough: 0.95, metal: 0, bump: 0.02 }),
    sling: painted(webbing, [32, 64], { color: '#76685F', rough: 0.95, metal: 0 }),
    lamp: s.whiteStrip.clone(),
    signal: new THREE.MeshBasicMaterial({ color: RED.clone(), toneMapped: false }),
    tell: new THREE.MeshBasicMaterial({ color: DIM.clone(), toneMapped: false }),
  };
  const names = ['deck', 'worn', 'olive', 'louvre', 'frame', 'rib', 'rim', 'raised', 'charcoal', 'chrome', 'pipe', 'quilt', 'cover', 'blanket', 'strap', 'bowl', 'grille', 'hazard', 'perforated', 'lens', 'strip', 'white', 'rung', 'hose', 'plate'];
  const material = { strap: s.strapping, strip: s.whiteStrip, white: s.whiteKey, rung: s.rim, hose: s.pipe, plate: s.lockerLit, bowl: s.lockerLit };
  // The alcove, and the corridor, each in heaps of its own.
  const alcove = Object.fromEntries(names.map((name) => [name, bin()]));
  const lampBars = bin();
  alcoveShell(alcove);
  berth(alcove);
  hammockFittings(alcove, lampBars);
  refresher(alcove);
  clutter(alcove);
  hatchFrame(alcove);
  const corridor = Object.fromEntries(names.map((name) => [name, bin()]));
  corridorShell(corridor);
  corridorLamps(corridor);
  ladder(corridor);
  const screen = controlBox(zone, corridor, m);
  for (const [room, bins] of [['alcove', alcove], ['corridor', corridor]]) {
    for (const name of names) mesh(zone, bins[name], material[name] ?? m[name], `razorcrest-${room}-${name}`);
  }
  mesh(zone, lampBars, m.lamp, 'razorcrest-bunk-lamp-bars');
  // What is pointed at: the berth, its lamps, the ladder.
  hitBox(zone, 'razorcrest-bunk-berth', BERTH.x[1] - BERTH.x[0] - 0.05, 0.14, BERTH.to - BERTH.from - 0.1, (BERTH.x[0] + BERTH.x[1]) / 2, BERTH.top - 0.05, (BERTH.from + BERTH.to) / 2);
  hitBox(zone, 'razorcrest-bunk-lamp', 0.7, 0.1, HAM.to - HAM.from + 0.2, HAM.x, ROOF - 0.05, (HAM.from + HAM.to) / 2);
  const foot = new THREE.Group();
  foot.name = 'razorcrest-ladder';
  foot.position.set(0, 0, LADDER.z);
  zone.add(foot);
  hitBox(foot, '', 2 * LADDER.rail + 0.16, 1.9, 0.3, 0, 1.05, -0.04);
  const hung = hammock(zone, m);
  const door = hatchDoor(zone, m);
  const lever = hatchLever(zone, m);
  // The lights: one in the alcove, between the berth's lamps and the refresher's, and one at the
  // corridor's far end.
  const [a, c] = FIT.alcoveLamps;
  const light = new THREE.PointLight(LAMPS.strip, LIGHT.alcove, 5.5, 1.5);
  light.position.set((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2);
  zone.add(light);
  const far = new THREE.PointLight(LAMPS.strip, LIGHT.corridor, 4.5, 1.5);
  far.position.set(0, 1.85, C1 - 0.4);
  zone.add(far);
  return { m, light, hung, door, lever, screen, drawn: null, last: null, want: false, sealed: false, raw: 0, hatch: 0, lit: true, clicks: { hatch: 0, lamp: 0 } };
}

///////////////
// Controls, and every frame aboard
///////////////

const sealed = (drive) => drive?.outside === 'orbit' || (drive?.flight ?? 0) > 0;

export const controls = [
  {
    id: 'bunk-berth', part: 'razorcrest-bunk-berth', kind: 'seat', act: 'sit', label: 'Berth: sit on its edge',
    seat: { eye: [-1.0, 1.12, 3.05], look: [2.0, 1.0, 2.65], stand: [-0.72, 0, 3.05] },
  },
  {
    id: 'bunk-lamp', part: 'razorcrest-bunk-lamp', kind: 'switch', label: 'Strip lamps over the berth: on or off', seconds: 0.2,
    tip: (own) => (own && !own.lit ? 'Strip lamps over the berth: turn them up' : 'Strip lamps over the berth: turn them down'),
    move: (p, own, state) => {
      if (!own?.light || state.count === own.clicks.lamp) return;
      own.clicks.lamp = state.count;
      own.lit = !own.lit;
      own.m.lamp.color.copy(own.lit ? STRIP_ON : STRIP_OFF);
      own.light.intensity = LIGHT.alcove * (own.lit ? 1 : LOW);
    },
  },
  {
    id: 'alcove-hatch', part: 'razorcrest-hatch-lever', kind: 'lever', label: 'Side hatch: open it', seconds: 0.4,
    tip: (own) => (own?.sealed ? 'Side hatch: sealed in flight' : own?.want ? 'Side hatch: shut it' : 'Side hatch: open it'),
    move: (p, own, state) => {
      if (!own?.door || state.count === own.clicks.hatch) return;
      own.clicks.hatch = state.count;
      if (!own.sealed) own.want = !own.want;
    },
  },
  { id: 'corridor-bounties', part: 'razorcrest-ladder-box', kind: 'screen', act: 'sessions', label: 'Bounties: the sessions aboard', seconds: 0.4 },
  {
    id: 'hold-ladder-up', part: 'razorcrest-ladder', kind: 'ladder', act: 'go', label: 'Ladder: climb up to the cockpit',
    to: { at: LADDER.head, facing: Math.PI, seconds: 2.8, how: 'climb', from: [0, 1.3, LADDER.well.at[1]] },
  },
];

// Every frame: the hatch swings toward where its lever has it, held shut in flight and in orbit,
// the lever and its lamp following; the opening shows the hangar while it is open; the control
// box's list is redrawn when the sessions change and its tell-tale blinks while one waits on the
// owner; the hammock sways a little as the ship shakes.
export function idle(t, own, drive = {}) {
  if (!own?.door) return;
  const dt = own.last === null ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  own.sealed = sealed(drive);
  if (own.sealed) own.want = false;
  own.raw = own.want ? Math.min(1, own.raw + dt / OPEN_S) : Math.max(0, own.raw - dt / OPEN_S);
  if (own.sealed && (drive.flight ?? 0) > 0.5) own.raw = 0;
  own.hatch = ease(own.raw);
  own.door.hinge.rotation.z = -SWING * own.hatch;
  own.door.window.visible = own.hatch > 0.01;
  own.lever.pivot.rotation.x = -Math.PI * 0.75 * own.hatch;
  let colour = own.raw >= 1 ? GREEN : own.raw > 0 ? AMBER : RED;
  if (own.raw > 0 && own.raw < 1 && !blink(t, true)) colour = DIM;
  own.m.signal.color.copy(colour);
  own.m.tell.color.copy(blink(t, drive.cloister) ? RED : DIM);
  const key = sessionKey(drive);
  if (key !== own.drawn) {
    own.drawn = key;
    const map = own.screen.material.map;
    const canvas = map?.image;
    if (canvas?.getContext) {
      sessionList(canvas.getContext('2d'), canvas.width, canvas.height, drive, 'BOUNTIES');
      map.needsUpdate = true;
    }
  }
  own.hung.rotation.z = 0.05 * (drive.shake ?? 0) * Math.sin(t * 6.1);
}
