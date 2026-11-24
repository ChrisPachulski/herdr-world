// Slave I's cockpit (frames 26-35), up the ladder from the hold: a near-black oval pod, ribbed and
// panelled, barely wider than the two seats that sit side by side in it, the pilot's to starboard
// and the second seat to port and a little aft. Each seat has its round disc headrest framed by a
// ring, dark padding, the upright posts either side with their tan sleeves, and a harness. Before
// them the arched console rises under the canopy's wide oval arch: an arched instrument face before
// each seat, crowded with round red instruments in heavy bezels (a yellow crosshair, an orange
// target), red bar readouts and domed knobs; the pilot's carries the round red targeting scope; a
// strip of white-lit keys runs along the console's lower edge, and a red lens stands on its stalk
// between the faces. The curved yokes stand before both seats, one grip of the pilot's lit red. The
// tall red display is on the starboard wall, the round porthole on the port wall beside the second
// seat, the fold-out panel at that seat's side, and the roof carries its round fitting and two white
// lamp strips. The room is level and never turns: the hull swings about it (flight.js), so what
// the owner sees out of the arch is the hangar, the jump and the system ahead along +z.
//
// Everything is in the room's coordinates, which are the hull's (plan.js): port is +x, so from the
// seats +x is on the left of the view. The many small parts are gathered into one mesh for each
// material, and the displays are drawn again only when what they show changes. Its area and the
// hatch the ladder comes up through are plan.js's (AREAS.cockpit, DOORWAYS.cockpit).
import { THREE, std, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { AREAS as ALL_AREAS, DOORWAYS as ALL_DOORWAYS, DECK, LAYOUT, HELM, SECOND, LADDER } from './plan.js';
import { INSIDE, LAMP, FACE, lit, hash, surfaces, redGauge, barReadout, redScope, bin, quad, block, cube, bar, lampRow, mesh, unit } from './kit.js';
import { SECONDS as JUMP, shine } from './flight.js';

export const AREAS = ALL_AREAS.cockpit;
export const DOORWAYS = ALL_DOORWAYS.cockpit;

// The two seats, as their controls sit the owner in them: the pilot's at the helm, which the ship
// is flown from, and the second seat beside it.
export const SEATS = {
  helm: { eye: HELM.eye, look: HELM.look, helm: true, stand: HELM.stand },
  second: SECOND,
};

const TAU = Math.PI * 2;

///////////////
// Measurements
///////////////

// The pod's section, the same all along it: a superellipse POD.half across, its middle MID over the
// deck's level, rising UP to the roof and running DOWN below the deck, which cuts it.
const POD = {
  z: LAYOUT.pod.z,                                  // its aft wall and the arch's wall
  half: LAYOUT.pod.half,
  mid: 5.6,
  up: LAYOUT.pod.roof - 5.6,
  down: 2.0,
  power: 2.3,
};
const ARCH = { ...LAYOUT.arch, mid: (LAYOUT.arch.sill + LAYOUT.arch.top) / 2, tall: (LAYOUT.arch.top - LAYOUT.arch.sill) / 2, deep: 0.14 };
const RIBS = [3.25, 3.9, 4.65, 5.4];                // the pod's frames, z: clear of the porthole and the display
const CONSOLE = { kick: LAYOUT.console.z[0], ledge: 5.3, foot: DECK + 0.26, lip: DECK + 0.36, sill: ARCH.sill };
const FACES = {                                     // the arched instrument faces, before each seat
  r: 0.42,                                          // the arch's radius, and half the face's width
  rect: 0.12,                                       // the upright part under the arch
  tilt: 0.44,                                       // leaned back toward the canopy
  at: (x) => [x, CONSOLE.lip, CONSOLE.ledge],       // the middle of a face's foot
};
const DISPLAY = { x: LAYOUT.display.x + 0.1, z: LAYOUT.display.z - 0.04, y: LAYOUT.display.y, wide: 0.36, turn: 0.32 };
const PORT = { ...LAYOUT.porthole };
const HATCH = { x: [LAYOUT.ladder.hatch.at[0] - LAYOUT.ladder.hatch.half[0], 1.06], z: [LAYOUT.ladder.hatch.at[1] - LAYOUT.ladder.hatch.half[1], LAYOUT.ladder.hatch.at[1] + LAYOUT.ladder.hatch.half[1]] };

// The pod's wall: its half-width at height y, and the point and inward normal round its section at
// angle a (0 to port at mid height, PI / 2 the roof), `inset` in from the lining.
function halfAt(y) {
  const k = Math.min(1, Math.abs(y - POD.mid) / (y >= POD.mid ? POD.up : POD.down));
  return POD.half * (1 - k ** POD.power) ** (1 / POD.power);
}
function rim(a, inset = 0) {
  const e = 2 / POD.power;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const x = POD.half * Math.sign(c) * Math.abs(c) ** e;
  const h = s >= 0 ? POD.up : POD.down;
  const y = POD.mid + h * Math.sign(s) * Math.abs(s) ** e;
  // The normal of a superellipse, from its gradient, turned inward.
  const gx = (Math.sign(x) * Math.abs(x / POD.half) ** (POD.power - 1)) / POD.half;
  const gy = (Math.sign(y - POD.mid) * Math.abs((y - POD.mid) / h) ** (POD.power - 1)) / h;
  const n = unit([-gx, -gy, 0]);
  return { x: x + n[0] * inset, y: y + n[1] * inset, n };
}
// The angle round the section at which the wall meets the deck to port (and PI less it to
// starboard), and the angles from the deck to starboard, over the roof, to the deck to port.
const FLOOR_A = -Math.asin(((POD.mid - DECK) / POD.down) ** (POD.power / 2));
const SIDES = 30;                                   // segments round the section, deck to deck
const around = (k) => Math.PI - FLOOR_A + ((2 * FLOOR_A - Math.PI) * k) / SIDES;

// The arch's outline, round from the middle of its sill: squarer below its middle, elliptic above;
// `grow` out from it.
function archAt(k, grow = 0) {
  const a = -Math.PI / 2 + k * TAU;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const e = s < 0 ? 2 / 3 : 1;
  return [(ARCH.half + grow) * Math.sign(c) * Math.abs(c) ** e, ARCH.mid + (ARCH.tall + grow) * Math.sign(s) * Math.abs(s) ** e];
}
const ARCH_STEPS = 40;

///////////////
// Building helpers
///////////////

// A frame of reference at `at`, turned rx about x then ry about y: `p` takes a point from it to the
// room, `v` a direction, `axes` its three axes in the room.
function frameOf(at, rx = 0, ry = 0) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(...at);
  const r = new THREE.Matrix4().extractRotation(m);
  const v = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(r).toArray();
  return {
    p: (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(m).toArray(),
    v,
    axes: [v(1, 0, 0), v(0, 1, 0), v(0, 0, 1)],
    quaternion: new THREE.Quaternion().setFromRotationMatrix(r),
  };
}

// One triangle, turned to face `facing`.
function tri(into, a, b, c, facing, uvs = [[0, 0], [1, 0], [0, 1]]) {
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = unit([e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]);
  const flip = n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2] < 0;
  const corners = [a, b, c];
  for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
    into.position.push(...corners[k]);
    into.normal.push(...(flip ? n.map((v) => -v) : n));
    into.uv.push(...uvs[k]);
  }
}

// A flat piece with holes: its outline and holes in its own plane's [u, v], put in the room by
// `place(u, v)`, facing `facing`, its uvs from `uvOf(u, v)`.
function flat(into, outline, holes, place, facing, uvOf = (u, v) => [u, v]) {
  const contour = outline.map(([u, v]) => new THREE.Vector2(u, v));
  const cut = holes.map((hole) => hole.map(([u, v]) => new THREE.Vector2(u, v)));
  const all = [...contour, ...cut.flat()];
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, cut)) {
    const [a, b, c] = [all[i], all[j], all[k]];
    tri(into, place(a.x, a.y), place(b.x, b.y), place(c.x, c.y), facing, [uvOf(a.x, a.y), uvOf(b.x, b.y), uvOf(c.x, c.y)]);
  }
}

