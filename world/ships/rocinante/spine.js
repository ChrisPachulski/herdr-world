// The keel spine: what joins the decks of the Rocinante, each of which is modelled whole in Blender
// and put into the room by its own file. The ladder from deck to deck and the lift from the airlock
// deck to ops are worked from here, and here every deck's lamps go to the amber cast as the drive
// spools and to red battle stations through each burn, with the faint fill over the whole inside.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     none: each deck's area is its own file's
//   build({ scene })       makes the fill, and what each deck's file hands in: its lamps
//                          (lights[deck], as model.js's roomLamps makes them) and its lift's leaves
//                          (lifts[deck], as kit.js's part slides them)
//   controls               the ladder up and down from every deck, and the lift
//   idle(t, own, drive)    the lamps by what the ship is doing
import { THREE } from '../../../storyboard/rig.js';
import { lamps, part, LAMPS } from './kit.js';
import { ORDER, NAMES, ladderTo, liftTo, OPS } from './plan.js';
import { SECONDS as BURN, shine, stage } from './burn.js';

export const AREAS = [];
export const DOORWAYS = [];

const LIFTED = ORDER.filter((deck) => deck !== 'cockpit');  // the decks the lift stops at
const TOP = 'ops';

// The lamps' colours: the service decks' strips at rest, spooling and battle stations.
const STRIP = new THREE.Color(LAMPS.strip);
const AMBER = new THREE.Color(LAMPS.amber);
const RED = new THREE.Color(LAMPS.battle);
const BATTLE = 0.6;                                 // a lamp's power at battle stations, of its power at rest
const FILL = { sky: '#BBCFDB', ground: '#30363C', power: 0.49 };
// The fill on the decks modelled in Blender, which are lit by their own fittings as the show's are.
const DIM = { airlock: { sky: '#7FAABF', power: 0.34 }, galley: { sky: '#8FABC2', power: 0.34 }, cabins: { sky: '#5C9DC6', power: 0.5 }, medbay: { sky: '#A9C4CB', power: 0.22 }, ops: { sky: '#5A9CBC', power: 0.28 }, cockpit: { sky: '#5A9CBC', power: 0.18 },
  shop: { sky: '#7FA8C2', power: 0.5 }, engineering: { sky: '#5F9FB4', power: 0.42 } };

export function build({ scene }) {
  // A faint fill over the whole inside, so no corner falls to black.
  const fill = new THREE.HemisphereLight(FILL.sky, FILL.ground, FILL.power);
  scene?.add(fill);
  return { lights: {}, lifts: {}, fill, now: 0, burnAt: null };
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
  ...LIFTED.map((deck) => ({
    id: `${deck}-lift`,
    part: `roci-lift-${deck}`,
    kind: 'button',
    act: 'go',
    label: deck === TOP ? 'Lift: down to the airlock' : 'Lift: up to ops',
    seconds: 1.4,
    to: liftTo(deck === TOP ? 'airlock' : TOP),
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
  if (own.fill) own.fill.color.copy(battle ? RED : tint.set((DIM[drive.zone] ?? FILL).sky)).lerp(AMBER, amber);
}
