// The way in: the gantry lift and the airlock. The car stands at the gantry's foot, its gate on the
// aisle: a tread-plate floor with a toe strip, an open cage of corner posts and a top frame, mesh
// sides to the waist with a handrail, a roof with its lamp, guide shoes on the two rails, the call
// box on the right back post with UP and DOWN, and the gate's two mesh leaves. It rides up the
// rails, which run the whole shaft, with the owner aboard; the shaft is open round it, so the hull
// and the hangar slide past through its sides (the window planes: the +x and -x sides full height,
// the hull's face to -z all but the airlock's mouth, the aisle's face over the gate). At the top its
// back edge meets the outer hatch's sill. The airlock is a short round tube off the control room, as
// the film has it (16, 17): its mouth a round ring set in the white quilted hull, where the round
// outer hatch hangs on its hinge at +x; the tube lined with gold panels; a grating over its floor;
// ribs and bare metal handholds; a light along its crown; the Orlan suit hung on its left wall, as in
// the novel, back to the wall, gold visor down, its chest panel and its red bands; on its right the
// small cycle panel with its screen, its pressure gauge and its lamp; and at its inner end the round
// inner hatch (16): an off-white dished hatch on a dark bolted ring, its small round window with a
// thick rim at the upper left, two curved handles, stencilled "ВЛ1" and "EV HATCH 1", hinged at -x
// and swung open into the control room.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the lift car and the airlock; the outer hatch between them, and the
//                          inner hatch from the airlock into the control room
//   build({ zones })       builds into zones.lift and zones.airlock and returns what idle moves
//   controls               UP and DOWN on the call box, the cycle panel
//   idle(t, own, drive)    the car with the owner, the outer and inner hatches, STATE.afloat,
//                          the cycle as the owner steps in, the panel and its gauge
//   doors(ajar, own)       the car's gate (hailmary.js calls it)
//   cockpit(g, m, parts)   the lamp over the gate, outside, while boarding
import { THREE, std, basic, sign, text, fitFont, canvasTex, glow } from '../../../storyboard/rig.js';
import { relief, roundedBox, wear } from '../../../storyboard/shipkit.js';
import { surfaces, bin, mesh, meshes, cube, rod, pipe, quad, plate, hitBox, lamp, unit, hash, titled, FACE, LAMPS, SCREEN as INK } from './kit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, DECKS, LIFT, RIDE, STATE, GROW, CAR as HULL_CAR, GATE as HULL_GATE } from './plan.js';

export const AREAS = PLAN_AREAS.lift;
export const DOORWAYS = PLAN_DOORWAYS.lift;

const PI = Math.PI;
const TAU = PI * 2;
const smooth = (p) => p * p * (3 - 2 * p);
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const S = LAYOUT.shaft;
const B = LAYOUT.barrel;
const O = LAYOUT.outer;
const LANDING = LAYOUT.berthPassage;

///////////////
// Measurements
///////////////

const GATE = LAYOUT.car.gate;                       // the gate's sill, in the room
const HALF = HULL_GATE.half * GROW;                 // half the gate's opening
const HIGH = HULL_GATE.high * GROW;                 // and its height
const BACK = S.z[0] + 0.02;                         // the car floor's back edge, at the hatch's sill
const POST = 1.03;                                  // the corner posts and the side frames, either side
const CAGE = 3.0;                                   // the cage's height over its floor
const RAIL = { x: 1.115, z: LAYOUT.rails.z };       // the gantry's rails up the shaft, inside the glass
const SHOE = [0.35, 2.65];                          // the car's guide shoes on them, over its floor
const SHAFT = [-0.4, 23.7];                         // the shaft's foot and head
const CALL = { x: 0.87, y: LAYOUT.callBox[1], z: LAYOUT.callBox[2], up: 0.08, down: -0.08 };
const MOUTH = B.z[1];                               // the barrel's mouth, where the outer hatch shuts
const HINGE = [1.32, B.y, MOUTH + 0.1];             // the outer hatch's hinge, at +x outside the rim
const OPEN = (2 * PI) / 3;                          // how far the outer hatch swings out
const SWING = 1.2;                                  // seconds the outer and inner hatches take
const CLEAR = [12.5, 16.0];                         // the car's floor heights the hatch swings over
const CYCLE = 1.0;                                  // seconds the cycle takes as the owner steps in
const GATE_SHUT = 0.8;                              // how far the car rises off the deck as its gate closes
const KPA = 101;                                    // a full atmosphere on the gauge

// The inner hatch: its opening, its dark bolted ring, its hinge at -x just inside the control room
// and how far it swings open into it; the Orlan, its back to the left wall; the cycle panel's face on
// the right wall. The outer hatch swings only while the car's floor is below CLEAR[0] or its roof is
// below the hatch (its floor under CLEAR[1]), so it never passes through the car.
const I = LAYOUT.inner;
const INNER = { z: I.z, r: I.r, ring: I.ring, hinge: [I.hinge, B.y, I.z - 0.07], swing: I.swing };
const SUIT = { x: -0.74, z: LAYOUT.suit[2], foot: DECKS.top };
const PANEL = { x: LAYOUT.cycle[0], y: LAYOUT.cycle[1], z: LAYOUT.cycle[2], small: 0.7 };

///////////////
// Small makers
///////////////

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// A flat face in the x-y plane at z, from an outline of [x, y] corners with holes cut from it,
// facing +z (1) or -z (-1). Its texture is laid a metre to a metre.
function face(into, outline, holes, z, facing) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
  const geometry = new THREE.ShapeGeometry(shape);
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  for (let i = 0; i < index.length; i += 3) {
    const tri = [index[i], index[i + 1], index[i + 2]].map((k) => [p.getX(k), p.getY(k), z]);
    const order = cross(sub(tri[1], tri[0]), sub(tri[2], tri[0]))[2] * facing >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...tri[k]);
      into.normal.push(0, 0, facing);
      into.uv.push(tri[k][0], tri[k][1]);
    }
  }
  geometry.dispose();
}

// A geometry's triangles put into a heap, moved to [x, y, z].
function pour(into, geometry, x = 0, y = 0, z = 0) {
  const part = geometry.index ? geometry.toNonIndexed() : geometry;
  const { position, normal, uv } = part.attributes;
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(position.getX(i) + x, position.getY(i) + y, position.getZ(i) + z);
    into.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    into.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
  }
  geometry.dispose();
  if (part !== geometry) part.dispose();
}

// A run of [a, b] corners with every corner between its ends rolled off to `r`, each in `steps`.
function eased(run, r, steps = 2) {
  const out = [run[0]];
  for (let i = 1; i < run.length - 1; i += 1) {
    const [p, q, s] = [run[i - 1], run[i], run[i + 1]];
    const toward = (to) => {
      const long = Math.hypot(to[0] - q[0], to[1] - q[1]);
      const k = Math.min(r, long * 0.45) / long;
      return [q[0] + (to[0] - q[0]) * k, q[1] + (to[1] - q[1]) * k];
    };
    const [a, b] = [toward(p), toward(s)];
    for (let j = 0; j <= steps; j += 1) {
      const t = j / steps;
      out.push([0, 1].map((d) => (1 - t) ** 2 * a[d] + 2 * t * (1 - t) * q[d] + t * t * b[d]));
    }
  }
  out.push(run.at(-1));
  return out;
}

// A profile of [r, z] corners turned round an axis along z through [cx, cy] (the barrel's, unless
// given), the light rolling round it and over its eased corners. It faces to the right of the way
// the profile runs: toward +z it faces out, toward the axis it faces +z. `keep(a, b)` may leave out
// the part between two bearings.
function turned(into, profile, { sides = 64, cx = 0, cy = B.y, keep = null } = {}) {
  const faces = profile.slice(1).map((p, i) => {
    const [dr, dz] = [p[0] - profile[i][0], p[1] - profile[i][1]];
    const long = Math.hypot(dr, dz) || 1;
    return [dz / long, -dr / long];
  });
  // A corner's normal on one of its faces: shared with the next face where the turn is gentle.
  const lean = (face, next) => {
    if (!next || face[0] * next[0] + face[1] * next[1] < 0.55) return face;
    const long = Math.hypot(face[0] + next[0], face[1] + next[1]);
    return [(face[0] + next[0]) / long, (face[1] + next[1]) / long];
  };
  let along = 0;
  faces.forEach((n, i) => {
    const [p, q] = [profile[i], profile[i + 1]];
    const [np, nq] = [lean(n, faces[i - 1]), lean(n, faces[i + 1])];
    const far = along + Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (let k = 0; k < sides; k += 1) {
      const [a, b] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
      if (keep && !keep(a, b)) continue;
      const corner = ([r, z], m, t, v) => [[cx + r * Math.cos(t), cy + r * Math.sin(t), z], [m[0] * Math.cos(t), m[0] * Math.sin(t), m[1]], [t * r, v]];
      const four = [corner(p, np, a, along), corner(p, np, b, along), corner(q, nq, b, far), corner(q, nq, a, far)];
      const tris = [[0, 1, 2], [0, 2, 3]].filter((_, j) => (j ? q : p)[0] > 1e-6);
      for (const tri of tris) {
        for (const c of tri) {
          into.position.push(...four[c][0]);
          into.normal.push(...four[c][1]);
          into.uv.push(...four[c][2]);
        }
      }
    }
    along = far;
  });
}

// The same profile seen from the other side: turned over in z and run the other way.
const over = (profile, z = 0) => profile.map(([r, k]) => [r, 2 * z - k]).reverse();

// A bolt's domed head on a face at z, standing out toward +z (1) or -z (-1).
function bolt(into, x, y, z, way, r = 0.019) {
  const head = eased([[r, z], [r, z + 0.016], [0, z + 0.02]], 0.009, 1);
  turned(into, way > 0 ? head : over(head, z), { sides: 10, cx: x, cy: y });
}

// A moulded sleeve round an upright axis through [x, z], from y0 to y1: a cuff, a band, a joint.
function sleeve(into, x, y0, y1, z, r, sides = 18) {
  const run = eased([[r - 0.02, y0], [r, y0], [r, y1], [r - 0.02, y1]], 0.01, 1);
  pour(into, new THREE.LatheGeometry(run.map(([a, b]) => new THREE.Vector2(a, b)), sides), x, 0, z);
}