// A flat ring about `c` in the plane of axes u and v, facing n: r0 out to r1.
function ring(into, c, [u, v, n], r0, r1, steps = 24) {
  const at = (r, t) => [0, 1, 2].map((d) => c[d] + r * (Math.cos(t) * u[d] + Math.sin(t) * v[d]));
  for (let k = 0; k < steps; k += 1) {
    const [a, b] = [k, k + 1].map((i) => (i / steps) * TAU);
    quad(into, [at(r0, a), at(r1, a), at(r1, b), at(r0, b)], n);
  }
}
// A disc about `c` in the plane of axes u and v, facing n.
function disc(into, c, [u, v, n], r, steps = 24) {
  const at = (t) => [0, 1, 2].map((d) => c[d] + r * (Math.cos(t) * u[d] + Math.sin(t) * v[d]));
  for (let k = 0; k < steps; k += 1) {
    const [a, b] = [k, k + 1].map((i) => (i / steps) * TAU);
    tri(into, c, at(a), at(b), n, [[0.5, 0.5], [0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)], [0.5 + 0.5 * Math.cos(b), 0.5 + 0.5 * Math.sin(b)]]);
  }
}
// A short round drum standing `deep` out from `c` along n: its side, and its face if `front`.
function drum(into, c, axes, r, deep, steps = 20, front = true) {
  const end = [0, 1, 2].map((d) => c[d] + axes[2][d] * deep);
  bar(into, c, end, r, steps);
  if (front) disc(into, end, axes, r, steps);
}
// A dome on `c` in the plane of axes u and v, rising `rise` along n: a knob's cap, a rivet.
function dome(into, c, [u, v, n], r, rise, steps = 10, rows = 3) {
  const at = (t, k) => {
    const phi = (k / rows) * (Math.PI / 2);
    return [0, 1, 2].map((d) => c[d] + r * Math.cos(phi) * (Math.cos(t) * u[d] + Math.sin(t) * v[d]) + rise * Math.sin(phi) * n[d]);
  };
  const normal = (t, k) => {
    const phi = (k / rows) * (Math.PI / 2);
    return unit([0, 1, 2].map((d) => (Math.cos(phi) * (Math.cos(t) * u[d] + Math.sin(t) * v[d])) / r + (Math.sin(phi) * n[d]) / rise));
  };
  for (let k = 0; k < rows; k += 1) {
    for (let i = 0; i < steps; i += 1) {
      const [a, b] = [i, i + 1].map((j) => (j / steps) * TAU);
      quad(into, [at(a, k), at(b, k), at(b, k + 1), at(a, k + 1)], normal((a + b) / 2, k + 0.5), undefined, [normal(a, k), normal(b, k), normal(b, k + 1), normal(a, k + 1)]);
    }
  }
}
// A round bar along a list of points.
function tube(into, points, r, sides = 6) {
  for (let i = 0; i < points.length - 1; i += 1) bar(into, points[i], points[i + 1], r, sides);
}

const LOCAL = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

// A named group at [x, y, z], for a control to point at.
function part(parent, name, at = [0, 0, 0]) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...at);
  parent.add(group);
  return group;
}

///////////////
// Canvas drawings
///////////////

// The pod's lining, a tile 1.2 m square: near-black plates, each recessed with a lit upper edge and
// a dark lower one, bolts at their corners, louvres in some, and a scatter of wear.
function lining(pen, w, h) {
  pen.fillStyle = '#16181B';
  pen.fillRect(0, 0, w, h);
  const rows = [[0, 0.34], [0.34, 0.62], [0.62, 1]];
  rows.forEach(([y0, y1], r) => {
    const cols = r === 1 ? [0, 0.28, 0.72, 1] : [0, 0.5, 1];
    for (let c = 0; c < cols.length - 1; c += 1) {
      const [x0, x1] = [cols[c] * w + 6, cols[c + 1] * w - 6];
      const [t, b] = [y0 * h + 6, y1 * h - 6];
      pen.fillStyle = hash(r * 7 + c, 3) < 0.5 ? '#121417' : '#1B1E22';
      pen.fillRect(x0, t, x1 - x0, b - t);
      pen.fillStyle = 'rgba(120, 130, 142, 0.35)';
      pen.fillRect(x0, t, x1 - x0, 2);
      pen.fillRect(x0, t, 2, b - t);
      pen.fillStyle = 'rgba(0, 0, 0, 0.7)';
      pen.fillRect(x0, b - 2, x1 - x0, 3);
      pen.fillRect(x1 - 2, t, 3, b - t);
      pen.fillStyle = 'rgba(150, 158, 168, 0.3)';
      for (const [bx, by] of [[x0 + 8, t + 8], [x1 - 8, t + 8], [x0 + 8, b - 8], [x1 - 8, b - 8]]) pen.fillRect(bx - 2, by - 2, 4, 4);
      if (hash(r, c + 11) < 0.45) {
        pen.fillStyle = 'rgba(0, 0, 0, 0.55)';
        for (let k = 0; k < 5; k += 1) pen.fillRect(x0 + (x1 - x0) * 0.15, t + (b - t) * (0.25 + k * 0.11), (x1 - x0) * 0.7, (b - t) * 0.04);
      }
    }
  });
  for (let i = 0; i < 160; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(0, 0, 0, 0.25)' : 'rgba(140, 150, 160, 0.12)';
    pen.fillRect(w * hash(i, 61), h * hash(i, 62), 2 + 14 * hash(i, 63), 2);
  }
}

// An instrument face's dark plate, brushed, a little lighter at the top.
function plate(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#2C3035');
  g.addColorStop(1, '#1B1E22');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 220; i += 1) {
    pen.fillStyle = i % 2 ? 'rgba(0, 0, 0, 0.18)' : 'rgba(170, 176, 184, 0.06)';
    pen.fillRect(w * hash(i, 31), h * hash(i, 32), 1 + 20 * hash(i, 33), 1);
  }
}

// The two arched faces, in their own metres: [x, y] of each instrument, x to the right of the
// middle of the face's foot as the seat sees it, y up the face. The pilot's (frames 32, 34): the
// targeting scope with its bar readouts above and below and three domed knobs to its left, a
// crosshair gauge and a target gauge to the left, a small gauge low on the right, a bar readout at
// the top. The second seat's, quieter (frames 27, 30).
const PILOT_FACE = {
  scope: { at: [0.11, 0.24], r: 0.112 },
  gauges: [{ at: [-0.25, 0.3], r: 0.06, symbol: 'cross' }, { at: [-0.25, 0.105], r: 0.062, symbol: 'target' }, { at: [0.33, 0.085], r: 0.034, symbol: '' }],
  bars: [{ at: [0, 0.465], w: 0.16, h: 0.034, level: 0.75 }, { at: [0.11, 0.405], w: 0.15, h: 0.026, level: 0.55 }, { at: [0.11, 0.07], w: 0.15, h: 0.026, level: 0.85 }],
  knobs: [[-0.07, 0.15], [-0.07, 0.235], [-0.07, 0.32]],
};
const SECOND_FACE = {
  scope: null,
  gauges: [{ at: [0.12, 0.25], r: 0.095, symbol: 'sweep', level: 0.18 }, { at: [-0.18, 0.3], r: 0.062, symbol: 'cross' }, { at: [-0.25, 0.1], r: 0.045, symbol: 'target' }],
  bars: [{ at: [0, 0.465], w: 0.16, h: 0.034, level: 0.5 }, { at: [-0.06, 0.11], w: 0.12, h: 0.024, level: 0.65 }, { at: [-0.06, 0.06], w: 0.12, h: 0.024, level: 0.35 }],
  knobs: [[0.3, 0.09], [0.12, 0.08], [0.21, 0.08]],
};

// A face drawn on its canvas, `ppm` pixels a metre: the plate, its seams, its instruments, its small
// red pilot lamps and the bolts round its edge.
function drawFace(face, ppm) {
  return (pen, w, h) => {
    plate(pen, w, h);
    const px = ([x, y]) => [w / 2 + x * ppm, h - y * ppm];
    pen.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(0, h - FACES.rect * ppm);
    pen.lineTo(w, h - FACES.rect * ppm);
    pen.stroke();
    for (const { at, r, symbol, level } of face.gauges) redGauge(pen, ...px(at), r * ppm, symbol, level ?? 0.6);
    for (const { at, w: bw, h: bh, level } of face.bars) barReadout(pen, px(at)[0] - (bw * ppm) / 2, px(at)[1] - (bh * ppm) / 2, bw * ppm, bh * ppm, level, 14);
    if (face.scope) {
      pen.fillStyle = INSIDE.bezel;
      pen.beginPath();
      pen.arc(...px(face.scope.at), face.scope.r * ppm * 1.25, 0, TAU);
      pen.fill();
    }
    pen.fillStyle = LAMP.red;
    for (let k = 0; k < 4; k += 1) {
      pen.beginPath();
      pen.arc(w / 2 + (-0.36 + 0.03 * k) * ppm, h - 0.035 * ppm, 0.006 * ppm, 0, TAU);
      pen.fill();
    }
    pen.fillStyle = '#4A5058';
    for (let k = 0; k < 9; k += 1) {
      const a = Math.PI * (0.08 + (0.84 * k) / 8);
      pen.beginPath();
      pen.arc(w / 2 + Math.cos(a) * (FACES.r - 0.025) * ppm, h - (FACES.rect + Math.sin(a) * (FACES.r - 0.025)) * ppm, 0.007 * ppm, 0, TAU);
      pen.fill();
    }
  };
}

const HUE = { blocked: '#FFF06A', done: '#FFC8A8', unknown: '#FFA040', working: '#FFE0B8', idle: '#E8A090' };
const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNKNOWN', working: 'WORKING', idle: 'STANDING BY' };
const BLUE = new THREE.Color('#B8D2FF');            // the light of hyperspace
const BANNER = 3;                                   // seconds a message stays on a screen
const SETTLED = 0.015;                              // how near lying or standing the swing reads as there

