// Ops, as the show has it (frames 23 to 30 of the reference board): modelled in Blender
// (blender/ops.py, ops.glb) and put into the room here. A grated aisle between two lit strips, a
// hatch well with its rail at either end, two crash couches a side under their stations, the plot
// table, and the steel ladder up the middle to the gantry of the deck above.
//
// What this file adds to the model is what moves, lights up or is written on: the lamps that light
// the room; the live faces of the point defence and nav stations; the plot on its table with the
// orbits over it; and the lift behind door 36-A. Door 36-D is shut for good.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS       from plan.js
//   build({ zones, parts })  fills the ops zone and returns what idle moves
//   controls                 the couches, the stations, the plot, the ladders and the doors
//   idle(t, own, drive)      the plot, the stations, and the lamps in battle
import { THREE, basic, sign, std, text } from '../../../storyboard/rig.js';
import { AREAS as ALL, DOORWAYS as WAYS, DECKS, OPS, inOps } from './plan.js';
import { surfaces, lamps, bin, quad, pipe, mesh, meshes, hitBox, hash, screenFrame, SCREEN as INK, LAMPS } from './kit.js';
import { read, deckModel, roomLamps, spill, spillLight, glassOf, pane, livePane, blank } from './model.js';
import { frame, holder, redraw, ink, rings, readout, fittedText, hullCameras } from './faces.js';
import { glowing, castOf, lit } from './cast.js';
import { hullSheet, HULL_PICTURES } from './cockpit.js';

export const AREAS = ALL.ops;
export const DOORWAYS = WAYS.ops;

const BYTES = await read(new URL('./ops.glb', import.meta.url));
const MAPS = { panel_map: ['ops-panel', 1.0], plate_map: ['ops-plate', 0.32] };  // blender/<name>-color.jpg and -normal.jpg, and the metres a tile covers

const PI = Math.PI;
const TAU = PI * 2;
const PLOT_SIZE = [0.84, 0.46];                     // the table's screen, as the model has it
const GREEN = new THREE.Color(LAMPS.green);
const AMBER = new THREE.Color(LAMPS.amber);
const clamp = (v) => Math.min(1, Math.max(0, v));

// The lamps that light the room, at the model's own fittings: the frosted panels at either end, the
// stations' light bars, the strips along the floor, the lens panels and the deck above. Ten, the
// most the engine draws at once.
const both = (x, y, z, rest) => [{ at: [x, y, z], ...rest }, { at: [-x, y, z], ...rest }];
const ROOM_LAMPS = [
  ...both(1.10, 1.55, 1.9, { color: '#C6E6F0', power: 4.8, reach: 5 }),
  ...both(1.20, 1.50, 9.6, { color: '#C6E6F0', power: 4.2, reach: 5 }),
  ...both(2.75, 1.95, 6.1, { color: '#CDEAF0', power: 7.0, reach: 4.4 }),
  ...both(1.25, 0.40, 5.0, { color: '#30A6D2', power: 5.4, reach: 6.5 }),
  { at: [0, 1.9, 3.2], color: '#34A2CE', power: 4.4, reach: 6 },
  { at: [0, 4.0, 5.7], color: '#2E9ED0', power: 9.5, reach: 11 },
];
// Up on the gantry the first two, the entry's, are under the deck: there they burn as the lamp in the
// head of the cockpit's hatch and the spots over the two stations.
const ALOFT = [
  { at: [0, 4.75, 11.0], color: '#D6F0FA', power: 3.0, reach: 3.4 },
  { at: [0.13, 4.7, 8.9], color: '#A9D8EA', power: 4.0, reach: 4.2 },
];
const FROSTED = 4;                                  // the first of them, the frosted panels', which stay white at battle stations
const LADDER = 8;                                   // the one before the companion ladder, whose steel is grey-pink at battle stations, not red (frame 29)
const ROSE = new THREE.Color('#D49AB4');
// The lamps that turn red at battle stations; the frosted panels and the spots stay as they are.
const BATTLE = /^lamp(Strip|Lens|Edge|Rim|Arch|Well)/;
// The frosted glass is a cold white, which the file has nearer grey; the walls' frames are darker than
// the file has them, the grating underfoot paler, and the couches' pads pale enough to show their seams.
const PAINT = {
  panel_map: { color: '#282F35' }, panel_map_light: { color: '#525E64' }, grate: { color: '#B0B8B0' }, plate_map: { color: '#3A4448' },
  doorEntry: { color: '#B4D8E6' }, lampFrost: { color: '#D2F6FB' }, lampFrostMid: { color: '#C6F0F8' }, lampFrostDim: { color: '#BCEBF6' },
  lampStrip: { color: '#6CF6FF' }, rubber: { color: '#2B3339', finish: [0.5, 0.08] },
};
// The panels whose light dies away toward their edges, as the model has it on their corners.
const FALLOFF = /^lamp(Frost|Lens)/;
const GAIN = { lampFrost: 0.9, lampFrostMid: 0.9, lampFrostDim: 0.9, lampLens: 1.1, lampLensHot: 1.1, lampLensLow: 1.1 };

