// The Tug's cab, from inside: a working craft's glazed box, as the crawler's cab and a tug's
// wheelhouse have it (frames 20, 25-29), with a spacecraft arm station at its inboard side (30, 31).
// The owner walks in through the door in the inboard wall, flies the ship from the helm seat behind
// the panel under the windscreen and works the grapple arm from the station along the inboard wall;
// the arm itself is grapple.js's, on the hull, and follows `own.arm` (see ARM in plan.js and pose()
// in grapple.js).
//
// What is here, from the windscreen back:
// - The panel under the windscreen: a sloping grey face with the TG-16 plate, the FORGE heat dial
//   and the RPM dial, the GRAPPLE readout reading CLAMP SAFE, a row of labelled readouts, banks of
//   toggles, the rotary switch, the red stop button and the recall button, the comms screen that
//   lists the sessions in the middle, the throttle quadrant with its three levers at the pilot's
//   right hand, the compass and the warning lamp on its coaming, the docking display on its
//   pedestal at its inboard end showing the arm camera; under it the kneehole and footrest.
// - Overhead: the round repeater dials hung over the windscreen (27, 28), the breaker panel
//   (FLOOD, WINCH, PUMPS, COMMS) above the seat and the lamp strip along the ceiling (30).
// - The helm seat on its pedestal: a shaped cushion and back, the headrest in the trim colour,
//   armrests with their controls (28), a footrest ring.
// - The grapple station along the inboard wall: the translation controller in its square gate,
//   the grapple lever with its red knob and its three lamps (stow, reach, feed), the rotational
//   hand controller (a pistol grip), readouts for the arm.
// - The back: lockers with the first-aid box on them, the switchboard, the clock over the doorway
//   to the mess, the fire bottle by the door, the winch brake console forward of the door with its
//   red handwheel, a checklist card on a clip by the helm.
// - The shell from inside: walls lined in riveted panels, the ceiling falling aft, every window
//   in a rounded aluminium frame over a rubber reveal, the mullions, the chin well, the chequer
//   floor with a rubber mat at the helm, the doorway to the mess framed with a raised sill.
//
// The painted faces of the fittings share one sheet (the panel, the placards, the dials) and the
// glowing readouts another, and everything that does not move is gathered by material, so the
// whole cab draws in a few dozen calls. Everything is in the hull's coordinates (plan.js).
import { THREE, std, basic, box, cyl, ball, glow, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { between } from '../stock.js';
import { relief, roundedBox, wear } from '../../../storyboard/shipkit.js';
import { PAL, FACE, ACCENT, chequer, stencil, bar, tube, plate, lamp, pane, gather, compact } from './kit.js';
import { CAB_AREA, CAB, HELM, STATUS, WINDOWS, LEVEL, ARM, DOOR, BULKHEAD, DOORWAYS as PLANNED, cabCeiling } from './plan.js';

export const AREAS = [CAB_AREA];
export const DOORWAYS = [];

const TAU = Math.PI * 2;
const POSES = Object.keys(ARM.poses);               // stow, reach, feed: the grapple lever steps through them

///////////////
// Measurements
///////////////

// The inside faces of the shell: the side walls, the back bulkhead and the front at the sill.
const FLOOR = LEVEL.upper;
const IN = { x0: CAB.x0 + CAB.wall, x1: CAB.x1 - CAB.wall, back: BULKHEAD.cab + BULKHEAD.thick / 2, front: CAB.z1 - CAB.wall };
const CHIN = CAB.chin - CAB.z1;                     // how far the chin's foot stands out past the sill
// The inside of the cab's front at height y: the raked chin below the sill, the windscreen leaning
// out above it.
const frontAt = (y) => (y < CAB.sill ? IN.front + (CHIN * (CAB.sill - y)) / (CAB.sill - FLOOR) : IN.front + (CAB.rake * (y - CAB.sill)) / (CAB.head - CAB.sill));
const TOP = frontAt(cabCeiling(CAB.z1 + CAB.rake)); // z where the front meets the ceiling
const MESS = PLANNED.find((d) => d.id === 'cab-mess');

// The panel under the windscreen, from the plan's block for it: a face sloping up toward the glass
// through the comms screen (STATUS), from the kneehole's top edge to the coaming under the sill.
// Places on it are (u, v) in metres: u from its inboard (pilot's left) end, v down from its top.
const [PANEL, STATION] = CAB_AREA.blocks.slice(-2);
const SLOPE = (35 * Math.PI) / 180;
const DESK = { x0: -4.0, x1: IN.x1, z0: PANEL.at[1] - PANEL.half[1], z1: 10.62 };
const deskY = (z) => STATUS[1] + (z - STATUS[2]) * Math.tan(SLOPE);
DESK.wide = DESK.x1 - DESK.x0;
DESK.long = (DESK.z1 - DESK.z0) / Math.cos(SLOPE);
DESK.top = deskY(DESK.z1);
DESK.low = deskY(DESK.z0);
const onDesk = (u, v, lift = 0) => [DESK.x1 - u, DESK.top - v * Math.sin(SLOPE) + lift * Math.cos(SLOPE), DESK.z1 - v * Math.cos(SLOPE) - lift * Math.sin(SLOPE)];
const DESK_RIGHT = [-1, 0, 0];
const DESK_UP = [0, Math.sin(SLOPE), Math.cos(SLOPE)];
const KNEE = { x0: -3.82, x1: -3.18, top: 5.86, back: 10.42 };

// What stands where on the panel's face.
const LAY = {
  dock: [0.1, 0.14, 0.38, 0.34],                    // the docking display's foot
  forge: { at: [0.53, 0.14], r: 0.072 },
  rpm: { at: [0.75, 0.14], r: 0.072 },
  clamp: [0.44, 0.27, 0.86, 0.37],                  // the GRAPPLE readout
  rows: [0.92, 0.05, 1.11, 0.43],                   // three labelled readouts
  plate: [1.18, 0.025, 1.52, 0.105],                // the TG-16 plate over the screen
  toggles: { at: [0.08, 0.42], step: [0.09, 0.13], n: [3, 2] },
  rotary: [0.47, 0.55],
  stop: [0.67, 0.55],
  recall: [0.88, 0.55],
  under: { from: 1.2, to: 1.5, v: 0.57, n: 5 },     // toggles under the comms screen
  screen: { u: DESK.x1 - STATUS[0], v: (DESK.z1 - STATUS[2]) / Math.cos(SLOPE), w: 0.42, h: 0.28 },
  quadrant: 1.6,                                    // the throttle quadrant from here to the end
};

// The grapple station along the inboard wall, from the plan's block: a waist-high bench whose top
// slopes up to the wall under the inboard windows. Places on its top are (u, v): u forward along
// it from its aft end (the operator's left, facing the wall), v down the slope from the wall.
const BENCH = { x0: STATION.at[0] - STATION.half[0], x1: IN.x1, z0: STATION.at[1] - STATION.half[1], z1: DESK.z0 - 0.02, low: 6.02, high: 6.3 };
BENCH.tilt = Math.atan2(BENCH.high - BENCH.low, BENCH.x1 - BENCH.x0);
BENCH.long = (BENCH.x1 - BENCH.x0) / Math.cos(BENCH.tilt);
const benchUp = (b) => [Math.cos(b.tilt), Math.sin(b.tilt), 0];

// The winch brake console, forward of the door under the first inboard window, shaped as the bench.
const BRAKE = { x0: -2.42, x1: IN.x1, z0: DOOR.z1 + 0.12, z1: DOOR.z1 + 0.66, low: 5.98, high: 6.24 };
BRAKE.tilt = Math.atan2(BRAKE.high - BRAKE.low, BRAKE.x1 - BRAKE.x0);
BRAKE.long = (BRAKE.x1 - BRAKE.x0) / Math.cos(BRAKE.tilt);

// The overhead: the breaker panel over the seat, its face tilted to look down and aft at the
// pilot, running forward into the hood of repeater dials hung over the windscreen.
const OVER = { x0: -3.9, x1: -3.2, z0: 9.8, z1: 10.58, aft: 8.38, fore: 8.24 };
const HOOD = { x0: -4.6, x1: -3.1, z: 10.6, low: 8.22, deep: 0.18 };
const SEAT = { x: HELM.at[0], z: HELM.at[2] - 0.05, pan: 5.8, cushion: 5.88 };

///////////////
// Colours
///////////////

const C = {
  lining: '#B9BFC6',                                // the wall panels: light grey, as the crawler's cab
  seam: '#878E97',
  ceiling: '#CDD2D7',
  frame: '#A9B1BA',                                 // aluminium window frames
  seal: '#1C1E21',                                  // rubber reveals and seals
  face: '#6C7682',                                  // painted panel faces
  ink: '#EEF1F4',                                   // engraved labels on the grey
  leather: '#1F2125',
  steel: '#C4CAD1',
  floor: '#7A8088',
  mat: '#222528',
  locker: '#8F97A1',
  green: '#1E7A43',
};
const PHOSPHOR = '#7CFFB0';
const HUE = { blocked: '#FF6A4A', done: '#7DFFB0', unknown: PAL.amber, working: '#8CD2FF', idle: '#B4C0CA' };
const WORD = { blocked: 'NEEDS YOU', done: 'DONE', unknown: 'UNKNOWN', working: 'WORKING', idle: 'IDLE' };
const PHASE = { docked: 'ON BERTH', lift: 'LIFTING', jump: 'BURN', vortex: 'BURN', drop: 'ARRIVING', orbit: 'ON STATION', land: 'LANDING' };

///////////////
// Shapes
///////////////

// The outline round convex corners [x, y], each turned to a radius of r: points with the way each
// looks out, so the outline can be drawn in from its size and lit smoothly round its corners.
function outlineOf(corners, r, curve = 3) {
  const area = corners.reduce((sum, [x, y], i) => {
    const [nx, ny] = corners[(i + 1) % corners.length];
    return sum + x * ny - nx * y;
  }, 0);
  const round = area < 0 ? corners.slice().reverse() : corners;
  const line = [];
  round.forEach((c, i) => {
    const [a, b] = [round[(i + round.length - 1) % round.length], round[(i + 1) % round.length]];
    const [n0, n1] = [[a, c], [c, b]].map(([p, q]) => {
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      return [(q[1] - p[1]) / long, (p[0] - q[0]) / long];
    });
    const dot = n0[0] * n1[0] + n0[1] * n1[1];
    const from = Math.atan2(n0[1], n0[0]);
    const turn = Math.acos(Math.max(-1, Math.min(1, dot)));
    const steps = Math.max(1, Math.ceil((curve * turn) / (Math.PI / 2)));
    const middle = c.map((v, k) => v - ((n0[k] + n1[k]) / (1 + dot)) * r);
    for (let k = 0; k <= steps; k += 1) {
      const n = [Math.cos(from + (turn * k) / steps), Math.sin(from + (turn * k) / steps)];
      line.push({ n, p: [middle[0] + n[0] * r, middle[1] + n[1] * r] });
    }
  });
  return line;
}

// Triangles from rows of { p, n } points, one row joined to the next and each closed on itself;
// faces of no size are left out.
function skin(rows) {
  const position = [];
  const normal = [];
  const add = (...ends) => {
    const [a, b, c] = ends.map(({ p }) => new THREE.Vector3(...p));
    if (b.sub(a).cross(c.sub(a)).lengthSq() < 1e-14) return;
    for (const { p, n } of ends) {
      position.push(...p);
      normal.push(...n);
    }
  };
  for (let j = 0; j < rows.length - 1; j += 1) {
    const [low, high] = [rows[j], rows[j + 1]];
    for (let i = 0; i < low.length; i += 1) {
      const k = (i + 1) % low.length;
      add(low[i], low[k], high[k]);
      add(low[i], high[k], high[i]);
    }
  }
  return { position, normal, add };
}
function shaped({ position, normal }, uv) {
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(uv(position), 2));
}

// A moulded part: an outline standing from z0 to z1, its corners turned to `r` and the edges of its
// face to `ease` (of its back too, where that shows), all inside its size. Its uv runs 0 to 1
// across the outline, so a painted face lies on it as on a flat card.
function moulded(corners, z0, z1, { r = 0.012, ease = 0.005, curve = 3, turns = 2, back = false } = {}) {
  const line = outlineOf(corners, Math.max(r, ease), curve);
  const row = (inset, z, a) => line.map(({ p, n }) => ({ p: [p[0] - n[0] * inset, p[1] - n[1] * inset, z], n: [n[0] * Math.cos(a), n[1] * Math.cos(a), Math.sin(a)] }));
  const edge = Array.from({ length: turns + 1 }, (_, i) => (Math.PI / 2) * (i / turns));
  const front = edge.map((a) => row(ease * (1 - Math.cos(a)), z1 - ease + ease * Math.sin(a), a));
  const rear = back ? edge.slice().reverse().map((a) => row(ease * (1 - Math.cos(a)), z0 + ease - ease * Math.sin(a), -a)) : [row(0, z0, 0)];
  const made = skin([...rear, ...front]);
  for (const [end, on] of [[front[front.length - 1], true], [rear[0], back]]) {
    if (on) for (let i = 1; i < end.length - 1; i += 1) made.add(...(end[0].n[2] > 0 ? [end[0], end[i], end[i + 1]] : [end[0], end[i + 1], end[i]]));
  }
  const [xs, ys] = [0, 1].map((k) => corners.map((c) => c[k]));
  const [x, y, w, h] = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
  return shaped(made, (at) => Array.from({ length: at.length / 3 }, (_, i) => [(at[i * 3] - x) / w, (at[i * 3 + 1] - y) / h]).flat());
}
const oblong = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];

// A round knob or button from z 0 out to h, its rim turned to `ease`.
const knob = (r, h, ease = Math.min(r, h) * 0.35, curve = 4) => moulded(oblong(r * 2, r * 2), 0, h, { r, ease, curve });

// A frame: a rounded ring round a w by h opening, `rim` wide, `deep` thick, from z 0 out, its
// edges turned inside and out.
function ringGeometry(w, h, rim, r, deep, curve = 3) {
  const ease = Math.min(rim * 0.32, deep * 0.6);
  const turn = [0, 1, 2].map((i) => (Math.PI / 4) * i);
  const section = [
    [rim, 0, 0],
    ...turn.map((a) => [rim - ease + ease * Math.cos(a), deep - ease + ease * Math.sin(a), a]),
    ...turn.map((a) => [ease - ease * Math.sin(a), deep - ease + ease * Math.cos(a), Math.PI / 2 + a]),
    [0, 0, Math.PI],
  ];
  const line = outlineOf(oblong(w, h), r, curve);
  const rows = section.map(([out, z, a]) => line.map(({ p, n }) => ({ p: [p[0] + n[0] * out, p[1] + n[1] * out, z], n: [n[0] * Math.cos(a), n[1] * Math.cos(a), Math.sin(a)] })));
  return shaped(skin(rows), (at) => Array.from({ length: at.length / 3 }, () => [0, 0]).flat());
}