// Lines across a red screen, as on a tube.
function scan(pen, w, h) {
  pen.fillStyle = 'rgba(0, 0, 0, 0.18)';
  for (let y = 0; y < h; y += 4) pen.fillRect(0, y, w, 1);
}

// Slave I's outline from the side, lying (k 0) to standing on its tip (k 1), in yellow on the red
// display (frames 26, 31): the broad end's dish under the fuselage, and the fuselage out to its
// slanted tip.
function outline(pen, cx, cy, size, k, colour) {
  pen.save();
  pen.translate(cx, cy);
  pen.rotate((k * Math.PI) / 2);
  pen.scale(size, size);
  pen.fillStyle = colour;
  pen.beginPath();
  pen.moveTo(-0.5, 0.02);
  pen.ellipse(-0.17, 0.02, 0.33, 0.27, 0, Math.PI, 0, true);
  pen.lineTo(0.47, 0.02);
  pen.lineTo(0.5, -0.06);
  pen.lineTo(0.44, -0.12);
  pen.lineTo(-0.38, -0.12);
  pen.closePath();
  pen.fill();
  pen.fillStyle = 'rgba(90, 0, 0, 0.6)';
  pen.fillRect(-0.24, -0.1, 0.14, 0.05);
  pen.restore();
}

// The tall red display on the starboard wall (frames 26, 31): the ship's outline as it swings, over
// a level line that never moves, then the space's sessions, each with its state and how much of its
// context it has used, or how to start a space; a course plotted, for a moment; bright across the
// top while a session waits on the owner.
function drawWall(pen, w, h, view) {
  const u = w / 384;
  const g = pen.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#8A1008');
  g.addColorStop(0.3, '#5E0A05');
  g.addColorStop(1, '#3C0503');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = view.alarm ? '#FF3A22' : '#B01A10';
  pen.fillRect(0, 0, w, 18 * u);
  const top = 34 * u;
  const tall = 300 * u;
  pen.fillStyle = 'rgba(25, 0, 0, 0.5)';
  pen.fillRect(18 * u, top, w - 36 * u, tall);
  pen.strokeStyle = '#FF5A3A';
  pen.lineWidth = 3 * u;
  pen.strokeRect(18 * u, top, w - 36 * u, tall);
  pen.fillStyle = 'rgba(255, 160, 64, 0.65)';
  pen.fillRect(30 * u, top + tall / 2 - u, w - 60 * u, 2 * u);
  outline(pen, w / 2, top + tall / 2, 230 * u, view.k, LAMP.yellow);
  for (let k = 0; k < 3; k += 1) barReadout(pen, 30 * u, top + tall + (18 + 30 * k) * u, w - 60 * u, 20 * u, [0.8, 0.55, 0.35][k], 12);
  const list = top + tall + 116 * u;
  pen.fillStyle = '#FF5A3A';
  pen.fillRect(18 * u, list - 8 * u, w - 36 * u, 3 * u);
  if (view.banner) {
    text(pen, 'COURSE PLOTTED', w / 2, list + 80 * u, { font: fitFont(pen, 'COURSE PLOTTED', w - 60 * u, Math.round(34 * u), FACE, 700, 2), color: '#FFD8A0', align: 'center', track: `${Math.round(2 * u)}px` });
    text(pen, view.banner, w / 2, list + 160 * u, { font: fitFont(pen, view.banner, w - 60 * u, Math.round(64 * u), FACE, 700, 6), color: LAMP.yellow, align: 'center', track: `${Math.round(6 * u)}px` });
  } else if (view.empty) {
    for (const [i, words] of ['No space yet:', 'press Shift N'].entries()) {
      text(pen, words, w / 2, list + (70 + 52 * i) * u, { font: fitFont(pen, words, w - 60 * u, Math.round(40 * u), FACE, 700, 0), color: '#FFE6C8', align: 'center' });
    }
  } else if (!view.sessions.length) {
    text(pen, 'NO SESSIONS', w / 2, list + 80 * u, { font: fitFont(pen, 'NO SESSIONS', w - 60 * u, Math.round(38 * u), FACE, 700, 2), color: '#FFC8A8', align: 'center', track: `${Math.round(2 * u)}px` });
  } else {
    const most = 6;
    const shown = view.sessions.slice(0, view.sessions.length > most ? most - 1 : most);
    const slot = (h - list - 20 * u) / most;
    shown.forEach((entry, i) => {
      const y = list + slot * i + 40 * u;
      const hue = HUE[entry.status] ?? HUE.unknown;
      pen.fillStyle = hue;
      pen.fillRect(22 * u, y - 22 * u, 16 * u, 16 * u);
      const name = `${i + 1}  ${entry.name ?? ''}`;
      text(pen, name, 48 * u, y - 6 * u, { font: fitFont(pen, name, w - 70 * u, Math.round(30 * u), FACE, 700, 0), color: '#FFEBD6' });
      const word = WORD[entry.status] ?? WORD.unknown;
      text(pen, word, 48 * u, y + 28 * u, { font: fitFont(pen, word, w - 150 * u, Math.round(22 * u), FACE, 600, 1), color: hue, track: `${Math.round(u)}px` });
      if (Number.isFinite(entry.ctx)) text(pen, `${Math.round(entry.ctx)}%`, w - 22 * u, y + 28 * u, { font: `600 ${Math.round(22 * u)}px ${FACE}`, color: '#FFB898', align: 'right' });
    });
    if (view.sessions.length > most) {
      const more = `+ ${view.sessions.length - shown.length} MORE`;
      text(pen, more, 48 * u, list + slot * (most - 1) + 40 * u, { font: `600 ${Math.round(24 * u)}px ${FACE}`, color: '#FFC8A8', track: `${Math.round(2 * u)}px` });
    }
  }
  scan(pen, w, h);
}

// The targeting scope (frame 34): red range rings and a grid, contacts once the ship is out, and the
// seismic charge armed or made safe.
function drawScope(pen, w, h, view) {
  pen.fillStyle = INSIDE.bezel;
  pen.fillRect(0, 0, w, h);
  const r = w / 2 / 1.22;
  const contacts = view.out ? Array.from({ length: 7 }, (_, i) => [2 * hash(i, 5) - 1, 2 * hash(i, 6) - 1].map((v) => v * 0.7)) : [];
  redScope(pen, w / 2, h / 2, r, contacts);
  pen.fillStyle = '#FFB09A';
  pen.fillRect(w / 2 - r * 0.04, h / 2 - r * 0.04, r * 0.08, r * 0.08);
  if (view.seismic) {
    const armed = view.seismic === 'armed';
    const word = armed ? 'ARMED' : 'SAFE';
    pen.fillStyle = 'rgba(30, 0, 0, 0.7)';
    pen.fillRect(w / 2 - r * 0.62, h / 2 + r * 0.38, r * 1.24, r * 0.34);
    text(pen, word, w / 2, h / 2 + r * 0.64, { font: fitFont(pen, word, r * 1.1, Math.round(r * 0.26), FACE, 700, 2), color: armed ? LAMP.yellow : '#FFC8A8', align: 'center', track: '2px' });
  }
}

// The fold-out panel's face (frame 30): a dark slab with a round red display in its corner, bar
// readouts, and the comms: quiet, save for the session that waits on the owner, or the channel
// opened to answer it.
function drawComms(pen, w, h, view) {
  plate(pen, w, h);
  const u = w / 384;
  redGauge(pen, 70 * u, 70 * u, 46 * u, 'sweep', 0.3);
  barReadout(pen, 140 * u, 40 * u, w - 160 * u, 22 * u, 0.6, 12);
  barReadout(pen, 140 * u, 76 * u, w - 160 * u, 22 * u, view.open ? 1 : 0.3, 12);
  pen.fillStyle = '#0C0505';
  pen.fillRect(20 * u, 150 * u, w - 40 * u, h - 170 * u);
  pen.strokeStyle = '#5A1208';
  pen.lineWidth = 2 * u;
  pen.strokeRect(20 * u, 150 * u, w - 40 * u, h - 170 * u);
  const line = view.open ? 'CHANNEL OPEN' : view.waiting ? `WAITING: ${view.waiting}` : 'COMMS';
  text(pen, line, 34 * u, h - 46 * u, { font: fitFont(pen, line, w - 68 * u, Math.round(34 * u), FACE, 700, 1), color: view.waiting && !view.open ? LAMP.yellow : LAMP.red });
  scan(pen, w, h);
}

// A screen of its own canvas, `px` wide, drawn again when what it shows changes.
function display(geometry, w, h, px) {
  const texture = canvasTex(px, Math.round((px * h) / w), () => {});
  const screen = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }));
  return { screen, texture, shown: null };
}

function repaint(item, key, paint, view) {
  if (!item || item.shown === key) return;
  item.shown = key;
  const canvas = item.texture.image;
  const pen = canvas?.width ? canvas.getContext('2d') : null;
  if (!pen) return;
  paint(pen, canvas.width, canvas.height, view);
  item.texture.needsUpdate = true;
}

