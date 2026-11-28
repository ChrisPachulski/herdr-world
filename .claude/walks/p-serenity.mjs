// Matched shots of Serenity as she is: for each frame of the reference board
// (refs/serenity/board.md), the camera put where it best matches that frame's view of our ship, and
// a pair made of the frame (left) and our shot (right), the same height. Outside, the camera orbits
// the berthed hull at the frame's angle; a frame taken in space or in the open sky hides the
// hangar against the frame's sky, and a frame on the ground hides only what of the hangar stands
// in the line of sight. A frame of her in flight has the hull posed as the frame has it, in this
// page only, by the hull's own burn() and turnPods(): the pods turned, the drive's glow and its
// flare. Inside, the owner walks up the ramp, stands in the area the frame was taken in, and the
// camera is held where the frame's camera stands, looking where it looks.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-serenity.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those frames. The ship's own code is untouched; the camera is held by
// wrapping the page's render, in this page only (shots.mjs). The berth is the bridge's, or this
// page's own (w-serenity.mjs). Pairs go to PAIRS (default ../pairs beside this rig), the frames
// are read from REFS (default ../../refs/serenity).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
import { rep, until, closePanel } from './common.mjs';
import { docked } from './w-serenity.mjs';
import { SPACE, bare, pin, snap, toWorld, clear, restore, pair } from './shots.mjs';
import { profileFrame } from './f-serenity.mjs';
import { berth } from './walk-with-berth.mjs';

const SHIP = 'serenity';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const W = 1410;                                     // the shots' size: the frames' 2.35 to 1
const H = 600;
const SPAN = [[-8.4, 8.4], [0, 9.3], [-12.5, 14]];   // the hull's box, in its metres, for the lines of sight
const UP = 4.2;                                     // the upper deck, in the room: catwalks, aft hall, engine room
const GALLEY = 7.0;                                 // the galley's floor
const HALL = 8.0;                                   // the foredeck hall's floor
const BR = 8.45;                                    // the bridge's floor
const BUNK = 5.5;                                   // the captain's bunk

// Outside, in the hull's coordinates (+z the nose, +x port, the deck y = 0; the body's middle near
// [0, 4.4, -2], the drive's bulb at z -10.9, 4.7 up; the pods at x +-6.9, z -6). "Nose left" in a
// frame is the port side seen from +x. `sky` hides the hangar and sets the background; `pose` is
// { level, flare, pods } for the hull; `up` the camera's up for a rolled frame.
const OUTSIDE = [
  { n: '01', eye: [12.5, 6.7, 14.7], look: [0, 6.6, 6.7], fov: 42, sky: SPACE },
  { n: '02', eye: [33, 5.5, 9], look: [0, 3.8, 0.5], fov: 34, note: 'the hangar in place of the desert lot' },
  { n: '03', eye: [29, 1.6, 8], look: [0, 3.8, 0.5], fov: 37, sky: '#C9D5E2', pose: { phase: 'land', flight: 0.30, gear: 0.25 }, note: 'descent and downwash' },
  { n: '04', eye: [17, 4.0, 18], look: [0, 4.6, 3.5], fov: 47 },
  { n: '05', eye: [12, 14, 18], look: [0, 5.6, 2.8], fov: 49 },
  { n: '06', eye: [0.8, 20, -26], look: [0, 4.6, 0.2], fov: 41, sky: '#8C6F5A', pose: { level: 0.6, gear: 1 } },
  { n: '07', eye: [8.0, 1.65, -24], look: [0, 4.4, -6.8], up: [0.22, 0.97, 0], fov: 43, sky: SPACE, pose: { gear: 1 }, note: 'cold drive and pod bells' },
  { n: '08', eye: [1.8, 3.0, -31], look: [0, 5.0, -4.3], fov: 37, sky: '#9DB3C6', pose: { level: 0.7, gear: 1, pitch: -0.28 } },
  { n: '09', eye: [-29, 19, -18], look: [0, 4.3, 0], fov: 29, sky: SPACE, pose: { phase: 'orbit', gear: 1 }, note: 'folded gear and violet coast plume' },
  { n: '10', eye: [4.5, 12.6, 3.8], look: [0.3, 7.12, -2.12], fov: 54, sky: SPACE },
  { n: '11', eye: [11.5, 5.6, 4.0], look: [3.2, 6.1, 1.1], fov: 36, note: 'our name: white brushed letters over a red-brown round, forward flank' },
  { n: '44', eye: [6.7, 7.2, -19.4], look: [0.5, 4.3, -9.8], fov: 51, sky: '#3E3A38', pose: { burnAt: 0.125, gear: 1 }, note: 'collar ignition before thrust' },
  { n: '45', eye: [0.3, 3.6, -33], look: [0, 4.3, -8], fov: 43, sky: '#6E8270', pose: { burnAt: 0.51, gear: 1 }, note: 'full thrust' },
];

