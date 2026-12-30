// The service passage aft (19, 31, 52): modelled in Blender over its stills (blender/passage.py,
// passage.glb) and put into the ship here. The vault of lit green panels from the hatch room, the arch
// at its end, and across it the wide passage between banks of dark red louvres, with the service wall,
// its consoles and its chamfered hatch.
//
// What this file adds to the model: the two doorways at the cross passage's far end, which no still
// looks at, onto the quarters and the engine room; the door from the hatch room; and the service
// consoles' lamps, which step in turn.
//
// What this file gives, as every part of the inside does (stock.js, rooms): AREAS and DOORWAYS (plan.js
// OWN), build, and idle, which works the door and the lamps. The hatch to the supply closet is worked
// by the closet's control (quarters.js).
import { hash } from './kit.js';
import { roomModel, read, sketch } from './model.js';
import { door, slide } from './doors.js';
import { OWN, PLACES, QUARTERS_DOOR, ENGINE_DOOR } from './plan.js';

export const { areas: AREAS, doorways: DOORWAYS } = OWN.passage;

const BYTES = await read(new URL('./passage.glb', import.meta.url));
const TONE = { case: '#444948', edge: '#181C1D', wall: '#6E876A', trim: '#798E89' };
const LAMPS = ['lampSignal', 'lampRuby'];

// The far end wall, in the model's metres, and its doorways: [middle along z, width, height].
const END = [-9.75, -9.36];
const along = ([x]) => PLACES.passage.at[0] - x;
const OPENINGS = [QUARTERS_DOOR, ENGINE_DOOR].map(({ at, span }) => [along(at), ...span]);

export function build({ zones, parts }) {
  const zone = zones.passage;
  const model = roomModel(zone, BYTES, {
    place: PLACES.passage,
    name: 'passage',
    apart: LAMPS,
    cut: OPENINGS.map(([z, wide, high]) => [END, [0.004, high], [z - wide / 2, z + wide / 2]]),
  });
  const kit = sketch();
  // The doorways' frames, as the side hatch's: a dark edge round a grey case.
  for (const [z, wide, high] of OPENINGS) {
    for (const side of [-1, 1]) {
      const at = z + side * (wide / 2 - 0.006);                 // a hair proud of the leaf's own edge
      kit.box([-9.6, 0, at], [-9.4, high + 0.13, at + side * 0.13], TONE.case);
      kit.box([-9.4, 0, at], [-9.385, high, at + side * 0.03], TONE.edge);
    }
    kit.box([-9.6, high - 0.006, z - wide / 2 - 0.01], [-9.4, high + 0.126, z + wide / 2 + 0.01], TONE.case);
    kit.box([-9.4, high - 0.006, z - wide / 2 - 0.03], [-9.385, high + 0.03, z + wide / 2 + 0.03], TONE.edge);
    kit.box([-9.77, -0.03, z - wide / 2 + 0.004], [-9.36, 0.004, z + wide / 2 - 0.004], TONE.edge);
  }
  // Round the hatch room's door, which is narrower than the passage's own way in.
  const [half, high] = [0.63, 2.32];
  for (const side of [-1, 1]) {
    kit.box([side * half, 0, -0.05], [side * 1.08, 2.42, -0.01], TONE.wall);
    kit.box([side * half, 0, -0.01], [side * (half + 0.07), high + 0.07, 0.02], TONE.trim);
  }
  kit.box([-half, high, -0.05], [half, 2.42, -0.01], TONE.wall);
  kit.box([-half, high, -0.01], [half, high + 0.07, 0.02], TONE.trim);
  kit.box([-half - 0.02, -0.03, -0.22], [half + 0.02, -0.001, 0.02], TONE.edge);
  kit.done(model.root, 'pe-passage-openings', model.paint);
  return {
    model,
    lamps: LAMPS.map((name) => ({ material: model.lamps[name], rest: model.lamps[name].color.clone() })),
    doors: [door('passage', [{ node: parts.hatch.model.nodes.door_passage, run: [0, -1.3] }])],
    last: null,
    tick: null,
  };
}

export const controls = [];

export function idle(t, own, drive = {}) {
  if (!own?.doors) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  slide(own.doors, drive.feet, dt);
  // The service lamps step in turn, quicker in flight.
  const tick = Math.floor(t * (['lift', 'jump', 'drop', 'land'].includes(drive.phase) ? 4 : 1.2));
  if (tick === own.tick) return;
  own.tick = tick;
  own.lamps.forEach(({ material, rest }, k) => material.color.copy(rest).multiplyScalar(hash(tick * 5 + k * 3) > 0.3 ? 1 : 0.45));
}
