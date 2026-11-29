// Where Duck Dodgers' hull and the camera are in the world with the owner on the hangar's deck pad,
// before standing still beams them in; then the view turned to the nearest hull. Boarding beams the
// owner straight into the transporter room (contract.md "Beaming in"), so the walk drops them onto
// the deck pad as ?drop=dodgers:porch does, the way out there that is not walked.
//   BERTH=dodgers PORT=<port> UNCAP=1 node run.mjs "" <this file> <out>
import { until } from './common.mjs';

export default async ({ page, wait, shot, evalIn }) => {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  if (!(await evalIn(() => window.herdrWorld.voyage.drop('dodgers', 'porch')))) throw new Error('FAILED: no docked Duck Dodgers to drop onto');
  const pad = await until(page, (r) => r.where === 'porch', 20000);
  if (pad.timedOut) throw new Error(`FAILED: not on the deck pad (${pad.where})`);
  // Step a little so the pad is not worked while looking.
  await page.keyboard.down('KeyS');
  await wait(450);
  await page.keyboard.up('KeyS');
  const seen = await evalIn(() => {
    const { scene, camera } = window.herdrWorld;
    const V = camera.position.constructor;
    const bodies = [];
    scene.traverse((o) => {
      if (o.name !== 'dodgers-body') return;
      const v = new V();
      o.getWorldPosition(v);
      let shown = true;
      for (let p = o; p; p = p.parent) if (!p.visible) shown = false;
      bodies.push({ at: [v.x, v.y, v.z].map((n) => +n.toFixed(2)), shown });
    });
    const c = new V();
    camera.getWorldPosition(c);
    return { bodies, camera: c.toArray().map((n) => +n.toFixed(2)), where: window.herdrWorld.voyage.report().cabin.where };
  });
  console.log('seen', JSON.stringify(seen));
  if (seen.where !== 'porch') throw new Error(`FAILED: beamed off the deck pad while looking (${seen.where})`);
  if (!seen.bodies.some((b) => b.shown)) throw new Error('FAILED: no Duck Dodgers hull is drawn');
  await shot('f01-just-off-the-pad');
  const near = seen.bodies.sort((a, b) => Math.hypot(a.at[0] - seen.camera[0], a.at[2] - seen.camera[2]) - Math.hypot(b.at[0] - seen.camera[0], b.at[2] - seen.camera[2]))[0];
  if (near) {
    await evalIn(([b, c]) => {
      const f = window.herdrWorld.voyage.drive().feet;
      f.yaw = Math.atan2(-(b[0] - c[0]), -(b[2] - c[2]));
      f.pitch = Math.atan2(b[1] - c[1], Math.hypot(b[0] - c[0], b[2] - c[2]));
    }, [near.at, seen.camera]);
    await wait(500);
    await shot('f02-turned-to-the-hull');
  }
};
