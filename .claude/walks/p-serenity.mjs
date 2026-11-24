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
import { rep, walkTo, route, until, board, closePanel } from './common.mjs';
import { docked } from './w-serenity.mjs';
import { SPACE, bare, pin, snap, toWorld, clear, restore, pair } from './shots.mjs';

const SHIP = 'serenity';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const W = 1410;                                     // the shots' size: the frames' 2.35 to 1
const H = 600;
const SPAN = [[-7.5, 7.5], [0.5, 8.5], [-12, 14]];  // the hull's box, in its metres, for the lines of sight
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
  { n: '01', eye: [9.5, 3.6, 13.5], look: [0, 5.6, 5.0], fov: 52, sky: SPACE },
  { n: '02', eye: [33, 5.5, 9], look: [0, 3.8, 0.5], fov: 34, note: 'the hangar in place of the desert lot' },
  { n: '03', eye: [31, 0.5, 6], look: [0, 5.2, 0.5], fov: 44, sky: '#C9D5E2', pose: { level: 0.4, pods: -Math.PI / 2 }, note: 'pods posed upright for landing' },
  { n: '04', eye: [10.5, 1.0, 14.5], look: [0, 3.8, 0.0], fov: 58 },
  { n: '05', eye: [8.5, 13.5, 13.5], look: [0, 5.0, -1.5], fov: 56 },
  { n: '06', eye: [0, 17, -27], look: [0, 4.4, -1], fov: 44, pose: { level: 0.6, pods: 0 }, note: 'pods posed level, drive lit' },
  { n: '07', eye: [9, 1.0, -30], look: [0, 4.9, -6], fov: 38, sky: SPACE, pose: { level: 0.4, pods: 0 }, note: 'pods posed level' },
  { n: '08', eye: [3, -16, -44], look: [0, 6, 2], fov: 30, sky: '#9DB3C6', pose: { level: 0.7, pods: 0 }, note: 'pods posed level, drive lit' },
  { n: '09', eye: [-30, 26, -38], look: [0, 4.4, -1], fov: 30, sky: SPACE, pose: { level: 0.5, pods: 0, mood: 'orbit' }, note: 'coasting, the violet glow; the planet below not shot' },
  { n: '10', eye: [-0.6, 8.4, -3.2], look: [0, 8.2, 6], fov: 62, sky: SPACE },
  { n: '11', eye: [11.5, 5.6, 4.0], look: [3.2, 6.1, 1.1], fov: 36, note: 'our name: white brushed letters over a red-brown round, forward flank' },
  { n: '44', eye: [3.6, 8.6, -15.5], look: [0, 4.7, -10.8], fov: 52, sky: '#3E3A38', pose: { level: 1, flare: 0.8, pods: 0 }, note: 'drive and flare posed' },
  { n: '45', eye: [0.3, 2.5, -32], look: [0, 4.7, -8], fov: 42, sky: '#6E8270', pose: { level: 1, flare: 0.5, pods: 0 }, note: 'full burn posed' },
];

