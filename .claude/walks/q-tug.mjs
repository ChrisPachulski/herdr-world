// Matched shots of the Tug's quarters, each from where its reference frame's camera stood: the
// mess from its inboard side over the table to the round window (43), the bunk room from beside
// the fold-down table across the bunks (44), the watertight door to the companionway from the
// bunk room (24), the companionway from its landing and from the engine room, and the doorways
// from the mess. The owner is boarded, put on foot in the room with goTo, and the controls of the
// quarters are worked once by pointing at them, so the shots show them working.
//
//   cd <dir>/rig && BERTH=tug PORT=<port> UNCAP=1 node run.mjs "" <worktree>/.claude/walks/q-tug.mjs <outdir>
import path from 'node:path';
import { until, key, board, closePanel, face } from './common.mjs';

const SHIP = 'tug';
const { LEVEL, LADDER } = await import(path.join(process.env.LANE, 'world/ships/tug/plan.js'));
const UP = LEVEL.upper;
const MIDL = (LADDER.x0 + LADDER.x1) / 2;

// [name, stand [x, y, z], look [x, y, z], fov]
const SHOTS = [
  ['q43-mess', [-2.5, UP, 4.75], [-4.85, 6.25, 4.75], 80],
  ['q43b-mess-fwd', [-2.55, UP, 3.0], [-3.9, 6.4, 6.9], 80],
  ['q43c-mess-aft', [-2.55, UP, 6.55], [-3.6, 6.3, 2.6], 80],
  ['q44-bunks', [-2.55, UP, 2.2], [-4.6, 6.2, 0.4], 75],
  ['q44b-bunks-aft', [-2.55, UP, 2.2], [-3.4, 6.3, -0.6], 75],
  ['q24-door', [-3.2, UP, 1.7], [-2.85, 6.3, -0.6], 70],
  ['q-landing', [-2.85, UP, -0.95], [MIDL, 4.8, -3.4], 75],
  ['q-landing-locker', [-2.6, UP, -0.95], [-4.85, 6.3, -2.0], 75],
  ['q-stair-up', [-1.2, LEVEL.lower, -6.2], [MIDL, 4.0, -2.8], 75],
];

export default async ({ page, wait, shot, point }) => {
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await wait(1500);
  const into = await page.evaluate((id) => window.herdrWorld.voyage.goTo(id), 'mess');
  console.log('goTo mess', into);
  await wait(1500);
  for (const [name, at, look, fov] of SHOTS) {
    const ok = await page.evaluate((w) => window.herdrWorld.voyage.goTo(w), at);
    if (!ok) console.log(`  ${name}: could not stand at ${at}`);
    await face(page, look);
    await page.evaluate((f) => { const c = window.herdrWorld.camera; c.fov = f; c.updateProjectionMatrix(); }, fov);
    await wait(900);
    await closePanel(page);
    const cabin = await page.evaluate(() => window.herdrWorld.voyage.report().cabin);
    console.log(name, 'stood', ok, 'zone', cabin?.zone, 'area', cabin?.area);
    await shot(name);
  }
  // Each control of the quarters, pointed at from where the owner would stand, then worked.
  const reach = [
    ['tug-hotplate', [-2.6, UP, 6.3]],
    ['tug-bunk-lamp', [-2.9, UP, 1.0]],
    ['tug-fan', [-2.6, UP, 1.6]],
    ['tug-bunk-table', [-2.6, UP, 2.2]],
    ['tug-suit-locker', [-3.2, UP, -0.95]],
    ['tug-mess-stool', [-2.6, UP, 5.6]],
    ['tug-bunk', [-3.4, UP, 1.0]],
  ];
  await page.evaluate(() => { const c = window.herdrWorld.camera; c.fov = 70; c.updateProjectionMatrix(); });
  for (const [id, at] of reach) {
    if (!(await page.evaluate((w) => window.herdrWorld.voyage.goTo(w), at))) console.log(`  ${id}: could not stand at ${at}`);
    const spot = await page.evaluate((n) => {
      const o = window.herdrWorld.voyage.scene().getObjectByName(n);
      if (!o) return null;
      const V = o.position.constructor;
      const v = new V();
      o.updateWorldMatrix(true, true);
      let lo = null;
      let hi = null;
      o.traverse((c) => {
        if (!c.geometry) return;
        c.geometry.computeBoundingBox();
        for (const corner of [c.geometry.boundingBox.min, c.geometry.boundingBox.max]) {
          const w = corner.clone().applyMatrix4(c.matrixWorld);
          lo = lo ? new V(Math.min(lo.x, w.x), Math.min(lo.y, w.y), Math.min(lo.z, w.z)) : w.clone();
          hi = hi ? new V(Math.max(hi.x, w.x), Math.max(hi.y, w.y), Math.max(hi.z, w.z)) : w.clone();
        }
      });
      if (!lo) { o.getWorldPosition(v); return [v.x, v.y, v.z]; }
      return [(lo.x + hi.x) / 2, (lo.y + hi.y) / 2, (lo.z + hi.z) / 2];
    }, id);
    if (!spot) {
      console.log(`CONTROL ${id}: no part named so`);
      continue;
    }
    await face(page, spot);
    await wait(500);
    const got = await point(id);
    const ok = got?.pointing === id;
    console.log(`CONTROL ${id}: ${ok ? 'pointed' : `NOT pointed (${got?.pointing})`}`);
    if (ok) {
      await page.mouse.down();
      await page.mouse.up();
      await wait(1400);
      await shot(`q-ctl-${id}`);
      const r = await page.evaluate(() => window.herdrWorld.voyage.report());
      if (r.sitting) {
        console.log(`  sat: ${r.sitting}`);
        await key(page, 'Escape');
        await wait(1200);
      }
    }
  }
  await until(page, () => true, 10);
};
