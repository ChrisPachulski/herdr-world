// The Mule's crew room (area crew) and the load station under it (area lower).
//
// The crew room is behind the cab on the same level, laid out as a submarine's or a freighter's
// crew space is (frames 36, 37): two-tier bunks along the port wall under a sloping ceiling, with
// tubular rails, curtains and reading lamps; a stack of steel drawers aft of them with a padlocked
// cupboard over it; to starboard the fold-down table under a galley shelf holding a hot plate, a
// water tank and two mugs behind a fiddle rail, a guarded strip lamp over it. Forward, in the
// bulkhead, the door from the hatch landing stands open against the wall: a pressure door with its
// frame, lever, porthole and placard. In the floor to starboard is the ladder hole in its black-
// and-yellow frame, its hatch standing open, grab rails over it. Aft is the open doorway to the
// stair up into the spine. Cream panels, dark wood trim.
//
// The lower bay hangs under the neck (frames 25, 39, 32, 34, 06). Its aft wall is the big window
// looking down the slot between the pod rows, framed heavy with a centre post and a wiper. The
// load seat faces it: the hoist controls under the right hand (a joystick, the HOIST lever and a
// guarded RELEASE switch), the pod latch panel under the left, the hook camera's screen on an arm.
// On the port wall is the systems station: a tall panel of twelve dials and three rows of guarded
// toggles over a fold-flat desk, a handset on a coiled cord, a gooseneck lamp, its seat, and a
// small valve panel aft of it. The ladder rises from the forward starboard corner to the hole.
//
// The HOIST lever is the control `mule-hoist`: it lowers pod P2 to the deck and raises it again.
// What it holds is `hoist` in what build returns: `p` runs from 0 (P2 hanging) to 1 (P2 on the
// deck) over HOIST.seconds, eased at both ends; cargo.js's hoist(parts, p) poses the pod from it.
import { THREE, box, cyl, sign, glow, text, fitFont } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { CREW, BAY, DOORS, FLOOR, CEILING, LADDERS, LOWER, SEATS, CAB, NECK_STAIR, HOIST } from './plan.js';
import { PAL, FACE, mats, lit, hash, tube, shell, seat, ladder, hatchFrame, lamp, stencil, hazard, gauge, toggles, bake } from './kit.js';
import { lining, pared, screw } from './stair.js';

export const AREAS = [CREW, BAY];
export const DOORWAYS = DOORS.crew;

const F = FLOOR.crew;                               // the crew room's floor
const C = CEILING.crew;                             // and its ceiling
const L = FLOOR.lower;                              // the lower bay's floor
const LC = CEILING.lower;                           // and its ceiling
const ROOM = { x: 1.3, z0: NECK_STAIR.z1, z1: 8.4 };                 // the crew room inside its walls
const BULK = CAB.aft;                               // the bulkhead's forward face, on the landing
const DOOR = { half: 0.4, high: 2.0, hinge: 0.45 }; // the door from the landing, hinged to port
const BUNK = { x0: 0.5, x1: 1.3, z0: 6.1, z1: 8.1, tiers: [0.45, 1.55] };   // mattress tops over the floor
const SLOPE = { x0: 0.72, x1: ROOM.x, low: F + 1.92 };               // the sloping ceiling over the bunks
const LOCKER = { x0: 0.58, x1: ROOM.x, z0: 5.68, z1: 6.06 };         // the drawers and the cupboard over them
const GALLEY = { x0: -ROOM.x, x1: -0.66, z0: 6.1, z1: 7.3, top: F + 0.75, shelf: F + 1.08 };
const BAYBOX = { x: 1.25, z0: 5.75, z1: 8.25 };     // the lower bay inside its walls
const WIN = { half: LOWER.window.half, low: LOWER.window.y0 - L, high: LOWER.window.y1 - L };
const DESK = { x0: 0.97, x1: BAYBOX.x, z0: 6.95, z1: 8.15, top: L + 0.75 };
const PANEL = { x: 1.19, z: 7.55, w: 1.16, y0: L + 0.8, y1: L + 1.88 };  // the systems panel's face
const LAMP_READ = 0.9;                              // the bunk reading lamp's light
const LAMP_MAIN = 2.6;                              // the crew room's strip lamp
const FLOOD = 2.6;                                  // the cool work light outside the aft window, on the pods' ends
const DESK_LIGHT = 1.7;                             // the warm lamp over the systems desk

const ease = (p) => p * p * (3 - 2 * p);

// The materials this part alone uses: plain colours, so bake() joins them and gives each its finish.
function ownMats() {
  const s = (color, rough = 0.85, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  const trim = s('#6A3522', 0.6);
  trim.userData.finish = 'wood';                    // bake() lays the grain on
  const curtain = s('#4D6676', 1);
  curtain.side = THREE.DoubleSide;
  return {
    trim,                       // dark wood trim, as frame 36's
    cream: s('#DCD6C4', 0.8),                       // the panels between it
    rail: s('#D6DAD4', 0.45, 0.1),                  // painted tubular bunk rails
    alu: s('#B9BDC1', 0.38, 0.35),                  // aluminium posts and fittings
    drawer: s('#A7ACB0', 0.32, 0.45),               // brushed steel drawers
    handle: s('#9DAA9A', 0.5, 0.2),                 // their grey-green pulls
    mattress: s('#B8AE7C', 1),
    pillow: s('#E9E6DC', 1),
    blanket: s('#6F7769', 1),
    curtain,
    laminate: s('#E6DECB', 0.55),                   // the table's light top
    plate: s('#1D1E20', 0.55, 0.3),
    ring: s('#46403A', 0.7, 0.2),
    tank: s('#A8AEB2', 0.35, 0.45),
    mugRed: s('#B8402A', 0.45),
    mugWhite: s('#E4E0D4', 0.45),
    brass: s('#A8843C', 0.35, 0.6),
    leaf: s('#B7BBB5', 0.6, 0.1),                   // the pressure door's pale grey leaf
    frame: s('#4A4F54', 0.55, 0.3),
    lid: s('#5B6064', 0.6, 0.35),
    bayWall: s('#C2C6C0', 0.8),                     // the lower bay's painted metal
    desk: s('#9EA4A4', 0.45, 0.2),
    stainless: s('#C2C6C8', 0.32, 0.35),
    handset: s('#CDB892', 0.5),
    cord: s('#3E5A3C', 0.7),
    grip: s('#1C1D1F', 0.7),
    red: s('#B3241B', 0.5),
    hazard: s(PAL.hazard, 0.55),
    knob: s('#D4D7D8', 0.3, 0.5),
    glass: lit('#24323A'),
  };
}

///////////////
// Soft shapes
///////////////

const put = (parent, geometry, material, x = 0, y = 0, z = 0) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
};
// A box rolled over at its edges by `r`, more roundly with more `steps`.
const soft = (parent, w, h, d, r, material, x, y, z, steps = 1) => put(parent, roundedBox(w, h, d, r, steps), material, x, y, z);
// A turned part from its profile, [radius, height] from the foot up, standing on (x, y, z).
const turned = (parent, profile, material, x, y, z, sides = 24) =>
  put(parent, smoothed(new THREE.LatheGeometry(profile.map(([r, up]) => new THREE.Vector2(r, up)), sides), 0.8), material, x, y, z);
// The domed head of a bolt, looking up +y until it is turned.
const bolt = (parent, r, material, x, y, z) => put(parent, new THREE.SphereGeometry(r, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2), material, x, y, z);

// A bent pipe along `points`: straight between them, turned through an easy bend at each corner.
function pipe(parent, points, r, material, bend = 0.05, sides = 12) {
  const at = points.map((p) => new THREE.Vector3(...p));
  let from = at[0];
  for (let i = 1; i < at.length; i += 1) {
    const corner = at[i];
    if (i === at.length - 1) {
      tube(parent, from.toArray(), corner.toArray(), r, material, sides);
      break;
    }
    const back = at[i - 1].clone().sub(corner);
    const on = at[i + 1].clone().sub(corner);
    const cut = Math.min(bend, back.length() * 0.45, on.length() * 0.45);
    const a = corner.clone().add(back.setLength(cut));
    const b = corner.clone().add(on.setLength(cut));
    tube(parent, from.toArray(), a.toArray(), r, material, sides);
    put(parent, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, corner, b), 5, r, sides, false), material);
    from = b;
  }
}

// A sheet of `nx` by `ny` squares over 0 to 1 each way, each point where `at(u, v)` puts it, its
// light running smoothly over it. `turn(i, j)` says which way a square is cut in two.
function sheet(nx, ny, at, turn = () => false) {
  const position = [];
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const [a, b, c, e] = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([p, q]) => at(p / nx, q / ny));
      for (const p of turn(i, j) ? [a, b, e, b, c, e] : [a, b, c, a, c, e]) position.push(...p);
    }
  }
  return smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)), 1.4);
}

// A stuffed pillow lying flat: full in the middle, pinched to its seam, its sides drawn in a
// little between the corners, and slept on.
function pillow(w, h, d, seed) {
  const half = (side) => (u, v) => {
    const [a, b] = [u * 2 - 1, v * 2 - 1];
    const full = ((1 - a ** 4) * (1 - b ** 4)) ** 0.5;
    const dent = side > 0 ? 0.16 * Math.sin(a * 2.3 + seed) * Math.cos(b * 1.9 + seed * 2) + 0.05 * Math.sin(a * 9 + b * 5 + seed) : 0;
    return [(a * w * (1 - 0.07 * (1 - b * b))) / 2, side * h * (side > 0 ? 0.72 : 0.28) * full * (1 + dent), (-b * d * (1 - 0.07 * (1 - a * a))) / 2];
  };
  return [sheet(16, 12, half(1)), sheet(16, 12, (u, v) => half(-1)(1 - u, v))];
}

// A curtain drawn back in folds: `run` metres of rail along z, `drop` down from it, gathered tight at
// the rail and fuller at the hem.
const folds = (run, drop, seed) => sheet(48, 5, (u, v) => {
  const phase = u * Math.PI * 2 * 5 + 0.5 * Math.sin(u * 5 + seed) + 0.35 * (1 - v) * Math.sin(u * 9 + seed);
  return [(0.02 + 0.009 * (1 - v)) * Math.sin(phase), -drop * (1 - v), run * u + 0.01 * (1 - v) * Math.cos(phase)];
});

// A quilted blanket w by h facing +z: stuffed diamonds `cell` across between the lines of stitching,
// `deep` at their middles, dying away to the bound hem.
function quilt(w, h, cell, deep) {
  const step = cell / 8;
  const nx = Math.round(w / step);
  const ny = Math.round(h / step);
  return sheet(nx, ny, (u, v) => {
    const [i, j] = [Math.round(u * nx), Math.round(v * ny)];
    const puff = (Math.abs(Math.sin((Math.PI * (i + j)) / 8)) * Math.abs(Math.sin((Math.PI * (i - j)) / 8))) ** 0.7;
    const edge = Math.sin((Math.PI / 2) * Math.min(1, Math.min(i, nx - i, j, ny - j) / 4));
    return [(u - 0.5) * w, (v - 0.5) * h, deep * puff * edge];
  }, (i, j) => (i + j + 1) % 8 === 0);
}

