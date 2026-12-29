// The keel spine and the decks' structure: what every deck of the Rocinante has but ops, which is
// modelled whole (ops.js), built once for all so the decks read as one ship. On each, the hull's lining clad in padded blue-grey panels in
// their frames, with an upright at every corner and half way along each long wall, rails at the
// floor, the waist and under the ceiling, conduits on brackets round the upper wall, handholds and
// stencils; the deck plate and its grating; the coffered ceiling with handholds on its beams and
// its lamps let in between them; the ladder climbing the keel face of the well through a hatch in
// every deck, its rim striped and railed; the crew lift's shaft beside it with its sliding doors
// (the airlock deck to ops); the deck's stencilled placard; and its lamps, each in its fitting on
// the ceiling, with the deck's own cast: white over the airlock, warm in the galley, bright and cold
// in the medical bay. The ladders and the lift are
// worked from here, and here the lights go to the amber cast as the drive spools and to red battle
// stations through each burn.
//
// What a deck holds besides (the lockers, the galley, the cabins, the autodoc, ops, the dash) is
// built by that deck's own file; the airlock chamber is hatch.js's, and the cockpit's display wall
// and Alex's couch are helm.js's.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     none: each deck's area is its own file's
//   build({ scene, zones }) builds into every zone and returns what idle moves
//   controls               the ladder up and down from every deck, and the lift
//   idle(t, own, drive)    the lamps by what the ship is doing
import { THREE, sign } from '../../../storyboard/rig.js';
import { roundedBox, wear } from '../../../storyboard/shipkit.js';
import { surfaces, lamps, bin, mesh, meshes, cube, pipe, onWall, shell, deckPlate, plate, coffers, dress, grating, ladderRun, wellRim, liftShaft, part, hitBox, placard, ringAt, LAMPS } from './kit.js';
import { DECKS, ORDER, NAMES, HEADROOM, CEILING, LAYOUT, FLIGHT_WELL, LADDER, LIFT, OPS, wall, clipFrom } from './plan.js';
import { SECONDS as BURN, shine, stage } from './burn.js';

export const AREAS = [];
export const DOORWAYS = [];

const { well: W, ladder: L, lift: F } = LAYOUT;
const WELL = { kind: 'rect', at: [(W.x[0] + W.x[1]) / 2, (W.z[0] + W.z[1]) / 2], half: [(W.x[1] - W.x[0]) / 2, (W.z[1] - W.z[0]) / 2] };
const FLIGHT_OPENING = { kind: 'rect', at: [0, (FLIGHT_WELL.z[0] + FLIGHT_WELL.z[1]) / 2], half: [0.625, 0.625] };
const LIFTED = ORDER.filter((deck) => deck !== 'cockpit');  // the decks the lift stops at
const NUMBER = { airlock: 1, galley: 2, cabins: 3, medbay: 4, ops: 5, cockpit: 6 };
const UNDER = { airlock: 'AIRLOCK  ·  SUIT LOCKERS', galley: 'GALLEY  ·  STORES', cabins: 'CREW QUARTERS', medbay: 'MEDICAL', ops: 'OPERATIONS', cockpit: 'FLIGHT DECK' };
const BUILT = ORDER.filter((deck) => deck !== 'ops');      // the decks this file builds
const top = (deck) => (deck === 'cockpit' ? CEILING.cockpit : DECKS[deck] + HEADROOM);

