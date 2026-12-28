// The flight deck's helm: what the Rocinante is flown from. The Tachi has no windows: the sloping
// dorsal face of the nose is a wall of displays, its armoured plate clad in padded panels and set
// with screens in deep bezels (the wide main screen, one either side and a strip over them), each
// carrying the hull cameras' picture of whatever lies outside under the ship's own marks (the
// reticle, the vector, the heading and range scales, each camera's caption, and in orbit a bracket
// on the planet); the dash under them broken into a centre console and a pod either side, keys lit
// on their tops, a kick plate under them, with the forward telescope's display in the middle of its
// hood, the nav display to port, the drive's status to starboard, and the G readout and the juice
// lamp on the console's lip; and Alex's crash couch leaning back 35 degrees on its gimbal, its arm
// screens round his face, the control sticks on its arms and the throttle beside its left hand.
// The co-pilot's couch, the cockpit's other consoles and its dressing are cockpit.js's.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     none: the cockpit's area is cockpit.js's
//   build({ zones })       builds into zones.cockpit and returns what idle moves
//   controls               the pilot's couch (the helm), the throttle (take her out) and the nav
//                          display (plot the course home)
//   idle(t, own, drive)    the throttle and the couch through the burn, the G readout and the juice
//                          lamp, the displays, and the pilot's couch put out of reach of the pointer
//                          while it is sat in
import { THREE, basic, sign, text } from '../../../storyboard/rig.js';
import { roundedBox } from '../../../storyboard/shipkit.js';
import { surfaces, lamps, bin, block, cube, rod, mesh, meshes, unit, hitBox, crashCouch, buckle, screenFrame, bars, stencil, FACE, SCREEN as INK, LAMPS } from './kit.js';
import { DECKS, CEILING, ORIGIN, GROW, LAYOUT, HELM, PANES, wall } from './plan.js';
import { RINGS } from './hull.js';
import { SECONDS as BURN, stage } from './burn.js';

export const AREAS = [];
export const DOORWAYS = [];

const PI = Math.PI;
const FLOOR = DECKS.cockpit;
const TOP = CEILING.cockpit;
const D = LAYOUT.dash;
const P = LAYOUT.pilot;
const clamp = (v) => Math.min(1, Math.max(0, v));
const HUD = 'rgba(95, 211, 232, 0.85)';
const HUD_DIM = 'rgba(95, 211, 232, 0.45)';
const AMBER = new THREE.Color(LAMPS.amber);
const DARK = new THREE.Color('#2A1A08');

// The face of the slope in the room: its half width (the dorsal face between the chamfers) and how
// far out it lies at height y; and the ways along it, up it and out of it.
const face = (y) => {
  const w = wall(y);
  return { half: w.hw - w.c, z: w.zf };
};
const onFace = (x, y, out = 0) => [x, y + out * OUT[1], face(y).z + out * OUT[2]];
const SLOPE_K = (face(FLOOR).z - face(TOP).z) / (TOP - FLOOR);
const ALONG = unit([0, 1, -SLOPE_K]);               // up the slope
const OUT = unit([0, SLOPE_K, 1]);                  // out through it

// The screens, each kept inside the dorsal face with a bezel's width to spare at its outer edge.
function fitted([x0, x1, y0, y1]) {
  const room = Math.min(face(y0).half, face(y1).half) - 0.14;
  return [Math.max(x0, -room), Math.min(x1, room), y0, y1];
}
const SCREENS = [fitted(PANES.main), ...PANES.sides.map(fitted), fitted(PANES.slit)];
const CAPTIONS = SCREENS.map(([x0, x1], i) => (i === 0 ? 'FWD CAM 1' : i === SCREENS.length - 1 ? 'DORSAL CAM 4' : x0 + x1 < 0 ? 'PORT CAM 2' : 'STBD CAM 3'));

