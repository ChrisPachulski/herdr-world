// A berth that exists only in this page, for walking a ship the bridge does not berth.
//
// The page learns which ship stands on which berth from the bridge's /events stream: each
// machine's workspaces carry `ship` and `slot` (bridge/server.mjs picture()), and main.js
// hands every message to fleet.update, then voyage.update and hud.update, as one object. An
// init script wraps fleet.update the moment main.js publishes window.herdrWorld, before the
// first message, and adds one workspace to this machine's bay in each message: the ship on a
// free berth, with the sessions of a live space (BERTH_FROM, else the first with any) copied in, so the
// helm can take off for that space's system. Nothing is written to the bridge or its keep, and
// the ship is placed on its berth at first sight, as every ship is when the page loads.
//
// run.mjs does it before the first load when it is given a bridge of its caller's (PORT) and
// BERTH=<ship>; on a bridge of its own the ship is berthed already (stand.mjs) and this is left alone:
//   BERTH=bebop PORT=4754 node tests/rig/run.mjs "" .claude/walks/w-bebop.mjs out
// As a steps module it berths SHIP, reloads, and then runs the walk in WALK.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// Give the page a berth of `ship`. `from` names the live space whose sessions it borrows (a
// workspace label or id); `machine` is the bay (this bridge's host by default); `slot` the
// berth (by default the lowest free one whose partner in the other row is empty).
export async function berth(page, ship, { from = process.env.BERTH_FROM || null, machine = process.env.BERTH_MACHINE || null, slot = process.env.BERTH_SLOT ? Number(process.env.BERTH_SLOT) : null } = {}) {
  await page.addInitScript((cfg) => {
    const add = (state) => {
      const bay = state?.machines?.find((m) => m.id === (cfg.machine ?? state.host)) ?? state?.machines?.find((m) => m.source === 'local');
      // A machine that is not answering berths its ships dark, and a dark ship cannot be boarded
      // (voyage.js board): its copy of the ship is taken out of this page, so the one berthed
      // here is the only one and the walk can go aboard.
      for (const m of state?.machines ?? []) if (m.online === false) m.workspaces = m.workspaces.filter((w) => w.ship !== cfg.ship);
      if (!bay || state.machines.some((m) => m.workspaces.some((w) => w.ship === cfg.ship))) return;  // a bridge berths it already, here or elsewhere
      const live = bay.workspaces.filter((w) => w.agents.length);
      const lender = live.find((w) => w.label === cfg.from || w.id === cfg.from) ?? live[0] ?? null;
      const used = new Set(bay.workspaces.filter((w) => w.ship && Number.isInteger(w.slot)).map((w) => w.slot));
      const count = bay.berths;
      const partner = (s) => (bay.slot === 'hub' ? -1 : s < 4 ? s + 4 : s - 4);
      const free = [...Array(count).keys()].filter((s) => !used.has(s));
      const at = cfg.slot ?? free.find((s) => !used.has(partner(s))) ?? free[0];
      if (at === undefined) return;
      bay.workspaces.push({
        id: `local${cfg.ship}`,
        label: `${cfg.ship} (this page)`,
        shells: 0,
        latest: lender?.latest ?? null,
        agents: (lender?.agents ?? []).map((a) => ({ ...a })),
        ship: cfg.ship,
        slot: at,
        system: lender?.system ?? `${cfg.ship} trial`,
        custom: lender?.custom ?? null,
      });
    };
    let world;
    Object.defineProperty(window, 'herdrWorld', {
      configurable: true,
      get: () => world,
      set(value) {
        world = value;
        const update = value.fleet.update;
        value.fleet.update = (state) => {
          add(state);
          return update.call(value.fleet, state);
        };
      },
    });
  }, { ship, from, machine, slot });
}

export default async (ctx) => {
  const { page, wait } = ctx;
  const ship = process.env.SHIP;
  const walk = process.env.WALK;
  if (!ship || !walk) throw new Error('walk-with-berth: set SHIP=<ship id> and WALK=<steps module>');
  await berth(page, ship);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), ship, { timeout: 120000 });
  const told = await page.evaluate((id) => {
    const s = window.herdrWorld.sorties.list().find((entry) => entry.id === id);
    return { ship: s.id, key: s.key, machine: typeof s.machine === 'string' ? s.machine : s.machine?.id ?? null };
  }, ship);
  console.log('berthed in this page', JSON.stringify(told));
  await wait(500);
  const steps = (await import(pathToFileURL(path.resolve(walk)).href)).default;
  return steps(ctx);
};
