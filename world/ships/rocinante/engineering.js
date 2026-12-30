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
import { THREE, canvasTex } from '../../../storyboard/rig.js';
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
// either bay, the three pilots' light on the landing, the blue washes under the deck, the reactor's
// ring, the warm lamps low on the pier, and the strips' light on the far end.
const ROOM_LAMPS = [
  { at: [-2.6, 2.5, 0.4], color: '#3CCBD6', power: 5.0, reach: 5.5 },
  { at: [1.9, 2.6, 0.6], color: '#3CCBD6', power: 3.8, reach: 5.5 },
  { at: [-0.3, 1.75, -0.65], color: '#D8DCC4', power: 8.0, reach: 4.5 },
  { at: [-2.5, -0.55, 0.0], color: '#2787FF', power: 1.8, reach: 3 },
  { at: [1.9, -0.55, 0.1], color: '#2787FF', power: 2.2, reach: 3.4 },
  { at: [-1.56, 1.9, 1.79], color: '#AFCFFF', power: 1.1, reach: 2.4 },
  { at: [-1.4, 0.35, 2.95], color: '#FFE0C4', power: 1.8, reach: 2.4 },
  { at: [-0.4, 0.5, 2.2], color: '#FFE8D0', power: 1.6, reach: 2.6 },
  { at: [-2.7, 1.7, 3.3], color: '#58A8AE', power: 4.0, reach: 4 },
  { at: [0.6, 2.3, 3.4], color: '#78BCC0', power: 6.2, reach: 7 },
];
const WHITE = [2, 5, 6, 7];                         // the landing's, the ring's and the warm lamps, which stay as they are at battle stations
const BATTLE = /^lamp(Cyan|Cells|Blue|Pilot)/;

// The reactor's jacket is polished steel, which shows the room round it: the dark bays, the cyan strips
// drawn out down its side, the paler pier and the warm lamps low before it. A picture of them as seen
// from the drum, all the way round (its middle toward +x, +z three quarters across) and from overhead
// down to underfoot.
const JACKET = { nickel: ['#4E626B', 0.3], spun: ['#6F9098', 0.28], rim: ['#5A747C', 0.3], collar: ['#2A3A42', 0.3] };
const PAINT = {
  ...Object.fromEntries(Object.entries(JACKET).map(([name, [color, rough]]) => [name, { color, finish: [rough, 0.84] }])),
  plate_map: { color: '#C8D0C6' },                    // the landing's plate, paler than the file has it, as the pilots light it
};
const MIRROR = 4;                                    // how strongly it shows it
function surroundings(pen, w, h) {
  pen.fillStyle = '#06141A';
  pen.fillRect(0, 0, w, h);
  const wash = (x, y, rx, ry, color) => {
    pen.save();
    pen.translate(w * x, h * y);
    pen.scale(w * rx, h * ry);
    const light = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
    light.addColorStop(0, color);
    light.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = light;
    pen.fillRect(-1, -1, 2, 2);
    pen.restore();
  };
  wash(0.5, 0.05, 0.6, 0.35, 'rgba(40,110,122,0.7)');
  wash(0.84, 0.50, 0.035, 0.42, 'rgba(130,190,200,0.85)');
  wash(0.93, 0.50, 0.02, 0.4, 'rgba(60,140,150,0.8)');
  wash(0.55, 0.50, 0.018, 0.4, 'rgba(120,215,230,0.95)');
  wash(0.48, 0.55, 0.05, 0.4, 'rgba(30,80,120,0.7)');
  wash(0.80, 0.80, 0.10, 0.22, 'rgba(255,226,196,0.95)');
  wash(0.62, 0.86, 0.10, 0.16, 'rgba(190,175,150,0.6)');
  pen.fillStyle = '#16D6F2';
  for (const x of [0.12, 0.33]) pen.fillRect(w * x, h * 0.33, w * 0.12, h * 0.03);
}

// The terminal's glass, long side up its slope: `u` across it from the reader's left, `v` up it.
const [FOOT, ACROSS, UP] = [[-0.682, 1.451, 0.972], [0.091, 0.026, 0.206], [0.289, 0.404, -0.179]];
const GLASS = { point: (u, v) => FOOT.map((at, d) => at + ACROSS[d] * u + UP[d] * v), out: [-0.73, 0.63, 0.25], columns: 1 };
const TITLE = 'REACTOR STATUS';

export function build({ zones, parts }) {
  const zone = zones.engineering;
  const model = deckModel(zone, BYTES, { at: ENGINEERING.at, maps: MAPS, paint: PAINT });
  const { root, materials } = model;
  const own = { model, burnAt: null, lights: roomLamps(zone, ENGINEERING.at, ROOM_LAMPS), glows: glowing(materials, BATTLE), ring: materials.lampRing, ringRest: materials.lampRing.color.clone() };
  own.jacket = Object.keys(JACKET).map((name) => materials[name]);
  const round = globalThis.document ? canvasTex(512, 256, surroundings) : null;
  if (round) round.mapping = THREE.EquirectangularReflectionMapping;
  for (const material of own.jacket) Object.assign(material, { envMap: round, envMapIntensity: MIRROR, vertexColors: false });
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
  const cast = castOf(t, own, drive);
  lit(own, cast, (i) => WHITE.includes(i));
  for (const material of own.jacket) material.envMapIntensity = cast.battle ? 0.3 * MIRROR : MIRROR;  // the cyan it shows is out at battle stations
  own.ring.color.copy(own.ringRest).multiplyScalar(0.87 + 0.13 * Math.sin(t * 1.4));
}