// An upholstered pad w by h, `deep` thick at its middle, round its middle: stuffed full, its edges
// drawn round to a seam, and drawn in along `seams` (places across it, -1 to 1).
function stuffed(w, h, deep, seams = [], fine = 10) {
  const spread = Array.from({ length: fine + 1 }, (_, i) => Math.sin(((i / fine) * 2 - 1) * (Math.PI / 2)));
  const across = [...new Set([...spread.filter((u) => !seams.some((s) => Math.abs(u - s) < 0.09)), ...seams.flatMap((s) => [s - 0.09, s - 0.03, s, s + 0.03, s + 0.09])])].sort((a, b) => a - b);
  const full = (u) => Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 5));
  const position = [];
  const index = [];
  const row = across.length;
  for (const side of [1, -1]) {
    for (const v of spread) {
      for (const u of across) {
        const sewn = seams.reduce((sum, s) => sum * (1 - 0.3 * Math.exp(-(((u - s) / 0.035) ** 2))), 1);
        position.push((w / 2) * u * (1 - 0.07 * v ** 4), (h / 2) * v * (1 - 0.07 * u ** 4), (side * deep * full(u) * full(v) * sewn) / 2);
      }
    }
    const base = side > 0 ? 0 : row * spread.length;
    for (let j = 0; j < spread.length - 1; j += 1) {
      for (let i = 0; i < row - 1; i += 1) {
        const [a, b, c, d] = [base + j * row + i, base + j * row + i + 1, base + (j + 1) * row + i + 1, base + (j + 1) * row + i];
        index.push(...(side > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // The front and the back meet at the seam round the pad: one normal for both there.
  const normal = geometry.attributes.normal;
  const half = row * spread.length;
  for (let j = 0; j < spread.length; j += 1) {
    for (let i = 0; i < row; i += 1) {
      if (i > 0 && i < row - 1 && j > 0 && j < spread.length - 1) continue;
      const k = j * row + i;
      const n = new THREE.Vector3().fromBufferAttribute(normal, k).add(new THREE.Vector3().fromBufferAttribute(normal, k + half)).normalize();
      if (n.lengthSq() < 0.5) n.set(across[i], spread[j], 0).normalize();
      normal.setXYZ(k, ...n.toArray());
      normal.setXYZ(k + half, ...n.toArray());
    }
  }
  return geometry;
}

// A mesh of a geometry at a place in its parent.
function put(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// A group at `at` whose x runs along `right` and y along `up`, so what is built in it lies on a
// face: x across it, y up it, z out of it.
function mount(parent, right, up, at, lift = 0) {
  const r = new THREE.Vector3(...right).normalize();
  const u = new THREE.Vector3(...up);
  u.sub(r.clone().multiplyScalar(u.dot(r))).normalize();
  const n = r.clone().cross(u);
  const group = new THREE.Group();
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, u, n));
  group.position.set(...at).addScaledVector(n, lift);
  parent.add(group);
  return group;
}

// A painted face as a moulded board: quad's own place and picture, its front `lift` out of the
// quad's plane and its body `deep` behind that.
function board(parent, material, at, right, up, w, h, { part = [0, 1, 0, 1], lift = 0, deep = 0.012, r = 0.014, ease = Math.min(0.005, deep * 0.6), curve = 3 } = {}) {
  const mesh = put(mount(parent, right, up, at, lift), moulded(oblong(w, h), -deep, 0, { r, ease, curve }), material);
  const uv = mesh.geometry.attributes.uv;
  const [s0, s1, t0, t1] = part;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, s0 + uv.getX(i) * (s1 - s0), t0 + uv.getY(i) * (t1 - t0));
  return mesh;
}

// The plates [u0, v0, u1, v1] painted on a face (subPlate), stood up off it: each a board carrying
// its own part of the face's picture. `face` is a mount at the face's top left corner, `item` the
// face's booking on its sheet.
const RAISED = 0.005;
function raise(face, material, paints, item, plates, { lift = RAISED, r = 0.01 } = {}) {
  for (const [u0, v0, u1, v1] of plates) {
    const part = [u0 / item.w, u1 / item.w, 1 - v1 / item.h, 1 - v0 / item.h];
    paints.lay(item, board(face, material, [(u0 + u1) / 2, -(v0 + v1) / 2, 0], [1, 0, 0], [0, 1, 0], u1 - u0, v1 - v0, { part, lift, deep: lift + 0.002, r, ease: lift * 0.7 }));
  }
}

// A moulded bezel round a glowing readout w by h at (x, y) on a face.
const bezel = (face, material, x, y, w, h, z = 0, deep = 0.009) => put(face, ringGeometry(w - 0.004, h - 0.004, 0.008, 0.004, deep, 2), material, x, y, z);

// An indicator lamp on a face: a domed lens in a turned collar.
function indicator(face, mats, material, x, y) {
  put(face, knob(0.015, 0.006, 0.003, 3), mats.dark, x, y);
  ball(face, 0.011, material, x, y, 0.005, 12, 8, false).scale.z = 0.7;
}

// Pressed louvres down a face from v: `n` slats w wide, `step` apart, each tipped out at its foot.
function louvres(face, material, u, v, w, n, step, high = 0.02) {
  for (let i = 0; i < n; i += 1) box(face, w, high, 0.013, material, u, -(v + i * step), 0.004, false).rotation.x = -0.35;
}

// The domed glass over a dial of radius r.
function lens(parent, material, x, y, z, r) {
  const open = Math.PI / 7;
  const mesh = put(parent, new THREE.SphereGeometry(r / Math.sin(open), 20, 4, 0, TAU, 0, open), material, x, y, z - r / Math.tan(open));
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

// A round grip from a to b on a stand-off at each end, its ends domed.
function grip(parent, a, b, r, material, away, stand = material) {
  const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const run = put(parent, new THREE.CapsuleGeometry(r, from.distanceTo(to), 3, 12), material, ...from.clone().lerp(to, 0.5).toArray());
  run.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  for (const [end, other] of [[a, b], [b, a]]) {
    const foot = end.map((v, i) => v + (other[i] - v) * 0.06);
    tube(parent, foot, foot.map((v, i) => v + away[i]), r * 0.8, stand, 10);
  }
}

// A flat w by h face at `at`, across `right` and up `up`, looking out along right x up; its uv
// runs over `part` of 0 to 1 across and up, for a sheet to place it on.
function quad(parent, material, at, right, up, w, h, part = [0, 1, 0, 1]) {
  const c = new THREE.Vector3(...at);
  const r = new THREE.Vector3(...right).normalize().multiplyScalar(w / 2);
  const u = new THREE.Vector3(...up).normalize().multiplyScalar(h / 2);
  const p = [c.clone().sub(r).sub(u), c.clone().add(r).sub(u), c.clone().add(r).add(u), c.clone().sub(r).add(u)];
  const [s0, s1, t0, t1] = part;
  const t = [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];
  const order = [0, 1, 2, 0, 2, 3];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(order.flatMap((i) => p[i].toArray()), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(order.flatMap((i) => t[i]), 2));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

// A plate's uv from where its corners stand, so a repeating texture lies at one scale on every
// wall: `axes` picks the two coordinates, `size` metres to one repeat.
function mapped(mesh, axes, size) {
  const p = mesh.geometry.attributes.position;
  const uv = [];
  for (let i = 0; i < p.count; i += 1) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)];
    uv.push(v[axes[0]] / size, v[axes[1]] / size);
  }
  mesh.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return mesh;
}

// A wall's lining in rows and columns: `us` and `vs` are the breaks along and up it, `holes` the
// openings [u0, u1, v0, v1], `at(u, v)` the point in the cab. Every cell not in an opening, and
// not of no size, is a plate.
function lining(parent, material, us, vs, holes, at, axes) {
  const sort = (list) => [...new Set(list)].sort((a, b) => a - b);
  const cols = sort(us);
  const rows = sort(vs);
  for (let i = 0; i < cols.length - 1; i += 1) {
    for (let j = 0; j < rows.length - 1; j += 1) {
      const [u0, u1, v0, v1] = [cols[i], cols[i + 1], rows[j], rows[j + 1]];
      if (u1 - u0 < 1e-4 || v1 - v0 < 1e-4) continue;
      const mu = Number.isFinite(u1) ? (u0 + u1) / 2 : u0 + 1e-3;
      const mv = Number.isFinite(v1) ? (v0 + v1) / 2 : v0 + 1e-3;
      if (holes.some(([a, b, c, d]) => mu > a && mu < b && mv > c && mv < d)) continue;
      mapped(plate(parent, [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], material), axes, 0.6);
    }
  }
}

///////////////
// Sheets
///////////////

// A sheet of painted faces on one canvas, so many plates draw in one call. take() books a w by h
// metre face at ppm pixels a metre; a quad laid on it (lay) gets its part of the sheet once
// finish() has packed every face, tallest first, and painted them. A sheet too small for them all
// paints every face at a little fewer pixels.
function sheet(width, height) {
  const items = [];
  return {
    items,
    take(w, h, ppm, draw) {
      const item = { w, h, ppm, draw, users: [] };
      items.push(item);
      return item;
    },
    lay(item, mesh) {
      item.users.push(mesh);
      return mesh;
    },
    finish(material) {
      let scale = 1;
      for (let tries = 0; tries < 12; tries += 1) {
        let x = 0;
        let y = 0;
        let row = 0;
        let fits = true;
        for (const item of [...items].sort((a, b) => b.h * b.ppm - a.h * a.ppm)) {
          item.px = Math.max(4, Math.ceil(item.w * item.ppm * scale));
          item.py = Math.max(4, Math.ceil(item.h * item.ppm * scale));
          if (x + item.px > width) {
            x = 0;
            y += row + 4;
            row = 0;
          }
          item.x = x;
          item.y = y;
          x += item.px + 4;
          row = Math.max(row, item.py);
          if (y + item.py > height) fits = false;
        }
        if (fits) break;
        scale *= 0.9;
      }
      const map = canvasTex(width, height, (pen) => {
        for (const item of items) {
          pen.save();
          pen.translate(item.x, item.y);
          pen.beginPath();
          pen.rect(0, 0, item.px, item.py);
          pen.clip();
          item.draw(pen, item.px, item.py, item.px / item.w);
          pen.restore();
        }
      });
      for (const item of items) {
        const [u0, u1] = [item.x / width, (item.x + item.px) / width];
        const [v0, v1] = [1 - (item.y + item.py) / height, 1 - item.y / height];
        for (const mesh of item.users) {
          const uv = mesh.geometry.attributes.uv;
          for (let i = 0; i < uv.count; i += 1) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
          uv.needsUpdate = true;
        }
      }
      material.map = map;
      material.needsUpdate = true;
      return map;
    },
  };
}

///////////////
// Painting
///////////////

const circle = (pen, x, y, r) => {
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
};

// A sub-plate screwed to a face: a shade lighter, a dark edge, a screw at each corner.
function subPlate(pen, k, u0, v0, u1, v1, fill = '#76808C') {
  const [x, y, w, h] = [u0 * k, v0 * k, (u1 - u0) * k, (v1 - v0) * k];
  pen.fillStyle = fill;
  pen.fillRect(x, y, w, h);
  pen.strokeStyle = '#363C44';
  pen.lineWidth = Math.max(1.5, k * 0.003);
  pen.strokeRect(x, y, w, h);
  pen.fillStyle = 'rgba(255,255,255,0.18)';
  pen.fillRect(x + 2, y + 2, w - 4, Math.max(1, k * 0.0015));
  pen.fillStyle = '#A9B1BA';
  const s = k * 0.006;
  for (const [sx, sy] of [[x + s * 1.8, y + s * 1.8], [x + w - s * 1.8, y + s * 1.8], [x + s * 1.8, y + h - s * 1.8], [x + w - s * 1.8, y + h - s * 1.8]]) circle(pen, sx, sy, s * 0.7);
}

// An engraved label, `size` metres tall, kept inside `wide` metres.
function label(pen, k, words, u, v, size, color = C.ink, align = 'center', wide = Infinity) {
  stencil(pen, words, u * k, v * k, size * k, color, align, wide * k);
}

// A round dial's face: ticks round three quarters of a turn, figures, a red arc at the top of its
// range, its name and unit. `at` and `r` in metres on the face.
const dialAngle = (f) => Math.PI * 0.75 + Math.PI * 1.5 * f;
function dialFace(pen, k, [u, v], r, { name, unit = '', top = 10, red = 0.8, face = '#F1EEE6', every = 2 }) {
  const cx = u * k;
  const cy = v * k;
  const R = r * k;
  pen.fillStyle = '#202328';
  circle(pen, cx, cy, R * 1.1);
  pen.fillStyle = face;
  circle(pen, cx, cy, R);
  if (red < 1) {
    pen.strokeStyle = PAL.red;
    pen.lineWidth = R * 0.09;
    pen.beginPath();
    pen.arc(cx, cy, R * 0.84, dialAngle(red), dialAngle(1));
    pen.stroke();
  }
  pen.strokeStyle = '#17191C';
  for (let i = 0; i <= top * 2; i += 1) {
    const a = dialAngle(i / (top * 2));
    const long = i % 2 === 0;
    pen.lineWidth = long ? R * 0.05 : R * 0.025;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * R * (long ? 0.72 : 0.8), cy + Math.sin(a) * R * (long ? 0.72 : 0.8));
    pen.lineTo(cx + Math.cos(a) * R * 0.92, cy + Math.sin(a) * R * 0.92);
    pen.stroke();
    if (long && (i / 2) % every === 0) text(pen, String(i / 2), cx + Math.cos(a) * R * 0.55, cy + Math.sin(a) * R * 0.55 + R * 0.07, { font: `700 ${Math.round(R * 0.2)}px ${FACE}`, color: '#17191C', align: 'center' });
  }
  text(pen, name, cx, cy + R * 0.42, { font: `700 ${Math.round(R * 0.21)}px ${FACE}`, color: '#17191C', align: 'center', track: `${Math.round(R * 0.02)}px` });
  if (unit) text(pen, unit, cx, cy + R * 0.66, { font: `600 ${Math.round(R * 0.15)}px ${FACE}`, color: '#3A3F46', align: 'center' });
}

// A toggle switch's escutcheon: a dark plate with ON over it and its name under it.
function toggleFace(pen, k, u, v, name) {
  pen.fillStyle = '#2A2F35';
  pen.fillRect((u - 0.016) * k, (v - 0.022) * k, 0.032 * k, 0.044 * k);
  label(pen, k, 'ON', u, v - 0.034, 0.011, '#C9D0D6');
  label(pen, k, name, u, v + 0.04, 0.014, C.ink, 'center', 0.085);
}

// Black and yellow hazard stripes in a box.
function stripes(pen, x, y, w, h, n = 6) {
  pen.save();
  pen.beginPath();
  pen.rect(x, y, w, h);
  pen.clip();
  pen.fillStyle = PAL.yellow;
  pen.fillRect(x, y, w, h);
  pen.fillStyle = PAL.hazard;
  const s = w / n;
  for (let i = -2; i < n + 2; i += 2) {
    pen.beginPath();
    pen.moveTo(x + i * s, y + h);
    pen.lineTo(x + (i + 1) * s, y + h);
    pen.lineTo(x + (i + 1) * s + h, y);
    pen.lineTo(x + i * s + h, y);
    pen.closePath();
    pen.fill();
  }
  pen.restore();
}

// The plates stood up off the panel's face, as [u0, v0, u1, v1]: round the comms screen, the TG-16
// plate, the arm camera's foot, then the ones the dials, the readouts and the switches sit on.
const DESK_PLATES = [
  [LAY.screen.u - LAY.screen.w / 2 - 0.02, LAY.screen.v - LAY.screen.h / 2 - 0.02, LAY.screen.u + LAY.screen.w / 2 + 0.02, LAY.screen.v + LAY.screen.h / 2 + 0.02],
  LAY.plate,
  LAY.dock,
  [0.41, 0.03, 0.88, 0.42],
  [LAY.rows[0] - 0.015, LAY.rows[1] - 0.01, LAY.rows[2] + 0.015, LAY.rows[3] + 0.01],
  [0.02, 0.36, 0.34, 0.65],
  [0.38, 0.46, 1.12, 0.655],
  [LAY.under.from - 0.04, 0.525, LAY.under.to + 0.04, 0.655],
];

// The panel under the windscreen.
function paintDesk(pen, w, h, k) {
  pen.fillStyle = C.face;
  pen.fillRect(0, 0, w, h);
  const sheen = pen.createLinearGradient(0, 0, 0, h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.10)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.12)');
  pen.fillStyle = sheen;
  pen.fillRect(0, 0, w, h);
  // The plates the fittings sit on; the comms screen's surround and the ship's plate are painted below.
  for (const spot of DESK_PLATES.slice(3)) subPlate(pen, k, ...spot);
  // The docking display's foot.
  pen.fillStyle = '#3B424A';
  pen.fillRect(LAY.dock[0] * k, LAY.dock[1] * k, (LAY.dock[2] - LAY.dock[0]) * k, (LAY.dock[3] - LAY.dock[1]) * k);
  // The dials.
  dialFace(pen, k, LAY.forge.at, LAY.forge.r, { name: 'FORGE', unit: '°C x100', top: 16, red: 0.78, face: '#F4EEDF', every: 4 });
  dialFace(pen, k, LAY.rpm.at, LAY.rpm.r, { name: 'RPM', unit: 'x1000', top: 8, red: 0.82 });
  // The GRAPPLE readout's frame and name; its words glow (on the glowing sheet).
  const [cu0, cv0, cu1, cv1] = LAY.clamp;
  pen.fillStyle = '#16191C';
  pen.fillRect((cu0 - 0.008) * k, (cv0 - 0.008) * k, (cu1 - cu0 + 0.016) * k, (cv1 - cv0 + 0.016) * k);
  label(pen, k, 'GRAPPLE', cu0, cv0 - 0.022, 0.016, C.ink, 'left');
  // The labelled readouts in a row down the panel, as the crawler's (26).
  ['THRUST  %', 'LIFT  %', 'HULL  °C'].forEach((name, i) => {
    const v = LAY.rows[1] + 0.03 + i * 0.13;
    label(pen, k, name, (LAY.rows[0] + LAY.rows[2]) / 2, v - 0.008, 0.015, C.ink, 'center', 0.19);
    pen.fillStyle = '#16191C';
    pen.fillRect(LAY.rows[0] * k, (v + 0.008) * k, (LAY.rows[2] - LAY.rows[0]) * k, 0.07 * k);
  });
  // The toggles at the left end and under the screen.
  const names = ['NAV', 'DECK', 'BEACON', 'WIPER', 'DEMIST', 'FANS'];
  for (let j = 0; j < LAY.toggles.n[1]; j += 1) {
    for (let i = 0; i < LAY.toggles.n[0]; i += 1) toggleFace(pen, k, LAY.toggles.at[0] + i * LAY.toggles.step[0], LAY.toggles.at[1] + j * LAY.toggles.step[1], names[j * 3 + i]);
  }
  const under = ['MIC', 'SPKR', 'RELAY', 'BAND', 'SQL'];
  for (let i = 0; i < LAY.under.n; i += 1) toggleFace(pen, k, LAY.under.from + ((LAY.under.to - LAY.under.from) * i) / (LAY.under.n - 1), LAY.under.v, under[i]);
  // The rotary switch's square plate with its stops, as frame 25's.
  const [ru, rv] = LAY.rotary;
  pen.fillStyle = '#A9AFB6';
  pen.fillRect((ru - 0.066) * k, (rv - 0.066) * k, 0.132 * k, 0.132 * k);
  pen.strokeStyle = '#2A2F35';
  pen.lineWidth = 2;
  pen.strokeRect((ru - 0.066) * k, (rv - 0.066) * k, 0.132 * k, 0.132 * k);
  ['OFF', 'IDLE', 'RUN', 'BOOST'].forEach((word, i) => {
    const a = -Math.PI * 0.6 + i * Math.PI * 0.4;
    label(pen, k, word, ru + Math.sin(a) * 0.05, rv - Math.cos(a) * 0.05, 0.0105, '#1A1C20');
  });
  label(pen, k, 'MAIN DRIVE', ru, rv + 0.082, 0.014, C.ink);
  // The stop button on a yellow plate, and the recall's guard plate.
  const [su, sv] = LAY.stop;
  pen.fillStyle = PAL.yellow;
  pen.fillRect((su - 0.048) * k, (sv - 0.048) * k, 0.096 * k, 0.096 * k);
  pen.fillStyle = PAL.hazard;
  pen.fillRect((su - 0.048) * k, (sv - 0.048) * k, 0.096 * k, 0.004 * k);
  label(pen, k, 'EMERG STOP', su, sv + 0.082, 0.014, C.ink, 'center', 0.18);
  const [hu, hv] = LAY.recall;
  stripes(pen, (hu - 0.05) * k, (hv - 0.05) * k, 0.1 * k, 0.1 * k, 5);
  pen.fillStyle = '#20242A';
  circle(pen, hu * k, hv * k, 0.043 * k);
  label(pen, k, 'RECALL HOME', hu, hv + 0.082, 0.014, C.ink, 'center', 0.2);
  // The TG-16 plate over the screen, and the screen's surround.
  const [pu0, pv0, pu1, pv1] = LAY.plate;
  pen.fillStyle = '#1B1E22';
  pen.fillRect(pu0 * k, pv0 * k, (pu1 - pu0) * k, (pv1 - pv0) * k);
  pen.fillStyle = PAL.yellow;
  pen.fillRect(pu0 * k, pv0 * k, (pu1 - pu0) * k, 0.008 * k);
  pen.fillRect(pu0 * k, (pv1 - 0.008) * k, (pu1 - pu0) * k, 0.008 * k);
  label(pen, k, 'TG-16  FORGE TUG', (pu0 + pu1) / 2, (pv0 + pv1) / 2 + 0.002, 0.038, PAL.paper, 'center', pu1 - pu0 - 0.03);
  const { u: scu, v: scv, w: scw, h: sch } = LAY.screen;
  pen.fillStyle = '#25292E';
  pen.fillRect((scu - scw / 2 - 0.02) * k, (scv - sch / 2 - 0.02) * k, (scw + 0.04) * k, (sch + 0.04) * k);
  label(pen, k, 'COMMS', scu + scw / 2 + 0.005, scv + sch / 2 + 0.035, 0.015, C.ink, 'right');
  // The throttle quadrant's end of the face, under its housing.
  pen.fillStyle = '#3B424A';
  pen.fillRect(LAY.quadrant * k, 0, (DESK.wide - LAY.quadrant) * k, h);
}

