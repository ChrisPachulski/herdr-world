// Walk the assembled Ranger from the stern to both pilot seats and back out.
// Run beside common.mjs and w-ranger.mjs in the private walk rig.
import { aim, board, closePanel, face, fps, key, legs, rep, until, walkTo } from './common.mjs';
import { docked } from './w-ranger.mjs';

const SHIP = 'ranger';

export default async ({ page, wait, shot, press, point }) => {
  await docked(page, wait, SHIP);
  const plan = await page.evaluate(async () => {
    const { LAYOUT } = await import('/world/ships/ranger/plan.js');
    const { default: ship } = await import('/world/ships/ranger.js');
    const active = ship.interior.plan.threshold.ship[2] === LAYOUT.stern;
    return { active, areas: LAYOUT.areas, seats: LAYOUT.seats, deck: LAYOUT.deck, stern: LAYOUT.stern, steps: LAYOUT.steps };
  });
  if (!plan.active) throw Error('Ranger still uses the pre-rebuild boarding route');

  const { leg, sum } = legs(page, SHIP);
  const check = async (label, result, area) => {
    if (!await leg(label, result, area)) throw Error(label);
  };
  const toArea = async (id) => {
    const target = plan.areas[id].spawn.at;
    await check(id, await walkTo(page, target, { label: id, tol: 0.23 }), id);
  };
  const work = async (id, part) => {
    await aim(page, part);
    const target = await point(part);
    await check(`reach ${id}`, { ok: target?.pointing === id });
    await check(`work ${id}`, { ok: await press(id) });
  };
  const boardResult = await board(page, wait, SHIP);
  await check('board aft of the airlock', { ok: boardResult.boarded && !boardResult.timedOut }, 'airlock');
  await closePanel(page);
  await toArea('dock');
  await face(page, [0, 3.21, plan.areas.dock.spawn.at[2]]);
  await shot('ranger-stern-docking-throat');
  await toArea('cabin');
  await face(page, [0, plan.deck + 1.48, plan.areas.cockpit.spawn.at[2]]);
  await shot('ranger-stern-cabin-to-cockpit');

  await toArea('cockpit');
  await fps(page, 'Ranger cockpit');
  for (const [name, id] of [['cooper', 'ranger-seat'], ['brand', 'ranger-seat-brand']]) {
    const stand = plan.seats[name].stand;
    await check(`${name} stand`, await walkTo(page, stand, { tol: 0.2 }), 'cockpit');
    await work(id, `ranger-seat-${name}`);
    const sat = await until(page, (r) => !!r.sitting, 5000);
    await check(`${name} seated`, { ok: !sat.timedOut });
    await closePanel(page);
    await shot(`ranger-stern-${name}-eye`);
    if ((await rep(page)).sitting) {
      await key(page, 'Escape');
      const up = await until(page, (r) => !r.sitting, 5000);
      await check(`${name} stood up`, { ok: !up.timedOut }, 'cockpit');
    }
  }

  await toArea('cabin');
  await toArea('dock');
  await toArea('airlock');
  const nearSill = [0, plan.deck, plan.stern + 0.38];
  await check('stern sill approach', await walkTo(page, nearSill, { tol: 0.19 }), 'airlock');
  const open = await until(page, (r) => r.ajar >= plan.steps.ready, 6000);
  await check('stern open', { ok: !open.timedOut });
  const outside = [0, 0, plan.stern - plan.steps.run - 1.0];
  await check('down the stern steps', await walkTo(page, outside, { tol: 0.2 }), 'porch');
  await face(page, [0, plan.deck + 1, plan.stern]);
  await shot('ranger-stern-open');

  await check('back through the stern', await walkTo(page, plan.areas.airlock.spawn.at, { tol: 0.2 }), 'airlock');
  sum(['airlock', 'dock', 'cabin', 'cockpit']);
};