///////////////
// Live faces
///////////////

function navFace(pen, w, h, lit = 0) {
  screenFrame(pen, w, h, 'NAV  ·  BURN PLOT');
  pen.strokeStyle = INK.cyan;
  pen.lineWidth = Math.max(2, h * 0.012);
  pen.beginPath();
  pen.arc(w * 0.68, h * 0.6, h * 0.24, 0, TAU);
  pen.stroke();
  pen.strokeStyle = lit > 0 ? INK.amber : '#2C6874';
  pen.beginPath();
  pen.moveTo(w * 0.36, h * 0.86);
  pen.quadraticCurveTo(w * 0.5, h * 0.24, w * 0.68 + h * 0.24, h * 0.6);
  pen.stroke();
  text(pen, lit > 0 ? 'COURSE: HOME' : 'COURSE: —', w * 0.05, h * 0.36, { font: ink(h, 0.085), color: lit > 0 ? INK.amber : INK.dim, base: 'middle', track: '2px' });
  text(pen, lit > 0 ? 'FLIP AT MIDPOINT' : 'NO BURN PLOTTED', w * 0.05, h * 0.52, { font: ink(h, 0.07), color: INK.dim, base: 'middle', track: '2px' });
}

// The hull's six point-defence cannons, by where they sit: the nose pair, the pair amidships, the
// pair aft, as [side, height up the hull].
const TURRETS = [[-1, 0.84], [1, 0.84], [-1, 0.52], [1, 0.52], [-1, 0.2], [1, 0.2]];
const fired = (i, count) => 260 + Math.round(hash(i * 7 + count * 3) * 820);

