// The machine shop, as the show has it (frames 44 and 45 of the reference board): modelled in Blender
// (blender/shop.py, shop.glb) and put into the room here. The repair bay by its entry, with the lit
// bench, the honeycomb and the stores' racks; the working platform up its six steps; the steep stair
// and the bridge to the mezzanine; and the machine hall under its fan of lamps.
//
// What this file adds to the model is what moves, lights up or changes: the lamps that light the
// room, and the repair display's diagnostics once they are run. The hatch in the platform stays shut
// over its opening, and the other displays keep what the model draws on them.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS       from plan.js
//   build({ zones, parts })  fills the shop's zone and returns what idle moves
//   controls                 the ways up and down, the stair and the repair display
//   idle(t, own, drive)      the lamps in battle
import { AREAS as ALL, DOORWAYS as WAYS, SHOP, ENGINEERING, inShop, ladderTo } from './plan.js';
import { hitBox } from './kit.js';
import { read, deckModel, roomLamps, livePane } from './model.js';
import { readings } from './faces.js';
import { glowing, castOf, lit } from './cast.js';

export const AREAS = ALL.shop;
export const DOORWAYS = WAYS.shop;

const BYTES = await read(new URL('./shop.glb', import.meta.url));

// The lamps that light the room, at the model's own fittings: the tubes over the bench, the bench's
// own light and the honeycomb, the red over the stores, the grow lights among their plants, the wash on the
// platform from either side, the fans of lamps over the machine hall and the mezzanine, and the spot over the milling machine.
const ROOM_LAMPS = [
  { at: [-2.9, 2.0, 3.3], color: '#DCE8FF', power: 1.9, reach: 4.5 },
  { at: [-2.1, 1.35, 2.4], color: '#CFE0FF', power: 1.4, reach: 2.6 },
  { at: [-3.4, 1.9, 0.95], color: '#FF2A48', power: 2.1, reach: 4.2 },
  { at: [-3.5, 1.5, 0.75], color: '#C4E8F4', power: 1.1, reach: 2.2 },
  { at: [1.2, 3.7, 4.9], color: '#BCD0D8', power: 5.0, reach: 8 },
  { at: [-2.5, 4.0, 6.4], color: '#B4D4E2', power: 4.4, reach: 6 },
  { at: [0, 4.7, 9.9], color: '#7CC8EC', power: 9.0, reach: 8 },
  { at: [-1.6, 2.0, 11.4], color: '#74C6EE', power: 6.0, reach: 5.5 },
  { at: [1.8, 2.0, 11.4], color: '#74C6EE', power: 6.0, reach: 5.5 },
  { at: [0.1, 2.3, 10.9], color: '#E1EDFF', power: 1.6, reach: 3.4 },
];
const WHITE = [0, 1, 2, 3, 9];                         // the bench's, the stores' and the machine's, which stay as they are at battle stations
const BATTLE = /^lamp(Ice|Blue)/;
// The plants, paler than the file has them, so their own lights show them.
const PAINT = { graphite: { color: '#15191E', finish: [0.97, 0] }, leaf: { color: '#4F7C56' }, green: { color: '#3A7371' } };
// The honeycomb over the bench, from its middle out.
const HEX = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`lampHex${i}`, 3.2]));

// The repair display's glass, on the wall by the bench: `u` across it from the reader's left, `v` up it.
const GLASS = { point: (u, v) => [-3.63, 0.864 + 1.056 * v, 2.195 - 0.416 * u], out: [1, 0, 0], columns: 1 };

export function build({ zones, parts }) {
  const zone = zones.shop;
  const model = deckModel(zone, BYTES, { at: SHOP.at, paint: PAINT, gain: HEX });
  const { root, materials } = model;
  Object.assign(materials.graphite, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });  // it lies on the wall's panels in one plane with them
  const own = { model, burnAt: null, lights: roomLamps(zone, SHOP.at, ROOM_LAMPS), glows: glowing(materials, BATTLE) };
  parts.spine.lights.shop = own.lights;             // spine.js's idle gives them the ship's cast with every other deck's

  // The display keeps the model's own drawing until its diagnostics are run.
  own.repair = livePane(root, GLASS, readings('AUTOMATED SYSTEM REPAIR', 'DIAGNOSTIC COMPLETE', true), { off: 0.007, ppm: 700 });
  own.repair.visible = false;
  hitBox(root, 'roci-shop-diagnostics', 0.12, 1.06, 0.46, ...GLASS.point(0.5, 0.5));

  hitBox(root, 'roci-shop-up', 1.2, 2.1, 0.14, 0, 1.1, 0.12);
  const [x, y, z] = SHOP.hatch.at;
  hitBox(root, 'roci-engineering-down', SHOP.hatch.half[0] * 2, 0.08, SHOP.hatch.half[1] * 2, x, y + 0.03, z);
  hitBox(root, 'roci-shop-stair', 0.8, 1.5, 0.3, 0, 2.05, 7.75);
  hitBox(root, 'roci-shop-stair-down', 0.8, 0.9, 0.3, 0, 3.25, 7.95);
  return own;
}

const go = (id, part, label, to) => ({ id, part, kind: 'ladder', act: 'go', label, to });

export const controls = [
  go('airlock-down', 'roci-ladder-down-airlock', 'Ladder: climb down to the machine shop', { ...SHOP.stand, seconds: 1.4, how: 'dip' }),
  go('shop-up', 'roci-shop-up', 'Climb up to the suit store', ladderTo('airlock')),
  go('shop-stair', 'roci-shop-stair', 'Stair: up to the bridge', SHOP.climb.up),
  go('shop-stair-down', 'roci-shop-stair-down', 'Stair: down to the platform', SHOP.climb.down),
  go('engineering-down', 'roci-engineering-down', 'Climb down to engineering', ENGINEERING.stand),
  {
    id: 'shop-diagnostics', part: 'roci-shop-diagnostics', kind: 'button', label: 'Workstation: run diagnostics',
    move(p, own, state) {
      if (p === 1 && own?.repair) own.repair.visible = !!state.on;
    },
  },
];

export function idle(t, own, drive = {}) {
  if (own?.lights) lit(own, castOf(t, own, drive), (i) => WHITE.includes(i));
}