// Where the planet lies on the main screen in orbit, as fractions across and up it, and how big
// its bracket is: where the ship's nose is held over it as she coasts.
const BRACKET = { at: [0.5, 0.3], size: 0.22 };

// The heights at which the face bends, from the floor to the ceiling.
const BENDS = [FLOOR, ...RINGS.map(([y]) => (y - ORIGIN[1]) * GROW).filter((y) => y > FLOOR + 0.02 && y < TOP - 0.02), TOP];

///////////////
// Display faces
///////////////

// Corner brackets round a picture, `m` in from its edges.
function corners(pen, w, h, m, l) {
  for (const [x, y, dx, dy] of [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]]) {
    pen.beginPath();
    pen.moveTo(x, y + dy * l);
    pen.lineTo(x, y);
    pen.lineTo(x + dx * l, y);
    pen.stroke();
  }
}

// What the ship draws over a camera's picture: its corner marks, its caption, a scale of bearings
// along its foot; and on the main screen the reticle, the pitch ladder, the vector, the heading tape
// over it and the range scale down its right side. The rest is left clear for the picture.
function hudFace(caption, main) {
  return (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    pen.strokeStyle = HUD;
    pen.lineWidth = Math.max(2, h * 0.006);
    corners(pen, w, h, h * 0.035, h * 0.09);
    pen.fillStyle = 'rgba(4, 8, 12, 0.6)';
    pen.fillRect(h * 0.05, h - h * 0.13, w * 0.26, h * 0.075);
    text(pen, caption, h * 0.065, h - h * 0.09, { font: `600 ${Math.round(h * 0.045)}px ${FACE}`, color: INK.caption, base: 'middle', track: '3px' });
    text(pen, 'LIVE', h * 0.065 + w * 0.2, h - h * 0.09, { font: `700 ${Math.round(h * 0.04)}px ${FACE}`, color: LAMPS.green, base: 'middle', track: '2px' });
    pen.strokeStyle = HUD_DIM;
    for (let i = 0; i <= 24; i += 1) {
      const x = w * (0.35 + i * 0.0125);
      pen.beginPath();
      pen.moveTo(x, h * 0.955);
      pen.lineTo(x, h * (i % 6 === 0 ? 0.92 : 0.94));
      pen.stroke();
    }
    if (!main) return;
    const [cx, cy] = [w / 2, h / 2];
    const r = h * 0.07;
    pen.strokeStyle = HUD;
    pen.lineWidth = Math.max(2, h * 0.007);
    for (let k = 0; k < 4; k += 1) {
      pen.beginPath();
      pen.arc(cx, cy, r, (k * PI) / 2 + 0.25, ((k + 1) * PI) / 2 - 0.25);
      pen.stroke();
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      pen.beginPath();
      pen.moveTo(cx + dx * r * 1.3, cy + dy * r * 1.3);
      pen.lineTo(cx + dx * r * 2.1, cy + dy * r * 2.1);
      pen.stroke();
    }
    // The pitch ladder, either side of the reticle.
    pen.strokeStyle = HUD_DIM;
    for (const k of [-2, -1, 1, 2]) {
      const y = cy + k * h * 0.17;
      for (const side of [-1, 1]) {
        pen.beginPath();
        pen.moveTo(cx + side * w * 0.09, y);
        pen.lineTo(cx + side * w * 0.17, y);
        pen.lineTo(cx + side * w * 0.17, y + (k < 0 ? 1 : -1) * h * 0.02);
        pen.stroke();
      }
      text(pen, `${Math.abs(k) * 10}`, cx + w * 0.185, y, { font: `600 ${Math.round(h * 0.035)}px ${FACE}`, color: INK.dim, base: 'middle' });
    }
    // The vector: where the ship is going, a ring with wings.
    const [vx, vy] = [cx + w * 0.06, cy + h * 0.09];
    pen.strokeStyle = 'rgba(255, 177, 59, 0.9)';
    pen.beginPath();
    pen.arc(vx, vy, h * 0.022, 0, PI * 2);
    pen.moveTo(vx - h * 0.065, vy);
    pen.lineTo(vx - h * 0.022, vy);
    pen.moveTo(vx + h * 0.022, vy);
    pen.lineTo(vx + h * 0.065, vy);
    pen.moveTo(vx, vy - h * 0.022);
    pen.lineTo(vx, vy - h * 0.05);
    pen.stroke();
    // The heading tape across the top, the range scale down the right.
    pen.strokeStyle = HUD;
    pen.lineWidth = Math.max(2, h * 0.005);
    for (let i = 0; i <= 20; i += 1) {
      const x = w * (0.3 + i * 0.02);
      pen.beginPath();
      pen.moveTo(x, h * 0.07);
      pen.lineTo(x, h * (i % 5 === 0 ? 0.115 : 0.095));
      pen.stroke();
      if (i % 5 === 0) text(pen, `${String((350 + i * 2) % 360).padStart(3, '0')}`, x, h * 0.145, { font: `600 ${Math.round(h * 0.032)}px ${FACE}`, color: INK.dim, align: 'center', base: 'middle' });
    }
    pen.fillStyle = HUD;
    pen.beginPath();
    pen.moveTo(cx, h * 0.12);
    pen.lineTo(cx - h * 0.015, h * 0.165);
    pen.lineTo(cx + h * 0.015, h * 0.165);
    pen.fill();
    for (let i = 0; i <= 12; i += 1) {
      const y = h * (0.25 + i * 0.04);
      pen.beginPath();
      pen.moveTo(w * 0.94, y);
      pen.lineTo(w * (i % 4 === 0 ? 0.915 : 0.928), y);
      pen.stroke();
      if (i % 4 === 0) text(pen, `${(12 - i) * 250}`, w * 0.905, y, { font: `600 ${Math.round(h * 0.032)}px ${FACE}`, color: INK.dim, align: 'right', base: 'middle' });
    }
    text(pen, 'RNG KM', w * 0.94, h * 0.21, { font: `600 ${Math.round(h * 0.032)}px ${FACE}`, color: INK.caption, align: 'right', base: 'middle', track: '2px' });
    text(pen, 'MCRN  TAC-NAV', h * 0.065, h * 0.09, { font: `600 ${Math.round(h * 0.04)}px ${FACE}`, color: INK.caption, base: 'middle', track: '3px' });
  };
}