// The PDC panel: the hull with its six turrets, each turret's glyph with its sweeping arc and its
// round counter, and the status line, by how far through a run it is (`p`, 0 or 1 at rest).
function pdcFace(pen, w, h, { p = 1, count = 0, flight = false } = {}) {
  const running = p > 0 && p < 1;
  const status = !running ? (flight ? 'PDC 1-6 READY' : 'STANDBY') : p < 0.12 ? 'STANDBY' : p < 0.4 ? 'TRACKING' : p < 0.88 ? 'ACTIVE' : 'STANDBY';
  const hot = status === 'ACTIVE' ? '#FF5A3C' : status === 'TRACKING' ? INK.amber : LAMPS.green;
  screenFrame(pen, w, h, 'POINT DEFENCE');
  pen.fillStyle = '#AB537E';
  pen.fillRect(w * 0.055, h * 0.215, w * 0.885, h * 0.011);
  // The hull, nose up.
  const [sx, sy, sw, sh] = [w * 0.06, h * 0.24, w * 0.14, h * 0.66];
  pen.strokeStyle = '#3D7C88';
  pen.lineWidth = 2;
  pen.beginPath();
  pen.moveTo(sx + sw * 0.25, sy + sh);
  pen.lineTo(sx, sy + sh * 0.85);
  pen.lineTo(sx, sy + sh * 0.18);
  pen.lineTo(sx + sw * 0.5, sy);
  pen.lineTo(sx + sw, sy + sh * 0.1);
  pen.lineTo(sx + sw, sy + sh * 0.85);
  pen.lineTo(sx + sw * 0.75, sy + sh);
  pen.closePath();
  pen.stroke();
  TURRETS.forEach(([side, up], i) => {
    pen.fillStyle = running && status !== 'STANDBY' ? hot : '#5FD3E8';
    pen.fillRect(sx + sw * (side < 0 ? -0.08 : 1.0) - w * 0.006, sy + sh * (1 - up) - h * 0.02, w * 0.024, h * 0.04);
    text(pen, `${i + 1}`, sx + sw * (side < 0 ? -0.3 : 1.22), sy + sh * (1 - up), { font: ink(h, 0.06), color: INK.dim, align: 'center', base: 'middle' });
  });
  // The six glyphs, in two rows of three.
  const k = clamp((p - 0.4) / 0.48);
  for (let i = 0; i < 6; i += 1) {
    const cx = w * (0.37 + (i % 3) * 0.22);
    const cy = h * (0.4 + Math.floor(i / 3) * 0.25);
    const r = h * 0.085;
    pen.strokeStyle = '#1F5662';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.arc(cx, cy, r, 0, TAU);
    pen.stroke();
    const swing = running ? Math.sin((p * 7 + i * 0.37) * PI) * 1.1 : 0;
    const a = -PI / 2 + (TURRETS[i][0] < 0 ? -0.5 : 0.5) + swing;
    pen.fillStyle = running ? hot : '#2C6874';
    pen.globalAlpha = 0.7;
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.arc(cx, cy, r, a - 0.35, a + 0.35);
    pen.closePath();
    pen.fill();
    pen.globalAlpha = 1;
    const rounds = Math.max(0, 4800 - Math.round(fired(i, count) * (running ? k : count > 0 ? 1 : 0)));
    text(pen, `${i + 1}`, cx - r * 1.5, cy - r * 0.6, { font: ink(h, 0.06, 700), color: INK.caption, align: 'center', base: 'middle' });
    text(pen, rounds.toLocaleString('en-GB'), cx, cy + r * 1.45, { font: ink(h, 0.062), color: INK.caption, align: 'center', base: 'middle', track: '1px' });
  }
  pen.fillStyle = '#0F2229';
  pen.fillRect(w * 0.28, h * 0.86, w * 0.68, h * 0.08);
  text(pen, status, w * 0.3, h * 0.9, { font: ink(h, 0.07, 700), color: hot, base: 'middle', track: '3px' });
}

// What is drawn over the plot's picture: its corner marks, its caption and its range ticks. The
// middle stays clear for the picture.
function plotMarks(pen, w, h, flight = false) {
  pen.clearRect(0, 0, w, h);
  const wash = pen.createLinearGradient(0, 0, w, h);
  wash.addColorStop(0, flight ? 'rgba(5,19,38,0.82)' : 'rgba(5,19,38,0.36)');
  wash.addColorStop(0.65, flight ? 'rgba(15,38,63,0.59)' : 'rgba(15,38,63,0.12)');
  wash.addColorStop(1, flight ? 'rgba(8,19,35,0.72)' : 'rgba(8,19,35,0.29)');
  pen.fillStyle = wash;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(95, 211, 232, 0.85)';
  pen.lineWidth = Math.max(2, h * 0.012);
  const m = h * 0.05;
  const l = h * 0.12;
  for (const [x, y, dx, dy] of [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]]) {
    pen.beginPath();
    pen.moveTo(x, y + dy * l);
    pen.lineTo(x, y);
    pen.lineTo(x + dx * l, y);
    pen.stroke();
  }
  pen.fillStyle = 'rgba(4, 8, 12, 0.7)';
  pen.fillRect(w * 0.06, h * 0.06, w * 0.4, h * 0.09);
  fittedText(pen, 'TACTICAL PLOT / FWD SCOPE', w * 0.075, h * 0.105, w * 0.37, h * 0.060);
  pen.lineWidth = Math.max(1.2, h * 0.006);
  for (const [cx, cy, rx, ry, turn, color] of [
    [0.52, 0.58, 0.31, 0.23, -0.15, 'rgba(108,218,248,0.83)'],
    [0.56, 0.48, 0.26, 0.31, 0.40, 'rgba(156,145,250,0.74)'],
    [0.60, 0.55, 0.16, 0.14, 0.25, 'rgba(107,211,235,0.73)'],
  ]) {
    pen.strokeStyle = color;
    pen.beginPath();
    pen.ellipse(w * cx, h * cy, w * rx, h * ry, turn, 0, TAU);
    pen.stroke();
  }
  for (const [x, y, color] of [[0.68, 0.43, '#DDF9FF'], [0.78, 0.64, '#B2AFFF'], [0.45, 0.65, '#91D9F0']]) {
    pen.fillStyle = color;
    pen.fillRect(w * x - 2, h * y - 2, 4, 4);
  }
  pen.strokeStyle = 'rgba(135,221,245,0.66)';
  for (let i = 0; i <= 10; i += 1) {
    const x = w * (0.25 + i * 0.05);
    pen.beginPath();
    pen.moveTo(x, h * 0.93);
    pen.lineTo(x, h * (i % 5 === 0 ? 0.88 : 0.905));
    pen.stroke();
  }
}