// A soft joint of the suit, three folds of it round an upright axis: `tall` either way from its middle.
function bellows(into, [x, y, z], tall, r, sides = 20) {
  const run = Array.from({ length: 10 }, (_, i) => new THREE.Vector2(r - (i % 3 ? 0 : 0.014), y + tall * ((2 * i) / 9 - 1)));
  pour(into, new THREE.LatheGeometry(run, sides), x, 0, z);
}

// How this file wears the materials it makes for itself, as the kit wears the ship's: clean and handled.
const USED = { ship: 'hailmary', ahead: 0, room: 'room', grime: 0.16, spread: 0.06, chips: 0, relief: 0.1, dirt: '#2C2824' };
const ENAMEL = { set: 'plastic', setScale: 0.6, setStrength: [0.9, 0.9, 1.3], mirror: 0.25 };
const CLOTH = { set: 'canvas', setScale: 0.2, setStrength: [0.7, 1.6, 0.7] };
const METAL = { set: 'metal', setScale: 0.35, setStrength: [1.4, 2, 1.3], mirror: 0.6 };
const worn = (colour, { rough, metal = 0, side, map = null }, how) => wear(Object.assign(std(colour, { rough, metal, side, flat: false }), map ? { map } : {}), { ...USED, ...how });

// A circle of [x, y] corners round [cx, cy], `sides` of them, going round anticlockwise.
const round = (cx, cy, r, sides = 32) => Array.from({ length: sides }, (_, i) => [cx + r * Math.cos((i / sides) * TAU), cy + r * Math.sin((i / sides) * TAU)]);

// An arc of [x, y] corners round [cx, cy] from angle a0 to a1, both ends included.
const arc = (cx, cy, r, a0, a1, steps) => Array.from({ length: steps + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / steps;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
});

// The inner door's opening, or its leaf: square at the foot, its top corners rounded, anticlockwise.
function doorway(half, foot, head, corner, steps = 5) {
  return [
    [-half, foot],
    [half, foot],
    ...arc(half - corner, head - corner, corner, 0, PI / 2, steps),
    ...arc(-half + corner, head - corner, corner, PI / 2, PI, steps),
  ];
}

// A band round an axis along z through [cx, cy] (the barrel's, unless given), of radius r from z0
// to z1, facing in toward the axis or out from it, `sides` round, laid a metre to a metre. Facing
// in, its u runs against the bearing, so what is printed on it reads left to right to an eye inside
// looking in along -z, into the ship.
function band(into, r, z0, z1, { sides = 32, inward = true, cx = 0, cy = B.y } = {}) {
  const k = inward ? -1 : 1;
  for (let i = 0; i < sides; i += 1) {
    const [a, b] = [(i / sides) * TAU, ((i + 1) / sides) * TAU];
    const corner = (t, z) => [[cx + r * Math.cos(t), cy + r * Math.sin(t), z], [k * Math.cos(t), k * Math.sin(t), 0], [k * t * r, z]];
    const four = [corner(a, z0), corner(b, z0), corner(b, z1), corner(a, z1)];
    for (const c of inward ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
      into.position.push(...four[c][0]);
      into.normal.push(...four[c][1]);
      into.uv.push(...four[c][2]);
    }
  }
}

// An annulus round the barrel's axis at z, from r0 to r1, facing +z (1) or -z (-1).
function annulus(into, r0, r1, z, facing, sides = 32) {
  face(into, round(0, B.y, r1, sides), [round(0, B.y, r0, sides).reverse()], z, facing);
}

// A canvas texture that repeats, for a plate or a strip.
function tiled(w, h, draw, repeat = [1, 1]) {
  const map = canvasTex(w, h, draw);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(...repeat);
  return map;
}

// Draw a sign's canvas again, with `draw(pen, w, h)`.
function redraw(made, draw) {
  const map = made?.material?.map;
  const canvas = map?.image;
  const pen = canvas?.getContext?.('2d');
  if (!pen || !canvas.width) return;
  draw(pen, canvas.width, canvas.height);
  map.needsUpdate = true;
}

///////////////
// What the car's and the airlock's own surfaces are drawn with
///////////////

// The airlock tube's lining (17): tall gold panels side by side down the tube, each running round it,
// with a fine pressed seam between them and a staggered joint in each. The foil's own creases come
// with the photographed set. Drawn over 1.2 m round by 1 m along.
function goldPanels(pen, w, h) {
  pen.fillStyle = '#D2A958';
  pen.fillRect(0, 0, w, h);
  const n = 4;
  for (let i = 0; i < n; i += 1) {
    const y = (i / n) * h;
    const tall = h / n;
    pen.fillStyle = ['rgba(255,226,160,0.10)', 'rgba(70,40,10,0.07)', 'rgba(255,226,160,0.04)', 'rgba(70,40,10,0.03)'][i];
    pen.fillRect(0, y, w, tall);
    pen.fillStyle = '#A08045';
    pen.fillRect(0, y, w, h * 0.005);
    pen.fillStyle = '#E6C681';
    pen.fillRect(0, y + h * 0.005, w, h * 0.004);
    const x = ((i * 0.37 + 0.12) % 1) * w;
    pen.fillStyle = '#A08045';
    pen.fillRect(x, y, w * 0.006, tall);
  }
}

// Black and yellow, on the slant: the car's back edge, where it meets the hatch's sill.
function hazard(pen, w, h) {
  pen.fillStyle = '#E8B41F';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1B1E22';
  for (let x = -h; x < w + h; x += h * 1.4) {
    pen.beginPath();
    pen.moveTo(x, h);
    pen.lineTo(x + h * 0.7, h);
    pen.lineTo(x + h * 1.4, 0);
    pen.lineTo(x + h * 0.7, 0);
    pen.closePath();
    pen.fill();
  }
}

// The rack up a rail's inner face: its teeth, ten to a metre.
function rack(pen, w, h) {
  pen.fillStyle = '#7D858C';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#3C4249';
  pen.fillRect(0, h * 0.1, w, h * 0.42);
  pen.fillStyle = '#B5BCC2';
  pen.fillRect(0, h * 0.52, w, h * 0.1);
}

// The call box's face: LIFT over its two buttons, UP with an arrow up beside the upper and DOWN
// with an arrow down beside the lower. The buttons are lit lenses over the dark rings drawn here.
function callFace(pen, w, h) {
  pen.fillStyle = '#20262C';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#59636D';
  pen.lineWidth = w * 0.03;
  pen.strokeRect(w * 0.04, h * 0.03, w * 0.92, h * 0.94);
  pen.fillStyle = '#E8B41F';
  pen.fillRect(w * 0.1, h * 0.07, w * 0.8, h * 0.13);
  text(pen, 'LIFT', w * 0.5, h * 0.135, { font: fitFont(pen, 'LIFT', w * 0.7, Math.round(h * 0.1), FACE, 800), color: '#1B1E22', align: 'center', base: 'middle' });
  const rows = [['UP', 0.36, -1], ['DOWN', 0.72, 1]];
  for (const [word, y, way] of rows) {
    pen.fillStyle = '#0D1013';
    pen.beginPath();
    pen.arc(w * 0.3, h * y, w * 0.17, 0, TAU);
    pen.fill();
    const ax = w * 0.72;
    const ay = h * (y - 0.075);
    pen.fillStyle = '#DCE8F4';
    pen.beginPath();
    pen.moveTo(ax, ay + way * h * 0.035);
    pen.lineTo(ax - w * 0.08, ay - way * h * 0.025);
    pen.lineTo(ax + w * 0.08, ay - way * h * 0.025);
    pen.closePath();
    pen.fill();
    text(pen, word, ax, h * (y + 0.04), { font: fitFont(pen, word, w * 0.4, Math.round(h * 0.075), FACE, 700), color: '#DCE8F4', align: 'center', base: 'middle' });
  }
  text(pen, 'GANTRY 1', w * 0.5, h * 0.92, { font: fitFont(pen, 'GANTRY 1', w * 0.8, Math.round(h * 0.05), FACE, 600), color: '#8FA6B8', align: 'center', base: 'middle' });
}

// The plate on the car's left side.
function placard(pen, w, h) {
  pen.fillStyle = '#E6E8E4';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#1B2230';
  pen.lineWidth = h * 0.04;
  pen.strokeRect(h * 0.04, h * 0.04, w - h * 0.08, h * 0.92);
  pen.fillStyle = '#1B2230';
  pen.fillRect(h * 0.04, h * 0.04, w - h * 0.08, h * 0.28);
  text(pen, 'GANTRY LIFT', w / 2, h * 0.19, { font: fitFont(pen, 'GANTRY LIFT', w * 0.8, Math.round(h * 0.18), FACE, 800), color: '#E6E8E4', align: 'center', base: 'middle' });
  text(pen, '2 CREW  /  300 KG', w / 2, h * 0.49, { font: fitFont(pen, '2 CREW  /  300 KG', w * 0.84, Math.round(h * 0.15), FACE, 700), color: '#1B2230', align: 'center', base: 'middle' });
  text(pen, 'GATE SHUT BEFORE RIDING', w / 2, h * 0.75, { font: fitFont(pen, 'GATE SHUT BEFORE RIDING', w * 0.84, Math.round(h * 0.12), FACE, 600), color: '#7A2A1E', align: 'center', base: 'middle' });
}

// The airlock's screen: its pressure on an arc, each hatch's state and a word for where the cycle
// stands, in the colour of its lamp.
const HUE = { green: INK.green, amber: INK.amber, red: INK.red };
function lockScreen(s) {
  return (pen, w, h) => {
    titled(pen, w, h, 'AIRLOCK', INK.amber);
    const cx = w * 0.25;
    const cy = h * 0.62;
    const r = h * 0.2;
    pen.lineWidth = h * 0.055;
    pen.strokeStyle = '#243240';
    pen.beginPath();
    pen.arc(cx, cy, r, PI * 0.75, PI * 2.25);
    pen.stroke();
    pen.strokeStyle = HUE[s.lamp];
    pen.beginPath();
    pen.arc(cx, cy, r, PI * 0.75, PI * (0.75 + 1.5 * Math.max(0.01, s.kpa / KPA)));
    pen.stroke();
    text(pen, String(s.kpa), cx, cy - h * 0.01, { font: `700 ${Math.round(h * 0.12)}px ${FACE}`, color: INK.caption, align: 'center', base: 'middle' });
    text(pen, 'kPa', cx, cy + h * 0.1, { font: `600 ${Math.round(h * 0.07)}px ${FACE}`, color: INK.dim, align: 'center', base: 'middle' });
    const rows = [['OUTER', s.outer], ['INNER', s.inner]];
    rows.forEach(([name, open], i) => {
      const y = h * (0.4 + i * 0.16);
      text(pen, name, w * 0.52, y, { font: `600 ${Math.round(h * 0.08)}px ${FACE}`, color: '#B9D4E6', base: 'middle' });
      const word = open ? 'OPEN' : 'SHUT';
      text(pen, word, w * 0.94, y, { font: fitFont(pen, word, w * 0.17, Math.round(h * 0.08), FACE, 700), color: open ? INK.amber : INK.green, align: 'right', base: 'middle' });
    });
    pen.fillStyle = HUE[s.lamp];
    pen.fillRect(w * 0.52, h * 0.74, w * 0.42, h * 0.13);
    text(pen, s.word, w * 0.73, h * 0.805, { font: fitFont(pen, s.word, w * 0.38, Math.round(h * 0.085), FACE, 800), color: '#0B1218', align: 'center', base: 'middle' });
  };
}

