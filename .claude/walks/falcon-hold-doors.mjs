// Walking the ring corridor's middle line toward each hold door, eye height, looking along the way
// (the owner, 2026-11-27: the doorways were off). Each door should stand square at the end of the
// corridor, the way on straight ahead, not off to one side of a blank end.
//   PORT=<port> UNCAP=1 node run.mjs "" falcon-hold-doors.mjs <dir>
import path from 'node:path';
import { board } from './common.mjs';
export default async ({ page, wait, shot, evalIn }) => {
  const plan = await import(path.join(process.env.LANE, 'world/ships/falcon/plan.js'));
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'falcon'), null, { timeout: 90000 });
  await wait(1500);
  await board(page, wait, 'falcon');
  await wait(2500);
  const mid = (plan.RING.r0 + plan.RING.r1) / 2;
  for (const [i, j] of plan.HOLD_JOINS.entries()) {
    const away = i === 0 ? -1 : 1;
    for (const k of [0.55, 0.3, 0.12]) {
      const [x, , z] = plan.ring(j.bearing + away * k, mid);
      const [tx, , tz] = j.at;
      await evalIn(([x, z, tx, tz]) => {
        const f = window.herdrWorld.voyage.drive().feet;
        f.x = x; f.z = z; f.y = 0;
        f.yaw = Math.atan2(-(tx - x), -(tz - z));
        f.pitch = 0;
      }, [x, z, tx, tz]);
      await wait(900);
      await shot('ap-' + j.id + '-' + k);
    }
  }
};