// Inside, in the room's coordinates (serenity/plan.js: the bay's floor y = 0, the middle of the
// cargo door's sill the origin, the nose +z, port +x). `stand` is where the feet are put, so the
// room's zones are drawn as from there; `ramp` 'up' shuts the cargo door for the frame.
const INSIDE = [
  { n: '12', stand: [0.4, 0, -5.5], eye: [0.5, 1.6, -6.2], look: [0, 1.7, 1.0], fov: 52 },
  { n: '13', stand: [-0.4, 0, -3.6], eye: [-0.4, 1.6, -3.6], look: [2.2, 1.4, -0.6], fov: 60 },
  { n: '14', stand: [0.3, 0, -7.5], eye: [0.3, 1.75, -8.6], look: [0, 3.0, 0], fov: 52, ramp: 'up' },
  { n: '15', stand: [0.2, 0, -3.0], eye: [0.4, 1.6, -3.2], look: [4.5, 1.3, -5.6], fov: 52, note: 'the 7G oval pressure door in the port wall' },
  { n: '16', stand: [-2.6, 0, -1.4], eye: [-2.6, 2.0, -1.4], look: [1.0, 1.2, -7.5], fov: 56 },
  { n: '17', stand: [2.4, 0, -6.4], eye: [3.0, 1.0, -6.6], look: [3.3, 3.8, -4.6], fov: 70 },
  { n: '18', stand: [0.6, 0, -1.4], eye: [0.6, 1.75, -1.4], look: [0, 2.8, -10.4], fov: 50 },
  { n: '19', stand: [-4.0, UP, -1.6], eye: [-3.2, UP + 2.0, -1.4], look: [-2.2, 0.4, -4.4], fov: 52 },
  { n: '20', stand: [3.6, UP, -7.9], eye: [3.4, UP + 1.9, -7.9], look: [0, 0, -3.0], fov: 60 },
  { n: '21', stand: [0.9, 0, -6.2], eye: [0.9, 1.8, -6.2], look: [0, 3.0, -8.7], fov: 52 },
  { n: '22', stand: [0, GALLEY, -1.5], eye: [0.3, GALLEY + 1.7, -1.5], look: [0, GALLEY + 1.0, -8.0], fov: 56 },
  { n: '23', stand: [-1.8, GALLEY, -7.0], eye: [-1.0, GALLEY + 1.7, -7.8], look: [0.5, GALLEY + 1.0, -2.0], fov: 60 },
  { n: '24', stand: [2.0, GALLEY, -2.5], eye: [2.0, GALLEY + 1.6, -2.2], look: [-1.8, GALLEY + 1.2, -8.7], fov: 64 },
  { n: '25', stand: [-1.8, GALLEY, -4.6], eye: [-1.0, GALLEY + 1.6, -4.6], look: [3.0, GALLEY + 1.2, -4.6], fov: 52 },
  { n: '26', stand: [0.4, GALLEY, -6.6], eye: [0.4, GALLEY + 1.6, -6.7], look: [-1.3, GALLEY + 1.2, -8.8], fov: 54, note: 'the vines on the pillar by the aft door, the landing through it' },
  { n: '27', stand: [0, HALL, 0.9], eye: [0, HALL + 1.6, 0.9], look: [0, HALL + 1.4, 9.6], fov: 60 },
  { n: '28', stand: [0.6, UP, -12.5], eye: [0.6, UP + 1.5, -12.5], look: [0, UP + 1.2, -14.5], fov: 62 },
  { n: '29', stand: [0.5, UP, -9.8], eye: [0.5, UP + 1.6, -9.8], look: [0.2, UP + 1.3, -13.8], fov: 62 },
  { n: '30', stand: [-1.0, BUNK, 2.0], eye: [-1.9, BUNK + 1.6, 2.9], look: [-0.6, BUNK + 1.5, 1.3], fov: 62 },
  { n: '31', stand: [-1.0, BUNK, 2.0], eye: [-0.7, BUNK + 1.6, 3.1], look: [-2.4, BUNK + 0.6, 2.0], fov: 58 },
  { n: '32', stand: [0.3, 0, -12.0], eye: [0.3, 1.6, -12.2], look: [0.3, 1.3, -14.6], fov: 56 },
  { n: '33', stand: [0.3, 0, -9.8], eye: [0.2, 1.6, -9.5], look: [2.0, 1.0, -12.0], fov: 62 },
  { n: '34', stand: [0.3, 0, -10.4], eye: [0.3, 1.5, -10.4], look: [2.7, 1.6, -12.5], fov: 62 },
  { n: '35', stand: [-1.7, 0, -10.6], eye: [-1.5, 1.7, -9.6], look: [-3.2, 1.3, -11.8], fov: 64, note: 'the lamp hung over the chair' },
  { n: '36', stand: [-1.7, 0, -10.6], eye: [-1.4, 1.3, -10.0], look: [-2.6, 0.8, -11.0], fov: 52, note: 'the reclined padded chair on its pedestal' },
  { n: '37', stand: [0.6, UP, -12.5], eye: [0.0, UP + 1.6, -13.0], look: [0, UP + 1.3, -17.5], fov: 70 },
  { n: '38', stand: [0, UP, -16.5], eye: [-0.8, UP + 1.8, -16.0], look: [0.3, UP + 1.3, -20.0], fov: 75 },
  { n: '39', stand: [0, UP, -17.0], eye: [2.2, UP + 1.3, -17.5], look: [0, UP + 1.4, -19.7], fov: 62 },
  { n: '40', stand: [0, BR, 11.2], eye: [0, BR + 1.7, 10.8], look: [0, BR + 1.0, 14.5], fov: 66 },
  { n: '41', stand: [0.95, BR, 12.15], eye: [1.75, BR + 1.6, 12.2], look: [0.4, BR + 0.6, 14.2], fov: 62 },
  { n: '42', stand: [-0.95, BR, 12.15], eye: [-0.55, BR + 1.35, 14.05], look: [0, BR + 0.9, 10.6], fov: 76 },
  { n: '43', stand: [-0.95, BR, 12.15], eye: [-1.1, BR + 1.25, 13.1], look: 'serenity-dinos', fov: 40 },
];