// The plot's picture while the ship is on her berth, where the telescope sees only the dock's
// wall: the berth from over it, the ship in her clamps, the dock's traffic round her.
function berthFace(pen, w, h) {
  pen.fillStyle = '#05090D';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#123540';
  pen.lineWidth = 1;
  for (let x = 0; x <= w; x += w / 16) {
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.lineTo(x, h);
    pen.stroke();
  }
  for (let y = 0; y <= h; y += h / 9) {
    pen.beginPath();
    pen.moveTo(0, y);
    pen.lineTo(w, y);
    pen.stroke();
  }
  const [cx, cy] = [w * 0.5, h * 0.55];
  rings(pen, cx, cy, h * 0.34, [[0.4, 0.75, INK.amber], [2.0, 0.55, '#E8F4F7'], [3.6, 0.85, '#E8F4F7'], [5.0, 0.4, LAMPS.green]]);
  pen.strokeStyle = INK.amber;
  pen.lineWidth = Math.max(2, h * 0.008);
  pen.strokeRect(cx - h * 0.06, cy - h * 0.12, h * 0.12, h * 0.24);
  pen.fillStyle = 'rgba(4, 8, 12, 0.75)';
  pen.fillRect(w * 0.05, h * 0.2, w * 0.3, h * 0.42);
  text(pen, 'BERTHED', w * 0.07, h * 0.26, { font: ink(h, 0.06), color: INK.amber, base: 'middle', track: '3px' });
  readout(pen, w * 0.07, h * 0.36, w * 0.24, h, [['CLAMPS', 'ON'], ['UMBILICAL', 'LIVE', LAMPS.green], ['TRAFFIC', '4'], ['REACTOR', 'IDLE']], 0.05);
}

// The nav's plot drawn narrow, to stand beside the hull cameras on one glass.
const navNarrow = (lit) => (pen, w, h) => {
  pen.save();
  pen.scale(0.66, 1);
  navFace(pen, w / 0.66, h, lit);
  pen.restore();
};

///////////////
// Building
///////////////

// The plot on the table's glass: the picture its telescope takes, what is drawn over it, the berth
// in its place while she is docked, and the orbits standing in the air over the table.
function buildPlot(zone, own) {
  const [pw, ph] = PLOT_SIZE;
  const top = holder(zone, frame(OPS.plot, PI, -PI / 2));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), basic('#101418'));
  screen.name = 'roci-plot-screen';
  screen.userData.outside = 'screen';
  screen.position.z = 0.003;
  top.add(screen);
  own.berth = sign(top, pw, ph, berthFace, { z: 0.005, ppm: 560, fog: false });
  own.plotMarks = sign(top, pw, ph, plotMarks, { z: 0.007, ppm: 560, transparent: true, fog: false });
  own.plotInFlight = false;
  const sweep = new THREE.Mesh(new THREE.PlaneGeometry(0.006, ph - 0.04), basic(LAMPS.cyan, { opacity: 0.24, additive: true, fog: false }));
  sweep.position.z = 0.009;
  top.add(sweep);
  own.sweep = sweep;
  hitBox(top, 'roci-plot', 1.2, 0.7, 0.14, 0, 0, 0);

  const [x, y, z] = OPS.plot;
  const projection = new THREE.Group();
  projection.name = 'roci-plot-projection';
  projection.position.set(x, y + 0.5, z);
  zone.add(projection);
  const orbits = bin();
  for (const [rx, ry, yaw] of [[0.52, 0.40, -0.24], [0.38, 0.30, 0.40], [0.24, 0.19, -0.38]]) {
    pipe(orbits, Array.from({ length: 73 }, (_, i) => {
      const a = i * TAU / 72;
      return [rx * Math.cos(a) * Math.cos(yaw), ry * Math.sin(a), rx * Math.cos(a) * Math.sin(yaw)];
    }), 0.002, 3);
  }
  mesh(projection, orbits, basic('#3D62F0', { fog: false, opacity: 0.55, additive: true }));
  const bodies = new THREE.SphereGeometry(1, 28, 16);
  for (const [dx, dy, dz, size, color] of [[0.04, 0.02, 0, 0.06, '#8793B6'], [-0.30, 0.18, 0.105, 0.025, '#95CAA9'], [0.29, -0.19, 0.13, 0.017, '#CFB063']]) {
    const material = std(color, { emissive: color, ei: 0.16, rough: 0.95, flat: false });
    material.transparent = true;
    material.opacity = 0.63;
    material.depthWrite = false;
    const planet = new THREE.Mesh(bodies, material);
    planet.scale.setScalar(size);
    planet.position.set(dx, dy, dz);
    projection.add(planet);
  }
  own.projection = projection;
}