// A clear pane that the world outside is seen through (world/outside.js replaces its material).
const pane = () => new THREE.MeshBasicMaterial({ color: '#9AB0C8', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });

///////////////
// The shell
///////////////

// The pod (frames 27-29): its lining round the section from the aft wall to the arch, its ribs and
// stringers, the aft wall with its raised panels and slats, the wall the arch is cut in with the
// arch's heavy frame and the glass, and the deck with the hatch the ladder comes up through.
function shell(g, own, into, M) {
  // The lining, mapped in metres round the section and along the pod.
  const wall = bin();
  const tile = 1.2;
  const arc = [0];
  for (let k = 1; k <= SIDES; k += 1) {
    const [a, b] = [rim(around(k - 1)), rim(around(k))];
    arc.push(arc[k - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const rings = 10;
  for (let j = 0; j < rings; j += 1) {
    const [z0, z1] = [j, j + 1].map((i) => POD.z[0] + ((POD.z[1] - POD.z[0]) * i) / rings);
    for (let k = 0; k < SIDES; k += 1) {
      const [a, b] = [rim(around(k)), rim(around(k + 1))];
      const facing = unit([a.n[0] + b.n[0], a.n[1] + b.n[1], 0]);
      quad(wall, [[a.x, a.y, z0], [b.x, b.y, z0], [b.x, b.y, z1], [a.x, a.y, z1]], facing,
        [[arc[k] / tile, z0 / tile], [arc[k + 1] / tile, z0 / tile], [arc[k + 1] / tile, z1 / tile], [arc[k] / tile, z1 / tile]], [a.n, b.n, b.n, a.n]);
    }
  }
  mesh(g, wall, M.lining, 'slave1-pod-lining');

  // The ribs, each a flat band standing off the lining round the section; four stringers along it.
  for (const z of RIBS) {
    for (let k = 0; k < SIDES; k += 1) {
      const [a, b] = [rim(around(k)), rim(around(k + 1))];
      const [ia, ib] = [rim(around(k), 0.05), rim(around(k + 1), 0.05)];
      const n = unit([a.n[0] + b.n[0], a.n[1] + b.n[1], 0]);
      quad(into.rib, [[ia.x, ia.y, z - 0.035], [ib.x, ib.y, z - 0.035], [ib.x, ib.y, z + 0.035], [ia.x, ia.y, z + 0.035]], n);
      for (const s of [-1, 1]) quad(into.rib, [[a.x, a.y, z + s * 0.035], [b.x, b.y, z + s * 0.035], [ib.x, ib.y, z + s * 0.035], [ia.x, ia.y, z + s * 0.035]], [0, 0, s]);
    }
  }
  for (const k of [7, 11, 19, 23]) {
    const p = rim(around(k), 0.03);
    bar(into.rib, [p.x, p.y, POD.z[0]], [p.x, p.y, POD.z[1]], 0.03, 6);
  }

  // The aft wall, cut to the section, and its raised panels and slats (frame 28).
  const section = Array.from({ length: SIDES + 1 }, (_, k) => {
    const p = rim(around(k));
    return [p.x, p.y];
  });
  flat(into.panel, section, [], (u, v) => [u, v, POD.z[0]], [0, 0, 1]);
  const back = POD.z[0] + 0.02;
  for (const [x, y, w, h] of [[-0.42, 5.4, 0.62, 0.72], [0.36, 5.4, 0.5, 0.72], [-0.42, 4.78, 0.62, 0.36], [0.36, 4.78, 0.5, 0.36]]) {
    cube(into.gunmetal, [x, y, back + 0.025], [w, h, 0.05], ['-w']);
    cube(into.recess, [x, y, back + 0.052], [w - 0.08, h - 0.08, 0.004], ['-w']);
  }
  for (let k = 0; k < 4; k += 1) cube(into.rib, [0, 5.98 + k * 0.12, back + 0.02], [1.3 - 0.18 * k, 0.04, 0.04], ['-w']);
  bar(into.rib, [-0.02, DECK, back + 0.04], [-0.02, 6.6, back + 0.04], 0.035, 6);

  // The wall the arch is cut in, the arch's heavy frame and its reveal, its bolts, and the glass.
  const hole = Array.from({ length: ARCH_STEPS }, (_, k) => archAt(k / ARCH_STEPS));
  flat(into.panel, section, [hole], (u, v) => [u, v, POD.z[1]], [0, 0, -1]);
  const front = POD.z[1] - 0.05;
  const deep = POD.z[1] + ARCH.deep;
  for (let k = 0; k < ARCH_STEPS; k += 1) {
    const [a, b] = [archAt(k / ARCH_STEPS), archAt((k + 1) / ARCH_STEPS)];
    const [oa, ob] = [archAt(k / ARCH_STEPS, 0.08), archAt((k + 1) / ARCH_STEPS, 0.08)];
    const inward = unit([-(b[1] - a[1]), b[0] - a[0], 0]);
    quad(into.rib, [[a[0], a[1], front], [b[0], b[1], front], [ob[0], ob[1], front], [oa[0], oa[1], front]], [0, 0, -1]);
    quad(into.rib, [[a[0], a[1], front], [b[0], b[1], front], [b[0], b[1], deep], [a[0], a[1], deep]], inward);
    quad(into.rib, [[oa[0], oa[1], front], [ob[0], ob[1], front], [ob[0], ob[1], POD.z[1]], [oa[0], oa[1], POD.z[1]]], inward.map((v) => -v));
  }
  for (let k = 0; k < 18; k += 1) {
    const [x, y] = archAt((k + 0.5) / 18, 0.04);
    if (y < CONSOLE.sill + 0.12) continue;
    dome(into.steel, [x, y, front], [[1, 0, 0], [0, 1, 0], [0, 0, -1]], 0.014, 0.01, 6, 1);
  }
  const glass = bin();
  flat(glass, hole, [], (u, v) => [u, v, deep - 0.02], [0, 0, -1], (u, v) => [(u + ARCH.half) / (2 * ARCH.half), (v - ARCH.sill) / (2 * ARCH.tall)]);
  mesh(g, glass, pane(), 'slave1-canopy-glass').userData.outside = 'window';

  // The deck, cut round the hatch, and the hatch's well and coaming.
  const half = halfAt(DECK + 0.001);
  const deck = bin();
  const opening = [[HATCH.x[0], HATCH.z[0]], [HATCH.x[1], HATCH.z[0]], [HATCH.x[1], HATCH.z[1]], [HATCH.x[0], HATCH.z[1]]];
  flat(deck, [[-half, POD.z[0]], [half, POD.z[0]], [half, POD.z[1]], [-half, POD.z[1]]], [opening], (u, v) => [u, DECK, v], [0, 1, 0]);
  mesh(g, deck, M.deck, 'slave1-cockpit-deck');
  const [hx, hz] = [(HATCH.x[0] + HATCH.x[1]) / 2, (HATCH.z[0] + HATCH.z[1]) / 2];
  const [hw, hd] = [HATCH.x[1] - HATCH.x[0], HATCH.z[1] - HATCH.z[0]];
  for (let k = 0; k < 4; k += 1) {
    const [a, b] = [opening[k], opening[(k + 1) % 4]];
    const inward = unit([hx - (a[0] + b[0]) / 2, 0, hz - (a[1] + b[1]) / 2]);
    quad(into.steel, [[a[0], DECK, a[1]], [b[0], DECK, b[1]], [b[0], DECK - 0.3, b[1]], [a[0], DECK - 0.3, a[1]]], inward);
  }
  for (const s of [-1, 1]) {
    cube(into.coaming, [hx, DECK + 0.02, hz + s * (hd / 2 + 0.03)], [hw + 0.12, 0.04, 0.06], ['-v']);
    cube(into.coaming, [hx + s * (hw / 2 + 0.03), DECK + 0.02, hz], [0.06, 0.04, hd], ['-v']);
  }
}

// The roof (frame 27): the round fitting at its middle, over and between the seats, and the two
// white lamp strips either side, angled in toward the aft wall, each in its dark channel.
function roof(g, own, into) {
  const at = [0.02, LAYOUT.pod.roof - 0.02, 4.15];
  const down = [[1, 0, 0], [0, 0, 1], [0, -1, 0]];
  drum(into.gunmetal, at, down, 0.17, 0.12, 20, false);
  ring(into.rib, [at[0], at[1] - 0.12, at[2]], down, 0.11, 0.19, 20);
  bar(into.rib, [at[0], at[1] - 0.1, at[2]], [at[0], at[1] - 0.16, at[2]], 0.195, 20);
  disc(into.recess, [at[0], at[1] - 0.16, at[2]], down, 0.12, 20);
  dome(into.steel, [at[0], at[1] - 0.16, at[2]], down, 0.05, 0.03, 8, 2);
  const lamps = bin();
  for (const s of [-1, 1]) {
    const ends = [[s * 0.42, 3.15], [s * 0.66, 5.55]];
    const points = Array.from({ length: 4 }, (_, k) => {
      const t = k / 3;
      const x = ends[0][0] + (ends[1][0] - ends[0][0]) * t;
      const a = Math.acos((Math.abs(x) / POD.half) ** (POD.power / 2));
      const p = rim(s > 0 ? a : Math.PI - a, 0.015);
      return { at: [x, p.y, ends[0][1] + (ends[1][1] - ends[0][1]) * t], n: p.n };
    });
    for (let k = 0; k < points.length - 1; k += 1) {
      const [a, b] = [points[k], points[k + 1]];
      const along = unit([0, 1, 2].map((d) => b.at[d] - a.at[d]));
      const n = a.n;
      const across = unit([along[1] * n[2] - along[2] * n[1], along[2] * n[0] - along[0] * n[2], along[0] * n[1] - along[1] * n[0]]);
      const mid = [0, 1, 2].map((d) => (a.at[d] + b.at[d]) / 2);
      const long = Math.hypot(...[0, 1, 2].map((d) => b.at[d] - a.at[d])) / 2;
      block(into.gunmetal, mid, [along, across, n], [long + 0.01, 0.05, 0.02], ['-w']);
      block(lamps, [0, 1, 2].map((d) => mid[d] + n[d] * 0.022), [along, across, n], [long - 0.01, 0.022, 0.006], ['-w']);
    }
  }
  own.strips = mesh(g, lamps, lit(LAMP.white), 'slave1-roof-strips');
}

///////////////
// The seats and the yokes
///////////////

// A seat, its middle on the deck at `at`, facing +z (frames 27-30): a pedestal under a padded pan;
// the back, dark padded, with its side panels; the two upright posts either side, tan-sleeved at the
// head; the round disc headrest between them, framed by its ring; the harness's two straps crossed
// over the back to the buckle, and the lap strap. In `parent`, named `name`.
function chair(parent, name, at, M) {
  const seat = part(parent, name, at);
  const pad = bin();
  const frame = bin();
  const sleeve = bin();
  const harness = bin();
  const headrest = bin();
  const head = HELM.eye[1] - DECK;                  // the headrest's middle over the deck: the seated eye's height
  // The pedestal and its foot, the pan's frame and the padded pan with its front roll.
  bar(frame, [0, 0, -0.06], [0, 0.4, -0.06], 0.07, 10);
  cube(frame, [0, 0.015, -0.04], [0.42, 0.03, 0.46]);
  cube(frame, [0, 0.42, 0.0], [0.56, 0.04, 0.5]);
  cube(pad, [0, 0.48, 0.0], [0.52, 0.08, 0.46]);
  bar(pad, [-0.26, 0.48, 0.23], [0.26, 0.48, 0.23], 0.045, 8);
  // The back, leaned a little, its seams, the side panels either side and its shell behind.
  const lean = 0.1;
  const backAxes = [[1, 0, 0], [0, Math.cos(lean), -Math.sin(lean)], [0, Math.sin(lean), Math.cos(lean)]];
  const face = (y) => -0.225 - (y - 0.8) * Math.tan(lean);
  block(pad, [0, 0.8, -0.27], backAxes, [0.24, 0.27, 0.045]);
  for (let i = 0; i < 4; i += 1) block(frame, [0, 0.62 + i * 0.11, face(0.62 + i * 0.11) - 0.001], backAxes, [0.22, 0.006, 0.004]);
  for (const s of [-1, 1]) block(pad, [s * 0.26, 0.8, -0.24], backAxes, [0.035, 0.28, 0.1]);
  block(frame, [0, 0.8, -0.33], backAxes, [0.27, 0.3, 0.02]);
  // The posts, their sleeves and caps, and the cross-bars behind.
  for (const s of [-1, 1]) {
    bar(frame, [s * 0.3, 0.42, -0.31], [s * 0.3, head + 0.24, -0.31], 0.024, 10);
    bar(sleeve, [s * 0.3, head - 0.24, -0.31], [s * 0.3, head + 0.06, -0.31], 0.034, 12);
    disc(frame, [s * 0.3, head + 0.24, -0.31], [[1, 0, 0], [0, 0, 1], [0, 1, 0]], 0.026, 10);
  }
  bar(frame, [-0.3, head, -0.38], [0.3, head, -0.38], 0.02, 8);
  bar(frame, [-0.3, 0.55, -0.35], [0.3, 0.55, -0.35], 0.02, 8);
  // The disc headrest, its ring, and its padded middle.
  drum(headrest, [0, head, -0.36], LOCAL, 0.24, 0.04, 28);
  ring(frame, [0, head, -0.316], LOCAL, 0.24, 0.275, 28);
  bar(frame, [0, head, -0.37], [0, head, -0.316], 0.275, 28);
  dome(pad, [0, head, -0.318], LOCAL, 0.15, 0.025, 20, 2);
  // The harness: two straps from over the back's top, crossed down its face to the buckle, and the
  // lap strap across the pan.
  const strap = (a, b, out, w = 0.028) => {
    const along = unit([0, 1, 2].map((d) => b[d] - a[d]));
    const across = unit([along[1] * out[2] - along[2] * out[1], along[2] * out[0] - along[0] * out[2], along[0] * out[1] - along[1] * out[0]]);
    block(harness, [0, 1, 2].map((d) => (a[d] + b[d]) / 2), [along, across, out], [Math.hypot(...[0, 1, 2].map((d) => b[d] - a[d])) / 2, w, 0.006]);
  };
  for (const s of [-1, 1]) {
    strap([s * 0.13, 1.08, -0.31], [s * 0.13, 1.08, face(1.06) + 0.006], [0, 1, 0]);
    strap([s * 0.13, 1.06, face(1.06) + 0.006], [-s * 0.1, 0.66, face(0.66) + 0.006], backAxes[2]);
    strap([s * 0.2, 0.527, -0.16], [s * 0.04, 0.527, 0.02], [0, 1, 0]);
  }
  cube(frame, [0, 0.64, face(0.64) + 0.02], [0.07, 0.07, 0.02]);
  cube(frame, [0, 0.535, 0.03], [0.08, 0.02, 0.06]);
  mesh(seat, pad, M.seat, `${name}-padding`);
  mesh(seat, frame, M.gunmetal, `${name}-frame`);
  mesh(seat, sleeve, M.sleeve, `${name}-sleeves`);
  mesh(seat, harness, M.harness, `${name}-harness`);
  mesh(seat, headrest, M.disc, `${name}-headrest`);
  return seat;
}

// A yoke (frames 27, 28, 30, 33): a column out of the foot of the arched face toward the seat, and
// the curved yoke at its end, arched over, with a grip at each end; `red` lights the top of its left
// grip.
function yoke(parent, name, at, M, red) {
  const group = part(parent, name, at);
  const dark = bin();
  const grip = bin();
  bar(dark, [0, 0, 0], [0, 0.1, -0.33], 0.03, 8);
  cube(dark, [0, 0.1, -0.33], [0.08, 0.07, 0.06]);
  const arc = Array.from({ length: 11 }, (_, k) => {
    const a = (k / 10) * Math.PI;
    return [0.17 * Math.cos(a), 0.1 + 0.12 * Math.sin(a), -0.35];
  });
  tube(dark, arc, 0.022, 8);
  for (const s of [-1, 1]) bar(grip, [s * 0.17, 0.105, -0.35], [s * 0.18, -0.03, -0.38], 0.027, 8);
  mesh(group, dark, M.gunmetal, `${name}-yoke`);
  mesh(group, grip, M.seat, `${name}-grips`);
  if (red) {
    const top = bin();
    dome(top, [0.17, 0.11, -0.35], [[1, 0, 0], [0, 0, 1], [0, 1, 0]], 0.03, 0.03, 10, 2);
    mesh(group, top, lit(LAMP.red), `${name}-red-grip`);
  }
  return group;
}

///////////////
// The console
///////////////

// The arched console under the canopy (frames 32-34): its cabinet across the pod, the kick plate
// at its foot, the ledge with the strip of white-lit keys along its lower edge and the cowl over it
// to the arch's sill; the arched instrument face before each seat, leaned back, with the heavy
// bezels of its round instruments and its domed knobs; the pilot's targeting scope; the red lens
// on its stalk between the faces; the nav keypad at the pilot's right and the seismic charge's
// guarded switch between the seats.
function panel(g, own, into, M) {
  const z0 = CONSOLE.kick;
  const profile = [[z0, DECK], [z0, CONSOLE.foot], [CONSOLE.ledge, CONSOLE.lip], [POD.z[1], CONSOLE.sill]];
  const reach = halfAt(DECK + 0.3) + 0.06;
  for (let k = 0; k < profile.length - 1; k += 1) {
    const [a, b] = [profile[k], profile[k + 1]];
    const out = unit([0, b[0] - a[0], -(b[1] - a[1])]);
    quad(into.gunmetal, [[-reach, a[1], a[0]], [reach, a[1], a[0]], [reach, b[1], b[0]], [-reach, b[1], b[0]]], out);
  }
  for (const x of [-0.75, -0.25, 0.25, 0.75]) cube(into.recess, [x, DECK + 0.13, z0 - 0.003], [0.4, 0.18, 0.006], ['+w']);
  bar(into.rib, [-reach, CONSOLE.foot, z0], [reach, CONSOLE.foot, z0], 0.018, 6);

  // The ledge's own frame: across it, up it, and out of it.
  const slope = unit([0, CONSOLE.lip - CONSOLE.foot, CONSOLE.ledge - z0]);
  const out = unit([0, CONSOLE.ledge - z0, -(CONSOLE.lip - CONSOLE.foot)]);
  const onLedge = (x, t) => [x, CONSOLE.foot + (CONSOLE.lip - CONSOLE.foot) * t, z0 + (CONSOLE.ledge - z0) * t];
  const ledge = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(...slope), new THREE.Vector3(...out)));

  // The key strip along the ledge's lower edge (frame 33): white keys in runs; a row of black
  // buttons above it.
  const keys = bin();
  for (const [x0, x1, n] of [[-0.78, -0.42, 9], [-0.34, -0.12, 6], [0.14, 0.42, 7], [0.5, 0.82, 8]]) {
    const [a, b] = [onLedge(x0, 0.2), onLedge(x1, 0.2)];
    lampRow(keys, a, b, n, 0.03, out, 0.008);
    block(into.recess, onLedge((x0 + x1) / 2, 0.2), [[1, 0, 0], slope, out], [(x1 - x0) / 2 + 0.03, 0.026, 0.002], ['-w']);
  }
  own.keys = mesh(g, keys, lit(LAMP.key), 'slave1-key-strip');
  own.keyColour = new THREE.Color(LAMP.key);
  for (let k = 0; k < 14; k += 1) {
    const x = -0.82 + k * 0.126;
    if (Math.abs(x) < 0.12) continue;
    dome(into.knob, onLedge(x, 0.72), [[1, 0, 0], slope, out], 0.014, 0.012, 8, 2);
  }

  // The two arched faces: the slab behind each, the face drawn, the bezels and the knobs.
  const outline = [[-FACES.r, 0], [FACES.r, 0]];
  for (let k = 0; k <= 24; k += 1) outline.push([FACES.r * Math.cos((k / 24) * Math.PI), FACES.rect + FACES.r * Math.sin((k / 24) * Math.PI)]);
  const tall = FACES.rect + FACES.r;
  for (const [x, face] of [[LAYOUT.pilot[0], PILOT_FACE], [LAYOUT.second[0], SECOND_FACE]]) {
    const f = frameOf(FACES.at(x), -FACES.tilt, Math.PI);
    const { axes } = f;
    flat(into.gunmetal, outline, [], (u, v) => f.p(u, v, -0.06), axes[2].map((v) => -v));
    for (let k = 0; k < outline.length; k += 1) {
      const [a, b] = [outline[k], outline[(k + 1) % outline.length]];
      quad(into.gunmetal, [f.p(a[0], a[1], -0.06), f.p(b[0], b[1], -0.06), f.p(b[0], b[1], 0), f.p(a[0], a[1], 0)], f.v(...unit([b[1] - a[1], -(b[0] - a[0]), 0])));
      bar(into.rib, f.p(a[0], a[1], 0.006), f.p(b[0], b[1], 0.006), 0.012, 4);
    }
    const ppm = 900;
    const drawn = bin();
    flat(drawn, outline, [], (u, v) => f.p(u, v, 0.001), axes[2], (u, v) => [(u + FACES.r) / (2 * FACES.r), v / tall]);
    const map = canvasTex(Math.round(2 * FACES.r * ppm), Math.round(tall * ppm), drawFace(face, ppm));
    mesh(g, drawn, new THREE.MeshBasicMaterial({ map, toneMapped: false, fog: false }), `slave1-face-${x < 0 ? 'pilot' : 'second'}`);
    for (const { at, r } of face.gauges) {
      drum(into.bezel, f.p(at[0], at[1], 0), axes, r * 1.22, 0.022, 20, false);
      ring(into.bezel, f.p(at[0], at[1], 0.022), axes, r * 0.98, r * 1.22, 20);
    }
    for (const [u, v] of face.knobs) {
      drum(into.knob, f.p(u, v, 0), axes, 0.024, 0.015, 10, false);
      dome(into.knob, f.p(u, v, 0.015), axes, 0.024, 0.022, 10, 3);
    }
    if (!face.scope) continue;
    // The pilot's targeting scope: its drawn screen, its heavy bezel, its sweep and the charge's
    // pulse.
    const r = face.scope.r;
    const scope = part(g, 'slave1-scope', f.p(face.scope.at[0], face.scope.at[1], 0.004));
    scope.quaternion.copy(f.quaternion);
    own.scope = display(new THREE.CircleGeometry(r * 1.22, 40), 1, 1, 256);
    scope.add(own.scope.screen);
    const rim0 = bin();
    drum(rim0, [0, 0, -0.004], LOCAL, r * 1.25, 0.034, 32, false);
    ring(rim0, [0, 0, 0.03], LOCAL, r * 1.02, r * 1.25, 32);
    mesh(scope, rim0, M.bezel, 'slave1-scope-bezel');
    own.sweep = new THREE.Mesh(new THREE.PlaneGeometry(r * 0.95, r * 0.03), new THREE.MeshBasicMaterial({ color: '#FFC0A8', transparent: true, opacity: 0.7, toneMapped: false, fog: false }));
    own.sweep.geometry.translate(r * 0.475, 0, 0);
    own.sweep.position.z = 0.003;
    scope.add(own.sweep);
    own.pulse = new THREE.Mesh(new THREE.RingGeometry(r * 0.9, r, 40), new THREE.MeshBasicMaterial({ color: LAMP.yellow, transparent: true, opacity: 0, toneMapped: false, fog: false, depthWrite: false }));
    own.pulse.position.z = 0.005;
    own.pulse.visible = false;
    scope.add(own.pulse);
  }

  // The red lens on its stalk between the faces (frame 32): the warning lamp, turned to the pilot.
  const mid = (LAYOUT.pilot[0] + LAYOUT.second[0]) / 2;
  const stalk = part(g, 'slave1-alarm', [mid, CONSOLE.lip + 0.36, CONSOLE.ledge + 0.02]);
  const stem = bin();
  bar(stem, [0, -0.36, 0.12], [0, -0.04, 0.01], 0.016, 6);
  mesh(stalk, stem, M.gunmetal, 'slave1-alarm-stalk');
  const head = new THREE.Group();
  const toward = unit([LAYOUT.pilot[0] - mid, HELM.eye[1] - stalk.position.y, HELM.eye[2] - stalk.position.z]);
  head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...toward));
  stalk.add(head);
  const housing = bin();
  drum(housing, [0, 0, -0.06], LOCAL, 0.05, 0.08, 16, false);
  for (const z of [-0.045, -0.02]) drum(housing, [0, 0, z], LOCAL, 0.056, 0.01, 16, false);
  ring(housing, [0, 0, 0.02], LOCAL, 0.036, 0.05, 16);
  disc(housing, [0, 0, -0.06], [[1, 0, 0], [0, 1, 0], [0, 0, -1]], 0.05, 16);
  mesh(head, housing, M.gunmetal, 'slave1-alarm-housing');
  own.alarm = new THREE.Mesh(new THREE.CircleGeometry(0.036, 20), lit('#3A0E0A'));
  own.alarm.position.z = 0.012;
  head.add(own.alarm);

  // The nav keypad at the pilot's right, on the ledge (frame 33): its keys and three lamps.
  const nav = part(g, 'slave1-nav', onLedge(-0.98, 0.5));
  nav.quaternion.copy(ledge);
  const body = bin();
  const navKeys = bin();
  cube(body, [0, 0, 0.012], [0.2, 0.16, 0.024], ['-w']);
  for (let i = 0; i < 3; i += 1) for (let j = 0; j < 3; j += 1) cube(navKeys, [-0.06 + i * 0.045, -0.05 + j * 0.04, 0.03], [0.032, 0.028, 0.014], ['-w']);
  mesh(nav, body, M.gunmetal, 'slave1-nav-body');
  mesh(nav, navKeys, M.knob, 'slave1-nav-keys');
  own.navLamps = [];
  for (let i = 0; i < 3; i += 1) {
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.011, 10), lit('#3A0E0A'));
    lamp.position.set(0.075, -0.05 + i * 0.04, 0.0255);
    nav.add(lamp);
    own.navLamps.push(lamp);
  }

  // The seismic charge, between the seats on the ledge: a toggle under a red guard, and its lamp.
  const seismic = part(g, 'slave1-seismic', onLedge(mid, 0.45));
  seismic.quaternion.copy(ledge);
  const base = bin();
  cube(base, [0, 0, 0.012], [0.1, 0.13, 0.024], ['-w']);
  mesh(seismic, base, M.gunmetal, 'slave1-seismic-base');
  own.toggle = new THREE.Group();
  own.toggle.position.set(0, -0.01, 0.024);
  seismic.add(own.toggle);
  const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.009, 0.06, 6), M.steel);
  lever.rotation.x = Math.PI / 2;
  lever.position.z = 0.03;
  own.toggle.add(lever);
  own.toggle.rotation.x = -0.5;
  own.guard = new THREE.Group();
  own.guard.position.set(0, -0.055, 0.024);
  seismic.add(own.guard);
  const cover = bin();
  cube(cover, [0, 0.055, 0.05], [0.07, 0.11, 0.008]);
  for (const x of [-0.033, 0.033]) cube(cover, [x, 0.055, 0.025], [0.006, 0.11, 0.05]);
  mesh(own.guard, cover, std('#B3271C', { rough: 0.4 }), 'slave1-seismic-guard');
  own.armLamp = new THREE.Mesh(new THREE.CircleGeometry(0.012, 10), lit('#3A0E0A'));
  own.armLamp.position.set(0.035, 0.045, 0.0255);
  seismic.add(own.armLamp);
}

