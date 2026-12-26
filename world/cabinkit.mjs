// A cabin with no browser, for tests: the real createCabin (cabin.js) boarding a real ship from
// the stable, with a page that does nothing standing in for the browser's. A test boards, lets
// time pass a frame at a time, presses what the owner would, and reads where the cabin has put
// the camera, what the doors are doing and what it told voyage.js (onSeated, onSit, onLeft).
import { THREE } from '../storyboard/rig.js';

// The hull lettering and the rooms' screens are drawn on a canvas. Here one that draws nothing
// stands in, and a window and a document that keep what listens to them, so a test can press a key.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
// What listens is kept by the boarding it began in (boardShip), so a ship once left is not kept by them.
const ears = () => ({ window: new Map(), document: new Map() });
const always = ears();                              // what listened before any boarding
let heard = always;
const listen = (on) => (type, fn) => {
  if (!heard[on].has(type)) heard[on].set(type, []);
  heard[on].get(type).push(fn);
};
globalThis.document ??= {};
Object.assign(globalThis.document, {
  createElement: globalThis.document.createElement ?? (() => ({ width: 0, height: 0, getContext: () => pen, style: {} })),
  addEventListener: listen('document'),
  documentElement: { addEventListener() {} },
  getElementById: () => null,
  pointerLockElement: null,
});
globalThis.window ??= {};
globalThis.window.addEventListener = listen('window');

const { SHIPS, buildShip } = await import('./ships/index.js');
const { createCabin } = await import('./cabin.js');

// Board `id`, standing on a berth at `at` turned `yaw` about the upright. `area` is as voyage.js
// gives it to cabin.enter: null for where boarding sets the owner down, 'helm' for the helm's seat;
// left undefined, it is what the ship's own boardingArea asks for, as F on it would give.
// `busy` and `spoken` are as voyage.js gives them: a panel has the keyboard, a flight has Space.
export function boardShip(id, { at = [0, 0, 0], yaw = 0, area, busy = () => false, spoken = () => false } = {}) {
  const spec = SHIPS.find((ship) => ship.id === id);
  const scene = new THREE.Scene();
  const craft = buildShip(id);
  craft.position.set(...at);
  craft.rotation.y = yaw;
  scene.add(craft);
  scene.updateMatrixWorld(true);
  const camera = new THREE.PerspectiveCamera(62, 1280 / 800, 0.1, 4000);
  const canvas = { addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }) };
  const told = { seated: 0, sits: [], left: [], controls: [] };
  const own = ears();
  heard = own;
  const hearing = (type) => [always, own].flatMap(({ window }) => window.get(type) ?? []);
  const cabin = createCabin({
    canvas, camera, scene,
    sorties: { craft: (key) => (key === id ? { craft } : null) },
    shade: { style: {}, hidden: true },
    tip: { hidden: true, textContent: '' },
    typing: () => false,
    busy,
    spoken,
    onSeated: () => { told.seated += 1; },
    onSit: (seat) => told.sits.push(seat),
    onLeft: (how, out) => told.left.push({ how, out }),
    onControl: (control, state) => told.controls.push({ control, state }),
  });
  const asked = area === undefined ? spec.interior?.boardingArea?.([0, 0, 40]) ?? null : area;
  if (!cabin.enter(id, asked)) throw new Error(`${id} could not be boarded`);
  let seconds = 0;
  const kit = {
    spec, craft, scene, camera, cabin, told,
    // Let `time` seconds pass, a frame of `dt` at a time.
    run(time, dt = 1 / 60) {
      for (let left = time; left > 1e-9; left -= dt) {
        seconds += dt;
        cabin.tick(dt, seconds);
      }
      return kit;
    },
    // Frames until `done()`, for at most `most` seconds. True when it came.
    until(done, most = 30, dt = 1 / 60) {
      for (let left = most; left > 0 && !done(); left -= dt) kit.run(dt, dt);
      return !!done();
    },
    // A key pressed and let go, as the page's own listeners hear it.
    key(code, held = 0) {
      const event = { code, key: code, target: null, repeat: false, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, preventDefault() {} };
      for (const fn of hearing('keydown')) fn(event);
      if (held) kit.run(held);
      for (const fn of hearing('keyup')) fn(event);
      return kit;
    },
    // A key event of `type` ('keydown' or 'keyup') with `more` over a plain press, as the page's
    // own listeners hear it: whether one of them cancelled the browser's own action for it.
    send(type, code, more = {}) {
      let cancelled = false;
      const event = { code, key: code, target: null, repeat: false, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, preventDefault: () => (cancelled = true), ...more };
      for (const fn of hearing(type)) fn(event);
      return cancelled;
    },
    // Walk to (x, z) of where the feet are (the room's coordinates, or the hull's on the porch) with
    // W held and the body turned to it each frame, as the walks in a browser do. True when the feet
    // came within `tol` of it; false when they stopped short.
    walkTo([x, z], { tol = 0.08, most = 20, dt = 1 / 60 } = {}) {
      const feet = cabin.drive.feet;
      const down = { code: 'KeyW', key: 'w', target: null, repeat: false, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, preventDefault() {} };
      for (const fn of hearing('keydown')) fn(down);
      let still = 0;
      let reached = false;
      for (let left = most; left > 0 && !reached && still < 30; left -= dt) {
        const was = [feet.x, feet.z, cabin.where()];
        feet.yaw = Math.atan2(-(x - feet.x), -(z - feet.z));
        kit.run(dt, dt);
        reached = Math.hypot(feet.x - x, feet.z - z) < tol;
        still = cabin.where() === was[2] && Math.hypot(feet.x - was[0], feet.z - was[1]) < 1e-4 ? still + 1 : 0;
      }
      for (const fn of hearing('keyup')) fn(down);
      return reached;
    },
    report: () => cabin.report(),
    eye: () => camera.position.clone(),
  };
  kit.until(() => cabin.seated(), 5);
  return kit;
}