// A strip lamp in its guard, `len` long along z and lit face down: a moulded housing, the lens let
// into it, and wire hoops tied by a wire along their feet.
function stripLamp(parent, [x, y, z], len, lens, m) {
  soft(parent, 0.12, 0.05, len + 0.06, 0.02, m.trim, x, y + 0.033, z);
  soft(parent, 0.07, 0.03, len, 0.014, lens, x, y, z);
  const hoops = Math.round(len / 0.16);
  const hoop = new THREE.TorusGeometry(0.05, 0.0035, 5, 9, Math.PI).rotateX(Math.PI).scale(1, 0.72, 1);
  for (let i = 0; i <= hoops; i += 1) put(parent, hoop.clone(), m.trim, x, y + 0.004, z - len / 2 + 0.02 + (i * (len - 0.04)) / hoops);
  hoop.dispose();
  tube(parent, [x, y - 0.032, z - len / 2 + 0.02], [x, y - 0.032, z + len / 2 - 0.02], 0.0035, m.trim, 6);
}

// A drawn panel as enamel on a plate: lit by the room's lamps and worn like the rest of the ship.
function plate(parent, w, h, draw, { set = 'plastic', rough = 0.6, ...o } = {}) {
  const mesh = sign(parent, w, h, draw, o);
  const { map, transparent, depthWrite } = mesh.material;
  mesh.material.dispose();
  mesh.material = wear(new THREE.MeshStandardMaterial({ map, transparent, depthWrite, roughness: rough, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -16 }), {
    ship: 'mule', room: 'room', ahead: 0, dirt: '#33291E', scale: 1.1, grime: 0.12, chips: 0, relief: 0.2, spread: 0.2, mirror: 0.15,
    set, setScale: set === 'canvas' ? 0.25 : 0.6, setStrength: [1, 1.6, 1.2],
  });
  return mesh;
}

///////////////
// Pictures
///////////////

// The bunks' patterned cushions: leaves and blooms on a pale ground, as frame 36's.
function floral(seed, w) {
  return (pen, pw, ph) => {
    const u = pw / (w * 110);                       // drawn at 110 to the metre, however fine the picture
    pen.fillStyle = '#D8CE9C';
    pen.fillRect(0, 0, pw, ph);
    const n = Math.round((pw * ph) / (260 * u * u));
    for (let i = 0; i < n; i += 1) {
      const x = hash(seed * 41 + i * 3) * pw;
      const y = hash(seed * 59 + i * 7) * ph;
      const r = (3 + 5 * hash(seed + i * 11)) * u;
      const turn = hash(i * 13) * 3;
      if (i % 3) {
        pen.fillStyle = i % 3 === 1 ? '#55703E' : '#7E9258';
        pen.beginPath();
        pen.ellipse(x, y, r, r * 0.42, turn, 0, Math.PI * 2);
        pen.fill();
        pen.strokeStyle = 'rgba(216,206,156,0.6)';
        pen.lineWidth = u * 0.4;
        pen.beginPath();
        pen.moveTo(x - Math.cos(turn) * r, y - Math.sin(turn) * r);
        pen.lineTo(x + Math.cos(turn) * r * 0.7, y + Math.sin(turn) * r * 0.7);
        pen.stroke();
        continue;
      }
      for (let p = 0; p < 7; p += 1) {
        const a = turn + (p * Math.PI * 2) / 7;
        pen.fillStyle = p % 2 ? '#D3A43A' : '#C8952F';
        pen.beginPath();
        pen.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.27, a, 0, Math.PI * 2);
        pen.fill();
      }
      pen.fillStyle = '#A85C36';
      pen.beginPath();
      pen.arc(x, y, r * 0.32, 0, Math.PI * 2);
      pen.fill();
    }
  };
}

// The drawers' fronts: a keyhole and a numbered tag on each of six, as frame 37's.
function drawerTags(pen, pw, ph) {
  pen.clearRect(0, 0, pw, ph);
  for (let i = 0; i < 6; i += 1) {
    const y = (ph * (0.86 - 0.155 * i)) / 0.93 + ph * 0.012;
    const x = pw * 0.3;
    pen.fillStyle = '#1A1B1D';
    pen.beginPath();
    pen.arc(x, y - ph * 0.035, pw * 0.025, 0, Math.PI * 2);
    pen.fill();
    pen.fillRect(x - pw * 0.04, y, pw * 0.08, ph * 0.04);
    text(pen, String(6 - i), x, y + ph * 0.021, { font: `700 ${Math.round(ph * 0.03)}px ${FACE}`, color: '#F2F0EA', align: 'center', base: 'middle' });
  }
}

// The systems panel: twelve dials over three rows of toggles, with their placards. Places are in
// metres on the face: across from its middle, down from its top.
const DIAL = { r: 0.072, cols: 4, rows: 3, top: 0.12, step: 0.2 };
const DIAL_NAMES = ['HYD PSI', 'HOIST PSI', 'FUEL', 'CAB ALT', 'O2', 'VOLTS', 'AMPS', 'COOLANT', 'LOAD T', 'SWAY', 'BUS TEMP', 'HOOK FT'];
const TOGGLE = { rows: [0.75, 0.86, 0.97], count: 8, guarded: [2, 5] };
const TOGGLE_NAMES = ['PUMPS  1-8', 'BUS TIES', 'LATCH POWER  P1-P6'];
const dialAt = (i) => [-PANEL.w / 2 + (((i % DIAL.cols) + 0.5) * PANEL.w) / DIAL.cols, DIAL.top + Math.floor(i / DIAL.cols) * DIAL.step];
const toggleAt = (i) => -PANEL.w / 2 + 0.06 + ((i + 0.5) * (PANEL.w - 0.12)) / TOGGLE.count;
function systemsFace(pen, pw, ph) {
  const u = pw / PANEL.w;
  const h = PANEL.y1 - PANEL.y0;
  pen.fillStyle = '#3F4852';
  pen.fillRect(0, 0, pw, ph);
  const sub = (x, y, w, hh) => {
    pen.fillStyle = '#4E5964';
    pen.fillRect(x * u, y * u, w * u, hh * u);
    pen.strokeStyle = '#1C2024';
    pen.lineWidth = Math.max(1, u * 0.004);
    pen.strokeRect(x * u, y * u, w * u, hh * u);
    pen.fillStyle = '#8C9298';
    for (const [sx, sy] of [[x + 0.012, y + 0.012], [x + w - 0.012, y + 0.012], [x + 0.012, y + hh - 0.012], [x + w - 0.012, y + hh - 0.012]]) {
      pen.beginPath();
      pen.arc(sx * u, sy * u, u * 0.004, 0, Math.PI * 2);
      pen.fill();
    }
  };
  sub(0.015, 0.015, PANEL.w - 0.03, 0.63);
  sub(0.015, 0.665, PANEL.w - 0.03, h - 0.68);
  for (let i = 0; i < DIAL.cols * DIAL.rows; i += 1) {
    const [a, d] = dialAt(i);
    gauge(pen, (a + PANEL.w / 2) * u, d * u, DIAL.r * u, 0.25 + 0.5 * hash(i * 5 + 2), '', '#E8E6DC');
    const name = DIAL_NAMES[i];
    const font = fitFont(pen, name, DIAL.r * 2.2 * u, Math.round(0.022 * u), FACE, 700, 0);
    text(pen, name, (a + PANEL.w / 2) * u, (d + DIAL.r + 0.022) * u, { font, color: '#E8E6DC', align: 'center', base: 'middle' });
  }
  TOGGLE.rows.forEach((d, row) => {
    toggles(pen, 0.06 * u, (PANEL.w - 0.06) * u, d * u, 0.05 * u, TOGGLE.count, (i) => (i + row) % 3 !== 0, (i) => TOGGLE.guarded.includes(i));
    const name = TOGGLE_NAMES[row];
    const font = fitFont(pen, name, (PANEL.w - 0.14) * u, Math.round(0.02 * u), FACE, 700, 1);
    text(pen, name, (PANEL.w / 2) * u, (d + 0.053) * u, { font, color: '#E8E6DC', align: 'center', base: 'middle', track: '1px' });
  });
  pen.fillStyle = '#D9A21B';
  pen.fillRect(0.03 * u, 0.651 * u, (PANEL.w - 0.06) * u, 0.006 * u);
}

// The small valve panel: three hand valves on white placards, as frame 34's.
const VALVES = [{ z: -0.16, name: 'HOIST HYD' }, { z: 0, name: 'CABIN AIR' }, { z: 0.16, name: 'COOLANT' }];
function valveFace(pen, pw, ph) {
  const u = pw / 0.5;
  pen.fillStyle = '#C3C7C8';
  pen.fillRect(0, 0, pw, ph);
  pen.strokeStyle = '#7F8588';
  pen.lineWidth = Math.max(1, u * 0.004);
  pen.strokeRect(u * 0.01, u * 0.01, pw - u * 0.02, ph - u * 0.02);
  const head = 'MANUAL VALVES';
  text(pen, head, pw / 2, u * 0.045, { font: fitFont(pen, head, pw * 0.8, Math.round(u * 0.03), FACE, 700, 1), color: '#1A1C20', align: 'center', base: 'middle' });
  for (const { z, name } of VALVES) {
    const x = (z + 0.25) * u;
    pen.fillStyle = '#F4F3EE';
    pen.fillRect(x - u * 0.065, u * 0.12, u * 0.13, u * 0.2);
    text(pen, 'OPEN', x, u * 0.29, { font: `700 ${Math.round(u * 0.022)}px ${FACE}`, color: '#1A1C20', align: 'center', base: 'middle' });
    text(pen, name, x, u * 0.35, { font: fitFont(pen, name, u * 0.15, Math.round(u * 0.022), FACE, 700, 0), color: '#1A1C20', align: 'center', base: 'middle' });
  }
  pen.fillStyle = '#E8C51C';
  pen.fillRect(u * 0.15, u * 0.42, u * 0.2, u * 0.08);
  text(pen, 'CAUTION', u * 0.25, u * 0.46, { font: `700 ${Math.round(u * 0.026)}px ${FACE}`, color: '#1A1C20', align: 'center', base: 'middle' });
}

// The latch panel on the load seat's left console: a pair of lamps for each pod. Rows are LATCH
// metres apart from FIRST metres in from the front edge, the lamps over their words.
const LATCH = { first: 0.07, step: 0.058 };
function latchFace(pen, pw, ph) {
  const u = pw / 0.2;
  pen.fillStyle = '#2E3338';
  pen.fillRect(0, 0, pw, ph);
  text(pen, 'POD LATCHES', pw / 2, u * 0.025, { font: fitFont(pen, 'POD LATCHES', pw * 0.9, Math.round(u * 0.022), FACE, 700, 1), color: '#E8E6DC', align: 'center', base: 'middle' });
  for (let i = 0; i < 6; i += 1) {
    const y = (LATCH.first + i * LATCH.step) * u;
    text(pen, `P${i + 1}`, u * 0.035, y, { font: `700 ${Math.round(u * 0.024)}px ${FACE}`, color: '#E8E6DC', align: 'center', base: 'middle' });
    text(pen, 'LOCK', u * 0.1, y + u * 0.022, { font: `600 ${Math.round(u * 0.013)}px ${FACE}`, color: '#B9BEC2', align: 'center', base: 'middle' });
    text(pen, 'OPEN', u * 0.155, y + u * 0.022, { font: `600 ${Math.round(u * 0.013)}px ${FACE}`, color: '#B9BEC2', align: 'center', base: 'middle' });
  }
}

