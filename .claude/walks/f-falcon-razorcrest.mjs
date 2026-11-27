// The Falcon corridor and both cockpits under the same viewport, FOV and uncapped renderer.
// PORT=<port> UNCAP=1 node run.mjs "" f-falcon-razorcrest.mjs <outdir>
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const rig = path.dirname(process.argv[1]);
const { berth } = await import(pathToFileURL(path.join(rig, 'walk-with-berth.mjs')));

async function sample(page) {
  return page.evaluate(() => new Promise((resolve) => {
    const { renderer, camera, scene: hangar, voyage } = window.herdrWorld;
    const render = renderer.render;
    const prerender = voyage.prerender;
    voyage.prerender = function (draw) {
      camera.fov = 62;
      camera.updateProjectionMatrix();
      return prerender.call(this, draw);
    };
    const frames = [];
    const passes = new Map();
    let last;
    let start;
    renderer.render = function (scene, eye) {
      const { calls, triangles } = this.info.render;
      const target = !this.getRenderTarget() ? 'screen' : scene === hangar ? 'hangar window' : 'other target';
      const pending = this.shadowMap.needsUpdate || this.shadowMap.autoUpdate;
      const at = performance.now();
      const result = render.call(this, scene, eye);
      const key = `${target}, shadows ${pending ? 'dirty' : 'cached'}`;
      const bucket = passes.get(key) ?? { passes: 0, calls: 0, triangles: 0, cpuMs: 0 };
      bucket.passes += 1;
      const base = this.info.autoReset ? { calls: 0, triangles: 0 } : { calls, triangles };
      bucket.calls += this.info.render.calls - base.calls;
      bucket.triangles += this.info.render.triangles - base.triangles;
      bucket.cpuMs += performance.now() - at;
      passes.set(key, bucket);
      return result;
    };
    const tick = (now) => {
      start ??= now;
      if (last !== undefined) frames.push(now - last);
      last = now;
      if (now - start < 5000) {
        requestAnimationFrame(tick);
        return;
      }
      renderer.render = render;
      voyage.prerender = prerender;
      frames.sort((a, b) => a - b);
      const average = (n, count) => Number((n / count).toFixed(2));
      const values = Object.fromEntries([...passes].map(([key, totals]) => [key, {
        passes: totals.passes,
        drawCalls: average(totals.calls, totals.passes),
        triangles: average(totals.triangles, totals.passes),
        cpuMs: average(totals.cpuMs, totals.passes),
      }]));
      resolve({
        fps: average(1000 * frames.length, now - start),
        meanMs: average(now - start, frames.length),
        p95Ms: frames[Math.floor((frames.length - 1) * 0.95)],
        worstMs: frames.at(-1),
        over50Ms: frames.filter((ms) => ms > 50).length,
        renderPasses: values,
      });
    };
    requestAnimationFrame(tick);
  }));
}

export default async ({ page, wait }) => {
  await berth(page, 'razorcrest');
  await page.reload({ waitUntil: 'load' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForFunction(() => ['falcon', 'razorcrest'].every((id) =>
    window.herdrWorld?.sorties.list().some((ship) => ship.id === id && ship.state === 'docked')), null, { timeout: 60000 });
  await page.click('#enter-go').catch(() => {});
  const result = {};
  for (const [id, area, seated] of [
    ['falcon', 'corridor', false],
    ['falcon', 'cockpit', false],
    ['falcon', 'cockpit', true],
    ['razorcrest', 'cockpit', false],
    ['razorcrest', 'cockpit', true],
  ]) {
    const ready = await page.evaluate(([ship, zone]) => window.herdrWorld.voyage.drop(ship, zone), [id, area]);
    if (!ready) throw new Error(`FAILED: could not board ${id}`);
    await page.waitForFunction((ship) => {
      const { mode, cabin } = window.herdrWorld.voyage.report();
      return mode === 'aboard' && cabin.ship === ship && cabin.where === 'room';
    }, id);
    if (seated) {
      const sat = await page.evaluate(() => window.herdrWorld.voyage.press('cockpit-helm'));
      if (!sat) throw new Error(`FAILED: could not sit at the ${id} helm`);
      await page.waitForFunction(() => !!window.herdrWorld.voyage.report().cabin?.sitting);
    }
    await wait(2500);
    const view = `${id} ${seated ? 'helm' : area}`;
    result[view] = await sample(page);
    console.log('FPS', view, JSON.stringify(result[view]));
    for (let i = 0; i < 3; i += 1) {
      if (await page.evaluate(() => window.herdrWorld.voyage.report().mode === 'base')) break;
      await page.keyboard.press('Escape');
      await wait(650);
    }
    await page.waitForFunction(() => window.herdrWorld.voyage.report().mode === 'base');
  }
  const baseline = result['falcon corridor'].fps;
  for (const view of ['razorcrest cockpit', 'razorcrest helm']) {
    const ratio = result[view].fps / baseline;
    console.log('Falcon corridor ratio', view, ratio.toFixed(3), ratio >= 0.9 ? 'PASS' : 'FAIL');
  }
};
