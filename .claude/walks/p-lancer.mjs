// Matched shots of the Lancer as it is: for each frame of the reference board
// (refs/lancer/board.md), the camera put where it best matches that frame's view of our ship,
// and a pair made of the frame (left) and our shot (right), the same height. The page takes
// each frame's shape before its shot.
//
// - docked: the hull on its berth, the camera at the frame's angle and framing; the other
//   ships and whatever of the hangar stands in the line of sight are hidden.
// - flight: the same hull with its gear folded (or half folded) and its ground equipment hidden,
//   against the frame's sky, for the frames taken in the air; the engine is run by the hull's own
//   burn.engine() with the drive the cabin hands it in that phase of flight (lift or jump).
// - open: on the porch with the canopy up and the ladder down (the doors opened as the walker
//   opens them); the camera stands where the frame's camera stands, outside or over the sill.
//
// The seat and orbit frames (26, 27, 31, 34, 44) are paired by w-lancer.mjs from the walker's own
// seated view and its V view in orbit, since the room is not drawn in the hull's coordinates.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-lancer.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those frames. The ship's own code is untouched; the camera is held
// by wrapping the page's render, in this page only (pairkit.mjs). The berth is this page's own
// (w-lancer.mjs). Pairs go to PAIRS (default ../pairs beside this rig), the frames are read from
// REFS (default ../../refs/lancer).
//
// Handedness (plan.js): the nose is +z and the pilot's left, the true port side, is +x. The door,
// the ladder, the sill the owner crosses and the red nav lamp are on +x; the canopy hinges on the
// starboard (-x) sill. The tub runs z 1.42 to 3.30, the seated eye is at [0, 3.02, 2.03].
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { until, key } from './common.mjs';
import { docked } from './w-lancer.mjs';
import { kit, frame, pair } from './pairkit.mjs';

const SHIP = 'lancer';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const LIFT = { phase: 'lift', flight: 0.38, t: 3.1 };               // the burner lighting as it clears the berth (burn.thrust: burn about 0.65)
const JUMP = { phase: 'jump', flight: 1, t: 7.4 };                  // full burner

