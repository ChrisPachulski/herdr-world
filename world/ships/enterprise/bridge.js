// The bridge, on deck 1 under the dome (plan.js, LAYOUT.bridge), as the 1966 series built its set:
// a round room with the main viewer in its forward wall, the captain's chair on its low dais in
// the middle of the sunken well, the helm and navigation console before it, the red railing round
// the well with a step down on either side at the front and one aft at the turbolift, and the
// stations round the walls: a black console top crowded with small jewel buttons, rocker switches
// and slider slots; over it a black instrument panel with three screens and rows of lit plates;
// over that a large display canted down toward the well; and the station's name. The turbolift
// doors are aft; turbolift.js builds the car behind them.
//
// The main viewer shows what lies ahead of the ship (a mesh named as a screen): the hangar while
// docked, warp in flight, the planet in orbit. The sessions show on a panel laid over its right
// side while docked and in orbit, and each station's middle screen reads them its own way:
// communications who needs the owner, science the context each has used, engineering who is
// working, damage control who is blocked or unsure, and so on. A row of lit keys in the helm, one
// for each session in the colour of its state, opens that session. When no space is berthed with
// the ship they all say how to start one. When a session of the space needs the owner the bridge
// goes to red alert: the lights turn red and pulse, the alert lamps beside the viewer flash, and a
// strip across the foot of the viewer names who needs the owner.
//
// Every station does something: the helm takes off, navigation flies home, communications lists
// the sessions and its earpiece writes a reply, science looks outside, weapons fires the phasers on
// the viewer, environmental steps the lights, security sounds a red alert drill (in light only),
// engineering runs its power bars up, sensors sweeps, and damage control runs down the ship's
// sections. A tribble is somewhere on the bridge, somewhere else each time it is found.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the areas of the floor plan it builds and the doorways into them
//   build({ zones, mats, parts })   builds into zones[<zone>] and returns what idle moves
//   controls               the controls in it
//   idle(t, own, drive, all)        every frame aboard
//
// The bridge's own coordinates are the room's (plan.js): nose toward +z, port toward +x. A bearing
// is measured round the bridge's middle as atan2(x, z): 0 toward the viewer, +PI/2 to port.
import { THREE, std, basic, canvasTex, text, fitFont, wrap } from '../../../storyboard/rig.js';
import { LAYOUT } from './plan.js';
import { factor, SECONDS as WARP_SECONDS } from './warp.js';
import { STATE, WORD, FACE, EMPTY, ranked, found, findable, hitBox, recall, keep } from './kit.js';

const TAU = Math.PI * 2;
const [CX, CY, CZ] = LAYOUT.bridge.at;                 // the bridge's middle, on the floor of the outer ring
const WALL = LAYOUT.bridge.r;                          // the round wall
const WELL = CY - 0.4;                                 // the floor of the well round the captain's chair
const TREAD = CY - 0.2;                                // the step between the well and the outer ring
const RISER = 3.5;                                     // where the outer ring's floor ends at the well
const RAIL = 3.68;                                     // the railing round the well
const OPEN = [0.55, 0.83];                             // bearings of the step down on either side, port; starboard is the same negated
const AFT = [Math.PI - 0.16, Math.PI + 0.16];          // bearings of the step down aft, from the turbolift to the chair
const GAP = 0.18;                                      // half the bearing the railing leaves open aft
const FRONT = 5.6;                                     // the forward wall with the main viewer, ahead of the middle
const CHORD = Math.sqrt(WALL * WALL - FRONT * FRONT);  // half the forward wall's width
const FORE = 1.7;                                      // half the width of the well where it runs forward to the viewer
const CEILING = CY + 3.1;
const SHAFT_Z = LAYOUT.lift.shaft[1];                  // the turbolift's shaft, aft
const DOOR = { half: 0.75, tall: 2.3, z: CZ - WALL };  // the turbolift doors in the aft wall
const SIDE = Math.asin(1.05 / WALL);                   // half the bearing the turbolift's alcove takes in the wall

// The captain's chair, on its dais in the well; the owner's eye when seated there, looking at
// the viewer; and the helm and navigation console before it.
const CHAIR = [CX, CZ - 0.25];
const DAIS = { r: 0.72, high: 0.12 };
const VIEWER = { wide: 3.4, tall: 1.91, y: CY + 1.62 };
const SEAT = {
  eye: [CX, WELL + DAIS.high + 1.2, CHAIR[1] + 0.05],
  look: [CX, VIEWER.y, CZ + FRONT],
  stand: [CX + 1.05, WELL, CHAIR[1] + 0.2],
};
const HELM = { z: CZ + 2.3, half: 1.2, deep: 0.62, back: 0.64, front: 0.78 };
const HOUSING = { half: 0.25, low: WELL + 0.6, top: WELL + 0.9, deep: 0.56 };  // the raised unit in the middle of the helm
const KEYS = 6;                                                                // the session keys in its face, two rows of three

// The stations round the wall, by bearing. Port runs from the viewer aft to the turbolift,
// starboard the same; Spock's science station is to the captain's right and aft, Uhura's
// communications behind it beside the turbolift, Scott's engineering to the left and aft.
// `reads` is how its middle screen reads the sessions; `sides` the graphics either side of it;
// `upper` what its large display shows.
const STATIONS = [
  { name: 'Weapons', a0: 0.62, a1: 1.15, reads: 'tally', sides: [1, 5], upper: 'target' },
  { name: 'Damage control', a0: 1.17, a1: 1.70, reads: 'trouble', sides: [4, 8], upper: 'ship' },
  { name: 'Engineering', a0: 1.72, a1: 2.25, stool: true, reads: 'working', sides: [0, 3], upper: 'power' },
  { name: 'Environmental', a0: 2.27, a1: Math.PI - SIDE - 0.02, reads: 'idle', sides: [6, 4], upper: 'decks' },
  { name: 'Communications', a0: -Math.PI + SIDE + 0.02, a1: -2.27, stool: true, reads: 'need', sides: [6, 3], upper: 'relays' },
  { name: 'Science', a0: -2.25, a1: -1.62, stool: true, hood: true, reads: 'ctx', sides: [7, 1], upper: 'planet' },
  { name: 'Sensors', a0: -1.60, a1: -1.12, reads: 'all', sides: [2, 5], upper: 'bands' },
  { name: 'Security', a0: -1.10, a1: -0.62, reads: 'done', sides: [8, 0], upper: 'grid' },
];
const CONSOLE = { r0: 5.42, r1: 6.0, low: 0.76, high: 0.92 };
const SCREEN = { r: WALL - 0.075, y0: CY + 1.22, y1: CY + 1.72 };
const PANEL = { r: WALL - 0.02, y0: CY + 1.06, y1: CY + 1.9 };         // the black instrument panel the screens are set in
const UPPER = { r: WALL - 0.22, y: CY + 2.33, tall: 0.6, cant: 0.3 };  // the large displays over it, canted down
const PLATE = { y: CY + 1.97, tall: 0.1 };                             // the station's name, between the two

// The colours of the set.
const PAINT = {
  floor: '#30333A',                                 // the dark grey carpet
  well: '#26282E',
  riser: '#16171A',
  wall: '#B9B4AA',                                  // the light bulkheads, washed by coloured light
  face: '#7D838A',                                  // the stations' grey fronts
  helm: '#5C6A58',                                  // the helm's grey-green body
  trim: '#545961',
  top: '#121316',                                   // the consoles' black tops
  rail: '#9C1C21',                                  // the red railing
  post: '#8A8F96',
  seat: '#151517',                                  // the black upholstery
  shell: '#8C9096',                                 // the captain's chair's grey shell and pedestal
  silver: '#A9AEB4',
  door: '#7C1F1B',                                  // the turbolift doors
  frame: '#1C1D21',
  ceiling: '#77746E',
};

// The lamps over the bridge, white, and the red they turn at red alert.
const LAMPS = [
  { at: [CX, CY + 1.9, CZ - 0.2], color: '#FFF1DE', power: 18, reach: 11 },
  { at: [CX + 4.4 * Math.sin(1.1), CY + 2.6, CZ + 4.4 * Math.cos(1.1)], color: '#E9F0FF', power: 18, reach: 8 },
  { at: [CX - 4.4 * Math.sin(1.1), CY + 2.6, CZ + 4.4 * Math.cos(1.1)], color: '#E9F0FF', power: 18, reach: 8 },
  { at: [CX + 4.4 * Math.sin(2.3), CY + 2.6, CZ + 4.4 * Math.cos(2.3)], color: '#FFE9F4', power: 18, reach: 8 },
  { at: [CX - 4.4 * Math.sin(2.3), CY + 2.6, CZ + 4.4 * Math.cos(2.3)], color: '#FFE9F4', power: 18, reach: 8 },
];
const ALERT = new THREE.Color('#FF2A1E');
const FILL = 0.7;                                   // the even light over everything, under the lamps
const DOME = '#CFC8B8';                             // how bright the dome's light shows
const LEVELS = [1, 0.62, 0.38, 1.3];                // the lamps' levels, stepped by environmental

// The jewel colours of the series' buttons.
const JEWELS = ['#E8392E', '#F5A02A', '#F7DC4A', '#4FCB6A', '#3D8CE6', '#F2F0E6', '#C24BD8'];

// A fixed scatter: the same number every time for the same i.
const hash = (i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const smooth = (p) => p * p * (3 - 2 * p);
const bump = (p) => Math.sin(Math.PI * Math.min(1, Math.max(0, p)));

// A point round the bridge's middle at a bearing and a distance.
const round = (bearing, r, y) => [CX + r * Math.sin(bearing), y, CZ + r * Math.cos(bearing)];
const midOf = (station) => (station.a0 + station.a1) / 2;
const slug = (name) => name.toLowerCase().replace(/ /g, '-');

///////////////
// The floor plan
///////////////

// Six round blocks in a ring round a point, leaving the point itself clear: a seat the feet go
// round, whose eye still lies over a floor of the plan.
const ringed = ([x, z], out, r) => [0, 1, 2, 3, 4, 5].map((k) => ({ at: [x + out * Math.sin((k * TAU) / 6), z + out * Math.cos((k * TAU) / 6)], r }));
const step = (a0, a1) => ({ kind: 'ring', at: [CX, CZ], r0: 3.0, r1: RISER - 0.05, a0, a1, y: TREAD });
const steps = [step(OPEN[0], OPEN[1]), step(-OPEN[1], -OPEN[0]), step(AFT[0], AFT[1])];
const landing = (a0, a1) => ({ kind: 'ring', at: [CX, CZ], r0: RISER - 0.05, r1: 3.9, a0, a1, y: CY });

export const AREAS = [
  {
    id: 'bridge',
    name: 'Bridge',
    zone: 'bridge',
    origin: LAYOUT.bridge.at,
    budget: 45000,
    lights: LAMPS.length,
    spawn: { at: [CX, CY, CZ - 5.0], facing: Math.PI },
    shapes: [
      // The well floor continues beside the steps. Each tread owns its own footprint.
      { kind: 'circle', at: [CX, CZ], r: RISER - 0.35, y: WELL, holes: steps },
      { kind: 'rect', at: [CX, CZ + FRONT / 2 - 0.15], half: [1.55, FRONT / 2 - 0.15], y: WELL },
      ...steps,
      landing(OPEN[0], OPEN[1]),
      landing(-OPEN[1], -OPEN[0]),
      landing(AFT[0], AFT[1]),
      { kind: 'ring', at: [CX, CZ], r0: 3.9, r1: CONSOLE.r0 - 0.12, a0: 0.47, a1: TAU - 0.47, y: CY },
      { kind: 'rect', at: [CX, CZ - 5.92], half: [DOOR.half, 0.72], y: CY },  // the full sill between the turbolift jambs
    ],
    blocks: [
      ...ringed(CHAIR, 0.5, 0.31),                                           // the captain's chair on its dais, round the spot the seated eye is over
      { at: [CX, HELM.z], half: [HELM.half + 0.05, HELM.deep / 2 + 0.06] },  // the helm and navigation console
      { at: [CX + 0.62, HELM.z - 0.72], r: 0.3 },                            // the helmsman's chair
      { at: [CX - 0.62, HELM.z - 0.72], r: 0.3 },                            // the navigator's chair
      ...STATIONS.filter((s) => s.stool).map((s) => {
        const [x, , z] = round(midOf(s), 4.85, CY);
        return { at: [x, z], r: 0.3 };
      }),
    ],
    anchors: {
      chair: { at: [SEAT.stand[0], WELL, SEAT.stand[2]], facing: Math.PI },
      viewer: { at: [CX, WELL, CZ + 4.2], facing: Math.PI },
      science: { at: round(-1.93, 4.3, CY), facing: Math.PI - 1.93 },
      turbolift: { at: [CX, CY, CZ - 5.4], facing: 0 },
    },
  },
];
export const DOORWAYS = [];

///////////////
// Shapes
///////////////

// Pieces of one material gathered and joined into one mesh at the end, to keep the draw calls few.
function gather() {
  const kept = new Map();
  return {
    add(material, geometry) {
      if (!kept.has(material)) kept.set(material, []);
      kept.get(material).push(geometry.index ? geometry.toNonIndexed() : geometry);
      return geometry;
    },
    into(parent) {
      for (const [material, pieces] of kept) {
        let count = 0;
        for (const piece of pieces) count += piece.attributes.position.count;
        const position = new Float32Array(count * 3);
        const uv = new Float32Array(count * 2);
        let at = 0;
        for (const piece of pieces) {
          position.set(piece.attributes.position.array, at * 3);
          if (piece.attributes.uv) uv.set(piece.attributes.uv.array, at * 2);
          at += piece.attributes.position.count;
          piece.dispose();
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
        geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        geometry.computeVertexNormals();
        const mesh = new THREE.Mesh(geometry, material);
        mesh.matrixAutoUpdate = false;
        parent.add(mesh);
      }
    },
  };
}

// A box, moved and turned into place, ready to gather.
function block(w, h, d, x, y, z, turn = 0, tilt = 0) {
  const geometry = new THREE.BoxGeometry(w, h, d);
  if (tilt) geometry.rotateX(tilt);
  if (turn) geometry.rotateY(turn);
  geometry.translate(x, y, z);
  return geometry;
}

// A cylinder standing on y, moved into place, ready to gather.
function drum(rTop, rBottom, h, x, y, z, segments = 16, open = false, a0 = 0, a = TAU) {
  const geometry = new THREE.CylinderGeometry(rTop, rBottom, h, segments, 1, open, a0, a);
  geometry.translate(x, y, z);
  return geometry;
}

// A cross-section swept round the bridge's middle: `profile` is [[r, y], ...] across the shape,
// swept from bearing a0 to a1 in `segments` steps. u runs along the sweep, v across the profile.
function sweep(profile, a0, a1, segments) {
  const along = [0];
  for (let j = 1; j < profile.length; j += 1) along.push(along[j - 1] + Math.hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]));
  const total = along[along.length - 1] || 1;
  const position = [];
  const uv = [];
  const point = (k, j) => {
    const a = a0 + ((a1 - a0) * k) / segments;
    const [r, y] = profile[j];
    position.push(CX + r * Math.sin(a), y, CZ + r * Math.cos(a));
    uv.push(k / segments, 1 - along[j] / total);
  };
  for (let k = 0; k < segments; k += 1) {
    for (let j = 0; j < profile.length - 1; j += 1) {
      point(k, j);
      point(k + 1, j);
      point(k + 1, j + 1);
      point(k, j);
      point(k + 1, j + 1);
      point(k, j + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geometry;
}

// A flat outline laid on the floor at height y, holes and all: `outline` and each hole are
// [[x, z], ...] in the room.
function flat(outline, holes, y) {
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([x, z]) => new THREE.Vector2(x, -z))));
  const geometry = new THREE.ShapeGeometry(shape, 24);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, y, 0);
  return geometry;
}