// Each deck's lining: the walls left bare of conduits and handholds where a deck's own fittings
// stand against them ([wall, from, to] along it), and its stencils ([sheet, wall, along, height,
// width]); walls are numbered round the octagon from its dorsal-starboard corner (1 starboard, 3
// the keel, 5 port, 7 the dorsal face).
const DRESS = {
  airlock: { skip: [5], clear: [[7, 0, 1], [1, 0, 1], [0, 0, 1], [2, 0, 1]], stencils: [[4, 3, 0.75, 2.45, 0.9], [2, 4, 0.5, 2.3, 0.62], [9, 1, 0.82, 2.35, 0.6]] },
  galley: { clear: [[5, 0, 1], [7, 0.3, 1]], stencils: [[0, 6, 0.5, 2.35, 0.7], [5, 2, 0.5, 2.3, 0.62], [7, 3, 0.75, 2.45, 0.5]] },
  cabins: { clear: [[7, 0, 1], [0, 0, 1], [6, 0, 1]], stencils: [[11, 4, 0.5, 2.3, 0.62], [6, 3, 0.8, 2.45, 0.5]] },
  medbay: { clear: [[7, 0, 1], [1, 0.2, 0.8]], stencils: [[2, 6, 0.5, 2.35, 0.62], [5, 4, 0.5, 2.3, 0.62], [3, 3, 0.75, 2.45, 0.6]] },
  cockpit: { skip: [7], clear: [[5, 0, 1], [0, 0, 1], [6, 0, 1]], stencils: [[1, 2, 0.5, 2.35, 0.5], [10, 4, 0.5, 2.3, 0.6]] },
};

// How far each deck's placard hangs from its height on the wall, so it is read whole: under the
// conduits where they run past it, over the medical bay's cabinets.
const HUNG = { galley: -0.14, cabins: -0.14, medbay: 0.3 };

// A moulded part with rounded edges, put in a heap: a box `w` by `h` by `d` about [x, y, z].
function moulded(into, w, h, d, x, y, z, radius, steps = 1) {
  const geometry = roundedBox(w, h, d, radius, steps);
  const { position, normal } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(position.getX(i) + x, position.getY(i) + y, position.getZ(i) + z);
    into.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    into.uv.push(position.getX(i) / w + 0.5, position.getY(i) / h + 0.5);
  }
  geometry.dispose();
}

// The conduits' ends (dress, in kit.js, runs them along each wall): each turns in through the lining.
function elbows(bins, ceiling, { skip = [], clear = [] }) {
  for (let k = 0; k < 8; k += 1) {
    if (skip.includes(k) || clear.some(([w, a, b]) => w === k && a <= 0.5 && b >= 0.5)) continue;
    for (const [dy, r, into] of [[0.32, 0.045, bins.steel], [0.45, 0.03, bins.trim], [0.56, 0.028, bins.orange]]) {
      for (const [t, way] of [[0.04, -1], [0.96, 1]]) {
        const { p, n, along } = onWall(k, t, ceiling - dy, 0.12 + r);
        const turn = p.map((v, d) => v + along[d] * way * r * 2.6);
        pipe(into, [p, turn, turn.map((v, d) => v - n[d] * (0.14 + r))], r, 6);
      }
    }
  }
}

// The hatch's rim: its stripes at one slant and size on all sides, and a rounded nosing round its
// edge on the floor and round the ceiling under it.
function dressRim(bins, y, { x: [x0, x1], z: [z0, z1] }, under) {
  const { position, uv } = bins.caution;
  for (let i = 0; i < position.length / 3; i += 1) {
    const [x, z] = [position[i * 3], position[i * 3 + 2]];
    const front = i < 6;  // wellRim lays the front strip first
    uv[i * 2] = (front ? x : z) * 4;
    uv[i * 2 + 1] = front ? (z - z1) / 0.1 : (x < x0 + 0.01 ? x0 - x : x - x1) / 0.1;
  }
  const mid = [(x0 + x1) / 2, (z0 + z1) / 2];
  for (const at of under ? [y, y - 0.5] : [y]) {
    for (const x of [x0, x1]) cube(bins.steel, 0.036, 0.03, z1 - z0 + 0.036, x, at, mid[1]);
    for (const z of [z0, z1]) cube(bins.steel, x1 - x0, 0.03, 0.036, mid[0], at, z);
  }
}

