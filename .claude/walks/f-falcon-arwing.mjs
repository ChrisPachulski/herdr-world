// Back-to-back corridor and seated window samples. Both ships are berthed in this page as needed.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const { areaAt, face, fps, polar, until } = await import(pathToFileURL(path.resolve('common.mjs')).href);

export default async ({ page, shot, wait }) => {
  await page.addInitScript(() => {
    const prior = Object.getOwnPropertyDescriptor(window, 'herdrWorld')?.set;
    let world;
    Object.defineProperty(window, 'herdrWorld', {
      configurable: true,
      get: () => world,
      set(value) {
        world = value;
        prior?.call(window, value);
        const update = value.fleet.update;
        value.fleet.update = (state) => {
          const local = state.machines.find((machine) => machine.id === state.host || machine.source === 'local');
          const bays = [local, ...state.machines.filter((machine) => machine !== local && machine.online)].filter(Boolean);
          for (const ship of ['falcon', 'arwing']) {
            if (state.machines.some((machine) => machine.workspaces.some((space) => space.ship === ship))) continue;
            for (const bay of bays) {
              const slots = new Set(bay.workspaces.filter((space) => space.ship).map((space) => space.slot));
              const slot = Array.from({ length: bay.berths }, (_, index) => index).find((index) => !slots.has(index));
              if (slot === undefined) continue;
              bay.online = true;
              bay.workspaces.push({
                id: `benchmark-${ship}`, label: ship, ship, slot, shells: 0, agents: [],
                latest: null, system: `benchmark-${ship}`, custom: null,
              });
              break;
            }
          }
          return update.call(value.fleet, state);
        };
      },
    });
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => ['falcon', 'arwing'].every((id) =>
    window.herdrWorld?.sorties.list().some((ship) => ship.id === id && ship.state === 'docked')), null, { timeout: 45000 });
  await page.click('#enter-go').catch(() => {});
  const closeSession = async () => {
    if (await page.locator('#panel').evaluate((panel) => !panel.hidden)) {
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.getElementById('panel').hidden);
    }
  };

  const corridor = polar(-0.45, 7.45);
  const falcon = await page.evaluate((at) => window.herdrWorld.voyage.drop('falcon', 'corridor', at), corridor);
  if (!falcon) throw new Error('The Falcon corridor did not open');
  const inFalcon = await until(page, (state) => state.where === 'room' && state.ship === 'falcon', 12000);
  if (inFalcon.timedOut || !(await areaAt(page, 'falcon')).includes('corridor')) throw new Error('The Falcon sample is outside the corridor');
  await face(page, polar(-1.6, 7.45, 1.4), 0);
  await wait(800);
  await shot('falcon-corridor');
  const corridorRate = await fps(page, 'Falcon: ring corridor');

  await closeSession();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.herdrWorld.voyage.report().mode === 'base');
  const arwing = await page.evaluate(() => {
    const ship = window.herdrWorld.sorties.list().find((entry) => entry.id === 'arwing' && entry.state === 'docked');
    return ship && window.herdrWorld.voyage.helm(ship.key);
  });
  if (!arwing) throw new Error('The Arwing helm did not open');
  const seated = await until(page, (state) => state.ship === 'arwing' && !!state.sitting, 12000);
  if (seated.timedOut) throw new Error('The Arwing was not seated');
  await wait(800);
  await closeSession();
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().seated);
  await wait(2400);
  if (!(await areaAt(page, 'arwing')).includes('seat')) throw new Error('The Arwing sample is outside the seat');
  await shot('arwing-seat');
  await page.evaluate(() => {
    const { renderer, scene } = window.herdrWorld;
    const render = renderer.render;
    const totals = { passes: 0, calls: 0, triangles: 0 };
    renderer.render = function (active, camera) {
      if (active !== scene || !renderer.getRenderTarget()) return render.call(this, active, camera);
      const { calls, triangles } = renderer.info.render;
      const result = render.call(this, active, camera);
      totals.passes += 1;
      totals.calls += renderer.info.render.calls - calls;
      totals.triangles += renderer.info.render.triangles - triangles;
      return result;
    };
    window.arwingWindowSample = () => {
      renderer.render = render;
      if (!totals.passes) throw new Error('No outside render pass was sampled');
      return { passes: totals.passes, calls: totals.calls / totals.passes, triangles: totals.triangles / totals.passes };
    };
  });
  const seatRate = await fps(page, 'Arwing: seated, canopy down');
  const windows = await page.evaluate(() => window.arwingWindowSample());
  const ratio = seatRate.fps / corridorRate.fps;
  console.log('FALCON COMPARISON', JSON.stringify({
    ratio,
    withinTenPercent: ratio >= 0.9,
    moreCalls: seatRate.calls > corridorRate.calls,
    moreTriangles: seatRate.tris > corridorRate.tris,
    windows,
  }));
};