// What a door opens on: a box a little wider than the doorway, seen from inside only, from its
// mouth at z to its back wall, with a lit strip down each back corner. Corners in the model.
function recess(bins, [x0, x1], [y0, y1], mouth, back) {
  const at = (...corners) => corners.map((corner) => inOps(corner));
  const way = Math.sign(back - mouth);
  quad(bins.dark, at([x0, y0, back], [x1, y0, back], [x1, y1, back], [x0, y1, back]), [0, 0, -way]);
  quad(bins.bulkhead, at([x0, y0, mouth], [x0, y0, back], [x0, y1, back], [x0, y1, mouth]), [1, 0, 0]);
  quad(bins.bulkhead, at([x1, y0, mouth], [x1, y0, back], [x1, y1, back], [x1, y1, mouth]), [-1, 0, 0]);
  quad(bins.dark, at([x0, y0, mouth], [x1, y0, mouth], [x1, y0, back], [x0, y0, back]), [0, 1, 0]);
  quad(bins.dark, at([x0, y1, mouth], [x1, y1, mouth], [x1, y1, back], [x0, y1, back]), [0, -1, 0]);
  for (const [a, b] of [[x0 + 0.03, x0 + 0.08], [x1 - 0.08, x1 - 0.03]]) {
    quad(bins.strip, at([a, y0 + 0.1, back - way * 0.01], [b, y0 + 0.1, back - way * 0.01], [b, y1 - 0.1, back - way * 0.01], [a, y1 - 0.1, back - way * 0.01]), [0, 0, -way]);
  }
}