// Inside, in the room's coordinates (serenity/plan.js: the bay's floor y = 0, the middle of the
// cargo door's sill the origin, the nose +z, port +x). `stand` is where the feet are put, so the
// room's zones are drawn as from there; `ramp` 'up' shuts the cargo door for the frame.
const INSIDE = [
  { n: '12', stand: [0.4, 0, -5.5], eye: [0.5, 1.6, -6.2], look: [0, 1.7, 1.0], fov: 52, ramp: 'down' },
  { n: '13', stand: [-0.4, 0, -3.6], eye: [-0.4, 1.6, -3.6], look: [2.2, 1.4, -0.6], fov: 60, ramp: 'down' },
  { n: '14', stand: [0.3, 0, -7.5], eye: [0.3, 1.75, -8.6], look: [0, 3.0, 0], fov: 52, ramp: 'up' },
  { n: '15', stand: [1.88, 0, -1.87], eye: [1.88, 1.70, -1.87], look: [4.61, 1.22, -2.63], fov: 53 },
  { n: '16', stand: [-2.6, 0, -1.4], eye: [-2.6, 2.0, -1.4], look: [1.0, 1.2, -7.5], fov: 56 },
  { n: '17', stand: [-1.6, 0, -2.4], eye: [-1.8, 1.1, -2.4], look: [-3.6, 3.5, -6.5], fov: 65 },
  { n: '18', stand: [0.6, 0, -1.4], eye: [0.6, 1.75, -1.4], look: [0, 2.8, -10.4], fov: 50 },
  { n: '19', stand: [-4.0, UP, -7.8], eye: [-2.38, UP + 1.7, -3.55], look: [-0.16, 0.28, -5.37], fov: 60 },
  { n: '20', stand: [3.6, UP, -7.9], eye: [3.4, UP + 1.9, -7.9], look: [0, 0, -3.0], fov: 60 },
  { n: '21', stand: [2.2, 0, -7.4], eye: [2.2, 1.2, -7.6], look: [0, 3.0, -8.7], fov: 55 },
  { n: '22', stand: [1.13, GALLEY, -6.5], eye: [1.13, GALLEY + 1.7, -7.12], look: [0, GALLEY + 1.1, -1.3], fov: 60 },
  { n: '23', stand: [1.30, GALLEY, -2.3], eye: [1.17, GALLEY + 1.7, -2.0], look: [-0.3, GALLEY + 1.19, -7.9], fov: 56 },
  { n: '24', stand: [2.0, GALLEY, -2.5], eye: [2.0, GALLEY + 1.6, -2.2], look: [0.2, GALLEY + 1.2, -8.7], fov: 64 },
  { n: '25', stand: [1.3, GALLEY, -2.3], eye: [1.3, GALLEY + 1.3, -2.1], look: [-0.4, GALLEY + 1.1, -8.8], fov: 60 },
  { n: '26', stand: [2.28, GALLEY, -6.65], eye: [2.28, GALLEY + 1.7, -6.65], look: [0.95, GALLEY + 1.28, -8.8], fov: 53, note: 'painted vines and the upper landing' },
  { n: '27', stand: [0, HALL, 0.9], eye: [0, HALL + 1.6, 0.9], look: [0, HALL + 1.4, 9.6], fov: 60 },
  { n: '28', stand: [1.56, GALLEY, -11.11], eye: [1.56, GALLEY + 1.70, -11.11], look: [0.75, GALLEY + 1.19, -9.15], fov: 63 },
  { n: '29', stand: [1.49, GALLEY, -9.16], eye: [1.49, GALLEY + 1.70, -9.16], look: [0.56, GALLEY + 1.10, -10.81], fov: 63 },
  { n: '30', stand: [-1.0, BUNK, 2.0], eye: [-1.9, BUNK + 1.6, 2.9], look: [-0.6, BUNK + 1.5, 1.3], fov: 62 },
  { n: '31', stand: [-1.0, BUNK, 2.0], eye: [-0.7, BUNK + 1.6, 3.1], look: [-2.4, BUNK + 0.6, 2.0], fov: 58 },
  { n: '32', stand: [0.72, 0, -9.48], eye: [0.72, 1.70, -9.48], look: [1.47, 1.44, -12.35], fov: 60 },
  { n: '33', stand: [1.65, 0, -9.48], eye: [1.65, 1.70, -9.48], look: [1.24, 1.47, -12.31], fov: 62 },
  { n: '34', stand: [1.58, 0, -9.57], eye: [1.58, 1.70, -9.57], look: [0.61, 1.55, -12.09], fov: 66 },
  { n: '35', stand: [-3.77, 0, -10.05], eye: [-3.84, 1.71, -9.81], look: [-2.21, 1.43, -11.14], fov: 67 },
  { n: '36', stand: [-3.72, 0, -10.05], eye: [-3.72, 1.67, -10.05], look: [-1.82, 1.53, -11.16], fov: 69, note: 'chair, carriage and open pressure oval' },
  { n: '37', stand: [-0.15, UP, -9.57], eye: [-0.15, UP + 1.70, -9.57], look: [0.15, UP + 1.39, -15.9], fov: 56 },
  { n: '38', stand: [0.88, UP, -14.84], eye: [0.88, UP + 1.7, -14.84], look: [0.63, UP + 1.75, -19.1], fov: 67 },
  { n: '39', stand: [2.43, UP, -16.88], eye: [2.43, UP + 1.70, -16.88], look: [0.05, UP + 1.53, -16.88], fov: 77 },
  { n: '40', stand: [0, BR, 11.2], eye: [0, BR + 1.7, 10.8], look: [0, BR + 1.05, 14.5], fov: 65, sky: SPACE },
  { n: '41', stand: [-0.95, BR, 12.15], seat: 'bridge-pilot', fov: 62 },
  { n: '42', stand: [-0.95, BR, 12.15], eye: [-0.55, BR + 1.35, 14.05], look: [0, BR + 0.9, 10.6], fov: 76 },
  { n: '43', stand: [-0.95, BR, 12.15], eye: [-1.1, BR + 1.25, 13.1], look: 'serenity-dinos', fov: 40 },
];