// The right console's top: the hook stick, the hoist lever's quadrant and the release switch, each
// at its place in metres back from the front edge.
const HAND = { stick: 0.09, lever: 0.23, release: 0.36 };
function hoistFace(pen, pw, ph) {
  const u = pw / 0.16;
  pen.fillStyle = '#2E3338';
  pen.fillRect(0, 0, pw, ph);
  const label = (words, y, color = '#E8E6DC') => text(pen, words, pw / 2, y * u, { font: fitFont(pen, words, pw * 0.9, Math.round(u * 0.018), FACE, 700, 1), color, align: 'center', base: 'middle' });
  label('HOOK', 0.025);
  label('HOIST', 0.155);
  const small = `700 ${Math.round(u * 0.014)}px ${FACE}`;
  text(pen, 'UP', u * 0.032, u * 0.19, { font: small, color: '#E8E6DC', align: 'center', base: 'middle' });
  text(pen, 'DN', u * 0.032, u * 0.275, { font: small, color: '#E8E6DC', align: 'center', base: 'middle' });
  pen.fillStyle = '#111316';
  pen.fillRect(u * 0.07, u * 0.175, u * 0.02, u * 0.11);
  label('RELEASE', 0.43, '#FF5A48');
}

// A breaker panel: rows of black breakers with small labels.
function breakers(pen, pw, ph) {
  const u = pw / 0.4;
  pen.fillStyle = '#4A5056';
  pen.fillRect(0, 0, pw, ph);
  text(pen, 'LOWER BAY BUS', pw / 2, u * 0.03, { font: fitFont(pen, 'LOWER BAY BUS', pw * 0.85, Math.round(u * 0.024), FACE, 700, 1), color: '#E8E6DC', align: 'center', base: 'middle' });
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const x = (0.035 + c * 0.047) * u;
      const y = (0.08 + r * 0.075) * u;
      pen.fillStyle = '#121416';
      pen.beginPath();
      pen.arc(x, y, u * 0.012, 0, Math.PI * 2);
      pen.fill();
      pen.fillStyle = (r * 8 + c) % 7 === 3 ? '#E8C51C' : '#DCDCD4';
      pen.fillRect(x - u * 0.012, y + u * 0.018, u * 0.024, u * 0.008);
    }
  }
}

// Quilted insulation: stitched diamonds over the olive blankets.
function quilting(pen, pw, ph) {
  pen.clearRect(0, 0, pw, ph);
  const u = pw / 1.38;
  const cell = 0.22 * u;
  pen.strokeStyle = 'rgba(40,46,30,0.55)';
  pen.lineWidth = Math.max(1, u * 0.006);
  for (let d = -ph; d < pw + ph; d += cell) {
    pen.beginPath();
    pen.moveTo(d, 0);
    pen.lineTo(d + ph, ph);
    pen.stroke();
    pen.beginPath();
    pen.moveTo(d, ph);
    pen.lineTo(d + ph, 0);
    pen.stroke();
  }
}

///////////////
// The crew room
///////////////

// The walls, floor and ceiling, with their trim: cream panels framed in dark wood.
function crewShell(g, m, k) {
  const hole = LADDERS.lower.hole;
  const [hx, hz] = hole.at;
  const [ha, hb] = hole.half;
  shell(g, m, {
    x: [-ROOM.x, ROOM.x],
    z: [ROOM.z0, ROOM.z1],
    y: [F, C],
    skip: ['floor'],
    wall: k.cream,
    ceiling: k.cream,
    gaps: [
      { wall: '+z', at: 0, half: DOOR.half, high: DOOR.high },
      { wall: '-z', at: 0, half: 0.5 },
    ],
  });
  // The floor round the ladder hole, its plates' joints, and the stripe at each doorway's sill.
  box(g, ROOM.x * 2, 0.08, ROOM.z1 - (hz + hb), m.floor, 0, F - 0.04, (ROOM.z1 + hz + hb) / 2, false);
  box(g, ROOM.x * 2, 0.08, hz - hb - ROOM.z0, m.floor, 0, F - 0.04, (hz - hb + ROOM.z0) / 2, false);
  box(g, hx - ha + ROOM.x, 0.08, hb * 2, m.floor, (-ROOM.x + hx - ha) / 2, F - 0.04, hz, false);
  box(g, ROOM.x - (hx + ha), 0.08, hb * 2, m.floor, (ROOM.x + hx + ha) / 2, F - 0.04, hz, false);
  box(g, DOOR.half * 2 + 0.1, 0.08, CAB.aft + 0.05 - ROOM.z1 + 0.05, m.floor, 0, F - 0.042, (ROOM.z1 - 0.05 + CAB.aft + 0.05) / 2, false);   // the sill across the doorway, under the floor's edge and the landing's, so no crack shows between them
  for (const z of [6.4, 7.1]) box(g, ROOM.x * 2, 0.004, 0.012, k.frame, 0, F + 0.002, z, false);
  box(g, 0.012, 0.004, ROOM.z1 - ROOM.z0, k.frame, -0.1, F + 0.002, (ROOM.z0 + ROOM.z1) / 2, false);
  hazard(g, 1.0, 0.1, { x: 0, y: F + 0.004, z: ROOM.z0 + 0.05, rx: -Math.PI / 2 });
  hazard(g, DOOR.half * 2, 0.08, { x: 0, y: F + 0.004, z: ROOM.z1 - 0.04, rx: -Math.PI / 2 });
  // The starboard wall: skirting, a cornice, and battens between the panels.
  const x = -ROOM.x + 0.015;
  box(g, 0.03, 0.1, ROOM.z1 - ROOM.z0, k.trim, x, F + 0.05, (ROOM.z0 + ROOM.z1) / 2, false);
  box(g, 0.03, 0.05, ROOM.z1 - ROOM.z0, k.trim, x, C - 0.04, (ROOM.z0 + ROOM.z1) / 2, false);
  for (let z = ROOM.z0 + 0.02; z < ROOM.z1; z += 0.68) box(g, 0.025, C - F - 0.15, 0.04, k.trim, x - 0.003, F + (C - F) / 2 + 0.02, z, false);
  // The aft wall either side of the doorway: a lining that covers the edge of the passage's own end
  // wall, its skirting and cornice, and the doorway's frame.
  const lined = ROOM.z0 + 0.052;
  for (const s of [-1, 1]) {
    const wide = ROOM.x - 0.56;
    const mid = s * (0.56 + wide / 2);
    soft(g, 0.09, C - F, 0.07, 0.016, k.frame, s * 0.54, (F + C) / 2, ROOM.z0 + 0.035);
    box(g, wide, C - F, 0.012, k.cream, mid, (F + C) / 2, lined - 0.006, false);
    box(g, wide, 0.1, 0.02, k.trim, mid, F + 0.05, lined + 0.01, false);
    box(g, wide, 0.05, 0.02, k.trim, mid, C - 0.04, lined + 0.01, false);
  }
  box(g, 1.16, 0.02, 0.06, k.frame, 0, C - 0.01, ROOM.z0 + 0.03, false);   // a trim under the ceiling: the stair's first tread is under it, so the eye must clear it
  stencil(g, 'TO SPINE AND HOLD', 0.05, { color: PAL.stencil, at: { x: -0.92, y: F + 1.95, z: lined + 0.003 } });
  // The ceiling: inset panels framed in wood either side of the strip lamp.
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? 0.12 : -0.12;
    const x1 = s > 0 ? SLOPE.x0 - 0.04 : -ROOM.x + 0.08;
    for (const [z0, z1] of [[ROOM.z0 + 0.1, 6.95], [7.05, ROOM.z1 - 0.1]]) {
      box(g, Math.abs(x1 - x0), 0.02, 0.035, k.trim, (x0 + x1) / 2, C - 0.01, z0, false);
      box(g, Math.abs(x1 - x0), 0.02, 0.035, k.trim, (x0 + x1) / 2, C - 0.01, z1, false);
      box(g, 0.035, 0.02, z1 - z0, k.trim, x0, C - 0.01, (z0 + z1) / 2, false);
      box(g, 0.035, 0.02, z1 - z0, k.trim, x1, C - 0.01, (z0 + z1) / 2, false);
    }
  }
  stripLamp(g, [0, C - 0.06, 7.0], 1.6, m.lamp, m);
}

// The sloping ceiling over the bunks with its trimmed inset panels, and the bunks under it: two
// tiers, each a mattress on a wooden board with its patterned top, a pillow, a folded blanket, a
// painted tubular rail along the open side, a curtain drawn back on its rail and a reading lamp.
function bunks(g, m, k) {
  const run = Math.hypot(SLOPE.x1 - SLOPE.x0, C - SLOPE.low);
  const tilt = -Math.atan2(C - SLOPE.low, SLOPE.x1 - SLOPE.x0);
  const mid = [(SLOPE.x0 + SLOPE.x1) / 2, (C + SLOPE.low) / 2];
  const down = [Math.sin(tilt), -Math.cos(tilt)];  // off the slope's face, into the room
  const along = (len, h, d, material, at, off, z) => {
    const mesh = box(g, len, h, d, material, mid[0] + Math.cos(tilt) * at + down[0] * off, mid[1] + Math.sin(tilt) * at + down[1] * off, z, false);
    mesh.rotation.z = tilt;
    return mesh;
  };
  const span = ROOM.z1 - ROOM.z0;
  const middle = (ROOM.z0 + ROOM.z1) / 2;
  along(run, 0.03, span, k.cream, 0, 0, middle);
  for (const at of [-run / 2 + 0.03, run / 2 - 0.03]) along(0.035, 0.022, span, k.trim, at, 0.025, middle);
  for (const z of [6.2, 7.0, 7.2, 8.0]) along(run * 0.7, 0.02, 0.03, k.trim, 0, 0.025, z);
  box(g, 0.03, 0.03, span, k.trim, SLOPE.x0, C - 0.03, middle, false);
  // The bunks' end panels, each with an aluminium post at its open edge.
  const width = BUNK.x1 - BUNK.x0;
  const cx = (BUNK.x0 + BUNK.x1) / 2;
  for (const z of [BUNK.z0 - 0.02, BUNK.z1 + 0.02]) {
    box(g, width, C - F, 0.03, k.cream, cx, (F + C) / 2, z, false);
    soft(g, 0.05, C - F, 0.05, 0.016, k.alu, BUNK.x0 + 0.02, (F + C) / 2, z);
    box(g, 0.02, 0.06, 0.05, k.trim, BUNK.x0 + 0.03, F + 0.95, z, false);
  }
  const len = BUNK.z1 - BUNK.z0;
  const cz = (BUNK.z0 + BUNK.z1) / 2;
  const lamps = [];
  BUNK.tiers.forEach((tier, i) => {
    const top = F + tier;
    box(g, width, 0.04, len, k.trim, cx, top - 0.15, cz, false);
    soft(g, width - 0.065, 0.12, len - 0.04, 0.03, k.mattress, cx + 0.025, top - 0.08, cz, 2);
    // The patterned cover, tucked round the mattress: its picture runs on over the rolled edges.
    const [cw, ch, cl] = [width - 0.06, 0.07, len - 0.03];
    const cover = roundedBox(cw, ch, cl, 0.034, 3);
    const { position, normal } = cover.attributes;
    const uv = new Float32Array(position.count * 2);
    for (let p = 0; p < position.count; p += 1) {
      const down = ch / 2 - position.getY(p);
      uv[p * 2] = 0.5 + (position.getX(p) + normal.getX(p) * down) / (cw + 0.14);
      uv[p * 2 + 1] = 0.5 - (position.getZ(p) + normal.getZ(p) * down) / (cl + 0.14);
    }
    cover.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const cloth = plate(g, cw + 0.14, cl + 0.14, floral(i + 1, cw + 0.14), { x: cx + 0.026, y: top + 0.002 - ch / 2, z: cz, ppm: 300, set: 'canvas', rough: 0.95 });
    cloth.geometry.dispose();
    cloth.geometry = cover;
    soft(g, 0.04, 0.11, len, 0.014, k.trim, BUNK.x0 + 0.018, top - 0.13, cz);
    // The rail: one bent tube, its middle post under it.
    const ry = top + 0.14;
    const rx = BUNK.x0 + 0.04;
    pipe(g, [[rx, top - 0.1, 6.45], [rx, ry, 6.45], [rx, ry, 7.75], [rx, top - 0.1, 7.75]], 0.016, k.rail, 0.07);
    tube(g, [rx, top - 0.1, 7.1], [rx, ry, 7.1], 0.014, k.rail, 12);
    for (const half of pillow(0.54, 0.13, 0.34, i + 1)) put(g, half, k.pillow, cx + 0.06, top + 0.034, BUNK.z1 - 0.22);
    // The blanket, folded in three.
    for (let f = 0; f < 3; f += 1) soft(g, 0.62 - f * 0.012, 0.03, 0.42 - f * 0.014, 0.0145, k.blanket, cx + 0.04 + f * 0.004, top + 0.015 + f * 0.026, BUNK.z0 + 0.32 - f * 0.005, 2);
    // The curtain, drawn back to the foot on its rail.
    const head = i === 0 ? F + BUNK.tiers[1] - 0.2 : C - 0.07;
    tube(g, [BUNK.x0 - 0.01, head, BUNK.z0 + 0.03], [BUNK.x0 - 0.01, head, BUNK.z1 - 0.03], 0.01, k.alu, 8);
    put(g, folds(0.36, head - 0.012 - (top - 0.02), i + 1), k.curtain, BUNK.x0 - 0.01, head - 0.012, BUNK.z0 + 0.04);
    for (let p = 0; p < 6; p += 1) put(g, new THREE.TorusGeometry(0.015, 0.0025, 5, 12), k.alu, BUNK.x0 - 0.01, head - 0.003, BUNK.z0 + 0.05 + p * 0.066);
    // The reading lamp over the pillow.
    const at = i === 0 ? [1.02, F + BUNK.tiers[1] - 0.19, BUNK.z1 - 0.2] : [1.14, F + 1.96, BUNK.z1 - 0.2];
    lamps.push(lamp(g, at, { size: 0.09, face: 'down', color: '#FFE2B0', halo: 0.2, opacity: 0.55, body: k.frame }));
  });
  // The drawers under the lower bunk.
  box(g, 0.02, 0.24, len - 0.1, k.cream, BUNK.x0 + 0.01, F + 0.13, cz, false);
  for (const z of [6.6, 7.6]) {
    box(g, 0.025, 0.2, 0.9, k.cream, BUNK.x0 + 0.005, F + 0.13, z, false);
    soft(g, 0.022, 0.025, 0.12, 0.009, k.alu, BUNK.x0 - 0.01, F + 0.18, z);
  }
  return lamps;
}

