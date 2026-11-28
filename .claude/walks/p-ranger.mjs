// Matched shots of the Ranger as it is: for each frame of the reference board
// (refs/ranger/board.md), the camera put where it best matches that frame's view of our ship, and a
// pair made of the frame (left) and our shot (right), the same height. The page takes each frame's
// shape (16:9) before its shot.
//
// - docked: the hull on its berth, the camera at the frame's angle and framing; the other ships and
//   whatever of the hangar stands in the line of sight are hidden.
// - flight: the hull alone against the frame's sky (the berth's ground gear hidden, or folded), the
//   engines run by the hull's own engines() with the drive the cabin hands them in that phase.
// - open: the stern hatch and dry steps in their fully deployed pose.
// - sortie: the production flight effect, paused on the board's corresponding beat.
// - room: aboard, the feet put in the zone of the shot and the camera held in the room's own metres
//   (the hull's and the room's are the same: scale 1, turn 0).
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-ranger.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those frames. The ship's own code is untouched; the camera is held by
// wrapping the page's render, in this page only (pairkit.mjs). The berth is this page's own
// (w-ranger.mjs). Pairs go to PAIRS (default ../pairs beside this rig), the frames are read from REFS
// (default ../../refs/ranger).
//
// Handedness (plan.js): +z the nose, +x port; the stern hatch is at z -10.6 on the middle line, the docking
// throat at z -5.6, the cabin from z -4.55 to 0.3, the cockpit forward of it.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { docked, closePanel } from './w-ranger.mjs';
import { kit, frame, pair } from './pairkit.mjs';