///////////////
// The walls
///////////////

// The tall red display on the starboard wall (frames 26, 31) in its framed housing, turned a little
// toward the pilot, with small lamps beside it; the porthole on the port wall by the second seat
// (frame 27); the fold-out panel at the second seat's side (frame 30); and the head of the ladder.
function walls(g, own, into, M) {
  const [y0, y1] = DISPLAY.y;
  const tall = y1 - y0;
  const f = frameOf([DISPLAY.x, (y0 + y1) / 2, DISPLAY.z], 0, Math.PI / 2 + DISPLAY.turn);
  const { axes } = f;
  block(into.gunmetal, f.p(0, 0, -0.05), axes, [DISPLAY.wide / 2 + 0.06, tall / 2 + 0.07, 0.05]);
  block(into.rib, f.p(0, 0, 0.004), axes, [DISPLAY.wide / 2 + 0.035, tall / 2 + 0.045, 0.004]);
  for (const s of [-1, 1]) for (const y of [-0.3, 0.3]) block(into.rib, f.p(s * (DISPLAY.wide / 2 + 0.05), y, 0.02), axes, [0.02, 0.1, 0.03]);
  const screen = part(g, 'slave1-sensor-screen', f.p(0, 0, 0.01));
  screen.quaternion.copy(f.quaternion);
  own.wall = display(new THREE.PlaneGeometry(DISPLAY.wide, tall), DISPLAY.wide, tall, 384);
  screen.add(own.wall.screen);
  const leds = { green: bin(), red: bin() };
  for (let k = 0; k < 8; k += 1) {
    const s = k % 2 ? 1 : -1;
    cube(leds[hash(k, 3) < 0.5 ? 'green' : 'red'], f.p(s * (DISPLAY.wide / 2 + 0.1), -0.5 + k * 0.14, 0.004), [0.014, 0.014, 0.014]);
  }
  mesh(g, leds.green, lit('#4AE06A'), 'slave1-wall-leds-green');
  mesh(g, leds.red, lit(LAMP.red), 'slave1-wall-leds-red');

  // The porthole: a heavy round frame on the port wall, its ring of bolts, and its glass.
  const p = rim(Math.asin(((PORT.y - POD.mid) / POD.up) ** (POD.power / 2)));
  const n = p.n;
  const pa = [[0, 0, 1], unit([n[1], -n[0], 0]), n];
  const pc = [p.x, p.y, PORT.z];
  const off = (k) => [0, 1, 2].map((d) => pc[d] + n[d] * k);
  drum(into.gunmetal, pc, pa, PORT.r + 0.08, 0.06, 28, false);
  ring(into.gunmetal, off(0.06), pa, PORT.r, PORT.r + 0.08, 28);
  ring(into.rib, off(0.064), pa, PORT.r - 0.004, PORT.r + 0.025, 28);
  for (let k = 0; k < 10; k += 1) {
    const a = (k / 10) * TAU;
    const c = [0, 1, 2].map((d) => pc[d] + n[d] * 0.06 + (PORT.r + 0.052) * (Math.cos(a) * pa[0][d] + Math.sin(a) * pa[1][d]));
    dome(into.steel, c, pa, 0.012, 0.01, 6, 1);
  }
  const lens = bin();
  disc(lens, off(0.05), pa, PORT.r, 28);
  mesh(g, lens, std('#0C0E12', { rough: 0.25, metal: 0.6 }), 'slave1-porthole-glass');     // a dark fitting, not a window (27, 30)

  // The fold-out panel at the second seat's port side, on its arm from the wall.
  const [sx, , sz] = LAYOUT.second;
  const radio = part(g, 'slave1-comms', [sx + 0.5, DECK + 0.72, sz + 0.12]);
  radio.rotation.set(-0.35, -Math.PI / 2 - 0.25, 0, 'YXZ');
  const slab = bin();
  cube(slab, [0, 0, -0.018], [0.34, 0.27, 0.036]);
  cube(slab, [0.19, -0.05, -0.03], [0.04, 0.05, 0.03]);
  mesh(radio, slab, M.gunmetal, 'slave1-comms-slab');
  own.comms = display(new THREE.PlaneGeometry(0.31, 0.24), 0.31, 0.24, 384);
  own.comms.screen.position.z = 0.001;
  radio.add(own.comms.screen);
  const arm = bin();
  const wallX = halfAt(DECK + 0.6) - 0.02;
  tube(arm, [[sx + 0.6, DECK + 0.66, sz + 0.12], [wallX - 0.05, DECK + 0.6, sz + 0.12], [wallX, DECK + 0.6, sz + 0.12]], 0.02, 6);
  cube(arm, [wallX - 0.02, DECK + 0.6, sz + 0.12], [0.04, 0.12, 0.12]);
  mesh(g, arm, M.steel, 'slave1-comms-arm');
  own.commsLamp = new THREE.Mesh(new THREE.CircleGeometry(0.01, 10), lit('#3A0E0A'));
  own.commsLamp.position.set(-0.14, 0.11, 0.002);
  radio.add(own.commsLamp);

  // The head of the ladder, where it comes up through the hatch against the aft wall: its rails on
  // up to grab, joined over the top, and their brackets to the wall.
  const ladder = part(g, 'slave1-ladder-head', [LAYOUT.ladder.x - 0.05, DECK, POD.z[0] + 0.1]);
  const rails = bin();
  const half = LAYOUT.ladder.rails / 2;
  for (const s of [-1, 1]) tube(rails, [[s * half, -0.5, 0], [s * half, 0.95, 0], [s * half, 1.05, 0.06]], 0.022, 8);
  tube(rails, [[-half, 1.05, 0.06], [half, 1.05, 0.06]], 0.022, 8);
  for (let k = 0; k < 2; k += 1) bar(rails, [-half, -0.3 + k * 0.3, 0], [half, -0.3 + k * 0.3, 0], 0.016, 6);
  for (const s of [-1, 1]) cube(rails, [s * half, 0.5, -0.05], [0.05, 0.06, 0.1]);
  mesh(ladder, rails, M.steel, 'slave1-ladder-head-rails');
}

