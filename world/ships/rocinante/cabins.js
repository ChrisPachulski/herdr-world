// The crew deck, as the show has it (frames 40 to 42 of the reference board): modelled in Blender
// (blender/cabins.py, cabins.glb) and put into the room here. The corridor under its five lit arches
// with the ladder standing in the middle of it and four doors a side, and Holden and Naomi's cabin
// through one of them: two berths, a desk with a meal on it, and two restraint seats folded against
// lit lockers. Three more of the doors open on rooms of a model of their own (blender/crewrooms.py,
// crewrooms.glb): Alex Kamal's cabin, Amos Burton's, and the head.
//
// What this file adds to the model is what moves, lights up or changes: the lamps that light the
// deck, the doors that slide, and the rooms behind them, each out of sight while its door is shut on
// it. The lift is behind the door at the corridor's far end.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS       from plan.js
//   build({ zones, parts })  fills the crew deck's zone and returns what idle moves
//   controls                 the doors and the lower berth
//   idle(t, own, drive)      the berth out of the pointer's reach while lain in, the lamps lent to the
//                            rooms in sight, and the lamps in battle
//   allows(own, x, y, z)     whether the feet may stand there: not in a room's doorway while its door is shut
import { THREE } from '../../../storyboard/rig.js';
import { AREAS as ALL, DOORWAYS as WAYS, CABINS, inCabins } from './plan.js';
import { hitBox } from './kit.js';
import { read, deckModel, roomLamps, callPanel } from './model.js';
import { glowing, castOf, lit } from './cast.js';
import { alcove } from './trunk.js';

export const AREAS = ALL.cabins;
export const DOORWAYS = WAYS.cabins;

const [BYTES, ROOMS] = await Promise.all(['cabins', 'crewrooms'].map((name) => read(new URL(`./${name}.glb`, import.meta.url))));

const ease = (p) => p * p * (3 - 2 * p);
const LANDING = CABINS.stand.at.map((v, d) => v - CABINS.at[d]);  // where the ladder sets the owner down, in the model

// The lamps that light the deck, at the models' own fittings: the white panels down the corridor's
// ceiling, the cyan strips up its arches; in each cabin (`room`) the lit lockers, which stay `white`
// at battle stations, and the lamps over them, the berth and the desk; and in the head its ceiling, the
// lamp at its glass and the one in the shower. Ten of them burn at once, as many as the engine lights a room from.
const ROOM_LAMPS = [
  { at: [0, 1.9, 1.7], color: '#78BADC', power: 4.0, reach: 5 },
  { at: [0, 1.9, 4.9], color: '#90C8E4', power: 4.6, reach: 5.5 },
  { at: [0.35, 1.7, 7.0], color: '#6FB6E2', power: 2.4, reach: 4.5 },
  { at: [0, 1.9, 10.1], color: '#8CC6EC', power: 4.0, reach: 5 },
  { at: [0.8, 1.15, 0.55], color: '#1FA8DC', power: 2.4, reach: 3 },
  { at: [-0.75, 1.15, 3.2], color: '#1FA8DC', power: 2.4, reach: 3.2 },
  { at: [0, 1.15, 12.0], color: '#2A98E0', power: 2.4, reach: 3.2 },
  { room: 'holden', at: [3.4, 1.45, 8.7], color: '#DDEDEE', power: 4.8, reach: 2.9, white: true },
  { room: 'holden', at: [3.3, 1.9, 6.9], color: '#9CC8CC', power: 3.4, reach: 3.2 },
  { room: 'holden', at: [2.0, 2.1, 7.6], color: '#A6CCDC', power: 0.8, reach: 4 },
  { room: 'kamal', at: [2.75, 1.95, 4.65], color: '#A9D6EE', power: 3.6, reach: 3.8 },
  { room: 'kamal', at: [2.5, 1.3, 4.05], color: '#FFE6CE', power: 1.5, reach: 2.4, white: true },
  { room: 'kamal', at: [3.5, 1.5, 4.65], color: '#9CD0EC', power: 1.5, reach: 2.4 },
  { room: 'kamal', at: [2.5, 1.65, 5.45], color: '#A6E2F4', power: 1.0, reach: 2.2 },
  { room: 'burton', at: [-2.75, 1.95, 4.9], color: '#A9D6EE', power: 3.6, reach: 3.8 },
  { room: 'burton', at: [-2.5, 1.3, 5.5], color: '#FFE6CE', power: 1.5, reach: 2.4, white: true },
  { room: 'burton', at: [-3.5, 1.5, 4.9], color: '#9CD0EC', power: 1.5, reach: 2.4 },
  { room: 'burton', at: [-2.5, 1.65, 4.1], color: '#A6E2F4', power: 1.0, reach: 2.2 },
  { room: 'head', at: [-2.2, 1.95, 10.13], color: '#B4DEEC', power: 2.8, reach: 3.4 },
  { room: 'head', at: [-2.25, 1.5, 9.8], color: '#CBE8F0', power: 1.0, reach: 2.0 },
  { room: 'head', at: [-3.2, 1.9, 10.13], color: '#8CE0EE', power: 1.6, reach: 2.4 },
];
const BURNING = 10;
const BATTLE = /^lamp(Cyan|White|Diffuser|Deck|Edge)/;
// The lit sheets over the lockers, their cells and the rims between them, each as bright as the file has it.
const SHEETS = /^lamp(Locker|Fade|Pearl|Satin|Web)$/;