export function build({ zones, parts }) {
  const zone = zones.ops;
  const mats = surfaces();
  const model = deckModel(zone, BYTES, { at: OPS.at, maps: MAPS, falloff: FALLOFF, gain: GAIN, paint: PAINT, mirror: 1.8 });
  const { nodes, materials } = model;
  const own = {
    model, couches: {}, sat: null, satAt: -Infinity, now: 0, burnAt: null, navLit: 0,
    pdc: { p: 1, count: 0, flight: false, running: false },
    lights: roomLamps(zone, OPS.at, ROOM_LAMPS),
    glows: glowing(materials, BATTLE),
  };
  // The strips' light on the grating inside them and on the side decks.
  const beside = spillLight('#1CB0DC', 0.4);
  for (const side of [-1, 1]) {
    spill(model.root, beside, [side * 1.55, side * 1.0], 0.012, [0.03, 11.08]);
    spill(model.root, beside, [side * 1.62, side * 2.1], 0.105, [3.0, 8.4]);
  }
  own.glows.push({ material: beside, rest: beside.color.clone() });
  parts.spine.lights.ops = own.lights;              // spine.js's idle gives them the ship's cast with every other deck's

  // The couches, each with the display on its arm, and a box to point at.
  for (const { id, node, side, z } of OPS.couches) {
    const couch = nodes[node];
    couch.add(nodes[node.replace('couch', 'screen_couch')]);
    const box = hitBox(zone, `roci-couch-${id}`, 1.2, 1.2, 0.7, ...inOps([side * 2.4, 0.75, z]));
    own.couches[id] = { couch, box, pivot: [side * 2.45, 0.15, z] };
  }

  // The stations with a live face: point defence over the gunner's couch, and beside it nav on the
  // left of its glass and the hull cameras on the right. The two to port keep the model's. On the
  // berth the hull cameras' pictures are the colour ones on the cockpit's displays, away from it live.
  const guns = glassOf(nodes.screen_a3);
  blank(nodes.screen_a3);
  own.pdcFace = livePane(model.root, guns, (pen, w, h) => pdcFace(pen, w, h), { off: 0.010 });
  own.pdcLamp = pane(model.root, guns, basic(LAMPS.green, { fog: false }), { v0: 0.985, v1: 1.0, off: 0.013 });
  own.pdcLamp.name = 'roci-pdc-lamp';
  const helm = glassOf(nodes.screen_a4);
  blank(nodes.screen_a4);
  own.nav = livePane(model.root, helm, navNarrow(0), { u1: 0.42, off: 0.010 });
  const [from, wide] = [0.43, 0.57];
  const cams = livePane(model.root, helm, hullCameras, { u0: from, off: 0.014, transparent: true, ppm: 640 });
  cams.name = 'roci-ops-hullcam';
  const stills = basic('#C8C8C8', { fog: false });
  stills.map = hullSheet();
  own.away = [];
  own.berthed = [];
  for (const [view, left, high, w, h] of [['landing', 0.049, 0.177, 0.75, 0.48], ['port', 0.056, 0.73, 0.27, 0.18], ['nadir', 0.354, 0.73, 0.27, 0.18], ['starboard', 0.652, 0.73, 0.27, 0.18]]) {
    const where = { u0: from + wide * left, u1: from + wide * (left + w), v0: 1 - high - h, v1: 1 - high, off: 0.011 };
    const picture = pane(model.root, helm, basic('#101C29', { fog: false }), where);
    picture.userData.outside = 'screen';
    picture.userData.view = view;
    picture.visible = false;
    own.away.push(picture);
    const still = pane(model.root, helm, stills, where);
    still.name = `roci-ops-still-${view}`;
    const { u: [u0, u1], v: [v0, v1] } = HULL_PICTURES[view];
    const { uv } = still.geometry.attributes;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i));
    own.berthed.push(still);
  }
  for (const [name, glass, u, across] of [['roci-pdc-panel', guns, 0.5, 1.0], ['roci-nav', helm, 0.5, 1.0]]) {
    hitBox(zone, name, 0.35, 0.62, across, ...inOps(glass.point(u, 0.5)));
  }

  buildPlot(zone, own);

  // Door 36-A's two leaves, on the lift.
  const bins = { dark: bin(), bulkhead: bin(), strip: bin() };
  recess(bins, [-0.82, 0.82], [0.10, 2.22], -0.03, -1.15);
  meshes(zone, bins, { ...mats, strip: lamps().strip }, 'ops-recess');
  const leaves = [[nodes.door_entry_l, 1], [nodes.door_entry_r, -1]].map(([leaf, side]) => {
    Object.assign(leaf.userData, { rest: 0, side, travel: 0.74 });
    return leaf;
  });
  parts.spine.lifts.ops = leaves;                   // slid by the lift's own control (spine.js)
  hitBox(zone, 'roci-lift-ops', 1.6, 2.1, 0.12, ...inOps([0, 1.15, 0.04]));

  // The ladders' handles: the companion ladder, the entry well, and up on the gantry its head and
  // the cockpit's hatch with the four rungs up to its sill.
  hitBox(zone, 'roci-ladder-up-ops', 0.8, 2.2, 0.5, ...inOps([0, 1.25, 5.35]));
  const [wellX, wellZ] = OPS.well.at;
  hitBox(zone, 'roci-ladder-down-ops', 1.0, 0.6, 1.6, ...inOps([wellX, 0.25, wellZ]));
  hitBox(zone, 'roci-ladder-down-gantry', 0.8, 0.9, 0.4, ...inOps([0, 3.35, 6.35]));
  hitBox(zone, 'roci-ladder-up-gantry', 1.0, 2.0, 0.28, ...inOps([0, 3.97, 11.55]));
  return own;
}

///////////////
// Controls
///////////////

const sitIn = (key) => (p, own) => {
  if (!own) return;
  own.sat = key;
  own.satAt = own.now;
};