///////////////
// Building
///////////////

export function build({ zones }) {
  const g = zones.cockpit;
  const own = { now: 0, jumpAt: null, plotAt: -99, openAt: -99, seismicAt: -99, seismic: false };
  const kit = surfaces();
  const liner = std('#FFFFFF', { rough: 0.7, metal: 0.3, flat: false });
  liner.map = canvasTex(512, 512, lining);
  liner.map.wrapS = liner.map.wrapT = THREE.RepeatWrapping;
  const M = {
    lining: liner,                                  // the pod's panelled lining (27-29)
    deck: kit.deck,
    panel: kit.pod,                                 // its end walls
    rib: kit.rib,
    gunmetal: kit.gunmetal,
    recess: std('#121417', { rough: 0.8, metal: 0.2 }),
    bezel: kit.bezel,
    steel: kit.steel,
    seat: kit.seat,
    sleeve: kit.sleeve,
    harness: kit.harness,
    disc: std('#565B60', { rough: 0.45, metal: 0.5, flat: false }),  // the disc headrests (28, 29)
    knob: std('#141517', { rough: 0.35, metal: 0.4, flat: false }),  // domed knobs and black buttons
    coaming: kit.steel,
  };
  const into = Object.fromEntries(['rib', 'panel', 'gunmetal', 'recess', 'bezel', 'steel', 'knob', 'coaming'].map((key) => [key, bin()]));

  // The light: a cool fill so the near-black reads, the dim cool lamp under the roof's fitting, and
  // the red wash of the instruments over the console (idle()).
  g.add(new THREE.HemisphereLight('#A0AAB6', '#2A2624', 1.1));
  own.lights = {};
  for (const [key, colour, power, reach, at] of [
    ['roof', '#DDE2EA', 3.2, 5.5, [0.02, LAYOUT.pod.roof - 0.32, 4.15]],
    ['wash', LAMP.display, 1.4, 3.0, [0, CONSOLE.lip + 0.5, CONSOLE.ledge - 0.15]],
  ]) {
    const lamp = new THREE.PointLight(colour, power, reach, 1.6);
    lamp.position.set(...at);
    g.add(lamp);
    own.lights[key] = { lamp, power, colour: new THREE.Color(colour) };
  }

  shell(g, own, into, M);
  roof(g, own, into);
  panel(g, own, into, M);
  walls(g, own, into, M);
  chair(g, 'slave1-pilot-seat', LAYOUT.pilot, M);
  chair(g, 'slave1-rear-seat', LAYOUT.second, M);
  own.sticks = yoke(g, 'slave1-flight-sticks', [LAYOUT.pilot[0], CONSOLE.lip + 0.08, CONSOLE.ledge + 0.03], M, true);
  yoke(g, 'slave1-second-yoke', [LAYOUT.second[0], CONSOLE.lip + 0.08, CONSOLE.ledge + 0.03], M, false);

  for (const [key, gathered] of Object.entries(into)) mesh(g, gathered, M[key], `slave1-cockpit-${key}`);
  return own;
}