// The lift's shaft with its front corners rounded, a call button in its bezel, and on each leaf a
// rubber seal down its closing edge and a pull let into it.
function dressLift(bins, y, leaves, mats) {
  const [x0, x1] = F.x;
  const front = F.z[1];
  for (const x of [x0 + 0.015, x1 - 0.015]) moulded(bins.bulkhead, 0.1, HEADROOM, 0.1, x, y + HEADROOM / 2, front - 0.015, 0.034, 2);
  moulded(bins.steel, 0.09, 0.16, 0.012, F.door + 0.66, y + 1.25, front + 0.054, 0.005);
  moulded(bins.dark, 0.05, 0.05, 0.016, F.door + 0.66, y + 1.285, front + 0.058, 0.007);
  moulded(bins.cyan, 0.034, 0.034, 0.016, F.door + 0.66, y + 1.285, front + 0.063, 0.007);
  moulded(bins.dark, 0.05, 0.05, 0.016, F.door + 0.66, y + 1.215, front + 0.058, 0.007);
  for (const leaf of leaves) {
    const { side } = leaf.userData;
    const fittings = bin();
    moulded(fittings, 0.014, 2.2, 0.05, -side * 0.223, 0, 0, 0.006);
    moulded(fittings, 0.036, 0.3, 0.052, -side * 0.196, -0.02, 0.003, 0.016, 2);
    mesh(leaf, fittings, mats.black);
  }
}

// A deck's placard: enamel on a moulded plate, standing off the lining clear of its frames, its
// lettering faintly lit from behind.
function deckSign(bins, zone, deck, y) {
  const at = y + 2.3 + (HUNG[deck] ?? 0);
  const z = deck === 'cockpit' ? -1.2 : -0.2;
  const x = Math.min(wall(at - 0.2).hw, wall(at + 0.2).hw) - 0.1;
  moulded(bins.rib, 0.036, 0.44, 1.28, x, at, z, 0.015, 2);
  for (const dz of [-0.45, 0.45]) cube(bins.rib, 0.1, 0.1, 0.05, x + 0.05, at, z + dz);
  const face = sign(zone, 1.2, 0.36, (pen, w, h) => placard(pen, w, h, `DECK ${NUMBER[deck]}`, UNDER[deck]), { x: x - 0.0195, y: at, z, ry: -Math.PI / 2, ppm: 440, fog: false });
  const { map } = face.material;
  face.material = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#FFFFFF', emissiveIntensity: 0.4, roughness: 0.9, metalness: 0 });
}

// The lamps' colours: each deck's own cast at rest, the lamps' faces, spooling and battle stations.
const CAST = {
  airlock: { color: '#ACCFE4', power: 3.4 },
  galley: { color: '#FFE7C8', power: 7.0 },
  cabins: { color: '#F4EEE2', power: 5.6 },
  medbay: { color: '#EEF6FF', power: 9.0 },
  cockpit: { color: '#9CB6E2', power: 4.4 },
};
const SPILL = { color: '#FFB46A', power: 2.6 };    // the warm spill off the cockpit's dash
const STRIP = new THREE.Color(LAMPS.strip);
const AMBER = new THREE.Color(LAMPS.amber);
const RED = new THREE.Color(LAMPS.battle);
const BATTLE = 0.6;                                 // a lamp's power at battle stations, of its power at rest
const FILL = { sky: '#BBCFDB', ground: '#30363C', power: 0.49 };
// The fill on the decks modelled in Blender, which are lit by their own fittings as the show's are.
const DIM = { ops: { sky: '#5A9CBC', power: 0.28 } };