// The hull posed in this page: its drive's glow and flare, and its pods' turn, by the hull's own
// functions; kept against the ship's idle, which sets them every frame aboard. null gives them
// back to the ship.
const pose = (page, p) => page.evaluate(async ([id, q]) => {
  const hull = await import('/world/ships/serenity/hull.js');
  const flight = await import('/world/ships/serenity/burn.js');
  const { setGear } = await import('/world/ships/index.js');
  const spec = (await import(`/world/ships/${id}.js`)).default;
  const { sorties } = window.herdrWorld;
  const s = sorties.list().find((entry) => entry.id === id && entry.state === 'docked');
  const craft = sorties.craft(s.key).craft;
  const parts = craft.userData.parts;
  if (window.serenityShotPitch) craft.rotateX(-window.serenityShotPitch);
  window.serenityShotPitch = q?.pitch ?? 0;
  if (window.serenityShotPitch) craft.rotateX(window.serenityShotPitch);
  const apply = (on, at) => {
    if (!at) return;
    const level = at.level ?? 0;
    if (at.phase) flight.idle(0, on, { phase: at.phase, flight: at.flight });
    else if (at.burnAt) flight.ringBurn(on, flight.stage(at.burnAt));
    else {
      flight.idle(0, on);
      hull.burn(on, level);
    }
  };
  if (!spec.posedHere) {
    const idle = spec.idle;
    spec.idle = function posed(t, own, ...rest) {
      idle.call(this, t, own, ...rest);
      apply(own, window.serenityPose);
    };
    spec.posedHere = true;
  }
  window.serenityPose = q;
  setGear(craft, q?.gear ?? 0);
  apply(parts, q ?? {});
  return !!parts?.drive;
}, [SHIP, p]);

