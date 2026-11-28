// Run after the Rocinante walk with the same bridge and browser settings.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const lane = process.env.LANE || path.resolve(import.meta.dirname, '../..');
const rig = process.env.ROCI_RIG || path.resolve(lane, '..', 'rig');
const rigModule = (file) => import(pathToFileURL(path.join(rig, file)).href);
const { closePanel, fps, key } = await rigModule('common.mjs');
const { berth } = await rigModule('walk-with-berth.mjs');

export default async ({ page, wait, evalIn }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForFunction(() => !!window.herdrWorld?.sorties, null, { timeout: 60000 });
  const docked = (id) => evalIn((ship) => window.herdrWorld.sorties.list().some((s) => s.id === ship && s.state === 'docked'), id);
  const prepare = async (id) => {
    if (!(await docked(id))) {
      await berth(page, id);
      await page.reload({ waitUntil: 'load' });
    }
    await page.waitForFunction((ship) => window.herdrWorld?.sorties.list().some((s) => s.id === ship && s.state === 'docked'), id);
    await page.click('#enter-go', { timeout: 1500 }).catch(() => {});
  };
  const board = async (id, area) => {
    if (!(await evalIn(([ship, room]) => window.herdrWorld.voyage.drop(ship, room), [id, area]))) throw new Error(`Could not board ${id}`);
    await page.waitForFunction(() => window.herdrWorld.voyage.report().cabin.inRoom);
    await wait(900);
  };
  const measure = async (name) => {
    await evalIn(() => {
      const { renderer, camera } = window.herdrWorld;
      const render = renderer.render;
      const profile = { frames: 0, passes: 0, calls: 0, triangles: 0, slowest: [] };
      let last = null;
      let offscreen = { passes: 0, calls: 0, triangles: 0, cpuMs: 0 };
      window.rocinanteProfile = { profile, render };
      renderer.render = function (scene, eye) {
        const started = performance.now();
        const { calls, triangles } = this.info.render;
        const result = render.call(this, scene, eye);
        if (eye === camera && !this.getRenderTarget()) {
          const end = performance.now();
          profile.frames += 1;
          if (last !== null && (profile.slowest.length < 5 || end - last > profile.slowest.at(-1).gapMs)) {
            profile.slowest.push({ gapMs: end - last, mainCpuMs: end - started, ...offscreen,
              totalCalls: this.info.render.calls, totalTriangles: this.info.render.triangles });
            profile.slowest.sort((a, b) => b.gapMs - a.gapMs);
            profile.slowest.length = Math.min(5, profile.slowest.length);
          }
          last = end;
          offscreen = { passes: 0, calls: 0, triangles: 0, cpuMs: 0 };
        } else if (this.getRenderTarget()) {
          const moreCalls = this.info.render.calls - calls;
          const moreTriangles = this.info.render.triangles - triangles;
          profile.passes += 1;
          profile.calls += moreCalls;
          profile.triangles += moreTriangles;
          offscreen.passes += 1;
          offscreen.calls += moreCalls;
          offscreen.triangles += moreTriangles;
          offscreen.cpuMs += performance.now() - started;
        }
        return result;
      };
    });
    const result = await fps(page, name);
    const profile = await evalIn(() => {
      const { profile, render } = window.rocinanteProfile;
      window.herdrWorld.renderer.render = render;
      delete window.rocinanteProfile;
      return profile;
    });
    console.log('Offscreen work per frame', name, JSON.stringify({
      passes: profile.passes / profile.frames,
      calls: profile.calls / profile.frames,
      triangles: profile.triangles / profile.frames,
      slowest: profile.slowest,
    }));
    return result;
  };

  await prepare('falcon');
  await board('falcon', 'corridor');
  const falcon = await measure('Falcon corridor');
  await key(page, 'Escape');
  await page.waitForFunction(() => window.herdrWorld.voyage.report().mode === 'base');

  await prepare('rocinante');
  await board('rocinante', 'airlock');
  const corridor = await measure('Rocinante airlock deck');
  await key(page, 'Escape');
  await page.waitForFunction(() => window.herdrWorld.voyage.report().mode === 'base');
  await board('rocinante', 'cockpit');
  if (!(await evalIn(() => window.herdrWorld.voyage.press('cockpit-pilot')))) throw new Error('Rocinante pilot couch did not engage');
  await page.waitForFunction(() => !!window.herdrWorld.voyage.report().cabin.sitting);
  await closePanel(page);
  await wait(1000);
  const helm = await measure('Rocinante seated helm');
  console.log('Rocinante FPS relative to Falcon', JSON.stringify({ corridor: corridor.fps / falcon.fps, helm: helm.fps / falcon.fps }));
}
