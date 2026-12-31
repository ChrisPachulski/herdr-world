// The keel spine: what joins the decks of the Rocinante, each of which is modelled whole in Blender
// and put into the room by its own file. The ladder from deck to deck and the lift, which stops at
// every deck from the airlock to ops, are worked from here, and here every deck's lamps go to the amber cast as the drive
// spools and to red battle stations through each burn, with the faint fill over the whole inside.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     none: each deck's area is its own file's
//   build({ scene, zones }) makes the fill, the lift's car, its sign and board on each deck, and what
//                          each deck's file hands in: its lamps (lights[deck], as model.js's
//                          roomLamps makes them) and its lift's leaves (lifts[deck], as kit.js's
//                          part slides them)
//   controls               the ladder up and down from every deck, and the lift to every other stop
//   idle(t, own, drive)    the lift under way, and the lamps by what the ship is doing
import { THREE } from '../../../storyboard/rig.js';
import { lamps, part, LAMPS } from './kit.js';
import { ORDER, NAMES, DECKS, LIFTS, STOPS, DOORS_OPEN, carAt, ladderTo, liftTo, OPS } from './plan.js';
import { car, holds, liftBoard, liftSign } from './trunk.js';
import { SECONDS as BURN, shine, stage } from './burn.js';

export const AREAS = [];
export const DOORWAYS = [];

// The lift's sign over its door on each deck, and its board beside it: how far right of the door's
// middle as it is faced, how high, and how far out of the door's plane the wall there stands.
const SIGNS = {
  airlock: { sign: [0, 2.54, 0.51], board: [-0.86, 1.5, 0.645] },
  galley: { sign: [0, 2.23, 0.11], board: [0.28, 1.5, 0.09] },
  cabins: { sign: [0, 2.335, 0.03, 0.74], board: [0.96, 1.4, 0.05] },
  medbay: { sign: [0, 2.29, 0.19, 0.86], board: [0.95, 1.45, 0.11] },
  ops: { sign: [0, 2.37, 0.06, 1.1], board: [1.0, 1.46, 0.12] },
};

// The lamps' colours: the service decks' strips at rest, spooling and battle stations.
const STRIP = new THREE.Color(LAMPS.strip);
const AMBER = new THREE.Color(LAMPS.amber);
const RED = new THREE.Color(LAMPS.battle);
const WHITE = new THREE.Color('#FFFFFF');
const BATTLE = 0.6;                                 // a lamp's power at battle stations, of its power at rest
const FILL = { sky: '#BBCFDB', ground: '#30363C', power: 0.49 };
// The fill on the decks modelled in Blender, which are lit by their own fittings as the show's are.
const DIM = { airlock: { sky: '#7FAABF', power: 0.55 }, galley: { sky: '#8FABC2', power: 0.34 }, cabins: { sky: '#5C9DC6', power: 0.7 }, medbay: { sky: '#A9C4CB', power: 0.2 }, ops: { sky: '#8DB4BE', power: 0.54 }, cockpit: { sky: '#5A94C4', power: 0.45 },
  shop: { sky: '#94AEBC', power: 0.8 }, engineering: { sky: '#6CAEB0', power: 0.75 } };

export function build({ scene, zones }) {
  // A faint fill over the whole inside, so no corner falls to black.
  const fill = new THREE.HemisphereLight(FILL.sky, FILL.ground, FILL.power);
  scene?.add(fill);
  const boards = {};
  for (const [deck, { sign, board }] of Object.entries(SIGNS)) {
    const { door: [x, y, z], out, name } = LIFTS[deck];
    // Right as the door is faced is left as it is looked out of.
    const on = ([right, up, off]) => [x - Math.cos(out) * right - Math.sin(out) * off, y + up, z + Math.sin(out) * right - Math.cos(out) * off];
    liftSign(zones[deck], name, on(sign), out + Math.PI, sign[3]);
    boards[deck] = liftBoard(zones[deck], deck, STOPS.map((id) => [id, LIFTS[id].name]), on(board), out + Math.PI);
  }
  return { lights: {}, lifts: {}, fill, now: 0, burnAt: null, zones, boards, car: car(scene), ride: null, cleared: {} };
}