// Where a named part of the room is.
const partAt = (page, name) => page.evaluate((n) => {
  const o = window.herdrWorld.voyage.scene()?.getObjectByName(n);
  if (!o) return null;
  o.updateWorldMatrix(true, false);
  const v = o.getWorldPosition(o.position.clone());
  return [v.x, v.y, v.z];
}, name);

// Only the frames named in ONLY (a comma list of numbers), when it is set.
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const wanted = (list) => list.filter((view) => !ONLY || ONLY.has(view.n));

async function seats(page, press, dir, where) {
  for (const [name, control] of [['pilot', 'bridge-pilot'], ['copilot', 'bridge-copilot']]) {
    if (!await press(control)) throw new Error(`FAILED: could not sit at the ${name}'s seat`);
    await until(page, (r) => !!r.sitting && !r.going, 10000);
    await closePanel(page);
    const at = await page.evaluate(() => {
      const { camera, voyage } = window.herdrWorld;
      return { eye: camera.position.toArray(), feet: voyage.drive().feet };
    });
    console.log('SEAT', where, name, JSON.stringify(at));
    await snap(page, dir, `41-${name}-${where}`);
    if (!await press(control)) throw new Error(`FAILED: could not stand from the ${name}'s seat`);
    await until(page, (r) => !r.sitting, 10000);
  }
}