// The throttle quadrant's top: three slots in a gate, the stops marked along them.
function paintQuadrant(pen, w, h, k) {
  pen.fillStyle = '#3E454D';
  pen.fillRect(0, 0, w, h);
  subPlate(pen, k, 0.01, 0.01, w / k - 0.01, h / k - 0.01, '#4A525B');
  const slots = [0.06, 0.115, 0.17];
  for (const u of slots) {
    pen.fillStyle = '#0E1012';
    pen.fillRect((u - 0.008) * k, 0.06 * k, 0.016 * k, (h / k - 0.12) * k);
  }
  for (const [v, word] of [[0.075, 'FULL'], [0.16, 'HALF'], [0.245, 'STOP']]) {
    pen.fillStyle = C.ink;
    pen.fillRect(0.025 * k, v * k, (w / k - 0.05) * k, 0.003 * k);
    label(pen, k, word, w / k - 0.004, v - 0.011, 0.011, PAL.yellow, 'right');
  }
  ['P', 'C', 'S'].forEach((word, i) => label(pen, k, word, slots[i], h / k - 0.03, 0.016, C.ink));
  label(pen, k, 'MAINS', w / k / 2, 0.03, 0.016, C.ink);
}

// The raised plates of the grapple station's top, and the one its readouts sit on in front.
const BENCH_PLATES = [[0.03, 0.03, 0.36, BENCH.long - 0.03], [0.38, 0.03, 0.64, BENCH.long - 0.03], [0.66, 0.03, 0.92, BENCH.long - 0.03]];
const BENCH_READOUTS = [0.05, 0.04, 0.9, 0.3];

// The grapple station's top: the translation controller's gate, the lever's gate with its three
// stops and lamps, the hand controller's boot, and their names.
function paintBench(pen, w, h, k) {
  pen.fillStyle = C.face;
  pen.fillRect(0, 0, w, h);
  for (const spot of BENCH_PLATES) subPlate(pen, k, ...spot);
  // The translation controller's square gate (31).
  pen.fillStyle = '#1C1F23';
  pen.fillRect(0.1 * k, 0.17 * k, 0.18 * k, 0.18 * k);
  pen.fillStyle = '#33383F';
  pen.fillRect(0.115 * k, 0.185 * k, 0.15 * k, 0.15 * k);
  pen.strokeStyle = '#596069';
  pen.lineWidth = 2;
  for (let i = 1; i < 4; i += 1) pen.strokeRect((0.19 - i * 0.02) * k, (0.26 - i * 0.02) * k, i * 0.04 * k, i * 0.04 * k);
  label(pen, k, 'TRANSLATION', 0.19, 0.08, 0.022, C.ink);
  label(pen, k, 'IN  OUT  UP  DN', 0.19, 0.43, 0.016, '#C9D0D6');
  // The lever's gate: a slot down the slope, three stops beside it, each with its lamp.
  pen.fillStyle = '#101214';
  pen.fillRect(0.495 * k, 0.12 * k, 0.03 * k, 0.3 * k);
  ['FEED', 'REACH', 'STOW'].forEach((word, i) => {
    const v = 0.14 + i * 0.13;
    pen.fillStyle = C.ink;
    pen.fillRect(0.47 * k, v * k, 0.08 * k, 0.004 * k);
    label(pen, k, word, 0.56, v + 0.002, 0.018, C.ink, 'left');
  });
  label(pen, k, 'GRAPPLE ARM', 0.51, 0.075, 0.024, PAL.yellow, 'center', 0.24);
  // The rotational hand controller's boot (30, 31).
  pen.fillStyle = '#1C1F23';
  circle(pen, 0.79 * k, 0.26 * k, 0.075 * k);
  pen.fillStyle = '#2C3137';
  circle(pen, 0.79 * k, 0.26 * k, 0.055 * k);
  label(pen, k, 'ROTATION', 0.79, 0.08, 0.022, C.ink);
  label(pen, k, 'YAW  PITCH  ROLL', 0.79, 0.43, 0.016, '#C9D0D6', 'center', 0.24);
  stripes(pen, 0, h - 0.025 * k, w, 0.025 * k, 24);
}

// The grapple station's front, under its top: the readouts for the arm, a hazard tag.
function paintBenchFront(pen, w, h, k) {
  pen.fillStyle = '#5E6874';
  pen.fillRect(0, 0, w, h);
  subPlate(pen, k, ...BENCH_READOUTS);
  ['ARM YAW', 'BOOM', 'TONGS'].forEach((word, i) => {
    const u = 0.12 + i * 0.27;
    label(pen, k, word, u + 0.08, 0.085, 0.022, C.ink);
    pen.fillStyle = '#16191C';
    pen.fillRect(u * k, 0.11 * k, 0.16 * k, 0.07 * k);
  });
  label(pen, k, 'GRAPPLE STATION  TG-16', 0.47, 0.25, 0.028, C.ink, 'center', 0.8);
  stripes(pen, 0.05 * k, 0.36 * k, 0.2 * k, 0.06 * k, 6);
  label(pen, k, 'ARM CLEAR OF STAIR BEFORE REACH', 0.58, 0.39, 0.018, PAL.yellow, 'center', 0.6);
  pen.fillStyle = '#3F474F';
  for (let i = 0; i < 4; i += 1) pen.fillRect(0.1 * k, (0.46 + i * 0.025) * k, w - 0.2 * k, 0.01 * k);
  pen.fillStyle = '#2A2F35';
  pen.fillRect(0, h - 0.07 * k, w, 0.07 * k);
}

// The panel's front round the kneehole: louvres and the helm's plate.
function paintDeskFront(pen, w, h, k) {
  pen.fillStyle = '#56606B';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#3F474F';
  for (let i = 0; i < 9; i += 1) pen.fillRect(0.06 * k, (0.12 + i * 0.03) * k, 0.36 * k, 0.012 * k);
  subPlate(pen, k, 0.52, 0.12, 0.84, 0.22, '#7A848F');
  label(pen, k, 'HELM  TG-16', 0.68, 0.17, 0.026, '#1A1C20');
  pen.fillStyle = '#2A2F35';
  pen.fillRect(0, h - 0.08 * k, w, 0.08 * k);
}

// The breaker panel overhead: FLOOD, WINCH, PUMPS, COMMS, a row of small breakers (30). It is read
// looking up and forward, so its top is its aft edge.
function paintOverhead(pen, w, h, k) {
  pen.fillStyle = C.face;
  pen.fillRect(0, 0, w, h);
  subPlate(pen, k, 0.03, 0.04, w / k - 0.03, 0.4);
  subPlate(pen, k, 0.03, 0.43, w / k - 0.03, 0.72);
  label(pen, k, 'MAIN BREAKERS', w / k / 2, 0.075, 0.03, PAL.yellow);
  ['FLOOD', 'WINCH', 'PUMPS', 'COMMS'].forEach((word, i) => {
    const u = 0.11 + i * 0.16;
    pen.fillStyle = '#23272C';
    pen.fillRect((u - 0.035) * k, 0.15 * k, 0.07 * k, 0.12 * k);
    label(pen, k, word, u, 0.32, 0.028, C.ink, 'center', 0.15);
  });
  label(pen, k, 'CIRCUITS', w / k / 2, 0.47, 0.024, C.ink);
  ['BCN', 'NAV', 'CAB', 'ARM', 'FURN', 'AUX'].forEach((word, i) => {
    const u = 0.075 + i * 0.11;
    pen.fillStyle = '#16181B';
    circle(pen, u * k, 0.56 * k, 0.022 * k);
    label(pen, k, word, u, 0.63, 0.02, C.ink);
  });
}

// The hood of repeater dials over the windscreen: four dials in their housing (27, 28).
const REPEATERS = [
  { name: 'HEADING', unit: 'x10°', top: 36, red: 1, every: 6 },
  { name: 'ROLL', unit: 'deg x10', top: 6, red: 0.85 },
  { name: 'TOW', unit: 'tonnes', top: 12, red: 0.75, every: 4 },
  { name: 'ARM LOAD', unit: 'kN x10', top: 10, red: 0.8 },
];
const DIAL = { r: 0.1, first: 0.18, step: 0.36 };
function paintHood(pen, w, h, k) {
  pen.fillStyle = '#3E454D';
  pen.fillRect(0, 0, w, h);
  REPEATERS.forEach((dial, i) => {
    const u = DIAL.first + i * DIAL.step;
    subPlate(pen, k, u - 0.15, 0.02, u + 0.17, h / k - 0.02, '#4B535C');
    dialFace(pen, k, [u, h / k / 2], DIAL.r, dial);
    label(pen, k, `${i + 1}`, u + 0.135, h / k / 2, 0.04, '#9AA3AD');
  });
}

// The switchboard on the back wall: two meters, a bank of breakers, its name (41).
function paintSwitchboard(pen, w, h, k) {
  pen.fillStyle = '#5A6470';
  pen.fillRect(0, 0, w, h);
  subPlate(pen, k, 0.03, 0.03, w / k - 0.03, 0.12, '#6A7480');
  label(pen, k, 'SWITCHBOARD  28 V', w / k / 2, 0.075, 0.032, C.ink, 'center', w / k - 0.08);
  dialFace(pen, k, [0.18, 0.28], 0.11, { name: 'VOLTS', top: 4, red: 0.9 });
  dialFace(pen, k, [0.48, 0.28], 0.11, { name: 'AMPS', top: 8, red: 0.85 });
  subPlate(pen, k, 0.03, 0.45, w / k - 0.03, 1.1, '#6A7480');
  for (let j = 0; j < 4; j += 1) {
    for (let i = 0; i < 5; i += 1) {
      pen.fillStyle = '#1C1F23';
      pen.fillRect((0.08 + i * 0.12) * k, (0.5 + j * 0.15) * k, 0.06 * k, 0.09 * k);
      label(pen, k, `${j * 5 + i + 1}`, 0.11 + i * 0.12, 0.62 + j * 0.15, 0.018, C.ink);
    }
  }
  subPlate(pen, k, 0.03, 1.14, w / k - 0.03, 1.45, '#6A7480');
  label(pen, k, 'SHORE POWER', w / k / 2, 1.2, 0.028, C.ink);
  label(pen, k, 'DO NOT OPEN UNDER LOAD', w / k / 2, 1.4, 0.022, PAL.yellow, 'center', w / k - 0.1);
}

// A locker's door: louvres top and bottom, a card holder with its name.
function paintLocker(name) {
  return (pen, w, h, k) => {
    pen.fillStyle = C.locker;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#5A616A';
    pen.lineWidth = 3;
    pen.strokeRect(4, 4, w - 8, h - 8);
    pen.fillStyle = '#5E656E';
    for (const v0 of [0.1, h / k - 0.34]) {
      for (let i = 0; i < 7; i += 1) pen.fillRect(0.06 * k, (v0 + i * 0.033) * k, w - 0.12 * k, 0.013 * k);
    }
    pen.fillStyle = PAL.paper;
    pen.fillRect(0.06 * k, (h / k / 2 - 0.13) * k, w - 0.12 * k, 0.09 * k);
    label(pen, k, name, w / k / 2, h / k / 2 - 0.085, 0.045, PAL.ink, 'center', w / k - 0.16);
  };
}

// The winch brake console's top: the drum gauge, the brake's name and stops.
const BRAKE_LAY = { dial: [0.085, 0.2], wheel: [0.25, 0.2], lamps: 0.375, on: 0.12, off: 0.28, handle: 0.47, line: [0.085, 0.325] };
function paintBrake(pen, w, h, k) {
  pen.fillStyle = C.face;
  pen.fillRect(0, 0, w, h);
  subPlate(pen, k, 0.01, 0.01, w / k - 0.01, h / k - 0.01);
  label(pen, k, 'WINCH BRAKE', 0.03, 0.05, 0.026, PAL.yellow, 'left');
  dialFace(pen, k, BRAKE_LAY.dial, 0.06, { name: 'LINE', unit: 'm x10', top: 10, red: 0.9, every: 2 });
  label(pen, k, 'ON', BRAKE_LAY.lamps, BRAKE_LAY.on - 0.04, 0.018, C.ink);
  label(pen, k, 'OFF', BRAKE_LAY.lamps, BRAKE_LAY.off + 0.04, 0.018, C.ink);
}
function paintBrakeFront(pen, w, h, k) {
  pen.fillStyle = '#5E6874';
  pen.fillRect(0, 0, w, h);
  stripes(pen, 0, 0, w, 0.05 * k, 8);
  label(pen, k, 'TOW WINCH', w / k / 2, 0.12, 0.034, C.ink);
  pen.fillStyle = '#3F474F';
  for (let i = 0; i < 6; i += 1) pen.fillRect(0.06 * k, (0.2 + i * 0.035) * k, w - 0.12 * k, 0.014 * k);
  pen.fillStyle = '#2A2F35';
  pen.fillRect(0, h - 0.07 * k, w, 0.07 * k);
}

// The first-aid box's face (29).
function paintFirstAid(pen, w, h, k) {
  pen.fillStyle = C.green;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#E8ECEF';
  pen.lineWidth = Math.max(2, k * 0.006);
  pen.strokeRect(k * 0.012, k * 0.012, w - k * 0.024, h - k * 0.024);
  pen.fillStyle = '#F4F6F7';
  pen.fillRect(w / 2 - 0.022 * k, h / 2 - 0.05 * k, 0.044 * k, 0.14 * k);
  pen.fillRect(w / 2 - 0.07 * k, h / 2 - 0.002 * k, 0.14 * k, 0.044 * k);
  label(pen, k, 'FIRST AID', w / k / 2, 0.04, 0.026, '#F4F6F7', 'center', w / k - 0.04);
}

// The clock's face: hours, minute ticks, the hands at a fixed hour (no clock is read).
function paintClock(pen, w, h, k) {
  const cx = w / 2;
  const cy = h / 2;
  const R = w * 0.48;
  pen.fillStyle = '#8A6A2A';
  circle(pen, cx, cy, R);
  pen.fillStyle = '#F3EFE4';
  circle(pen, cx, cy, R * 0.86);
  pen.strokeStyle = '#17191C';
  for (let i = 0; i < 60; i += 1) {
    const a = (i / 60) * TAU;
    pen.lineWidth = i % 5 ? 1 : 3;
    pen.beginPath();
    pen.moveTo(cx + Math.sin(a) * R * (i % 5 ? 0.78 : 0.7), cy - Math.cos(a) * R * (i % 5 ? 0.78 : 0.7));
    pen.lineTo(cx + Math.sin(a) * R * 0.83, cy - Math.cos(a) * R * 0.83);
    pen.stroke();
  }
  for (let i = 1; i <= 12; i += 1) {
    const a = (i / 12) * TAU;
    text(pen, String(i), cx + Math.sin(a) * R * 0.56, cy - Math.cos(a) * R * 0.56 + R * 0.07, { font: `700 ${Math.round(R * 0.18)}px ${FACE}`, color: '#17191C', align: 'center' });
  }
  const hand = (a, long, width) => {
    pen.lineWidth = width;
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(cx + Math.sin(a) * R * long, cy - Math.cos(a) * R * long);
    pen.stroke();
  };
  label(pen, k, 'SHIP TIME', w / k / 2, (cy + R * 0.3) / k, (R * 0.11) / k, '#5A3E14');
  hand((10.2 / 12) * TAU, 0.45, R * 0.07);
  hand((2 / 12) * TAU, 0.68, R * 0.04);
  pen.fillStyle = '#17191C';
  circle(pen, cx, cy, R * 0.05);
}

