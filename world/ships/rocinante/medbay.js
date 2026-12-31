// The medical bay, as the show has it (frames 39 and 43 of the reference board): modelled in Blender
// (blender/medbay.py, medbay.glb) and put into the room here. A hatch at its keel end with the
// ladder behind it, three treatment chairs down one side under their exam lamps and displays, and
// the scan display on the wall they face.
//
// What this file adds to the model is what moves, lights up or changes: the lamps that light the
// room, the scan as it runs on its display, and the hatch's leaves, which shut for the lift.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS       from plan.js
//   build({ zones, parts })  fills the medical bay's zone and returns what idle moves
//   controls                 the scan and the chair
//   idle(t, own, drive)      the scan's display put back to rest, and the lamps in battle
import { text } from '../../../storyboard/rig.js';
import { AREAS as ALL, DOORWAYS as WAYS, MEDBAY, inMedbay } from './plan.js';
import { hitBox, SCREEN as INK, LAMPS } from './kit.js';
import { read, deckModel, roomLamps, glassOf, livePane, shaft, callPanel } from './model.js';
import { redraw, ink } from './faces.js';
import { glowing, castOf, lit } from './cast.js';

export const AREAS = ALL.medbay;
export const DOORWAYS = WAYS.medbay;

const BYTES = await read(new URL('./medbay.glb', import.meta.url));

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

// The lamps that light the room, at the model's own fittings: the strips across the ceiling, the
// uprights at the arches, the exam lamps over the chairs and the light behind the hatch; those by the
// ceiling and the chairs' wall stand a little out from it, so the light falls on the pads.
const ROOM_LAMPS = [
  { at: [-0.4, 1.75, 0.75], color: '#A8D9E4', power: 2.8, reach: 5 },
  { at: [0, 1.75, 3.4], color: '#A8D9E4', power: 1.6, reach: 5 },
  { at: [0.75, 1.8, 5.75], color: '#CDE8EA', power: 4.2, reach: 5 },
  { at: [-1.5, 1.35, 1.7], color: '#B5E2E6', power: 2.5, reach: 3.4 },
  { at: [-1.35, 1.2, 4.1], color: '#B5E2E6', power: 3.9, reach: 3.6 },
  { at: [1.75, 1.3, 2.35], color: '#B5E2E6', power: 0.7, reach: 3 },
  { at: [1.75, 1.3, 4.85], color: '#B5E2E6', power: 0.8, reach: 3 },
  { at: [1.35, 1.8, 1.25], color: '#D6E8FA', power: 1.9, reach: 2.4 },
  { at: [1.45, 1.95, 3.45], color: '#D6E8FA', power: 1.0, reach: 2.2 },
  { at: [0, 2.0, -0.7], color: '#A9E3EC', power: 2.2, reach: 2.4 },
];
const EXAM = [7, 8];                                // the exam lamps, which stay white at battle stations
const BATTLE = /^lamp(Strip|Well)/;
// The chairs' pads are plain grey vinyl with a shine to it, without the brushed metal their picture is of,
// the shells they lie in show little of it, and the deck's plate is as pale as its picture.
const PAINT = { seat: { color: '#7F8F91', finish: [0.32, 0.05], bare: true }, pearl: { relief: 0.25 }, ivory: { relief: 0.25 }, plate_map: { color: '#FFFFFF' } };

///////////////
// The scan
///////////////

// The scan display while a scan runs and once it is done: the patient's outline with the line going
// down it and back, and the vitals drawn as they are read. `along` is where the line is, from the
// feet (0) to the head (1); `read` how far the vitals are drawn.
function scanFace(pen, w, h, { along = -1, read = 0, done = false } = {}) {
  pen.fillStyle = '#0C1424';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#7A2348';
  pen.fillRect(w * 0.03, h * 0.89, w * 0.94, h * 0.018);
  for (let i = 0; i < 12; i += 1) {
    pen.fillStyle = '#5B8EB4';
    pen.fillRect(w * (0.04 + i * 0.078), h * 0.93, w * 0.05, h * 0.022);
  }
  const [cx, top, tall] = [w * 0.27, h * 0.1, h * 0.74];
  pen.strokeStyle = '#8EC4E4';
  pen.lineWidth = Math.max(2, h * 0.008);
  pen.lineJoin = 'round';
  pen.beginPath();
  pen.ellipse(cx, top + tall * 0.08, tall * 0.055, tall * 0.075, 0, 0, Math.PI * 2);
  for (const side of [-1, 1]) {
    [[0.03, 0.155], [0.13, 0.19], [0.17, 0.33], [0.2, 0.55], [0.165, 0.56], [0.115, 0.36], [0.095, 0.52], [0.105, 0.76], [0.08, 0.99], [0.03, 0.99], [0.015, 0.6]].map(([x, y]) => [cx + side * x * tall, top + y * tall]).forEach((at, i, run) => {
      const [x, y] = run[i + 1] ?? at;                // each point bends the line on its way to the middle of the next stretch
      if (i) pen.quadraticCurveTo(...at, (at[0] + x) / 2, (at[1] + y) / 2);
      else pen.moveTo(...at);
    });
  }
  pen.stroke();
  if (along >= 0) {
    const y = top + tall * (1 - along);
    pen.fillStyle = 'rgba(95, 211, 232, 0.22)';
    pen.fillRect(w * 0.06, y - h * 0.035, w * 0.42, h * 0.07);
    pen.fillStyle = INK.cyan;
    pen.fillRect(w * 0.06, y - h * 0.004, w * 0.42, h * 0.008);
  }
  [['HR', '64'], ['BP', '118/76'], ['SPO2', '98']].forEach(([label, value], i) => {
    const y = h * (0.2 + i * 0.17);
    text(pen, label, w * 0.54, y, { font: ink(h, 0.05, 700), color: INK.dim, base: 'middle', track: '1px' });
    if (read > 0.15 + i * 0.2) text(pen, value, w * 0.96, y, { font: ink(h, 0.06, 700), color: INK.caption, align: 'right', base: 'middle' });
    pen.strokeStyle = '#5B8EB4';
    pen.lineWidth = Math.max(1.5, h * 0.005);
    pen.beginPath();
    const steps = 40;
    for (let k = 0; k <= steps * read; k += 1) {
      const beat = k % 10 === 5 ? -1.6 : k % 10 === 6 ? 0.8 : 0;
      pen[k ? 'lineTo' : 'moveTo'](w * (0.54 + 0.42 * (k / steps)), y + h * (0.075 + 0.02 * (i === 0 ? beat : Math.sin(k * (0.7 + i * 0.3)))));
    }
    pen.stroke();
  });
  text(pen, done ? 'NO TRAUMA' : 'SCANNING', w * 0.54, h * 0.79, { font: ink(h, 0.075, 700), color: done ? LAMPS.green : INK.amber, base: 'middle', track: '2px' });
}