// Each view: n, the state it is taken in, eye, look, fov (vertical), and optionally up, near,
// sky (a frame taken in the air), gear (how far folded, flight only), drive (flight only), note
// and missing (what of the frame our ship lacks, and the nearest place shot instead).
const VIEWS = [
  // The hull, outside, on its berth.
  { n: '01', state: 'docked', eye: [-22, 2.0, 9.5], look: [0, 2.7, 0.3], fov: 30, note: 'starboard front three-quarter' },
  { n: '02', state: 'docked', eye: [0, 1.9, 24], look: [0, 3.0, 0], fov: 38, note: 'head-on' },
  { n: '03', state: 'docked', eye: [24, 2.0, 1.0], look: [0, 3.2, 0.4], fov: 32, note: 'port side, nose left' },
  { n: '04', state: 'docked', eye: [5.5, 1.7, 5], look: [1, 2.6, -2], fov: 55, note: 'port flank close: stencils, the pulled blank on the deck' },
  { n: '05', state: 'docked', eye: [0, 1.8, -14], look: [0, 2.8, -8.6], fov: 42, note: 'dead astern, cold' },
  { n: '06', state: 'docked', eye: [0, 0.5, 13.5], look: [0, 2.4, 4.5], fov: 58, note: 'under the nose, looking up' },
  { n: '08', state: 'docked', eye: [0, 10, 16], look: [0, 2.6, 0], fov: 45, note: 'down onto the nose' },
  { n: '13', state: 'docked', eye: [2.55, 0.42, -1.2], look: [1.02, 1.62, -3.4], fov: 64, note: 'up into the port main gear well (x 0.70 to 1.35, z -4.30 to -2.50)' },
  { n: '14', state: 'docked', eye: [1.45, 1.92, 3.7], look: [1.2, 1.86, 0.2], fov: 50, note: 'into the port intake lip, its blank pulled' },
  { n: '15', state: 'docked', eye: [5.0, 3.1, 2.0], look: [0.7, 2.95, 1.6], fov: 45, note: 'port side at the cockpit: RESCUE, LADDER, DANGER' },
  { n: '16', state: 'docked', eye: [11, 2.6, 2.5], look: [0, 2.7, 2.0], fov: 40, note: 'port side, nose left' },
  { n: '17', state: 'docked', eye: [-8, 2.8, -10.5], look: [0, 4.2, -6], fov: 50, note: 'tail from starboard: fin badge, nozzle side' },
  { n: '37', state: 'docked', eye: [3.6, 1.9, 4.2], look: [1.2, 1.9, 0.8], fov: 50, note: 'the port intake under the canard, its blank pulled' },
  { n: '38', state: 'docked', eye: [-1.0, 2.2, -11.3], look: [0, 3.0, -7], fov: 68, note: 'close behind the one nozzle' },
  { n: '39', state: 'docked', eye: [12, 1.5, 12], look: [0, 2.5, 0], fov: 45, missing: 'no hardened shelter; nearest: the berth in the hangar' },
  { n: '40', state: 'docked', eye: [0, 1.6, 34], look: [0, 3.0, 0], fov: 30, missing: 'no shelter mouth; nearest: the berth from the aisle' },
  { n: '41', state: 'docked', eye: [16, 1.2, 14], look: [0, 2.8, 0], fov: 28, note: 'gear down on the berth; no road take-off' },
  { n: '45', state: 'docked', eye: [0, 9, -18], look: [0, 2.5, -5], fov: 40, note: 'from above and astern' },

  // In the air: the gear folded, the ground equipment hidden, the frame's sky behind.
  { n: '07', state: 'flight', eye: [0, 45, 0.5], look: [0, 2.5, 0.5], up: [0.94, 0, -0.34], fov: 30, sky: '#3E4A33', drive: JUMP, note: 'planform from above, gear up, burner lit; no farmland' },
  { n: '09', state: 'flight', eye: [-9, -7, 6], look: [0, 2.5, 0], up: [0.35, 0.3, 0.9], fov: 34, sky: '#D9DADB', drive: JUMP, note: 'from below to starboard, gear up, burner lit' },
  { n: '12', state: 'flight', eye: [-12, 9, -15], look: [0, 2.5, -1.5], fov: 38, gear: 0.5, sky: '#8C8F8A', drive: LIFT, note: 'rear three-quarter, gear folding, burner lighting (lift)' },
  { n: '42', state: 'flight', eye: [-2.4, 4.2, -25], look: [0, 2.7, -9.4], fov: 28, sky: '#8DB2DF', drive: JUMP, note: 'behind the nozzle, full burner (jump)' },
  { n: '43', state: 'flight', eye: [-15, -3.5, -12], look: [0, 2.3, -6.5], up: [0, 0.6, 0.8], fov: 35, sky: '#6F7275', drive: JUMP, note: 'climbing, from below, full burner (jump)' },

  // On the porch, the canopy up and the ladder down (port, +x).
  { n: '10', state: 'open', eye: [-13, 1.9, 13], look: [0, 2.6, 1.5], fov: 36, note: 'canopy open; from the starboard front' },
  { n: '11', state: 'open', eye: [-2.6, 0.55, 9.5], look: [0, 3.0, 3], fov: 64, note: 'under the nose, canopy up' },
  { n: '18', state: 'open', eye: [3.6, 1.6, 4.4], look: [1.3, 1.7, 2.45], fov: 60, note: 'the ladder on the port flank' },
  { n: '19', state: 'open', eye: [-6.5, 2.8, 1.5], look: [0, 3.2, 2.4], fov: 40, note: 'the cockpit section from starboard, canopy up' },
  { n: '20', state: 'open', eye: [3.5, 1.4, -0.5], look: [0.6, 3.3, 2.4], fov: 50, note: 'from the ladder side, aft; canopy up on its far (starboard) hinge' },
  { n: '21', state: 'open', eye: [-4.5, 3.6, -1.5], look: [0.2, 3.6, 2.4], fov: 40, note: 'over the starboard wing; canopy up on its near hinge' },
  { n: '22', state: 'open', eye: [-9, 2.2, 9], look: [0, 3.0, 2.5], fov: 40, note: 'starboard front, canopy up' },
  { n: '23', state: 'open', eye: [7, 1.8, 7], look: [0.5, 2.4, 1.0], fov: 50, note: 'mirrored: our ladder is on the pilot\'s left (port)' },
  { n: '24', state: 'open', eye: [-11, 1.7, 11], look: [0, 2.8, 2.0], fov: 42, note: 'canopy up, from the starboard front' },
  { n: '25', state: 'open', eye: [1.25, 4.1, 1.7], look: [0, 2.6, 2.4], fov: 62, note: 'down into the cockpit over the port sill' },
  { n: '28', state: 'open', eye: [0.9, 4.2, 0.6], look: [0, 2.7, 2.6], fov: 58, note: 'from above and behind the port sill' },
  { n: '29', state: 'open', eye: [0.7, 3.75, 1.5], look: [0, 2.85, 3.1], fov: 60, note: 'through the open canopy to the panel' },
  { n: '30', state: 'open', eye: [1.0, 3.6, 2.9], look: [0, 2.5, 2.0], fov: 60, note: 'the seat in its tub, from the sill' },
  { n: '32', state: 'open', eye: [0.25, 3.7, 3.05], look: [0, 2.6, 1.9], fov: 58, note: 'the seat from ahead, over the panel' },
  { n: '33', state: 'open', eye: [0.6, 3.75, 3.0], look: [0, 2.6, 2.0], fov: 55, note: 'the seat from ahead and left' },
  { n: '35', state: 'open', eye: [0.3, 5.0, 2.2], look: [0, 2.4, 2.35], fov: 60, note: 'the tub from above' },
  { n: '36', state: 'open', eye: [0.15, 3.7, 1.9], look: [0, 2.85, 3.0], fov: 62, note: 'the panel over the seat' },
];