// The checklist card on its clip (32).
function paintChecklist(pen, w, h, k) {
  pen.fillStyle = '#6B4E2E';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#F1EEE4';
  pen.fillRect(0.012 * k, 0.04 * k, w - 0.024 * k, h - 0.052 * k);
  label(pen, k, 'BEFORE LIFT', w / k / 2, 0.062, 0.018, '#17191C');
  const lines = ['DOOR  SHUT', 'STAIR  UP', 'ARM  STOWED', 'BILLET  CLAMPED', 'WINCH  BRAKE ON', 'FLOODS  ON', 'COMMS  CHECK', 'MAINS  STOP'];
  lines.forEach((line, i) => {
    const v = 0.095 + i * 0.024;
    label(pen, k, line, 0.022, v, 0.012, '#24272B', 'left', w / k - 0.06);
    pen.strokeStyle = '#24272B';
    pen.lineWidth = 1;
    pen.strokeRect(w - 0.03 * k, (v - 0.007) * k, 0.012 * k, 0.012 * k);
  });
  pen.fillStyle = '#A9B1BA';
  pen.fillRect(w / 2 - 0.04 * k, 0, 0.08 * k, 0.03 * k);
}

// The docking display's housing face: yellow, its name over the screen, its knobs' names under.
function paintDock(pen, w, h, k) {
  pen.fillStyle = '#D9A21A';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1A1C1F';
  pen.fillRect(0.026 * k, 0.042 * k, w - 0.052 * k, 0.176 * k);
  label(pen, k, 'ARM CAMERA  TONG VIEW', w / k / 2, 0.022, 0.018, '#1A1C1F', 'center', w / k - 0.04);
  ['ZOOM', 'LAMP', 'PAN'].forEach((word, i) => label(pen, k, word, 0.08 + i * 0.1, h / k - 0.011, 0.013, '#1A1C1F'));
}

// The armrests' tops: buttons on the right, a thrust trim on the left (28).
function paintArm(side) {
  return (pen, w, h, k) => {
    pen.fillStyle = '#2B2E33';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#3D4249';
    pen.fillRect(0.006 * k, 0.012 * k, w - 0.012 * k, 0.15 * k);
    if (side > 0) {
      for (let j = 0; j < 3; j += 1) {
        for (let i = 0; i < 2; i += 1) {
          pen.fillStyle = j === 0 && i === 0 ? PAL.red : '#8A929B';
          pen.fillRect((0.008 + i * 0.024) * k, (0.03 + j * 0.035) * k, 0.018 * k, 0.025 * k);
        }
      }
    } else {
      pen.fillStyle = '#16181B';
      pen.fillRect(0.024 * k, 0.03 * k, 0.012 * k, 0.12 * k);
      label(pen, k, 'TRIM', w / k / 2, 0.17, 0.012, '#C9D0D6');
    }
  };
}

// A glowing readout: figures on black.
function readout(words, color = PHOSPHOR) {
  return (pen, w, h) => {
    pen.fillStyle = '#03110A';
    pen.fillRect(0, 0, w, h);
    const halo = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.7);
    halo.addColorStop(0, 'rgba(60,180,110,0.22)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = halo;
    pen.fillRect(0, 0, w, h);
    text(pen, words, w / 2, h * 0.74, { font: fitFont(pen, words, w * 0.86, Math.round(h * 0.66), FACE, 700, 1), color, align: 'center', track: '1px' });
  };
}

// The comms screen: the space's sessions, each with its state, or how to start a space.
function paintSessions(pen, w, h, view) {
  pen.fillStyle = '#03100A';
  pen.fillRect(0, 0, w, h);
  const u = w / 512;
  pen.fillStyle = 'rgba(124,255,176,0.16)';
  pen.fillRect(0, 0, w, 50 * u);
  text(pen, 'COMMS  SESSIONS', 16 * u, 36 * u, { font: `700 ${Math.round(28 * u)}px ${FACE}`, color: PHOSPHOR, track: `${Math.round(2 * u)}px` });
  text(pen, PHASE[view.phase] ?? 'ON BERTH', w - 16 * u, 36 * u, { font: `600 ${Math.round(24 * u)}px ${FACE}`, color: '#D8FFE6', align: 'right', track: `${Math.round(2 * u)}px` });
  if (view.empty) {
    const words = 'No space yet: press Shift N';
    text(pen, words, w / 2, h * 0.58, { font: fitFont(pen, words, w * 0.9, Math.round(40 * u), FACE, 700, 1), color: '#E8FFF0', align: 'center' });
  } else if (!view.sessions.length) {
    text(pen, 'NO SESSIONS', w / 2, h * 0.58, { font: `700 ${Math.round(38 * u)}px ${FACE}`, color: PHOSPHOR, align: 'center', track: `${Math.round(3 * u)}px` });
  } else {
    const most = 5;
    const shown = view.sessions.slice(0, view.sessions.length > most ? most - 1 : most);
    const slot = (h - 60 * u) / most;
    shown.forEach((entry, i) => {
      const y = 58 * u + slot * (i + 0.66);
      const hue = HUE[entry.status] ?? HUE.unknown;
      pen.fillStyle = hue;
      circle(pen, 26 * u, y - 9 * u, 9 * u);
      const word = WORD[entry.status] ?? WORD.unknown;
      pen.font = `600 ${Math.round(22 * u)}px ${FACE}`;
      const room = w - 62 * u - pen.measureText(word).width - 22 * u;
      const name = `${i + 1}  ${entry.name ?? ''}`;
      text(pen, name, 44 * u, y, { font: fitFont(pen, name, room, Math.round(28 * u), FACE, 700, 0), color: '#E8FFF0' });
      text(pen, word, w - 16 * u, y, { font: `600 ${Math.round(22 * u)}px ${FACE}`, color: hue, align: 'right' });
    });
    if (view.sessions.length > most) text(pen, `+ ${view.sessions.length - shown.length} MORE`, 44 * u, 58 * u + slot * (most - 0.34), { font: `600 ${Math.round(22 * u)}px ${FACE}`, color: PHOSPHOR });
  }
  pen.fillStyle = 'rgba(0,0,0,0.2)';
  for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
}

// Wall and ceiling panels: a riveted seam along two edges of each repeat, a soft wash.
function panelling(base, seam) {
  return (pen, w, h) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, w, h);
    const wash = pen.createLinearGradient(0, 0, w, h);
    wash.addColorStop(0, 'rgba(255,255,255,0.07)');
    wash.addColorStop(1, 'rgba(0,0,0,0.07)');
    pen.fillStyle = wash;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = seam;
    pen.fillRect(0, 0, w, 3);
    pen.fillRect(0, 0, 3, h);
    pen.fillStyle = 'rgba(255,255,255,0.35)';
    pen.fillRect(0, 3, w, 1);
    pen.fillRect(3, 0, 1, h);
    pen.fillStyle = 'rgba(40,44,50,0.55)';
    for (let i = 10; i < w; i += 24) {
      circle(pen, i, 9, 1.8);
      circle(pen, 9, i, 1.8);
    }
  };
}

// The same panels as heights, for their relief: the seams cut in, the rivets domed.
function panelHeights(pen, w, h) {
  pen.fillStyle = '#707070';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#101010';
  pen.fillRect(0, 0, w, 6);
  pen.fillRect(0, 0, 6, h);
  for (let i = 20; i < w; i += 48) {
    for (const [x, y] of [[i, 18], [18, i]]) {
      const dome = pen.createRadialGradient(x, y, 0, x, y, 6);
      dome.addColorStop(0, '#FFFFFF');
      dome.addColorStop(0.55, '#D8D8D8');
      dome.addColorStop(1, '#707070');
      pen.fillStyle = dome;
      circle(pen, x, y, 6);
    }
  }
}

///////////////
// Materials
///////////////

// What this file wears itself, where the kit's own finish does not suit it: the ship's wear, as the
// kit lays it (kit.js), with a set chosen for the part.
const WORN = { ship: 'tug', room: 'room', ahead: 0, dirt: '#3A2E22', bare: '#8E9296', scale: 1.6, contrast: 1.3 };
function materials(m) {
  const repeat = (texture) => {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
  };
  const wall = std('#FFFFFF', { rough: 0.78, side: THREE.DoubleSide });
  wall.map = repeat(canvasTex(256, 256, panelling(C.lining, C.seam)));
  const ceiling = std('#FFFFFF', { rough: 0.85, side: THREE.DoubleSide });
  ceiling.map = repeat(canvasTex(256, 256, panelling(C.ceiling, '#9EA5AD')));
  const raised = relief(canvasTex(512, 512, panelHeights).image, { strength: 1.6, wrap: true });
  if (raised) for (const material of [wall, ceiling]) material.normalMap = repeat(raised);
  const floor = std(C.floor, { rough: 0.55, metal: 0.35, side: THREE.DoubleSide });
  floor.map = chequer(1, 1);
  const paint = std('#FFFFFF', { rough: 0.62, metal: 0.05 });
  const accent = m?.accent ?? std(ACCENT, { rough: 0.45 });
  // The harness is woven strap in the trim colour.
  const strap = std('#FFFFFF', { rough: 0.85, flat: false });
  strap.color.copy(accent.color);
  wear(strap, { ...WORN, set: 'canvas', setScale: 0.12, setStrength: [1, 2, 0.8], grime: 0.3, chips: 0, relief: 0 });
  // The rubber round the windows is one plain moulding, not laid in tiles.
  const seal = std(C.seal, { rough: 0.9, side: THREE.DoubleSide, flat: false });
  wear(seal, { ...WORN, set: 'plastic', setScale: 0.5, setStrength: [0.8, 3, 1.2], grime: 0.35, chips: 0, relief: 0.15 });
  // Polished brass, its grain kept fine: brushed as hard as the steel it reads as wood.
  const brass = std('#B08A3E', { rough: 0.3, metal: 0.75, flat: false });
  wear(brass, { ...WORN, set: 'metal', setScale: 0.25, setStrength: [0.3, 0.7, 0.8], grime: 0.25, chips: 0, relief: 0.1, mirror: 1.2 });
  const glass = std('#C8DCE6', { rough: 0.08, opacity: 0.1, flat: false });
  glass.depthWrite = false;
  return {
    wall,
    ceiling,
    floor,
    paint,
    shine: basic('#FFFFFF', { fog: false }),
    mat: std(C.mat, { rough: 0.95 }),
    frame: std(C.frame, { rough: 0.38, metal: 0.55 }),
    seal,
    body: std(PAL.console, { rough: 0.6, metal: 0.1, side: THREE.DoubleSide }),
    dark: std('#2B3036', { rough: 0.6, metal: 0.2, side: THREE.DoubleSide }),
    black: std('#141618', { rough: 0.45 }),
    steel: std(C.steel, { rough: 0.3, metal: 0.75 }),
    leather: std(C.leather, { rough: 0.55 }),
    accent,
    strap,
    glass,
    red: std(PAL.red, { rough: 0.45 }),
    yellow: std(PAL.yellow, { rough: 0.55 }),
    locker: std(C.locker, { rough: 0.6, metal: 0.15 }),
    brass,
    green: std(C.green, { rough: 0.6 }),
    tube: basic(PAL.warm, { fog: false }),
    amber: basic(PAL.amber, { fog: false }),
    lampGreen: basic(PAL.lampGreen, { fog: false }),
  };
}

///////////////
// The shell
///////////////

// How deep each face's openings run through the shell to the glass, and the frames round them.
const DEPTH = { front: CAB.wall, chin: 0.16, inboard: CAB.wall, outboard: CAB.wall, aft: BULKHEAD.thick / 2, roof: CAB.wall };
const RIM = { wide: 0.05, round: 0.07, deep: 0.05 };
const MIDDLE = new THREE.Vector3((IN.x0 + IN.x1) / 2, 7.0, (IN.back + IN.front) / 2);

// A window's place: its corners, middle, its across and up and the way into the cab.
function windowOf(win) {
  const c = win.corners.map((p) => new THREE.Vector3(...p));
  const centre = c.reduce((sum, p) => sum.add(p), new THREE.Vector3()).multiplyScalar(0.25);
  const right = c[1].clone().sub(c[0]);
  const w = right.length();
  right.normalize();
  const up = c[3].clone().sub(c[0]);
  const h = up.length();
  up.sub(right.clone().multiplyScalar(up.dot(right))).normalize();
  const normal = right.clone().cross(up);
  if (normal.dot(MIDDLE.clone().sub(centre)) < 0) {
    normal.negate();
    right.negate();
  }
  return { c, centre, right, up, normal, w, h, deep: DEPTH[win.face] ?? CAB.wall };
}

// The extent of the windows in one face, along two coordinates, as lining holes.
function holesOf(face, a, b) {
  return WINDOWS.filter((win) => win.face === face).map(({ corners }) => {
    const us = corners.map((p) => p[a]);
    const vs = corners.map((p) => p[b]);
    return [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
  });
}

// The cab's inside: walls, ceiling, floor, the front and its chin, the doorway to the mess; every
// window's reveal and its rounded frame from inside.
function shell(g, mats) {
  // The side walls: rows at the sill and the windows' heads, the front edge following the chin
  // and the windscreen's lean, the top following the ceiling.
  const side = (x) => (z, y) => {
    if (y === Infinity) {
      const zz = z === Infinity ? TOP : z;
      return [x, cabCeiling(zz), zz];
    }
    return [x, y, z === Infinity ? frontAt(y) : z];
  };
  const outboard = holesOf('outboard', 2, 1);
  lining(g, mats.wall, [IN.back, ...outboard.flatMap((h) => h.slice(0, 2)), Infinity], [FLOOR, CAB.sill, ...outboard.flatMap((h) => h.slice(2)), Infinity], outboard, side(IN.x0), [2, 1]);
  const inboard = [...holesOf('inboard', 2, 1), [DOOR.z0, DOOR.z1, FLOOR, DOOR.head]];
  lining(g, mats.wall, [IN.back, ...inboard.flatMap((h) => h.slice(0, 2)), Infinity], [FLOOR, CAB.sill, ...inboard.flatMap((h) => h.slice(2)), Infinity], inboard, side(IN.x1), [2, 1]);

  // The back bulkhead's cab face: the doorway to the mess, the strip of glass over the deckhouse.
  const roofAt = cabCeiling(IN.back);
  const doorway = [MESS.at[0] - MESS.span[0] / 2, MESS.at[0] + MESS.span[0] / 2, FLOOR, FLOOR + MESS.span[1]];
  const aftGlass = holesOf('aft', 0, 1).map(([a, b, c, d]) => [a, b, c, Math.min(d, roofAt)]);
  const back = [doorway, ...aftGlass];
  lining(g, mats.wall, [IN.x0, IN.x1, ...back.flatMap((h) => h.slice(0, 2))], [FLOOR, roofAt, ...back.flatMap((h) => h.slice(2))], back, (x, y) => [x, y, IN.back], [0, 1]);

  // The front: mullions and the header over the windscreen, the chin below the sill with its
  // pane at the starboard end.
  const screen = holesOf('front', 0, 1);
  const head = cabCeiling(TOP);
  lining(g, mats.wall, [IN.x0, IN.x1, ...screen.flatMap((h) => h.slice(0, 2))], [CAB.sill, CAB.head, head], screen, (x, y) => [x, y, frontAt(y)], [0, 1]);
  const chin = holesOf('chin', 0, 1);
  lining(g, mats.wall, [IN.x0, IN.x1, ...chin.flatMap((h) => h.slice(0, 2))], [FLOOR, CAB.sill, ...chin.flatMap((h) => h.slice(2))], chin, (x, y) => [x, y, frontAt(y)], [0, 1]);

  // The ceiling, falling aft, open over the roof pane; the floor in chequer plate with a rubber
  // mat at the helm (27); a kick strip along the walls.
  const roof = holesOf('roof', 0, 2);
  lining(g, mats.ceiling, [IN.x0, IN.x1, ...roof.flatMap((h) => h.slice(0, 2))], [IN.back, TOP, ...roof.flatMap((h) => h.slice(2))], roof, (x, z) => [x, cabCeiling(z), z], [0, 2]);
  const ground = FLOOR + 0.001;
  mapped(plate(g, [[IN.x0, ground, IN.back], [IN.x1, ground, IN.back], [IN.x1, ground, frontAt(FLOOR)], [IN.x0, ground, frontAt(FLOOR)]], mats.floor), [0, 2], 0.3);
  box(g, 1.0, 0.012, DESK.z0 - 8.95, mats.mat, HELM.at[0], FLOOR + 0.006, (DESK.z0 + 8.95) / 2, false);
  box(g, 0.7, 0.012, 0.9, mats.mat, -2.85, FLOOR + 0.006, IN.back + 0.6, false);
  for (const x of [IN.x0 + 0.01, IN.x1 - 0.01]) box(g, 0.02, 0.1, DESK.z0 - IN.back, mats.dark, x, FLOOR + 0.05, (IN.back + DESK.z0) / 2, false);

  // Every window: the rubber reveal through the shell to the glass, the pane, the rounded frame.
  for (const win of WINDOWS) {
    const o = windowOf(win);
    const c = o.c.map((p) => p.clone().addScaledVector(o.centre.clone().sub(p).normalize(), 0.004));  // the reveal stands just in from the walls it meets, never in their plane
    const inner = c.map((p) => p.clone().addScaledVector(o.normal, o.deep));
    for (let i = 0; i < 4; i += 1) {
      const j = (i + 1) % 4;
      plate(g, [c[i].toArray(), c[j].toArray(), inner[j].toArray(), inner[i].toArray()], mats.seal);
    }
    pane(g, win.corners);
    const ring = new THREE.Mesh(ringGeometry(o.w, o.h, RIM.wide, RIM.round, RIM.deep, 4), mats.frame);
    ring.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(o.right, o.up, o.normal));
    ring.position.copy(o.centre).addScaledVector(o.normal, o.deep - 0.012);
    g.add(ring);
    // The frame's bolts: domed heads round it, two to a side.
    const [bw, bh] = [(o.w + RIM.wide) / 2, (o.h + RIM.wide) / 2];
    for (const s of [-1, 1]) for (const q of [-0.62, 0.62]) for (const [x, y] of [[s * bw, q * bh], [q * bw, s * bh]]) {
      put(ring, new THREE.SphereGeometry(0.0085, 8, 2, 0, TAU, 0, Math.PI / 2), mats.steel, x, y, RIM.deep - 0.001).rotation.x = Math.PI / 2;
    }
  }
  // The mullions' posts down the windscreen, behind the frames, and the sill's ledge along it.
  const panes = screen.map(([x0, x1]) => [x0, x1]).sort((p, q) => p[0] - q[0]);
  for (let i = 1; i < panes.length; i += 1) {
    const x = (panes[i - 1][1] + panes[i][0]) / 2;
    const lean = bar(g, [x, CAB.sill, frontAt(CAB.sill) - 0.03], [x, CAB.head, frontAt(CAB.head) - 0.03], 0.09, mats.frame, 0.05);
    lean.geometry = roundedBox(0.09, 0.05, lean.geometry.parameters.depth, 0.02, 2);
  }
  put(g, roundedBox(IN.x1 - IN.x0, 0.03, 0.12, 0.013, 2), mats.frame, (IN.x0 + IN.x1) / 2, CAB.sill + 0.015, frontAt(CAB.sill) - 0.05);

  // The doorway to the mess, from the cab's side: its jambs' lining through the bulkhead, a
  // frame proud of the wall and the raised sill (24).
  const [dx0, dx1, , dy1] = doorway;
  const [jx0, jx1, jy1] = [dx0 + 0.003, dx1 - 0.003, dy1 - 0.003];  // the lining 3 mm into the opening, off the mess's own
  for (const x of [jx0, jx1]) plate(g, [[x, FLOOR, BULKHEAD.cab], [x, FLOOR, IN.back], [x, jy1, IN.back], [x, jy1, BULKHEAD.cab]], mats.seal);
  plate(g, [[jx0, jy1, BULKHEAD.cab], [jx1, jy1, BULKHEAD.cab], [jx1, jy1, IN.back], [jx0, jy1, IN.back]], mats.seal);
  for (const x of [dx0 - 0.035, dx1 + 0.035]) put(g, roundedBox(0.07, dy1 - FLOOR + 0.07, 0.04, 0.016, 2), mats.frame, x, (FLOOR + dy1 + 0.07) / 2, IN.back + 0.02);
  put(g, roundedBox(dx1 - dx0 + 0.14, 0.07, 0.04, 0.016, 2), mats.frame, (dx0 + dx1) / 2, dy1 + 0.035, IN.back + 0.02);
  box(g, dx1 - dx0, 0.04, 0.1, mats.dark, (dx0 + dx1) / 2, FLOOR + 0.02, IN.back, false);
  box(g, dx1 - dx0, 0.008, 0.1, mats.yellow, (dx0 + dx1) / 2, FLOOR + 0.044, IN.back, false);
  // A grab handle over the door in the inboard wall.
  grip(g, [IN.x1 - 0.06, DOOR.head + 0.18, DOOR.z0 + 0.1], [IN.x1 - 0.06, DOOR.head + 0.18, DOOR.z1 - 0.1], 0.016, mats.yellow, [0.06, 0, 0]);
}