///////////////
// The lift
///////////////

// A ride has four parts. The deck's doors part on the car standing behind them and the owner is
// carried into it; the car's leaves shut and it goes with them, by the engine's own 'climb', to the
// next stop's landing; the leaves open there, DOORS_OPEN long; and the car draws back through the
// deck's door, as it is when it is stepped out of, and that door shuts on it.
const PARTING = 0.4;                                // seconds for a deck's own doors to open or shut
const DRAWN = { from: DOORS_OPEN, to: DOORS_OPEN + 0.6 };  // when, after a ride, the car draws back
const OVER = DRAWN.to + PARTING * 2;

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// A deck's own lift doors, `ajar` 0 shut to 1 open. A hatch's leaves are drawn out to shut it.
const setDoors = (own, deck, ajar) => part(own.lifts[deck], LIFTS[deck].hatch ? 1 - ajar : ajar);
const atRest = (own, deck) => setDoors(own, deck, LIFTS[deck].hatch ? 1 : 0);

// The triangles of a mesh that is more than the trunk (a deck's walls, in one with the walls behind
// the lift's door), less those that cut into the car; null when there are none.
function without(mesh, box) {
  const { index, attributes: { position } } = mesh.geometry;
  if (!index) return null;
  const kept = [];
  for (let i = 0; i < index.count; i += 3) {
    const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    corners.forEach((c, k) => CORNERS[k].fromBufferAttribute(position, c).applyMatrix4(mesh.matrixWorld));
    if (!box.intersectsTriangle(FACE.set(...CORNERS))) kept.push(...corners);
  }
  return kept.length === index.count ? null : new THREE.BufferAttribute(new index.array.constructor(kept), 1);
}
const [CORNERS, FACE] = [[0, 1, 2].map(() => new THREE.Vector3()), new THREE.Triangle()];

// What a deck has standing where the car comes (the ladder, the trunk's walls), put out of sight
// while it is there. Found once, the first time.
function clear(own, deck, away) {
  if (!own.cleared[deck]) {
    if (!away) return;
    const [x, y, z] = carAt(deck);
    const inside = new THREE.Box3(new THREE.Vector3(x - 0.6, y + 0.04, z - 0.62), new THREE.Vector3(x + 0.6, y + 2.2, z + 0.62));
    const [box, middle, size] = [new THREE.Box3(), new THREE.Vector3(), new THREE.Vector3()];
    const leaves = new Set(own.lifts[deck] ?? []);
    const found = { whole: [], cut: [] };
    const look = (object) => {
      if (leaves.has(object) || /^roci-(ladder|lift)-/.test(object.name)) return;
      if (object.isMesh) {
        box.setFromObject(object).getCenter(middle);
        box.getSize(size);
        const here = Math.abs(middle.x - x) < 0.75 && Math.abs(middle.z - z) < 0.75 && size.x < 1.9 && size.z < 1.9;
        if (object.visible && (here || object.name.startsWith(`roci-${deck}-recess`))) found.whole.push(object);
        else if (object.visible && box.intersectsBox(inside)) {
          const rest = without(object, inside);
          if (rest) found.cut.push({ geometry: object.geometry, all: object.geometry.index, rest });
        }
      }
      object.children.forEach(look);
    };
    own.zones[deck].updateWorldMatrix(true, true);
    look(own.zones[deck]);
    own.cleared[deck] = found;
  }
  for (const object of own.cleared[deck].whole) object.visible = !away;
  for (const { geometry, all, rest } of own.cleared[deck].cut) geometry.setIndex(away ? rest : all);
}

function settle(own) {
  for (const deck of [own.ride.from, own.ride.to]) {
    clear(own, deck, false);
    atRest(own, deck);
  }
  own.car.root.visible = false;
  own.ride = null;
}