///////////////
// Controls
///////////////

const there = (p) => Math.sin(Math.PI * Math.min(1, Math.max(0, p)));
const ease = (p) => {
  const k = Math.min(1, Math.max(0, p));
  return k * k * (3 - 2 * k);
};

export const controls = [
  {
    id: 'cockpit-seat',
    part: 'slave1-pilot-seat',
    kind: 'seat',
    act: 'sit',
    label: "Pilot's seat: sit",
    seat: SEATS.helm,
  },
  {
    id: 'cockpit-rear',
    part: 'slave1-rear-seat',
    kind: 'seat',
    act: 'sit',
    label: 'Second seat: sit',
    seat: SEATS.second,
  },
  {
    id: 'cockpit-launch',
    part: 'slave1-flight-sticks',
    kind: 'lever',
    act: 'depart',
    label: 'Flight controls: lift off, swing upright and jump',
    seconds: 0.6,
    move: (p, own) => {
      if (own?.sticks) own.sticks.rotation.x = 0.3 * there(p);
    },
  },
  {
    id: 'cockpit-home',
    part: 'slave1-nav',
    kind: 'switch',
    act: 'home',
    label: 'Nav computer: plot the course home',
    seconds: 0.5,
    move: (p, own) => {
      if (!own?.navLamps) return;
      if (p < 0.05) own.plotAt = own.now;
      own.navLamps.forEach((lamp, i) => lamp.material.color.set(p * 3 > i ? LAMP.key : '#3A0E0A'));
    },
  },
  { id: 'cockpit-sessions', part: 'slave1-sensor-screen', kind: 'screen', act: 'sessions', label: 'Red display: every session', seconds: 0.4 },
  {
    id: 'cockpit-reply',
    part: 'slave1-comms',
    kind: 'console',
    act: 'reply',
    label: 'Comms: answer the waiting session',
    seconds: 0.4,
    move: (p, own) => {
      if (!own?.commsLamp) return;
      if (p < 0.05) own.openAt = own.now;
      own.commsLamp.material.color.set(p < 1 ? LAMP.yellow : '#3A0E0A');
    },
  },
  {
    id: 'cockpit-alarm',
    part: 'slave1-alarm',
    kind: 'button',
    act: 'sessions',
    label: 'Warning lamp: lit red while a session waits on you',
    seconds: 0.3,
    move: (p, own) => {
      if (own?.alarm) own.alarm.position.z = 0.012 - 0.012 * there(p);
    },
  },
  { id: 'cockpit-scanner', part: 'slave1-scope', kind: 'screen', act: 'scanner', label: 'Targeting scope: look outside', seconds: 0.4 },
  {
    id: 'cockpit-seismic',
    part: 'slave1-seismic',
    kind: 'switch',
    label: 'Seismic charge: arm or make safe',
    seconds: 0.8,
    move: (p, own, state) => {
      if (!own?.guard) return;
      const on = !!state?.on;
      if (p < 0.05 || own.seismic !== on) {
        own.seismic = on;
        own.seismicAt = own.now;
      }
      const lift = on ? ease(p * 1.6) : 1 - ease(p * 1.6 - 0.6);
      const flip = on ? ease(p * 2 - 0.8) : 1 - ease(p * 2);
      own.guard.rotation.x = -1.9 * lift;
      own.toggle.rotation.x = -0.5 + flip;
    },
  },
  { id: 'cockpit-ladder', part: 'slave1-ladder-head', kind: 'ladder', act: 'go', label: 'Ladder: down to the hold', to: { ...LADDER.down, seconds: 2.6, how: 'climb' } },
];