///////////////
// The panel
///////////////

// The panel under the windscreen: its body, its face, the fittings on it. Moving and changing
// parts go into `live`; their handles are returned.
function panel(g, live, mats, paints, glows) {
  // The body: its outboard end, the front round the kneehole, closed against the chin.
  // Its two ends are solid, each a profile (z, y) run across the cab with its edges turned.
  const along = mount(g, [0, 0, 1], [0, 1, 0], [0, 0, 0]);  // x is z, z is -x
  const under = 0.008;                              // the face's board lies this far into the body
  const profile = [[DESK.z0, FLOOR], [frontAt(FLOOR) - 0.01, FLOOR], [DESK.z1 + 0.01, DESK.top - under], [DESK.z0, DESK.low - under]];
  for (const [x0, x1] of [[DESK.x0, KNEE.x0], [KNEE.x1, DESK.x1]]) put(along, moulded(profile, -x1, -x0, { r: 0.016, ease: 0.012, back: true }), mats.body);
  bar(g, [DESK.x0 - 0.01, DESK.low + 0.01, DESK.z0], [DESK.x0 - 0.01, DESK.top + 0.01, DESK.z1], 0.03, mats.dark, 0.035);
  plate(g, [[KNEE.x0 - 0.02, KNEE.top, DESK.z0 + 0.002], [KNEE.x1 + 0.02, KNEE.top, DESK.z0 + 0.002], [KNEE.x1 + 0.02, DESK.low, DESK.z0 + 0.002], [KNEE.x0 - 0.02, DESK.low, DESK.z0 + 0.002]], mats.body);
  // Its painted front, round the kneehole: a board on each end and one across the top.
  const tall = DESK.low - FLOOR;
  const s = (x) => (DESK.x1 - x) / DESK.wide;
  const t = (y) => (y - FLOOR) / tall;
  const painted = paints.take(DESK.wide, tall, 400, paintDeskFront);
  const facing = (x0, x1, y0, y1) => paints.lay(painted, board(g, mats.paint, [(x0 + x1) / 2, (y0 + y1) / 2, DESK.z0 - 0.004], DESK_RIGHT, [0, 1, 0], x1 - x0, y1 - y0, { part: [s(x1), s(x0), t(y0), t(y1)], lift: 0.004 }));
  facing(KNEE.x1 + 0.014, DESK.x1 - 0.004, FLOOR + 0.012, DESK.low - 0.012);
  facing(DESK.x0 + 0.014, KNEE.x0 - 0.014, FLOOR + 0.012, DESK.low - 0.012);
  facing(KNEE.x0 - 0.008, KNEE.x1 + 0.008, KNEE.top, DESK.low - 0.012);
  louvres(mount(g, DESK_RIGHT, [0, 1, 0], [DESK.x1, DESK.low, DESK.z0 - 0.008]), mats.body, 0.24, 0.126, 0.36, 9, 0.03);
  // The kneehole: its back, sides and roof, dark; the footrest bar across it.
  for (const x of [KNEE.x0, KNEE.x1]) plate(g, [[x, FLOOR, DESK.z0], [x, FLOOR, KNEE.back], [x, KNEE.top, KNEE.back], [x, KNEE.top, DESK.z0]], mats.dark);
  plate(g, [[KNEE.x0, FLOOR, KNEE.back], [KNEE.x1, FLOOR, KNEE.back], [KNEE.x1, KNEE.top, KNEE.back], [KNEE.x0, KNEE.top, KNEE.back]], mats.dark);
  plate(g, [[KNEE.x0, KNEE.top, DESK.z0], [KNEE.x1, KNEE.top, DESK.z0], [KNEE.x1, KNEE.top, KNEE.back], [KNEE.x0, KNEE.top, KNEE.back]], mats.dark);
  tube(g, [KNEE.x0, 5.56, 10.24], [KNEE.x1, 5.56, 10.24], 0.018, mats.steel, 8);
  box(g, DESK.wide, 0.06, 0.02, mats.black, (DESK.x0 + DESK.x1) / 2, FLOOR + 0.03, DESK.z0 - 0.012, false);

  // The face, painted, with a raised lip along its front edge and a coaming at its top.
  const face = paints.take(DESK.wide, DESK.long, 900, paintDesk);
  paints.lay(face, board(g, mats.paint, onDesk(DESK.wide / 2, DESK.long / 2), DESK_RIGHT, DESK_UP, DESK.wide, DESK.long, { deep: 0.014 }));
  raise(mount(g, DESK_RIGHT, DESK_UP, onDesk(0, 0)), mats.paint, paints, face, DESK_PLATES);
  // The rotary switch and the stop button each have a plate of their own on that.
  const own = ([u, v], half) => [u - half, v - half, u + half, v + half];
  raise(mount(g, DESK_RIGHT, DESK_UP, onDesk(0, 0), RAISED), mats.paint, paints, face, [own(LAY.rotary, 0.066), own(LAY.stop, 0.048)], { lift: 0.004, r: 0.008 });
  bar(g, [DESK.x0, DESK.low + 0.01, DESK.z0 - 0.015], [DESK.x1, DESK.low + 0.01, DESK.z0 - 0.015], 0.04, mats.dark, 0.035);
  bar(g, [DESK.x0, DESK.top + 0.012, DESK.z1 + 0.02], [DESK.x1, DESK.top + 0.012, DESK.z1 + 0.02], 0.05, mats.dark, 0.025);

  // Fittings on the face, built in its own terms (x across from the inboard end, y up the face).
  // They stand on its raised plates.
  const at = mount(g, DESK_RIGHT, DESK_UP, onDesk(0, 0), RAISED);
  const moving = mount(live, DESK_RIGHT, DESK_UP, onDesk(0, 0), RAISED);
  const on = (u, v) => [u, -v];
  const cylZ = (parent, r, h, material, u, v, lift, segments = 12) => {
    const mesh = cyl(parent, r, r, h, material, ...on(u, v), lift + h / 2, segments, false);
    mesh.rotation.x = Math.PI / 2;
    return mesh;
  };
  // The dials' bezels; their needles move (live).
  const needles = {};
  for (const [name, dial] of [['forge', LAY.forge], ['rpm', LAY.rpm]]) {
    const ring = new THREE.Mesh(ringGeometry(dial.r * 2.2, dial.r * 2.2, 0.012, dial.r * 1.1, 0.018, 6), mats.steel);
    ring.position.set(...on(...dial.at), 0);
    at.add(ring);
    lens(at, mats.glass, ...on(...dial.at), 0.008, dial.r * 1.08);
    const pivot = new THREE.Group();
    pivot.position.set(...on(...dial.at), 0.008);
    moving.add(pivot);
    box(pivot, 0.006, dial.r * 0.82, 0.003, mats.red, 0, dial.r * 0.36, 0, false);
    cylZ(pivot, 0.008, 0.006, mats.black, 0, 0, 0, 10);
    needles[name] = pivot;
  }
  // The GRAPPLE readout and the labelled readouts, glowing.
  const glowOn = ([u0, v0, u1, v1], draw) => bezel(at, mats.black, (u0 + u1) / 2, -(v0 + v1) / 2, u1 - u0, v1 - v0) && glows.lay(glows.take(u1 - u0, v1 - v0, 900, draw), quad(at, mats.shine, [(u0 + u1) / 2, -(v0 + v1) / 2, 0.003], [1, 0, 0], [0, 1, 0], u1 - u0, v1 - v0));
  glowOn(LAY.clamp, readout('CLAMP SAFE'));
  ['062', '000', '41'].forEach((figure, i) => {
    const v = LAY.rows[1] + 0.03 + i * 0.13 + 0.008;
    glowOn([LAY.rows[0] + 0.006, v + 0.006, LAY.rows[2] - 0.006, v + 0.064], readout(figure, i === 2 ? PAL.amber : PHOSPHOR));
  });
  // Toggles: a nut and a bat leaning up.
  const toggle = (u, v) => {
    put(at, knob(0.0095, 0.008, 0.003, 2), mats.steel, ...on(u, v));
    const bat = cyl(at, 0.0052, 0.0034, 0.03, mats.steel, ...on(u, v - 0.006), 0.02, 8, false);
    bat.rotation.x = Math.PI / 2 - 0.45;
    ball(at, 0.0056, mats.steel, ...on(u, v - 0.0125), 0.0335, 8, 5, false);
  };
  for (let j = 0; j < LAY.toggles.n[1]; j += 1) for (let i = 0; i < LAY.toggles.n[0]; i += 1) toggle(LAY.toggles.at[0] + i * LAY.toggles.step[0], LAY.toggles.at[1] + j * LAY.toggles.step[1]);
  for (let i = 0; i < LAY.under.n; i += 1) toggle(LAY.under.from + ((LAY.under.to - LAY.under.from) * i) / (LAY.under.n - 1), LAY.under.v);
  // The rotary switch: a fluted knob with a pointer (25).
  put(at, knob(0.034, 0.03, 0.007, 5), mats.black, ...on(...LAY.rotary));
  put(at, knob(0.024, 0.014, 0.004), mats.steel, ...on(...LAY.rotary), 0.03);
  for (let i = 0; i < 12; i += 1) ball(at, 0.0045, mats.black, LAY.rotary[0] + Math.cos((i * TAU) / 12) * 0.033, -LAY.rotary[1] + Math.sin((i * TAU) / 12) * 0.033, 0.013, 6, 4, false).scale.z = 2.4;
  box(at, 0.008, 0.03, 0.006, mats.shine, ...on(LAY.rotary[0], LAY.rotary[1] - 0.012), 0.046, false);
  // The stop button: a red mushroom.
  put(at, knob(0.026, 0.012, 0.003), mats.dark, ...on(...LAY.stop));
  put(at, moulded(oblong(0.064, 0.064), 0, 0.022, { r: 0.032, ease: 0.0105, curve: 5, turns: 3, back: true }), mats.red, ...on(...LAY.stop), 0.01);
  // The recall: a green button in a guard ring; the button moves (live) and is the control.
  const guard = new THREE.Mesh(ringGeometry(0.086, 0.086, 0.01, 0.043, 0.03, 6), mats.yellow);
  guard.position.set(...on(...LAY.recall), 0);
  at.add(guard);
  const recall = cylZ(moving, 0.034, 0.024, mats.lampGreen, ...LAY.recall, 0.004, 16);
  recall.name = 'tug-recall';
  // The comms screen's bezel and the screen itself (the control), painted with the sessions.
  const { u: su, v: sv, w: sw, h: sh } = LAY.screen;
  put(at, ringGeometry(sw, sh, 0.018, 0.012, 0.022), mats.dark, ...on(su, sv));
  const texture = canvasTex(560, 374, () => {});
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }));
  screen.position.set(...on(su, sv), 0.006);
  screen.name = 'tug-status';
  moving.add(screen);

  // The throttle quadrant at the pilot's right hand: a housing standing up off the face with its
  // gate on top, and the three levers in it (the control), thrown forward to take off.
  const qx = DESK.x1 - (LAY.quadrant + DESK.wide) / 2;
  const qw = DESK.wide - LAY.quadrant - 0.02;
  const q = { z0: DESK.z0 + 0.01, z1: DESK.z1 - 0.2, top: 6.22 };
  put(along, moulded([[q.z0, DESK.low - 0.03], [q.z1, deskY(q.z1) - 0.03], [q.z1, q.top], [q.z0, q.top]], -(qx + qw / 2), -(qx - qw / 2), { r: 0.018, ease: 0.014, curve: 4, turns: 3, back: true }), mats.dark);
  paints.lay(paints.take(qw, q.z1 - q.z0, 900, paintQuadrant), board(g, mats.paint, [qx, q.top + 0.001, (q.z0 + q.z1) / 2], DESK_RIGHT, [0, 0, 1], qw - 0.022, q.z1 - q.z0 - 0.022, { lift: 0.003, deep: 0.008 }));
  const throttle = new THREE.Group();
  throttle.name = 'tug-throttle';
  throttle.position.set(qx, q.top - 0.02, (q.z0 + q.z1) / 2);
  live.add(throttle);
  [0.06, 0.115, 0.17].map((u) => qx + qw / 2 - u).forEach((x, i) => {
    put(throttle, roundedBox(0.014, 0.17, 0.018, 0.006), mats.steel, x - qx, 0.1, 0);
    ball(throttle, 0.024, i === 1 ? mats.red : mats.black, x - qx, 0.19, 0, 18, 12, false).scale.set(1, 0.8, 1.15);
    box(throttle, 0.03, 0.008, 0.012, mats.yellow, x - qx, 0.172, 0.02, false);
  });
  box(throttle, qw - 0.02, 0.024, 0.024, mats.dark, 0, 0.02, 0, false);

  // The docking display on its pedestal at the inboard end (26): a yellow box turned toward the
  // helm and the grapple station, the arm camera's picture in it (a screen the room maps).
  const foot = onDesk((LAY.dock[0] + LAY.dock[2]) / 2, (LAY.dock[1] + LAY.dock[3]) / 2);
  const looks = new THREE.Vector3(-3.05, 6.85, 9.45).sub(new THREE.Vector3(...foot));
  const dock = new THREE.Group();
  dock.position.set(foot[0], foot[1] + 0.2, foot[2]);
  dock.rotation.set(0, Math.atan2(looks.x, looks.z), 0);
  g.add(dock);
  for (const side of [-1, 1]) {
    cyl(dock, 0.016, 0.016, 0.22, mats.steel, side * 0.09, -0.11, -0.05, 8, false);
    cyl(dock, 0.03, 0.03, 0.03, mats.yellow, side * 0.09, -0.06, -0.05, 10, false);
  }
  const housing = { w: 0.36, h: 0.27, d: 0.12 };
  put(dock, roundedBox(housing.w, housing.h, housing.d, 0.024, 2), mats.yellow, 0, housing.h / 2, -housing.d / 2);
  paints.lay(paints.take(housing.w, housing.h, 900, paintDock), board(dock, mats.paint, [0, housing.h / 2, 0.002], [1, 0, 0], [0, 1, 0], housing.w - 0.016, housing.h - 0.016, { r: 0.018, deep: 0.026, ease: 0.004, part: [0.022, 0.978, 0.03, 0.97] }));
  put(dock, ringGeometry(0.3, 0.168, 0.012, 0.008, 0.01), mats.black, 0, housing.h - 0.13, 0.002);
  const picture = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.168), basic('#05100C', { fog: false }));
  picture.position.set(0, housing.h - 0.13, 0.006);
  picture.userData.outside = 'screen';
  dock.add(picture);
  put(dock, roundedBox(0.34, 0.03, 0.06, 0.012), mats.yellow, 0, housing.h + 0.015, 0);
  for (let i = 0; i < 3; i += 1) put(dock, knob(0.013, 0.02, 0.004), mats.black, -0.1 + i * 0.1, 0.03, 0.002);

  // The coaming: the compass in its brass housing (29) and the warning lamp.
  const compass = [-3.86, DESK.top + 0.03, DESK.z1 + 0.005];
  cyl(g, 0.055, 0.065, 0.05, mats.brass, compass[0], compass[1], compass[2], 14, false);
  ball(g, 0.05, basic('#2A4A5A', { opacity: 0.55, fog: false }), compass[0], compass[1] + 0.03, compass[2], 24, 12, false).scale.y = 0.7;
  const warnAt = [-3.16, DESK.top + 0.04, DESK.z1 + 0.005];
  cyl(g, 0.03, 0.035, 0.03, mats.dark, warnAt[0], warnAt[1] - 0.015, warnAt[2], 12, false);
  const warn = basic('#5A3A08', { fog: false });
  ball(g, 0.026, warn, warnAt[0], warnAt[1] + 0.01, warnAt[2], 18, 10, false);
  const halo = glow(g, PAL.lampRed, 0.22, warnAt[0], warnAt[1] + 0.02, warnAt[2], 0);

  return { needles, recall, screen: { mesh: screen, texture, shown: '' }, throttle, warn: { material: warn, halo } };
}