// The pressure gauge's dial: a cream face, kilopascals from 0 to 120 round three quarters of it, a
// red band past a full atmosphere. The needle is a part of its own.
const SWEEP = (kpa) => ((-135 + (270 * kpa) / 120) * PI) / 180;
function dial(pen, w, h) {
  const c = w / 2;
  const r = w * 0.44;
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = '#2A3036';
  pen.beginPath();
  pen.arc(c, c, r + w * 0.05, 0, TAU);
  pen.fill();
  pen.fillStyle = '#ECE8DA';
  pen.beginPath();
  pen.arc(c, c, r, 0, TAU);
  pen.fill();
  pen.lineWidth = w * 0.05;
  pen.strokeStyle = '#C0392B';
  pen.beginPath();
  pen.arc(c, c, r * 0.8, SWEEP(105) - PI / 2, SWEEP(120) - PI / 2);
  pen.stroke();
  pen.strokeStyle = '#1B2230';
  for (let k = 0; k <= 120; k += 5) {
    const a = SWEEP(k);
    const long = k % 20 === 0;
    pen.lineWidth = long ? w * 0.018 : w * 0.009;
    pen.beginPath();
    pen.moveTo(c + Math.sin(a) * r * (long ? 0.7 : 0.78), c - Math.cos(a) * r * (long ? 0.7 : 0.78));
    pen.lineTo(c + Math.sin(a) * r * 0.9, c - Math.cos(a) * r * 0.9);
    pen.stroke();
    if (k % 40 === 0) text(pen, String(k), c + Math.sin(a) * r * 0.5, c - Math.cos(a) * r * 0.5, { font: `700 ${Math.round(w * 0.1)}px ${FACE}`, color: '#1B2230', align: 'center', base: 'middle' });
  }
  text(pen, 'kPa', c, c + r * 0.45, { font: `600 ${Math.round(w * 0.09)}px ${FACE}`, color: '#3A4450', align: 'center', base: 'middle' });
}

// A small label of a line or two, centred, each line fitted to the plate.
function label(words, { ink = '#1B2230', paper = '#E6E8E4', bar = null } = {}) {
  return (pen, w, h) => {
    pen.fillStyle = paper;
    pen.fillRect(0, 0, w, h);
    const pad = bar ? h * 0.12 : 0;
    if (bar) {
      pen.fillStyle = bar;
      pen.fillRect(0, 0, w, pad);
      pen.fillRect(0, h - pad, w, pad);
    }
    const line = (h - pad * 2) / words.length;
    words.forEach((word, i) => {
      const y = pad + line * (i + 0.5);
      text(pen, word, w / 2, y, { font: fitFont(pen, word, w * 0.86, Math.round(line * 0.6), FACE, i === 0 ? 800 : 600), color: ink, align: 'center', base: 'middle' });
    });
  };
}

///////////////
// The lift
///////////////

// A pane of the shaft's glass: a flat piece that shows what lies outside (world/outside.js).
function pane(zone, geometry, at, ry = 0) {
  const made = new THREE.Mesh(geometry, basic('#A8CCE4', { opacity: 0.12 }));
  made.position.set(...at);
  made.rotation.y = ry;
  made.userData.outside = 'window';
  made.name = 'hm-shaft-glass';
  zone.add(made);
  return made;
}

// The shaft's glass: its two sides the whole way up; the hull's face to -z, all but the airlock's
// mouth, which the barrel fills; and over the gate the aisle's face, with a strip either side of
// the gate's opening.
function shaftGlass(zone) {
  const [y0, y1] = SHAFT;
  const deep = S.z[1] - S.z[0];
  for (const s of [-1, 1]) pane(zone, new THREE.PlaneGeometry(deep, y1 - y0), [s * S.x, (y0 + y1) / 2, (S.z[0] + S.z[1]) / 2], -s * PI / 2);
  const reach = Math.acos(S.x / B.r);
  const lift = Math.sqrt(B.r * B.r - S.x * S.x);
  const under = [[-S.x, y0], [S.x, y0], [S.x, B.y - lift], ...arc(0, B.y, B.r, -reach, -PI + reach, 16).slice(1, -1), [-S.x, B.y - lift]];
  const over = [[-S.x, B.y + lift], ...arc(0, B.y, B.r, PI - reach, reach, 16).slice(1, -1), [S.x, B.y + lift], [S.x, y1], [-S.x, y1]];
  for (const outline of [under, over]) pane(zone, new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)))), [0, 0, S.z[0]]);
  pane(zone, new THREE.PlaneGeometry(S.x * 2, y1 - HIGH), [0, (HIGH + y1) / 2, S.z[1]], PI);
  for (const s of [-1, 1]) pane(zone, new THREE.PlaneGeometry(S.x - HALF, HIGH - y0), [s * (S.x + HALF) / 2, (HIGH + y0) / 2, S.z[1]], PI);
}

// The gantry's two rails up the shaft, each a T of steel with its rack on the face toward the car
// and a fishplate at every joint, and the head beam across them at the top with its sheaves.
function rails(zone, mats) {
  const into = { rib: bin(), dark: bin() };
  const [y0, y1] = SHAFT;
  const tall = y1 - y0;
  const mid = (y0 + y1) / 2;
  for (const s of [-1, 1]) {
    cube(into.rib, 0.012, tall, 0.2, s * (RAIL.x + 0.022), mid, RAIL.z);
    cube(into.rib, 0.044, tall, 0.04, s * RAIL.x, mid, RAIL.z);
    for (let y = 0.9; y < y1; y += 3.0) {
      cube(into.dark, 0.018, 0.34, 0.24, s * (RAIL.x + 0.012), y, RAIL.z);
      for (const dy of [-0.11, 0.11]) for (const dz of [-0.085, 0.085]) cube(into.dark, 0.03, 0.03, 0.03, s * (RAIL.x - 0.008), y + dy, RAIL.z + dz, [s > 0 ? '+u' : '-u']);
    }
  }
  cube(into.rib, S.x * 2 - 0.02, 0.22, 0.24, 0, y1 - 0.2, RAIL.z);
  for (const s of [-1, 1]) {
    const sheave = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.07, 40), mats.dark);
    sheave.rotation.z = PI / 2;
    sheave.position.set(s * 0.55, y1 - 0.42, RAIL.z);
    zone.add(sheave);
  }
  meshes(zone, into, mats, 'rails');
  // The rack, its teeth drawn, up each rail's face toward the car.
  const teeth = worn('#8C949B', { rough: 0.45, metal: 0.6, map: tiled(16, 32, rack, [1, tall * 10]) }, METAL);
  for (const s of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.03, tall), teeth);
    strip.position.set(s * (RAIL.x - 0.023), mid, RAIL.z);
    strip.rotation.y = -s * PI / 2;
    strip.name = 'hm-rails-rack';
    zone.add(strip);
  }
}