const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const of = (state) => VIEWS.filter((v) => v.state === state && (!ONLY || ONLY.has(v.n)));

// The hull's own engine run with `drive` (null: cold, as docked), and its ground equipment shown
// or hidden, on the berthed craft.
const fly = (page, drive, gear) => page.evaluate(async ([d, g]) => {
  const burn = await import('/world/ships/lancer/burn.js');
  const craft = window.kitCraft;
  burn.engine(craft.userData.parts?.flight, d ?? {});
  craft.traverse((o) => { if (o.userData?.ground) o.visible = !d; });
  (await import('/world/ships/index.js')).setGear(craft, g);
  const f = craft.userData.parts?.flight;
  return f ? { burner: +f.burner.material.opacity.toFixed(2), plume: f.plume.visible, wash: f.wash.visible } : null;
}, [drive, gear]);

export default async ({ page, wait }) => {
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours'));     // run.mjs's <outdir>
  const k = kit(page, { ship: SHIP });
  const made = [];
  const take = async (view, name = view.n) => {
    const ref = frame(REFS, view.n);
    if (name !== view.n) console.log(name, 'hid', await k.clear(view));
    await k.size(ref.aspect);
    await k.pin({ ...view, frame: 'hull' });
    await wait(1300);
    const file = await k.snap(path.join(dir, `${name}.png`));
    if (name === view.n) made.push([view, file]);
  };

  console.log('berthed in this page', JSON.stringify(await docked(page)));
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  console.log('held', await k.hold());

  // The hull on its berth.
  for (const view of of('docked')) {
    console.log(view.n, 'hid', await k.clear(view));
    await take(view);
  }
  // The nose well, from under the nose wheel's doors, beside view 13's main well.
  if (!ONLY) await take({ n: '13', eye: [0.75, 0.32, 7.3], look: [0, 1.5, 5.0], fov: 64 }, 'wellnose');

  // In the air.
  for (const view of of('flight')) {
    console.log(view.n, 'engine', JSON.stringify(await fly(page, view.drive, view.gear ?? 1)));
    console.log(view.n, 'hid', await k.clear(view));
    await take(view);
  }
  // The lift and the jump from astern and from the rear three-quarter, beyond the pairs.
  if (!ONLY) {
    for (const [name, drive, gear] of [['lift', LIFT, 0.5], ['jump', JUMP, 1]]) {
      console.log(name, 'engine', JSON.stringify(await fly(page, drive, gear)));
      await take({ n: '42', eye: [-1.2, 3.0, -15.5], look: [0, 2.7, -9.0], fov: 40, sky: '#8DB2DF' }, `${name}-astern`);
      await take({ n: '12', eye: [-9, 4.2, -14], look: [0, 2.6, -6.5], fov: 40, sky: '#8C8F8A' }, `${name}-3q`);
    }
  }
  console.log('cold', JSON.stringify(await fly(page, null, 0)));
  await k.restore();

  // On the porch with the canopy up.
  const open = of('open');
  if (open.length) {
    await k.size(1280 / 800);
    const boarded = await page.evaluate((id) => window.herdrWorld.voyage.drop(id), SHIP);
    await wait(4000);
    await page.evaluate(() => window.herdrWorld.voyage.doors?.(true));
    let r = await until(page, (x) => x.ajar >= 0.99, 8000);
    if (r.ajar < 0.99) {
      await key(page, 'KeyF');
      r = await until(page, (x) => x.ajar >= 0.99, 10000);
    }
    console.log('aboard', boarded, r.mode, r.where, 'ajar', r.ajar);
    for (const view of open) {
      console.log(view.n, 'hid', await k.clear(view));
      await take(view);
    }
    await k.restore();
  }

  // The pairs.
  for (const [view, file] of made.sort((a, b) => a[0].n.localeCompare(b[0].n))) {
    const right = view.missing ? `ours ${view.n}: MISSING ${view.missing}` : `ours ${view.n}: ${view.note}`;
    console.log('pair', pair(view.n, file, { refs: REFS, out: PAIRS, right }));
  }
};