///////////////
// Building
///////////////

const SLIDE = 0.93;                                 // how far a leaf goes, the whole width of its doorway
const DRAWN = 0.15;                                 // the part of that it is first drawn back into the wall over

// Set a door `open` of the way: the leaf draws back behind the wall's face, then slides along in it.
function setDoor(door, open) {
  const { leaf, side, through, room } = door;
  door.open = open;
  const back = Math.min(1, open / DRAWN);
  // Holden's leaf has a face to the corridor and one to the cabin, and is thinner in its pocket than shut.
  if (through) leaf.scale.x = 1 - 0.31 * back;
  leaf.position.x = through ? 0.45 * back : side * 0.03 * back;
  leaf.position.z = SLIDE * Math.max(0, (open - DRAWN) / (1 - DRAWN));
  if (room && open > 0) room.visible = true;        // and out of sight again once it is shut, from idle
}

///////////////
// The lamps
///////////////

const inside = ([x0, x1, z0, z1], [x, , z]) => x > x0 && x < x1 && z > z0 && z < z1;

// The lamps that should burn, for feet at `at` in the model's metres: of the corridor's and those of
// the rooms standing open, the nearest, those of the room the feet are in before any other. One that burns
// already is kept a little longer than it is near, so two as far off do not take turns.
function wanted(own, at) {
  const far = ({ room, at: [x, , z] }) => Math.hypot(x - at[0], z - at[2])
    - (room && inside(CABINS.rooms[room].walls, at) ? 6 : 0);
  return ROOM_LAMPS.filter(({ room }) => !room || own.doors[room].open > 0 || inside(CABINS.rooms[room].walls, at))
    .map((lamp) => [far(lamp) - (own.lamps.some((burning) => burning.lamp === lamp) ? 0.4 : 0), lamp])
    .sort((a, b) => a[0] - b[0]).slice(0, BURNING).map(([, lamp]) => lamp);
}

// Each light burns as one of the lamps: one no longer wanted dies down in a quarter of a second, and
// its light goes to another, which comes up as fast.
const FADE = 4;
function lend(own, at, dt) {
  const list = wanted(own, at);
  const dark = list.filter((lamp) => !own.lamps.some((burning) => burning.lamp === lamp));
  for (const burning of own.lamps) {
    const { light } = burning;
    if (list.includes(burning.lamp)) burning.k = Math.min(1, burning.k + dt * FADE);
    else {
      burning.k = Math.max(0, burning.k - dt * FADE);
      if (burning.k === 0 && dark.length) {
        const lamp = burning.lamp = dark.shift();
        light.position.set(...inCabins(lamp.at));
        light.distance = lamp.reach;
        light.userData.rest.set(lamp.color);
      }
    }
    light.userData.power = burning.lamp.power * burning.k;
  }
}

// The leaves of the crew rooms' doors are modelled from the corridor only, their backs bare: each gets
// its own face again on the back, turned to the room, about the back's plane `x` and the doorway's middle, and flatter.
const BACK = 1.471;
function faceInside(leaf, x, z) {
  const face = leaf.clone();
  face.name = '';
  face.position.set(-x, 0, -z);
  const turned = new THREE.Group();
  turned.name = 'roci-door-inside';
  turned.position.set(x, 0, z);
  turned.rotation.y = Math.PI;
  turned.scale.x = 0.35;
  turned.add(face);
  leaf.add(turned);
}