// The car, built about its floor and raised as it rides.
function car(zone, mats, own) {
  const group = new THREE.Group();
  group.name = 'hm-car';
  zone.add(group);
  const z0 = BACK;
  const z1 = GATE;
  const zm = (z0 + z1) / 2;
  const deep = z1 - z0;
  const into = { steel: bin(), rib: bin(), rail: bin(), dark: bin() };
  // The floor: its tread on top, its body under, the toe strip at the gate and black and yellow
  // along its back edge.
  const floor = worn('#5C646C', { rough: 0.5, metal: 0.55 }, { set: 'plate', setScale: 0.7, setStrength: [0.8, 1.3, 1], mirror: 0.5, grime: 0.3 });
  const top = bin();
  plate(top, [[-POST - 0.05, z0], [POST + 0.05, z0], [POST + 0.05, z1], [-POST - 0.05, z1]], 0, 1);
  mesh(group, top, floor, 'hm-car-floor');
  cube(into.steel, (POST + 0.05) * 2, 0.2, deep, 0, -0.1, zm, ['+v']);
  cube(into.rail, HALF * 2, 0.012, 0.07, 0, 0.006, z1 - 0.045);
  const stripe = worn('#E8B41F', { rough: 0.7, map: tiled(256, 32, hazard) }, { ...ENAMEL, grime: 0.4 });
  const edge = new THREE.Mesh(new THREE.PlaneGeometry((POST + 0.04) * 2, 0.12), stripe);
  edge.rotation.x = -PI / 2;
  edge.position.set(0, 0.004, z0 + 0.07);
  edge.name = 'hm-car-edge';
  group.add(edge);
  // The cage: four corner posts, the side frames carrying the guide shoes, the top frame and the
  // roof.
  for (const sx of [-1, 1]) {
    for (const z of [z0 + 0.04, z1 - 0.04]) cube(into.rib, 0.08, CAGE, 0.08, sx * POST, CAGE / 2, z);
    cube(into.rib, 0.06, CAGE, 0.06, sx * POST, CAGE / 2, RAIL.z);
    cube(into.rib, 0.08, 0.08, deep, sx * POST, CAGE, zm);
    // Each guide shoe: a bracket off the side frame and two rollers either side of the rail's web.
    for (const y of SHOE) {
      cube(into.dark, 0.05, 0.3, 0.06, sx * (POST + 0.04), y, RAIL.z);
      for (const dz of [-0.07, 0.07]) {
        cube(into.dark, 0.04, 0.03, 0.03, sx * (POST + 0.06), y + 0.1, RAIL.z + dz);
        const tyre = eased([[0, -0.02], [0.045, -0.02], [0.045, 0.02], [0, 0.02]], 0.008);
        const roller = new THREE.Mesh(new THREE.LatheGeometry(tyre.map(([r, y]) => new THREE.Vector2(r, y)), 28), mats.steel);
        roller.rotation.z = PI / 2;
        roller.position.set(sx * (RAIL.x - 0.03), y + 0.1, RAIL.z + Math.sign(dz) * 0.066);
        group.add(roller);
      }
    }
  }
  for (const z of [z0 + 0.04, z1 - 0.04]) cube(into.rib, POST * 2, 0.08, 0.08, 0, CAGE, z);
  cube(into.steel, (POST + 0.05) * 2, 0.04, deep, 0, CAGE + 0.06, zm);
  // The roof's stiffeners under it, its escape hatch's frame and handle, and a gusset in every
  // corner of the top frame and at the foot of every post.
  for (let z = z0 + 0.5; z < z1 - 0.3; z += 0.6) cube(into.rib, POST * 2 - 0.08, 0.05, 0.05, 0, CAGE + 0.015, z, ['+v']);
  for (const [w, d, x, z] of [[0.7, 0.05, 0, zm + 0.5], [0.7, 0.05, 0, zm + 1.05], [0.05, 0.6, -0.33, zm + 0.775], [0.05, 0.6, 0.33, zm + 0.775]]) cube(into.steel, w, 0.03, d, x, CAGE + 0.025, z, ['+v']);
  cube(into.dark, 0.2, 0.03, 0.03, 0, CAGE + 0.005, zm + 0.775, ['+v']);
  for (const sx of [-1, 1]) {
    for (const z of [z0 + 0.04, z1 - 0.04]) {
      const dz = z < zm ? 1 : -1;
      rod(into.rib, [sx * POST, CAGE - 0.28, z], [sx * POST, CAGE - 0.03, z + dz * 0.25], 0.02, 4);
      rod(into.rib, [sx * POST, CAGE - 0.28, z], [sx * (POST - 0.25), CAGE - 0.03, z], 0.02, 4);
      cube(into.dark, 0.16, 0.02, 0.16, sx * POST, 0.01, z);
    }
  }
  // The floor's edge angles along the sides, a few millimetres under the tread rather than in its plane.
  for (const sx of [-1, 1]) cube(into.steel, 0.05, 0.05, deep, sx * (POST + 0.025), -0.029, zm, ['-v']);
  // The sides: a kick plate, mesh to the waist, a mid rail and the handrail on top.
  for (const sx of [-1, 1]) {
    const x = sx * POST;
    cube(into.steel, 0.02, 0.16, deep - 0.1, x, 0.08, zm);
    cube(into.dark, 0.04, 0.04, deep - 0.1, x, 0.55, zm);
    rod(into.rail, [x - sx * 0.04, 1.08, z0 + 0.1], [x - sx * 0.04, 1.08, z1 - 0.1], 0.022, 6);
    for (const z of [z0 + 0.6, z1 - 0.6]) cube(into.dark, 0.05, 0.03, 0.03, x - sx * 0.02, 1.08, z);
    cube(into.dark, 0.04, 0.04, deep - 0.1, x, 1.1, zm);
    for (let z = z0 + 0.18; z < z1 - 0.1; z += 0.13) cube(into.dark, 0.016, 1.02, 0.016, x, 0.59, z, ['-v', '+v']);
  }
  // The call box's conduit up the post to the roof, its junction box, and the red stop button
  // under the call box.
  rod(into.dark, [CALL.x + 0.1, CALL.y + 0.24, CALL.z + 0.08], [CALL.x + 0.1, CAGE - 0.05, CALL.z + 0.08], 0.018, 6);
  cube(into.dark, 0.08, 0.16, 0.14, CALL.x + 0.1, CAGE - 0.4, CALL.z + 0.08);
  cube(into.dark, 0.08, 0.12, 0.12, CALL.x + 0.06, CALL.y - 0.32, CALL.z);
  const mushroom = eased([[0.03, -0.02], [0.045, -0.006], [0.045, 0.008], [0.024, 0.02], [0, 0.022]], 0.012, 3);
  const stop = new THREE.Mesh(new THREE.LatheGeometry(mushroom.map(([r, y]) => new THREE.Vector2(r, y)), 32), worn('#C0392B', { rough: 0.45 }, ENAMEL));
  stop.rotation.z = PI / 2;
  stop.position.set(CALL.x, CALL.y - 0.32, CALL.z);
  group.add(stop);
  sign(group, 0.12, 0.04, label(['STOP'], { paper: '#E8B41F' }), { x: CALL.x + 0.019, y: CALL.y - 0.44, z: CALL.z, ry: -PI / 2, ppm: 900 });
  // The roof's lamp: a dark housing, its lit lens under it and three cage bars.
  const lampZ = zm - 0.2;
  cube(into.dark, 0.32, 0.06, 0.52, 0, CAGE - 0.01, lampZ);
  const lens = new THREE.Mesh(roundedBox(0.24, 0.03, 0.42, 0.012, 2), basic('#FFF4DA', { fog: false }));
  lens.position.set(0, CAGE - 0.045, lampZ);
  group.add(lens);
  for (const dz of [-0.14, 0, 0.14]) pipe(into.steel, [[-0.14, CAGE - 0.035, lampZ + dz], [-0.14, CAGE - 0.08, lampZ + dz], [-0.13, CAGE - 0.09, lampZ + dz], [0.13, CAGE - 0.09, lampZ + dz], [0.14, CAGE - 0.08, lampZ + dz], [0.14, CAGE - 0.035, lampZ + dz]], 0.008, 8);
  // The call box on the right back post: its housing, its face, two lit buttons in their rings.
  pour(into.dark, roundedBox(0.1, 0.48, 0.26, 0.02, 3), CALL.x + 0.06, CALL.y, CALL.z);
  cube(into.dark, 0.08, 0.06, 0.06, CALL.x + 0.12, CALL.y + 0.18, CALL.z);
  sign(group, 0.24, 0.44, callFace, { x: CALL.x + 0.008, y: CALL.y, z: CALL.z, ry: -PI / 2, ppm: 400, fog: false });
  const buttons = {};
  for (const [name, dy, colour] of [['up', CALL.up, LAMPS.green], ['down', CALL.down, LAMPS.amber]]) {
    const bz = CALL.z - 0.048;
    const by = CALL.y + dy + 0.036;
    const collar = eased([[0.041, -0.01], [0.041, 0.004], [0.034, 0.01], [0.027, 0.01], [0.0265, 0.004]], 0.004);
    const ring = new THREE.Mesh(new THREE.LatheGeometry(collar.map(([r, y]) => new THREE.Vector2(r, y)), 32), mats.steel);
    ring.rotation.z = PI / 2;
    ring.position.set(CALL.x - 0.002, by, bz);
    group.add(ring);
    const cap = new THREE.Mesh(new THREE.CircleGeometry(0.027, 32), basic(colour, { fog: false }));
    cap.rotation.y = -PI / 2;
    cap.position.set(CALL.x - 0.0125, by, bz);
    cap.userData.lit = new THREE.Color(colour);
    group.add(cap);
    buttons[name] = cap;
  }
  // The plate on the car's left side.
  cube(into.dark, 0.02, 0.22, 0.4, -POST + 0.03, 1.42, zm);
  sign(group, 0.38, 0.2, placard, { x: -POST + 0.045, y: 1.42, z: zm, ry: PI / 2, ppm: 600 });
  meshes(group, into, mats, 'car');
  // The gate: two mesh leaves shut across the opening, sliding apart along x, as the hull's do.
  const leaves = [-1, 1].map((side) => {
    const leaf = new THREE.Group();
    leaf.position.set(side * HALF / 2, 0, z1 - 0.03);
    leaf.userData = { side, rest: side * HALF / 2, travel: HALF };
    group.add(leaf);
    const lb = { rib: bin(), dark: bin() };
    const w = HALF;
    for (const dx of [-w / 2 + 0.025, w / 2 - 0.025]) cube(lb.rib, 0.05, HIGH, 0.05, dx, HIGH / 2, 0);
    for (const y of [0.05, 1.4, HIGH - 0.05]) cube(lb.rib, w, 0.05, 0.05, 0, y, 0);
    for (let i = 1; i < 6; i += 1) cube(lb.dark, 0.02, HIGH - 0.1, 0.02, -w / 2 + (i * w) / 6, HIGH / 2, 0);
    if (side > 0) cube(lb.dark, 0.04, 0.22, 0.05, -w / 2 + 0.06, 1.05, -0.04);
    meshes(leaf, lb, mats, 'gate');
    return leaf;
  });
  const light = lamp(group, [0, CAGE - 0.18, lampZ], LAMPS.white, { power: 5, distance: 6, lens: false });
  Object.assign(own, { car: group, leaves, buttons, light });
}

// Blip-A's faceted approach, fitted around the upper landing of the berth lift.
function passage(zone, mats) {
  // Its stone and its edges, as the kit has them, with the grain of cut rock.
  mats = {
    crystal: worn('#2D2926', { rough: 0.44, metal: 0.25, side: THREE.DoubleSide }, { set: 'marble', setScale: 1.1, setStrength: [0.9, 0.8, 0.4], mirror: 0.5 }),
    crystalEdge: worn('#64594A', { rough: 0.5, metal: 0.28 }, METAL),
  };
  const into = { crystal: bin(), crystalEdge: bin() };
  const [near, far] = LANDING.z;
  const sill = DECKS.top - 0.03;
  const head = DECKS.top + LANDING.head - 0.16;
  const sideAt = (t) => 1.02 + 0.045 * Math.sin(PI * t);
  const roof = (side, i) => [side * (sideAt(i / 6) - 0.045), head - 0.16 * hash(18 * side + 3 * i + 3), near + (far - near) * i / 6];
  for (const side of [-1, 1]) {
    let edge = null;
    for (let i = 0; i <= 6; i += 1) {
      const t = i / 6;
      const z = near + t * (far - near);
      const k = 18 * side + 3 * i;
      const lip = Math.sin(Math.PI * t);
      const x = side * sideAt(t);
      const row = [
        [x, sill, z],
        [x + side * (0.04 + 0.06 * hash(k + 1)), sill + 1.05 + 0.19 * hash(k + 2), z + 0.04 * lip],
        roof(side, i),
      ];
      if (edge) {
        for (let j = 0; j < 2; j += 1) {
          const [a, b, c, d] = [edge[j], row[j], row[j + 1], edge[j + 1]];
          quad(into.crystal, [a, b, c, d], [-side, 0, 0]);
          rod(into.crystalEdge, a, c, 0.006, 3);
          rod(into.crystalEdge, b, c, 0.005, 3);
        }
      }
      edge = row;
    }
  }
  for (let i = 0; i < 6; i += 1) {
    const z0 = near + (far - near) * i / 6;
    const z1 = near + (far - near) * (i + 1) / 6;
    const a = roof(-1, i);
    const b = roof(1, i);
    const c = roof(1, i + 1);
    const d = roof(-1, i + 1);
    quad(into.crystal, [a, b, c, d], [0, -1, 0]);
    rod(into.crystalEdge, a, c, 0.009, 3);
    const tread = (x, z) => [x, DECKS.top - 0.018, z];
    const seam = (step, z) => tread((hash(step + 36) - 0.5) * 0.82, z);
    const start = seam(i, z0);
    const next = seam(i + 1, z1);
    quad(into.crystal, [tread(-LANDING.half, z0), start, next, tread(-LANDING.half, z1)], [0, 1, 0]);
    quad(into.crystal, [start, tread(LANDING.half, z0), tread(LANDING.half, z1), next], [0, 1, 0]);
    rod(into.crystalEdge, start, next, 0.009, 3);
  }
  meshes(zone, into, mats, 'berth-passage');
}