///////////////
// Every frame aboard
///////////////

// The displays are drawn again only when what they show changes: the wall display's outline as the
// hull swings, and its sessions; the scope's contacts and the seismic charge; the comms. The scope
// sweeps; the warning lamp flashes while a session waits; the key strip stands at a glow on the pad
// and comes up as the ship spools; the red wash pulses with the alarm; and the jump washes the pod
// blue-white.
export function idle(t, own, drive = {}, all = {}) {
  if (!own?.lights) return;
  own.now = t;
  const phase = drive.phase ?? 'docked';
  const alarm = !!drive.cloister;
  const flying = ['lift', 'jump', 'drop', 'land'].includes(phase);
  const k = all.stand ?? 0;

  // The jump: when it began and how far through it the ship is.
  if (phase === 'jump' && own.jumpAt === null) own.jumpAt = t;
  if (phase !== 'jump') own.jumpAt = null;
  const p = own.jumpAt === null ? 0 : Math.min(1, (t - own.jumpAt) / JUMP);

  // The scope sweeps, quicker in flight.
  if (own.sweep) own.sweep.rotation.z = -t * (flying ? 2.2 : 1.1);

  // The key strip: a standby glow on the pad, full as the ship spools.
  const spool = phase === 'docked' ? 0 : phase === 'lift' && (drive.outside ?? 'hangar') === 'hangar' ? Math.min(1, ((drive.flight ?? 0) * 5) / 1.5) : 1;
  const glow = 0.55 + 0.45 * spool;
  if (own.keys && own.keyLevel !== glow) {
    own.keyLevel = glow;
    own.keys.material.color.copy(own.keyColour).multiplyScalar(glow);
  }

  // The warning lamp, flashing while a session waits on the owner.
  const flash = alarm && (t * 2.4) % 1 < 0.55;
  own.alarm.material.color.set(flash ? '#FF2A1A' : alarm ? '#5A120C' : '#3A0E0A');

  // The seismic charge: its lamp, and a ring pulsing on the targeting scope while it is armed.
  const armed = own.seismic;
  own.armLamp.material.color.set(armed ? ((t * 3) % 1 < 0.5 ? '#FF3B2E' : '#7A1A10') : '#3A0E0A');
  if (own.pulse) {
    own.pulse.visible = armed;
    if (armed) {
      const swell = (t * 0.9) % 1;
      own.pulse.scale.setScalar(0.4 + 0.6 * swell);
      own.pulse.material.opacity = 0.9 * (1 - swell);
    }
  }

  // Light: the red wash brighter in flight and pulsing while a session waits; the jump lights the
  // pod from outside, blue-white in the tunnel.
  const sky = phase === 'jump' ? shine(p) : { amount: 0 };
  const { roof, wash } = own.lights;
  const pulse = alarm ? 0.5 + 0.5 * Math.sin(t * 2.4 * TAU) : 0;
  wash.lamp.intensity = wash.power * (0.8 + 0.3 * spool) * (1 + 0.7 * pulse) + 3 * sky.amount;
  wash.lamp.color.copy(wash.colour).lerp(BLUE, sky.amount);
  roof.lamp.intensity = roof.power + 4 * sky.amount;
  roof.lamp.color.copy(roof.colour).lerp(BLUE, sky.amount);

  // The displays, drawn again only when what they show changes.
  const sessions = drive.sessions ?? [];
  const banner = t - own.plotAt < BANNER ? 'HOME' : '';
  const turning = k > SETTLED && k < 1 - SETTLED;
  const shownK = turning ? Math.round(k * 60) / 60 : k < 0.5 ? 0 : 1;
  const view = { sessions, empty: !!drive.empty, alarm, banner, k: shownK, out: phase !== 'docked', seismic: armed ? 'armed' : t - own.seismicAt < BANNER ? 'safe' : '' };
  repaint(own.wall, JSON.stringify([shownK, view.empty, alarm, banner, sessions.map((entry) => [entry.key, entry.name, entry.status, Number.isFinite(entry.ctx) ? Math.round(entry.ctx) : null])]), drawWall, view);
  repaint(own.scope, [view.seismic, view.out].join('|'), drawScope, view);
  const waiting = alarm ? (sessions.find((entry) => entry.status === 'blocked')?.name ?? '') : '';
  const open = t - own.openAt < BANNER;
  repaint(own.comms, [waiting, open].join('|'), drawComms, { waiting, open });
}

// What is built round the hull outside while boarding: nothing; hold.js builds the doorway's glow.
export function cockpit() {
  return {};
}