export function build({ zones, parts }) {
  const zone = zones.cabins;
  const model = deckModel(zone, BYTES, { at: CABINS.at, gain: { lampWhite: 1.2, lampDeck: 0.9, lampLocker: 1.25, lampFade: 1.25, lampPearl: 1.25, lampSatin: 1.1 }, emits: SHEETS });
  const { root, nodes, materials } = model;
  // The lens round the hatch overhead lies in its panel's own plane, and flickered through it.
  Object.assign(materials.lampLens, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const own = {
    model, now: 0, burnAt: null, doors: {},
    lights: roomLamps(zone, CABINS.at, ROOM_LAMPS.slice(0, BURNING)),
    glows: glowing(materials, BATTLE),
  };
  own.lamps = own.lights.map((light, i) => ({ light, lamp: ROOM_LAMPS[i], k: 1 }));
  parts.spine.lights.cabins = own.lights;           // spine.js's idle gives them the ship's cast with every other deck's

  const crew = deckModel(zone, ROOMS, { at: CABINS.at, gain: { lampLocker: 0.95 } });
  own.glows.push(...glowing(crew.materials, BATTLE));
  own.model = { ...model, shining: [...model.shining, ...crew.shining] };
  for (const [name, { leaf, door: [x, y, z], node }] of Object.entries(CABINS.rooms)) {
    const side = Math.sign(x);
    own.doors[name] = { leaf: nodes[leaf], side, through: !node, room: crew.nodes[node], open: 0 };
    hitBox(zone, `roci-door-${name}`, 0.16, 2.0, 0.86, ...inCabins([x + side * 0.05, y + 1.05, z]));
    if (node) {
      crew.nodes[node].visible = false;
      faceInside(nodes[leaf], side * BACK, z);
    }
  }
  setDoor(own.doors.holden, 1);                     // which stands open until it is shut

  // The ladder up through the deck, its upper part to point at going up and its lower going down;
  // and the lift behind the door at the end. The door at the other end is shut for good.
  hitBox(zone, 'roci-ladder-up-cabins', 0.36, 1.2, 0.3, ...inCabins([0, 1.75, 8.1]));
  hitBox(zone, 'roci-ladder-down-cabins', 0.36, 1.1, 0.3, ...inCabins([0, 0.58, 8.1]));
  Object.assign(nodes.door_end.userData, { rest: 0, side: 1, travel: SLIDE });
  parts.spine.lifts.cabins = [nodes.door_end];
  alcove(root, { at: [0, 0, 12.69], turn: Math.PI, half: 0.47, high: 2.11, deep: 1.1 });
  // Its call plate is under its board of decks, clear of the wall's grab handle.
  callPanel(root, [-0.96, 1.063, 12.55], Math.PI);
  hitBox(zone, 'roci-lift-cabins', 0.2, 0.23, 0.14, ...inCabins([-0.96, 1.063, 12.52]));

  const [x, y, z] = CABINS.berth.eye;
  own.berth = hitBox(zone, 'roci-bunk', 1.0, 0.5, 2.0, x, y - 0.25, z - 0.4);
  return own;
}

// Feet already in a doorway as its door shuts are let out of it.
export function allows(own, x, y, z) {
  if (!own?.doors) return true;
  const at = [x, y, z].map((v, d) => v - CABINS.at[d]);
  if (Math.abs(at[1]) > 1) return true;
  return Object.entries(CABINS.rooms).every(([name, { door: [dx, , dz] }]) => {
    const across = ([mx, , mz]) => Math.abs(mx - dx - Math.sign(dx) * 0.04) <= 0.2 && Math.abs(mz - dz) <= 0.6;
    return own.doors[name].open > 0.95 || !across(at) || (own.feet && across(own.feet));
  });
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
  const { feet } = drive;
  own.feet = feet && Math.abs(feet.y - CABINS.at[1]) < 1 ? [feet.x, feet.y, feet.z].map((v, d) => v - CABINS.at[d]) : null;
  for (const [name, { room, open }] of Object.entries(own.doors)) {
    if (room) room.visible = open > 0 || (!!own.feet && inside(CABINS.rooms[name].walls, own.feet));
  }
  lend(own, own.feet ?? LANDING, Math.max(0, t - own.now));
  own.now = t;
  own.berth.visible = !(drive.seated && drive.zone === 'cabins');
  lit(own, castOf(t, own, drive), (i) => !!own.lamps[i].lamp.white);
}