export const controls = [
  ...OPS.couches.map(({ id, control, label, seat }) => ({
    id: control,
    part: `roci-couch-${id}`,
    kind: 'seat',
    act: 'sit',
    label,
    seconds: 0.6,
    seat,
    move: sitIn(id),
  })),
  {
    id: 'ops-pdc',
    part: 'roci-pdc-panel',
    kind: 'screen',
    label: 'PDC panel: run the point defence',
    seconds: 4,
    move: (p, own, state = {}) => {
      if (!own?.pdc) return;
      own.pdc.p = p;
      own.pdc.count = state.count ?? own.pdc.count;
      own.pdc.running = p < 1;
      redraw(own.pdcFace, (pen, w, h) => pdcFace(pen, w, h, own.pdc));
      own.pdcLamp?.material.color.copy(state.on ? AMBER : GREEN);
    },
  },
  { id: 'ops-plot', part: 'roci-plot', kind: 'screen', act: 'sessions', label: 'Plot table: every session' },
  {
    id: 'ops-home',
    part: 'roci-nav',
    kind: 'screen',
    act: 'home',
    label: 'Nav: plot the burn home',
    seconds: 0.4,
    move: (p, own) => {
      if (own && p >= 1 && !own.navLit) {
        own.navLit = 1;
        redraw(own.nav, navNarrow(1));
      }
    },
  },
  { id: 'ops-up', part: 'roci-ladder-up-ops', kind: 'ladder', act: 'go', label: 'Ladder: climb up to the gantry', to: OPS.climb.up },
  { id: 'gantry-down', part: 'roci-ladder-down-gantry', kind: 'ladder', act: 'go', label: 'Ladder: climb down to ops', to: OPS.climb.down },
  { id: 'gantry-up', part: 'roci-ladder-up-gantry', kind: 'ladder', act: 'go', label: 'Forward hatch: up to the cockpit', to: OPS.climb.cockpit },
];

///////////////
// Every frame
///////////////

// The couches shudder on their mounts under the drive, and the one the owner lies in is put out of
// the pointer's reach. The strips, the lenses and the deck above go amber as the drive spools and
// red at battle stations, and the room's lamps with them. The plot's sweep goes round, the table
// shows the berth while she is docked, and the stations what the ship is doing.
export function idle(t, own, drive = {}) {
  if (!own?.couches) return;
  own.now = t;
  const aloft = !!drive.feet && drive.feet.y > (DECKS.ops + DECKS.gantry) / 2;
  if (aloft !== own.aloft) {
    own.aloft = aloft;
    ALOFT.forEach((up, i) => {
      const [light, { at, color, power, reach }] = [own.lights[i], aloft ? up : ROOM_LAMPS[i]];
      light.position.set(...inOps(at));
      light.distance = reach;
      light.userData.rest.set(color);
      light.userData.power = power;
    });
  }
  const cast = castOf(t, own, drive);
  const { phase, shudder } = cast;
  if (own.sat && !drive.seated && t - own.satAt > 0.8) own.sat = null;
  for (const [key, { couch, box, pivot: [x, y] }] of Object.entries(own.couches)) {
    const [c, s] = [Math.cos(shudder), Math.sin(shudder)];
    couch.rotation.z = shudder;
    couch.position.set(x - (x * c - y * s), y - (x * s + y * c), 0);
    box.visible = !(drive.seated && own.sat === key);
  }
  lit(own, cast, (i) => i < FROSTED);
  if (cast.battle) own.lights[LADDER].color.copy(ROSE);
  own.sweep.position.x = (PLOT_SIZE[0] / 2 - 0.03) * (1 - 2 * ((t / 3.5) % 1));
  own.berth.visible = phase === 'docked';
  const away = (drive.outside ?? 'hangar') !== 'hangar';
  for (const picture of own.away) picture.visible = away;
  for (const still of own.berthed) still.visible = !away;
  own.projection.visible = phase !== 'lift' && phase !== 'land';
  own.projection.rotation.y = 0.16 * Math.sin(t * 0.28);
  const flight = phase !== 'docked';
  if (own.plotInFlight !== flight) {
    own.plotInFlight = flight;
    redraw(own.plotMarks, (pen, w, h) => plotMarks(pen, w, h, flight));
  }
  if (!own.pdc.running && own.pdc.flight !== flight) {
    own.pdc.flight = flight;
    redraw(own.pdcFace, (pen, w, h) => pdcFace(pen, w, h, own.pdc));
  }
  if (phase === 'docked' && own.navLit) {
    own.navLit = 0;
    redraw(own.nav, navNarrow(0));
  }
}
