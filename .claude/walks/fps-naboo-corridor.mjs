// Uncapped corridor comparison in one browser on the private rig.
// SHIP=falcon or SHIP=naboo limits the run to that ship.
import { until, rep } from './common.mjs';
import { closePanel, docked } from './w-naboo.mjs';

const COURSES = [
  { ship: 'falcon', area: 'corridor', zone: 'ring', next: 'hold', nextZone: 'hold' },
  { ship: 'naboo', area: 'corridor', zone: 'corridor', next: 'storage', nextZone: 'storage' },
];

async function measure(page, title, zone, next = null) {
  const data = await page.evaluate(({ zone, next }) => new Promise((resolve, reject) => {
    const { voyage, renderer } = window.herdrWorld;
    const start = performance.now();
    const times = [];
    const renders = [];
    const duration = next ? 1200 : 5000;
    let last = start;
    if (next && !voyage.goTo(next)) {
      reject(new Error('Unable to place the transition camera'));
      return;
    }
    function sample(now) {
      const actual = voyage.report().cabin.zone;
      if (actual !== zone) {
        reject(new Error(`Expected zone ${zone}, drew ${actual}`));
        return;
      }
      times.push(now - last);
      last = now;
      const { calls, triangles } = renderer.info.render;
      renders.push({ calls, triangles });
      if (now < start + duration) {
        requestAnimationFrame(sample);
        return;
      }
      const ordered = times.slice().sort((a, b) => a - b);
      const peak = (name) => renders.reduce((max, frame) => Math.max(max, frame[name]), 0);
      resolve({
        fps: +(1000 * times.length / (now - start)).toFixed(1),
        p95Ms: +ordered[Math.floor((ordered.length - 1) * 0.95)].toFixed(1),
        worstMs: +ordered.at(-1).toFixed(1),
        ...renders.at(-1),
        maxCalls: peak('calls'),
        maxTriangles: peak('triangles'),
      });
    }
    requestAnimationFrame(sample);
  }), { zone, next });
  console.log('FPS', title, JSON.stringify(data));
  return data;
}

export default async ({ page, wait, evalIn }) => {
  const courses = COURSES.filter(({ ship }) => !process.env.SHIP || process.env.SHIP === ship);
  if (!courses.length) throw new Error(`Unknown SHIP ${process.env.SHIP}`);
  if (courses.some(({ ship }) => ship === 'naboo')) await docked(page, wait);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  const rates = {};
  for (const { ship, area, zone, next, nextZone } of courses) {
    const dropped = await evalIn(([ship, area]) => window.herdrWorld.voyage.drop(ship, area), [ship, area]);
    if (!dropped) throw new Error(`Unable to board ${ship} at ${area}`);
    const aboard = await until(page, (r) => r.ship === ship && r.where === 'room' && r.zone === zone, 60000);
    if (aboard.timedOut) throw new Error(`Unable to reach ${ship}'s ${zone}`);
    await closePanel(page);
    await wait(3000);
    rates[ship] = await measure(page, `${ship} corridor`, zone);
    await measure(page, `${ship} corridor to ${next}`, nextZone, next);
    await closePanel(page);
    for (let n = 0; n < 2 && (await rep(page)).where === 'room'; n += 1) {
      await page.keyboard.press('Escape');
      await wait(500);
    }
  }
  if (rates.falcon && rates.naboo) {
    console.log('Naboo/Falcon corridor FPS', +(rates.naboo.fps / rates.falcon.fps).toFixed(3));
  }
};
