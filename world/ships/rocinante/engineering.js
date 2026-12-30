// The reactor deck, as the show has it (frame 21 of the reference board): modelled in Blender
// (blender/engineering.py, engineering.glb) and put into the room here. The ladder comes down onto a
// lit landing between dark panelled bays; past it the deck runs round the reactor, with its ring of
// lamps and the terminal on its crank.
//
// What this file adds to the model is what moves, lights up or changes: the lamps that light the
// room, what the terminal reads, and the ring, which breathes with the reactor.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS       from plan.js
//   build({ zones, parts })  fills engineering's zone and returns what idle moves
//   controls                 the ladder up and the terminal
//   idle(t, own, drive)      the ring, and the lamps in battle
import { AREAS as ALL, DOORWAYS as WAYS, ENGINEERING, SHOP } from './plan.js';
import { hitBox } from './kit.js';
import { read, deckModel, roomLamps, livePane } from './model.js';
import { readings, redraw } from './faces.js';
import { glowing, castOf, lit } from './cast.js';

export const AREAS = ALL.engineering;
export const DOORWAYS = WAYS.engineering;

const BYTES = await read(new URL('./engineering.glb', import.meta.url));
const MAPS = { panel_map: ['engineering-panel', 1], plate_map: ['engineering-plate', 1], tread_map: ['engineering-tread', 1] };  // blender/<name>-color.jpg and -normal.jpg, and the metres a tile covers

// The lamps that light the room, at the model's own fittings: the cyan strips along the head of
// either bay, the three pilots over the landing, the blue washes under the deck, the reactor's ring,
// the warm lamps low on the pier, and the strips' light on the far end.
const ROOM_LAMPS = [
  { at: [-2.6, 2.5, 0.1], color: '#28C4EC', power: 3.4, reach: 5.5 },
  { at: [1.9, 2.6, 0.2], color: '#28C4EC', power: 3.4, reach: 5.5 },
  { at: [-0.3, 2.55, -0.65], color: '#D8D8B8', power: 4.4, reach: 4 },
  { at: [-2.5, -0.55, 0.0], color: '#2787FF', power: 1.0, reach: 3 },
  { at: [1.9, -0.55, 0.1], color: '#2787FF', power: 0.9, reach: 3 },
  { at: [-1.56, 1.9, 1.79], color: '#AFCFFF', power: 1.1, reach: 2.4 },
  { at: [-1.4, 0.35, 2.95], color: '#FFE0C4', power: 0.9, reach: 2.4 },
  { at: [-0.4, 0.5, 2.2], color: '#FFE0C4', power: 0.6, reach: 2.2 },
  { at: [-2.7, 1.7, 3.3], color: '#4F9CBC', power: 2.6, reach: 3.6 },
  { at: [0.6, 2.3, 3.4], color: '#6FB4C8', power: 4.2, reach: 7 },
];
const WHITE = [2, 5, 6, 7];                         // the landing's, the ring's and the warm lamps, which stay as they are at battle stations
const BATTLE = /^lamp(Cyan|Cells|Blue|Pilot)/;

// The terminal's glass, long side up its slope: `u` across it from the reader's left, `v` up it.
const [FOOT, ACROSS, UP] = [[-0.682, 1.451, 0.972], [0.091, 0.026, 0.206], [0.289, 0.404, -0.179]];
const GLASS = { point: (u, v) => FOOT.map((at, d) => at + ACROSS[d] * u + UP[d] * v), out: [-0.73, 0.63, 0.25], columns: 1 };
const TITLE = 'REACTOR STATUS';

export function build({ zones, parts }) {
  const zone = zones.engineering;
  const model = deckModel(zone, BYTES, { at: ENGINEERING.at, maps: MAPS });
  const { root, materials } = model;
  const own = { model, burnAt: null, lights: roomLamps(zone, ENGINEERING.at, ROOM_LAMPS), glows: glowing(materials, BATTLE), ring: materials.lampRing, ringRest: materials.lampRing.color.clone() };
  parts.spine.lights.engineering = own.lights;      // spine.js's idle gives them the ship's cast with every other deck's
  own.monitor = livePane(root, GLASS, readings(TITLE, 'CONTAINMENT NOMINAL'), { off: 0.004, ppm: 1100 });
  hitBox(root, 'roci-reactor-status', 0.4, 0.45, 0.4, ...GLASS.point(0.5, 0.5));
  hitBox(root, 'roci-engineering-up', 0.6, 1.9, 0.16, 0, 1.3, 0);
  return own;
}

export const controls = [
  { id: 'engineering-up', part: 'roci-engineering-up', kind: 'ladder', act: 'go', label: 'Climb up to the machine shop', to: SHOP.fromBelow },
  {
    id: 'reactor-status', part: 'roci-reactor-status', kind: 'button', label: 'Reactor: check containment',
    move(p, own, state) {
      if (p === 1) redraw(own?.monitor, readings(TITLE, state.on ? 'SELF-CHECK PASSED' : 'CONTAINMENT NOMINAL', state.on));
    },
  },
];

export function idle(t, own, drive = {}) {
  if (!own?.lights) return;
  lit(own, castOf(t, own, drive), (i) => WHITE.includes(i));
  own.ring.color.copy(own.ringRest).multiplyScalar(0.87 + 0.13 * Math.sin(t * 1.4));
}