// The lift's control as it is worked, at p of the ride.
function rides(from, to) {
  return (p, own, state) => {
    if (!own?.car) return;
    const key = `${from}-${to}-${state?.count}`;
    if (own.ride && (own.ride.key !== key || p < own.ride.p)) settle(own);
    own.ride ??= { key, from, to, p, seconds: liftTo(from, to).seconds, start: null, leftAt: null, doneAt: null, moved: null };
    own.ride.p = p;
  };
}

// The stop the car is nearest at height y.
const passing = (y) => STOPS.reduce((best, deck) => (Math.abs(DECKS[deck] - y) < Math.abs(DECKS[best] - y) ? deck : best));

function rideOn(t, own, feet) {
  const { ride, car: made } = own;
  if (!ride || !feet) return;
  const { from, to, p } = ride;
  ride.start ??= { y: feet.y, yaw: feet.yaw };
  if (ride.moved?.p !== p) ride.moved = { p, t };
  if (p < 1 && t - ride.moved.t > 1) return settle(own);     // broken off: the owner was taken elsewhere
  const { root } = made;
  const spot = (deck) => root.position.set(...carAt(deck));
  const since = p * ride.seconds;
  if (p === 1) ride.doneAt ??= t;
  if (ride.leftAt === null && (Math.abs(feet.y - ride.start.y) > 0.005 || p === 1)) ride.leftAt = t;

  if (ride.leftAt === null) {
    // Standing at the stop: a hatch's leaves shut on the ladder and open on the car.
    const called = LIFTS[from].hatch ? 0.22 : 0;
    root.visible = since >= called;
    clear(own, from, root.visible);
    setDoors(own, from, since < called ? 1 - ease(since / called) : ease((since - called) / 0.3));
    spot(from);
    root.rotation.y = LIFTS[from].out;
    made.open(1);
  } else if (ride.doneAt === null) {
    const shut = ease((t - ride.leftAt) / PARTING);
    made.open(1 - shut);
    if (shut < 1) setDoors(own, from, 1 - shut);
    else {
      clear(own, from, false);
      atRest(own, from);
    }
    root.visible = true;
    root.position.set(feet.x, feet.y, feet.z);
    // It turns, shut, to the next stop's door, the way that leaves its walls going round the owner least.
    const turn = wrap(LIFTS[to].out - LIFTS[from].out);
    const body = wrap(liftTo(from, to).facing - ride.start.yaw);
    const other = turn - Math.sign(turn || 1) * Math.PI * 2;
    const least = Math.abs(body - turn) <= Math.abs(body - other) ? turn : other;
    root.rotation.y = LIFTS[from].out + least * ease((p - 0.5) / 0.32);
  } else {
    const after = t - ride.doneAt;
    if (after >= OVER) return settle(own);
    const back = ease((after - DRAWN.from) / (DRAWN.to - DRAWN.from));
    const closing = (after - DRAWN.to) / PARTING;
    root.rotation.y = LIFTS[to].out;
    if (after < DRAWN.from) ride.left = [feet.x, feet.y, feet.z];
    ride.left ??= [feet.x, feet.y, feet.z];
    root.position.set(...carAt(to).map((v, d) => ride.left[d] + (v - ride.left[d]) * back));
    made.open(ease(after / DOORS_OPEN) - ease(closing));
    root.visible = closing < 1;
    clear(own, to, closing < 1);
    // A hatch shuts on the car and opens on the ladder again.
    if (closing < 1) setDoors(own, to, closing > 0 ? 1 - ease(closing) : LIFTS[to].hatch ? 1 : ease(after / 0.3));
    else setDoors(own, to, LIFTS[to].hatch ? ease(closing - 1) : 0);
  }
  const [dx, dz] = [feet.x - root.position.x, feet.z - root.position.z];
  const [c, s] = [Math.cos(root.rotation.y), Math.sin(root.rotation.y)];
  made.inside(holds([dx * c - dz * s, 0, dx * s + dz * c]));
  made.ride(root.position.y);
  const near = passing(root.position.y);
  made.read({ name: LIFTS[near].name, way: ride.doneAt === null ? Math.sign(STOPS.indexOf(to) - STOPS.indexOf(from)) : 0, at: STOPS.indexOf(near), stops: STOPS.length });
}

