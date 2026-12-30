// The crew deck, as the show has it (frames 40 to 42 of the reference board): modelled in Blender
// (blender/cabins.py, cabins.glb) and put into the room here. The corridor under its five lit arches
// with the ladder standing in the middle of it and four doors a side, and Holden and Naomi's cabin
// through one of them: two berths, a desk with a meal on it, and two restraint seats folded against
// lit lockers.
//
// What this file adds to the model is what moves, lights up or changes: the lamps that light the
// deck, the doors that slide, what is seen behind the ones that open, and the bulkhead at the
// corridor's near end. The lift is behind the door at its far end.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS       from plan.js
//   build({ zones, parts })  fills the crew deck's zone and returns what idle moves
//   controls                 the doors and the lower berth
//   idle(t, own, drive)      the berth out of the pointer's reach while lain in, and the lamps in battle
//   allows(own, x, y, z)     whether the feet may stand there: not in the cabin's doorway while it is shut
import { AREAS as ALL, DOORWAYS as WAYS, CABINS, inCabins } from './plan.js';
import { hitBox } from './kit.js';
import { read, deckModel, gap, roomLamps, callPanel } from './model.js';
import { glowing, castOf, lit } from './cast.js';
import { alcove, bulkhead } from './trunk.js';

export const AREAS = ALL.cabins;
export const DOORWAYS = WAYS.cabins;

const BYTES = await read(new URL('./cabins.glb', import.meta.url));
// The paint under the baked pictures, as blender/cabins.py has it.
const TINTS = { panel_map: '#485465', panel_map_dark: '#252E3A', panel_map_light: '#647481', deck_map: '#586B76', plate_map: '#45515C' };

const ease = (p) => p * p * (3 - 2 * p);

// The lamps that light the deck, at the model's own fittings: the white panels down the corridor's
// ceiling, the cyan strips up its arches, and in the cabin the lit lockers, the pin lamps over them
// and the light over the door.
const ROOM_LAMPS = [
  { at: [0, 1.9, 1.7], color: '#6FB6E2', power: 3.0, reach: 5 },
  { at: [0, 1.9, 4.9], color: '#8CC6EC', power: 3.6, reach: 5.5 },
  { at: [0.35, 1.7, 7.0], color: '#6FB6E2', power: 2.4, reach: 4.5 },
  { at: [0, 1.9, 10.1], color: '#8CC6EC', power: 3.4, reach: 5 },
  { at: [0.8, 1.15, 0.55], color: '#1FA8DC', power: 2.4, reach: 3 },
  { at: [-0.75, 1.15, 3.2], color: '#1FA8DC', power: 2.4, reach: 3.2 },
  { at: [0, 1.15, 12.0], color: '#2A98E0', power: 2.4, reach: 3.2 },
  { at: [3.05, 1.45, 8.9], color: '#DDEDEE', power: 1.8, reach: 4.5 },
  { at: [2.95, 1.9, 6.9], color: '#8FC0CE', power: 2.8, reach: 4.5 },
  { at: [2.0, 2.1, 7.6], color: '#A6CCDC', power: 1.6, reach: 4 },
];
const LOCKERS = [7];                                // the lockers' light, which stays white at battle stations
const BATTLE = /^lamp(Cyan|White|Diffuser|Deck|Edge)/;

///////////////
// Building
///////////////

// The doors that open, by the name each is worked by: its node, and where its doorway is.
const DOORS = {
  kamal: { node: 'door_cabin_2', at: [1.41, 0, 4.9] },
  burton: { node: 'door_cabin_6', at: [-1.41, 0, 4.9] },
  head: { node: 'door_cabin_8', at: [-1.41, 0, 10.13] },
  holden: { node: 'door_cabin_3', at: [1.41, 0, 7.505], through: true },
};
const SLIDE = 0.93;                                 // how far a leaf goes, the whole width of its doorway
const DRAWN = 0.15;                                 // the part of that it is first drawn back into the wall over

// Set a door `open` of the way: the leaf draws back behind the wall's face, then slides along in it.
function setDoor(door, open) {
  const { leaf, side, through } = door;
  door.open = open;
  const back = Math.min(1, open / DRAWN);
  // The cabin's leaf has a face to the corridor and one to the cabin, and is thinner in its pocket than shut.
  if (through) leaf.scale.x = 1 - 0.31 * back;
  leaf.position.x = through ? 0.45 * back : side * 0.03 * back;
  leaf.position.z = SLIDE * Math.max(0, (open - DRAWN) / (1 - DRAWN));
}