const SHIP = 'ranger';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const LANE = existsSync(path.join(HERE, 'run.mjs')) ? path.join(HERE, '..') : path.join(HERE, '..', '..', '..');
const REFS = process.env.REFS || path.join(LANE, '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(LANE, 'pairs');
const SHOTS = process.env.SHOTS || path.join(LANE, 'shots');
const SPACE = '#05070C', DAY = '#A9AFAE', MIST = '#B9BDBA';

// Hull and room cameras are in hull metres. Sortie cameras use the flight scene's coordinates.
const VIEWS = [
  // The hull from outside.
  { n: '01', state: 'sortie', progress: 0.95, eye: [-3.9, 3.9, 3.5], look: [1.0, 2.2, -15], fov: 42, note: 'over the port shoulder with the orbital limb' },
  { n: '02', state: 'flight', eye: [-9.4, 3.65, -3.5], look: [0, 2.08, 1.0], fov: 34, sky: SPACE, note: 'grazing the swept bevel and shallow crown' },
  { n: '03', state: 'sortie', outbound: false, progress: 0.57, fov: 49, note: 'closing on the Endurance arm' },
  { n: '04', state: 'sortie', progress: 0.079, fov: 44, note: 'separating from the Endurance collar' },
  { n: '05', state: 'sortie', outbound: false, progress: 0.67, eye: [5.5, 5.2, 12.6], look: [0, 4.2, 5.6], fov: 44, note: 'Ranger and Endurance lips joined at hard capture' },
  { n: '06', state: 'flight', eye: [2.7, 17.5, -8.4], look: [0, 2.25, -1.9], up: [0, 0, 1], fov: 65, sky: SPACE, note: 'full dorsal surface including the aft service band' },
  { n: '07', state: 'sortie', outbound: false, progress: 0.61, eye: [-5.6, 3.8, 14], look: [0, 4.7, 3], fov: 56, note: 'the Endurance above the Ranger shoulder during alignment' },
  { n: '08', state: 'sortie', progress: 0.75, eye: [-4.1, 3.4, 4.1], look: [0.7, 1.7, -13.1], fov: 46, note: 'descending toward the planet over the port shoulder' },
  { n: '09', state: 'flight', eye: [3.16, 3.06, -3.02], look: [0.42, 2.38, 1.75], fov: 51, sky: DAY, note: 'grazing daylight across the thermal band and panes' },
  { n: '10', state: 'flight', eye: [2.36, 2.82, 5.15], look: [0.94, 2.30, 2.93], fov: 47, sky: DAY, note: 'the forward trapezoid and smaller panes close from outside' },
  { n: '11', state: 'sortie', progress: 0.868, fov: 48, note: 'low water run after liftoff' },
  { n: '12', state: 'flight', eye: [4.25, 4.10, -5.80], look: [1.2, 2.35, -2.75], fov: 50, sky: MIST, note: 'upper panes and wing-root wells from close above' },
  { n: '13', state: 'flight', eye: [-4.20, 3.36, -5.80], look: [-1.40, 2.18, -2.19], fov: 52, sky: SPACE, note: 'inset root strip and ringed service fittings' },
  { n: '14', state: 'flight', eye: [0, 2.05, 34], look: [0, 1.65, 0], fov: 20, sky: MIST, note: 'near-level nose-on silhouette with the keel visible below' },
  { n: '15', state: 'sortie', outbound: false, progress: 0.216, eye: [3.4, -0.38, 15.8], look: [2.9, 1.62, 9.3], fov: 45, note: 'the cold main bays above a diffuse descent jet' },
  { n: '16', state: 'open', eye: [0, 1.26, -36], look: [0, 1.45, -10.6], fov: 24, note: 'low square-on stern with dry hatch open and gear down' },
  { n: '17', state: 'open', eye: [0, 1.25, -51], look: [0, 1.50, -10.6], fov: 23, note: 'wide square-on stern with the boarding hatch open' },
  { n: '18', state: 'open', eye: [-7.4, 1.95, -24.5], look: [0, 1.32, -9.9], fov: 43, note: 'stern quarter with the hatch open and the flank blocks visible' },
  { n: '19', state: 'flight', eye: [-5.2, 1.28, -17.0], look: [0, 1.29, -10.4], fov: 45, sky: MIST, note: 'the pressure face and nested engine bay' },
  { n: '20', state: 'sortie', progress: 0.815, fov: 45, note: 'water ignition and the reflected stern plume' },
  { n: '21', state: 'sortie', outbound: false, progress: 0.231, eye: [-6.08, 0.36, 11.35], look: [-7.11, 0.37, 9.55], fov: 49, note: 'landing strut and foot lamp just before ice contact' },
  { n: '22', state: 'sortie', outbound: false, progress: 0.258, eye: [-5.83, 0.35, 11.1], look: [-7.12, 0.32, 9.53], fov: 39, note: 'layered shoe planted on the ice' },
  { n: '23', state: 'sortie', outbound: false, progress: 0.271, eye: [0, 0.32, 25.3], look: [0, 1.35, 8.3], fov: 35, note: 'both tip legs and the keel from deck level' },
  { n: '24', state: 'sortie', outbound: false, progress: 0.344, eye: [4.9, 0.52, -7.5], look: [0, 2.2, 1.0], fov: 65, note: 'the recessed keel panels during ice liftoff' },
  { n: '25', state: 'open', eye: [2.6, 1.7, -15.2], look: [0, 1.5, -10.6], fov: 50, note: 'the stern hatch open on its side hinge, the dry steps down, between the engine bays' },
  { n: '26', state: 'docked', eye: [0, 6.8, -8.8], look: [0, 3.5, -5.6], fov: 40, note: 'the docking collar from outside' },
  // The airlock, the docking throat, the cabin and the cockpit.
  { n: '27', state: 'room', area: 'dock', eye: [0.0, 2.0, -6.4], look: [0, 3.4, -5.6], fov: 70, up: [0, 0, 1], note: 'up at the docking hatch from the trunk' },
  { n: '28', state: 'room', area: 'dock', eye: [0.37, 2.24, -6.47], look: [0, 3.15, -5.6], fov: 73, up: [0, 0, 1], note: 'from standing eye height up the stepped trunk' },
  { n: '29', state: 'room', area: 'dock', eye: [0.05, 2.19, -5.66], look: [0, 3.17, -5.6], fov: 89, up: [0, 0, 1], note: 'the closed iris in front of the split inner lid' },
  { n: '30', state: 'room', area: 'cabin', eye: [0.0, 2.0, 0.1], look: [-0.2, 1.4, -3.2], fov: 70, note: 'the cabin from the cockpit door' },
  { n: '31', state: 'room', area: 'cabin', eye: [0.3, 2.2, -1.0], look: [0, 0.9, -3.8], fov: 60, note: 'the cabin floor and the aft wall' },
  { n: '32', state: 'room', area: 'cabin', eye: [-0.3, 2.1, -2.0], look: [1.6, 1.7, -2.0], fov: 60, note: 'the cabin wall to port' },
  { n: '33', state: 'room', area: 'cabin', eye: [0.3, 2.1, -2.0], look: [-1.6, 1.7, -2.2], fov: 60, note: 'the starboard wall of the cabin' },
  { n: '34', state: 'room', area: 'cabin', eye: [0, 2.0, -3.0], look: [0, 1.7, -4.5], fov: 65, note: 'the aft bulkhead' },
  { n: '35', state: 'room', area: 'cabin', eye: [0, 2.0, -3.4], look: [0, 1.7, 1.0], fov: 60, note: 'forward from the cabin to the cockpit' },
  { n: '36', state: 'room', area: 'cockpit', eye: [0, 2.1, 0.6], look: [0, 1.9, 3.0], fov: 75, note: 'the cockpit from aft' },
  { n: '37', state: 'room', area: 'cockpit', eye: [0.2, 2.1, 0.7], look: [0, 1.9, 3.0], fov: 70, note: 'the cockpit from aft' },
  { n: '38', state: 'room', area: 'cockpit', eye: [0.9, 2.0, 0.9], look: [0.5, 1.9, 3.2], fov: 55, note: 'behind the commander\'s seat' },
  { n: '39', state: 'room', area: 'cockpit', eye: [-0.4, 2.0, 1.1], look: [0.5, 2.1, 2.8], fov: 60, note: 'the seat from behind, roof overhead' },
  { n: '40', state: 'room', area: 'cockpit', eye: [0.5, 2.0, 1.4], look: [1.3, 1.8, 2.7], fov: 70, note: 'the left of the cockpit' },
  { n: '41', state: 'room', area: 'cockpit', eye: [0, 2.5, 0.5], look: [0, 1.7, 3.0], fov: 70, note: 'the cockpit from aft, higher' },
  { n: '42', state: 'room', area: 'cockpit', eye: [0.70, 1.94, 2.07], look: [0.72, 1.71, 4.02], fov: 38, note: 'low forward pane beside the powered center stack' },
  { n: '43', state: 'room', area: 'cockpit', eye: [0.86, 1.96, 2.15], look: [0.62, 1.38, 3.35], fov: 52, note: 'raised pilot bank with cyan screens and red lower keys' },
  // One wide view per area (no reference frame): shot to SHOTS.
  { n: 'w-airlock', wide: true, state: 'room', area: 'airlock', eye: [0, 2.2, -9.9], look: [0, 1.5, -7.0], fov: 75, note: 'the airlock from its stern door' },
  { n: 'w-dock', wide: true, state: 'room', area: 'dock', eye: [0, 2.0, -6.5], look: [0, 2.4, -4.6], fov: 75, note: 'the docking throat and its overhead hatch' },
  { n: 'w-dock-open', wide: true, state: 'room', area: 'dock', capture: 0.8, eye: [0.18, 2.24, -6.4], look: [0, 3.16, -5.6], fov: 73, up: [0, 0, 1], note: 'standing below the open bore at the hard-capture pose' },
  { n: 'w-cabin', wide: true, state: 'room', area: 'cabin', eye: [0, 2.1, 0.15], look: [0, 1.5, -3.5], fov: 80, note: 'the crew cabin from the cockpit door' },
  { n: 'w-cockpit', wide: true, state: 'room', area: 'cockpit', eye: [0, 2.1, 0.5], look: [0, 1.9, 3.2], fov: 80, note: 'the cockpit from aft' },
  { n: 'w-hull', wide: true, state: 'docked', eye: [14, 7, -20], look: [0, 2.6, 0], fov: 45, note: 'the Ranger on its berth from aft quarter' },
  { n: 'w-stern', wide: true, state: 'open', eye: [3.4, 2.2, -17], look: [0, 1.6, -10.6], fov: 60, note: 'the stern hatch open with its steps' },
];

const FEET = { airlock: [0, 0.54, -9.75], dock: [0, 0.54, -5.6], cabin: [0, 0.54, -2.42], cockpit: [0, 0.54, 1.0] };
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => (s.length < 3 ? s.padStart(2, '0') : s))) : null;
const of = (state) => VIEWS.filter((v) => v.state === state && (!ONLY || ONLY.has(v.n)));

