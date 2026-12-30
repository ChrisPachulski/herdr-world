// The engine room (34, 55, and 49 for the pilot light): modelled in Blender over its stills
// (blender/engine.py, engine.glb) and put into the ship here. The two furnaces side by
// side at the far end, the pipe rack over the way to them, the red riveted walls, the switch plate, the valve and the ladder.
//
// What this file adds: the furnaces' slots, which burn up with the drive and flash white as it fires;
// the pilot light, which never goes out and stands taller when it is turned up; the valve's wheel; and
// the door from the passage.
//
// What this file gives, as every part of the inside does (stock.js, rooms): AREAS and DOORWAYS (plan.js
// OWN), build, the two controls, and idle.
import { THREE } from '../../../storyboard/rig.js';
import { roomModel, read, hitBox, turnAbout } from './model.js';
import { door, slide } from './doors.js';
import { flash, SECONDS } from './darkmatter.js';
import { OWN, PLACES } from './plan.js';

export const { areas: AREAS, doorways: DOORWAYS } = OWN.engine;

const BYTES = await read(new URL('./engine.glb', import.meta.url));
const WHEEL = [4.07, 1.165, 2.538];                  // the valve wheel's hub, on the port wall
const PILOT = [1.805, 0.5, 5.54];                   // the pilot light's window
const FOOT = [1.807, 0.44, 5.54];                   // where its flame stands
// The flame: its two colours, and not the burner's foot, which stands in the same box.
const FLAME = { box: [[1.77, 1.845], [0.43, 0.58], [5.53, 5.55]], of: ['lampPilot', 'lampCore'] };
// The two tabs its sign hangs on, which come a millimetre through the sign's face: set back behind it.
const TABS = { box: [[1.64, 1.97], [0.66, 0.715], [5.568, 5.71]], of: ['iron'] };
const PULLS = ['pull_port_a', 'pull_port_b', 'pull_starboard_a', 'pull_starboard_b'];
const COLD = new THREE.Color('#B93C02');
const HOT = new THREE.Color('#FFB040');
const WHITE = new THREE.Color('#F4EEFF');

export function build({ zones, scene }) {
  const model = roomModel(zones.engine, BYTES, { place: PLACES.engine, name: 'engine', apart: ['lampSlots'], loose: { flame: FLAME, tabs: TABS } });
  const { nodes, root } = model;
  nodes.tabs.position.z = 0.003;
  // The leaf stands apart from the room, to be drawn from the passage while the room behind it is not.
  const leaf = new THREE.Group();
  leaf.name = 'pe-engine-door';
  leaf.position.copy(root.position);
  leaf.rotation.copy(root.rotation);
  leaf.add(nodes.door_engine);
  scene.add(leaf);
  hitBox(root, 'pe-engine-valve', [0.3, 0.5, 0.5], [WHEEL[0] - 0.08, WHEEL[1], WHEEL[2]]);
  hitBox(root, 'pe-pilot-light', [0.46, 0.52, 0.2], [PILOT[0], PILOT[1] + 0.06, PILOT[2] - 0.04]);
  return {
    model,
    slots: model.lamps.lampSlots,
    wheel: nodes.wheel_engine,
    pulls: PULLS.map((name) => nodes[name]),
    flame: nodes.flame,
    doors: [door('engine', [{ node: nodes.door_engine, run: [1.32, 0] }])],
    last: null,
    jumpAt: null,
    settled: 'docked',
    turn: 0,
    boost: 0,
  };
}

export const controls = [
  {
    id: 'engine-valve',
    part: 'pe-engine-valve',
    kind: 'wheel',
    label: 'Valve: give it a turn',
    seconds: 1.4,
    move: (p, own) => {
      if (!own?.wheel) return;
      turnAbout(own.wheel, WHEEL, 'x', -Math.PI * 2 * p);
      own.turn = Math.sin(Math.PI * p);
    },
  },
  {
    id: 'engine-pilot',
    part: 'pe-pilot-light',
    kind: 'button',
    label: 'Pilot light: turn it up',
    seconds: 1.2,
    move: (p, own) => {
      if (own) own.boost = Math.sin(Math.PI * p);
    },
  },
];

export function idle(t, own, drive = {}) {
  if (!own?.doors) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  slide(own.doors, drive.feet, dt);
  // The burn: up with the lift, full through the jump and the drop; the flash at the jump's start.
  const phase = drive.phase ?? 'docked';
  if (phase === 'docked' || phase === 'orbit') own.settled = phase;
  if (phase === 'jump') own.jumpAt ??= t;
  else own.jumpAt = null;
  const bright = own.jumpAt === null ? 0 : flash((t - own.jumpAt) / (own.settled === 'orbit' ? SECONDS.home : SECONDS.out));
  const level = phase === 'docked' || phase === 'orbit' ? 0 : phase === 'lift' || phase === 'land' ? drive.flight ?? 0 : 1;
  const flicker = 0.06 * Math.sin(t * 9.1) + 0.04 * Math.sin(t * 23.7);
  own.slots.color.copy(COLD).lerp(HOT, THREE.MathUtils.clamp(0.4 + 0.45 * level + 0.5 * own.turn + flicker, 0, 1)).lerp(WHITE, bright);
  // The room takes the furnaces' light as they burn up.
  own.model.paint.color.setRGB(1 + 0.35 * level + 0.2 * own.turn + 1.6 * bright, 1 + 0.18 * level + 0.1 * own.turn + 1.5 * bright, 1 + 0.1 * level + 1.6 * bright);
  const tall = 1 + 0.06 * Math.sin(t * 13.3) + 0.04 * Math.sin(t * 7.1) + 0.15 * level + 0.7 * own.boost + 0.1 * bright;
  own.flame.scale.set(1 + 0.25 * own.boost, tall, 1);
  own.flame.position.set(-FOOT[0] * 0.25 * own.boost, FOOT[1] * (1 - tall), -0.004);
}