// The bracket put on the planet in orbit, with its label.
function bracketFace(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(255, 177, 59, 0.95)';
  pen.lineWidth = Math.max(3, h * 0.02);
  corners(pen, w, h * 0.82, h * 0.03, h * 0.16);
  text(pen, 'BODY  ·  ORBIT LOCKED', w * 0.03, h * 0.92, { font: `700 ${Math.round(h * 0.075)}px ${FACE}`, color: LAMPS.amber, base: 'middle', track: '2px' });
}

// The scope's picture on the berth, where the telescope sees only the dock's wall: the ship in her
// clamps from over the berth, and the clearance to lift.
function berthFace(pen, w, h) {
  pen.fillStyle = '#05090D';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#123540';
  pen.lineWidth = 1;
  for (let x = 0; x <= w; x += w / 12) {
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.lineTo(x, h);
    pen.stroke();
  }
  pen.strokeStyle = INK.amber;
  pen.lineWidth = 3;
  pen.strokeRect(w * 0.44, h * 0.3, w * 0.12, h * 0.5);
  pen.strokeStyle = INK.cyan;
  pen.beginPath();
  pen.moveTo(w * 0.5, h * 0.28);
  pen.lineTo(w * 0.5, h * 0.12);
  pen.stroke();
  text(pen, 'BERTHED', w * 0.05, h * 0.2, { font: `600 ${Math.round(h * 0.1)}px ${FACE}`, color: INK.amber, base: 'middle', track: '3px' });
  text(pen, 'LIFT CLEAR', w * 0.95, h * 0.2, { font: `600 ${Math.round(h * 0.08)}px ${FACE}`, color: LAMPS.green, align: 'right', base: 'middle', track: '2px' });
}

