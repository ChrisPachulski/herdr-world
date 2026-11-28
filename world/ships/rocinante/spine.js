// The keel spine and the decks' structure: what every deck of the Rocinante has, built once for all
// six so the decks read as one ship. On each, the hull's lining clad in padded blue-grey panels in
// their frames, with an upright at every corner and half way along each long wall, rails at the
// floor, the waist and under the ceiling, conduits on brackets round the upper wall, handholds and
// stencils; the deck plate and its grating; the coffered ceiling with handholds on its beams and
// its lamps let in between them; the ladder climbing the keel face of the well through a hatch in
// every deck, its rim striped and railed; the crew lift's shaft beside it with its sliding doors
// (the airlock deck to ops); the deck's stencilled placard; and its lamps, each in its fitting on
// the ceiling, with the deck's own cast: white over the airlock, warm in the galley, bright and cold
// in the medical bay, dim blue in ops with the consoles' warm spill. The ladders and the lift are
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
import { surfaces, lamps, bin, meshes, cube, shell, deckPlate, plate, coffers, dress, grating, ladderRun, wellRim, liftShaft, part, hitBox, placard, ringAt, LAMPS } from './kit.js';
import { DECKS, ORDER, NAMES, HEADROOM, CEILING, LAYOUT, FLIGHT_WELL, LADDER, LIFT, wall, clipFrom } from './plan.js';
import { SECONDS as BURN, shine, stage } from './burn.js';

export const AREAS = [];
export const DOORWAYS = [];

const { well: W, ladder: L, lift: F } = LAYOUT;
const WELL = { kind: 'rect', at: [(W.x[0] + W.x[1]) / 2, (W.z[0] + W.z[1]) / 2], half: [(W.x[1] - W.x[0]) / 2, (W.z[1] - W.z[0]) / 2] };
const FLIGHT_OPENING = { kind: 'rect', at: [0, (FLIGHT_WELL.z[0] + FLIGHT_WELL.z[1]) / 2], half: [0.625, 0.625] };
const LIFTED = ORDER.filter((deck) => deck !== 'cockpit');  // the decks the lift stops at
const NUMBER = { airlock: 1, galley: 2, cabins: 3, medbay: 4, ops: 5, cockpit: 6 };
const UNDER = { airlock: 'AIRLOCK  ·  SUIT LOCKERS', galley: 'GALLEY  ·  STORES', cabins: 'CREW QUARTERS', medbay: 'MEDICAL', ops: 'OPERATIONS', cockpit: 'FLIGHT DECK' };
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
  ops: { clear: [[7, 0, 1], [5, 0.15, 0.85], [1, 0.25, 0.85]], stencils: [[0, 0, 0.5, 2.35, 0.62], [3, 6, 0.5, 2.35, 0.62], [10, 3, 0.8, 2.45, 0.6]] },
  cockpit: { skip: [7], clear: [[5, 0, 1], [0, 0, 1], [6, 0, 1]], stencils: [[1, 2, 0.5, 2.35, 0.5], [10, 4, 0.5, 2.3, 0.6]] },
};

// The lamps' colours: each deck's own cast at rest, the lamps' faces, spooling and battle stations.
const CAST = {
  airlock: { color: '#ACCFE4', power: 3.4 },
  galley: { color: '#FFE7C8', power: 7.0 },
  cabins: { color: '#F4EEE2', power: 5.6 },
  medbay: { color: '#EEF6FF', power: 9.0 },
  ops: { color: '#7FA2D8', power: 4.2 },
  cockpit: { color: '#9CB6E2', power: 4.4 },
};
const SPILL = { color: '#FFB46A', power: 2.6 };    // the warm spill off ops' consoles and the cockpit's dash
const STRIP = new THREE.Color(LAMPS.strip);
const AMBER = new THREE.Color(LAMPS.amber);
const RED = new THREE.Color(LAMPS.battle);
const BATTLE = 0.6;                                 // a lamp's power at battle stations, of its power at rest
const FILL = { sky: '#BBCFDB', ground: '#30363C', power: 0.49 };