///////////////
// The airlock
///////////////

// The barrel: its lining of gold panels from the bulkhead to its mouth, three ribs, the grating
// over its floor and the trough under it, bare metal handholds along its upper sides, the light
// along its crown, and the ring round its mouth in the quilted hull.
function barrel(zone, mats) {
  const [z0, z1] = [B.z[0], MOUTH];
  const lining = bin();
  band(lining, B.r, z0, z1, { sides: 72 });
  const drawn = tiled(512, 512, goldPanels, [1 / 1.2, 1]);
  const gold = worn('#FFFFFF', { rough: 0.34, metal: 0.6, map: drawn }, { set: 'foil', setScale: 0.8, setStrength: [0.3, 0.5, 0.6], mirror: 1.7 });
  const pressed = relief(drawn.image, { strength: 1.1, wrap: true });
  if (pressed) {
    pressed.wrapS = pressed.wrapT = THREE.RepeatWrapping;
    pressed.repeat.copy(drawn.repeat);
    gold.normalMap = pressed;
  }
  mesh(zone, lining, gold, 'hm-airlock-lining');
  const into = { rib: bin(), rail: bin(), dark: bin(), steel: bin(), white: bin() };
  for (const z of [z0 + 0.12, (z0 + z1) / 2, z1 - 0.12]) {
    turned(into.rib, eased([[B.r, z + 0.04], [B.r - 0.035, z + 0.04], [B.r - 0.035, z - 0.04], [B.r, z - 0.04]], 0.014, 1), { sides: 54 });
  }
  // The grating: bars along the barrel over a dark trough, on cross bearers and two side angles.
  const chord = Math.sqrt(B.r * B.r - (B.y - DECKS.top) ** 2) - 0.01;
  const [g0, g1] = [z0 + 0.05, z1];
  plate(into.dark, [[-chord, g0], [chord, g0], [chord, g1], [-chord, g1]], DECKS.top - 0.045, 1);
  for (let x = -chord + 0.04; x <= chord - 0.03; x += 0.065) cube(into.steel, 0.014, 0.04, g1 - g0, x, DECKS.top - 0.02, (g0 + g1) / 2, ['-v', '-w', '+w']);
  for (let z = g0 + 0.1; z < g1; z += 0.3) cube(into.dark, chord * 2, 0.03, 0.025, 0, DECKS.top - 0.055, z, ['-v']);
  for (const s of [-1, 1]) cube(into.rib, 0.05, 0.1, g1 - g0, s * (chord - 0.02), DECKS.top - 0.05, (g0 + g1) / 2);
  // The handholds: a bare metal rail along either upper side, on standoffs to the wall.
  for (const s of [-1, 1]) {
    const a = PI / 2 - s * 0.82;
    const inner = [1.15 * Math.cos(a), B.y + 1.15 * Math.sin(a)];
    const wall = [(B.r - 0.02) * Math.cos(a), B.y + (B.r - 0.02) * Math.sin(a)];
    rod(into.rail, [inner[0], inner[1], z0 + 0.3], [inner[0], inner[1], z1 - 0.3], 0.022, 6);
    for (const z of [z0 + 0.4, z1 - 0.4]) rod(into.dark, [inner[0], inner[1], z], [wall[0], wall[1], z], 0.015, 4);
  }
  // The crown light's housing.
  cube(into.rib, 0.2, 0.06, z1 - z0 - 0.4, 0, B.y + B.r - 0.06, (z0 + z1) / 2);
  // The mouth: a round ring on its face and round its edge, the dark seal just inside it, and the
  // white quilted hull round the ring (17).
  turned(into.white, eased([[B.r + 0.14, z1 - 0.12], [B.r + 0.14, z1], [O.r + 0.02, z1], [O.r + 0.02, z1 - 0.02]], 0.022), { sides: 68 });
  turned(into.rib, eased([[O.r + 0.064, z1 - 0.002], [O.r + 0.064, z1 + 0.014], [O.r + 0.008, z1 + 0.014], [O.r + 0.008, z1 - 0.002]], 0.008, 1), { sides: 68 });
  into.seal = bin();
  band(into.seal, B.r - 0.01, z1 - 0.085, z1 + 0.002, { sides: 72 });
  into.quilt = bin();
  annulus(into.quilt, B.r + 0.13, B.r + 0.95, z1 - 0.012, 1, 64);
  meshes(zone, into, mats, 'airlock');
  const strip = new THREE.Mesh(roundedBox(0.075, 0.024, z1 - z0 - 0.66, 0.011, 1), basic('#D9AC73', { fog: false }));
  strip.position.set(0, B.y + B.r - 0.092, (z0 + z1) / 2);
  strip.name = 'hm-airlock-crown';
  zone.add(strip);
  lamp(zone, [0.18, B.y + B.r - 0.21, z1 - 0.23], '#E0A55E', { power: 1.9, distance: 2.65, lens: false });
}

// A stencil on the inner hatch's face: `words` in `ink` on clear, turned upside down when `flip`, as
// "EV HATCH 1" is (16).
function lettered(words, ink, { flip = false, frame = false } = {}) {
  return (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    if (flip) {
      pen.translate(w, h);
      pen.rotate(PI);
    }
    if (frame) {
      pen.fillStyle = 'rgba(236,232,222,0.9)';
      pen.fillRect(w * 0.04, h * 0.06, w * 0.92, h * 0.88);
      pen.strokeStyle = ink;
      pen.lineWidth = h * 0.06;
      pen.strokeRect(w * 0.04, h * 0.06, w * 0.92, h * 0.88);
    }
    text(pen, words, w / 2, h * 0.55, { font: fitFont(pen, words, w * 0.86, Math.round(h * 0.72), FACE, 800), color: ink, align: 'center', base: 'middle' });
  };
}