// The hull's own engines run with `drive` (null: cold, as docked), the berth's ground gear shown or
// hidden with it, and the landing gear folded `gear` of the way.
const fly = (page, drive, gear) => page.evaluate(async ([d, g]) => {
  const { engines } = await import('/world/ships/ranger/hull.js');
  const craft = window.kitCraft;
  const parts = craft.userData.parts;
  engines(parts, d ?? {});
  craft.traverse((o) => { if (o.userData?.ground) o.visible = !d; });
  (await import('/world/ships/index.js')).setGear(craft, g);
  return parts?.state ? { jets: parts.state.jets, mains: parts.state.mains } : null;
}, [drive, gear]);

export default async ({ page, wait, stand, face, where }) => {
  const dir = path.resolve(process.argv[4] || path.join(LANE, 'ours'));    // run.mjs's <outdir>
  const k = kit(page, { ship: SHIP });
  const made = [];
  const take = async (view, name = view.n) => {
    await k.size(view.wide ? 16 / 9 : frame(REFS, view.n).aspect, 720);
    await k.pin({ ...view, frame: 'hull' });
    await wait(1300);
    const file = await k.snap(path.join(view.wide ? SHOTS : dir, `${name}.png`));
    if (name === view.n && !view.wide) made.push([view, file]);
  };

  console.log('berth', await docked(page, wait));
  await wait(1500);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  console.log('held', await k.hold());

  for (const view of of('docked')) {
    console.log(view.n, 'hid', await k.clear(view));
    await take(view);
  }
  for (const view of of('flight')) {
    console.log(view.n, 'engine', JSON.stringify(await fly(page, view.drive, view.gear ?? 0)));
    console.log(view.n, 'hid', await k.clear(view));
    await take(view);
  }
  const open = of('open');
  if (open.length) {
    await page.evaluate(async () => {
      const { poseSternHatch } = await import('/world/ships/ranger/boarding.js');
      poseSternHatch(1, window.kitCraft.userData.parts.sternHatch);
    });
    for (const view of open) {
      await k.clear(view);
      await take(view);
    }
    await page.evaluate(async () => {
      const { poseSternHatch } = await import('/world/ships/ranger/boarding.js');
      poseSternHatch(0, window.kitCraft.userData.parts.sternHatch);
    });
  }
  console.log('cold', JSON.stringify(await fly(page, null, 0)));
  await k.restore();

  for (const view of of('sortie')) {
    await k.size(frame(REFS, view.n).aspect, 720);
    const png = await page.evaluate(async (v) => {
      const { default: ranger } = await import('/world/ships/ranger.js');
      const { renderer, camera } = window.herdrWorld;
      const eye = camera.clone();
      eye.fov = v.fov;
      const outbound = v.outbound ?? true;
      const effect = ranger.interior.flight.create({ outbound });
      try {
        effect.exterior(v.progress, eye);
        if (v.eye) {
          eye.position.set(...v.eye);
          eye.lookAt(...v.look);
        }
        eye.far = effect.depth.far;
        eye.near = v.near ?? 0.08;
        eye.updateProjectionMatrix();
        eye.updateMatrixWorld(true);
        effect.frame(v.progress, eye, outbound);
        renderer.clear();
        renderer.render(effect.scene, eye);
        return renderer.domElement.toDataURL('image/png').split(',')[1];
      } finally {
        effect.dispose();
      }
    }, view);
    mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${view.n}.png`);
    writeFileSync(file, Buffer.from(png, 'base64'));
    made.push([view, file]);
  }
  if (of('room').length) {
    const boarded = await page.evaluate((id) => window.herdrWorld.voyage.drop(id), SHIP);
    await page.waitForFunction((id) => {
      const { cabin: room } = window.herdrWorld.voyage.report();
      return room.ship === id && room.where === 'room' && !room.beaming;
    }, SHIP, { timeout: 20000 });
    console.log('aboard', boarded);
    await closePanel(page);
    await page.evaluate(() => { window.kitHull = window.kitCraft; window.kitCraft = new window.herdrWorld.camera.constructor(); });
    for (const view of of('room')) {
      const [dx, dy, dz] = view.look.map((value, axis) => value - view.eye[axis]);
      const yaw = Math.atan2(-dx, -dz);
      const pitch = Math.atan2(dy, Math.hypot(dx, dz));
      const went = await stand(FEET[view.area], yaw);
      await face(yaw, pitch);
      if (view.capture !== undefined) await page.evaluate(async (progress) => {
        const { default: ranger } = await import('/world/ships/ranger.js');
        window.rangerDockShot = ranger.interior.flight.create({ outbound: false });
        window.rangerDockShot.frame(progress);
      }, view.capture);
      await wait(700);
      console.log(view.n, 'stood', went, (await where()).zone);
      try {
        await take(view);
      } finally {
        if (view.capture !== undefined) await page.evaluate(() => {
          window.rangerDockShot.dispose();
          delete window.rangerDockShot;
        });
      }
    }
    await page.evaluate(() => { window.kitCraft = window.kitHull; });
    await k.restore();
  }

  for (const [view, file] of made.sort((a, b) => a[0].n.localeCompare(b[0].n))) {
    const right = view.missing ? `ours ${view.n}: MISSING ${view.missing}` : `ours ${view.n}: ${view.note}`;
    console.log('pair', pair(view.n, file, { refs: REFS, out: PAIRS, right }));
  }
};