async function watchedFlight(page, press, dir) {
  await page.evaluate(() => window.herdrWorld.voyage.goTo([-0.95, 8.45, 12.15], Math.PI));
  if (!await press('bridge-pilot')) throw new Error('FAILED: cannot sit at the helm for the watch');
  await until(page, (r) => !!r.sitting && !r.going, 10000);
  await closePanel(page);
  await page.evaluate(() => {
    const { renderer, sorties, voyage, camera } = window.herdrWorld;
    const key = voyage.holding();
    const held = sorties.craft(key)?.craft;     // only a docked ship gives its model: keep it before she lifts
    const chunks = [];
    const recorder = new MediaRecorder(renderer.domElement.captureStream(12));
    recorder.ondataavailable = ({ data }) => chunks.push(data);
    const original = renderer.render;
    const frames = new Map();
    const capture = (id, values) => {
      if (!frames.has(id)) frames.set(id, { data: renderer.domElement.toDataURL('image/png'), values });
    };
    renderer.render = function (scene, eye) {
      const result = original.call(this, scene, eye);
      const report = voyage.report();
      if (eye !== camera || report.watch !== 'hangar') return result;
      const track = sorties.track(key);
      const craft = held;
      const parts = craft?.userData.parts;
      if (!parts?.drive) return result;
      const { state, t } = track;
      const { spill, haze, shafts } = parts.drive;
      const values = { state, t, collar: spill.emissiveIntensity, haze: haze.material.opacity,
        shafts: shafts.opacity, pods: parts.pods[0].rotation.x, gear: [] };
      craft.traverse((object) => {
        if (object.userData.gear) values.gear.push(object.visible);
      });
      if (state === 'lifting' && values.pods < -1.30) capture('watch-lift', values);
      if (state === 'outbound' && t > 0.60) capture('watch-level', values);
      if (state === 'charging' && values.collar > 0.26 && values.shafts === 0) capture('watch-ignition', values);
      if (state === 'charging' && values.shafts > 0.65) capture('watch-full-burn', values);
      if (state === 'landing' && values.pods < -1.30) capture('watch-downwash', values);
      if (state === 'landing' && t > 2.87) capture('watch-touchdown', values);
      return result;
    };
    recorder.start();
    window.serenityWatch = { recorder, chunks, frames, original };
  });
  if (!await press('bridge-burn')) throw new Error('FAILED: cannot work the throttle for the watch');
  const orbit = await until(page, (r) => r.phase === 'orbit', 150000);
  if (orbit.phase !== 'orbit') throw new Error('FAILED: watched flight did not reach orbit');
  if (await page.evaluate(() => document.body.dataset.panel === 'open')) {  // the session panel opens on arrival and keeps V from the page
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
  }
  await page.keyboard.press('v');
  const lookOut = await until(page, (r) => r.view === 'outside', 10000);
  if (lookOut.view !== 'outside') throw new Error('FAILED: V did not switch to the exterior in orbit');
  await snap(page, dir, 'watch-orbit');
  await page.keyboard.press('v');
  await until(page, (r) => r.view === 'inside', 10000);
  await press('bridge-pilot');
  await until(page, (r) => !r.sitting, 10000);
  await seats(page, press, dir, 'orbit');
  if (!await press('bridge-home')) throw new Error('FAILED: cannot work Nav for the watched return');
  const home = await until(page, (r) => r.phase === 'docked', 150000);
  const footage = await page.evaluate(async () => {
    const { recorder, chunks, frames, original } = window.serenityWatch;
    window.herdrWorld.renderer.render = original;
    const done = new Promise((resolve) => { recorder.onstop = resolve; });
    recorder.stop();
    await done;
    const blob = new Blob(chunks, { type: recorder.mimeType });
    const video = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
    return { frames: [...frames], video };
  });
  for (const [name, { data, values }] of footage.frames) {
    writeFileSync(path.join(dir, `${name}.png`), Buffer.from(data.split(',')[1], 'base64'));
    console.log(name, JSON.stringify(values));
  }
  writeFileSync(path.join(dir, 'serenity-watched-flight.webm'), Buffer.from(footage.video.split(',')[1], 'base64'));
  for (const id of ['lift', 'level', 'ignition', 'full-burn', 'downwash', 'touchdown']) {
    if (!footage.frames.some(([name]) => name === `watch-${id}`)) throw new Error(`FAILED: watched flight missed ${id}`);
  }
  if (home.phase !== 'docked') throw new Error('FAILED: watched flight did not come home');
}