function telescope(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.strokeStyle = INK.rule;
  pen.lineWidth = 3;
  pen.strokeRect(4, 4, w - 8, h - 8);
  text(pen, 'FWD SCOPE', 14, 24, { font: `600 18px ${FACE}`, color: INK.caption, track: '3px' });
}
function navFace(pen, w, h, lit = 0) {
  screenFrame(pen, w, h, 'NAV');
  pen.strokeStyle = INK.cyan;
  pen.lineWidth = 2;
  pen.beginPath();
  pen.arc(w * 0.5, h * 0.6, h * 0.26, 0, PI * 2);
  pen.stroke();
  pen.beginPath();
  pen.moveTo(w * 0.18, h * 0.86);
  pen.quadraticCurveTo(w * 0.4, h * 0.2, w * 0.5 + h * 0.26, h * 0.6);
  pen.stroke();
  text(pen, lit > 0 ? 'COURSE: HOME' : 'COURSE: —', w * 0.06, h * 0.3, { font: `600 ${Math.round(h * 0.08)}px ${FACE}`, color: lit > 0 ? INK.amber : INK.dim, base: 'middle', track: '2px' });
}
function driveFace(pen, w, h) {
  screenFrame(pen, w, h, 'DRIVE');
  bars(pen, w * 0.08, h * 0.3, w * 0.84, h * 0.6, [0.82, 0.64, 0.95, 0.4], INK.cyan);
}

// The G readout on the console's lip: the thrust the crew are under, in gravities.
function gFace(g) {
  return (pen, w, h) => {
    pen.fillStyle = INK.glass;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = INK.rule;
    pen.lineWidth = 2;
    pen.strokeRect(2, 2, w - 4, h - 4);
    text(pen, 'THRUST', w * 0.05, h * 0.5, { font: `600 ${Math.round(h * 0.34)}px ${FACE}`, color: INK.dim, base: 'middle', track: '2px' });
    text(pen, `${g.toFixed(1)} G`, w * 0.62, h * 0.52, { font: `700 ${Math.round(h * 0.6)}px ${FACE}`, color: g >= 3 ? LAMPS.amber : INK.caption, align: 'right', base: 'middle', track: '2px' });
    text(pen, 'JUICE', w * 0.7, h * 0.5, { font: `600 ${Math.round(h * 0.34)}px ${FACE}`, color: INK.dim, base: 'middle', track: '2px' });
  };
}

// An arm screen on a couch: the pilot's flight readouts.
function armFace(side) {
  return (pen, w, h) => {
    screenFrame(pen, w, h, side < 0 ? 'ATTITUDE' : 'REACTION MASS');
    if (side < 0) {
      pen.strokeStyle = INK.cyan;
      pen.lineWidth = 2;
      pen.beginPath();
      pen.arc(w * 0.5, h * 0.6, h * 0.24, 0, PI * 2);
      pen.moveTo(w * 0.5 - h * 0.3, h * 0.6);
      pen.lineTo(w * 0.5 + h * 0.3, h * 0.6);
      pen.stroke();
    } else bars(pen, w * 0.08, h * 0.32, w * 0.84, h * 0.56, [0.88, 0.71, 0.93], INK.cyan);
  };
}

///////////////
// Building
///////////////