// The steel drawers aft of the bunks, numbered and keyed, with the padlocked cupboard over them.
function lockers(g, m, k) {
  const { x0, x1, z0, z1 } = LOCKER;
  const w = z1 - z0;
  const deep = x1 - x0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  box(g, deep, 1.0, w, k.drawer, cx + 0.01, F + 0.5, cz, false);
  for (let i = 0; i < 6; i += 1) {
    const y = F + 0.08 + i * 0.155 + 0.07;
    soft(g, 0.022, 0.145, w - 0.03, 0.008, k.alu, x0 - 0.005, y, cz);
    soft(g, 0.026, 0.035, 0.1, 0.011, k.handle, x0 - 0.02, y + 0.015, cz + 0.08);
  }
  plate(g, w - 0.03, 0.93, drawerTags, { x: x0 - 0.02, y: F + 0.08 + 0.465, z: cz, ry: -Math.PI / 2, ppm: 240, transparent: true });
  box(g, deep, 0.06, w, k.trim, cx + 0.01, F + 1.03, cz, false);
  box(g, deep, 0.78, w, k.cream, cx + 0.01, F + 1.45, cz, false);
  soft(g, 0.024, 0.72, w - 0.04, 0.01, k.cream, x0 - 0.005, F + 1.45, cz);
  for (const y of [F + 1.12, F + 1.78]) box(g, 0.02, 0.025, w - 0.04, k.trim, x0 - 0.012, y, cz, false);
  for (const y of [F + 1.2, F + 1.7]) box(g, 0.015, 0.07, 0.02, k.frame, x0 - 0.012, y, z1 - 0.025, false);
  // The hasp and its padlock.
  box(g, 0.012, 0.09, 0.03, k.frame, x0 - 0.018, F + 1.45, z0 + 0.05, false);
  soft(g, 0.025, 0.055, 0.045, 0.009, k.brass, x0 - 0.035, F + 1.38, z0 + 0.05);
  pipe(g, [[x0 - 0.035, F + 1.4, z0 + 0.036], [x0 - 0.035, F + 1.452, z0 + 0.036], [x0 - 0.035, F + 1.452, z0 + 0.064], [x0 - 0.035, F + 1.4, z0 + 0.064]], 0.004, k.alu, 0.013, 8);
}

// The galley to starboard: the fold-down table with its light top on wall brackets; over it a
// shelf holding the two-ring hot plate, two mugs behind a fiddle rail and the water tank with its
// tap; the guarded strip lamp over the shelf.
function galley(g, m, k) {
  const { x0, x1, z0, z1, top, shelf } = GALLEY;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  box(g, x1 - x0 - 0.012, 0.03, z1 - z0 - 0.02, k.laminate, cx - 0.006, top - 0.015, cz, false);
  for (const z of [z0 + 0.02, z1 - 0.02]) box(g, x1 - x0, 0.045, 0.04, k.trim, cx, top - 0.01, z, false);
  box(g, 0.04, 0.045, z1 - z0, k.trim, x1 - 0.02, top - 0.01, cz, false);
  box(g, 0.03, 0.03, z1 - z0, k.alu, x0 + 0.02, top - 0.03, cz, false);
  for (const z of [z0 + 0.2, z1 - 0.2]) {
    tube(g, [x0 + 0.02, top - 0.42, z], [x1 - 0.12, top - 0.04, z], 0.014, k.alu, 6);
    box(g, 0.03, 0.08, 0.05, k.alu, x0 + 0.015, top - 0.44, z, false);
  }
  // The shelf and what is on it.
  const sd = 0.28;
  const sx = x0 + sd / 2;
  box(g, sd, 0.03, z1 - z0, k.trim, sx, shelf - 0.015, cz, false);
  for (const z of [z0 + 0.02, z1 - 0.02]) box(g, sd, 0.12, 0.02, k.trim, sx, shelf + 0.04, z, false);
  tube(g, [x0 + sd - 0.01, shelf + 0.07, z0 + 0.02], [x0 + sd - 0.01, shelf + 0.07, z1 - 0.02], 0.007, k.alu, 10);
  for (const z of [6.6, 6.95]) tube(g, [x0 + sd - 0.01, shelf, z], [x0 + sd - 0.01, shelf + 0.07, z], 0.006, k.alu, 10);
  // The hot plate: a pressed top, two coiled rings on their pans, and its switch.
  soft(g, 0.26, 0.05, 0.42, 0.014, k.plate, sx, shelf + 0.025, z0 + 0.25, 2);
  for (const z of [z0 + 0.15, z0 + 0.35]) {
    cyl(g, 0.08, 0.08, 0.004, k.tank, sx, shelf + 0.051, z, 28, false);
    for (const r of [0.066, 0.045, 0.024]) put(g, new THREE.TorusGeometry(r, 0.0075, 5, 22).rotateX(Math.PI / 2), k.ring, sx, shelf + 0.058, z);
  }
  soft(g, 0.02, 0.03, 0.08, 0.008, k.red, x0 + sd - 0.005, shelf + 0.02, z0 + 0.45);
  // The mugs: turned, hollow, each with its handle.
  for (const [z, material] of [[6.72, k.mugRed], [6.86, k.mugWhite]]) {
    turned(g, [[0, 0], [0.03, 0], [0.034, 0.004], [0.038, 0.02], [0.039, 0.093], [0.0375, 0.0955], [0.0355, 0.093], [0.034, 0.012], [0, 0.01]], material, x0 + 0.17, shelf, z, 22);
    put(g, new THREE.TorusGeometry(0.024, 0.0055, 8, 14, Math.PI).rotateZ(-Math.PI / 2).rotateY(-Math.PI / 2), material, x0 + 0.17, shelf + 0.049, z + 0.037);
  }
  // The water tank: a drum with rolled shoulders and two hoops, its cap, and the tap.
  const tz = z1 - 0.15;
  const hoop = (y) => [[0.11, y - 0.013], [0.1135, y - 0.008], [0.1135, y + 0.008], [0.11, y + 0.013]];
  turned(g, [[0, 0], [0.1, 0], [0.108, 0.006], [0.11, 0.016], ...hoop(0.06), ...hoop(0.33), [0.108, 0.358], [0.096, 0.374], [0.062, 0.383], [0, 0.383]], k.tank, x0 + 0.13, shelf, tz, 32);
  turned(g, [[0.064, 0], [0.066, 0.004], [0.064, 0.024], [0.058, 0.031], [0.02, 0.034], [0, 0.034]], k.frame, x0 + 0.13, shelf + 0.38, tz, 24);
  pipe(g, [[x0 + 0.22, shelf + 0.1, tz], [x0 + 0.33, shelf + 0.1, tz], [x0 + 0.33, shelf - 0.02, tz]], 0.01, k.alu, 0.03);
  turned(g, [[0.016, 0], [0.018, 0.004], [0.018, 0.03], [0.008, 0.036], [0.008, 0.046]], k.alu, x0 + 0.29, shelf + 0.084, tz, 14);
  soft(g, 0.05, 0.012, 0.016, 0.005, k.red, x0 + 0.295, shelf + 0.134, tz);
  stencil(g, 'WATER', 0.04, { color: PAL.stencil, at: { x: x0 + 0.244, y: shelf + 0.22, z: tz, ry: Math.PI / 2 } });
  // The guarded strip lamp and a placard.
  stripLamp(g, [x0 + 0.1, F + 1.78, cz], 1.0, m.lamp, m);
  stencil(g, 'HOT PLATE: OFF\nWHEN UNATTENDED', 0.028, { color: PAL.stencil, at: { x: x0 + 0.002, y: F + 1.35, z: z0 + 0.42, ry: Math.PI / 2 } });
}