export const controls = [
  // Up from ops is by its companion ladder and gantry (ops.js), down from the cockpit the same way.
  ...ORDER.slice(0, ORDER.indexOf('ops')).map((deck, i) => ({
    id: `${deck}-up`,
    part: `roci-ladder-up-${deck}`,
    kind: 'ladder',
    act: 'go',
    label: `Ladder: climb up to ${NAMES[ORDER[i + 1]]}`,
    to: ladderTo(ORDER[i + 1]),
  })),
  ...ORDER.slice(1).map((deck, i) => ({
    id: `${deck}-down`,
    part: `roci-ladder-down-${deck}`,
    kind: 'ladder',
    act: 'go',
    label: `Ladder: climb down to ${NAMES[ORDER[i]]}`,
    to: deck === 'cockpit' ? OPS.climb.gantry : ladderTo(ORDER[i]),
  })),
  // The lift: a button on each deck's board for every other stop, and its door itself for the next one.
  ...STOPS.flatMap((deck, i) => [
    [`${deck}-lift`, `roci-lift-${deck}`, STOPS[i + 1] ?? STOPS[i - 1]],
    ...STOPS.filter((to) => to !== deck).map((to) => [`${deck}-lift-${to}`, `roci-lift-${deck}-${to}`, to]),
  ].map(([id, name, to]) => ({
    id,
    part: name,
    kind: 'button',
    act: 'go',
    label: `Lift: ${STOPS.indexOf(to) > i ? 'up' : 'down'} to ${NAMES[to]}`,
    seconds: liftTo(deck, to).seconds,
    to: liftTo(deck, to),
    move: rides(deck, to),
  }))),
];

// Every frame: the lamps. Each deck's own cast at rest and in orbit; going amber as the drive
// spools for the lift; in the burn, red battle stations while the drive pushes, washed white-blue
// by each kick.
const tint = new THREE.Color();
const strip = new THREE.Color();
export function idle(t, own, drive = {}) {
  if (!own?.lights) return;
  const phase = drive.phase ?? 'docked';
  if (phase === 'jump' && own.burnAt === null) own.burnAt = t;
  if (phase !== 'jump') own.burnAt = null;
  const p = own.burnAt === null ? 0 : Math.min(1, (t - own.burnAt) / BURN);
  let wash = null;
  let amber = 0;
  let battle = false;
  let kick = 0;
  if (phase === 'lift' || phase === 'land') amber = Math.min(1, Math.max(0, drive.flight ?? 0)) * 0.6;
  else if (phase === 'jump') {
    const now = stage(p);
    const sky = shine(p);
    battle = now.battle;
    kick = now.kick;
    wash = { color: new THREE.Color(sky.color), amount: sky.amount * 0.7 };
  }
  for (const set of Object.values(own.lights)) {
    for (const light of set) {
      const { rest, power } = light.userData;
      tint.copy(battle ? RED : rest).lerp(AMBER, amber);
      if (wash) tint.lerp(wash.color, wash.amount);
      light.color.copy(tint);
      light.intensity = power * (battle ? BATTLE : 1) + 2.5 * kick;
    }
  }
  strip.copy(battle ? RED : STRIP).lerp(AMBER, amber);
  if (wash) strip.lerp(wash.color, wash.amount);
  lamps().strip.color.copy(strip);
  if (own.fill) own.fill.intensity += ((DIM[drive.zone] ?? FILL).power - own.fill.intensity) * Math.min(1, Math.max(0, t - own.now) * 6);
  own.now = t;
  // The galley's board is on the door itself, and goes with it.
  if (own.boards && own.lifts.galley) {
    own.lifts.galley[0].attach(own.boards.galley);
    own.boards = null;
  }
  rideOn(t, own, drive.feet);
  own.car?.cast(tint.copy(battle ? RED : WHITE).lerp(AMBER, amber));
  if (own.fill) own.fill.color.copy(battle ? RED : tint.set((DIM[drive.zone] ?? FILL).sky)).lerp(AMBER, amber);
}
