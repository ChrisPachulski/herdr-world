// Matched shots of the Tug's cab, each from where its reference frame's camera stood in its cab:
// by the panel looking down at it and out (25), the panel and window posts wider (26), from the
// back of the cab over the seat (27, 33, 34), over the seat's shoulder (28), from the back corner
// to the brake console and the door (29), the grapple station and the lever at the right hand (30,
// 31), the back wall, and the seat's own view (32). The owner is boarded and put on foot in the
// cab with goTo; the grapple lever is thrown once by pointing at it, and the seat is taken last.
//
//   cd <dir>/rig && BERTH=tug PORT=<port> UNCAP=1 node run.mjs "" <worktree>/.claude/walks/c-tug.mjs <outdir>
import path from 'node:path';
import { until, board, closePanel, face } from './common.mjs';

const SHIP = 'tug';
const { LEVEL } = await import(path.join(process.env.LANE, 'world/ships/tug/plan.js'));
const UP = LEVEL.upper;

// [name, stand [x, y, z], look [x, y, z], fov]
const SHOTS = [
  ['c25-panel', [-2.85, UP, 9.15], [-3.7, 6.0, 10.45], 65],
  ['c26-panel-wide', [-2.75, UP, 8.4], [-3.8, 6.45, 10.6], 72],
  ['c27-back-over-seat', [-3.0, UP, 7.45], [-3.6, 6.55, 10.6], 75],
  ['c28-shoulder', [-2.95, UP, 9.0], [-3.7, 6.25, 10.6], 70],
  ['c29-back-corner', [-4.5, UP, 7.4], [-2.4, 6.1, 9.0], 75],
  ['c30-station', [-3.05, UP, 9.55], [-2.3, 6.75, 10.0], 70],
  ['c31-lever', [-2.95, UP, 9.3], [-2.45, 6.1, 9.85], 60],
  ['c33-down-the-cab', [-3.5, UP, 7.35], [-3.5, 6.35, 10.6], 70],
  ['c34-over-seat', [-3.5, UP, 8.75], [-3.5, 6.15, 10.5], 70],
  ['c-back-wall', [-3.3, UP, 9.0], [-3.6, 6.35, 7.0], 75],
  ['c-door', [-4.2, UP, 8.4], [-2.3, 6.25, 7.9], 75],
  ['c-overhead', [-3.3, UP, 8.9], [-3.6, 8.1, 10.4], 75],
];

const spotOf = (page, name) => page.evaluate((n) => {
  const o = window.herdrWorld.voyage.scene().getObjectByName(n);
  if (!o) return null;
  const v = new o.position.constructor();
  o.getWorldPosition(v);
  return [v.x, v.y, v.z];
}, name);

export default async ({ page, wait, shot, point }) => {
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await wait(1500);
  console.log('goTo cab', await page.evaluate((id) => window.herdrWorld.voyage.goTo(id), 'cab'));
  await wait(1500);
  for (const [name, at, look, fov] of SHOTS) {
    const ok = await page.evaluate((w) => window.herdrWorld.voyage.goTo(w), at);
    await face(page, look);
    await page.evaluate((f) => { const c = window.herdrWorld.camera; c.fov = f; c.updateProjectionMatrix(); }, fov);
    await wait(900);
    await closePanel(page);
    const cabin = await page.evaluate(() => window.herdrWorld.voyage.report().cabin);
    console.log(name, 'stood', ok, 'zone', cabin?.zone, 'area', cabin?.area);
    await shot(name);
  }
  await page.evaluate(() => { const c = window.herdrWorld.camera; c.fov = 70; c.updateProjectionMatrix(); });

  // Each control pointed at from where the owner stands to work it; the lever is thrown and the
  // seat taken.
  const reach = [
    ['tug-arm-lever', [-2.95, UP, 9.3], true],
    ['tug-status', [-3.0, UP, 9.2], false],
    ['tug-recall', [-3.0, UP, 9.2], false],
    ['tug-throttle', [-3.0, UP, 9.2], false],
    ['tug-seat', [-3.0, UP, 8.7], true],
  ];
  for (const [id, at, work] of reach) {
    await page.evaluate((w) => window.herdrWorld.voyage.goTo(w), at);
    const spot = await spotOf(page, id);
    if (!spot) {
      console.log(`CONTROL ${id}: no part named so`);
      continue;
    }
    await face(page, spot);
    await wait(500);
    const got = await point(id);
    const ok = typeof got?.pointing === 'string' && got.pointing.startsWith('tug-');
    console.log(`CONTROL ${id}: ${ok ? `pointed (${got.pointing})` : `NOT pointed (${got?.pointing})`}`);
    if (ok && work) {
      await page.mouse.down();
      await page.mouse.up();
      await wait(1600);
      await shot(`c-ctl-${id}`);
    }
  }
  const r = await page.evaluate(() => window.herdrWorld.voyage.report());
  console.log('sitting', r.sitting);
  if (r.sitting) {
    await wait(1200);
    await shot('c32-seat');
    await page.keyboard.press('Escape');
    await wait(900);
  }
  await until(page, () => true, 10);
};