export function build({ scene, zones }) {
  const mats = surfaces();
  const live = lamps();
  // The lift's enamel is kept cleaner than the walls; the stripes round the hatches are trodden.
  const worn = { ship: 'rocinante', ...mats.bulkhead.userData.wearWith };
  const enamel = wear(mats.bulkhead.clone(), { ...worn, grime: 0.03, chips: 0, relief: 0.08 });
  const caution = live.caution.clone();
  caution.flatShading = false;
  wear(caution, { ...worn, grime: 0.5, chips: 0.012, mirror: 0.1 });
  const lights = {};
  const lifts = {};
  for (const deck of BUILT) {
    const zone = zones[deck];
    const y = DECKS[deck];
    const ceiling = top(deck);
    const bins = { lining: bin(), ceiling: bin(), plating: bin(), grate: bin(), stencil: bin(), bulkhead: bin(), rib: bin(), deck: bin(), steel: bin(), trim: bin(), orange: bin(), dark: bin(), strip: bin(), caution: bin(), cyan: bin() };
    const look = DRESS[deck];

    // The lining and its dressing, and the deck plate with its grating at the ladder's head. The
    // airlock deck leaves its port wall to the chamber, the cockpit its dorsal face to the display
    // wall.
    shell(bins.lining, y, ceiling, { skip: look.skip ?? [], base: y });
    dress(bins, y, ceiling, look);
    elbows(bins, ceiling, look);
    deckPlate(bins.plating, y, deck === 'airlock' ? [] : [deck === 'cockpit' ? FLIGHT_OPENING : WELL]);
    for (const rect of LAYOUT.gratings[deck] ?? []) grating(bins, y, rect);

    // The ceiling, with the well cut through it where the ladder goes on up; over the airlock deck,
    // only aft of the chamber's bulkhead, the chamber having its own. Its beams, and a lamp let in
    // between them over each of the deck's lights.
    const roof = deck === 'airlock' ? clipFrom(ringAt(ceiling - 0.05), LAYOUT.inner.x) : ringAt(ceiling - 0.05);
    const { x: [left, right], z: [back, front] } = W;
    const holes = deck === 'cockpit' ? [] : [[[left, back], [right, back], [right, front], [left, front]]];
    plate(bins.ceiling, roof, ceiling, -1, holes);
    const gaps = [[left - 0.12, right + 0.12, back - 0.4, front + 0.1]];
    if (deck === 'airlock') gaps.push([-6, LAYOUT.inner.x + 0.1, -4, 4]);
    if (deck === 'cockpit') gaps.push([-6, 6, 1.2, 6]);
    coffers(bins, ceiling, { gaps });

    // The ladder: rungs up the keel face of the well to the deck above, and the hatch's rim here.
    // The medical bay's runs on up ops' deep well, and its ceiling has the rim ops' floor would.
    if (deck !== 'cockpit') ladderRun(bins, y, deck === 'medbay' ? DECKS.ops - 0.25 : y + 3.5);
    if (deck === 'medbay') {
      for (const x of W.x) cube(bins.steel, 0.036, 0.03, W.z[1] - W.z[0] + 0.036, x, ceiling, (W.z[0] + W.z[1]) / 2);
      for (const z of W.z) cube(bins.steel, W.x[1] - W.x[0], 0.03, 0.036, (W.x[0] + W.x[1]) / 2, ceiling, z);
    }
    if (deck !== 'airlock') {
      const well = deck === 'cockpit' ? FLIGHT_WELL : W;
      wellRim(bins, y, { rails: deck !== 'cockpit', well });
      dressRim(bins, y, well, deck !== 'cockpit');
    }

    // The lift's shaft and doors.
    if (LIFTED.includes(deck)) {
      lifts[deck] = liftShaft(bins, zone, { ...mats, bulkhead: enamel }, y, HEADROOM, `roci-lift-${deck}`);
      dressLift(bins, y, lifts[deck], mats);
    }

    // The deck's placard, high on the starboard wall.
    deckSign(bins, zone, deck, y);

    // The ladder's two handles to point at: the rungs going up, the hatch going down.
    if (deck !== 'cockpit') hitBox(zone, `roci-ladder-up-${deck}`, 0.9, 2.4, 0.5, L.x, y + 1.4, L.rungs + 0.2);
    const downWell = deck === 'cockpit' ? FLIGHT_WELL : W;
    if (deck !== 'airlock') hitBox(zone, `roci-ladder-down-${deck}`, 1.0, 0.7, 0.88, deck === 'cockpit' ? 0 : L.x, y + 0.35, (downWell.z[0] + downWell.z[1]) / 2);

    // The deck's lamps, each a light panel let into the ceiling (the airlock chamber's into its own,
    // higher ceiling), with the light under it; and the warm spill off the
    // cockpit's dash, low down.
    const cast = CAST[deck];
    lights[deck] = LAYOUT.lamps[deck].map(([lx, lz, low]) => {
      const spill = low !== undefined;
      const roofY = deck === 'airlock' && lx < LAYOUT.inner.x ? CEILING.airlockChamber : ceiling;
      const light = new THREE.PointLight(spill ? SPILL.color : cast.color, spill ? SPILL.power : cast.power, spill ? 5 : 9, 1.2);
      light.position.set(lx, spill ? y + low : roofY - 0.3, lz);
      light.userData = { rest: new THREE.Color(spill ? SPILL.color : cast.color), power: spill ? SPILL.power : cast.power, spill };
      zone.add(light);
      if (!spill) {
        cube(bins.dark, 0.62, 0.05, 0.62, lx, roofY - 0.025, lz);
        moulded(bins.strip, 0.52, 0.03, 0.52, lx, roofY - 0.056, lz, 0.012);
        // Its bezel, and two louvres across the glass.
        for (const s of [-0.28, 0.28]) {
          cube(bins.rib, 0.06, 0.04, 0.62, lx + s, roofY - 0.066, lz);
          cube(bins.rib, 0.5, 0.04, 0.06, lx, roofY - 0.066, lz + s);
        }
        for (const s of [-0.085, 0.085]) cube(bins.rib, 0.5, 0.02, 0.014, lx, roofY - 0.076, lz + s);
      }
      return light;
    });
    if (deck === 'airlock') {
      const [chamber, lockers, wall, passage] = lights[deck];
      chamber.position.set(-3.12, y + 2.76, 0.20);
      chamber.userData.rest.set('#7CD2EC');
      chamber.userData.power = 4.8;
      lockers.userData.power = 0.92;
      wall.userData.power = 0.8;
      passage.userData.power = 2.25;
      passage.userData.rest.set('#9CE2ED');
    }

    meshes(zone, bins, { ...mats, bulkhead: enamel, strip: live.strip, caution, cyan: live.cyan }, `${deck}-spine`);
  }

  // A faint fill over the whole inside, so no corner falls to black.
  const fill = new THREE.HemisphereLight(FILL.sky, FILL.ground, FILL.power);
  scene?.add(fill);
  return { lights, lifts, fill, now: 0, burnAt: null };
}

