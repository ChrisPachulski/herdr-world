// Where Duck Dodgers' hull and the camera are in the world the moment boarding stands the owner on
// the deck pad, before standing still beams them in; then the view turned to the nearest hull.
//   BERTH=dodgers PORT=4788 UNCAP=1 node run.mjs "" <this file> <out>
import { until } from './common.mjs';

export default async ({ page, wait, shot, evalIn }) => {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  await evalIn(() => window.herdrWorld.voyage.drop('dodgers'));
  await until(page, (r) => r.where === 'porch', 150000);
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
