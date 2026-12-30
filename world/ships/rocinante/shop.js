// The machine shop, as the show has it (frames 44 and 45 of the reference board): modelled in Blender
// (blender/shop.py, shop.glb) and put into the room here. The repair bay by its entry, with the lit
// bench, the honeycomb and the stores' racks; the working platform up its six steps; the steep stair
// and the bridge to the mezzanine; and the machine hall under its fan of lamps.
//
// What this file adds to the model is what moves, lights up or changes: the lamps that light the
// room, and the repair display's diagnostics once they are run.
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
// The paint the file gives no colour of, as blender/shop.py has it.
const TINTS = {
  panel_map: '#435565', plate_map: '#394652', slot_map: '#374553', iron: '#1C2632', shadow: '#0C111A', rib: '#667B8D', alloy: '#ACBFCA',
  pipe: '#738598', red: '#932332', warning: '#FF8723', case: '#713643', rubber: '#161D26', chalk: '#D4DCE1', green: '#326567', leaf: '#365943',
};

// The lamps that light the room, at the model's own fittings: the tubes over the bench, the bench's
// own light and the honeycomb, the red over the stores, the strips in the ceiling, the fans of lamps
// over the machine hall and the mezzanine, and the spot over the milling machine.
const ROOM_LAMPS = [
  { at: [-2.9, 2.0, 3.3], color: '#DCE8FF', power: 2.2, reach: 4.5 },
  { at: [-2.1, 1.35, 2.4], color: '#CFE0FF', power: 0.9, reach: 2.6 },
  { at: [-3.4, 1.9, 0.95], color: '#FF1A3C', power: 1.5, reach: 3.2 },
  { at: [0.4, 4.6, 2.0], color: '#A9C4DC', power: 2.4, reach: 7 },
  { at: [1.2, 3.7, 4.9], color: '#8CC0DC', power: 7.5, reach: 8 },
  { at: [-2.5, 4.0, 6.4], color: '#A6D4EA', power: 6.0, reach: 6 },
  { at: [0, 4.7, 9.9], color: '#5CC0F0', power: 7.0, reach: 8 },
  { at: [-1.6, 2.0, 11.4], color: '#5CC0F0', power: 5.0, reach: 5.5 },
  { at: [1.8, 2.0, 11.4], color: '#5CC0F0', power: 5.0, reach: 5.5 },
  { at: [0.1, 2.3, 10.9], color: '#E1EDFF', power: 1.6, reach: 3.4 },
];
const WHITE = [0, 1, 2, 9];                         // the bench's, the stores' and the machine's, which stay as they are at battle stations
const BATTLE = /^lamp(Ice|Blue)/;

// The repair display's glass, on the wall by the bench: `u` across it from the reader's left, `v` up it.
const GLASS = { point: (u, v) => [-3.63, 0.854 + 1.056 * v, 2.221 - 0.416 * u], out: [1, 0, 0], columns: 1 };

export function build({ zones, parts }) {
  const zone = zones.shop;
  const model = deckModel(zone, BYTES, { at: SHOP.at, tints: TINTS });
  const { root, materials } = model;
  const own = { model, burnAt: null, lights: roomLamps(zone, SHOP.at, ROOM_LAMPS), glows: glowing(materials, BATTLE) };
  parts.spine.lights.shop = own.lights;             // spine.js's idle gives them the ship's cast with every other deck's

  // The display keeps the model's own drawing until its diagnostics are run.
  own.repair = livePane(root, GLASS, readings('AUTOMATED SYSTEM REPAIR', 'DIAGNOSTIC COMPLETE', true), { off: 0.004, ppm: 700 });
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
  go('shop-down', 'roci-ladder-down-airlock', 'Ladder: climb down to the machine shop', { ...SHOP.stand, seconds: 1.4, how: 'dip' }),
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