// The ladder hole in the floor: its hatch frame, the floor hatch standing open against the
// starboard wall on its stay, a grab rail over its forward edge. The ladder's stiles rising out of
// the hole as grab handles are the down control, `mule-ladder-down`.
function holeFittings(g, zone, m, k) {
  const hole = LADDERS.lower.hole;
  const [hx, hz] = hole.at;
  const [ha, hb] = hole.half;
  hatchFrame(g, hole.at, hole.half, F, { material: k.frame });
  const lx = hx - ha - 0.07;
  box(g, 0.035, hb * 2 + 0.06, hb * 2 + 0.06, k.lid, lx + 0.02, F + hb + 0.03, hz, false);
  for (const s of [-1, 1]) soft(g, 0.016, hb * 2 - 0.04, 0.05, 0.005, k.hazard, lx + 0.042, F + hb + 0.03, hz + s * (hb - 0.02));
  soft(g, 0.032, 0.04, 0.16, 0.013, k.frame, lx + 0.05, F + 0.62, hz);
  for (const z of [hz - hb + 0.1, hz + hb - 0.1]) box(g, 0.05, 0.05, 0.04, k.frame, lx + 0.01, F + 0.02, z, false);
  tube(g, [lx + 0.04, F + hb * 2, hz + hb], [-ROOM.x, F + hb * 2 + 0.15, hz + hb], 0.008, k.alu, 5);
  // The grab rail across the forward edge.
  const fz = hz + hb + 0.09;
  pipe(g, [[hx - 0.2, F, fz], [hx - 0.2, F + 0.7, fz], [hx + 0.2, F + 0.7, fz], [hx + 0.2, F, fz]], 0.018, k.hazard, 0.09, 14);
  stencil(g, 'LADDER DOWN\nLOAD STATION', 0.045, { color: PAL.stencil, at: { x: -ROOM.x + 0.003, y: F + 1.15, z: 8.05, ry: Math.PI / 2 } });
  const down = new THREE.Group();
  down.name = 'mule-ladder-down';
  down.position.set(hx, F + 0.5, hz - hb + 0.04);   // the stiles' middle, at the hole's aft edge
  zone.add(down);
  for (const s of [-1, 1]) {
    pipe(down, [[s * 0.22, -0.52, 0], [s * 0.22, 0.48, 0], [s * 0.22, 0.52, 0.12]], 0.022, k.hazard, 0.05, 14);
    put(down, new THREE.SphereGeometry(0.022, 14, 6), k.hazard, s * 0.22, 0.52, 0.12);
  }
  tube(down, [-0.22, 0.05, 0], [0.22, 0.05, 0], 0.016, k.hazard, 6);
  bake(down);
}

// The door from the hatch landing: its frame in the bulkhead, its leaf swung right round to stand
// open against the bulkhead to port, its lever, porthole and placard facing into the room. The
// bulkhead's face toward the landing is drawn in the cab's zone, so the landing is closed behind
// whichever way the owner looks.
function door(g, cab, m, k) {
  const z = ROOM.z1;
  for (const s of [-1, 1]) {
    box(g, 0.1, DOOR.high + 0.05, 0.08, k.frame, s * (DOOR.half + 0.05), F + (DOOR.high + 0.05) / 2, z - 0.04, false);
    for (const y of [0.45, 1.0, 1.55]) soft(g, 0.035, 0.07, 0.04, 0.01, k.alu, s * (DOOR.half + 0.09), F + y, z - 0.09);
  }
  box(g, DOOR.half * 2 + 0.2, 0.1, 0.08, k.frame, 0, F + DOOR.high + 0.05, z - 0.04, false);
  for (const s of [-1, 1]) box(g, ROOM.x - DOOR.half - 0.1, 0.1, 0.03, k.trim, s * (DOOR.half + 0.1 + (ROOM.x - DOOR.half - 0.1) / 2), F + 0.05, z - 0.015, false);
  stencil(g, 'FLIGHT DECK', 0.055, { color: PAL.stencil, at: { x: -0.85, y: F + 1.65, z: z - 0.004, ry: Math.PI } });
  // The leaf on its hinge, swung round to lie along the bulkhead; its room side is local -z.
  const leaf = new THREE.Group();
  leaf.position.set(DOOR.hinge, F + 0.02, z - 0.11);
  leaf.rotation.y = 0.03;
  g.add(leaf);
  const w = DOOR.half * 2 - 0.02;
  const h = DOOR.high - 0.04;
  soft(leaf, w, h, 0.045, 0.016, k.leaf, w / 2, h / 2, 0);
  soft(leaf, w - 0.1, h - 0.1, 0.024, 0.01, k.leaf, w / 2, h / 2, -0.02);
  for (const y of [0.3, h - 0.3]) box(leaf, 0.05, 0.16, 0.06, k.frame, 0.02, y, 0, false);
  // The porthole: a heavy ring round dark glass.
  const ring = turned(leaf, [[0.128, 0], [0.128, 0.01], [0.122, 0.018], [0.11, 0.021], [0.102, 0.016], [0.098, 0.004]], k.frame, w / 2, 1.55, -0.028, 32);
  ring.rotation.x = -Math.PI / 2;
  cyl(leaf, 0.1, 0.1, 0.01, k.glass, w / 2, 1.55, -0.03, 24, false).rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i += 1) bolt(leaf, 0.007, k.alu, w / 2 + 0.115 * Math.cos((i * Math.PI) / 4), 1.55 + 0.115 * Math.sin((i * Math.PI) / 4), -0.047).rotation.x = -Math.PI / 2;
  // The lever handle on its boss, and the dogs it throws.
  cyl(leaf, 0.04, 0.04, 0.04, k.alu, w - 0.12, 1.0, -0.04, 12, false).rotation.x = Math.PI / 2;
  soft(leaf, 0.035, 0.24, 0.024, 0.011, k.red, w - 0.12, 0.92, -0.068);
  put(leaf, new THREE.CapsuleGeometry(0.018, 0.05, 4, 14), k.grip, w - 0.12, 0.79, -0.07);
  for (const y of [0.45, 1.55]) box(leaf, 0.04, 0.07, 0.03, k.alu, w - 0.02, y, -0.03, false);
  plate(leaf, 0.3, 0.17, (pen, pw, ph) => {
    pen.fillStyle = '#F2F0E8';
    pen.fillRect(0, 0, pw, ph);
    pen.strokeStyle = '#C8261C';
    pen.lineWidth = ph * 0.06;
    pen.strokeRect(pen.lineWidth / 2, pen.lineWidth / 2, pw - pen.lineWidth, ph - pen.lineWidth);
    const lines = ['PRESSURE DOOR', 'DOG SHUT IN FLIGHT', 'LEVER DOWN = OPEN'];
    lines.forEach((line, i) => text(pen, line, pw / 2, ph * (0.27 + i * 0.25), { font: fitFont(pen, line, pw * 0.84, Math.round(ph * (i ? 0.15 : 0.18)), FACE, 700, 0), color: '#1A1C20', align: 'center', base: 'middle' }));
  }, { x: w / 2 - 0.05, y: 1.2, z: -0.034, ry: Math.PI, ppm: 700 });
  bake(leaf);
  // The bulkhead seen from the landing: its face, the door's frame and the CREW ROOM sign.
  const span = CAB.half - CAB.wall;
  const top = CEILING.cab;
  for (const s of [-1, 1]) {
    box(cab, span - DOOR.half, top - F, 0.03, k.cream, s * (DOOR.half + (span - DOOR.half) / 2), (F + top) / 2, BULK + 0.015, false);
    box(cab, 0.1, DOOR.high + 0.05, 0.05, k.frame, s * (DOOR.half + 0.05), F + (DOOR.high + 0.05) / 2, BULK + 0.04, false);
    box(cab, span - DOOR.half - 0.1, 0.1, 0.02, k.trim, s * (DOOR.half + 0.1 + (span - DOOR.half - 0.1) / 2), F + 0.05, BULK + 0.04, false);
  }
  box(cab, DOOR.half * 2, top - F - DOOR.high, 0.03, k.cream, 0, (F + DOOR.high + top) / 2, BULK + 0.015, false);
  box(cab, DOOR.half * 2 + 0.2, 0.1, 0.05, k.frame, 0, F + DOOR.high + 0.05, BULK + 0.04, false);
  stencil(cab, 'CREW ROOM', 0.07, { color: PAL.stencil, ground: '#E9E5D8', frame: '#2B2F33', at: { x: 0, y: F + DOOR.high + 0.22, z: BULK + 0.066 } });
  bulkhead(cab, 1, m, k, 'PRESSURE DOOR\nKEEP CLEAR');
  bulkhead(cab, -1, m, k, 'MIND THE SILL\nNO LOOSE GEAR');
}

// The bulkhead beside the door toward the landing, on the side `s`, fitted out as the shaft's walls
// across from it are: screwed panels with a joint between them, a rubber rub strip at the same
// height, beads pressed in the panel under it; by the door a grab handle and a placard, and in the
// corner a conduit down from the roof's to a switch box.
function bulkhead(cab, s, m, k, words) {
  // A box on the wall, its middle at `z`, without the faces turned to the wall.
  const on = (w, h, d, r, material, x, y, z, steps = 1) => put(cab, pared(roundedBox(w, h, d, r, steps), (at, n) => n[2] > -0.5 && at[2] + z > face - 0.001), material, x, y, z);
  const wall = BULK + 0.03;
  const face = wall + 0.01;                         // the panels' own, as far off the wall as the lining stands
  const rub = F + 1.04;
  const [near, seam, far] = [DOOR.half + 0.104, 1.12, 1.4];
  const across = s > 0 ? [near, seam, far] : [-far, -seam, -near];
  lining(cab, k.cream, m.trim, '+z', wall, across, [F + 0.1, rub, F + 1.74, CEILING.cab - 0.045], m.steel);
  on(far - near, 0.055, 0.044, 0.014, m.rubber, (s * (near + far)) / 2, rub, face + 0.002);
  for (const y of [0.4, 0.6, 0.8]) on(seam - near - 0.13, 0.05, 0.022, 0.0105, k.cream, (s * (near + seam)) / 2, F + y, face);
  // The grab handle: a bent bar on two turned feet.
  const [x, low, high, out] = [s * (near + 0.07), F + 1.2, F + 1.6, face + 0.055];
  pipe(cab, [[x, low, face], [x, low, out], [x, high, out], [x, high, face]], 0.0125, m.steel, 0.035, 10);
  for (const y of [low, high]) turned(cab, [[0.028, 0], [0.028, 0.005], [0.022, 0.009], [0, 0.01]], m.steel, x, y, face, 14).rotation.x = Math.PI / 2;
  // The placard on its plate.
  const [px, py] = [s * 0.89, F + 1.45];
  on(0.36, 0.135, 0.016, 0.006, m.trim, px, py, face + 0.006);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) screw(cab, m.steel, [px + sx * 0.169, py + sy * 0.0565, face + 0.014], [0, 0, 1], 0.006);
  stencil(cab, words, 0.036, { color: PAL.stencil, ground: '#E8E4D6', w: 0.315, h: 0.112, ppm: 900, at: { x: px, y: py, z: face + 0.0155 } });
  // The conduit out of a cast tee on the roof's, clipped down the wall to the box.
  const [cx, cz, box0] = [s * 1.29, face + 0.02, F + 1.36];
  on(0.05, 0.05, 0.07, 0.012, m.trim, cx, CEILING.cab - 0.055, cz + 0.012);
  tube(cab, [cx, box0, cz], [cx, CEILING.cab - 0.06, cz], 0.014, m.trim, 12);
  for (const y of [F + 1.64, F + 1.86]) {
    box(cab, 0.075, 0.02, 0.008, m.steel, cx, y, face + 0.003, false);
    tube(cab, [cx, y - 0.01, cz], [cx, y + 0.01, cz], 0.0185, m.steel, 12);
  }
  on(0.14, 0.18, 0.012, 0.005, m.trim, cx, box0 - 0.09, face + 0.005);
  on(0.12, 0.16, 0.05, 0.013, m.console, cx, box0 - 0.09, face + 0.025, 2);
  turned(cab, [[0.021, -0.012], [0.021, 0.012], [0.016, 0.018]], m.steel, cx, box0, cz, 12);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) screw(cab, m.steel, [cx + sx * 0.046, box0 - 0.09 + sy * 0.066, face + 0.05], [0, 0, 1], 0.0055);
  // Its switch: a guard ring, and the bat thrown up.
  turned(cab, [[0.024, 0], [0.024, 0.006], [0.017, 0.009], [0.012, 0.004], [0, 0.004]], m.steel, cx, box0 - 0.09, face + 0.05, 12).rotation.x = Math.PI / 2;
  const bat = put(cab, new THREE.CapsuleGeometry(0.0045, 0.024, 2, 6), m.steel, cx, box0 - 0.081, face + 0.064);
  bat.rotation.x = 0.8;
}