export function build({ scene, zones }) {
  const mats = surfaces();
  const live = lamps();
  const lights = {};
  const lifts = {};
  for (const deck of ORDER) {
    const zone = zones[deck];
    const y = DECKS[deck];
    const ceiling = top(deck);
    const bins = { lining: bin(), ceiling: bin(), plating: bin(), grate: bin(), stencil: bin(), bulkhead: bin(), rib: bin(), deck: bin(), steel: bin(), trim: bin(), orange: bin(), dark: bin(), strip: bin(), caution: bin() };
    const look = DRESS[deck];

    // The lining and its dressing, and the deck plate with its grating at the ladder's head. The
    // airlock deck leaves its port wall to the chamber, the cockpit its dorsal face to the display
    // wall.
    shell(bins.lining, y, ceiling, { skip: look.skip ?? [], base: y });
    dress(bins, y, ceiling, look);
    deckPlate(bins.plating, y, deck === 'airlock' ? [] : [deck === 'cockpit' ? FLIGHT_OPENING : WELL]);
    for (const rect of LAYOUT.gratings[deck] ?? []) grating(bins, y, rect);

    // The ceiling, with the well cut through it where the ladder goes on up; over the airlock deck,
    // only aft of the chamber's bulkhead, the chamber having its own. Its beams, and a lamp let in
    // between them over each of the deck's lights.
    const roof = deck === 'airlock' ? clipFrom(ringAt(ceiling - 0.05), LAYOUT.inner.x) : ringAt(ceiling - 0.05);
    const roofWell = deck === 'ops' ? { x: [-1.16, 1.16], z: [FLIGHT_WELL.z[0], 0.19] } : W;
    const { x: [left, right], z: [back, front] } = roofWell;
    const holes = deck === 'cockpit' ? [] : [[[left, back], [right, back], [right, front], [left, front]]];
    plate(bins.ceiling, roof, ceiling, -1, holes);
    const gaps = [[left - 0.12, right + 0.12, back - 0.4, front + 0.1]];
    if (deck === 'airlock') gaps.push([-6, LAYOUT.inner.x + 0.1, -4, 4]);
    if (deck === 'cockpit') gaps.push([-6, 6, 1.2, 6]);
    coffers(bins, ceiling, { gaps });

    // The ladder: rungs up the keel face of the well to the deck above, and the hatch's rim here.
    if (deck !== 'cockpit' && deck !== 'ops') ladderRun(bins, y, y + 3.5);
    if (deck !== 'airlock') wellRim(bins, y, { rails: !['ops', 'cockpit'].includes(deck), well: deck === 'cockpit' ? FLIGHT_WELL : W });

    // The lift's shaft and doors.
    if (LIFTED.includes(deck)) lifts[deck] = liftShaft(bins, zone, mats, y, HEADROOM, `roci-lift-${deck}`);

    // The deck's placard, high on the starboard wall.
    const side = wall(y + 2.3);
    sign(zone, 1.2, 0.36, (pen, w, h) => placard(pen, w, h, `DECK ${NUMBER[deck]}`, UNDER[deck]), { x: side.hw - 0.03, y: y + 2.3, z: deck === 'cockpit' ? -1.2 : -0.2, ry: -Math.PI / 2, ppm: 220, fog: false });

    // The ladder's two handles to point at: the rungs going up, the hatch going down.
    const upLadder = deck === 'ops' ? FLIGHT_WELL.ladder : L;
    if (deck !== 'cockpit') hitBox(zone, `roci-ladder-up-${deck}`, 0.9, 2.4, 0.5, upLadder.x, y + 1.4, upLadder.rungs + 0.2);
    const downWell = deck === 'cockpit' ? FLIGHT_WELL : W;
    if (deck !== 'airlock') hitBox(zone, `roci-ladder-down-${deck}`, 1.0, 0.7, 0.88, deck === 'cockpit' ? 0 : L.x, y + 0.35, (downWell.z[0] + downWell.z[1]) / 2);

    // The deck's lamps, each a light panel let into the ceiling (the airlock chamber's into its own,
    // higher ceiling), with the light under it; and the warm spill off ops' consoles and the
    // cockpit's dash, low down.
    const cast = CAST[deck];
    lights[deck] = LAYOUT.lamps[deck].map(([lx, lz, low]) => {
      const spill = low !== undefined;
      const roofY = deck === 'airlock' && lx < LAYOUT.inner.x ? CEILING.airlockChamber : ceiling;
      const light = new THREE.PointLight(spill ? SPILL.color : cast.color, spill ? SPILL.power : cast.power, spill ? 5 : 9, 1.2);
      light.position.set(lx, spill ? y + low : roofY - 0.3, lz);
      light.userData = { rest: new THREE.Color(spill ? SPILL.color : cast.color), power: spill ? SPILL.power : cast.power, spill };
      zone.add(light);
      if (!spill && deck !== 'ops') {
        cube(bins.dark, 0.62, 0.05, 0.62, lx, roofY - 0.025, lz);
        cube(bins.strip, 0.5, 0.02, 0.5, lx, roofY - 0.058, lz);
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

    meshes(zone, bins, { ...mats, strip: live.strip, caution: live.caution }, `${deck}-spine`);
  }

  // A faint fill over the whole inside, so no corner falls to black.
  const fill = new THREE.HemisphereLight(FILL.sky, FILL.ground, FILL.power);
  scene?.add(fill);
  return { lights, lifts, fill, now: 0, burnAt: null };
}

// The lift's doors part as it is worked, and close again behind the owner.
const lifted = (p) => (p < 0.3 ? p / 0.3 : p > 0.7 ? (1 - p) / 0.3 : 1);

export const controls = [
  ...ORDER.slice(0, -1).map((deck, i) => ({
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
    to: LADDER(DECKS[ORDER[i]], DECKS[deck]).down,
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
  if (own.fill) own.fill.color.copy(battle ? RED : tint.set(FILL.sky)).lerp(AMBER, amber);
}