export function build({ zones }) {
  const zone = zones.cockpit;
  const mats = surfaces();
  const live = lamps();
  const bins = { lining: bin(), rib: bin(), dark: bin(), black: bin(), steel: bin(), trim: bin(), orange: bin(), yellow: bin(), strip: bin(), amber: bin(), cyan: bin(), green: bin(), stencil: bin() };

  // The display wall: the dorsal face from the floor to the ceiling, padded, the screens cut out
  // of it.
  const outline = [...BENDS.map((y) => [-face(y).half, y]), ...BENDS.slice().reverse().map((y) => [face(y).half, y])];
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const [x0, x1, y0, y1] of SCREENS) shape.holes.push(new THREE.Path([[x0, y0], [x0, y1], [x1, y1], [x1, y0]].map(([x, y]) => new THREE.Vector2(x, y))));
  const flat = new THREE.ShapeGeometry(shape);
  const p = flat.attributes.position;
  const index = flat.index.array;
  for (let i = 0; i < index.length; i += 3) {
    const tri = [index[i], index[i + 1], index[i + 2]].map((k) => onFace(p.getX(k), p.getY(k)));
    for (const k of [0, 2, 1]) {
      bins.lining.position.push(...tri[k]);
      bins.lining.normal.push(...OUT.map((v) => -v));
      bins.lining.uv.push(tri[k][0], tri[k][1] - FLOOR);
    }
  }
  flat.dispose();

  // Each screen in its deep bezel, standing off the wall, bolted at its corners; the picture on it
  // (the hull cameras', drawn by the world) and the ship's marks over that.
  const pictures = { position: [], normal: [], uv: [] };
  const signs = [];
  SCREENS.forEach(([x0, x1, y0, y1], i) => {
    const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
    const long = (y1 - y0) / ALONG[1];
    const wide = x1 - x0;
    const mid = onFace(cx, cy);
    const at = (dx, dv, dw) => [0, 1, 2].map((d) => mid[d] + dx * [1, 0, 0][d] + dv * ALONG[d] + dw * OUT[d]);
    const axes = [[1, 0, 0], ALONG, OUT];
    for (const side of [-1, 1]) {
      block(bins.dark, at(side * (wide / 2 + 0.045), 0, -0.04), axes, [0.045, long / 2 + 0.09, 0.06]);
      block(bins.dark, at(0, side * (long / 2 + 0.045), -0.04), axes, [wide / 2, 0.045, 0.06]);
      block(bins.rib, at(side * (wide / 2 + 0.11), 0, -0.01), axes, [0.02, long / 2 + 0.13, 0.04]);
      block(bins.rib, at(0, side * (long / 2 + 0.11), -0.01), axes, [wide / 2 + 0.13, 0.02, 0.04]);
    }
    for (const sx of [-1, 1]) for (const sv of [-1, 1]) block(bins.steel, at(sx * (wide / 2 + 0.045), sv * (long / 2 + 0.045), -0.105), axes, [0.014, 0.014, 0.008]);
    block(bins.green, at(wide / 2 - 0.05, -long / 2 - 0.045, -0.102), axes, [0.02, 0.008, 0.004]);
    const c = [at(-wide / 2, -long / 2, -0.03), at(wide / 2, -long / 2, -0.03), at(wide / 2, long / 2, -0.03), at(-wide / 2, long / 2, -0.03)];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      pictures.position.push(...c[k]);
      pictures.normal.push(...OUT.map((v) => -v));
    }
    pictures.uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
    const holder = new THREE.Group();
    holder.position.set(...at(0, 0, -0.045));
    zone.add(holder);
    holder.lookAt(...at(0, 0, -1));
    signs.push(sign(holder, wide, long, hudFace(CAPTIONS[i], i === 0), { ppm: i === 0 ? 300 : 260, transparent: true, fog: false }));
    if (i === 0) {
      const size = BRACKET.size * long;
      const bracket = sign(holder, size * 1.4, size, bracketFace, { x: (BRACKET.at[0] - 0.5) * wide, y: (BRACKET.at[1] - 0.5) * long, z: 0.004, ppm: 300, transparent: true, fog: false });
      bracket.visible = false;
      signs.bracket = bracket;
    }
  });
  const screens = mesh(zone, pictures, basic('#101418'), 'roci-window');
  screens.userData.outside = 'window';

  // The dash under the screens: a centre console, a pod either side a little lower, and a kick
  // plate set back under them with a stripe over it; keys lit along their tops, vents in the pods'
  // faces, and a stencil on the console.
  const back = face(FLOOR + 0.8).z - 0.02;
  const pods = [
    { x: [-0.5, 0.5], high: 0.8, front: D.z[0] },
    { x: [D.x[0], -0.58], high: 0.7, front: D.z[0] + 0.1 },
    { x: [0.58, D.x[1]], high: 0.7, front: D.z[0] + 0.1 },
  ];
  for (const { x: [x0, x1], high, front } of pods) {
    const [cx, w] = [(x0 + x1) / 2, x1 - x0];
    cube(bins.dark, w, high - 0.12, back - front, cx, FLOOR + 0.12 + (high - 0.12) / 2, (front + back) / 2);
    cube(bins.rib, w + 0.04, 0.04, back - front + 0.04, cx, FLOOR + high + 0.02, (front + back) / 2);
    cube(bins.black, w - 0.06, 0.12, back - front - 0.06, cx, FLOOR + 0.06, (front + back) / 2 + 0.03);
    cube(bins.orange, w, 0.025, 0.012, cx, FLOOR + 0.135, front - 0.006);
    cube(bins.rib, w, 0.035, 0.015, cx, FLOOR + high - 0.02, front - 0.007);
    for (let k = 0; k < Math.floor(w / 0.09); k += 1) {
      const x = x0 + 0.06 + k * 0.09;
      const lit = [bins.amber, bins.cyan, bins.green, bins.black, bins.black][Math.floor(((k * 7 + Math.round(cx * 10)) % 5 + 5) % 5)];
      cube(lit, 0.05, 0.015, 0.035, x, FLOOR + high + 0.045, front + 0.06);
      cube(bins.black, 0.05, 0.015, 0.035, x, FLOOR + high + 0.045, front + 0.12);
    }
    if (high < 0.75) for (let k = 0; k < 5; k += 1) cube(bins.black, w - 0.2, 0.012, 0.01, cx, FLOOR + 0.25 + k * 0.05, front - 0.006);
  }
  stencil(bins.stencil, 3, [0, FLOOR + 0.42, D.z[0] - 0.002], [0, 0, -1], [0, 1, 0], 0.6);

  // The hood over the console, leaning back toward the couch, with its three displays.
  const tilt = 0.55;
  const panel = new THREE.Group();
  panel.position.set(0, FLOOR + 1.02, D.z[0] + 0.3);
  panel.rotation.set(-tilt, PI, 0, 'YXZ');
  zone.add(panel);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.46, 0.06), mats.dark);
  hood.position.z = -0.02;
  panel.add(hood);
  const scope = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.38), basic('#101418'));
  scope.name = 'roci-scope';
  scope.position.z = 0.012;
  scope.userData.outside = 'screen';
  panel.add(scope);
  sign(panel, 0.66, 0.38, telescope, { z: 0.016, ppm: 400, transparent: true, fog: false });
  const berthed = sign(panel, 0.62, 0.3, berthFace, { y: -0.02, z: 0.014, ppm: 400, fog: false });
  const nav = sign(panel, 0.62, 0.36, (pen, w, h) => navFace(pen, w, h, 0), { x: 0.76, z: 0.012, ppm: 400, fog: false });
  nav.name = 'roci-nav-face';
  sign(panel, 0.62, 0.36, driveFace, { x: -0.76, z: 0.012, ppm: 400, fog: false });
  hitBox(panel, 'roci-nav-cockpit', 0.66, 0.4, 0.12, 0.76, 0, 0.04);

  // The G readout and the juice lamp on the console's lip, leaning back toward the couch.
  const lip = new THREE.Group();
  lip.position.set(0, FLOOR + 0.86, D.z[0] + 0.02);
  lip.rotation.set(-0.9, PI, 0, 'YXZ');
  zone.add(lip);
  const gauge = sign(lip, 0.5, 0.09, gFace(0), { z: 0.005, ppm: 600, fog: false });
  const juice = new THREE.Mesh(new THREE.CircleGeometry(0.017, 24), basic('#2A1A08', { fog: false }));
  juice.position.set(0.21, 0, 0.007);
  lip.add(juice);
  cube(bins.dark, 0.54, 0.05, 0.13, 0, FLOOR + 0.83, D.z[0] + 0.05);

  // Alex's couch, its arm screens round his face; its sticks on posts either side, and the
  // throttle by its left hand.
  const couch = crashCouch(zone, mats, {
    at: [P.at[0], FLOOR, P.at[1]],
    recline: P.recline,
    bins,
    live,
    screens: (arm, side) => sign(arm, 0.32, 0.21, armFace(side), { z: 0.0, ppm: 300, fog: false }),
  });
  for (const side of [-1, 1]) {
    const x = P.at[0] + side * 0.48;
    rod(bins.rib, [x, FLOOR, P.at[1] + 0.35], [x, FLOOR + 0.78, P.at[1] + 0.35], 0.03, 6);
    cube(bins.dark, 0.12, 0.06, 0.18, x, FLOOR + 0.8, P.at[1] + 0.35);
    rod(bins.black, [x, FLOOR + 0.82, P.at[1] + 0.38], [x, FLOOR + 0.98, P.at[1] + 0.4], 0.022, 6);
    cube(bins.black, 0.05, 0.05, 0.05, x, FLOOR + 1.0, P.at[1] + 0.4);
  }
  const pivot = new THREE.Group();
  pivot.position.set(P.at[0] - 0.62, FLOOR + 0.78, P.at[1] + 0.15);
  zone.add(pivot);
  cube(bins.dark, 0.16, 0.78, 0.3, P.at[0] - 0.62, FLOOR + 0.39, P.at[1] + 0.15);
  const handle = new THREE.Mesh(roundedBox(0.05, 0.24, 0.05, 0.016), mats.steel);
  handle.position.y = 0.12;
  pivot.add(handle);
  // The red band round the middle of the lever's round grip (cockpit.js), its edges eased.
  const band = [[0.038, -0.025], [0.0437, -0.021], [0.0437, 0.021], [0.038, 0.025]];
  const grip = new THREE.Mesh(new THREE.LatheGeometry(band.map(([r, y]) => new THREE.Vector2(r, y)), 24), mats.trim);
  grip.rotation.z = PI / 2;
  grip.position.y = 0.246;
  pivot.add(grip);
  pivot.rotation.x = -0.5;
  hitBox(zone, 'roci-throttle', 0.3, 0.5, 0.4, P.at[0] - 0.62, FLOOR + 0.9, P.at[1] + 0.15);
  // The couch's handle to point at, round its seat and back, out of reach of the pointer while it
  // is sat in (idle), so the controls round it can be.
  const box = hitBox(zone, 'roci-pilot', 0.9, 1.0, 1.1, P.at[0], FLOOR + 0.6, P.at[1] + 0.15);

  meshes(zone, bins, { ...mats, strip: live.strip, amber: live.amber, cyan: live.cyan, green: live.green }, 'cockpit-helm');
  return { couch, pivot, nav, gauge, juice, signs, box, berthed, g: 0, navLit: 0, sat: false, satAt: -Infinity, homeCount: null, now: 0, burnAt: null };
}