// The bulkhead at the tube's inner end and the inner hatch in it (16, 19, 23): the airlock's face of
// the bulkhead round the opening; the dark ring the hatch shuts on, its jamb through the bulkhead
// and a ring of bolts on each face; and the hatch itself, hung on its hinge at -x just inside the
// control room and swung open into it: an off-white round dish, its dished middle toward the
// airlock, its small round window with a thick dark rim at the upper left as seen from the airlock,
// two curved handles low on each face, a carrying bracket at its top and its stencils, "ВЛ1" over the
// dish and "EV HATCH 1" upside down under it.
function bulkhead(zone, mats, own) {
  const { z, r, ring } = INNER;
  const into = { white: bin(), dark: bin(), steel: bin(), lining: bin() };
  annulus(into.lining, ring - 0.02, B.r + 0.03, z + 0.05, 1, 72);
  // The ring and its jamb, but where they would stand up out of the floor, which runs on through
  // the hatch over a dark sill.
  const clear = (...bearings) => bearings.every((t) => B.y + ring * Math.sin(t) >= DECKS.top + 0.005);
  turned(into.dark, eased([[ring, z + 0.04], [ring, z + 0.055], [r, z + 0.055], [r, z - 0.055], [ring, z - 0.055], [ring, z - 0.04]], 0.018, 1), { sides: 84, keep: clear });
  const sill = Math.sqrt(ring * ring - (B.y - DECKS.top) ** 2);
  cube(into.dark, 2 * sill, 0.006, 0.13, 0, DECKS.top + 0.003, z, ['-v']);
  for (const [face, s] of [[z + 0.055, 1], [z - 0.055, -1]]) {
    for (let i = 0; i < 16; i += 1) {
      const a = ((i + 0.5) / 16) * TAU;
      const at = (r + ring) / 2;
      bolt(into.steel, at * Math.cos(a), B.y + at * Math.sin(a), face, s);
    }
  }
  meshes(zone, into, mats, 'bulkhead');

  // The hatch, on its hinge: built about its own middle, `c` from the hinge.
  const leaf = new THREE.Group();
  leaf.position.set(...INNER.hinge);
  zone.add(leaf);
  const c = [-INNER.hinge[0], 0, 0];
  const paint = worn('#E3DCCE', {
    rough: 0.6,
    metal: 0.1,
    map: tiled(256, 256, (pen, w, h) => {
      pen.fillStyle = '#DFD9CA';
      pen.fillRect(0, 0, w, h);
      for (let i = 0; i < 410; i += 1) {
        pen.fillStyle = i % 3 ? 'rgba(88,71,55,0.15)' : 'rgba(255,253,239,0.32)';
        pen.fillRect(hash(i * 3) * w, hash(i * 3 + 1) * h, 1 + hash(i * 3 + 2) * 7, 1.2);
      }
    }, [2, 2]),
  }, ENAMEL);
  const port = I.port;
  const win = [c[0] + port.at[0], port.at[1]];
  const skin = bin();
  for (const side of [-1, 1]) {
    face(skin, round(c[0], 0, r + 0.014, 68), [round(...win, port.r, 40).reverse()], side * 0.03, side);
  }
  turned(skin, eased([[r + 0.014, -0.03], [r + 0.03, -0.03], [r + 0.03, 0.03], [r + 0.014, 0.03]], 0.014, 1), { sides: 68, cx: c[0], cy: 0 });
  mesh(leaf, skin, paint, 'hm-inner-door');
  // The dish, a shallow dome toward the airlock, its edge a fine dark line.
  const R = 1.7;
  const rim = 0.51;
  const dishY = -0.06;
  const theta = Math.asin(rim / R);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 3, 0, TAU, 0, theta), paint);
  dome.rotation.x = PI / 2;
  dome.position.set(c[0], dishY, 0.03 - R * Math.cos(theta));
  leaf.add(dome);
  const lb = { dark: bin(), steel: bin(), seal: bin() };
  const ringAt = (into, cx, cy, r0, r1, zz, facing, sides = 40) => {
    for (let i = 0; i < sides; i += 1) {
      const [a, b] = [(i / sides) * TAU, ((i + 1) / sides) * TAU];
      const p = (rr, t) => [cx + rr * Math.cos(t), cy + rr * Math.sin(t), zz];
      quad(into, [p(r0, a), p(r1, a), p(r1, b), p(r0, b)], [0, 0, facing]);
    }
  };
  ringAt(lb.dark, c[0], dishY, rim, rim + 0.012, 0.0315, 1, 64);
  ringAt(lb.seal, c[0], 0, r - 0.032, r + 0.016, 0.032, 1, 68);
  for (let i = 0; i < 19; i += 1) {
    const a = i * TAU / 19;
    const rr = r + (hash(i + 7) - 0.5) * 0.032;
    const x = c[0] + rr * Math.cos(a);
    const y = rr * Math.sin(a);
    const length = 0.007 + hash(i + 13) * 0.025;
    rod(i % 3 ? lb.dark : lb.steel, [x, y, 0.033], [x + length * Math.sin(a), y - length * Math.cos(a), 0.033], 0.0017, 3);
  }
  // The window at the upper left, seen from the airlock (-x), its thick dark rim on both faces.
  for (const [zz, facing] of [[0.048, 1], [-0.048, -1]]) {
    const lip = eased([[port.r + 0.065, 0.03], [port.r + 0.065, 0.048], [port.r + 0.006, 0.048], [port.r + 0.006, 0.03]], 0.016, 1);
    turned(lb.seal, facing > 0 ? lip : over(lip), { sides: 40, cx: win[0], cy: win[1] });
    ringAt(lb.steel, ...win, port.r, port.r + 0.012, zz + 0.002 * facing, facing);
  }
  band(lb.steel, port.r, -0.05, 0.05, { sides: 40, cx: win[0], cy: win[1] });
  // The two curved handles low on each face, and the bracket at its top.
  for (const facing of [1, -1]) {
    const zz = facing * 0.03;
    for (const s of [-1, 1]) {
      const [hx, hy] = [c[0] + s * 0.43, -0.4];
      const bow = [0, 1, 2, 3, 4, 5, 6].map((k) => {
        const t = (k / 6 - 0.5) * 0.9;
        return [hx + s * 0.06 * Math.cos(t * 2.4), hy + 0.24 * t, zz + facing * (0.045 + 0.015 * Math.cos(t * 3))];
      });
      pipe(lb.steel, bow, 0.014, 5);
      for (const end of [bow[0], bow[6]]) rod(lb.steel, [end[0], end[1], zz], end, 0.012, 4);
    }
  }
  for (const s of [-1, 1]) rod(lb.dark, [c[0] + s * 0.1, 0.86, 0.03], [c[0] + s * 0.1, 0.86, 0.075], 0.012, 4);
  rod(lb.dark, [c[0] - 0.12, 0.86, 0.075], [c[0] + 0.12, 0.86, 0.075], 0.014, 4);
  meshes(leaf, lb, mats, 'inner');
  const glass = new THREE.Mesh(new THREE.CircleGeometry(port.r, 40), mats.viewport);
  glass.position.set(...win, 0);
  glass.name = 'hm-inner-porthole';
  leaf.add(glass);
  sign(leaf, 0.3, 0.15, lettered('ВЛ1', '#8A2A22', { frame: true }), { x: c[0] - 0.02, y: 0.83 - 0.02, z: 0.036, ppm: 500, transparent: true });
  sign(leaf, 0.46, 0.07, lettered('EV HATCH 1', '#2A2C2E', { flip: true, frame: true }), { x: c[0], y: -0.74, z: 0.034, ppm: 600, transparent: true });
  own.inner = leaf;
}

// The outer hatch, on its hinge at +x outside the rim: a round door with its hinge arms, the
// handwheel and its spokes, the latch dogs round its edge and the window, inside; the handle's disc
// and the window, outside.
function hatch(zone, mats, own) {
  const group = new THREE.Group();
  group.position.set(...HINGE);
  zone.add(group);
  const c = [-HINGE[0], 0, -0.05];
  const into = { dark: bin(), steel: bin(), rail: bin(), seal: bin() };
  const inside = c[2] - 0.05;
  // The door itself: a rolled edge, a flange for the dogs and the field pressed in a little inside it.
  const pressing = eased([[0, inside + 0.014], [0.86, inside + 0.014], [0.89, inside], [O.r, inside], [O.r, inside + 0.1], [0.89, inside + 0.1], [0.86, inside + 0.086], [0, inside + 0.086]], 0.012, 1);
  const plug = bin();
  turned(plug, pressing, { sides: 64, cx: c[0], cy: 0 });
  mesh(group, plug, worn('#E8E9E6', { rough: 0.55, metal: 0.05 }, ENAMEL), 'hm-outer-hatch');
  // The handwheel: a round rim on three spokes, on a hub.
  const wheel = 0.3;
  pour(into.steel, new THREE.TorusGeometry(wheel, 0.018, 8, 36), c[0], 0, inside - 0.08);
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * TAU + PI / 2;
    rod(into.steel, [c[0], 0, inside - 0.08], [c[0] + wheel * Math.cos(a), wheel * Math.sin(a), inside - 0.08], 0.012, 4);
  }
  turned(into.dark, eased([[0, inside - 0.1], [0.05, inside - 0.1], [0.05, inside + 0.004], [0.08, inside + 0.014]], 0.014), { sides: 28, cx: c[0], cy: 0 });
  // The latch dogs round its edge, inside.
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU + PI / 8;
    pour(into.dark, roundedBox(0.12, 0.12, 0.05, 0.02, 1), c[0] + (O.r - 0.12) * Math.cos(a), (O.r - 0.12) * Math.sin(a), inside - 0.025);
  }
  // The hinge: two knuckles on a pin and the arms out to the door.
  rod(into.dark, [0, -0.85, 0], [0, 0.85, 0], 0.035, 8);
  for (const y of [-0.62, 0.62]) {
    cube(into.dark, 0.16, 0.14, 0.14, 0, y, 0);
    cube(into.steel, 0.42, 0.08, 0.06, -0.24, y, -0.02);
  }
  // Outside: the handle's disc and its bar.
  const outside = c[2] + 0.05;
  turned(into.dark, eased([[0.34, outside - 0.014], [0.34, outside + 0.03], [0, outside + 0.03]], 0.014, 1), { sides: 36, cx: c[0], cy: -0.14 });
  rod(into.rail, [c[0] - 0.22, -0.14, outside + 0.045], [c[0] + 0.22, -0.14, outside + 0.045], 0.025, 5);
  // The window's dark glass, on either face in a moulded rim.
  const surround = eased([[0.225, outside - 0.014], [0.225, outside + 0.016], [0.168, outside + 0.016], [0.168, outside - 0.014]], 0.014, 1);
  for (const run of [surround, over(surround, c[2])]) turned(into.seal, run, { sides: 36, cx: c[0], cy: 0.63 });
  meshes(group, into, mats, 'hatch');
  const dark = worn('#16283A', { rough: 0.12, metal: 0.3 }, { mirror: 0.9, grime: 0.05 });
  for (const [zz, ry] of [[inside + 0.004, PI], [outside - 0.004, 0]]) {
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.17, 48), dark);
    glass.position.set(c[0], 0.63, zz);
    glass.rotation.y = ry;
    group.add(glass);
  }
  own.hatch = group;
}