// The hull posed in this page: its drive's glow and flare, and its pods' turn, by the hull's own
// functions; kept against the ship's idle, which sets them every frame aboard. null gives them
// back to the ship.
const pose = (page, p) => page.evaluate(async ([id, q]) => {
  const hull = await import('/world/ships/serenity/hull.js');
  const spec = (await import(`/world/ships/${id}.js`)).default;
  const { sorties } = window.herdrWorld;
  const s = sorties.list().find((entry) => entry.id === id && entry.state === 'docked');
  const parts = sorties.craft(s.key).craft.userData.parts;
  const apply = (on, at) => {
    if (!at) return;
    const level = at.level ?? 0;
    hull.burn(on, level, at.flare ?? 0, at.mood ?? (level > 0 ? 'burn' : 'cold'));
    hull.turnPods(on, at.pods ?? 0);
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
  apply(parts, q ?? { level: 0, flare: 0, pods: 0 });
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

export default async ({ page, wait, press, evalIn }) => {
  const made = [];
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours'));    // run.mjs's <outdir>
  const keep = (view, file) => made.push([view.n, file, { missing: view.missing ?? null, note: view.note ?? null }]);
  console.log('berth', await docked(page));
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await page.setViewportSize({ width: W, height: H });
  await wait(1500);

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

  // Aboard: up the ramp as the owner walks it, into the bay.
  const inside = wanted(INSIDE);
  if (inside.length) {
    console.log('board', JSON.stringify(await board(page, wait, SHIP)));
    await walkTo(page, [0, 0, 7.4], { label: 'foot' });
    const open = await until(page, (r) => r.ajar >= 0.99, 15000);
    console.log('ramp', open.ajar);
    await route(page, [[0, 0, 5.2], [0, 0, 3.6]], { label: 'up', where: 'room' });
    await route(page, [[0, 0, -0.6], [0, 0, -2.2]], { label: 'bay' });
    console.log('aboard', JSON.stringify(await rep(page)));
  }
  for (const view of inside) {
    await pin(page, null);
    // The owner faces where the shot looks, so the zones drawn through the doors are the ones the
    // shot sees (cabin.js draws neighbours from the owner's own camera, not the pinned one).
    const target = typeof view.look === 'string' ? (await partAt(page, view.look)) ?? view.eye : view.look;
    const yaw = Math.atan2(-(target[0] - view.eye[0]), -(target[2] - view.eye[2]));
    const went = await evalIn(([at, y]) => window.herdrWorld.voyage.goTo(at, y), [view.stand, yaw]);
    await wait(700);
    if (view.ramp === 'up') {
      await press('cargo-ramp');
      const r = await until(page, (x) => x.ajar <= 0.01, 20000);
      console.log(view.n, 'ramp', r.ajar);
    }
    const look = typeof view.look === 'string' ? await partAt(page, view.look) : view.look;
    await pin(page, { eye: view.eye, look, fov: view.fov });
    await closePanel(page);
    await bare(page);
    await wait(1200);
    const at = await rep(page);
    console.log(view.n, 'stood', went, JSON.stringify({ zone: at.zone, drawn: at.drawn }));
    keep(view, await snap(page, dir, view.n));
    if (view.ramp === 'up') {
      await pin(page, null);
      await press('cargo-ramp');
      const r = await until(page, (x) => x.ajar >= 0.99, 20000);
      console.log(view.n, 'ramp again', r.ajar);
    }
  }
  await pin(page, null);

  // The pairs.
  for (const [n, file, label] of made.sort((a, b) => a[0].localeCompare(b[0]))) console.log('pair', pair(REFS, PAIRS, n, file, label));
};