///////////////
// The lower bay
///////////////

// The bay's walls, its ceiling cut for the ladder, its floor, the quilted starboard wall, the
// breaker panel forward, and the aft window in its heavy frame with a centre post and a wiper.
function bayShell(g, zone, m, k) {
  const hole = LADDERS.lower.hole;
  const [hx, hz] = hole.at;
  const [ha, hb] = hole.half;
  const { x, z0, z1 } = BAYBOX;
  shell(g, m, {
    x: [-x, x],
    z: [z0, z1],
    y: [L, LC],
    skip: ['ceiling'],
    wall: k.bayWall,
    gaps: [{ wall: '-z', at: 0, half: WIN.half, low: WIN.low, high: WIN.high }],
  });
  const t = 0.05;
  const y = LC + t / 2;
  box(g, x * 2, t, z1 - (hz + hb), k.bayWall, 0, y, (z1 + hz + hb) / 2, false);
  box(g, x * 2, t, hz - hb - z0, k.bayWall, 0, y, (hz - hb + z0) / 2, false);
  box(g, hx - ha + x, t, hb * 2, k.bayWall, (-x + hx - ha) / 2, y, hz, false);
  box(g, x - (hx + ha), t, hb * 2, k.bayWall, (x + hx + ha) / 2, y, hz, false);
  // The trunk between the bay's ceiling and the crew room's floor.
  const lip = F - 0.08 - LC;
  for (const s of [-1, 1]) {
    box(g, ha * 2 + 0.04, lip, 0.02, k.frame, hx, LC + lip / 2, hz + s * (hb + 0.01), false);
    box(g, 0.02, lip, hb * 2, k.frame, hx + s * (ha + 0.01), LC + lip / 2, hz, false);
  }
  // Floor joints, a hazard stripe at the ladder's foot, conduit along the ceiling's edges.
  for (const zz of [6.5, 7.3]) box(g, x * 2, 0.004, 0.012, k.frame, 0, L + 0.002, zz, false);
  hazard(g, 0.6, 0.12, { x: hx, y: L + 0.004, z: hz - hb - 0.05, rx: -Math.PI / 2 });
  for (const s of [-1, 1]) tube(g, [s * (x - 0.06), LC - 0.06, z0 + 0.05], [s * (x - 0.06), LC - 0.06, z1 - 0.05], 0.025, k.frame, 8);
  tube(g, [0.5, LC - 0.04, z0 + 0.05], [0.5, LC - 0.04, z1 - 0.05], 0.018, k.alu, 6);
  stripLamp(g, [0.2, LC - 0.06, 7.15], 1.0, m.lamp, m);
  // Frames down the side walls, quilted blankets on the starboard one.
  for (const zz of [5.8, 6.55, 7.3, 8.2]) {
    for (const s of [-1, 1]) box(g, 0.04, LC - L, 0.06, k.frame, s * (x - 0.02), (L + LC) / 2, zz, false);
  }
  const [qw, qh] = [1.38, LC - L - 0.3];
  const back = -x + 0.004;
  put(g, quilt(qw - 0.04, qh - 0.04, 0.22, 0.031), m.quilt, back, (L + LC) / 2, 6.55).rotation.y = Math.PI / 2;
  for (const s of [-1, 1]) {
    soft(g, 0.022, 0.035, qw, 0.01, m.quilt, back + 0.008, (L + LC) / 2 + (s * (qh - 0.035)) / 2, 6.55);
    soft(g, 0.022, qh, 0.035, 0.01, m.quilt, back + 0.008, (L + LC) / 2, 6.55 + (s * (qw - 0.035)) / 2);
  }
  // An extinguisher on the starboard wall aft of the ladder: its bottle, valve and handle, the hose
  // down its side, its label, and the strap that holds it.
  const [ex, ez] = [-x + 0.105, 7.15];
  turned(g, [[0, 0], [0.052, 0], [0.062, 0.008], [0.065, 0.02], [0.065, 0.36], [0.058, 0.39], [0.04, 0.412], [0.022, 0.42]], k.red, ex, L + 0.29, ez, 28);
  turned(g, [[0.022, 0], [0.024, 0.004], [0.024, 0.03], [0.012, 0.036], [0.012, 0.056], [0, 0.058]], k.alu, ex, L + 0.705, ez, 16);
  soft(g, 0.09, 0.012, 0.022, 0.005, k.grip, ex + 0.025, L + 0.765, ez).rotation.z = 0.25;
  soft(g, 0.08, 0.01, 0.02, 0.004, k.grip, ex + 0.025, L + 0.74, ez);
  put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.725, -0.02], [0.01, 0.72, -0.075], [0.015, 0.6, -0.085], [0.015, 0.42, -0.08]].map(([a, b, c]) => new THREE.Vector3(ex + a, L + b, ez + c))), 18, 0.009, 10, false), k.grip);
  turned(g, [[0.016, 0], [0.014, 0.03], [0.009, 0.07]], k.grip, ex + 0.015, L + 0.36, ez - 0.08, 14);
  turned(g, [[0.0655, 0], [0.067, 0.003], [0.067, 0.027], [0.0655, 0.03]], k.frame, ex, L + 0.6, ez, 28);
  box(g, 0.05, 0.04, 0.12, k.frame, -x + 0.03, L + 0.615, ez, false);
  const label = new THREE.CylinderGeometry(0.0658, 0.0658, 0.17, 12, 1, true, Math.PI / 2 - 0.85, 1.7);
  const words = plate(g, 0.112, 0.17, (pen, pw, ph) => {
    pen.fillStyle = '#E9E5D8';
    pen.fillRect(0, 0, pw, ph);
    pen.fillStyle = '#1A1C20';
    pen.fillRect(0, ph * 0.42, pw, ph * 0.05);
    ['FIRE', 'CO2  2 KG', 'PULL PIN', 'AIM LOW'].forEach((line, i) => text(pen, line, pw / 2, ph * [0.2, 0.57, 0.72, 0.87][i], { font: fitFont(pen, line, pw * 0.8, Math.round(ph * (i ? 0.1 : 0.22)), FACE, 700, 0), color: i ? '#1A1C20' : '#B3241B', align: 'center', base: 'middle' }));
  }, { x: ex, y: L + 0.47, z: ez, ppm: 900 });
  words.geometry.dispose();
  words.geometry = label;
  // The forward wall: the breaker panel and the station's name.
  box(g, 0.42, 0.3, 0.04, k.frame, 0.35, L + 1.45, z1 - 0.02, false);
  plate(g, 0.4, 0.28, breakers, { x: 0.35, y: L + 1.45, z: z1 - 0.042, ry: Math.PI, ppm: 700 });
  for (let i = 0; i < 24; i += 1) cyl(g, 0.0085, 0.0105, 0.016, k.grip, 0.55 - 0.035 - (i % 8) * 0.047, L + 1.59 - 0.08 - Math.floor(i / 8) * 0.075, z1 - 0.05, 14, false).rotation.x = -Math.PI / 2;
  stencil(g, 'LOAD STATION  ML-12', 0.06, { color: PAL.stencil, at: { x: 0.2, y: L + 1.85, z: z1 - 0.003, ry: Math.PI } });
  // The aft window: the glass, its heavy frame, the centre post, a sill and a grab handle over it,
  // a wiper parked on the port pane.
  const w0 = L + WIN.low;
  const w1 = L + WIN.high;
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(WIN.half * 2, w1 - w0), new THREE.MeshBasicMaterial({ color: '#000000' }));
  pane.position.set(0, (w0 + w1) / 2, z0 - 0.02);
  pane.userData.outside = 'window';
  zone.add(pane);
  const fz = z0 + 0.03;
  soft(g, WIN.half * 2 + 0.24, 0.12, 0.1, 0.02, k.frame, 0, w1 + 0.06, fz);
  soft(g, WIN.half * 2 + 0.24, 0.12, 0.16, 0.026, k.frame, 0, w0 - 0.06, fz + 0.03, 2);
  for (const s of [-1, 1]) soft(g, 0.12, w1 - w0 + 0.04, 0.1, 0.02, k.frame, s * (WIN.half + 0.06), (w0 + w1) / 2, fz - 0.004);
  soft(g, 0.08, w1 - w0 + 0.04, 0.09, 0.02, k.frame, 0, (w0 + w1) / 2, fz - 0.005);
  // The rubber the glass is bedded in, round each pane.
  for (const s of [-1, 1]) {
    const [in0, in1] = [0.045, WIN.half - 0.005];
    for (const y1 of [w0 + 0.006, w1 - 0.006]) soft(g, in1 - in0, 0.022, 0.03, 0.009, m.rubber, (s * (in0 + in1)) / 2, y1, z0 - 0.004, 1);
    for (const xx of [in0, in1]) soft(g, 0.022, w1 - w0, 0.03, 0.009, m.rubber, s * xx, (w0 + w1) / 2, z0 - 0.004, 1);
  }
  const stud = (xx, yy, zz) => { bolt(g, 0.011, k.alu, xx, yy, zz).rotation.x = Math.PI / 2; };
  for (let i = 0; i < 9; i += 1) {
    const xx = -WIN.half + 0.12 + (i * (WIN.half * 2 - 0.24)) / 8;
    if (i !== 1) stud(xx, w1 + 0.06, fz + 0.049);    // the words are over the second
    stud(xx, w0 - 0.06, fz + 0.109);
  }
  for (let i = 0; i < 6; i += 1) stud(0, w0 + 0.12 + i * 0.27, fz + 0.039);
  pipe(g, [[-0.5, w1 + 0.04, fz + 0.03], [-0.5, w1 + 0.04, fz + 0.1], [0.5, w1 + 0.04, fz + 0.1], [0.5, w1 + 0.04, fz + 0.03]], 0.016, k.alu, 0.04);
  const wiper = new THREE.Group();
  wiper.position.set(0.6, w0 + 0.05, z0 - 0.005);
  wiper.rotation.z = 0.32;
  g.add(wiper);
  cyl(wiper, 0.03, 0.03, 0.03, k.grip, 0, 0, 0, 10, false).rotation.x = Math.PI / 2;
  box(wiper, 0.018, 0.62, 0.012, k.frame, 0, 0.31, 0.004, false);
  soft(wiper, 0.03, 0.7, 0.016, 0.007, k.grip, 0.03, 0.62, 0.002);
  bake(wiper);
  stencil(g, 'WATCH THE HOOK', 0.045, { color: '#E8E6DC', at: { x: -0.7725, y: w1 + 0.06, z: fz + 0.053 } });
}