// The Orlan suit, hung on the left wall by its backpack, which is its door, and facing into the
// barrel: white, its helmet set into the hard upper torso with the gold visor down and the small
// window on top, a headlamp either side, the control panel on its chest, the hatch's lever down its
// right side, its arms and legs in soft joints with red bands, its gloves and boots; the umbilical
// from its chest to the wall.
function orlan(zone, mats) {
  const { x, z, foot } = SUIT;
  const red = worn('#B8322A', { rough: 0.7 }, CLOTH);
  const cloth = worn('#EDEEEA', { rough: 0.8 }, CLOTH);
  const into = { white: bin(), dark: bin(), seat: bin(), steel: bin(), desk: bin(), cloth: bin() };
  const bands = bin();
  // The hard upper torso, rounded, its waist's soft joint and the trunk under it; the backpack
  // behind, on two brackets to the wall; the shoulders' bearings.
  const hard = worn('#EDEEEA', { rough: 0.55 }, ENAMEL);
  for (const [r0, r1, tall, y, k, roll, made] of [[0.3, 0.27, 0.56, 1.37, 0.62, 0.09, hard], [0.262, 0.262, 0.06, 1.07, 0.66, 0.03, mats.seat], [0.25, 0.22, 0.22, 0.95, 0.7, 0.05, cloth]]) {
    const run = eased([[0, -tall / 2], [r1, -tall / 2], [r0, tall / 2], [0, tall / 2]], roll, 2);
    const piece = new THREE.Mesh(new THREE.LatheGeometry(run.map(([r, h]) => new THREE.Vector2(r, h)), 34), made);
    piece.scale.x = k;
    piece.position.set(x, foot + y, z);
    zone.add(piece);
  }
  pour(into.white, roundedBox(0.24, 0.8, 0.5, 0.05, 2), x - 0.29, foot + 1.32, z);
  for (const s of [-1, 1]) {
    const bearing = eased([[0.1, 0.24], [0.1, 0.315], [0, 0.315]], 0.018, 1);
    turned(into.dark, s > 0 ? bearing.map(([r, k]) => [r, z + k]) : over(bearing.map(([r, k]) => [r, z + k]), z), { sides: 28, cx: x + 0.02, cy: foot + 1.53 });
  }
  cube(into.seat, 0.02, 0.72, 0.42, x - 0.42, foot + 1.32, z);
  rod(into.dark, [x - 0.35, foot + 1.0, z + 0.27], [x - 0.35, foot + 1.6, z + 0.27], 0.016, 5);
  for (const dz of [-0.16, 0.16]) cube(into.dark, 0.26, 0.05, 0.06, x - 0.5, foot + 1.66, z + dz);
  // The chest panel, its knobs and its little display.
  pour(into.desk, roundedBox(0.1, 0.16, 0.34, 0.022, 2), x + 0.21, foot + 1.22, z);
  for (const dz of [-0.11, 0, 0.11]) rod(into.steel, [x + 0.26, foot + 1.25, z + dz], [x + 0.29, foot + 1.25, z + dz], 0.018, 6);
  cube(into.dark, 0.012, 0.05, 0.12, x + 0.262, foot + 1.18, z);
  // Legs: thigh, knee, shin, a red band on each thigh, the boots.
  for (const s of [-1, 1]) {
    const hip = [x, foot + 0.92, z + s * 0.12];
    const knee = [x + 0.03, foot + 0.5, z + s * 0.13];
    const ankle = [x, foot + 0.14, z + s * 0.13];
    rod(into.cloth, hip, knee, 0.09, 22);
    rod(into.cloth, knee, ankle, 0.08, 22);
    bellows(into.seat, knee, 0.052, 0.097);
    sleeve(bands, hip[0] + 0.012, foot + 0.72, foot + 0.78, hip[2] + s * 0.004, 0.096);
    pour(into.cloth, roundedBox(0.3, 0.13, 0.14, 0.055, 2), x + 0.06, foot + 0.085, z + s * 0.13);
    pour(into.dark, roundedBox(0.32, 0.03, 0.15, 0.014, 1), x + 0.06, foot + 0.015, z + s * 0.13);
  }
  // Arms: shoulder, elbow, wrist, a red band on each upper arm, the gloves and the wrist mirror.
  for (const s of [-1, 1]) {
    const shoulder = [x + 0.02, foot + 1.53, z + s * 0.33];
    const elbow = [x + 0.05, foot + 1.2, z + s * 0.36];
    const wrist = [x + 0.13, foot + 0.93, z + s * 0.34];
    pour(into.cloth, new THREE.SphereGeometry(0.08, 20, 8), ...shoulder);
    rod(into.cloth, shoulder, elbow, 0.08, 22);
    rod(into.cloth, elbow, wrist, 0.07, 22);
    bellows(into.seat, elbow, 0.048, 0.087);
    sleeve(bands, x + 0.0375, foot + 1.38, foot + 1.44, shoulder[2] + s * 0.012, 0.087);
    sleeve(into.dark, wrist[0] + 0.01, wrist[1] - 0.032, wrist[1] + 0.006, wrist[2], 0.077);
    pour(into.seat, roundedBox(0.11, 0.15, 0.06, 0.028, 2), wrist[0] + 0.04, wrist[1] - 0.1, wrist[2]);
    if (s < 0) cube(into.steel, 0.07, 0.01, 0.05, elbow[0] + 0.1, elbow[1] - 0.1, elbow[2] + 0.04);
  }
  // The umbilical, from the chest panel's side round to its socket on the wall.
  const hose = new THREE.CatmullRomCurve3([[x + 0.2, foot + 1.12, z - 0.18], [x + 0.25, foot + 0.82, z - 0.36], [x + 0.05, foot + 0.6, z - 0.56], [-1.12, foot + 0.82, z - 0.62]].map((p) => new THREE.Vector3(...p)));
  pipe(into.dark, hose.getPoints(12).map((p) => p.toArray()), 0.022, 12);
  cube(into.dark, 0.08, 0.14, 0.14, -1.2, foot + 0.82, z - 0.62);
  meshes(zone, into, { ...mats, cloth }, 'suit');
  mesh(zone, bands, red, 'hm-suit-bands');
  // The helmet: a white dome on the torso, the gold visor over its front, the small window on top
  // and a headlamp either side.
  const hx = x + 0.04;
  const hy = foot + 1.72;
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 11, 0, TAU, 0, PI * 0.62), hard);
  shell.position.set(hx, hy, z);
  zone.add(shell);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.205, 22, 12, -PI * 0.33, PI * 0.66, PI * 0.2, PI * 0.38), worn('#C9962E', { rough: 0.16, metal: 0.85 }, { mirror: 1.6, grime: 0.04 }));
  visor.position.set(hx, hy, z);
  visor.rotation.y = PI;
  visor.name = 'hm-suit-visor';
  zone.add(visor);
  // The visor's frame: a round moulding along its four edges.
  const on = (a, b) => [hx + 0.204 * Math.cos(a) * Math.sin(b), hy + 0.204 * Math.cos(b), z + 0.204 * Math.sin(a) * Math.sin(b)];
  const [wide, crown, chin] = [PI * 0.33, PI * 0.2, PI * 0.58];
  const steps = Array.from({ length: 12 }, (_, i) => i / 11);
  const frame = bin();
  pipe(frame, [...steps.map((t) => on(-wide + 2 * wide * t, crown)), ...steps.map((t) => on(wide, crown + (chin - crown) * t)), ...steps.map((t) => on(wide - 2 * wide * t, chin)), ...steps.map((t) => on(-wide, chin + (crown - chin) * t))], 0.0088, 8);
  mesh(zone, frame, hard, 'hm-suit-frame');
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.207, 12, 5, -PI * 0.12, PI * 0.24, PI * 0.04, PI * 0.12), worn('#16283A', { rough: 0.12, metal: 0.3 }, { mirror: 0.9, grime: 0.05 }));
  top.position.set(hx, hy, z);
  top.rotation.y = PI;
  zone.add(top);
  for (const s of [-1, 1]) {
    const barrel = eased([[0, -0.045], [0.04, -0.045], [0.035, 0.045], [0.029, 0.045], [0.029, 0.03]], 0.006, 1);
    const head = new THREE.Mesh(new THREE.LatheGeometry(barrel.map(([r, h]) => new THREE.Vector2(r, h)), 20), mats.dark);
    head.rotation.z = -PI / 2;
    head.position.set(hx + 0.08, hy + 0.06, z + s * 0.2);
    zone.add(head);
    const glassy = new THREE.Mesh(new THREE.CircleGeometry(0.03, 28), basic('#FFF4DA', { fog: false }));
    glassy.rotation.y = PI / 2;
    glassy.position.set(hx + 0.119, hy + 0.06, z + s * 0.2);
    zone.add(glassy);
  }
}

// The cycle panel on the right wall: its housing, the screen, the pressure gauge and its needle,
// the lamp in its bezel, the guarded CYCLE button, and their labels; built about its face and set
// on the wall at PANEL.small its size, the small panel the film's tube has beside its hatch (17).
function panel(room, mats, own) {
  const { x, y, z } = PANEL;
  const held = new THREE.Group();
  held.position.set(x, y, z);
  held.scale.setScalar(PANEL.small);
  room.add(held);
  const zone = new THREE.Group();
  zone.position.set(-x, -y, -z);
  held.add(zone);
  const into = { dark: bin(), rail: bin(), desk: bin() };
  pour(into.desk, roundedBox(0.4, 0.88, 0.56, 0.035, 2), x + 0.2, y, z);
  pour(into.dark, roundedBox(0.024, 0.8, 0.5, 0.01, 1), x - 0.002, y, z);
  // The screen's and the gauge's moulded bezels.
  const [bw, bh] = [0.226, 0.156];
  const loop = eased([[0, -bh], [bw, -bh], [bw, bh], [-bw, bh], [-bw, -bh], [0, -bh]], 0.022, 2);
  pipe(into.rail, loop.map(([a, b]) => [x - 0.015, y + 0.18 + b, z + a]), 0.0075, 8);
  pour(into.rail, new THREE.TorusGeometry(0.099, 0.008, 6, 28).rotateY(PI / 2), x - 0.015, y - 0.2, z - 0.12);
  // The guard over the button: a metal hoop.
  const bz = z + 0.16;
  const by = y - 0.24;
  for (const dz of [-0.06, 0.06]) pipe(into.rail, [[x, by - 0.06, bz + dz], [x - 0.06, by - 0.06, bz + dz], [x - 0.06, by + 0.06, bz + dz], [x, by + 0.06, bz + dz]], 0.008, 4);
  rod(into.rail, [x - 0.06, by + 0.06, bz - 0.06], [x - 0.06, by + 0.06, bz + 0.06], 0.008, 4);
  meshes(zone, into, mats, 'panel');
  const button = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.035, 0.03, 32), basic('#3FD27F', { fog: false }));
  button.rotation.z = PI / 2;
  button.position.set(x - 0.02, by, bz);
  zone.add(button);
  // The screen, drawn again as the cycle runs.
  const state = { kpa: KPA, outer: false, inner: true, word: 'PRESS OK', lamp: 'green' };
  const screen = sign(zone, 0.44, 0.3, lockScreen(state), { x: x - 0.016, y: y + 0.18, z, ry: -PI / 2, ppm: 420, fog: false });
  screen.name = 'hm-cycle-screen';
  // The gauge, its needle and the lamp.
  const gz = z - 0.12;
  const gy = y - 0.2;
  sign(zone, 0.2, 0.2, dial, { x: x - 0.016, y: gy, z: gz, ry: -PI / 2, ppm: 600, transparent: true });
  const needle = new THREE.Group();
  needle.position.set(x - 0.024, gy, gz);
  zone.add(needle);
  const pointer = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.08, 0.008), basic('#C0392B', { fog: false }));
  pointer.position.y = 0.03;
  needle.add(pointer);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.01, 20), mats.dark);
  hub.rotation.z = PI / 2;
  needle.add(hub);
  const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.03, 32), mats.steel);
  bezel.rotation.z = PI / 2;
  bezel.position.set(x - 0.015, y - 0.08, bz);
  zone.add(bezel);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.034, 20, 5, 0, TAU, 0, PI / 2), basic(LAMPS.green, { fog: false }));
  bulb.rotation.z = PI / 2;
  bulb.position.set(x - 0.03, y - 0.08, bz);
  zone.add(bulb);
  sign(zone, 0.16, 0.05, label(['CYCLE'], { paper: '#20262C', ink: '#DCE8F4' }), { x: x - 0.016, y: by - 0.1, z: bz, ry: -PI / 2, ppm: 700 });
  sign(zone, 0.16, 0.05, label(['LOCK'], { paper: '#20262C', ink: '#DCE8F4' }), { x: x - 0.016, y: y - 0.01, z: bz, ry: -PI / 2, ppm: 700 });
  sign(zone, 0.2, 0.05, label(['PRESSURE'], { paper: '#20262C', ink: '#DCE8F4' }), { x: x - 0.016, y: gy - 0.13, z: gz, ry: -PI / 2, ppm: 700 });
  Object.assign(own, { screen, needle, bulb, shown: '' });
}

