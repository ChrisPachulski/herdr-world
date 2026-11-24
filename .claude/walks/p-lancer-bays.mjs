// Matched shots of the Lancer's bays (world/ships/lancer/bays.js): for each bays frame of the
// reference board (refs/lancer frames 05, 11, 13, 14, 17, 37 and 38), the camera put where that
// frame's camera stands against our hull, and a pair made of the frame (left) and our shot
// (right). More shots have no frame: the belly from low beside it, the hook, the spine from over
// the sill, the nose gear close, and the underside in flight with the gear up and its doors shut.
//
//   PORT=<port> UNCAP=1 node run.mjs "" <this file> <ours dir>
//
// Run from the rig folder (it imports the rig's common.mjs, w-lancer.mjs and pairkit.mjs). The
// berth is this page's own (w-lancer.mjs docked). The camera is held at a view in the hull's
// coordinates (+z the nose, +x the pilot's left, the port side) by wrapping the page's render, in
// this page only. ONLY=<n,n,...> shoots only those. Pairs go to PAIRS (default <ours dir>/pairs),
// the frames are read from REFS (default ~/herdr-ships/refs/lancer).
import path from 'node:path';
import os from 'node:os';
import { docked } from './w-lancer.mjs';
import { kit, frame, pair } from './pairkit.mjs';

const SHIP = 'lancer';
const REFS = process.env.REFS || path.join(os.homedir(), 'herdr-ships', 'refs', SHIP);

// Each view: n (a frame's number, or a name), eye, look, fov (vertical), up (optional), sky and
// gear (the hull alone against that colour, the gear folded that far and the doors with it).
// The berth's ground equipment (chocks, cart, drum, intake blanks) is hidden for every view:
// these are shots of the bays.
const VIEWS = [
  { n: '13', eye: [-3.3, 0.5, -1.6], look: [-1.2, 1.3, -4.0], fov: 66, note: 'under the starboard wing root: the main leg, its brace and door' },
  { n: '11', eye: [-1.9, 0.45, 8.6], look: [0, 1.25, 4.6], fov: 55, note: 'low under the nose: the nose leg, its lamp and doors' },
  { n: '14', eye: [-1.25, 1.95, 2.9], look: [-0.55, 2.0, -2.9], fov: 52, note: 'into the starboard intake to the compressor face' },
  { n: '37', eye: [-2.7, 2.15, 3.4], look: [-1.15, 1.85, 0.4], fov: 50, note: 'the starboard intake under the canard, from where one leans in' },
  { n: '38', eye: [-0.8, 2.45, -10.6], look: [0, 2.12, -7.3], fov: 50, note: 'close behind the nozzle: the flame holder and the turbine' },
  { n: '05', eye: [0, 1.8, -14], look: [0, 2.6, -8.6], fov: 42, note: 'dead astern' },
  { n: '17', eye: [-4.6, 4.3, -6.6], look: [0, 3.1, -2.2], fov: 42, note: 'the tail and the spine, its panel open' },
  { n: 'belly', eye: [-3.2, 0.35, 1.0], look: [0, 1.3, -1.8], fov: 78, note: 'the belly from low: wells, doors, outlines' },
  { n: 'hook', eye: [-1.7, 0.45, -9.6], look: [0, 1.3, -6.6], fov: 50, note: 'the hook stowed under the tail' },
  { n: 'spine', eye: [-1.6, 4.4, 0.2], look: [0, 3.05, -2.4], fov: 52, note: 'the spine from over the sill' },
  { n: 'nose', eye: [-1.2, 0.9, 6.6], look: [0, 0.75, 5.0], fov: 50, note: 'the nose leg close' },
  { n: 'wellmain', eye: [-0.55, 0.35, -2.0], look: [-1.05, 1.8, -3.5], fov: 60, note: 'up into the starboard main well' },
  { n: 'wellnose', eye: [0.75, 0.4, 3.7], look: [0, 1.6, 5.0], fov: 60, note: 'up into the nose well' },
  { n: '09', eye: [-9, -7, 6], look: [0, 2.5, 0], up: [0.35, 0.3, 0.9], fov: 34, sky: '#D9DADB', gear: 1, note: 'from below in flight: gear up, doors shut' },
];

const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => (/^\d$/.test(s) ? s.padStart(2, '0') : s))) : null;

export default async ({ page, wait }) => {
  const dir = path.resolve(process.argv[4] || 'out');                       // run.mjs's <outdir>
  const pairs = process.env.PAIRS || path.join(dir, 'pairs');
  const k = kit(page, { ship: SHIP });
  console.log('berthed in this page', JSON.stringify(await docked(page)));
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  console.log('held', await k.hold());
  for (const view of VIEWS.filter((v) => !ONLY || ONLY.has(v.n))) {
    const ref = frame(REFS, view.n);
    await k.size(ref?.aspect ?? 1.5);
    // The gear folded on the berthed hull and bays.idle run so its doors follow, or put back.
    await page.evaluate(async (up) => {
      const { setGear } = await import('/world/ships/index.js');
      const bays = await import('/world/ships/lancer/bays.js');
      const parts = window.kitCraft.userData.parts;
      setGear(window.kitCraft, up);
      window.kitCraft.traverse((o) => {
        if (o.userData.ground) o.visible = false;
      });
      for (let t = 0; t < 2; t += 0.05) bays.idle(100 + t, parts.bays, { phase: up ? 'orbit' : 'docked' });
    }, view.gear ?? 0);
    console.log(view.n, 'hid', await k.clear(view));
    await k.pin({ ...view, frame: 'hull' });
    await wait(1300);
    const file = await k.snap(path.join(dir, `${view.n}.png`));
    if (ref) console.log('pair', pair(view.n, file, { refs: REFS, out: pairs, right: `ours ${view.n}: ${view.note}` }));
  }
  await page.evaluate(async () => {
    (await import('/world/ships/index.js')).setGear(window.kitCraft, 0);
    window.kitCraft.traverse((o) => {
      if (o.userData.ground) o.visible = true;
    });
  });
  await k.restore();
};