///////////////
// Overhead
///////////////

// The breaker panel over the seat and the hood of repeater dials over the windscreen; the lamp
// strip down the ceiling and the caged lamp over the doorway.
function overhead(g, mats, paints) {
  // The breaker panel: a box hung from the ceiling, its face tilted down and aft.
  const ceil = (z) => cabCeiling(z) - 0.005;
  const along = mount(g, [0, 0, 1], [0, 1, 0], [0, 0, 0]);  // x is z, z is -x
  put(along, moulded([[OVER.z0, OVER.aft], [OVER.z1, OVER.fore], [OVER.z1, ceil(OVER.z1)], [OVER.z0, ceil(OVER.z0)]], -OVER.x1, -OVER.x0, { r: 0.02, ease: 0.016, curve: 4, turns: 3, back: true }), mats.body);
  const across = OVER.x1 - OVER.x0;
  const long = Math.hypot(OVER.z1 - OVER.z0, OVER.aft - OVER.fore);
  const aftward = [0, OVER.aft - OVER.fore, OVER.z0 - OVER.z1];
  const mid = [(OVER.x0 + OVER.x1) / 2, (OVER.aft + OVER.fore) / 2 - 0.002, (OVER.z0 + OVER.z1) / 2];
  const breakers = paints.take(across, long, 650, paintOverhead);
  paints.lay(breakers, board(g, mats.paint, mid, [-1, 0, 0], aftward, across - 0.03, long - 0.03, { part: [0.015 / across, 1 - 0.015 / across, 0.015 / long, 1 - 0.015 / long], lift: 0.002 }));
  raise(mount(g, [-1, 0, 0], aftward, [OVER.x1, OVER.aft, OVER.z0], 0.004), mats.paint, paints, breakers, [[0.03, 0.04, across - 0.03, 0.4], [0.03, 0.43, across - 0.03, 0.72]]);
  // The four main breakers: heavy toggles between guards, a lamp over each; the small breakers.
  const face = mount(g, [-1, 0, 0], aftward, [OVER.x1, OVER.aft, OVER.z0], 0.004 + RAISED);
  const on = (u, v) => [u, -v];
  for (let i = 0; i < 4; i += 1) {
    const u = 0.11 + i * 0.16;
    for (const side of [-1, 1]) box(face, 0.008, 0.11, 0.035, mats.dark, ...on(u + side * 0.03, 0.21), 0.0175, false);
    box(face, 0.022, 0.06, 0.022, i === 0 ? mats.yellow : mats.black, ...on(u, 0.2), 0.03, false).rotation.x = 0.5;
    indicator(face, mats, i === 3 ? mats.lampGreen : mats.amber, ...on(u, 0.125));
  }
  for (let i = 0; i < 6; i += 1) put(face, knob(0.014, 0.022, 0.004), mats.black, ...on(0.075 + i * 0.11, 0.56));

  // The hood of repeater dials hung over the windscreen: a box from the ceiling, its face to the
  // pilot, a glass ring round each dial.
  const top = cabCeiling(HOOD.z) - 0.005;
  const hw = HOOD.x1 - HOOD.x0;
  const hh = top - HOOD.low - 0.03;
  const z = HOOD.z;
  put(g, roundedBox(hw, top - HOOD.low, HOOD.deep, 0.02, 2), mats.body, (HOOD.x0 + HOOD.x1) / 2, (HOOD.low + top) / 2, z + HOOD.deep / 2);
  const dials = paints.take(hw, hh, 700, paintHood);
  paints.lay(dials, board(g, mats.paint, [(HOOD.x0 + HOOD.x1) / 2, HOOD.low + 0.015 + hh / 2, z - 0.003], [-1, 0, 0], [0, 1, 0], hw - 0.02, hh, { part: [0.01 / hw, 1 - 0.01 / hw, 0, 1] }));
  raise(mount(g, [-1, 0, 0], [0, 1, 0], [HOOD.x1, HOOD.low + 0.015 + hh, z - 0.003]), mats.paint, paints, dials, REPEATERS.map((_, i) => [DIAL.first + i * DIAL.step - 0.15, 0.02, DIAL.first + i * DIAL.step + 0.17, hh - 0.02]));
  const front = mount(g, [-1, 0, 0], [0, 1, 0], [HOOD.x1, HOOD.low + 0.015 + hh, z - 0.003], RAISED);
  REPEATERS.forEach((dial, i) => {
    const ring = new THREE.Mesh(ringGeometry(DIAL.r * 2.2, DIAL.r * 2.2, 0.014, DIAL.r * 1.1, 0.022, 6), mats.steel);
    ring.position.set(DIAL.first + i * DIAL.step, -hh / 2, 0);
    front.add(ring);
    lens(front, mats.glass, DIAL.first + i * DIAL.step, -hh / 2, 0.008, DIAL.r * 1.08);
  });
  box(g, hw + 0.04, 0.03, HOOD.deep + 0.02, mats.dark, (HOOD.x0 + HOOD.x1) / 2, HOOD.low - 0.015, z + HOOD.deep / 2, false);
  // Its downlight on the underside, over the panel.
  box(g, 0.9, 0.012, 0.06, mats.tube, -3.6, HOOD.low - 0.034, z + 0.06, false);

  // The lamp strip down the ceiling: a housing, its diffuser and end caps (30); the caged lamp over
  // the switchboard at the back.
  const strip = { x: -3.55, z0: 7.4, z1: 9.5 };
  bar(g, [strip.x, cabCeiling(strip.z0) - 0.035, strip.z0], [strip.x, cabCeiling(strip.z1) - 0.035, strip.z1], 0.2, mats.dark, 0.07);
  bar(g, [strip.x, cabCeiling(strip.z0) - 0.073, strip.z0 + 0.06], [strip.x, cabCeiling(strip.z1) - 0.073, strip.z1 - 0.06], 0.15, mats.tube, 0.012);
  for (const sz of [strip.z0 + 0.02, strip.z1 - 0.02]) box(g, 0.22, 0.08, 0.04, mats.frame, strip.x, cabCeiling(sz) - 0.04, sz, false);
  const cage = [-3.75, 7.72, IN.back + 0.1];
  box(g, 0.16, 0.12, 0.06, mats.dark, cage[0], cage[1], IN.back + 0.03, false);
  ball(g, 0.05, mats.tube, cage[0], cage[1] - 0.02, cage[2], 18, 12, false);
  for (let a = 0; a < 4; a += 1) {
    const dx = Math.cos((a * Math.PI) / 2) * 0.065;
    const dz = Math.sin((a * Math.PI) / 2) * 0.04;
    bar(g, [cage[0] + dx, cage[1] + 0.05, cage[2] + dz], [cage[0] + dx, cage[1] - 0.08, cage[2] + dz], 0.008, mats.dark);
  }
}

///////////////
// The seat
///////////////

// The helm seat (27, 28, 34): a pedestal on a five-armed foot, a shaped cushion with rolled
// sides, a back with a pad between two wrapped bolsters, a small headrest in the trim colour (low,
// so the panel shows over it from behind), a four-point harness, armrests with their controls, a
// footrest ring, all inside the plan's blocks round the seated eye. The part's own origin is the
// middle of its back, so the room can point at it.
function seat(zone, mats, paints) {
  const group = new THREE.Group();
  group.name = 'tug-seat';
  const { x, z } = SEAT;
  group.position.set(x, SEAT.cushion + 0.34, z - 0.26);
  zone.add(group);
  const body = new THREE.Group();
  body.position.set(-group.position.x, -group.position.y, -group.position.z);
  group.add(body);
  cyl(body, 0.07, 0.09, 0.04, mats.dark, x, FLOOR + 0.02, z, 14, false);
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * TAU;
    bar(body, [x, FLOOR + 0.045, z], [x + Math.sin(a) * 0.23, FLOOR + 0.02, z + Math.cos(a) * 0.23], 0.04, mats.dark, 0.035);
  }
  cyl(body, 0.07, 0.08, 0.2, mats.black, x, FLOOR + 0.13, z, 14, false);
  cyl(body, 0.045, 0.045, 0.22, mats.steel, x, FLOOR + 0.32, z, 14, false);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 8, 32), mats.steel);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, FLOOR + 0.24, z);
  body.add(ring);
  for (const a of [0, TAU / 3, (2 * TAU) / 3]) bar(body, [x, FLOOR + 0.24, z], [x + Math.sin(a) * 0.17, FLOOR + 0.24, z + Math.cos(a) * 0.17], 0.012, mats.steel);
  box(body, 0.4, 0.05, 0.4, mats.dark, x, SEAT.pan, z, false);
  // The cushion, its edges rolled, a roll along each side and a kick at the front (28, 34).
  const cushion = new THREE.Mesh(stuffed(0.5, 0.52, 0.12, [-0.36, 0.36]), mats.leather);
  cushion.rotation.x = -Math.PI / 2;
  cushion.position.set(x, SEAT.cushion - 0.05, z + 0.01);
  body.add(cushion);
  for (const side of [-1, 1]) {
    put(body, new THREE.CapsuleGeometry(0.042, 0.39, 5, 16), mats.leather, x + side * 0.255, SEAT.cushion - 0.005, z + 0.01).rotation.x = Math.PI / 2;
  }
  // The back, leaning back a little: a pad, a bolster each side wrapped forward, its shell behind.
  const lean = 0.12;
  const back = new THREE.Mesh(stuffed(0.36, 0.66, 0.12, [-0.33, 0.33]), mats.leather);
  back.rotation.x = -lean;
  back.position.set(x, SEAT.cushion + 0.34, z - 0.26);
  body.add(back);
  for (const side of [-1, 1]) {
    const bolster = new THREE.Mesh(stuffed(0.11, 0.63, 0.17), mats.leather);
    bolster.rotation.set(-lean, side * 0.5, 0);
    bolster.position.set(x + side * 0.215, SEAT.cushion + 0.33, z - 0.235);
    body.add(bolster);
  }
  // Its shell is one pressing: round corners, turned edges, two ribs down it.
  const shellBack = put(body, moulded(oblong(0.46, 0.58), -0.017, 0.017, { r: 0.075, ease: 0.013, curve: 5, turns: 3, back: true }), mats.dark, x, SEAT.cushion + 0.32, z - 0.33);
  shellBack.rotation.x = -lean;
  for (const side of [-1, 1]) put(shellBack, new THREE.CapsuleGeometry(0.014, 0.36, 4, 12), mats.dark, side * 0.12, 0, -0.014);
  // The headrest on two short posts, small and low (its top under the standing eye's line to the panel).
  for (const side of [-1, 1]) bar(body, [x + side * 0.06, SEAT.cushion + 0.58, z - 0.31], [x + side * 0.06, SEAT.cushion + 0.64, z - 0.318], 0.012, mats.steel);
  const head = new THREE.Mesh(moulded(oblong(0.18, 0.09), -0.0375, 0.0375, { r: 0.044, ease: 0.032, curve: 5, turns: 4, back: true }), mats.accent);
  head.rotation.x = -lean;
  head.position.set(x, SEAT.cushion + 0.66, z - 0.325);
  body.add(head);
  // The harness: two shoulder straps down the back to the buckle, a lap belt from each side, the
  // buckle and the adjusters (28, 34).
  const buckle = [x, SEAT.cushion + 0.012, z + 0.02];
  for (const side of [-1, 1]) {
    bar(body, [x + side * 0.11, SEAT.cushion + 0.6, z - 0.27], [x + side * 0.03, buckle[1] + 0.02, buckle[2] - 0.05], 0.045, mats.strap, 0.012);
    bar(body, [x + side * 0.26, SEAT.cushion + 0.015, z - 0.06], [x + side * 0.04, buckle[1], buckle[2]], 0.045, mats.strap, 0.012);
    box(body, 0.06, 0.022, 0.03, mats.steel, x + side * 0.11, SEAT.cushion + 0.57, z - 0.275, false).rotation.x = -lean;
    box(body, 0.05, 0.02, 0.04, mats.steel, x + side * 0.26, SEAT.cushion + 0.02, z - 0.06, false);
  }
  box(body, 0.085, 0.024, 0.06, mats.steel, buckle[0], buckle[1] + 0.012, buckle[2], false);
  box(body, 0.03, 0.026, 0.03, mats.red, buckle[0], buckle[1] + 0.03, buckle[2], false);
  // The armrests: an upright from the pan, a pad, its controls on top.
  for (const side of [-1, 1]) {
    const ax = x + side * 0.3;
    bar(body, [ax, SEAT.pan, z - 0.14], [ax, SEAT.cushion + 0.2, z - 0.14], 0.03, mats.dark, 0.05);
    box(body, 0.07, 0.03, 0.08, mats.dark, x + side * 0.235, SEAT.pan + 0.01, z - 0.14, false);
    const pad = new THREE.Mesh(stuffed(0.08, 0.37, 0.052, [], 8), mats.leather);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(ax, SEAT.cushion + 0.225, z + 0.01);
    body.add(pad);
    paints.lay(paints.take(0.056, 0.2, 900, paintArm(-side)), board(body, mats.paint, [ax, SEAT.cushion + 0.2505, z + 0.06], [-1, 0, 0], [0, 0, 1], 0.056, 0.2, { lift: 0.004, deep: 0.02 }));
  }
  // The pilot's right armrest carries a small joystick at its end (28).
  const jx = x - 0.3;
  cyl(body, 0.018, 0.022, 0.02, mats.black, jx, SEAT.cushion + 0.262, z + 0.17, 10, false);
  tube(body, [jx, SEAT.cushion + 0.27, z + 0.17], [jx, SEAT.cushion + 0.33, z + 0.18], 0.009, mats.black, 12);
  ball(body, 0.016, mats.red, jx, SEAT.cushion + 0.335, z + 0.182, 14, 10, false);
  return group;
}

///////////////
// The grapple station
///////////////

// A waist-high bench along the inboard wall whose top slopes up to the wall: its body, the painted
// top and front. Returns the mount on its top (x forward along it, y up the slope).
function bench(g, mats, paints, b, paintTop, paintFront, { topPlates, frontPlates = [], slats }) {
  const top = [[b.x0, b.low, b.z0], [b.x1, b.high, b.z0], [b.x1, b.high, b.z1], [b.x0, b.low, b.z1]];
  const under = 0.006;
  put(g, moulded([[b.x0, FLOOR], [b.x1, FLOOR], [b.x1, b.high - under], [b.x0, b.low - under]], b.z0, b.z1, { r: 0.018, ease: 0.014, turns: 3, back: true }), mats.body);
  const along = b.z1 - b.z0;
  const centre = top.reduce((sum, p) => sum.map((v, i) => v + p[i] / 4), [0, 0, 0]);
  const inset = 0.01;
  const within = (w, h) => [inset / w, 1 - inset / w, inset / h, 1 - inset / h];
  const above = paints.take(along, b.long, 800, paintTop);
  paints.lay(above, board(g, mats.paint, centre, [0, 0, 1], benchUp(b), along - inset * 2, b.long - inset * 2, { part: within(along, b.long), lift: 0.002 }));
  raise(mount(g, [0, 0, 1], benchUp(b), [b.x1, b.high, b.z0], 0.002), mats.paint, paints, above, topPlates);
  const tall = b.low - FLOOR;
  const before = paints.take(along, tall, 500, paintFront);
  paints.lay(before, board(g, mats.paint, [b.x0 - 0.003, (FLOOR + b.low) / 2, (b.z0 + b.z1) / 2], [0, 0, 1], [0, 1, 0], along - inset * 2, tall - inset * 2, { part: within(along, tall), lift: 0.003 }));
  const front = mount(g, [0, 0, 1], [0, 1, 0], [b.x0 - 0.006, b.low, b.z0]);
  raise(front, mats.paint, paints, before, frontPlates);
  louvres(front, mats.body, along / 2, slats.v, along - slats.in * 2, slats.n, slats.step, 0.018);
  bar(g, [b.x0 - 0.012, b.low, b.z0], [b.x0 - 0.012, b.low, b.z1], 0.03, mats.dark, 0.03);
  return mount(g, [0, 0, 1], benchUp(b), [b.x1, b.high, b.z0], 0.002 + RAISED);
}