///////////////
// Building it
///////////////

export function build({ zones }) {
  const mats = surfaces();
  const lift = zones.lift;
  const lock = zones.airlock;
  const own = { last: null, trip: null, dock: 1, shut: 0, ajar: 0, zone: null, cycleAt: null, kpa: KPA, lamp: 'green', word: 'PRESS OK' };

  shaftGlass(lift);
  rails(lift, mats);
  car(lift, mats, own);
  passage(lift, mats);
  // The lamp over the hatch's sill at the head of the shaft, on the hull's face over the rim.
  const flood = { dark: bin() };
  cube(flood.dark, 0.36, 0.14, 0.14, 0, B.y + B.r + 0.32, MOUTH + 0.06);
  meshes(lift, flood, mats, 'flood');
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.06), basic('#FFF4DA', { fog: false }));
  lens.rotation.x = PI / 4;
  lens.position.set(0, B.y + B.r + 0.24, MOUTH + 0.135);
  lift.add(lens);
  lamp(lift, [0, B.y + B.r + 0.1, MOUTH + 0.45], LAMPS.warm, { power: 2.1, distance: 3.5, lens: false });
  // UP where the call box is at the deck and DOWN where it is at the top: each is in reach only
  // where the car stands.
  hitBox(lift, 'hm-lift-up', 0.12, 0.12, 0.14, CALL.x - 0.02, CALL.y + CALL.up + 0.036, CALL.z - 0.048);
  hitBox(lift, 'hm-lift-down', 0.12, 0.12, 0.14, CALL.x - 0.02, DECKS.top + CALL.y + CALL.down + 0.036, CALL.z - 0.048);

  barrel(lock, mats);
  bulkhead(lock, mats, own);
  hatch(lock, mats, own);
  orlan(lock, mats);
  panel(lock, mats, own);
  hitBox(lock, 'hm-cycle', 0.3, 0.8 * PANEL.small, 0.56 * PANEL.small, PANEL.x - 0.12, PANEL.y, PANEL.z);
  return own;
}

// The car's gate: `ajar` from 0, the leaves shut across the opening, to 1, slid apart along x. It
// opens only at the deck, where the gate is: as the car rises off it the leaves close.
function gate(own) {
  const open = smooth(clamp(own.ajar)) * (1 - smooth(clamp(own.car.position.y / GATE_SHUT)));
  for (const leaf of own.leaves) leaf.position.x = leaf.userData.rest + leaf.userData.side * leaf.userData.travel * open;
}
export function doors(ajar, own) {
  if (!own?.leaves) return;
  own.ajar = ajar;
  gate(own);
}

///////////////
// The controls
///////////////

// The lock made ready for whoever comes aboard or goes: the lamp amber. On the berth the hangar is
// at a full atmosphere, so the gauge stays at it.
function ready(own) {
  own.cycleAt = null;
  own.kpa = KPA;
  own.lamp = 'amber';
  own.word = 'READY';
}

// The ride: the car rises or falls by the same smooth(p) the climb carries the owner by, and idle
// keeps its floor under their feet while they are carried. Near the top of the ride up the lock is
// made ready; setting off down, the same. The trip is stamped with the frame it was last moved in,
// so a ride cut short (the owner leaving mid-ride) is let go by idle rather than ridden for ever.
const STALE = 0.5;                                  // seconds unmoved before a ride is taken as cut short
const riding = (up) => (p, own) => {
  if (!own?.car) return;
  own.trip = p < 1 ? { up, p, at: own.last } : null;
  own.car.position.y = DECKS.top * (up ? smooth(p) : 1 - smooth(p));
  if ((up && p >= 0.85 && p < 1) || (!up && p < 0.1)) ready(own);
};

export const controls = [
  { id: 'lift-up', part: 'hm-lift-up', kind: 'button', act: 'go', label: 'Lift: up to the airlock', seconds: RIDE, to: LIFT.up, move: riding(true) },
  { id: 'lift-down', part: 'hm-lift-down', kind: 'button', act: 'go', label: 'Lift: down to the hangar deck', seconds: RIDE, to: LIFT.down, move: riding(false) },
  {
    id: 'cycle',
    part: 'hm-cycle',
    kind: 'button',
    label: 'Airlock: cycle',
    seconds: 1.2,
    move(p, own) {
      if (!own?.car || STATE.afloat) return;
      own.cycleAt = null;
      own.kpa = Math.round(KPA * smooth(p));
      own.lamp = p < 1 ? 'amber' : 'green';
      own.word = p < 1 ? 'CYCLING' : 'PRESS OK';
    },
  },
];

///////////////
// Every frame aboard
///////////////

// Whether the feet stand in the car's column, anywhere from the deck to the top.
const inColumn = (f) => Math.abs(f.x) <= POST + 0.05 && f.z >= BACK - 0.05 && f.z <= GATE + 0.1 && f.y >= DECKS.car - 0.1 && f.y <= DECKS.top + 0.1;
const TINT = { green: LAMPS.green, amber: LAMPS.amber, red: LAMPS.red };

// The car with the owner; the outer hatch open while the car is up and the ship on its berth, swung
// only while the car's roof is clear of it; the inner hatch swung shut once the ship is off its berth;
// STATE.afloat; the cycle as the owner steps in; the panel, its gauge and its lamp; the call box's
// buttons.
export function idle(t, own, drive = {}) {
  if (!own?.car) return;
  const phase = drive.phase ?? 'docked';
  STATE.afloat = phase !== 'docked';
  const first = own.last === null;
  const dt = first ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  const f = drive.feet;
  // The car: under the feet while they are carried; at the level they stand at in its column; down at
  // the deck whenever the owner is down there or out on the porch (where the feet are in the hull's
  // coordinates, near its foot), as they come back to it from wherever they left the ship; and to
  // begin with, at the top if the owner is already up in the ship.
  if (own.trip && own.trip.at !== null && t - own.trip.at > STALE) own.trip = null;
  if (f && own.trip) own.car.position.y = clamp(f.y, DECKS.car, DECKS.top);
  else if (f && inColumn(f)) own.car.position.y = f.y > DECKS.top / 2 ? DECKS.top : DECKS.car;
  else if (f && f.y < DECKS.dorm - 1) own.car.position.y = DECKS.car;
  else if (f && first && f.y > DECKS.top / 2) own.car.position.y = DECKS.top;
  own.light.intensity = 5 - 3.8 * smooth(clamp((own.car.position.y - (DECKS.top - 2)) / 2));
  own.ajar = drive.ajar ?? own.ajar;
  gate(own);
  // The outer hatch and the inner hatch.
  own.dock = first ? (STATE.afloat ? 0 : 1) : clamp(own.dock + ((STATE.afloat ? -1 : 1) * dt) / SWING);
  own.shut = first ? (STATE.afloat ? 1 : 0) : clamp(own.shut + ((STATE.afloat ? 1 : -1) * dt) / SWING);
  const open = smooth(clamp((own.car.position.y - CLEAR[0]) / (CLEAR[1] - CLEAR[0]))) * smooth(own.dock);
  own.hatch.rotation.y = OPEN * open;
  own.inner.rotation.y = INNER.swing * (1 - smooth(own.shut));
  // The cycle, as the owner steps into the airlock on the berth.
  const zone = drive.zone ?? null;
  if (!first && zone === 'airlock' && own.zone !== 'airlock' && !STATE.afloat) own.cycleAt = t;
  own.zone = zone;
  if (own.cycleAt !== null) {
    const k = clamp((t - own.cycleAt) / CYCLE);
    own.kpa = Math.round(KPA * smooth(k));
    own.lamp = k < 1 ? 'amber' : 'green';
    own.word = k < 1 ? 'CYCLING' : 'PRESS OK';
    if (k >= 1) own.cycleAt = null;
  }
  // The panel: off its berth the lock is held shut, red. On the berth with both hatches standing
  // open, once a cycle has run, the lock is docked through to the gantry and says so, amber: never
  // a green PRESS OK with both hatches open.
  const [outer, inner] = [open > 0.05, own.shut < 0.95];
  const through = !STATE.afloat && outer && inner && own.word !== 'CYCLING';
  const lamp = STATE.afloat ? 'red' : through ? 'amber' : own.lamp;
  const word = STATE.afloat ? 'LOCKED' : through ? 'DOCKED: BOTH OPEN' : own.word;
  const state = { kpa: STATE.afloat ? KPA : own.kpa, outer, inner, word, lamp };
  const key = `${state.kpa}|${state.outer}|${state.inner}|${state.word}|${lamp}`;
  if (key !== own.shown) {
    own.shown = key;
    redraw(own.screen, lockScreen(state));
    own.bulb.material.color.set(TINT[lamp]);
  }
  own.needle.rotation.x = SWEEP(state.kpa);
  // The call box: the button worked blinks while the car rides; at rest the one that can be worked
  // is lit and the other dim.
  const blink = Math.sin(t * 9) > 0;
  const low = own.car.position.y < DECKS.top / 2;
  for (const [name, cap] of Object.entries(own.buttons)) {
    const lit = own.trip ? own.trip.up === (name === 'up') && blink : (name === 'up') === low;
    cap.material.color.copy(cap.userData.lit).multiplyScalar(lit ? 1 : 0.28);
  }
}

///////////////
// Outside
///////////////

// Round the hull while boarding, in its coordinates: the lamp over the car's gate, a caged bulkhead
// light on the car's head beam, lit warm, with its glow.
export function cockpit(g) {
  const { floor, high, z1 } = HULL_CAR;
  const y = floor + high + 0.1;
  const z = z1 + 0.03;
  const into = { dark: bin(), steel: bin() };
  cube(into.dark, 0.28, 0.12, 0.1, 0, y, z - 0.02);
  for (const dx of [-0.09, 0, 0.09]) rod(into.steel, [dx, y - 0.05, z + 0.06], [dx, y + 0.05, z + 0.06], 0.006, 4);
  rod(into.steel, [-0.11, y, z + 0.06], [0.11, y, z + 0.06], 0.006, 4);
  meshes(g, into, surfaces(), 'gate-lamp');
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.07), basic('#FFE8B0', { fog: false }));
  lens.position.set(0, y, z + 0.035);
  g.add(lens);
  glow(g, '#FFD98A', 0.9, 0, y, z + 0.12, 0.55);
  return {};
}