// The well's outline: round behind the chair, running forward to the viewer between straight sides.
function wellOutline(r) {
  const corner = Math.asin(FORE / r);
  const points = [[CX + FORE, CZ + FRONT - 0.02]];
  for (let k = 0; k <= 48; k += 1) points.push(round(corner + ((TAU - 2 * corner) * k) / 48, r, 0).filter((v, i) => i !== 1));
  points.push([CX - FORE, CZ + FRONT - 0.02]);
  return points;
}

///////////////
// Drawing
///////////////

const rgba = (hex, a) => {
  const c = new THREE.Color(hex);
  return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`;
};

// Shorten a line, a letter at a time, until it fits.
function clip(pen, words, room) {
  if (pen.measureText(words).width <= room) return words;
  let cut = words;
  while (cut.length > 1 && pen.measureText(`${cut}...`).width > room) cut = cut.slice(0, -1);
  return `${cut}...`;
}

// A name on at most two lines: wrapped at the words, the second line shortened if it runs over.
function twoLines(pen, words, room) {
  const lines = wrap(pen, words, room);
  if (lines.length <= 2) return lines.map((line) => clip(pen, line, room));
  return [clip(pen, lines[0], room), clip(pen, lines.slice(1).join(' '), room)];
}

const ctxWords = (entry) => (Number.isFinite(entry.ctx) ? `CTX ${Math.round(entry.ctx)}%` : 'CTX --');

// What each station's middle screen reads of the sessions: its heading, the sessions it lists,
// what it says when there are none, and the line under each name.
const READS = {
  all: { head: 'SESSIONS', pick: (list) => list, none: 'No sessions in this space' },
  need: { head: 'HAILING', pick: (list) => list.filter((entry) => entry.status === 'blocked'), none: 'No one is hailing' },
  working: { head: 'POWER IN USE', pick: (list) => list.filter((entry) => entry.status === 'working'), none: 'Nothing is working' },
  trouble: { head: 'DAMAGE REPORT', pick: (list) => list.filter((entry) => entry.status === 'blocked' || entry.status === 'unknown'), none: 'All sections sound' },
  done: { head: 'CLEARED', pick: (list) => list.filter((entry) => entry.status === 'done'), none: 'Nothing finished yet' },
  idle: { head: 'STANDING BY', pick: (list) => list.filter((entry) => entry.status === 'idle'), none: 'No one standing by' },
};

// The frame of a station's screen: dark, a coloured heading, a thin border; red at red alert.
function screenFrame(pen, w, h, head, red, clear) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = clear ? 'rgba(2,8,18,0.66)' : red ? '#1A0606' : '#04101E';
  pen.fillRect(0, 0, w, h);
  const top = h * 0.13;
  pen.fillStyle = red ? '#C8261C' : '#2A6FB0';
  pen.fillRect(0, 0, w, top);
  text(pen, head, w * 0.06, top * 0.74, { font: fitFont(pen, head, w * 0.88, Math.round(top * 0.62), FACE, 700, 2), color: '#F4F1E6', track: '2px' });
  if (!clear) {
    pen.strokeStyle = red ? '#7A1A14' : '#1D4C7A';
    pen.lineWidth = Math.max(2, w * 0.006);
    pen.strokeRect(pen.lineWidth / 2, pen.lineWidth / 2, w - pen.lineWidth, h - pen.lineWidth);
  }
  return top;
}

function emptyWords(pen, w, h, top) {
  const font = fitFont(pen, EMPTY[0], w * 0.88, Math.round(h * 0.11), FACE, 700);
  const size = parseInt(font.split(' ')[1], 10) || Math.round(h * 0.1);
  text(pen, EMPTY[0], w * 0.06, top + h * 0.08 + size, { font, color: '#FFD45A' });
  text(pen, EMPTY[1], w * 0.06, top + h * 0.08 + size * 2.35, { font, color: '#FFD45A' });
}

// A station's middle screen: the sessions as that station reads them. `shown` is
// { sessions, empty, cloister, blink }.
function drawReading(pen, w, h, reads, shown) {
  const red = shown.cloister;
  const head = reads === 'tally' ? 'SESSIONS BY STATE' : reads === 'ctx' ? 'CONTEXT USED' : READS[reads].head;
  const top = screenFrame(pen, w, h, red && reads !== 'ctx' && reads !== 'tally' ? `RED ALERT  ${head}` : head, red, false);
  if (shown.empty) return emptyWords(pen, w, h, top);
  const all = ranked(shown.sessions);
  const pad = w * 0.06;
  if (reads === 'tally') {
    // Weapons: a count of each state, in big figures.
    const states = ['blocked', 'working', 'idle', 'done', 'unknown'];
    const slot = (w - pad * 2) / states.length;
    states.forEach((status, i) => {
      const count = all.filter((entry) => (STATE[entry.status] ? entry.status : 'unknown') === status).length;
      const x = pad + slot * (i + 0.5);
      text(pen, String(count), x, top + h * 0.5, { font: `700 ${Math.round(h * 0.34)}px ${FACE}`, color: count ? STATE[status] : '#33465C', align: 'center' });
      pen.fillStyle = count ? STATE[status] : '#1C2A3A';
      pen.fillRect(x - slot * 0.36, top + h * 0.58, slot * 0.72, h * 0.04);
      text(pen, WORD[status], x, top + h * 0.74, { font: fitFont(pen, WORD[status], slot * 0.92, Math.round(h * 0.07), FACE, 700), color: '#B8C6D6', align: 'center' });
    });
    return;
  }
  if (reads === 'ctx') {
    // Science: how much of its context each session has used, as bars.
    if (!all.length) return text(pen, 'No sessions in this space', pad, top + h * 0.24, { font: `600 ${Math.round(h * 0.07)}px ${FACE}`, color: '#B8C6D6' });
    const rows = Math.min(all.length, 5);
    const slot = (h - top - h * 0.06) / 5;
    all.slice(0, rows).forEach((entry, i) => {
      const y = top + h * 0.03 + slot * i;
      const size = Math.round(slot * 0.32);
      text(pen, clip(pen, entry.name, w * 0.62), pad, y + size, { font: `700 ${size}px ${FACE}`, color: '#F2EEE2' });
      const share = Number.isFinite(entry.ctx) ? Math.min(1, Math.max(0, entry.ctx / 100)) : 0;
      pen.fillStyle = '#122236';
      pen.fillRect(pad, y + slot * 0.5, w - pad * 2 - w * 0.18, slot * 0.3);
      pen.fillStyle = share > 0.8 ? '#FF6B5A' : share > 0.5 ? '#FFD45A' : '#4FCB6A';
      pen.fillRect(pad, y + slot * 0.5, (w - pad * 2 - w * 0.18) * share, slot * 0.3);
      text(pen, Number.isFinite(entry.ctx) ? `${Math.round(entry.ctx)}%` : '--', w - pad, y + slot * 0.78, { font: `700 ${size}px ${FACE}`, color: '#B8C6D6', align: 'right' });
    });
    return;
  }
  const list = READS[reads].pick(all);
  if (!list.length) {
    text(pen, READS[reads].none, pad, top + h * 0.2, { font: fitFont(pen, READS[reads].none, w - pad * 2, Math.round(h * 0.075), FACE, 600), color: '#8FA4BC' });
    text(pen, `${all.length} session${all.length === 1 ? '' : 's'} in this space`, pad, top + h * 0.33, { font: `600 ${Math.round(h * 0.06)}px ${FACE}`, color: '#5F7792' });
    return;
  }
  const most = 5;
  const rows = Math.min(list.length, most);
  const slot = (h - top - h * 0.06) / most;
  const size = Math.round(Math.min(slot * 0.42, h * 0.075));
  list.slice(0, rows).forEach((entry, i) => {
    const y = top + h * 0.03 + slot * i;
    const color = STATE[entry.status] ?? STATE.unknown;
    if (entry.status === 'blocked') {
      pen.fillStyle = shown.blink ? 'rgba(200,38,28,0.55)' : 'rgba(200,38,28,0.25)';
      pen.fillRect(pad * 0.5, y + slot * 0.06, w - pad, slot * 0.88);
    }
    pen.fillStyle = color;
    pen.fillRect(pad, y + slot * 0.2, slot * 0.22, slot * 0.6);
    pen.font = `700 ${size}px ${FACE}`;
    text(pen, clip(pen, entry.name, w - pad * 2.4 - slot * 0.3), pad + slot * 0.4, y + slot * 0.5, { font: `700 ${size}px ${FACE}`, color: '#F2EEE2' });
    text(pen, `${WORD[entry.status] ?? WORD.unknown}   ${ctxWords(entry)}`, pad + slot * 0.4, y + slot * 0.5 + size * 1.05, { font: `600 ${Math.round(size * 0.72)}px ${FACE}`, color, track: '1px' });
  });
  if (list.length > rows) text(pen, `and ${list.length - rows} more`, pad, h - h * 0.035, { font: `600 ${Math.round(size * 0.7)}px ${FACE}`, color: '#8FA4BC' });
}

// The panel laid over the main viewer: every session, its whole name on up to two lines, its
// state and the context it has used. In orbit it is headed as the ship is: in standard orbit.
function drawPanel(pen, w, h, shown) {
  const red = shown.cloister;
  const top = screenFrame(pen, w, h, red ? 'RED ALERT' : shown.orbit ? 'STANDARD ORBIT' : 'SESSIONS', red, true);
  if (shown.empty) return emptyWords(pen, w, h, top);
  const list = ranked(shown.sessions);
  const pad = w * 0.06;
  if (!list.length) return text(pen, 'No sessions in this space', pad, top + h * 0.12, { font: `600 ${Math.round(h * 0.05)}px ${FACE}`, color: '#B8C6D6' });
  const most = 5;
  const rows = Math.min(list.length, most);
  const slot = (h - top - h * 0.05) / most;
  const size = Math.round(Math.min(slot * 0.25, h * 0.042));
  list.slice(0, rows).forEach((entry, i) => {
    const y = top + h * 0.02 + slot * i;
    const color = STATE[entry.status] ?? STATE.unknown;
    if (entry.status === 'blocked') {
      pen.fillStyle = shown.blink ? 'rgba(200,38,28,0.6)' : 'rgba(200,38,28,0.3)';
      pen.fillRect(pad * 0.4, y + slot * 0.04, w - pad * 0.8, slot * 0.92);
    }
    pen.fillStyle = color;
    pen.fillRect(pad, y + slot * 0.12, w * 0.025, slot * 0.76);
    pen.font = `700 ${size}px ${FACE}`;
    const lines = twoLines(pen, entry.name, w - pad * 2 - w * 0.05);
    lines.forEach((line, k) => text(pen, line, pad + w * 0.05, y + slot * 0.12 + size * (1 + k * 1.08), { font: `700 ${size}px ${FACE}`, color: '#F2EEE2' }));
    text(pen, `${WORD[entry.status] ?? WORD.unknown}  ·  ${ctxWords(entry)}`, pad + w * 0.05, y + slot * 0.12 + size * (1.15 + lines.length * 1.08), { font: `600 ${Math.round(size * 0.78)}px ${FACE}`, color, track: '1px' });
  });
  if (list.length > rows) text(pen, `and ${list.length - rows} more`, pad, h - h * 0.02, { font: `600 ${Math.round(size * 0.8)}px ${FACE}`, color: '#8FA4BC' });
}

// What the helm and the navigation screen say of the ship's way: docked, impulse, each warp
// factor in turn, standard orbit.
function wayWords(phase, warp) {
  if (phase === 'jump' && warp > 0) return `WARP FACTOR ${warp}`;
  if (phase === 'orbit') return 'STANDARD ORBIT';
  if (phase === 'docked') return 'DOCKED';
  if (phase === 'land') return 'DOCKING';
  return 'IMPULSE';
}

// The strip of the helm housing's face under the session keys: the ship's way, in amber.
function drawWay(pen, w, h, words, warp) {
  pen.fillStyle = '#050608';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#3A3E46';
  pen.lineWidth = 3;
  pen.strokeRect(2, 2, w - 4, h - 4);
  const color = warp > 0 ? '#FFB347' : '#7FD6FF';
  text(pen, words, w / 2, h * 0.72, { font: fitFont(pen, words, w * 0.9, Math.round(h * 0.6), FACE, 700, 2), color, align: 'center', track: '3px' });
}

// The navigation screen on the console: the ship's way, the warp factor as a column of steps,
// and what pointing at it does.
function drawNav(pen, w, h, words, warp, phase) {
  pen.fillStyle = '#04060A';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1E5FA8';
  pen.fillRect(0, 0, w, h * 0.17);
  text(pen, 'NAVIGATION', w * 0.05, h * 0.13, { font: `700 ${Math.round(h * 0.11)}px ${FACE}`, color: '#F2F0E6', track: '3px' });
  for (let k = 0; k < 3; k += 1) {
    pen.fillStyle = k < warp ? ['#F7DC4A', '#F5A02A', '#E8392E'][k] : '#1B1E24';
    pen.fillRect(w * 0.06, h * (0.78 - k * 0.18), w * 0.16, h * 0.13);
  }
  const color = warp > 0 ? '#FFB347' : '#7FD6FF';
  text(pen, words, w * 0.28, h * 0.5, { font: fitFont(pen, words, w * 0.68, Math.round(h * 0.17), FACE, 700, 1), color, track: '2px' });
  const hint = phase === 'orbit' ? 'POINT HERE  F  FLY HOME' : phase === 'docked' ? 'IN THE HANGAR' : 'COURSE LAID IN';
  text(pen, hint, w * 0.28, h * 0.78, { font: fitFont(pen, hint, w * 0.68, Math.round(h * 0.1), FACE, 600, 1), color: '#8FA4BC', track: '1px' });
}

// The strip across the foot of the viewer at red alert: who needs the owner, in the ship's own
// lettering.
function drawAlertStrip(pen, w, h, name) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = 'rgba(40,4,2,0.9)';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#C8261C';
  pen.fillRect(0, 0, w, h * 0.08);
  pen.fillRect(0, h * 0.92, w, h * 0.08);
  text(pen, 'RED ALERT', w * 0.03, h * 0.66, { font: `700 ${Math.round(h * 0.46)}px ${FACE}`, color: '#FF5A44', track: '4px' });
  const words = `${name}  NEEDS YOU`;
  text(pen, words, w * 0.97, h * 0.64, { font: fitFont(pen, words, w * 0.6, Math.round(h * 0.36), FACE, 700, 1), color: '#FFF1E6', align: 'right', track: '1px' });
}

// What the screens either side of a station's middle one show, as the series' did, in its bright
// colours on black. Kinds: 0 bars, 1 rings, 2 a radar grid (its sweep turns over it), 3 a trace
// (it runs), 4 a grid of figures, 5 a star chart, 6 a spectrum, 7 a planet, 8 a lit deck grid.
function drawGraphic(pen, w, h, kind, seed, lift = 0) {
  pen.fillStyle = '#05070B';
  pen.fillRect(0, 0, w, h);
  const color = (i) => JEWELS[(seed * 3 + i) % JEWELS.length];
  pen.lineWidth = Math.max(2, w * 0.01);
  if (kind === 0) {
    for (let i = 0; i < 7; i += 1) {
      const tall = h * Math.min(0.85, (0.15 + 0.6 * hash(seed * 11 + i)) * (1 - lift) + lift * (0.7 + 0.15 * hash(i)));
      pen.fillStyle = color(i);
      pen.fillRect(w * (0.08 + i * 0.125), h * 0.9 - tall, w * 0.09, tall);
    }
  } else if (kind === 1) {
    for (let i = 5; i > 0; i -= 1) {
      pen.fillStyle = color(i);
      pen.beginPath();
      pen.arc(w / 2, h / 2, (Math.min(w, h) * 0.45 * i) / 5, 0, TAU);
      pen.fill();
    }
  } else if (kind === 2) {
    pen.strokeStyle = '#1F7A40';
    for (const r of [0.14, 0.28, 0.42]) {
      pen.beginPath();
      pen.arc(w / 2, h / 2, h * r, 0, TAU);
      pen.stroke();
    }
    pen.beginPath();
    pen.moveTo(w / 2 - h * 0.45, h / 2);
    pen.lineTo(w / 2 + h * 0.45, h / 2);
    pen.moveTo(w / 2, h * 0.05);
    pen.lineTo(w / 2, h * 0.95);
    pen.stroke();
    for (let i = 0; i < 7; i += 1) {
      pen.fillStyle = '#9CFFB8';
      pen.fillRect(w / 2 + (hash(seed + i) - 0.5) * h * 0.7, h / 2 + (hash(seed * 7 + i) - 0.5) * h * 0.7, 5, 5);
    }
  } else if (kind === 3) {
    // Twice across, so that running it along by half its width brings it round.
    pen.strokeStyle = color(1);
    pen.beginPath();
    for (let x = 0; x <= w; x += 3) {
      const a = (x / w) * TAU * 2;
      const y = h / 2 + Math.sin(a * 3) * h * 0.22 * Math.sin(a) + Math.sin(a * 11) * h * 0.04;
      if (x) pen.lineTo(x, y);
      else pen.moveTo(x, y);
    }
    pen.stroke();
    pen.strokeStyle = '#1C2C44';
    pen.lineWidth = 1;
    for (let x = 0; x < w; x += w / 16) {
      pen.beginPath();
      pen.moveTo(x, 0);
      pen.lineTo(x, h);
      pen.stroke();
    }
  } else if (kind === 4) {
    for (let i = 0; i < 4; i += 1) {
      for (let j = 0; j < 5; j += 1) {
        text(pen, String(Math.floor(hash(seed * 31 + i * 5 + j) * 900 + 100)), w * (0.05 + j * 0.19), h * (0.28 + i * 0.2), { font: `700 ${Math.round(h * 0.11)}px ${FACE}`, color: color(i + j) });
      }
    }
  } else if (kind === 5) {
    pen.strokeStyle = '#2A4C8A';
    pen.lineWidth = 1.5;
    const stars = Array.from({ length: 14 }, (_, i) => [w * (0.08 + 0.84 * hash(seed * 5 + i)), h * (0.1 + 0.8 * hash(seed * 9 + i * 3))]);
    pen.beginPath();
    for (let i = 1; i < 8; i += 1) {
      pen.moveTo(...stars[i - 1]);
      pen.lineTo(...stars[i]);
    }
    pen.stroke();
    stars.forEach(([x, y], i) => {
      pen.fillStyle = i % 4 ? '#E8F0FF' : '#F5A02A';
      pen.beginPath();
      pen.arc(x, y, 2 + 3 * hash(i + seed), 0, TAU);
      pen.fill();
    });
  } else if (kind === 6) {
    for (let i = 0; i < 24; i += 1) {
      const tall = h * (0.1 + 0.75 * Math.abs(Math.sin(i * 0.7 + seed)) * (0.6 + 0.4 * hash(i * 3 + seed)));
      pen.fillStyle = JEWELS[i % JEWELS.length];
      pen.fillRect(w * (0.04 + i * 0.039), h * 0.92 - tall, w * 0.026, tall);
    }
  } else if (kind === 7) {
    const glow = pen.createRadialGradient(w * 0.42, h * 0.42, 0, w / 2, h / 2, h * 0.36);
    glow.addColorStop(0, '#F7DC4A');
    glow.addColorStop(0.6, '#E87A2E');
    glow.addColorStop(1, '#5A1C0A');
    pen.fillStyle = glow;
    pen.beginPath();
    pen.arc(w / 2, h / 2, h * 0.34, 0, TAU);
    pen.fill();
    pen.strokeStyle = '#3D8CE6';
    pen.beginPath();
    pen.ellipse(w / 2, h / 2, h * 0.62, h * 0.14, -0.3, 0, TAU);
    pen.stroke();
  } else {
    for (let i = 0; i < 6; i += 1) {
      for (let j = 0; j < 8; j += 1) {
        const on = hash(seed * 17 + i * 8 + j) > 0.45;
        pen.fillStyle = on ? JEWELS[(i + j * 2) % JEWELS.length] : '#141A24';
        pen.fillRect(w * (0.05 + j * 0.115), h * (0.08 + i * 0.145), w * 0.09, h * 0.11);
      }
    }
  }
}

// The sweep that turns over the radar grid: a fading wedge on a clear ground.
function drawSweep(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const c = w / 2;
  for (let i = 0; i < 24; i += 1) {
    pen.fillStyle = `rgba(80, 255, 140, ${0.28 * (1 - i / 24)})`;
    pen.beginPath();
    pen.moveTo(c, c);
    pen.arc(c, c, c * 0.98, -i * 0.04 - 0.04, -i * 0.04);
    pen.fill();
  }
  pen.strokeStyle = '#7CFFA8';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(c, c);
  pen.lineTo(c * 1.98, c);
  pen.stroke();
}

// A console's black top crowded with the series' small jewel buttons in clusters, black between
// them, with rocker switches and the slots of sliders.
function drawTop(pen, w, h, seed) {
  pen.fillStyle = '#0C0D10';
  pen.fillRect(0, 0, w, h);
  const cell = h / 11;                              // one small button and the gap beside it
  let x = cell;
  let group = 0;
  while (x < w - cell * 4) {
    const kind = hash(seed * 13 + group * 7);
    if (kind < 0.18) {
      // Two slider slots with their knobs.
      for (let k = 0; k < 2; k += 1) {
        const sx = x + k * cell * 1.6;
        pen.fillStyle = '#25272C';
        pen.fillRect(sx, h * 0.18, cell * 0.5, h * 0.64);
        pen.fillStyle = '#9CA2AA';
        pen.fillRect(sx - cell * 0.15, h * (0.25 + 0.4 * hash(seed + group * 3 + k)), cell * 0.8, cell * 0.55);
      }
      x += cell * 4.4;
    } else if (kind < 0.36) {
      // A row of rocker switches, each half lit.
      const n = 3 + Math.floor(hash(seed + group) * 3);
      for (let k = 0; k < n; k += 1) {
        const sx = x + k * cell * 1.5;
        pen.fillStyle = '#3A3D44';
        pen.fillRect(sx, h * 0.34, cell * 0.95, h * 0.32);
        pen.fillStyle = JEWELS[Math.floor(hash(seed * 3 + group * 5 + k) * JEWELS.length)];
        pen.fillRect(sx + cell * 0.12, h * (hash(group + k) < 0.5 ? 0.37 : 0.5), cell * 0.7, h * 0.13);
      }
      x += cell * (n * 1.5 + 2.2);
    } else {
      // A cluster of small square buttons, three or four rows, some lit.
      const cols = 2 + Math.floor(hash(seed * 7 + group) * 4);
      const rows = 3 + Math.floor(hash(seed * 5 + group * 3) * 2);
      const top = (h - rows * cell * 1.9) / 2;
      for (let col = 0; col < cols; col += 1) {
        for (let row = 0; row < rows; row += 1) {
          const pick = Math.floor(hash(seed * 7 + group * 31 + col * 3 + row) * JEWELS.length);
          const lit = hash(seed + group * 17 + col * 5 + row * 11) > 0.3;
          pen.fillStyle = lit ? JEWELS[pick] : rgba(JEWELS[pick], 0.28);
          pen.fillRect(x + col * cell * 1.45, top + row * cell * 1.9, cell, cell * 1.15);
        }
      }
      x += cell * (cols * 1.45 + 2.4);
    }
    group += 1;
  }
}

// The black instrument panel over a station: rows of small rectangular lit plates above and below
// its three screens, and between them. `holes` are the shares of its width the screens' frames take.
function drawPlates(pen, w, h, seed, holes) {
  pen.fillStyle = '#0B0C0F';
  pen.fillRect(0, 0, w, h);
  const plate = (x, y, pw, ph, i) => {
    const pick = Math.floor(hash(seed * 19 + i) * 9);
    const tone = pick < 5 ? JEWELS[pick] : pick < 7 ? '#F2F0E6' : '#8FA0B4';
    pen.fillStyle = hash(seed + i * 7) > 0.25 ? tone : rgba(tone, 0.25);
    pen.fillRect(x, y, pw, ph);
  };
  let i = 0;
  for (const [y0, y1] of [[0.03, 0.18], [0.84, 0.97]]) {
    const rows = 2;
    for (let row = 0; row < rows; row += 1) {
      for (let x = w * 0.02; x < w * 0.97; x += w * 0.026) {
        plate(x, h * (y0 + ((y1 - y0) * row) / rows), w * 0.018, h * ((y1 - y0) / rows) * 0.6, (i += 1));
      }
    }
  }
  // Between the screens, short columns of plates.
  for (let x = w * 0.02; x < w * 0.98; x += w * 0.022) {
    if (holes.some(([a, b]) => x > a - 0.01 * w && x < b + 0.01 * w)) continue;
    for (let row = 0; row < 7; row += 1) plate(x, h * (0.24 + row * 0.08), w * 0.014, h * 0.045, (i += 1));
  }
}

// The large display over a station, one for each, as the series' backlit pictures were.
function drawUpper(pen, w, h, kind, at = -1) {
  pen.fillStyle = '#04060C';
  pen.fillRect(0, 0, w, h);
  pen.lineWidth = 3;
  if (kind === 'target') {
    for (let i = 0; i < 60; i += 1) {
      pen.fillStyle = '#C8D4FF';
      pen.fillRect(hash(i) * w, hash(i + 99) * h, 2, 2);
    }
    pen.strokeStyle = '#FF5A3A';
    for (const r of [0.12, 0.24, 0.36]) {
      pen.beginPath();
      pen.arc(w * 0.62, h * 0.48, h * r, 0, TAU);
      pen.stroke();
    }
    pen.beginPath();
    pen.moveTo(w * 0.62 - h * 0.45, h * 0.48);
    pen.lineTo(w * 0.62 + h * 0.45, h * 0.48);
    pen.moveTo(w * 0.62, h * 0.04);
    pen.lineTo(w * 0.62, h * 0.92);
    pen.stroke();
    for (let i = 0; i < 6; i += 1) {
      pen.fillStyle = JEWELS[i];
      pen.fillRect(w * 0.06, h * (0.14 + i * 0.12), w * 0.2 * (0.4 + 0.6 * hash(i * 3)), h * 0.07);
    }
  } else if (kind === 'ship') {
    // The ship from the side, its sections lit; damage control runs a light down them.
    pen.strokeStyle = '#6FC0FF';
    pen.fillStyle = 'rgba(40, 110, 190, 0.35)';
    pen.beginPath();
    pen.ellipse(w * 0.3, h * 0.32, w * 0.22, h * 0.07, 0, 0, TAU);
    pen.fill();
    pen.stroke();
    pen.beginPath();
    pen.moveTo(w * 0.38, h * 0.38);
    pen.lineTo(w * 0.5, h * 0.6);
    pen.stroke();
    pen.beginPath();
    pen.ellipse(w * 0.6, h * 0.64, w * 0.15, h * 0.06, 0, 0, TAU);
    pen.fill();
    pen.stroke();
    pen.beginPath();
    pen.moveTo(w * 0.66, h * 0.6);
    pen.lineTo(w * 0.74, h * 0.25);
    pen.stroke();
    pen.beginPath();
    pen.rect(w * 0.6, h * 0.17, w * 0.36, h * 0.08);
    pen.fill();
    pen.stroke();
    for (let i = 0; i < 12; i += 1) {
      const x = w * (0.1 + i * 0.07);
      const lit = at >= 0 && Math.abs(i - at * 12) < 1.2;
      pen.fillStyle = lit ? '#FF5A3A' : i % 3 ? '#4FCB6A' : '#F7DC4A';
      pen.fillRect(x, h * 0.94, w * 0.05, h * 0.03);
      if (lit) {
        pen.fillStyle = 'rgba(255, 90, 58, 0.35)';
        pen.fillRect(x - w * 0.01, h * 0.08, w * 0.07, h * 0.84);
      }
    }
  } else if (kind === 'power') {
    pen.strokeStyle = '#F5A02A';
    for (let i = 0; i < 6; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        const cx = w * (0.14 + i * 0.12) + (j % 2) * w * 0.06;
        const cy = h * (0.3 + j * 0.2);
        pen.beginPath();
        for (let k = 0; k <= 6; k += 1) pen.lineTo(cx + Math.cos((k * TAU) / 6) * h * 0.08, cy + Math.sin((k * TAU) / 6) * h * 0.08);
        pen.stroke();
      }
    }
    pen.strokeStyle = '#4FCB6A';
    pen.beginPath();
    for (let x = 0; x < w; x += 4) pen.lineTo(x, h * (0.9 - 0.6 * (1 - Math.exp(-x / (w * 0.3)))));
    pen.stroke();
  } else if (kind === 'decks') {
    const c = [w / 2, h / 2];
    for (let i = 4; i > 0; i -= 1) {
      pen.fillStyle = ['#2A1A40', '#3A2A6A', '#283E7A', '#1E5A6A'][i - 1];
      pen.beginPath();
      pen.ellipse(...c, w * 0.11 * i, h * 0.1 * i, 0, 0, TAU);
      pen.fill();
    }
    pen.strokeStyle = '#C24BD8';
    for (let i = 0; i < 12; i += 1) {
      pen.beginPath();
      pen.moveTo(...c);
      pen.lineTo(c[0] + Math.cos((i * TAU) / 12) * w * 0.44, c[1] + Math.sin((i * TAU) / 12) * h * 0.4);
      pen.stroke();
    }
  } else if (kind === 'relays') {
    const points = Array.from({ length: 9 }, (_, i) => [w * (0.08 + 0.84 * hash(i * 5 + 1)), h * (0.1 + 0.8 * hash(i * 7 + 2))]);
    pen.strokeStyle = '#3D8CE6';
    pen.beginPath();
    points.forEach((p, i) => {
      if (i) {
        pen.moveTo(...points[0]);
        pen.lineTo(...p);
      }
    });
    pen.stroke();
    points.forEach(([x, y], i) => {
      pen.fillStyle = i ? '#F7DC4A' : '#FF5A3A';
      pen.beginPath();
      pen.arc(x, y, i ? 6 : 10, 0, TAU);
      pen.fill();
    });
  } else if (kind === 'planet') {
    const glow = pen.createRadialGradient(w * 0.4, h * 0.4, 0, w * 0.45, h * 0.5, h * 0.42);
    glow.addColorStop(0, '#9FE0FF');
    glow.addColorStop(0.5, '#3D8CE6');
    glow.addColorStop(1, '#0A1838');
    pen.fillStyle = glow;
    pen.beginPath();
    pen.arc(w * 0.45, h * 0.5, h * 0.4, 0, TAU);
    pen.fill();
    pen.strokeStyle = '#F2F0E6';
    pen.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      text(pen, `${(hash(i * 3) * 99).toFixed(1)}`, w * 0.8, h * (0.2 + i * 0.15), { font: `700 ${Math.round(h * 0.09)}px ${FACE}`, color: JEWELS[(i * 2) % JEWELS.length] });
    }
  } else if (kind === 'bands') {
    for (let i = 0; i < 10; i += 1) {
      pen.fillStyle = JEWELS[(i * 3) % JEWELS.length];
      const y = h * (0.06 + i * 0.09);
      pen.fillRect(w * 0.05, y, w * (0.25 + 0.65 * hash(i * 13)), h * 0.05);
    }
  } else {
    for (let i = 0; i < 5; i += 1) {
      for (let j = 0; j < 10; j += 1) {
        const on = hash(i * 10 + j + 400) > 0.3;
        pen.fillStyle = on ? (hash(i + j * 9) > 0.85 ? '#E8392E' : '#4FCB6A') : '#18202C';
        pen.fillRect(w * (0.04 + j * 0.095), h * (0.08 + i * 0.18), w * 0.075, h * 0.13);
      }
    }
  }
  pen.strokeStyle = '#2A2C33';
  pen.lineWidth = 8;
  pen.strokeRect(4, 4, w - 8, h - 8);
}

// The walls above the stations, light grey, washed in the soft pools of coloured light the
// series lit its set with.
function drawWall(pen, w, h) {
  pen.fillStyle = PAINT.wall;
  pen.fillRect(0, 0, w, h);
  const pools = ['rgba(150,80,190,0.55)', 'rgba(70,120,214,0.5)', 'rgba(200,90,140,0.45)', 'rgba(80,150,200,0.45)'];
  for (let i = 0; i < 12; i += 1) {
    const x = (i + 0.5) * (w / 12);
    const glow = pen.createRadialGradient(x, h * 0.15, 0, x, h * 0.15, h * 0.95);
    glow.addColorStop(0, pools[i % pools.length]);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = glow;
    pen.fillRect(x - h, 0, h * 2, h);
  }
}

// The dome's light in the ceiling: a disc of glowing panels between dark ribs.
function drawDome(pen, w, h) {
  const glow = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  glow.addColorStop(0, '#F4EEDC');
  glow.addColorStop(0.7, '#D8CDB2');
  glow.addColorStop(1, '#8C8574');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#4A4A50';
  pen.lineWidth = w * 0.012;
  for (let i = 0; i < 12; i += 1) {
    pen.beginPath();
    pen.moveTo(w / 2, h / 2);
    pen.lineTo(w / 2 + Math.cos((i * TAU) / 12) * w, h / 2 + Math.sin((i * TAU) / 12) * w);
    pen.stroke();
  }
  for (const r of [0.18, 0.34]) {
    pen.beginPath();
    pen.arc(w / 2, h / 2, w * r, 0, TAU);
    pen.stroke();
  }
}

// A tribble's coat: soft tan and cream fur, darker toward the edges.
function drawFur(pen, w, h) {
  pen.fillStyle = '#9A6A3E';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i += 1) {
    const x = hash(i * 3 + 1) * w;
    const y = hash(i * 5 + 2) * h;
    pen.strokeStyle = hash(i) < 0.4 ? '#E6CDA4' : hash(i) < 0.75 ? '#B8834E' : '#6A4524';
    pen.lineWidth = 1.5;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + (hash(i * 7) - 0.5) * 6, y + 4 + hash(i * 11) * 5);
    pen.stroke();
  }
}

// A canvas texture to draw on now and again later.
function canvas(w, h, draw) {
  const texture = canvasTex(w, h, draw);
  texture.anisotropy = 4;
  return texture;
}

// Draw again onto a canvas texture already made.
function redraw(texture, draw) {
  const page = texture?.image;
  const pen = page?.width ? page.getContext('2d') : null;
  if (!pen) return;
  draw(pen, page.width, page.height);
  texture.needsUpdate = true;
}

///////////////
// Building
///////////////

// Where the tribble may be found: on the captain's seat first, then on one station after another.
const NESTS = [
  { at: [CHAIR[0] + 0.12, WELL + DAIS.high + 0.52, CHAIR[1] + 0.12], where: "the captain's seat" },
  ...[0, 5, 4, 2, 6, 3, 7, 1].map((i) => ({ at: round(midOf(STATIONS[i]) + 0.12, 5.62, CY + 0.86), where: STATIONS[i].name.toLowerCase() })),
  { at: [CX + 0.95, WELL + 0.79, HELM.z - 0.05], where: 'the helm' },
];

export function build({ zones }) {
  const zone = zones.bridge;
  const kit = gather();
  const m = {
    floor: std(PAINT.floor, { rough: 0.95, side: THREE.DoubleSide }),
    well: std(PAINT.well, { rough: 0.95, side: THREE.DoubleSide }),
    riser: std(PAINT.riser, { rough: 0.8, side: THREE.DoubleSide }),
    face: std(PAINT.face, { rough: 0.6, side: THREE.DoubleSide }),
    helm: std(PAINT.helm, { rough: 0.55, side: THREE.DoubleSide }),
    trim: std(PAINT.trim, { rough: 0.6, side: THREE.DoubleSide }),
    rail: std(PAINT.rail, { rough: 0.45, side: THREE.DoubleSide }),
    post: std(PAINT.post, { rough: 0.35, metal: 0.4, side: THREE.DoubleSide }),
    seat: std(PAINT.seat, { rough: 0.5, side: THREE.DoubleSide }),
    shell: std(PAINT.shell, { rough: 0.45, metal: 0.2, side: THREE.DoubleSide }),
    silver: std(PAINT.silver, { rough: 0.3, metal: 0.5, side: THREE.DoubleSide }),
    frame: std(PAINT.frame, { rough: 0.7, side: THREE.DoubleSide }),
    ceiling: std(PAINT.ceiling, { rough: 0.9, side: THREE.DoubleSide }),
  };
  const wallMap = canvas(1024, 256, drawWall);
  wallMap.wrapS = THREE.RepeatWrapping;
  m.wall = std('#FFFFFF', { rough: 0.9, side: THREE.DoubleSide });
  m.wall.map = wallMap;
  const tops = [0, 1, 2].map((seed) => {
    const material = basic('#FFFFFF', { side: THREE.DoubleSide });
    material.map = canvas(1024, 160, (pen, w, h) => drawTop(pen, w, h, seed + 1));
    return material;
  });

  // ---- floors, the well and the steps ----
  const outer = [];
  for (let k = 0; k <= 64; k += 1) {
    const a = Math.asin(CHORD / WALL) + ((TAU - 2 * Math.asin(CHORD / WALL)) * k) / 64;
    outer.push([CX + WALL * Math.sin(a), CZ + WALL * Math.cos(a)]);
  }
  kit.add(m.floor, flat(outer, [wellOutline(RISER)], CY));
  kit.add(m.well, flat(wellOutline(RISER), [], WELL));
  const corner = Math.asin(FORE / RISER);
  kit.add(m.riser, sweep([[RISER, WELL], [RISER, CY]], corner, TAU - corner, 48));
  for (const side of [1, -1]) {
    const z0 = CZ + Math.sqrt(RISER * RISER - FORE * FORE);
    const g = block(0.02, 0.4, FRONT - (z0 - CZ), CX + side * FORE, WELL + 0.2, (z0 + CZ + FRONT) / 2);
    kit.add(m.riser, g);
  }
  // The steps down: at the front of the railing on either side, and aft from the turbolift.
  for (const [a0, a1] of [OPEN, [-OPEN[1], -OPEN[0]], AFT]) {
    kit.add(m.floor, sweep([[3.02, TREAD], [RISER, TREAD]], a0, a1, 6));
    kit.add(m.riser, sweep([[3.02, WELL], [3.02, TREAD]], a0, a1, 6));
    kit.add(m.trim, sweep([[3.02, TREAD + 0.005], [3.12, TREAD + 0.005]], a0, a1, 6));
    kit.add(m.trim, sweep([[RISER - 0.1, CY + 0.005], [RISER, CY + 0.005]], a0, a1, 6));
  }

  // ---- the railing round the well: red, padded, on grey posts; open at the steps ----
  const railProfile = [];
  for (let k = 0; k <= 8; k += 1) {
    const a = (k / 8) * TAU;
    railProfile.push([RAIL + 0.07 * Math.cos(a), CY + 0.95 + 0.045 * Math.sin(a)]);
  }
  const railFrom = OPEN[1] + 0.02;
  for (const [a0, a1] of [[railFrom, Math.PI - GAP], [Math.PI + GAP, TAU - railFrom]]) {
    kit.add(m.rail, sweep(railProfile, a0, a1, 36));
    kit.add(m.post, sweep([[RAIL, CY + 0.42], [RAIL, CY + 0.46]], a0, a1, 24));
    for (let k = 0; k <= 7; k += 1) {
      const a = a0 + ((a1 - a0) * k) / 7;
      const [x, , z] = round(a, RAIL, 0);
      kit.add(m.post, block(0.05, 0.92, 0.05, x, CY + 0.46, z, a));
    }
    // A red end cap on the railing either side of each opening.
    for (const a of [a0, a1]) {
      const [x, , z] = round(a, RAIL, 0);
      kit.add(m.rail, drum(0.075, 0.075, 0.06, x, CY + 0.95, z, 10));
    }
  }

  // ---- the walls: round, light, washed with colour; the forward wall flat, with the viewer ----
  kit.add(m.wall, sweep([[WALL, CY], [WALL, CEILING]], Math.asin(CHORD / WALL), Math.PI - SIDE, 40));
  kit.add(m.wall, sweep([[WALL, CY], [WALL, CEILING]], -Math.PI + SIDE, -Math.asin(CHORD / WALL), 40));
  kit.add(m.trim, block(CHORD * 2, CEILING - WELL, 0.08, CX, (CEILING + WELL) / 2, CZ + FRONT + 0.04));
  kit.add(m.trim, sweep([[WALL - 0.02, CY], [WALL - 0.02, CY + 0.12]], Math.asin(CHORD / WALL), Math.PI - SIDE, 32));
  kit.add(m.trim, sweep([[WALL - 0.02, CY], [WALL - 0.02, CY + 0.12]], -Math.PI + SIDE, -Math.asin(CHORD / WALL), 32));
  kit.add(m.trim, sweep([[WALL - 0.02, CEILING - 0.3], [WALL - 0.3, CEILING]], 0, TAU, 64));

  // The ceiling, and the dome's light in the middle of it.
  const domeR = 2.4;
  const disc = [];
  for (let k = 0; k <= 64; k += 1) disc.push([CX + WALL * Math.sin((k / 64) * TAU), CZ + WALL * Math.cos((k / 64) * TAU)]);
  const hole = [];
  for (let k = 0; k <= 48; k += 1) hole.push([CX + domeR * Math.sin((k / 48) * TAU), CZ + domeR * Math.cos((k / 48) * TAU)]);
  kit.add(m.ceiling, flat(disc, [hole], CEILING));
  kit.add(m.trim, sweep([[domeR, CEILING], [domeR, CEILING + 0.25]], 0, TAU, 48));
  const domeMat = basic(DOME, { side: THREE.DoubleSide });
  domeMat.map = canvas(256, 256, drawDome);
  const dome = new THREE.Mesh(new THREE.CircleGeometry(domeR, 48), domeMat);
  dome.rotation.x = Math.PI / 2;
  dome.position.set(CX, CEILING + 0.25, CZ);
  zone.add(dome);

  // ---- the main viewer ----
  const viewer = new THREE.Mesh(new THREE.PlaneGeometry(VIEWER.wide, VIEWER.tall), basic('#000000'));
  viewer.name = 'enterprise-bridge-viewer';
  viewer.userData.outside = 'screen';
  viewer.position.set(CX, VIEWER.y, CZ + FRONT - 0.035);
  viewer.rotation.y = Math.PI;
  zone.add(viewer);
  const bz = CZ + FRONT - 0.03;
  const [vw, vh] = [VIEWER.wide / 2, VIEWER.tall / 2];
  for (const [w, h, x, y] of [[VIEWER.wide + 0.36, 0.18, 0, vh + 0.09], [VIEWER.wide + 0.36, 0.18, 0, -vh - 0.09], [0.18, VIEWER.tall, vw + 0.09, 0], [0.18, VIEWER.tall, -vw - 0.09, 0]]) {
    kit.add(m.frame, block(w, h, 0.1, CX + x, VIEWER.y + y, bz));
  }
  // The panel round the viewer stands 2.5 cm behind the picture, never in its plane: two faces in
  // one plane fight for each pixel, and the panel's grey shows through the picture in blocks.
  kit.add(m.trim, block(VIEWER.wide + 0.7, VIEWER.tall + 0.7, 0.02, CX, VIEWER.y, CZ + FRONT));
  // The panel of sessions laid over the viewer's right side, as seen from the chair.
  const panelWide = VIEWER.wide * 0.45;
  const listing = canvas(560, 700, (pen, w, h) => drawPanel(pen, w, h, { sessions: [], empty: false, cloister: false, blink: false }));
  const overlay = new THREE.Mesh(new THREE.PlaneGeometry(panelWide, VIEWER.tall), basic('#FFFFFF', { opacity: 1, fog: false }));
  overlay.material.map = listing;
  overlay.material.depthWrite = false;
  overlay.position.set(CX - vw + panelWide / 2 + 0.02, VIEWER.y, CZ + FRONT - 0.05);
  overlay.rotation.y = Math.PI;
  overlay.renderOrder = 1;
  zone.add(overlay);
  // In orbit the same list as a narrow column at the viewer's edge, leaving the planet the rest.
  const columnWide = VIEWER.wide * 0.28;
  const column = canvas(360, 720, (pen, w, h) => drawPanel(pen, w, h, { sessions: [], empty: false, cloister: false, blink: false, orbit: true }));
  const orbitPanel = new THREE.Mesh(new THREE.PlaneGeometry(columnWide, VIEWER.tall), basic('#FFFFFF', { opacity: 1, fog: false }));
  orbitPanel.material.map = column;
  orbitPanel.material.depthWrite = false;
  orbitPanel.position.set(CX - vw + columnWide / 2 + 0.02, VIEWER.y, CZ + FRONT - 0.05);
  orbitPanel.rotation.y = Math.PI;
  orbitPanel.renderOrder = 1;
  orbitPanel.visible = false;
  zone.add(orbitPanel);
  // The red alert strip across the foot of the viewer.
  const stripMap = canvas(1024, 110, (pen, w, h) => drawAlertStrip(pen, w, h, ''));
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(VIEWER.wide - 0.04, 0.36), basic('#FFFFFF', { opacity: 1, fog: false }));
  strip.material.map = stripMap;
  strip.material.depthWrite = false;
  strip.position.set(CX, VIEWER.y - vh + 0.2, CZ + FRONT - 0.06);
  strip.rotation.y = Math.PI;
  strip.renderOrder = 2;
  strip.visible = false;
  zone.add(strip);
  // The phasers, as the viewer shows them fired: two beams from its lower corners meeting ahead.
  const phaserMat = basic('#FF8A4A', { additive: true, fog: false });
  phaserMat.opacity = 0;
  const target = [CX + 0.25, VIEWER.y + 0.15];
  const phasers = [1, -1].map((side) => {
    const from = [CX + side * (vw - 0.1), VIEWER.y - vh + 0.08];
    const dx = target[0] - from[0];
    const dy = target[1] - from[1];
    const long = Math.hypot(dx, dy);
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(long, 0.035), phaserMat);
    beam.position.set((from[0] + target[0]) / 2, (from[1] + target[1]) / 2, CZ + FRONT - 0.07);
    beam.rotation.set(0, Math.PI, Math.atan2(dy, -dx));
    beam.renderOrder = 3;
    beam.visible = false;
    zone.add(beam);
    return beam;
  });

  // Beside the viewer: the forward panels, with the red alert lamps.
  const alertMat = basic('#4A0F0C');
  const beacons = [];
  for (const side of [1, -1]) {
    const x = CX + side * (vw + 0.6);
    kit.add(m.face, block(0.6, 2.2, 0.12, x, CY + 1.4, CZ + FRONT - 0.04));
    kit.add(m.frame, block(0.5, 0.42, 0.13, x, CY + 1.75, CZ + FRONT - 0.045));
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.05), alertMat);
    beacon.position.set(x, CY + 2.32, CZ + FRONT - 0.1);
    zone.add(beacon);
    beacons.push(beacon);
  }
  const flankMap = canvas(160, 128, (pen, w, h) => drawGraphic(pen, w, h, 1, 4));
  for (const side of [1, -1]) {
    const flank = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.36), basic('#FFFFFF'));
    flank.material.map = flankMap;
    flank.position.set(CX + side * (vw + 0.6), CY + 1.75, CZ + FRONT - 0.115);
    flank.rotation.y = Math.PI;
    zone.add(flank);
  }

  // ---- the stations round the wall ----
  const consoleProfile = [[CONSOLE.r0, CY], [CONSOLE.r0, CY + CONSOLE.low - 0.06], [CONSOLE.r0 + 0.06, CY + CONSOLE.low]];
  const backProfile = [[CONSOLE.r1, CY + CONSOLE.high], [CONSOLE.r1, CY + 1.06], [WALL - 0.02, CY + 1.06]];
  const graphics = [];
  const graphicMat = (kind, seed) => {
    const key = `${kind}:${seed}`;
    const kept = graphics.find((entry) => entry.key === key);
    if (kept) return kept.material;
    const material = basic('#FFFFFF');
    material.map = canvas(240, 168, (pen, w, h) => drawGraphic(pen, w, h, kind, seed));
    if (kind === 3) {
      material.map.wrapS = THREE.RepeatWrapping;
      material.map.repeat.x = 0.5;
    }
    graphics.push({ key, material });
    return material;
  };
  const sweepMap = canvas(256, 256, drawSweep);
  const sweepMat = basic('#FFFFFF', { additive: true });
  sweepMat.map = sweepMap;
  const sweeps = [];
  const readings = [];
  const uppers = [];
  const lampsAt = [];
  const stations = [];
  STATIONS.forEach((station, i) => {
    const { a0, a1 } = station;
    const segs = Math.max(4, Math.round((a1 - a0) * 14));
    kit.add(m.face, sweep(consoleProfile, a0, a1, segs));
    kit.add(tops[i % tops.length], sweep([[CONSOLE.r0 + 0.06, CY + CONSOLE.low], [CONSOLE.r1, CY + CONSOLE.high]], a0, a1, segs));
    kit.add(m.trim, sweep(backProfile, a0, a1, segs));
    for (const a of [a0, a1]) {
      const [x, , z] = round(a, (CONSOLE.r0 + WALL) / 2, 0);
      kit.add(m.trim, block(0.04, 1.08, WALL - CONSOLE.r0, x, CY + 0.54, z, a));
    }
    // The black instrument panel, with three screens set in it: the middle one this station's
    // reading of the sessions.
    const mid = midOf(station);
    const spread = Math.min(0.17, (a1 - a0) / 3.1);
    const half = 0.36 / (WALL - 0.04);
    const holes = [-1, 0, 1].map((k) => [((mid + k * spread - half - a0) / (a1 - a0)), ((mid + k * spread + half - a0) / (a1 - a0))]);
    const plates = basic('#FFFFFF', { side: THREE.DoubleSide });
    plates.map = canvas(768, 192, (pen, w, h) => drawPlates(pen, w, h, i + 1, holes.map(([u0, u1]) => [u0 * w, u1 * w])));
    kit.add(plates, sweep([[PANEL.r, PANEL.y1], [PANEL.r, PANEL.y0]], a0, a1, segs));
    const reading = canvas(480, 336, (pen, w, h) => drawReading(pen, w, h, station.reads, { sessions: [], empty: false, cloister: false, blink: false }));
    readings.push({ map: reading, reads: station.reads });
    const sides = [];
    [-1, 0, 1].forEach((k) => {
      const a = mid + k * spread;
      let material;
      if (k === 0) {
        material = basic('#FFFFFF');
        material.map = reading;
      } else {
        const kind = station.sides[(k + 1) / 2];
        if (station.name === 'Engineering' && kind === 0) {
          material = basic('#FFFFFF');
          material.map = canvas(240, 168, (pen, w, h) => drawGraphic(pen, w, h, 0, 9));
        } else {
          material = graphicMat(kind, kind * 3 + 2);
        }
      }
      const shown = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.42), material);
      const [x, , z] = round(a, SCREEN.r, 0);
      shown.position.set(x, (SCREEN.y0 + SCREEN.y1) / 2, z);
      shown.rotation.y = a + Math.PI;
      if (k === 0) shown.name = `enterprise-bridge-screen-${i}`;
      zone.add(shown);
      sides.push(shown);
      if (k !== 0 && station.sides[(k + 1) / 2] === 2) {
        // The sweep turning over the radar grid.
        const turn = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), sweepMat);
        const [sx, , sz] = round(a, SCREEN.r - 0.006, 0);
        turn.position.set(sx, (SCREEN.y0 + SCREEN.y1) / 2, sz);
        turn.rotation.set(0, a + Math.PI, 0);
        turn.renderOrder = 1;
        zone.add(turn);
        sweeps.push({ mesh: turn, station: i });
      }
      const [fx, , fz] = round(a, WALL - 0.04, 0);
      kit.add(m.frame, block(0.72, 0.52, 0.04, fx, (SCREEN.y0 + SCREEN.y1) / 2, fz, a));
    });
    // The station's name, and the large display over it, canted down toward the well.
    const name = basic('#FFFFFF');
    name.map = canvas(512, 48, (pen, w, h) => {
      pen.fillStyle = '#0B0C0F';
      pen.fillRect(0, 0, w, h);
      const words = station.name.toUpperCase();
      text(pen, words, w / 2, h * 0.74, { font: fitFont(pen, words, w * 0.9, Math.round(h * 0.62), FACE, 700, 4), color: '#E8E2CF', align: 'center', track: '4px' });
    });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.09), name);
    const [px, , pz] = round(mid, WALL - 0.04, 0);
    plate.position.set(px, PLATE.y, pz);
    plate.rotation.y = mid + Math.PI;
    zone.add(plate);
    kit.add(m.frame, block(0.86, PLATE.tall + 0.04, 0.02, ...round(mid, WALL - 0.02, PLATE.y), mid));
    const wide = Math.min(1.7, 2 * (WALL - 0.3) * Math.sin((a1 - a0) / 2) * 0.62);
    const upper = basic('#FFFFFF');
    upper.map = canvas(512, Math.round((512 * UPPER.tall) / wide), (pen, w, h) => drawUpper(pen, w, h, station.upper));
    const display = new THREE.Mesh(new THREE.PlaneGeometry(wide, UPPER.tall), upper);
    const [ux, , uz] = round(mid, UPPER.r, 0);
    display.position.set(ux, UPPER.y, uz);
    display.rotation.order = 'YXZ';
    display.rotation.set(UPPER.cant, mid + Math.PI, 0);
    zone.add(display);
    uppers.push({ map: upper.map, kind: station.upper });
    kit.add(m.frame, block(wide + 0.1, UPPER.tall + 0.1, 0.05, ...round(mid, UPPER.r + 0.035, UPPER.y), mid, -UPPER.cant));
    // The upper display's strut rises from above the name, never across it.
    const strut = PLATE.y + PLATE.tall / 2 + 0.02;
    kit.add(m.trim, block(0.05, UPPER.y - strut, 0.02, ...round(mid, WALL - 0.012, (UPPER.y + strut) / 2), mid));
    kit.add(m.trim, sweep([[WALL - 0.03, PANEL.y1], [WALL - 0.03, PANEL.y1 + 0.03]], a0, a1, segs));
    // A strip of lamps along the back of the console that blink.
    for (let k = 0; k < 10; k += 1) {
      const a = a0 + ((a1 - a0) * (k + 0.5)) / 10;
      lampsAt.push({ at: round(a, CONSOLE.r1 - 0.06, CY + CONSOLE.high - 0.005), turn: a, color: JEWELS[Math.floor(hash(i * 10 + k) * JEWELS.length)], station: i });
    }
    if (station.stool) stool(kit, m, round(mid, 4.85, CY), mid + Math.PI, true);
    // The station's own control, over its console top.
    if (!station.hood && station.name !== 'Communications') {
      hitBox(zone, `enterprise-bridge-station-${slug(station.name)}`, 0.95, 0.14, 0.5, ...round(mid, (CONSOLE.r0 + CONSOLE.r1) / 2, CY + 0.88), mid);
    }
    stations.push({ name: station.name, sides });
  });
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, 0.02, 0.045), basic('#FFFFFF'), lampsAt.length);
  const placing = new THREE.Object3D();
  lampsAt.forEach((lamp, i) => {
    placing.position.set(...lamp.at);
    placing.rotation.set(0, lamp.turn, 0);
    placing.updateMatrix();
    lamps.setMatrixAt(i, placing.matrix);
    lamps.setColorAt(i, new THREE.Color(lamp.color));
  });
  lamps.frustumCulled = false;
  zone.add(lamps);
  const traces = graphics.filter((entry) => entry.key.startsWith('3:')).map((entry) => entry.material.map);
  const engBars = stations[STATIONS.findIndex((s) => s.name === 'Engineering')].sides[0].material.map;

  // Spock's viewer at the science station: a black hood flaring from a short neck, tipped toward
  // whoever looks in, the scanner's blue light deep in its eyepiece.
  const sci = STATIONS.findIndex((s) => s.hood);
  const sciMid = midOf(STATIONS[sci]) - 0.08;
  const glowMat = basic('#6FC0FF');
  const scope = new THREE.Group();
  const [sx, , sz] = round(sciMid, 5.74, 0);
  scope.position.set(sx, CY + CONSOLE.high - 0.02, sz);
  scope.rotation.y = sciMid + Math.PI;
  scope.name = 'enterprise-bridge-science';
  zone.add(scope);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.05, 0.2, 12), m.frame);
  neck.position.y = 0.1;
  scope.add(neck);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.04, 16), m.silver);
  collar.position.y = 0.2;
  scope.add(collar);
  const hood = new THREE.Group();
  hood.position.y = 0.22;
  hood.rotation.x = 0.6;
  scope.add(hood);
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.065, 0.24, 20, 1, true), m.frame);
  shell.position.y = 0.12;
  hood.add(shell);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 6, 24), m.silver);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 0.24;
  hood.add(lip);
  const eyepiece = new THREE.Mesh(new THREE.CircleGeometry(0.064, 20), glowMat);
  eyepiece.rotation.x = -Math.PI / 2;
  eyepiece.position.y = 0.01;
  hood.add(eyepiece);
  const deep = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), basic('#2A6FB0', { opacity: 0.5, additive: true }));
  deep.rotation.x = -Math.PI / 2;
  deep.position.y = 0.09;
  hood.add(deep);
  // Communications: the console Uhura works, its own part, and her earpiece on it.
  const com = STATIONS.findIndex((s) => s.name === 'Communications');
  const comMid = midOf(STATIONS[com]);
  const comPanel = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.3), m.trim);
  const [ux, , uz] = round(comMid, 5.75, 0);
  comPanel.position.set(ux, CY + CONSOLE.high - 0.02, uz);
  comPanel.rotation.set(0, comMid, 0);
  comPanel.name = 'enterprise-bridge-comms';
  zone.add(comPanel);
  const earpiece = new THREE.Group();
  const [ex, , ez] = round(comMid - 0.1, 5.62, 0);
  earpiece.position.set(ex, CY + CONSOLE.high + 0.01, ez);
  earpiece.rotation.y = comMid;
  earpiece.name = 'enterprise-bridge-earpiece';
  zone.add(earpiece);
  const bud = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.03, 12), glowMat);
  bud.position.y = 0.015;
  earpiece.add(bud);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.09), m.silver);
  arm.position.set(0, 0.03, 0.05);
  earpiece.add(arm);
  hitBox(earpiece, 'enterprise-bridge-earpiece-reach', 0.14, 0.08, 0.16, 0, 0.04, 0.03);

  // ---- the captain's chair on its dais ----
  const [kx, kz] = CHAIR;
  // The dais dark, so the chair stands clear of it, with a bright edge.
  kit.add(m.frame, drum(DAIS.r, DAIS.r + 0.04, DAIS.high, kx, WELL + DAIS.high / 2, kz, 32));
  kit.add(m.silver, drum(DAIS.r + 0.045, DAIS.r + 0.045, 0.02, kx, WELL + DAIS.high - 0.01, kz, 32, true));
  const chair = new THREE.Group();
  chair.name = 'enterprise-bridge-chair';
  chair.position.set(kx, WELL + DAIS.high, kz);
  zone.add(chair);
  const piece = (geometry, material) => {
    const mesh = new THREE.Mesh(geometry, material);
    chair.add(mesh);
    return mesh;
  };
  // The boxy grey pedestal, and the footrest that juts from it.
  piece(block(0.36, 0.34, 0.42, 0, 0.17, -0.02), m.shell);
  piece(block(0.42, 0.04, 0.46, 0, 0.36, 0), m.trim);
  const foot = piece(block(0.42, 0.035, 0.22, 0, 0, 0, 0, -0.25), m.shell);
  foot.position.set(0, 0.12, 0.36);
  // The black seat, and the tall black back standing clear above the grey shell, which wraps it
  // only to mid-back and runs forward as the slab-sided arms.
  piece(block(0.56, 0.12, 0.52, 0, 0.44, 0.03), m.seat);
  piece(drum(0.3, 0.3, 0.66, 0, 0.83, -0.02, 20, true, Math.PI * 0.66, Math.PI * 0.68), m.seat);
  piece(drum(0.3, 0.3, 0.04, 0, 1.17, -0.02, 20, false, Math.PI * 0.66, Math.PI * 0.68), m.seat);
  piece(drum(0.37, 0.37, 0.3, 0, 0.62, -0.02, 20, true, Math.PI * 0.6, Math.PI * 0.8), m.shell);
  const wood = std('#6E4326', { rough: 0.5, side: THREE.DoubleSide });
  const armTop = basic('#FFFFFF');
  armTop.map = canvas(64, 128, (pen, w, h) => {
    pen.fillStyle = '#1A1B1F';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i += 1) {
      pen.fillStyle = JEWELS[(i * 2 + 1) % JEWELS.length];
      pen.fillRect(w * 0.14, h * (0.08 + i * 0.23), w * 0.3, h * 0.13);
      pen.fillStyle = '#C9CDD2';
      pen.fillRect(w * 0.56, h * (0.08 + i * 0.23), w * 0.3, h * 0.13);
    }
  });
  for (const side of [1, -1]) {
    piece(block(0.17, 0.26, 0.68, side * 0.37, 0.46, 0.08), m.shell);
    // The wooden top of the arm, and the panel of rocker switches let into its forward end.
    piece(block(0.18, 0.03, 0.7, side * 0.37, 0.605, 0.08), wood);
    const arm = piece(new THREE.PlaneGeometry(0.12, 0.22), armTop);
    arm.rotation.x = -Math.PI / 2;
    arm.position.set(side * 0.37, 0.622, 0.28);
    // The panel at the arm's end, tipped up toward the captain.
    piece(block(0.15, 0.05, 0.16, side * 0.37, 0.64, 0.45, 0, 0.35), m.shell);
    const end = piece(new THREE.PlaneGeometry(0.12, 0.13), armTop);
    end.rotation.x = -Math.PI / 2 + 0.35;
    end.position.set(side * 0.37, 0.67, 0.45);
  }

  // ---- the helm and navigation console, and its two chairs ----
  const helmMat = basic('#FFFFFF');
  helmMat.map = canvas(1024, 200, (pen, w, h) => {
    drawTop(pen, w, h, 9);
    pen.fillStyle = '#05070B';
    pen.fillRect(w * 0.4, 0, w * 0.2, h);
  });
  const side = new THREE.Shape([[-HELM.deep / 2, 0], [HELM.deep / 2, 0], [HELM.deep / 2, HELM.back], [-HELM.deep / 2, HELM.front]].map(([u, y]) => new THREE.Vector2(u, y)));
  const body = new THREE.ExtrudeGeometry(side, { depth: HELM.half * 2, bevelEnabled: false });
  body.rotateY(Math.PI / 2);
  body.translate(CX - HELM.half, WELL, HELM.z);
  kit.add(m.helm, body);
  kit.add(m.trim, block(HELM.half * 2 + 0.04, 0.06, HELM.deep + 0.04, CX, WELL + 0.03, HELM.z));
  const slope = Math.atan2(HELM.front - HELM.back, HELM.deep);
  const helmTop = new THREE.Mesh(new THREE.PlaneGeometry(HELM.half * 2 - 0.04, Math.hypot(HELM.deep, HELM.front - HELM.back) - 0.03), helmMat);
  helmTop.rotation.x = -Math.PI / 2 - slope;
  helmTop.position.set(CX, WELL + (HELM.front + HELM.back) / 2 + 0.004, HELM.z);
  zone.add(helmTop);
  // The raised housing in the middle, between helmsman and navigator: the scanner rises out of its
  // top, and its face toward the captain holds the row of lit session keys.
  const hy = (HOUSING.low + HOUSING.top) / 2;
  kit.add(m.helm, block(HOUSING.half * 2, HOUSING.top - HOUSING.low, HOUSING.deep, CX, hy, HELM.z));
  kit.add(m.frame, block(HOUSING.half * 2 - 0.04, HOUSING.top - HOUSING.low - 0.05, 0.01, CX, hy, HELM.z - HOUSING.deep / 2 - 0.004));
  kit.add(m.trim, block(HOUSING.half * 2 + 0.02, 0.02, HOUSING.deep + 0.02, CX, HOUSING.top, HELM.z));
  const keys = [];
  for (let i = 0; i < KEYS; i += 1) {
    const material = basic('#202022');
    const key = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.075, 0.02), material);
    key.position.set(CX + 0.15 - (i % 3) * 0.15, HOUSING.top - 0.07 - Math.floor(i / 3) * 0.1, HELM.z - HOUSING.deep / 2 - 0.012);
    key.name = `enterprise-bridge-key-${i + 1}`;
    zone.add(key);
    keys.push(key);
  }
  // The two halves that can be worked: the helm to port, the navigation to starboard.
  const helmPart = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.4), new THREE.MeshBasicMaterial({ visible: false }));
  helmPart.position.set(CX + 0.72, WELL + 0.74, HELM.z);
  helmPart.name = 'enterprise-bridge-helm';
  zone.add(helmPart);
  const navPart = helmPart.clone();
  navPart.position.x = CX - 0.72;
  navPart.name = 'enterprise-bridge-nav';
  zone.add(navPart);
  // Under the keys on the housing's face, the ship's way: WARP FACTOR 1, 2, 3 as it climbs.
  const wayMap = canvas(512, 72, (pen, w, h) => drawWay(pen, w, h, 'DOCKED', 0));
  const way = new THREE.Mesh(new THREE.PlaneGeometry(HOUSING.half * 2 - 0.08, 0.06), basic('#FFFFFF'));
  way.material.map = wayMap;
  way.position.set(CX, HOUSING.top - 0.25, HELM.z - HOUSING.deep / 2 - 0.007);
  way.rotation.y = Math.PI;
  zone.add(way);
  // The navigation screen, standing on the back of the navigation half by the housing and tipped
  // toward the captain: part of the navigation control, so it can be pointed at from the captain's
  // chair. It stands toward the middle, as seen from the chair just left of the card that comes up
  // in orbit, which covers the outer end of the console, so flying home is a point and F away.
  const navMap = canvas(320, 180, (pen, w, h) => drawNav(pen, w, h, 'DOCKED', 0, 'docked'));
  const navScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.24), basic('#FFFFFF'));
  navScreen.material.map = navMap;
  navScreen.name = 'enterprise-bridge-nav-screen';
  navScreen.position.set(0.24, 0.3, 0.155);
  navScreen.rotation.set(0.25, Math.PI, 0);
  navPart.add(navScreen);
  const navCase = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.29, 0.05), m.frame);
  navCase.position.set(0.24, 0.3, 0.19);
  navCase.rotation.x = 0.25;
  navPart.add(navCase);
  // The scanner that rises out of the housing.
  const scanner = new THREE.Group();
  scanner.position.set(CX, HOUSING.top, HELM.z + 0.1);
  zone.add(scanner);
  const scanFace = canvas(128, 96, (pen, w, h) => drawGraphic(pen, w, h, 2, 1));
  const scanBox = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.12), m.frame);
  scanBox.position.y = 0.11;
  scanner.add(scanBox);
  const scanGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.18), basic('#FFFFFF'));
  scanGlass.material.map = scanFace;
  scanGlass.position.set(0, 0.11, -0.061);
  scanGlass.rotation.y = Math.PI;
  scanner.add(scanGlass);
  scanner.scale.y = 0.15;
  for (const s of [1, -1]) stool(kit, m, [CX + s * 0.62, WELL, HELM.z - 0.72], Math.PI, true);

  // ---- the turbolift doors in the aft wall, in their alcove ----
  const doorMat = std(PAINT.door, { rough: 0.5, side: THREE.DoubleSide });
  kit.add(m.frame, block(DOOR.half * 2 + 0.5, CEILING - CY - DOOR.tall, 0.3, CX, (CEILING + CY + DOOR.tall) / 2, DOOR.z + 0.1));
  for (const s of [1, -1]) {
    kit.add(m.trim, block(0.22, DOOR.tall, 0.9, CX + s * (DOOR.half + 0.13), CY + DOOR.tall / 2, DOOR.z + 0.5));
    kit.add(m.wall, block(0.12, CEILING - CY, 1.0, CX + s * 1.0, (CEILING + CY) / 2, DOOR.z + 0.48));
  }
  kit.add(m.floor, block(DOOR.half * 2, 0.02, 0.9, CX, CY - 0.01, DOOR.z + 0.45));
  const leaves = [1, -1].map((s) => {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(DOOR.half, DOOR.tall, 0.06), doorMat);
    leaf.position.set(CX + s * DOOR.half / 2, CY + DOOR.tall / 2, DOOR.z + 0.04);
    leaf.userData.shut = leaf.position.x;
    leaf.userData.side = s;
    zone.add(leaf);
    return leaf;
  });
  // Beyond the doors, until the car is there: a dark well of the shaft.
  kit.add(m.frame, block(DOOR.half * 2, DOOR.tall, 0.04, CX, CY + DOOR.tall / 2, Math.min(DOOR.z - 0.9, SHAFT_Z - 1.05)));

  kit.into(zone);

  // ---- the tribble, wherever it was last found ----
  const nest = Math.round(recall('tribble', 0)) % NESTS.length;
  const tribble = findable(zone, 'find:enterprise-tribble', NESTS[nest].at, [0.2, 0.12, 0.2]);
  const furMat = std('#FFFFFF', { rough: 1, flat: false });
  furMat.map = canvas(128, 64, drawFur);
  const fluff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 2), furMat);
  fluff.scale.set(1.15, 0.7, 1);
  fluff.position.y = 0.05;
  tribble.add(fluff);

  // ---- the light ----
  const lights = LAMPS.map((lamp) => {
    const light = new THREE.PointLight(lamp.color, lamp.power, lamp.reach, 1.3);
    light.position.set(...lamp.at);
    light.userData.white = new THREE.Color(lamp.color);
    light.userData.power = lamp.power;
    zone.add(light);
    return light;
  });
  const fill = new THREE.HemisphereLight('#E6E0EE', '#2A2630', FILL);
  fill.userData.sky = fill.color.clone();
  zone.add(fill);

  const own = {
    lights,
    fill,
    beacons,
    alertMat,
    domeMat,
    lamps,
    lampsAt,
    leaves,
    scanner,
    glow: glowMat,
    overlay,
    listing,
    orbitPanel,
    column,
    strip,
    stripMap,
    phasers,
    phaserMat,
    readings,
    uppers,
    sweeps,
    traces,
    engBars,
    wayMap,
    navMap,
    keys,
    tribble,
    fluff,
    nest,
    level: 1,
    drill: 0,
    spin: 0,
    drawn: '',
    tick: -1,
    alert: '',
    keyed: '',
    stripName: null,
  };
  current = own;
  return own;
}

// A bridge chair: the black round seat on its silver stalk, with a low back.
function stool(kit, m, [x, y, z], facing, backed) {
  kit.add(m.silver, drum(0.2, 0.22, 0.04, x, y + 0.02, z, 14));
  kit.add(m.silver, drum(0.04, 0.04, 0.42, x, y + 0.23, z, 8));
  kit.add(m.seat, drum(0.24, 0.24, 0.09, x, y + 0.48, z, 16));
  if (backed) {
    const back = drum(0.25, 0.25, 0.22, 0, 0, 0, 12, true, -0.75, 1.5);
    back.rotateY(facing);
    back.translate(x, y + 0.66, z);
    kit.add(m.seat, back);
  }
}

///////////////
// Controls
///////////////

// The bridge's parts as last built, so a key of the helm can say which session it holds.
let current = null;
const keyed = (i) => current?.listed?.[i] ?? null;

// Mark a find made the first time it is worked.
const finding = (id) => (p) => {
  if (p >= 1) found(id);
};

export const controls = [
  {
    id: 'bridge-chair',
    part: 'enterprise-bridge-chair',
    kind: 'seat',
    act: 'sit',
    label: "Captain's chair: sit",
    seat: { eye: SEAT.eye, look: SEAT.look, helm: true, stand: SEAT.stand },
  },
  {
    id: 'bridge-helm',
    part: 'enterprise-bridge-helm',
    kind: 'console',
    act: 'depart',
    label: 'Helm: take off',
    seconds: 1.6,
    move: (p, own) => {
      if (own?.scanner) own.scanner.scale.y = 0.15 + 0.85 * Math.sin(Math.PI * Math.min(1, p * 1.4)) ** 0.5;
    },
  },
  {
    id: 'bridge-nav',
    part: 'enterprise-bridge-nav',
    kind: 'console',
    act: 'home',
    label: 'Navigation: fly home',
    seconds: 1.6,
    move: (p, own) => {
      if (own?.scanner) own.scanner.scale.y = 0.15 + 0.85 * Math.sin(Math.PI * Math.min(1, p * 1.4)) ** 0.5;
    },
  },
  // The session keys in the helm: each opens the window of the session lit in it.
  ...Array.from({ length: KEYS }, (_, i) => ({
    id: `bridge-key-${i + 1}`,
    part: `enterprise-bridge-key-${i + 1}`,
    kind: 'key',
    act: 'sessions',
    label: `Helm key ${i + 1}: open this session`,
    tip: () => {
      if (current?.empty) return `Helm key ${i + 1}: ${EMPTY.join(' ')}`;
      const entry = keyed(i);
      return entry ? `Helm key ${i + 1}: ${entry.name}, ${(WORD[entry.status] ?? WORD.unknown).toLowerCase()}. Open it` : `Helm key ${i + 1}: no session`;
    },
    seconds: 0.5,
    session: () => keyed(i)?.key ?? null,
    move: (p, own) => {
      const key = own?.keys?.[i];
      if (key) key.position.z = HELM.z - HOUSING.deep / 2 - 0.012 + 0.012 * bump(p);
    },
  })),
  {
    id: 'bridge-science',
    part: 'enterprise-bridge-science',
    kind: 'console',
    act: 'scanner',
    label: "Spock's viewer: look outside",
    seconds: 0.9,
    move: (p, own) => {
      if (own?.glow) own.glow.color.set('#6FC0FF').multiplyScalar(1 + 1.5 * Math.sin(Math.PI * p));
      finding('spock-viewer')(p);
    },
  },
  {
    id: 'bridge-comms',
    part: 'enterprise-bridge-comms',
    kind: 'console',
    act: 'sessions',
    label: 'Communications: the sessions',
    seconds: 0.6,
  },
  {
    id: 'bridge-earpiece',
    part: 'enterprise-bridge-earpiece',
    kind: 'earpiece',
    act: 'reply',
    label: "Uhura's earpiece: hailing frequencies open. Write a reply",
    seconds: 0.8,
    move: (p, own) => {
      if (own?.glow) own.glow.color.set('#6FC0FF').multiplyScalar(1 + 1.2 * bump(p));
      finding('uhura-earpiece')(p);
    },
  },
  {
    id: 'bridge-weapons',
    part: 'enterprise-bridge-station-weapons',
    kind: 'console',
    label: 'Weapons: fire phasers',
    seconds: 1.4,
    move: (p, own) => {
      if (!own?.phasers) return;
      const on = p > 0.05 && p < 0.95;
      for (const beam of own.phasers) beam.visible = on;
      own.phaserMat.opacity = on ? 0.55 + 0.45 * Math.abs(Math.sin(p * 40)) : 0;
    },
  },
  {
    id: 'bridge-damage',
    part: 'enterprise-bridge-station-damage-control',
    kind: 'console',
    label: "Damage control: run down the ship's sections",
    seconds: 2.4,
    move: (p, own) => {
      const upper = own?.uppers?.find((entry) => entry.kind === 'ship');
      if (upper) redraw(upper.map, (pen, w, h) => drawUpper(pen, w, h, 'ship', p < 1 ? p : -1));
    },
  },
  {
    id: 'bridge-engineering',
    part: 'enterprise-bridge-station-engineering',
    kind: 'console',
    label: 'Engineering: power to the bars',
    seconds: 2.0,
    move: (p, own) => {
      if (own?.engBars) redraw(own.engBars, (pen, w, h) => drawGraphic(pen, w, h, 0, 9, bump(p)));
    },
  },
  {
    id: 'bridge-environmental',
    part: 'enterprise-bridge-station-environmental',
    kind: 'console',
    label: 'Environmental: step the lights',
    seconds: 0.5,
    move: (p, own, state) => {
      if (own) own.level = LEVELS[(state?.count ?? 0) % LEVELS.length];
    },
  },
  {
    id: 'bridge-security',
    part: 'enterprise-bridge-station-security',
    kind: 'console',
    label: 'Security: red alert drill',
    seconds: 4,
    move: (p, own) => {
      if (own) own.drill = p < 1 ? 1 : 0;
    },
  },
  {
    id: 'bridge-sensors',
    part: 'enterprise-bridge-station-sensors',
    kind: 'console',
    label: 'Sensors: sweep',
    seconds: 1.5,
    move: (p, own) => {
      if (own) own.spin = p < 1 ? 1 : 0;
    },
  },
  {
    id: 'bridge-tribble',
    part: 'find:enterprise-tribble',
    kind: 'find',
    label: 'A tribble. It purrs, and will not stay put',
    tip: () => `A tribble, on ${NESTS[current?.nest ?? 0].where}. It purrs, and will not stay put`,
    seconds: 1.4,
    move: (p, own) => {
      if (!own?.tribble) return;
      own.fluff.scale.set(1.15 + 0.08 * Math.sin(p * 60) * bump(p), 0.7 + 0.06 * Math.cos(p * 50) * bump(p), 1);
      if (p >= 1) {
        found('tribble');
        own.nest = (own.nest + 1) % NESTS.length;
        keep('tribble', own.nest);
        own.tribble.position.set(...NESTS[own.nest].at);
      }
    },
  },
];

///////////////
// Every frame aboard
///////////////

const red = new THREE.Color();
const tint = new THREE.Color();
const UNLIT = new THREE.Color('#202022');

export function idle(t, own, drive = {}) {
  if (!own?.lights) return;
  const phase = drive.phase ?? 'docked';
  const sessions = drive.sessions ?? [];
  const cloister = !!drive.cloister;
  const alert = cloister || own.drill > 0;
  const dt = Math.min(0.1, Math.max(0, t - (own.was ?? t)));
  own.was = t;
  own.empty = !!drive.empty;

  // Red alert: the lamps turn red and pulse, the beacons by the viewer flash. Otherwise the lamps
  // burn at the level environmental set, tinted a little by the system's sun in orbit.
  const pulse = alert ? 0.55 + 0.45 * Math.max(0, Math.sin(t * Math.PI * 1.6)) : 1;
  const sky = phase === 'orbit' && drive.sky ? drive.sky : '';
  const look = `${alert ? Math.round(pulse * 20) : -1}|${own.level}|${sky}`;
  if (look !== own.alert) {
    own.alert = look;
    if (sky) tint.set(sky);
    for (const light of own.lights) {
      if (alert) light.color.copy(red.copy(light.userData.white).lerp(ALERT, 0.7));
      else light.color.copy(light.userData.white).lerp(sky ? tint : light.userData.white, 0.3);
      light.intensity = light.userData.power * (alert ? 0.2 + 0.45 * pulse : own.level);
    }
    own.fill.color.copy(alert ? red.copy(own.fill.userData.sky).lerp(ALERT, 0.6) : own.fill.userData.sky);
    if (!alert && sky) own.fill.color.lerp(tint, 0.25);
    own.fill.intensity = FILL * (alert ? 0.2 + 0.25 * pulse : Math.min(1.15, own.level));
    own.alertMat.color.set(alert ? (pulse > 0.75 ? '#FF3A24' : '#7A1A12') : '#4A0F0C');
    own.domeMat.color.set(alert ? '#6A2622' : DOME).multiplyScalar((alert ? 1 : Math.min(1.1, 0.5 + 0.5 * own.level)) * (phase === 'jump' ? 0.72 : 1));
  }

  // At warp: the helm and the navigation screen step up through the warp factors with the jump,
  // the engineering station's power bars run up, and the dome's light dims a little.
  if (phase === 'jump') own.jumpAt ??= t;
  else own.jumpAt = null;
  const warp = phase === 'jump' ? factor((t - own.jumpAt) / WARP_SECONDS) : 0;
  const wayNow = `${wayWords(phase, warp)}|${phase}`;
  if (wayNow !== own.way) {
    own.way = wayNow;
    const words = wayWords(phase, warp);
    redraw(own.wayMap, (pen, w, h) => drawWay(pen, w, h, words, warp));
    redraw(own.navMap, (pen, w, h) => drawNav(pen, w, h, words, warp, phase));
    if (phase === 'jump' || own.powered) {
      own.powered = phase === 'jump';
      redraw(own.engBars, (pen, w, h) => drawGraphic(pen, w, h, 0, 9, phase === 'jump' ? 0.25 + 0.25 * warp : 0));
    }
    own.alert = '';
  }

  // The lamps along the consoles blink: quicker in flight.
  const away = phase !== 'docked' && phase !== 'orbit';
  const tick = Math.floor(t * (away ? 6 : 2));
  if (tick !== own.tick) {
    own.tick = tick;
    own.lampsAt.forEach((lamp, i) => {
      const off = (i * 7 + tick * 3) % (away ? 3 : 5) === 0;
      own.lamps.setColorAt(i, off ? UNLIT : red.set(alert && i % 4 === 0 ? '#FF3A24' : lamp.color));
    });
    own.lamps.instanceColor.needsUpdate = true;
  }

  // The trace runs, and the sweep turns over the radar grid: fast once sensors is worked.
  for (const map of own.traces) map.offset.x = (t * 0.12) % 1;
  own.turned = (own.turned ?? 0) + dt * (own.spin ? 9 : 1.4);
  for (const { mesh } of own.sweeps) mesh.rotation.z = -own.turned;

  // The turbolift doors slide apart as the owner comes near them, at the same pace whatever the
  // frame rate.
  const feet = drive.feet;
  const near = feet ? Math.hypot(feet.x - CX, feet.z - DOOR.z) < 2.0 && Math.abs(feet.y - CY) < 1 : false;
  for (const leaf of own.leaves) {
    const open = leaf.userData.open ?? 0;
    const next = Math.max(0, Math.min(1, open + dt * (near ? 3.6 : -2.4)));
    if (next === open) continue;
    leaf.userData.open = next;
    leaf.position.x = leaf.userData.shut + leaf.userData.side * DOOR.half * 0.95 * smooth(next);
  }

  // The panel over the viewer: shown docked, narrowed to a column in orbit, put away for the
  // flight itself. The strip at its foot names who needs the owner, while anyone does.
  own.overlay.visible = phase === 'docked';
  own.orbitPanel.visible = phase === 'orbit';
  const blocked = cloister ? ranked(sessions).find((entry) => entry.status === 'blocked') : null;
  own.strip.visible = !!blocked;
  if (blocked) {
    if (blocked.name !== own.stripName) {
      own.stripName = blocked.name;
      redraw(own.stripMap, (pen, w, h) => drawAlertStrip(pen, w, h, blocked.name));
    }
    own.strip.material.opacity = 0.75 + 0.25 * pulse;
  }

  // The session keys in the helm, one for each session in the colour of its state; a session
  // that needs the owner blinks.
  const blink = Math.floor(t * 2) % 2 === 0;
  own.listed = sessions.slice(0, KEYS);
  const keyedNow = JSON.stringify([own.empty, blink && sessions.some((entry) => entry.status === 'blocked'), own.listed.map((entry) => [entry.key, entry.status])]);
  if (keyedNow !== own.keyed) {
    own.keyed = keyedNow;
    own.keys.forEach((key, i) => {
      const entry = own.empty ? null : own.listed[i];
      if (!entry) key.material.color.copy(UNLIT);
      else if (entry.status === 'blocked' && !blink) key.material.color.set('#5A1410');
      else key.material.color.set(STATE[entry.status] ?? STATE.unknown);
    });
  }

  // The sessions, on the stations and over the viewer: redrawn only when they change.
  const flashing = cloister && blink;
  const key = JSON.stringify([own.empty, cloister, flashing, phase === 'orbit', sessions.map((entry) => [entry.key, entry.name, entry.status, entry.ctx ?? null])]);
  if (key !== own.drawn) {
    own.drawn = key;
    const shown = { sessions, empty: own.empty, cloister, blink: flashing, orbit: phase === 'orbit' };
    for (const { map, reads } of own.readings) redraw(map, (pen, w, h) => drawReading(pen, w, h, reads, shown));
    redraw(own.listing, (pen, w, h) => drawPanel(pen, w, h, shown));
    redraw(own.column, (pen, w, h) => drawPanel(pen, w, h, shown));
  }
}
