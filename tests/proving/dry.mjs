// The same walk (aboard.mjs) with no browser and no page: the feet moved over the ship's plan by the
// engine's own step (world/floorplan.js), a frame at a time, the ship's own idle run beside them.
//
// It tells a wrong walk from a wrong ship. A leg the page would not walk but this one does is the
// page's or the ship's: a door that stays shut, a control that is not there. One that fails here
// too is the plan's or the walk's own, and is said to be. It also proves the walk itself, over
// every ship, in the tests, where no browser runs.
import { standAt, walkStep, placeAt, WALK } from '../../world/floorplan.js';
import { aboard } from './aboard.mjs';

const FRAME = 1 / 60;

// The world aboard.mjs asks for, over a built ship: { window, document, KeyboardEvent, tour }.
export function dryWorld(THREE, spec, { room, built, parts }) {
  const kept = globalThis.document;                 // the stand-in canvas the ships' lettering is drawn on
  const plan = room.userData.floorplan ?? spec.interior.plan;
  const feet = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  const drive = { t: 0, flight: 0, phase: 'docked', shake: 0, kick: Infinity, cloister: false, screen: 'idle', sessions: [], ajar: 1, zone: null, outside: 'hangar', sky: null, seated: false, where: 'room', feet };
  const camera = new THREE.PerspectiveCamera();
  const keys = new Set();
  let frames = 0;
  let going = 0;
  const hands = new Map();                          // the controls worked that move something: { on, count, from }
  const put = (at, near) => {
    const on = placeAt(plan, at[0], at[2], near ?? at[1], true);
    Object.assign(feet, { x: at[0], y: on?.y ?? at[1], z: at[2] });
    drive.zone = on?.zone ?? null;
  };
  const carry = (id) => {
    const control = spec.interior.controls.find((entry) => entry.id === id);
    if (!control || (control.phase && control.phase !== drive.phase)) return false;
    if (control.act !== 'go' || !control.to?.at) {
      const hand = hands.get(id) ?? { on: false, count: 0 };
      hands.set(id, { ...hand, on: !hand.on, count: hand.count + 1, from: drive.t });
      return true;
    }
    put(control.to.at);
    going = 10;
    return true;
  };
  const voyage = {
    drive: () => drive,
    scene: () => room,
    press: carry,
    goTo(id) { const { at } = plan.areas.find((area) => area.id === id).spawn; put(at); return true; },
    report: () => ({ cabin: { where: 'room', zone: drive.zone, sitting: null, going: going > 0, beaming: null, drawn: null, pointing: null } }),
  };
  const canvas = { dispatchEvent(event) { if (event.type === 'keydown') keys.add(event.code); else keys.delete(event.code); } };
  const frame = async () => {
    frames += 1;
    drive.t += FRAME;
    if (going) going -= 1;
    else if (keys.has('KeyW')) {
      const step = walkStep(feet, -Math.sin(feet.yaw) * WALK * FRAME, -Math.cos(feet.yaw) * WALK * FRAME, (x, z) => standAt(plan, x, z, feet.y, true), plan);
      if (step) {
        Object.assign(feet, { x: step.x, y: step.y, z: step.z });
        drive.zone = step.zone ?? drive.zone;
      }
    }
    for (const [id, hand] of hands) {
      const control = spec.interior.controls.find((entry) => entry.id === id);
      control.move?.(Math.min(1, (drive.t - hand.from) / (control.seconds ?? 0.4)), built, hand);
    }
    if (frames % 3 === 0) spec.idle?.(drive.t, parts, null, built, drive, undefined);
  };
  put(plan.areas[0].spawn.at);
  return {
    window: {
      herdrWorld: { voyage, camera, scene: new THREE.Scene() },
      __steady: { frame, frames: () => frames },
      __load: async (file) => (file.includes('/ships/') ? { default: spec } : import(new URL(`../..${file}`, import.meta.url).href)),
    },
    document: { getElementById: () => canvas, createElement: (...args) => (kept ?? globalThis.document).createElement(...args) },
    KeyboardEvent: class { constructor(type, { code }) { Object.assign(this, { type, code }); } },
  };
}

// Every room of the ship walked to, from the first: { areas, missed: [{ id, why }], frames, metres }.
export async function dryWalk(THREE, spec, made) {
  const world = dryWorld(THREE, spec, made);
  const kept = Object.fromEntries(Object.keys(world).map((name) => [name, globalThis[name]]));
  Object.assign(globalThis, world);
  try {
    const areas = await aboard({ ship: spec.id, eyes: false });
    const tour = world.window.__tour;
    const missed = [];
    for (let left = [...areas]; left.length;) {
      const leg = await tour.next(left);
      if (leg.id === null) {
        missed.push(...left.map((id) => ({ id, why: leg.why })));
        break;
      }
      left = left.filter((id) => id !== leg.id);
      if (!leg.ok) {
        missed.push({ id: leg.id, why: leg.why });
        await tour.place(leg.id);
      }
    }
    return { areas, missed, frames: world.window.__steady.frames() };
  } finally {
    Object.assign(globalThis, kept);
  }
}