// The lift's doors part as it is worked, and close again behind the owner.
const lifted = (p) => (p < 0.3 ? p / 0.3 : p > 0.7 ? (1 - p) / 0.3 : 1);

export const controls = [
  // Up from ops is by its companion ladder and gantry (ops.js), down from the cockpit the same way.
  ...ORDER.slice(0, ORDER.indexOf('ops')).map((deck, i) => ({
    id: `${deck}-up`,
    part: `roci-ladder-up-${deck}`,
    kind: 'ladder',
    act: 'go',
    label: `Ladder: climb up to ${NAMES[ORDER[i + 1]]}`,
    to: LADDER(DECKS[deck], DECKS[ORDER[i + 1]]).up,
  })),
  ...ORDER.slice(1).map((deck, i) => ({
    id: `${deck}-down`,
    part: `roci-ladder-down-${deck}`,
    kind: 'ladder',
    act: 'go',
    label: `Ladder: climb down to ${NAMES[ORDER[i]]}`,
    to: deck === 'cockpit' ? OPS.climb.gantry : LADDER(DECKS[ORDER[i]], DECKS[deck]).down,
  })),
  ...LIFTED.map((deck) => ({
    id: `${deck}-lift`,
    part: `roci-lift-${deck}`,
    kind: 'button',
    act: 'go',
    label: deck === F.top ? 'Lift: down to the airlock' : 'Lift: up to ops',
    seconds: 1.4,
    to: LIFT(deck === F.top ? DECKS.airlock : DECKS[F.top]),
    move: (p, own) => part(own?.lifts?.[deck], lifted(p)),
  })),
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
      const { rest, power, spill } = light.userData;
      tint.copy(battle && !spill ? RED : rest).lerp(AMBER, spill ? 0 : amber);
      if (wash) tint.lerp(wash.color, wash.amount);
      light.color.copy(tint);
      light.intensity = power * (battle && !spill ? BATTLE : 1) + 2.5 * kick;
    }
  }
  strip.copy(battle ? RED : STRIP).lerp(AMBER, amber);
  if (wash) strip.lerp(wash.color, wash.amount);
  lamps().strip.color.copy(strip);
  if (own.fill) own.fill.intensity += ((DIM[drive.zone] ?? FILL).power - own.fill.intensity) * Math.min(1, Math.max(0, t - own.now) * 6);
  own.now = t;
  if (own.fill) own.fill.color.copy(battle ? RED : tint.set((DIM[drive.zone] ?? FILL).sky)).lerp(AMBER, amber);
}