export function build({ zones, parts }) {
  const zone = zones.cabins;
  const model = deckModel(zone, BYTES, { at: CABINS.at, tints: TINTS, gain: { lampWhite: 1.2, lampLocker: 0.85 } });
  const { root, nodes, materials } = model;
  const own = {
    model, now: 0, burnAt: null, doors: {},
    lights: roomLamps(zone, CABINS.at, ROOM_LAMPS),
    glows: glowing(materials, BATTLE),
  };
  parts.spine.lights.cabins = own.lights;           // spine.js's idle gives them the ship's cast with every other deck's

  for (const [name, { node, at: [x, y, z], through = false }] of Object.entries(DOORS)) {
    const side = Math.sign(x);
    own.doors[name] = { leaf: nodes[node], side, through, open: 0 };
    hitBox(zone, `roci-door-${name}`, 0.16, 2.0, 0.86, ...inCabins([x + side * 0.05, 1.05, z]));
    if (!through) alcove(root, { at: [x + side * 0.12, y, z], turn: side * -Math.PI / 2, half: 0.47, high: 2.11 });
  }
  // The model runs the corridor's skirting across the cabin's doorway.
  gap(nodes.cabins, 'panel_map_dark', (x, y, z) => x > 1 && x < 1.55 && y > 0 && y < 0.34 && z > 6.2 && z < 8.8, [7.03, 7.98]);
  setDoor(own.doors.holden, 1);                     // which stands open until it is shut

  // The ladder up through the deck, its upper part to point at going up and its lower going down;
  // the lift behind the door at the end; and the bulkhead at the other.
  hitBox(zone, 'roci-ladder-up-cabins', 0.5, 1.2, 0.5, ...inCabins([0, 1.75, 8.1]));
  hitBox(zone, 'roci-ladder-down-cabins', 0.5, 1.1, 0.5, ...inCabins([0, 0.58, 8.1]));
  Object.assign(nodes.door_end.userData, { rest: 0, side: 1, travel: SLIDE });
  parts.spine.lifts.cabins = [nodes.door_end];
  alcove(root, { at: [0, 0, 12.69], turn: Math.PI, half: 0.47, high: 2.11, deep: 1.1 });
  callPanel(root, [-0.68, 1.22, 12.55], Math.PI);
  hitBox(zone, 'roci-lift-cabins', 0.2, 0.36, 0.14, ...inCabins([-0.68, 1.22, 12.52]));
  bulkhead(root, { at: [0, 0, 0.02], half: 1.46, high: 2.62 });

  const [x, y, z] = CABINS.berth.eye;
  own.berth = hitBox(zone, 'roci-bunk', 1.0, 0.5, 2.0, x, y - 0.25, z - 0.4);
  return own;
}

export function allows(own, x, y, z) {
  if (!own?.doors) return true;
  const [mx, my, mz] = [x, y, z].map((v, d) => v - CABINS.at[d]);
  return Math.abs(my) > 1 || Math.abs(mx - 1.45) > 0.2 || Math.abs(mz - 7.5) > 0.6 || own.doors.holden.open > 0.95;
}

///////////////
// Controls and every frame
///////////////

// A door opens as its control is turned on and shuts as it is turned off; Holden's, which starts
// open, the other way about.
const door = (name, label, shuts = false) => ({
  id: `cabins-${name}`,
  part: `roci-door-${name}`,
  kind: 'door',
  label,
  seconds: 0.9,
  move: (p, own, state) => {
    if (own?.doors) setDoor(own.doors[name], ease(!!state?.on === shuts ? 1 - p : p));
  },
});

export const controls = [
  door('kamal', "Kamal's cabin: open or shut the door"),
  door('burton', "Burton's cabin: open or shut the door"),
  door('head', 'Head: open or shut the door'),
  door('holden', "Holden and Naomi's cabin: shut or open the door", true),
  {
    id: 'cabins-bunk',
    part: 'roci-bunk',
    kind: 'seat',
    act: 'sit',
    label: 'Lower berth: lie back',
    seat: { eye: CABINS.berth.eye, look: CABINS.berth.look, stand: CABINS.berth.stand },
  },
];

export function idle(t, own, drive = {}) {
  if (!own?.berth) return;
  own.now = t;
  own.berth.visible = !(drive.seated && drive.zone === 'cabins');
  lit(own, castOf(t, own, drive), (i) => LOCKERS.includes(i));
}