// The load seat facing the aft window and its two consoles: under the right hand the hook stick,
// the HOIST lever (the control `mule-hoist`) and the guarded RELEASE switch; under the left the
// pod latch lamps and, on an arm, the hook camera's screen.
function loadStation(g, zone, m, k) {
  const [sx, , sz] = SEATS.load.at;
  bake(seat(zone, m, SEATS.load.at, 0, 'mule-seat-load'));
  const cz = sz - 0.06;
  const front = cz - 0.23;                          // the consoles' front edge, toward the window
  const top = L + 0.66;
  const sy = top + 0.016;
  // Right hand (+x, the seat looking aft).
  const rx = sx + 0.4;
  box(g, 0.16, top - L, 0.46, m.console, rx, (L + top) / 2, cz, false);
  soft(g, 0.18, 0.024, 0.48, 0.01, k.frame, rx, top + 0.003, cz);
  plate(g, 0.16, 0.46, hoistFace, { x: rx, y: sy, z: cz, rx: -Math.PI / 2, ppm: 600 });
  const stick = front + HAND.stick;
  turned(g, [[0.042, 0], [0.042, 0.006], [0.034, 0.012], [0.036, 0.018], [0.027, 0.024], [0.029, 0.03], [0.019, 0.037], [0.011, 0.046]], k.grip, rx, sy, stick, 22);   // its boot
  tube(g, [rx, sy + 0.03, stick], [rx, sy + 0.15, stick + 0.02], 0.009, k.alu, 6);
  turned(g, [[0.012, -0.05], [0.019, -0.045], [0.0175, -0.02], [0.0195, 0], [0.018, 0.02], [0.021, 0.038], [0.018, 0.047], [0.008, 0.05], [0, 0.05]], k.grip, rx, sy + 0.19, stick + 0.025, 18).rotation.x = 0.15;
  cyl(g, 0.006, 0.007, 0.012, k.red, rx, sy + 0.243, stick + 0.033, 12, false);
  box(g, 0.01, 0.02, 0.012, k.red, rx, sy + 0.17, stick, false);
  // The release switch under its red guard.
  const release = front + HAND.release;
  box(g, 0.05, 0.012, 0.05, k.grip, rx, sy + 0.006, release, false);
  cyl(g, 0.0055, 0.004, 0.03, k.knob, rx, sy + 0.025, release, 10, false);
  soft(g, 0.064, 0.012, 0.055, 0.005, k.red, rx, sy + 0.05, release - 0.025).rotation.x = -0.9;
  for (const s of [-1, 1]) soft(g, 0.009, 0.036, 0.05, 0.004, k.red, rx + s * 0.03, sy + 0.018, release);
  // The HOIST lever in its quadrant: pointed at and worked, it lowers or raises P2.
  const hoist = new THREE.Group();
  hoist.name = 'mule-hoist';
  hoist.position.set(rx, sy, front + HAND.lever);
  zone.add(hoist);
  soft(hoist, 0.05, 0.03, 0.14, 0.01, k.frame, 0, 0.015, 0);
  const lever = new THREE.Group();
  lever.position.set(0, 0.02, 0);
  hoist.add(lever);
  soft(lever, 0.014, 0.16, 0.018, 0.006, k.alu, 0, 0.08, 0);
  put(lever, new THREE.CapsuleGeometry(0.022, 0.03, 6, 18), k.hazard, 0, 0.17, 0).rotation.z = Math.PI / 2;
  const busy = box(hoist, 0.02, 0.012, 0.02, lit('#3A2A10'), 0.035, 0.032, -0.05, false);
  // Left hand: the latch panel and its lamps.
  const lx = sx - 0.42;
  box(g, 0.22, top - L, 0.46, m.console, lx, (L + top) / 2, cz, false);
  soft(g, 0.24, 0.024, 0.48, 0.01, k.frame, lx, top + 0.003, cz);
  plate(g, 0.2, 0.42, latchFace, { x: lx, y: sy, z: cz, rx: -Math.PI / 2, ppm: 600 });
  const lamps = new THREE.Group();
  zone.add(lamps);
  const green = lit(PAL.green);
  const dark = lit('#3A0E0A');
  let latch = null;
  for (let i = 0; i < 6; i += 1) {
    const z = cz - 0.21 + LATCH.first + i * LATCH.step;
    for (const across of [0, 0.055]) soft(g, 0.036, 0.01, 0.027, 0.004, k.grip, lx + across, sy + 0.003, z - 0.001, 1);
    const own = i === 1;                            // P2, the hoisted pod: its lamps change
    const pair = {
      lock: box(own ? lamps : g, 0.026, 0.012, 0.018, own ? lit(PAL.green) : green, lx, sy + 0.007, z, false),
      open: box(own ? lamps : g, 0.026, 0.012, 0.018, own ? lit('#3A0E0A') : dark, lx + 0.055, sy + 0.007, z, false),
    };
    if (own) latch = pair;
  }
  // The hook camera's screen in its hood on an arm, turned to the seat's eye.
  const at = [sx - 0.34, L + 1.04, sz - 0.4];
  const eye = SEATS.load.eye;
  tube(g, [lx, top, front + 0.03], [at[0], at[1] - 0.12, at[2] + 0.04], 0.018, k.frame, 14);
  const mount = new THREE.Group();
  mount.position.set(...at);
  mount.rotation.y = Math.atan2(eye[0] - at[0], eye[2] - at[2]);
  zone.add(mount);
  const tilt = new THREE.Group();
  tilt.rotation.x = -Math.atan2(eye[1] - at[1], Math.hypot(eye[0] - at[0], eye[2] - at[2]));
  mount.add(tilt);
  soft(tilt, 0.4, 0.31, 0.06, 0.02, k.grip, 0, 0, -0.035, 3);
  tilt.scale.setScalar(0.85);
  soft(tilt, 0.42, 0.03, 0.09, 0.012, k.grip, 0, 0.165, -0.015);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.255), lit(PAL.screenBack));
  screen.position.y = 0.012;
  screen.userData.outside = 'screen';
  tilt.add(screen);
  sign(tilt, 0.34, 0.025, (pen, pw, ph) => {
    pen.fillStyle = '#16181B';
    pen.fillRect(0, 0, pw, ph);
    text(pen, 'HOOK CAM', pw * 0.04, ph / 2, { font: fitFont(pen, 'HOOK CAM', pw * 0.4, Math.round(ph * 0.7), FACE, 700, 1), color: '#9FE8B8', align: 'left', base: 'middle' });
    text(pen, 'SLOT AFT', pw * 0.96, ph / 2, { font: fitFont(pen, 'SLOT AFT', pw * 0.4, Math.round(ph * 0.7), FACE, 700, 1), color: '#9FE8B8', align: 'right', base: 'middle' });
  }, { y: -0.135, z: 0.001, ppm: 800 });
  return { lever, busy, latch };
}

// The systems station on the port wall: the tall panel of dials and guarded toggles, with modelled
// bezels and levers standing proud of it, the fold-flat desk with a chart under its cover, the
// handset on its coiled cord, the gooseneck lamp and the seat; aft of it the small valve panel.
function systemsStation(g, zone, m, k) {
  const { x, z, w, y0, y1 } = PANEL;
  const h = y1 - y0;
  soft(g, 0.06, h + 0.05, w + 0.05, 0.018, k.frame, BAYBOX.x - 0.03, (y0 + y1) / 2, z, 3);
  plate(g, w, h, systemsFace, { x: x - 0.003, y: (y0 + y1) / 2, z, ry: -Math.PI / 2, ppm: 700 });
  // The dials' bezels: turned rings that roll in to the glass.
  const R = DIAL.r;
  const bezel = smoothed(new THREE.LatheGeometry([[R + 0.007, 0], [R + 0.007, 0.007], [R + 0.004, 0.012], [R - 0.002, 0.013], [R - 0.008, 0.009], [R - 0.012, 0.001]].map(([r, up]) => new THREE.Vector2(r, up)), 26), 0.8).rotateZ(Math.PI / 2);
  for (let i = 0; i < DIAL.cols * DIAL.rows; i += 1) {
    const [a, d] = dialAt(i);
    put(g, bezel.clone(), k.frame, x - 0.003, y1 - d, z + a);
  }
  bezel.dispose();
  // The toggles: a nut and a tapered bat each, or a moulded red guard shut over it.
  TOGGLE.rows.forEach((d, row) => {
    for (let i = 0; i < TOGGLE.count; i += 1) {
      const zz = z + toggleAt(i);
      const up = (i + row) % 3 !== 0;
      if (TOGGLE.guarded.includes(i)) {
        soft(g, 0.03, 0.052, 0.036, 0.01, k.red, x - 0.016, y1 - d + 0.004, zz);
        soft(g, 0.012, 0.01, 0.028, 0.004, k.red, x - 0.034, y1 - d - 0.018, zz, 1);
        continue;
      }
      cyl(g, 0.0095, 0.0095, 0.008, k.alu, x - 0.007, y1 - d, zz, 12, false).rotation.z = Math.PI / 2;
      const bat = new THREE.CylinderGeometry(0.0052, 0.003, 0.032, 10).translate(0, 0.016, 0);
      put(g, bat, k.knob, x - 0.008, y1 - d, zz).rotation.z = Math.PI / 2 + (up ? -0.45 : 0.45);
    }
  });
  // The desk, its brackets, the chart under its cover.
  const cx = (DESK.x0 + DESK.x1) / 2;
  const dz = (DESK.z0 + DESK.z1) / 2;
  box(g, DESK.x1 - DESK.x0, 0.03, DESK.z1 - DESK.z0, k.desk, cx, DESK.top - 0.015, dz, false);
  box(g, 0.02, 0.05, DESK.z1 - DESK.z0, k.frame, DESK.x0 - 0.01, DESK.top - 0.02, dz, false);
  for (const zz of [DESK.z0 + 0.1, DESK.z1 - 0.1]) tube(g, [DESK.x1 - 0.01, DESK.top - 0.35, zz], [DESK.x0 + 0.06, DESK.top - 0.03, zz], 0.012, k.alu, 6);
  plate(g, 0.5, 0.22, (pen, pw, ph) => {
    pen.fillStyle = '#E8E6DA';
    pen.fillRect(0, 0, pw, ph);
    pen.strokeStyle = 'rgba(60,80,120,0.55)';
    pen.lineWidth = 1;
    for (let i = 1; i < 10; i += 1) {
      pen.beginPath();
      pen.moveTo((i * pw) / 10, 0);
      pen.lineTo((i * pw) / 10, ph);
      pen.stroke();
      pen.beginPath();
      pen.moveTo(0, (i * ph) / 10);
      pen.lineTo(pw, (i * ph) / 10);
      pen.stroke();
    }
    pen.strokeStyle = '#A8321E';
    pen.lineWidth = 2;
    pen.beginPath();
    for (let i = 0; i <= 20; i += 1) pen.lineTo((i * pw) / 20, ph * (0.75 - 0.4 * Math.abs(Math.sin(i * 0.3))));
    pen.stroke();
    text(pen, 'LOAD LOG', pw * 0.04, ph * 0.12, { font: fitFont(pen, 'LOAD LOG', pw * 0.4, Math.round(ph * 0.1), FACE, 700, 1), color: '#1A1C20', align: 'left', base: 'middle' });
  }, { x: cx - 0.01, y: DESK.top + 0.002, z: dz + 0.2, rx: -Math.PI / 2, rz: Math.PI / 2, ppm: 600, rough: 0.9 });
  // The handset in its cradle on the forward wall, its coiled cord hanging under it.
  const hz = BAYBOX.z1 - 0.05;
  const hx = 0.82;
  soft(g, 0.09, 0.24, 0.04, 0.014, k.frame, hx, L + 1.2, hz + 0.02);
  put(g, new THREE.CapsuleGeometry(0.022, 0.15, 6, 18).scale(1.15, 1, 0.9), k.handset, hx, L + 1.2, hz - 0.03);
  for (const s of [-1, 1]) turned(g, [[0, 0], [0.03, 0], [0.035, 0.006], [0.036, 0.02], [0.03, 0.036], [0.018, 0.045], [0, 0.047]], k.handset, hx, L + 1.2 + s * 0.092, hz - 0.012, 24).rotation.x = -Math.PI / 2;
  const coil = [];
  for (let i = 0; i <= 120; i += 1) {
    const a = i * 0.55;
    coil.push(new THREE.Vector3(hx + 0.022 * Math.cos(a), L + 1.08 - (i / 120) * 0.42, hz - 0.03 + 0.022 * Math.sin(a)));
  }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 180, 0.005, 5, false), k.cord));
  tube(g, [hx, L + 0.66, hz - 0.03], [hx, L + 0.4, hz - 0.01], 0.006, k.cord, 8);
  box(g, 0.06, 0.06, 0.03, k.frame, hx, L + 0.38, hz + 0.005, false);
  // The gooseneck lamp.
  const base = [DESK.x1 - 0.08, DESK.top, DESK.z0 + 0.12];
  turned(g, [[0.05, 0], [0.052, 0.006], [0.05, 0.016], [0.04, 0.023], [0.015, 0.027], [0.013, 0.05]], k.grip, base[0], base[1], base[2], 28);
  const neck = new THREE.CatmullRomCurve3([
    new THREE.Vector3(base[0], base[1] + 0.02, base[2]),
    new THREE.Vector3(base[0], base[1] + 0.25, base[2]),
    new THREE.Vector3(base[0] - 0.06, base[1] + 0.42, base[2] + 0.1),
    new THREE.Vector3(base[0] - 0.16, base[1] + 0.44, base[2] + 0.22),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(neck, 32, 0.008, 12, false), k.alu));
  turned(g, [[0.05, -0.037], [0.054, -0.041], [0.057, -0.038], [0.053, -0.018], [0.042, 0.008], [0.027, 0.028], [0.02, 0.036], [0.02, 0.052], [0.014, 0.057], [0, 0.058]], k.grip, base[0] - 0.18, base[1] + 0.41, base[2] + 0.24, 28).rotation.x = -0.35;
  cyl(g, 0.05, 0.05, 0.005, lit('#FFE7BC'), base[0] - 0.18, base[1] + 0.374, base[2] + 0.2525, 24, false).rotation.x = -0.35;
  glow(g, '#FFD9A0', 0.22, base[0] - 0.18, base[1] + 0.35, base[2] + 0.26, 0.6);
  // The seat.
  bake(seat(zone, m, SEATS.systems.at, -Math.PI / 2, 'mule-seat-systems'));
  // The valve panel aft of the station.
  const vz = 6.5;
  const vy = L + 1.05;
  box(g, 0.04, 0.58, 0.54, k.frame, BAYBOX.x - 0.02, vy, vz, false);
  soft(g, 0.026, 0.56, 0.52, 0.01, k.stainless, BAYBOX.x - 0.046, vy, vz);
  plate(g, 0.5, 0.54, valveFace, { x: BAYBOX.x - 0.06, y: vy, z: vz, ry: -Math.PI / 2, ppm: 700 });
  for (const { z: off } of VALVES) {
    const zz = vz + off;
    const yy = vy + 0.275 - 0.2;
    // A hand wheel on its stem: a rim, three spokes and a domed hub.
    turned(g, [[0.024, 0], [0.024, 0.008], [0.013, 0.012], [0.011, 0.034], [0.015, 0.038], [0.015, 0.05], [0.009, 0.056], [0, 0.057]], k.knob, BAYBOX.x - 0.06, yy, zz, 18).rotation.z = Math.PI / 2;
    put(g, new THREE.TorusGeometry(0.044, 0.0065, 8, 28).rotateY(Math.PI / 2), k.knob, BAYBOX.x - 0.108, yy, zz);
    for (let i = 0; i < 3; i += 1) {
      const a = 0.4 + (i * Math.PI * 2) / 3 + off;
      tube(g, [BAYBOX.x - 0.106, yy, zz], [BAYBOX.x - 0.108, yy + 0.042 * Math.sin(a), zz + 0.042 * Math.cos(a)], 0.005, k.knob, 8);
    }
  }
}

