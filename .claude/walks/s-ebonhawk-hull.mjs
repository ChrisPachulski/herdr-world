// The Ebon Hawk's hull, looked at: boarded on a berth of its own, from where boarding stands the
// owner with the ramp shut and lowered, and from round the hull (the feet moved, the eye turned
// on the hull's middle), then the frame rate standing in the hold and in the cockpit.
//   BERTH=ebonhawk PORT=<port> UNCAP=1 node run.mjs "" s-ebonhawk-hull.mjs <out>
import { board, fps, rep, until } from './common.mjs';

const SHIP = 'ebonhawk';

export default async ({ page, wait, shot }) => {
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await wait(1500);
  // Arriving at the stand facing the doors opens them, so the ramp is down here.
  console.log('ajar', JSON.stringify((await rep(page)).ajar));
  await shot('porch-open');
  // The hull's middle and points round it, in the world: the berth's hull group found by the
  // stand the feet were put down at.
  const placed = await page.evaluate(() => {
    const { voyage } = window.herdrWorld;
    const f = voyage.drive().feet;
    return { feet: { x: f.x, y: f.y, z: f.z, yaw: f.yaw }, keys: Object.keys(voyage).slice(0, 40) };
  });
  console.log('placed', JSON.stringify(placed));
  await page.keyboard.press('f');
  await wait(3500);
  console.log('ajar', JSON.stringify((await rep(page)).ajar));
  await shot('porch-shut');
  await page.keyboard.press('f');
  await wait(3500);
  // From the stand at hull (-5, 0, 5.7), facing aft (yaw 0 in the hull): the hull's frame in the
  // world follows from the feet's yaw there.
  // Within the porch's reach of the hull's middle (porch.away, 18 m), so the feet stay on it.
  const views = [['bow-starboard', [-9, 0, 13.5]], ['bow-port', [9, 0, 13.5]], ['side-starboard', [-15.5, 0, 1]], ['stern-port', [9.5, 0, -13]], ['stern', [0, 0, -16]]];
  for (const [name, [hx, hy, hz]] of views) {
    await page.evaluate(([x, y, z, base]) => {
      const f = window.herdrWorld.voyage.drive().feet;
      const yaw0 = base.yaw;
      const c = Math.cos(yaw0), s = Math.sin(yaw0);
      const toWorld = (px, pz) => {
        const dx = px - -5, dz = pz - 5.7;
        return [base.x + dx * c + dz * s, base.z - dx * s + dz * c];
      };
      const [wx, wz] = toWorld(x, z);
      const [mx, mz] = toWorld(0, 0);
      f.x = wx; f.z = wz;
      f.yaw = Math.atan2(-(mx - wx), -(mz - wz));
      f.pitch = Math.atan2(2.5 - (y + 1.7), Math.hypot(mx - wx, mz - wz));
      window.__lift = y;
    }, [hx, hy, hz, placed.feet]);
    await wait(700);
    const r = await rep(page);
    console.log('view', name, r.where, JSON.stringify(r.feet));
    await shot(name);
  }
  console.log('where', JSON.stringify(await rep(page)));
};