export default async ({ page, wait, press, evalIn }) => {
  const made = [];
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours'));    // run.mjs's <outdir>
  const profiles = [];
  const profile = async (name, isolated = false) => {
    const data = await profileFrame(page, name, isolated);
    profiles.push(data);
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, 'serenity-frame-profile.json'), JSON.stringify(profiles, null, 2));
    console.log('PROFILE', JSON.stringify(data));
  };
  const keep = (view, file) => made.push([view.n, file, { missing: view.missing ?? null, note: view.note ?? null }]);
  const measure = ['12', '22', '41'].every((id) => !ONLY || ONLY.has(id));
  console.log('berth', await docked(page));
  if (measure && !await evalIn(() => window.herdrWorld.sorties.list().some(({ id }) => id === 'falcon'))) {
    await berth(page, 'falcon', { from: process.env.FALCON_FROM || '' });
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.herdrWorld?.sorties.list().some(({ id }) => id === 'falcon'), null, { timeout: 8000 }).catch(() => console.log('no free berth for the Falcon in this page'));
    await page.waitForFunction(() => window.herdrWorld?.sorties.list().some(({ id }) => id === 'serenity'), null, { timeout: 30000 });
  }
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await page.setViewportSize({ width: W, height: H });
  await wait(1500);
  if (measure) {
    const falcon = await evalIn(() => window.herdrWorld.voyage.drop('falcon', 'corridor'));
    if (falcon) {
      await until(page, (r) => r.zone === 'corridor' && r.where === 'room', 10000);
      await wait(800);
      await profile('Falcon corridor');
      await closePanel(page);
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !window.herdrWorld.voyage.busy());
    } else {
      console.log('PROFILE Falcon corridor unavailable in this browser berth');
    }
  }

  // Outside, the ramp up.
  for (const view of wanted(OUTSIDE)) {
    const v = await toWorld(page, SHIP, view);
    const hidden = await clear(page, { ...v, sky: view.sky ?? null }, SPAN);
    console.log(view.n, 'posed', await pose(page, view.pose ?? null));
    await pin(page, { ...v, only: !!view.sky });
    await bare(page);
    await wait(1400);
    console.log(view.n, 'hid', hidden);
    keep(view, await snap(page, dir, view.n));
  }
  await pose(page, null);
  await restore(page);

  // Aboard at the cargo entrance, using the same room scene as the walk.
  const inside = wanted(INSIDE);
  const watch = !ONLY || process.env.WATCH_SERENITY === '1';
  if (inside.length || watch) {
    const boarded = await page.evaluate((id) => window.herdrWorld.voyage.drop(id, 'bay'), SHIP);
    const ready = await until(page, (r) => r.where === 'room' && !r.going, 20000);
    if (!boarded || ready.where !== 'room') throw new Error('FAILED: could not drop into the cargo bay for the shots');
  }
  for (const view of inside) {
    await pin(page, null);
    // The owner faces where the shot looks, so the zones drawn through the doors are the ones the
    // shot sees (cabin.js draws neighbours from the owner's own camera, not the pinned one).
    const target = typeof view.look === 'string' ? (await partAt(page, view.look)) ?? view.eye : view.look;
    const yaw = view.seat ? Math.PI : Math.atan2(-(target[0] - view.eye[0]), -(target[2] - view.eye[2]));
    const went = await evalIn(([at, y]) => window.herdrWorld.voyage.goTo(at, y), [view.stand, yaw]);
    if (!went) throw new Error(`FAILED: the camera's walking position is unavailable for frame ${view.n}`);
    await wait(700);
    if (view.ramp && ((await rep(page)).ajar > 0.5) !== (view.ramp === 'down')) {
      await press('cargo-ramp');
      const r = await until(page, (x) => view.ramp === 'down' ? x.ajar >= 0.99 : x.ajar <= 0.01, 20000);
      console.log(view.n, 'ramp', r.ajar);
    }
    const look = typeof view.look === 'string' ? await partAt(page, view.look) : view.look;
    if (view.sky) {
      const outside = await toWorld(page, SHIP, { eye: [0, 0, 0], look: [0, 0, 1] });
      await clear(page, { ...outside, sky: view.sky }, SPAN);
    }
    if (view.seat) {
      await press(view.seat);
      await until(page, (r) => !!r.sitting && !r.going, 10000);
    } else {
      await pin(page, { eye: view.eye, look, fov: view.fov });
    }
    await closePanel(page);
    await bare(page);
    await wait(1200);
    const at = await rep(page);
    console.log(view.n, 'stood', went, JSON.stringify({ zone: at.zone, drawn: at.drawn }));
    keep(view, await snap(page, dir, view.n));
    if (view.sky) await restore(page);
    if (measure && ['12', '22', '41'].includes(view.n)) {
      await profile(`Serenity ${at.zone}`, true);
    }
    if (view.seat) {
      await press(view.seat);
      await until(page, (r) => !r.sitting, 10000);
      await seats(page, press, dir, 'hangar');
    }
  }
  await pin(page, null);

  // The pairs.
  for (const [n, file, label] of made.sort((a, b) => a[0].localeCompare(b[0]))) console.log('pair', pair(REFS, PAIRS, n, file, label));
  if (watch) await watchedFlight(page, press, dir);
};