///////////////
// Built
///////////////

export function build({ zones }) {
  const m = mats();
  const k = ownMats();
  // The crew room.
  const room = new THREE.Group();
  zones.crew.add(room);
  crewShell(room, m, k);
  const reading = bunks(room, m, k);
  lockers(room, m, k);
  galley(room, m, k);
  holeFittings(room, zones.crew, m, k);
  const landing = new THREE.Group();
  zones.cab.add(landing);
  door(room, landing, m, k);
  stencil(room, 'NO SMOKING  NO NAKED FLAME', 0.035, { color: '#B3241B', at: { x: -ROOM.x + 0.003, y: F + 2.0, z: 6.7, ry: Math.PI / 2 } });
  bake(room);
  bake(landing);
  const main = new THREE.PointLight('#FFE2BC', LAMP_MAIN, 6, 1.8);
  main.position.set(-0.1, C - 0.35, 6.9);
  zones.crew.add(main);
  const read = new THREE.PointLight('#FFD9A0', LAMP_READ, 2.4, 1.6);
  read.position.set(0.9, F + 1.2, BUNK.z1 - 0.35);
  zones.crew.add(read);

  // The lower bay.
  const bay = new THREE.Group();
  zones.lower.add(bay);
  bayShell(bay, zones.lower, m, k);
  const load = loadStation(bay, zones.lower, m, k);
  systemsStation(bay, zones.lower, m, k);
  const [hx, hz] = LADDERS.lower.hole.at;
  const hb = LADDERS.lower.hole.half[1];
  const up = new THREE.Group();
  up.name = 'mule-ladder-up';
  up.position.set(hx, L + 1.0, hz - hb + 0.04);     // the ladder at its handhold, at the hole's aft edge
  zones.lower.add(up);
  ladder(up, [0, -1.0, 0], [0, F - L - 1.0, 0], k.hazard, { half: 0.22, pitch: 0.28 });
  for (const s of [-1, 1]) soft(up, 0.05, 0.04, 0.08, 0.012, k.frame, s * 0.22, LC - L - 1.3, -0.04);
  bake(up);
  bake(bay);
  // The work light: a cool flood on the window frame's head outside the glass, lighting the pods' forward
  // ends and the slot for the load station and, through the glass, the station itself. The red night lamp
  // over the window is its housing's lamp alone, so it does not stain what the glass shows.
  const flood = new THREE.PointLight('#DCEBFF', FLOOD, 11, 1.2);
  flood.position.set(0, LC - 0.1, BAYBOX.z0 - 0.45);
  zones.lower.add(flood);
  const red = new THREE.Group();
  zones.lower.add(red);
  lamp(red, [0, LC - 0.05, BAYBOX.z0 + 0.25], { size: 0.12, face: 'down', color: '#FF3A2A', halo: 0.3, opacity: 0.6, body: k.frame });
  bake(red);
  const desk = new THREE.PointLight('#FFE0B4', DESK_LIGHT, 5, 1.6);
  desk.position.set(0.55, LC - 0.35, 7.45);
  zones.lower.add(desk);

  return {
    reading,
    lever: load.lever,
    busy: load.busy,
    latch: load.latch,
    hoist: { p: 0, run: 0, target: 0, lever: 0, click: 0, last: null, phase: 'docked' },
  };
}

///////////////
// Controls
///////////////

export const controls = [
  {
    id: 'mule-ladder-down',
    part: 'mule-ladder-down',
    kind: 'ladder',
    act: 'go',
    label: 'Ladder: down to the load station',
    seconds: 2.4,
    to: { at: LADDERS.lower.bottom, from: [LADDERS.lower.hole.at[0], FLOOR.crew + 0.1, LADDERS.lower.hole.at[1]], facing: 0, seconds: 2.4, how: 'climb' },
  },
  {
    id: 'mule-ladder-up',
    part: 'mule-ladder-up',
    kind: 'ladder',
    act: 'go',
    label: 'Ladder: up to the crew room',
    seconds: 2.4,
    to: { at: LADDERS.lower.top, from: [LADDERS.lower.hole.at[0], FLOOR.crew + 0.1, LADDERS.lower.hole.at[1]], facing: Math.PI / 2, seconds: 2.4, how: 'climb' },
  },
  {
    id: 'mule-seat-load',
    part: 'mule-seat-load',
    kind: 'seat',
    act: 'sit',
    label: 'Load station: sit',
    seat: { eye: SEATS.load.eye, look: SEATS.load.look, helm: false, stand: SEATS.load.stand },
  },
  {
    id: 'mule-seat-systems',
    part: 'mule-seat-systems',
    kind: 'seat',
    act: 'sit',
    label: 'Systems station: sit',
    seat: { eye: SEATS.systems.eye, look: SEATS.systems.look, helm: false, stand: SEATS.systems.stand },
  },
  {
    id: 'mule-hoist',
    part: 'mule-hoist',
    kind: 'lever',
    label: 'Hoist: lower pod P2 to the deck',
    tip: (own) => {
      const hoist = own?.hoist;
      if (!hoist) return 'Hoist';
      if (hoist.phase !== 'docked') return 'Hoist: P2 stays latched in flight';
      return hoist.target ? 'Hoist: raise pod P2' : 'Hoist: lower pod P2 to the deck';
    },
    seconds: 0.5,
    move: (p, own, state) => {
      const hoist = own?.hoist;
      if (!hoist || state.count === hoist.click) return;
      hoist.click = state.count;
      if (hoist.phase !== 'docked') return;
      hoist.target = 1 - hoist.target;
    },
  },
];

///////////////
// Every frame
///////////////

// The hoist: P2 goes down or up at an even pace over HOIST.seconds, and is wound back up should
// the ship leave its berth; the lever follows the way it was thrown, the HOIST lamp blinks amber
// while the pod moves, and P2's latch lamps show LOCK while it hangs and OPEN once it has gone.
export function idle(t, own, drive = {}) {
  const hoist = own?.hoist;
  if (!hoist) return;
  const dt = hoist.last === null ? 0 : Math.min(0.1, Math.max(0, t - hoist.last));
  hoist.last = t;
  hoist.phase = drive.phase ?? 'docked';
  if (hoist.phase !== 'docked') hoist.target = 0;
  const toward = (from, to, step) => (to > from ? Math.min(to, from + step) : Math.max(to, from - step));
  hoist.run = toward(hoist.run, hoist.target, dt / HOIST.seconds);
  hoist.p = ease(hoist.run);
  hoist.lever = toward(hoist.lever, hoist.target, dt / 0.4);
  own.lever.rotation.x = -0.45 + 0.9 * ease(hoist.lever);
  const moving = hoist.run !== hoist.target;
  own.busy.material.color.set(moving && Math.sin(t * Math.PI * 3) > 0 ? PAL.amber : '#3A2A10');
  const out = hoist.run > 0.02;
  own.latch.lock.material.color.set(out ? '#0E2A16' : PAL.green);
  own.latch.open.material.color.set(out ? PAL.red : '#3A0E0A');
}

// Nothing is added round the hull while boarding.
export function cockpit() {
  return {};
}