// Redraw the nav display, lit (the course home plotted) or not.
function drawNav(own, lit) {
  const map = own.nav?.material?.map;
  if (!map?.image?.getContext) return;
  navFace(map.image.getContext('2d'), map.image.width, map.image.height, lit);
  map.needsUpdate = true;
}

// Redraw the G readout at g gravities.
function drawG(own, g) {
  const map = own.gauge?.material?.map;
  if (!map?.image?.getContext) return;
  gFace(g)(map.image.getContext('2d'), map.image.width, map.image.height);
  map.needsUpdate = true;
}

export const controls = [
  {
    id: 'cockpit-pilot',
    part: 'roci-pilot',
    kind: 'seat',
    act: 'sit',
    label: "Pilot's couch: take the helm",
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: HELM.stand },
    move: (p, own) => {
      if (!own) return;
      own.sat = true;
      own.satAt = own.now;
    },
  },
  {
    id: 'cockpit-burn',
    part: 'roci-throttle',
    kind: 'lever',
    act: 'depart',
    label: 'Throttle: light the drive and burn',
    seconds: 0.6,
    move: (p, own) => {
      if (own?.pivot) own.pivot.rotation.x = -0.5 + 0.9 * Math.sin((PI / 2) * p);
    },
  },
  {
    id: 'cockpit-nav',
    part: 'roci-nav-cockpit',
    kind: 'screen',
    act: 'home',
    label: 'Nav: plot the course home',
    seconds: 0.4,
    move: (p, own) => {
      if (own && p >= 1 && !own.navLit) {
        own.navLit = 1;
        drawNav(own, 1);
      }
    },
  },
];