// The scan running, at p of it: the display wakes, the line goes from the feet to the head and back,
// the vitals draw as they are read, and it settles on what it found.
function scan(p, own) {
  const s = own?.scan;
  if (!s) return;
  const done = p >= 0.95;
  const along = done ? -1 : ease(0.05, 0.5, p) - ease(0.5, 0.95, p);
  const read = ease(0.15, 0.9, p);
  const key = `${done}${Math.round(along * 40)}${Math.round(read * 20)}`;
  s.face.visible = true;
  if (key !== s.key) {
    s.key = key;
    redraw(s.face, (pen, w, h) => scanFace(pen, w, h, { along, read, done }));
  }
  s.doneAt = p >= 1 ? own.now : null;
}

///////////////
// Building
///////////////

export function build({ zones, parts }) {
  const zone = zones.medbay;
  const model = deckModel(zone, BYTES, { at: MEDBAY.at, gain: { lampStrip: 1.5 }, paint: PAINT, mirror: 2 });
  const { root, nodes, materials } = model;
  const own = {
    model, now: 0, burnAt: null,
    lights: roomLamps(zone, MEDBAY.at, ROOM_LAMPS),
    glows: glowing(materials, BATTLE),
  };
  parts.spine.lights.medbay = own.lights;           // spine.js's idle gives them the ship's cast with every other deck's
  shaft(root, MEDBAY.overhead, 2.5, 3.4);

  // The scan display: the model's own drawing at rest, and over it the scan while one runs.
  const glass = glassOf(nodes.screen_scan);
  const face = livePane(root, glass, (pen, w, h) => scanFace(pen, w, h), { off: 0.006, ppm: 900 });
  face.visible = false;
  own.scan = { face, key: '', doneAt: null };
  hitBox(zone, 'roci-autodoc-display', 0.12, 0.5, 0.8, ...inMedbay(glass.point(0.5, 0.5)));
  const [x, y, z] = MEDBAY.chair.eye;
  own.chair = hitBox(zone, 'roci-autodoc-bed', 1.7, 1.0, 0.74, x - 0.46, y - 0.77, z);

  // The hatch: its leaves shut while the lift takes the owner, and the ladder behind it, up and down.
  parts.spine.lifts.medbay = [[nodes.door_left, 1], [nodes.door_right, -1]].map(([leaf, side]) => {
    Object.assign(leaf.userData, { rest: 0, side, travel: 0.46 });
    return leaf;
  });
  callPanel(root, [0.585, 1.22, 0.075]);
  hitBox(zone, 'roci-lift-medbay', 0.16, 0.34, 0.1, ...inMedbay([0.585, 1.22, 0.1]));
  hitBox(zone, 'roci-ladder-up-medbay', 0.6, 1.1, 0.14, ...inMedbay([0.12, 1.72, -0.5]));
  hitBox(zone, 'roci-ladder-down-medbay', 0.6, 1.0, 0.14, ...inMedbay([0.12, 0.6, -0.5]));
  return own;
}

///////////////
// Controls and every frame
///////////////

export const controls = [
  {
    id: 'medbay-autodoc',
    part: 'roci-autodoc-display',
    kind: 'screen',
    label: 'Autodoc: run a scan',
    seconds: 4,
    move: scan,
  },
  {
    id: 'medbay-bed',
    part: 'roci-autodoc-bed',
    kind: 'seat',
    act: 'sit',
    label: 'Autodoc chair: lie back',
    seat: { eye: MEDBAY.chair.eye, look: MEDBAY.chair.look, stand: MEDBAY.chair.stand },
  },
];

// The scan's display goes back to rest a while after a scan; the chair is put out of the pointer's
// reach while it is lain in; and the strips go amber as the drive spools and red at battle stations.
export function idle(t, own, drive = {}) {
  if (!own?.scan) return;
  own.now = t;
  const s = own.scan;
  if (s.doneAt !== null && t - s.doneAt > 12) {
    s.doneAt = null;
    s.key = '';
    s.face.visible = false;
  }
  own.chair.visible = !(drive.seated && drive.zone === 'medbay');
  lit(own, castOf(t, own, drive), (i) => EXAM.includes(i));
}
