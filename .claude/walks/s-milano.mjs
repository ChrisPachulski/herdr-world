// One wide view of each area of the Milano (the hull, the porch, the tube, the bay, the lounge, the
// quarters, the cockpit), then the frame rate of the largest area and of the Falcon's ring corridor in the
// same page. BERTH=milano,falcon BERTH_MACHINE=<bay> PORT=<port> UNCAP=1 node run.mjs "" s-milano.mjs <outdir>
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { board } from './common.mjs';
import { kit } from './pairkit.mjs';
const OUT = path.resolve(process.argv[4]);
const AREAS = [
  ['bay', 'bay', [-1.9, 3.7, 4.7], [-1.25, 3.0, 7.3], 92],
  ['lounge', 'lounge', [0.3, 3.85, -4.3], [0, 3.1, 3.4], 90],
  ['lounge-fore', 'lounge', [0, 3.8, 3.9], [0, 3.1, -4.4], 90],
  ['quarters', 'quarters', [2.44, 3.42, 6.40], [0.65, 3.30, 6.04], 122],
  ['cockpit', 'cockpit', [0, 6.5, 5.0], [0, 5.9, 9.4], 92],
  ['cockpit-aft', 'cockpit', [0, 6.38, 9.72], [0.06, 5.69, 5.65], 106],
];
const vfov = (h, a) => (2 * Math.atan(Math.tan((h * Math.PI) / 360) / a) * 180) / Math.PI;

async function fps(page, label) {
  const result = await page.evaluate(() => new Promise((resolve) => {
    const { renderer } = window.herdrWorld;
    const render = renderer.render;
    const times = [];
    let calls = 0;
    let triangles = 0;
    let passes = 0;
    let last = null;
    let start = null;
    renderer.render = function (...args) {
      render.apply(this, args);
      if (last === null) return;
      calls += renderer.info.render.calls;
      triangles += renderer.info.render.triangles;
      passes += 1;
    };
    const tick = (now) => {
      if (last !== null) times.push(now - last);
      start ??= now;
      last = now;
      if (now - start < 5000) {
        requestAnimationFrame(tick);
        return;
      }
      renderer.render = render;
      times.sort((a, b) => a - b);
      resolve({
        fps: +(times.length * 1000 / (now - start)).toFixed(1),
        worstMs: +times.at(-1).toFixed(1),
        p95Ms: +times[Math.ceil(times.length * 0.95) - 1].toFixed(1),
        calls: Math.round(calls / times.length),
        triangles: Math.round(triangles / times.length),
        passes: +(passes / times.length).toFixed(2),
      });
    };
    requestAnimationFrame(tick);
  }));
  console.log('FPS', label, JSON.stringify(result));
  return result;
}

export default async ({ page, wait, stand, evalIn, press }) => {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().filter((s) => s.state === 'docked').length >= 2, null, { timeout: 120000 });
  mkdirSync(OUT, { recursive: true });
  await page.click('#enter-go').catch(() => {});
  await wait(3500);
  const k = kit(page, { ship: 'milano' });
  await k.hold();
  await k.pin(null);
  console.log('board milano', JSON.stringify(await board(page, wait, 'milano')));
  await evalIn(() => {
    const w = window.herdrWorld;
    const { camera } = w;
    w.pinPlace = () => {
      const p = w.pinned;
      if (!p || !p.room) return;
      const V = camera.position.constructor;
      camera.position.set(...p.eye);
      camera.up.set(0, 1, 0);
      camera.lookAt(new V(...p.look));
      if (camera.fov !== p.fov || camera.near !== 0.05) { camera.fov = p.fov; camera.near = 0.05; camera.updateProjectionMatrix(); }
      camera.updateMatrixWorld(true);
    };
  });
  const aspect = 1280 / 800;
  for (const [name, area, eye, look, hfov] of AREAS) {
    const yaw = Math.atan2(-(look[0] - eye[0]), -(look[2] - eye[2]));
    await k.size(aspect, 800);
    await evalIn(() => { window.herdrWorld.pinned = null; });
    const ok = await stand(area, yaw);
    if (!ok) console.log('  could not stand in', area);
    await wait(900);
    if (area === 'bay') {
      await press('ways-hatch');
      await page.waitForFunction(() => window.herdrWorld.voyage.report().cabin.ajar === 1);
    }
    await evalIn((v) => { window.herdrWorld.pinned = v; }, { room: true, eye, look, fov: vfov(hfov, aspect) });
    await wait(1100);
    await k.snap(path.join(OUT, 'wide-' + name + '.png'));
  }
  // Frame rates: the largest area (the lounge, looking aft) and the heaviest view, the helm.
  await evalIn(() => { window.herdrWorld.pinned = null; });
  await stand('lounge', 0);
  await wait(1500);
  const lounge = await fps(page, 'Milano: lounge, looking aft (largest area)');
  await stand('cockpit', Math.PI);
  await wait(1500);
  const cockpit = await fps(page, 'Milano: cockpit, looking forward');
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().filter((s) => s.state === 'docked').length >= 2, null, { timeout: 120000 });
  console.log('board falcon', JSON.stringify(await board(page, wait, 'falcon')));
  await wait(1500);
  const ok = await stand('corridor', 0);
  console.log('stood in the Falcon corridor', ok);
  await wait(1500);
  const falcon = await fps(page, 'Falcon: ring corridor');
  console.log('Milano / Falcon FPS', JSON.stringify({ lounge: lounge.fps / falcon.fps, cockpit: cockpit.fps / falcon.fps }));
};