// Every frame: the throttle follows the drive, the couch's straps come across as it spools, and in
// the burn the couch shudders on its gimbal under each kick and the push; the pad squashes under
// the thrust; the G readout shows it and the juice lamp fires while it is hard. The planet's
// bracket is up in orbit. The pilot's couch is put out of the pointer's reach while it is sat in.
export function idle(t, own, drive = {}) {
  if (!own?.couch) return;
  own.now = t;
  const phase = drive.phase ?? 'docked';
  if (phase === 'jump' && own.burnAt === null) own.burnAt = t;
  if (phase !== 'jump') own.burnAt = null;
  const p = own.burnAt === null ? 0 : clamp((t - own.burnAt) / BURN);
  const now = phase === 'jump' ? stage(p) : { push: 0, kick: 0, spool: 0, flip: 0 };
  const flying = phase === 'lift' || phase === 'jump' || phase === 'orbit';
  buckle(own.couch, flying ? 1 : 0);
  const shudder = (0.02 * now.kick + 0.006 * now.push) * Math.sin(t * 41) + 0.004 * now.push * Math.sin(t * 67);
  own.couch.cradle.rotation.x = -0.08 * now.push - 0.06 * now.kick + shudder;
  own.couch.root.position.x = P.at[0] + 0.5 * shudder;
  own.couch.pad.scale.y = 1 - 0.35 * now.push;
  const hard = now.push > 0.2;
  own.couch.juice.visible = hard ? Math.floor(t * 4) % 2 === 0 : true;
  own.juice.material.color.copy(hard && Math.floor(t * 4) % 2 === 0 ? AMBER : DARK);
  const g = phase === 'jump' ? Math.round((0.3 * now.spool + 7 * now.push + 2 * now.kick) * 10) / 10 : phase === 'lift' || phase === 'land' ? 1.2 : phase === 'orbit' || phase === 'drop' ? 0 : 1;
  if (g !== own.g) {
    own.g = g;
    drawG(own, g);
  }
  if (own.signs?.bracket) own.signs.bracket.visible = phase === 'orbit';
  if (own.berthed) own.berthed.visible = phase === 'docked';
  if (phase === 'jump' || phase === 'lift') own.pivot.rotation.x = -0.5 + 0.9 * Math.max(now.push, phase === 'lift' ? 0.4 : 0);
  if (phase === 'docked' && own.navLit) {
    own.navLit = 0;
    drawNav(own, 0);
  }
  if (own.sat && !drive.seated && t - own.satAt > 0.8) own.sat = false;
  if (own.box) own.box.visible = !(own.sat && drive.seated);
}
