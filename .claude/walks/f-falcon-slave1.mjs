// Profile both ships at the same viewport in one uncapped page.
import path from 'node:path';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const beside = new URL('./walk-with-berth.mjs', import.meta.url);
const rig = pathToFileURL(path.resolve(process.env.LANE ?? '.', '..', 'rig', 'walk-with-berth.mjs'));
const { berth } = await import(existsSync(beside) ? beside : rig);

async function settle(page, zone) {
  await page.waitForFunction((zone) => window.herdrWorld.voyage.drive().zone === zone, zone, { timeout: 15000 });
  await page.waitForTimeout(1500);
}

async function time(page, name, options = {}) {
  const result = await page.evaluate(({ transition, skipHangarWindow }) => new Promise((done, fail) => {
    const { renderer, voyage, scene: hangar } = window.herdrWorld;
    const elapsed = [];
    const draws = [];
    const triangles = [];
    const samples = [];
    const zones = new Set();
    const passes = {};
    const render = renderer.render;
    let framePasses = {};
    let seatRequested = false;
    let seatedAt;
    let last;
    let start;
    const finish = (error, value) => {
      renderer.render = render;
      if (error) fail(error);
      else done(value);
    };
    renderer.render = function (scene, camera) {
      const target = this.getRenderTarget();
      const key = scene === voyage.scene() ? 'room' : scene === hangar && target ? 'hangar-window' : target ? 'offscreen' : 'deck';
      if (skipHangarWindow && key === 'hangar-window') return;
      const info = this.info.render;
      const before = [info.calls, info.triangles];
      const start = performance.now();
      render.call(this, scene, camera);
      for (const bucket of [passes, framePasses]) {
        const totals = bucket[key] ??= { calls: 0, triangles: 0, samples: 0, submitMs: 0, pixels: 0 };
        totals.calls += info.calls - before[0];
        totals.triangles += info.triangles - before[1];
        totals.samples += 1;
        totals.submitMs += performance.now() - start;
        totals.pixels += target ? target.viewport.z * target.viewport.w : 0;
      }
    };
    function frame(now) {
      start ??= now;
      const drive = voyage.drive();
      const { zone, seated } = drive;
      if (last !== undefined) {
        elapsed.push(now - last);
        draws.push(renderer.info.render.calls);
        triangles.push(renderer.info.render.triangles);
        samples.push({ ms: now - last, draws: draws.at(-1), triangles: triangles.at(-1), zone, seated, passes: framePasses });
      }
      framePasses = {};
      last = now;
      zones.add(zone);
      if (transition && zone === 'cockpit' && !seatRequested) seatRequested = !!voyage.press('cockpit-seat');
      if (seated) seatedAt ??= now;
      if (transition && now - start > 18000 && seatedAt === undefined) {
        finish(new Error('The ladder-to-helm trace timed out before seating'));
        return;
      }
      if (transition ? seatedAt === undefined || now - seatedAt < 1800 : now - start < 5500) {
        requestAnimationFrame(frame);
        return;
      }
      const sorted = elapsed.slice().sort((a, b) => a - b);
      const percentile = (values, q) => values[Math.min(values.length - 1, Math.floor(values.length * q))];
      const average = (values) => Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
      finish(null, {
        fps: +(elapsed.length * 1000 / (now - start)).toFixed(1),
        p95Ms: +percentile(sorted, 0.95).toFixed(1),
        p99Ms: +percentile(sorted, 0.99).toFixed(1),
        worstMs: +sorted.at(-1).toFixed(1),
        meanDraws: average(draws),
        meanTriangles: average(triangles),
        zones: [...zones],
        passes,
        samples,
      });
    }
    if (transition && !voyage.press('hold-ladder')) {
      finish(new Error('The ladder control could not be worked'));
      return;
    }
    requestAnimationFrame(frame);
  }), options);
  const { samples, ...summary } = result;
  console.log('FPS', name, JSON.stringify(summary));
  return { name, ...summary, samples };
}

export default async ({ page }) => {
  await berth(page, 'slave1');
  await berth(page, 'falcon');
  await page.setViewportSize({ width: 1280, height: 800 });

  const load = async () => {
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => ['slave1', 'falcon'].every((id) =>
      window.herdrWorld?.sorties.list().some((entry) => entry.id === id && entry.state === 'docked')));
    const enter = page.locator('#enter-go');
    if (await enter.isVisible()) await enter.click();
  };

  await load();
  await page.evaluate(() => {
    const at = (a, r) => [r * Math.sin(a), 0, r * Math.cos(a)];
    const [x, , z] = at(-0.35, 6.4);
    const [tx, , tz] = at(-1.6, 7.45);
    window.herdrWorld.voyage.drop('falcon', 'corridor', [x, 0, z], Math.atan2(x - tx, z - tz));
  });
  await settle(page, 'corridor');
  const baseline = await time(page, 'Falcon ring corridor');

  await load();
  await page.evaluate(() => window.herdrWorld.voyage.drop('slave1', 'hold', [1.0, 2, 3.45], Math.PI));
  await settle(page, 'hold');
  const hold = await time(page, 'Slave I hold');
  const transition = await time(page, 'Slave I ladder to helm', { transition: true });
  if (!transition.zones.includes('cockpit') || !transition.samples.some(({ seated }) => seated)) {
    throw new Error('The profile missed the cockpit transition');
  }
  await load();
  await page.evaluate(() => window.herdrWorld.voyage.drop('slave1', 'cockpit', [0.3, 4.5, 3.62], Math.PI));
  await settle(page, 'cockpit');
  await page.evaluate(() => window.herdrWorld.voyage.goTo([0.3, 4.5, 3.62], Math.PI));
  const standing = await time(page, 'Slave I cockpit standing');
  await page.evaluate(() => window.herdrWorld.voyage.press('cockpit-seat'));
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().seated);
  for (let i = 0; i < 2; i += 1) {
    const panel = page.locator('#panel');
    if (await panel.isVisible()) await page.keyboard.press('Escape');
  }
  await page.waitForTimeout(1800);
  const helm = await time(page, 'Slave I helm');
  await page.evaluate(() => {
    const { voyage } = window.herdrWorld;
    voyage.rise();
    voyage.goTo([0.3, 4.5, 3.62], Math.PI);
  });
  await page.waitForFunction(() => !window.herdrWorld.voyage.drive().seated);
  const standingWithoutHangar = await time(page, 'Slave I standing with the hangar pass suppressed', { skipHangarWindow: true });
  const ratios = {
    standing: +(standing.fps / baseline.fps).toFixed(2),
    helm: +(helm.fps / baseline.fps).toFixed(2),
  };
  console.log('Falcon corridor ratios', JSON.stringify(ratios));
  const trace = { viewport: page.viewportSize(), ratios, traces: [baseline, hold, transition, standing, helm, standingWithoutHangar] };
  const output = path.resolve(process.argv[4] ?? path.join(process.env.LANE, '..', 'shots'));
  const file = path.join(output, 'slave1-frame-times.json');
  await mkdir(output, { recursive: true });
  await writeFile(file, JSON.stringify(trace, null, 2));
  console.log(`trace ${file}`);
};