// The grapple station: the translation controller, the grapple lever and its lamps, the
// rotational hand controller, the arm's readouts. The lever is the control; the lamps say which
// pose it asks for.
function station(g, live, mats, paints, glows) {
  const at = bench(g, mats, paints, BENCH, paintBench, paintBenchFront, { topPlates: BENCH_PLATES, frontPlates: [BENCH_READOUTS], slats: { v: 0.465, n: 4, step: 0.025, in: 0.1 } });
  const on = (u, v) => [u, -v];
  // The translation controller: a square boot and a knob on a short stem (31).
  put(at, roundedBox(0.13, 0.13, 0.03, 0.012, 2), mats.black, ...on(0.19, 0.26), 0.01);
  cyl(at, 0.012, 0.016, 0.06, mats.dark, ...on(0.19, 0.26), 0.05, 8, false).rotation.x = Math.PI / 2;
  put(at, roundedBox(0.052, 0.052, 0.036, 0.013, 2), mats.black, ...on(0.19, 0.26), 0.095);
  // The rotational hand controller: a pistol grip leaning forward on its boot, a red trigger
  // and a thumb hat on top (30, 31).
  const hand = new THREE.Group();
  hand.position.set(...on(0.79, 0.26), 0);
  at.add(hand);
  put(hand, knob(0.06, 0.018, 0.007, 6), mats.black);
  put(hand, knob(0.048, 0.034, 0.012, 6), mats.black);
  const pistol = new THREE.Group();
  pistol.position.set(0, 0, 0.03);
  pistol.rotation.set(0.25, 0, 0);
  hand.add(pistol);
  const palm = put(pistol, new THREE.CapsuleGeometry(0.021, 0.1, 5, 16), mats.black, 0, 0, 0.065);
  palm.rotation.x = Math.PI / 2;
  palm.scale.z = 1.35;
  put(pistol, roundedBox(0.05, 0.075, 0.037, 0.016, 2), mats.black, 0, 0.012, 0.14);
  put(pistol, roundedBox(0.012, 0.02, 0.03, 0.005), mats.red, 0, 0.034, 0.1);
  put(pistol, knob(0.009, 0.012, 0.004, 3), mats.red, 0, 0.012, 0.157);

  // The grapple lever in its gate (the control): a shaft from a boot, a red knob.
  const leverAt = on(0.51, 0.27);
  cyl(at, 0.03, 0.035, 0.02, mats.black, ...leverAt, 0.01, 12, false).rotation.x = Math.PI / 2;
  const frame = mount(live, [0, 0, 1], benchUp(BENCH), [BENCH.x1, BENCH.high, BENCH.z0]);
  const lever = new THREE.Group();
  lever.name = 'tug-arm-lever';
  lever.position.set(...leverAt, 0.012);
  lever.rotation.x = DETENT.stow;
  frame.add(lever);
  cyl(lever, 0.011, 0.013, 0.2, mats.steel, 0, 0, 0.1, 10, false).rotation.x = Math.PI / 2;
  ball(lever, 0.03, mats.red, 0, 0, 0.215, 20, 14, false);
  // Its three lamps, one beside each stop: lit for the pose asked for.
  const lamps = POSES.map((pose, i) => {
    const material = basic('#203026', { fog: false });
    const v = 0.14 + (2 - i) * 0.13;
    cyl(at, 0.017, 0.017, 0.012, mats.dark, ...on(0.43, v), 0.006, 10, false).rotation.x = Math.PI / 2;
    ball(at, 0.014, material, ...on(0.43, v), 0.014, 10, 6, false).scale.z = 0.6;
    return { pose, material };
  });
  // The readouts on its front, glowing.
  const front = mount(g, [0, 0, 1], [0, 1, 0], [BENCH.x0 - 0.006 - RAISED - 0.002, BENCH.low, BENCH.z0]);
  ['034°', '41°', 'SHUT'].forEach((words, i) => {
    glows.lay(glows.take(0.15, 0.06, 700, readout(words, i === 2 ? PAL.amber : PHOSPHOR)), quad(front, mats.shine, [0.2 + i * 0.27, -0.145, 0], [1, 0, 0], [0, 1, 0], 0.15, 0.06));
    bezel(front, mats.black, 0.2 + i * 0.27, -0.145, 0.15, 0.06, -0.001, 0.003);  // shallow: it is read from above
  });
  return { lever, lamps };
}

///////////////
// The back of the cab
///////////////

// The lockers and the first-aid box, the switchboard, the clock, the fire bottle by the door, the
// winch brake console, the checklist at the helm.
function aft(g, mats, paints, glows) {
  const wall = IN.back;
  // Two lockers in the outboard corner, the first-aid box on top of them (29).
  const lockers = { x0: IN.x0, x1: -4.13, top: 7.45, deep: 0.22 };
  const lw = lockers.x1 - lockers.x0;
  box(g, lw, lockers.top - FLOOR, lockers.deep, mats.locker, (lockers.x0 + lockers.x1) / 2, (FLOOR + lockers.top) / 2, wall + lockers.deep / 2, false);
  ['SUITS', 'STORES'].forEach((name, i) => {
    const x = lockers.x0 + (lw * (i + 0.5)) / 2;
    paints.lay(paints.take(lw / 2 - 0.01, lockers.top - FLOOR - 0.08, 260, paintLocker(name)), board(g, mats.paint, [x, (FLOOR + lockers.top) / 2 + 0.02, wall + lockers.deep], [1, 0, 0], [0, 1, 0], lw / 2 - 0.01, lockers.top - FLOOR - 0.08, { lift: 0.014, deep: 0.018, r: 0.018, ease: 0.008 }));
    const doorTall = lockers.top - FLOOR - 0.08;
    const door = mount(g, [1, 0, 0], [0, 1, 0], [x, (FLOOR + lockers.top) / 2 + 0.02 + doorTall / 2, wall + lockers.deep], 0.014);
    for (const v of [0.106, doorTall - 0.334]) louvres(door, mats.locker, 0, v, lw / 2 - 0.13, 7, 0.033)
    const hx = x + (i ? -1 : 1) * (lw / 4 - 0.032);
    grip(g, [hx, 6.37, wall + lockers.deep + 0.045], [hx, 6.51, wall + lockers.deep + 0.045], 0.008, mats.steel, [0, 0, -0.032]);
  });
  box(g, lw + 0.02, 0.04, lockers.deep + 0.02, mats.dark, (lockers.x0 + lockers.x1) / 2, lockers.top + 0.02, wall + lockers.deep / 2, false);
  box(g, lw, 0.08, 0.02, mats.black, (lockers.x0 + lockers.x1) / 2, FLOOR + 0.04, wall + lockers.deep + 0.01, false);
  const aid = [(lockers.x0 + lockers.x1) / 2, lockers.top + 0.17, wall + 0.11];
  put(g, roundedBox(0.3, 0.26, 0.12, 0.022, 2), mats.green, ...aid);
  paints.lay(paints.take(0.28, 0.24, 500, paintFirstAid), board(g, mats.paint, [aid[0], aid[1], aid[2] + 0.062], [1, 0, 0], [0, 1, 0], 0.27, 0.23, { lift: 0.002, r: 0.02 }));
  box(g, 0.08, 0.025, 0.03, mats.dark, aid[0], aid[1] + 0.14, aid[2], false);

  // The switchboard between the lockers and the doorway (41).
  const place = { x0: -4.06, x1: -3.36, y0: 5.95, y1: 7.55 };
  const bw = place.x1 - place.x0;
  const bh = place.y1 - place.y0;
  put(g, roundedBox(bw + 0.04, bh + 0.04, 0.08, 0.018, 2), mats.dark, (place.x0 + place.x1) / 2, (place.y0 + place.y1) / 2, wall + 0.04);
  const switches = paints.take(bw, bh, 500, paintSwitchboard);
  paints.lay(switches, board(g, mats.paint, [(place.x0 + place.x1) / 2, (place.y0 + place.y1) / 2, wall + 0.082], [1, 0, 0], [0, 1, 0], bw - 0.012, bh - 0.012, { lift: 0.004, r: 0.02 }));
  raise(mount(g, [1, 0, 0], [0, 1, 0], [place.x0, place.y1, wall + 0.082], 0.004), mats.paint, paints, switches, [[0.03, 0.03, bw - 0.03, 0.12], [0.03, 0.45, bw - 0.03, 1.1], [0.03, 1.14, bw - 0.03, 1.45]]);
  const sb = mount(g, [1, 0, 0], [0, 1, 0], [place.x0, place.y1, wall + 0.082], 0.004 + RAISED);
  for (const [u, v] of [[0.18, 0.28], [0.48, 0.28]]) {
    const ring = new THREE.Mesh(ringGeometry(0.24, 0.24, 0.014, 0.12, 0.022, 6), mats.steel);
    ring.position.set(u, -v, 0);
    sb.add(ring);
    lens(sb, mats.glass, u, -v, 0.008, 0.118);
    box(sb, 0.006, 0.08, 0.003, mats.black, u + 0.02, -v + 0.03, 0.006, false).rotation.z = -0.5;
  }
  for (let j = 0; j < 4; j += 1) {
    for (let i = 0; i < 5; i += 1) box(sb, 0.03, 0.05, 0.03, j === 0 && i === 0 ? mats.red : mats.black, 0.11 + i * 0.12, -(0.545 + j * 0.15), 0.018, false).rotation.x = -0.35;
  }
  put(sb, roundedBox(0.08, 0.16, 0.06, 0.016, 2), mats.red, 0.58, -1.29, 0.03);
  bezel(sb, mats.black, 0.33, -0.43, 0.2, 0.07);
  glows.lay(glows.take(0.2, 0.07, 700, readout('27.6 V')), quad(sb, mats.shine, [0.33, -0.43, 0.004], [1, 0, 0], [0, 1, 0], 0.2, 0.07));

  // The clock over the doorway (29).
  const clock = [MESS.at[0], FLOOR + MESS.span[1] + 0.25, wall];
  put(g, moulded(oblong(0.25, 0.25), 0, 0.04, { r: 0.125, ease: 0.014, curve: 8, turns: 3 }), mats.brass, ...clock);
  put(g, ringGeometry(0.2, 0.2, 0.016, 0.1, 0.014, 8), mats.brass, clock[0], clock[1], clock[2] + 0.04);
  lens(g, mats.glass, clock[0], clock[1], clock[2] + 0.044, 0.1);
  paints.lay(paints.take(0.22, 0.22, 700, paintClock), board(g, mats.paint, [clock[0], clock[1], clock[2] + 0.042], [1, 0, 0], [0, 1, 0], 0.22, 0.22, { r: 0.11, curve: 8, deep: 0.006 }));

  // The fire bottle in its bracket on the inboard wall aft of the door: a red cylinder with its
  // valve head, its horn and hose, its sign over it (29).
  const bottle = [IN.x1 - 0.1, FLOOR, (IN.back + DOOR.z0 - 0.05) / 2];
  cyl(g, 0.075, 0.075, 0.46, mats.red, bottle[0], bottle[1] + 0.33, bottle[2], 14, false);
  ball(g, 0.075, mats.red, bottle[0], bottle[1] + 0.56, bottle[2], 20, 10, false).scale.y = 0.5;
  cyl(g, 0.025, 0.03, 0.07, mats.black, bottle[0], bottle[1] + 0.62, bottle[2], 10, false);
  bar(g, [bottle[0], bottle[1] + 0.64, bottle[2]], [bottle[0] - 0.06, bottle[1] + 0.66, bottle[2] + 0.02], 0.018, mats.black);
  tube(g, [bottle[0] - 0.02, bottle[1] + 0.6, bottle[2]], [bottle[0] - 0.08, bottle[1] + 0.3, bottle[2] + 0.04], 0.012, mats.black, 12);
  for (const y of [0.25, 0.48]) box(g, 0.17, 0.03, 0.17, mats.dark, bottle[0], bottle[1] + y, bottle[2], false);
  box(g, 0.02, 0.34, 0.06, mats.dark, IN.x1 - 0.01, bottle[1] + 0.37, bottle[2], false);
  paints.lay(paints.take(0.12, 0.12, 500, (pen, w, h) => {
    pen.fillStyle = PAL.red;
    pen.fillRect(0, 0, w, h);
    stencil(pen, 'FIRE', w / 2, h * 0.5, h * 0.36, '#FFFFFF', 'center', w * 0.86);
  }), board(g, mats.paint, [IN.x1 - 0.003, bottle[1] + 0.92, bottle[2]], [0, 0, 1], [0, 1, 0], 0.12, 0.12, { lift: 0.004 }));

  // The winch brake console forward of the door: the drum gauge, the brake handwheel lying flat
  // in red (25, 40), the brake lever, its lamps and the line-out readout.
  const top = bench(g, mats, paints, BRAKE, paintBrake, paintBrakeFront, { topPlates: [[0.014, 0.014, BRAKE.z1 - BRAKE.z0 - 0.014, BRAKE.long - 0.014]], slats: { v: 0.207, n: 6, step: 0.035, in: 0.06 } });
  const on = (u, v) => [u, -v];
  const wheel = new THREE.Group();
  wheel.position.set(...on(...BRAKE_LAY.wheel), 0.05);
  top.add(wheel);
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.01, 8, 32), mats.red));
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * TAU;
    tube(wheel, [0, 0, 0], [Math.cos(a) * 0.085, Math.sin(a) * 0.085, 0], 0.007, mats.red, 10);
  }
  cyl(wheel, 0.022, 0.022, 0.03, mats.red, 0, 0, 0, 12, false).rotation.x = Math.PI / 2;
  cyl(top, 0.012, 0.012, 0.05, mats.dark, ...on(...BRAKE_LAY.wheel), 0.025, 8, false).rotation.x = Math.PI / 2;
  box(top, 0.02, 0.02, 0.14, mats.red, ...on(BRAKE_LAY.handle, 0.22), 0.065, false).rotation.x = -0.4;
  ball(top, 0.022, mats.black, ...on(BRAKE_LAY.handle, 0.17), 0.125, 16, 12, false);
  indicator(top, mats, mats.lampGreen, ...on(BRAKE_LAY.lamps, BRAKE_LAY.on));
  indicator(top, mats, basic('#3A1210', { fog: false }), ...on(BRAKE_LAY.lamps, BRAKE_LAY.off));
  bezel(top, mats.black, BRAKE_LAY.line[0], -BRAKE_LAY.line[1], 0.13, 0.045);
  glows.lay(glows.take(0.13, 0.045, 700, readout('042 m', PAL.amber)), quad(top, mats.shine, [BRAKE_LAY.line[0], -BRAKE_LAY.line[1], 0.003], [1, 0, 0], [0, 1, 0], 0.13, 0.045));

  // The checklist card on a clip on the outboard wall at the helm (32).
  const card = [IN.x0 + 0.012, 6.06, 10.3];
  box(g, 0.012, 0.32, 0.24, mats.dark, card[0] - 0.004, card[1], card[2], false);
  paints.lay(paints.take(0.22, 0.3, 900, paintChecklist), board(g, mats.paint, [card[0] + 0.004, card[1], card[2]], [0, 0, -1], [0, 1, 0], 0.22, 0.3, { lift: 0.002, deep: 0.006, r: 0.008 }));
  box(g, 0.02, 0.02, 0.09, mats.steel, card[0] + 0.012, card[1] + 0.145, card[2], false);
}

///////////////
// The helm and the outboard side
///////////////

// The engine telegraph's face: a cream dial with the seven stops, ahead on the left as the pilot
// sees it from the seat, astern on the right (29).
function paintTelegraph(pen, w, h, k) {
  pen.fillStyle = '#8A6A2A';
  pen.fillRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h / 2;
  const R = Math.min(w, h) * 0.47;
  pen.fillStyle = '#6E521C';
  circle(pen, cx, cy, R);
  pen.fillStyle = '#F1EEE6';
  circle(pen, cx, cy, R * 0.9);
  for (const [a, word] of [[1.2, 'FULL'], [0.8, 'HALF'], [0.4, 'SLOW'], [0, 'STOP'], [-0.4, 'SLOW'], [-0.8, 'HALF'], [-1.2, 'FULL']]) {
    pen.save();
    pen.translate(cx, cy);
    pen.rotate(-a);
    pen.fillStyle = a === 0 ? PAL.red : '#17191C';
    pen.fillRect(-1.5, -R * 0.88, 3, R * 0.12);
    label(pen, k, word, 0, -(R * 0.68) / k, 0.0105, a === 0 ? PAL.red : '#17191C');
    pen.restore();
  }
  label(pen, k, 'AHEAD', cx / k - 0.052, cy / k + 0.07, 0.011, '#17191C');
  label(pen, k, 'ASTERN', cx / k + 0.052, cy / k + 0.07, 0.011, '#17191C');
  label(pen, k, 'ENGINES', cx / k, cy / k + 0.03, 0.01, '#5A3E14');
}

// The radio set's face: a display, a grille, two knobs (the screws and the names painted).
function paintRadio(pen, w, h, k) {
  pen.fillStyle = '#2B3036';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#3D4249';
  pen.fillRect(0.008 * k, 0.008 * k, w - 0.016 * k, h - 0.016 * k);
  pen.fillStyle = '#16181B';
  for (let i = 0; i < 9; i += 1) pen.fillRect(0.012 * k, (0.085 + i * 0.0085) * k, 0.1 * k, 0.0035 * k);
  label(pen, k, 'VHF  MARINE', w / k - 0.1, 0.028, 0.014, '#D6DCE2');
  label(pen, k, 'SQL', w / k - 0.045, h / k - 0.014, 0.011, '#D6DCE2');
  label(pen, k, 'VOL', w / k - 0.105, h / k - 0.014, 0.011, '#D6DCE2');
}

// The chest's drawer fronts: two rows of three, each with its name, a recessed handle.
function paintChest(pen, w, h, k) {
  pen.fillStyle = '#7C848E';
  pen.fillRect(0, 0, w, h);
  const names = ['CHARTS', 'TOOLS', 'SPARES', 'LOGS', 'GLOVES', 'LAMPS'];
  const cw = w / 3;
  const ch = h / 2;
  names.forEach((name, i) => {
    const x = (i % 3) * cw;
    const y = Math.floor(i / 3) * ch;
    pen.fillStyle = '#A3ABB4';
    pen.fillRect(x + 0.012 * k, y + 0.012 * k, cw - 0.024 * k, ch - 0.024 * k);
    pen.strokeStyle = '#4A5159';
    pen.lineWidth = Math.max(2, 0.004 * k);
    pen.strokeRect(x + 0.012 * k, y + 0.012 * k, cw - 0.024 * k, ch - 0.024 * k);
    pen.fillStyle = '#2B3036';
    pen.fillRect(x + cw / 2 - 0.06 * k, y + 0.07 * k, 0.12 * k, 0.018 * k);
    label(pen, k, name, (x + cw / 2) / k, y / k + 0.04, 0.02, '#1A1C1F');
  });
}

// The helm: a wheel on its column on the panel's centre line, in the pilot's hands, the pedals in
// the kneehole, the engine telegraph on its pedestal by the outboard wall (25, 29). The wheel and
// the telegraph's lever are live: they follow the flight.
function helm(g, live, mats, paints) {
  const x = HELM.at[0];
  const base = [x, FLOOR, 9.99];
  const hub = [x, 6.06, 9.95];
  cyl(g, 0.075, 0.09, 0.03, mats.dark, base[0], FLOOR + 0.015, base[2], 14, false);
  bar(g, [base[0], FLOOR + 0.03, base[2]], hub, 0.05, mats.dark, 0.05);
  cyl(g, 0.04, 0.05, 0.05, mats.steel, hub[0], hub[1] - 0.03, hub[2], 12, false);
  const pivot = new THREE.Group();
  pivot.position.set(...hub);
  pivot.rotation.x = 1.14;
  live.add(pivot);
  const wheel = new THREE.Group();
  wheel.name = 'tug-wheel';
  pivot.add(wheel);
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.0125, 10, 40), mats.black));
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU;
    tube(wheel, [0, 0, 0], [Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0], 0.0075, mats.steel, 10);
    ball(wheel, 0.017, mats.black, Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0, 12, 8, false);
  }
  put(wheel, moulded(oblong(0.068, 0.068), -0.016, 0.018, { r: 0.034, ease: 0.01, curve: 6, turns: 3, back: true }), mats.accent);

  // The pedals: a ribbed pad on an arm from the floor, one each side of the column's line.
  for (const px of [x - 0.15, x + 0.15]) {
    bar(g, [px, FLOOR + 0.03, 10.3], [px, FLOOR + 0.12, 10.12], 0.02, mats.steel, 0.02);
    put(g, roundedBox(0.1, 0.016, 0.15, 0.007), mats.black, px, FLOOR + 0.13, 10.1).rotation.x = 0.5;
    for (let r = 0; r < 4; r += 1) box(g, 0.09, 0.006, 0.008, mats.steel, px, FLOOR + 0.142 - r * 0.018, 10.15 - r * 0.036, false).rotation.x = 0.5;
  }

  // The telegraph: a column from the floor, a brass drum facing the helm with its dial, the lever
  // pivoted at its middle and a smaller one beside it.
  const tx = IN.x0 + 0.3;
  const tz = 9.5;
  cyl(g, 0.075, 0.1, 0.04, mats.dark, tx, FLOOR + 0.02, tz, 14, false);
  cyl(g, 0.055, 0.075, 0.66, mats.dark, tx, FLOOR + 0.37, tz, 14, false);
  cyl(g, 0.07, 0.07, 0.02, mats.brass, tx, FLOOR + 0.68, tz, 14, false);
  const drum = mount(g, [0, 0, -1], [0, 1, 0], [tx, 6.1, tz]);
  put(drum, moulded(oblong(0.38, 0.38), -0.05, 0.05, { r: 0.19, ease: 0.018, curve: 9, turns: 3, back: true }), mats.brass);
  put(drum, ringGeometry(0.254, 0.254, 0.018, 0.127, 0.018, 8), mats.brass, 0, 0, 0.049);
  const dial = paints.take(0.26, 0.26, 900, paintTelegraph);
  paints.lay(dial, board(g, mats.paint, [tx + 0.052, 6.1, tz], [0, 0, -1], [0, 1, 0], 0.26, 0.26, { r: 0.13, curve: 8, lift: 0.002, deep: 0.006 }));
  const arm = new THREE.Group();
  arm.name = 'tug-telegraph';
  arm.position.set(tx + 0.075, 6.1, tz);
  live.add(arm);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.15, 14), mats.steel);
  stem.position.y = 0.075;
  arm.add(stem);
  arm.add(new THREE.Mesh(new THREE.SphereGeometry(0.024, 18, 12), mats.black)).position.y = 0.16;
  cyl(arm, 0.028, 0.028, 0.02, mats.steel, 0, 0, 0, 12, false).rotation.z = Math.PI / 2;
  return { wheel, telegraph: arm };
}

// The outboard wall under the windows: a chest of drawers with a marine radio and its handset on
// it, two hard hats, a grab rail, so the first sight from the door reads as a working cab (33).
function outboard(g, mats, paints, glows) {
  const x0 = IN.x0;
  const depth = 0.34;
  const z0 = 7.45;
  const z1 = 8.85;
  const top = FLOOR + 0.64;
  box(g, depth, top - FLOOR, z1 - z0, mats.locker, x0 + depth / 2, (FLOOR + top) / 2, (z0 + z1) / 2, false);
  box(g, depth + 0.03, 0.03, z1 - z0 + 0.03, mats.dark, x0 + depth / 2 + 0.01, top + 0.015, (z0 + z1) / 2, false);
  box(g, 0.02, 0.07, z1 - z0, mats.black, x0 + depth + 0.005, FLOOR + 0.035, (z0 + z1) / 2, false);
  // Six drawer fronts, each a board of its own with a bar handle.
  const [cw, ch] = [z1 - z0, top - FLOOR - 0.08];
  const drawers = paints.take(cw, ch, 420, paintChest);
  const chest = mount(g, [0, 0, -1], [0, 1, 0], [x0 + depth, (FLOOR + 0.07 + top) / 2 + ch / 2, z1]);
  const fronts = Array.from({ length: 6 }, (_, i) => [(i % 3) * (cw / 3), Math.floor(i / 3) * (ch / 2)]);
  raise(chest, mats.paint, paints, drawers, fronts.map(([u, v]) => [u + 0.012, v + 0.012, u + cw / 3 - 0.012, v + ch / 2 - 0.012]), { lift: 0.014, r: 0.016 });
  for (const [u, v] of fronts) grip(chest, [u + cw / 6 - 0.055, -(v + 0.079), 0.034], [u + cw / 6 + 0.055, -(v + 0.079), 0.034], 0.007, mats.steel, [0, 0, -0.022]);
  // The radio set and its handset on a cradle.
  const rz = 7.95;
  const ry = top + 0.03;
  put(g, roundedBox(0.24, 0.17, 0.36, 0.02, 2), mats.dark, x0 + 0.17, ry + 0.085, rz);
  paints.lay(paints.take(0.34, 0.15, 800, paintRadio), board(g, mats.paint, [x0 + 0.29, ry + 0.085, rz], [0, 0, -1], [0, 1, 0], 0.34, 0.15, { lift: 0.001, r: 0.012 }));
  glows.lay(glows.take(0.1, 0.04, 700, readout('CH 16')), quad(g, mats.shine, [x0 + 0.292, ry + 0.12, rz + 0.1], [0, 0, -1], [0, 1, 0], 0.1, 0.04));
  for (const dz of [-0.09, -0.15]) put(mount(g, [0, 0, -1], [0, 1, 0], [x0 + 0.291, ry + 0.045, rz + dz]), knob(0.017, 0.024, 0.005), mats.black);
  put(g, roundedBox(0.06, 0.09, 0.05, 0.014), mats.dark, x0 + 0.2, ry + 0.215, rz + 0.12);
  put(g, roundedBox(0.035, 0.15, 0.05, 0.015, 2), mats.black, x0 + 0.2, ry + 0.27, rz + 0.12).rotation.z = 0.15;
  tube(g, [x0 + 0.2, ry + 0.2, rz + 0.1], [x0 + 0.25, ry + 0.01, rz + 0.19], 0.008, mats.black, 12);
  // Two hard hats on the chest, a pair of gloves between them.
  const hat = (hz, material) => {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.11, 28, 10, 0, TAU, 0, Math.PI / 2), material);
    dome.scale.set(1, 0.85, 1.1);
    dome.position.set(x0 + 0.2, top + 0.03, hz);
    g.add(dome);
    const brim = put(g, new THREE.TorusGeometry(0.114, 0.007, 8, 32), material, x0 + 0.2, top + 0.037, hz);
    brim.rotation.x = Math.PI / 2;
    brim.scale.set(1, 1.1, 1);
    // The ridge over its crown: an arch from front to back, just proud of the dome.
    const ridge = put(g, new THREE.TorusGeometry(0.11, 0.009, 8, 20, Math.PI), material, x0 + 0.2, top + 0.03, hz);
    ridge.rotation.y = Math.PI / 2;
    ridge.scale.set(1.1, 0.86, 1);
  };
  hat(8.5, mats.yellow);
  hat(8.72, mats.accent);
  // A grab rail along the wall over the chest, on two stand-offs.
  grip(g, [x0 + 0.05, 6.22, z0 + 0.05], [x0 + 0.05, 6.22, z1 - 0.05], 0.016, mats.yellow, [-0.05, 0, 0], mats.dark);
}

///////////////
// The cab
///////////////

// The grapple lever's stops, as it leans toward the operator (stow), stands up (reach) or leans
// to the glass (feed); the throttles drawn back to stop and thrown forward to full.
const DETENT = { stow: 0.42, reach: 0, feed: -0.42 };
const REST = -0.45;
const FULL = 0.5;

export function build({ zones, mats: given }) {
  const zone = zones.cab;
  if (!zone) return {};
  const mats = materials(given);
  const paints = sheet(2048, 2048);
  const glows = sheet(1024, 512);
  const fixed = new THREE.Group();
  zone.add(fixed);
  const live = new THREE.Group();
  zone.add(live);
  if (!zone.userData.filled) {
    fixed.add(new THREE.HemisphereLight('#E4E9EF', '#4A4036', 0.6));
    zone.userData.filled = true;
  }

  shell(fixed, mats);
  const desk = panel(fixed, live, mats, paints, glows);
  overhead(fixed, mats, paints);
  const chair = seat(zone, mats, paints);
  const arm = station(fixed, live, mats, paints, glows);
  aft(fixed, mats, paints, glows);
  const steer = helm(fixed, live, mats, paints);
  outboard(fixed, mats, paints, glows);

  // Lighting, warm: the lamp strip down the ceiling, the downlight over the panel, the caged lamp
  // at the back.
  const lamps = {
    strip: lamp(fixed, PAL.warm, 5.2, 7, [-3.55, 7.85, 8.45], 1.6),
    panel: lamp(fixed, PAL.warm, 2.4, 3.6, [-3.5, 7.75, 10.3], 1.6),
    back: lamp(fixed, PAL.warm, 3.2, 5, [-3.75, 7.45, IN.back + 0.35], 1.6),
  };

  // Paint the sheets, then merge: the parts that move each by material within themselves, the
  // rest of the cab by material into a few meshes.
  const painted = paints.finish(mats.paint);
  mats.paint.normalMap = relief(painted.image, { strength: 1.1 });  // screws, engraving and slots stand off the paint
  glows.finish(mats.shine);
  for (const part of [chair, desk.throttle, arm.lever, steer.wheel, steer.telegraph]) compact(part);
  gather(fixed, zone);

  return {
    lever: arm.lever,
    lamps: arm.lamps,
    seat: chair,
    desk,
    wheel: steer.wheel,
    telegraph: steer.telegraph,
    light: lamps,
    arm: { target: POSES[0], grip: ARM.poses.stow.grip, at: -Infinity, count: 0 },
    throw: { from: DETENT.stow, to: DETENT.stow },
    kick: 0,
    now: 0,
  };
}

///////////////
// Controls
///////////////

export const controls = [
  {
    id: 'tug-helm',
    part: 'tug-seat',
    kind: 'seat',
    act: 'sit',
    label: 'Helm seat: sit and fly',
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: HELM.stand },
  },
  {
    id: 'tug-throttle',
    part: 'tug-throttle',
    kind: 'lever',
    act: 'depart',
    label: 'Throttles: take off',
    seconds: 0.8,
    move: (p, own) => {
      if (own) own.kick = Math.max(own.kick ?? 0, Math.sin(Math.PI * p));
    },
  },
  {
    id: 'tug-home',
    part: 'tug-recall',
    kind: 'button',
    act: 'home',
    label: 'Recall: fly home',
    seconds: 0.4,
    move: (p, own) => {
      if (own?.desk?.recall) own.desk.recall.position.z = 0.016 - 0.012 * Math.sin(Math.PI * p);
    },
  },
  {
    id: 'tug-comms',
    part: 'tug-status',
    kind: 'screen',
    act: 'sessions',
    label: 'Comms: sessions',
    seconds: 0.3,
  },
  {
    id: 'tug-arm',
    part: 'tug-arm-lever',
    kind: 'lever',
    label: 'Grapple arm',
    tip: (own) => `Grapple arm: ${own?.arm ? `${own.arm.target}, next ${POSES[(POSES.indexOf(own.arm.target) + 1) % POSES.length]}` : 'stow'}`,
    seconds: 0.6,
    // Each throw steps the arm to its next pose; the lever swings to that pose's stop, and the arm
    // on the hull follows (grapple.js pose()).
    move: (p, own, state) => {
      if (!own?.arm) return;
      if (state && state.count !== own.arm.count) {
        own.throw.from = DETENT[own.arm.target] ?? 0;
        own.arm.count = state.count;
        own.arm.target = POSES[(POSES.indexOf(own.arm.target) + 1) % POSES.length];
        own.arm.grip = ARM.poses[own.arm.target].grip;
        own.arm.at = own.now;
        own.throw.to = DETENT[own.arm.target] ?? 0;
      }
      if (own.lever) own.lever.rotation.x = own.throw.from + (own.throw.to - own.throw.from) * between(p, 0, 1);
    },
  },
];

///////////////
// Every frame
///////////////

export function idle(t, own, drive = {}) {
  if (!own?.arm) return;
  own.now = t;
  const flight = drive.flight ?? 0;
  // The throttles stand forward while the ship flies, and jump forward when thrown.
  const thrown = Math.min(1, Math.max(flight, own.kick ?? 0));
  if (own.desk?.throttle) own.desk.throttle.rotation.x = REST + (FULL - REST) * thrown;
  // The telegraph's lever goes from stop to full ahead with the throttles; the wheel eases about.
  if (own.telegraph) own.telegraph.rotation.x = 1.2 * thrown;
  if (own.wheel) own.wheel.rotation.z = 0.3 * Math.sin(t * 0.45) * flight;
  own.kick = Math.max(0, (own.kick ?? 0) - 0.02);
  // The needles: the furnace steady and hot, the engines' revolutions with the flight.
  const needles = own.desk?.needles;
  if (needles) {
    const at = (f) => -(dialAngle(f) + Math.PI / 2);
    needles.forge.rotation.z = at(0.68 + 0.015 * Math.sin(t * 0.7) + 0.006 * Math.sin(t * 3.1));
    needles.rpm.rotation.z = at(0.12 + 0.7 * flight + 0.01 * Math.sin(t * 5.3));
  }
  // The grapple lamps: the pose asked for lit, blinking while the arm still moves to it.
  const moving = t - own.arm.at < 2.5;
  for (const entry of own.lamps ?? []) {
    const lit = entry.pose === own.arm.target && (!moving || Math.sin(t * TAU * 2.5) > 0);
    entry.material.color.set(lit ? (entry.pose === 'feed' ? PAL.amber : PAL.lampGreen) : '#203026');
  }
  // The warning lamp on the coaming: red and blinking while a session waits on the owner.
  const warn = own.desk?.warn;
  if (warn) {
    const on = !!drive.cloister && Math.sin(t * TAU * 1.6) > 0;
    warn.material.color.set(on ? PAL.lampRed : '#5A3A08');
    warn.halo.material.opacity = on ? 0.75 : 0;
  }
  // The comms screen, painted again only when what it shows changes.
  const screen = own.desk?.screen;
  if (screen) {
    const sessions = drive.sessions ?? [];
    const key = JSON.stringify([drive.phase ?? 'docked', !!drive.empty, sessions.map((entry) => [entry.key, entry.name, entry.status])]);
    if (screen.shown !== key) {
      screen.shown = key;
      const canvas = screen.texture.image;
      const pen = canvas?.width ? canvas.getContext('2d') : null;
      if (pen) {
        paintSessions(pen, canvas.width, canvas.height, { phase: drive.phase ?? 'docked', empty: !!drive.empty, sessions });
        screen.texture.needsUpdate = true;
      }
    }
  }
}

export function cockpit() {
  return {};
}

// A group's meshes, for the tests.
export const meshesOf = (group) => {
  const list = [];
  group.traverse((child) => {
    if (child instanceof THREE.Mesh) list.push(child);
  });
  return list;
};
