// A machine that is not answering keeps its ships in its bay, dark. The machine is made dark in
// this page only: each state the bridge sends is changed before the hall reads it into what the
// bridge sends for a machine it cannot reach (darkSpaces in bridge/server.mjs): offline, last
// seen a while ago, only the spaces that hold a ship, and no sessions in them. Nothing reaches
// the bridge, so it runs against any test bridge on the real fleet. Copy it into the rig.
//
//   PORT=<port> UNCAP=1 node run.mjs "" w-offline-dark.mjs <outdir>
//
// DARK_MACHINE (default the machine on the deck with a floor berth whose spaces hold the most
// ships), DARK_SHIPS (default every ship its spaces hold, as the bridge sent them lit), DARK_KEY (default the digit that
// travels to its wedge, in hud.js's TRAVEL order).
const TRAVEL = ['hub', 'near-left', 'near-right', 'far-left', 'far-right'];

export default async ({ page, wait, shot, evalIn }) => {
  const checks = [];
  const check = (label, ok, detail = '') => {
    checks.push({ label, ok });
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  ${detail}` : ''}`);
  };
  // Keep each state the bridge sends, and once the walk has named its machine (__darkId), send
  // it on as the bridge sends one that is not answering, until the walk lets it answer.
  await page.addInitScript(() => {
    let world;
    Object.defineProperty(window, 'herdrWorld', { configurable: true, get: () => world, set(value) {
      world = value;
      const update = value.fleet.update;
      value.fleet.update = (state) => {
        window.__state = state;
        const at = state?.machines?.findIndex((m) => m.id === window.__darkId) ?? -1;
        if (at >= 0 && !window.__answer) {
          const m = state.machines[at];
          window.__real = JSON.parse(JSON.stringify(m));
          state.machines[at] = {
            ...m,
            online: false,
            lastSeen: window.__darkSince,
            error: 'no answer in time',
            workspaces: m.workspaces.filter((w) => w.ship).map((w) => ({ ...w, shells: 0, latest: null, agents: [], dark: true })),
          };
        }
        return update.call(value.fleet, state);
      };
    } });
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.herdrWorld?.voyage && window.__state && window.herdrWorld.fleet.berths().length > 0, null, { timeout: 60000 });
  await wait(1500);
  // The machine to darken: on the deck, with a floor berth, holding the most ships.
  const pick = await evalIn(async (want) => {
    const { ORDER } = await import('/world/bowl.js');
    const berths = window.herdrWorld.fleet.berths();
    const deck = window.__state.machines.filter((m) => m.online && ORDER.includes(m.slot)).map((m) => ({
      id: m.id,
      slot: m.slot,
      ships: [...new Set(m.workspaces.map((w) => w.ship).filter(Boolean))],
      floor: berths.some((b) => b.machine === m.id && b.berth.tier === 0),
    }));
    return want ? deck.find((m) => m.id === want) : deck.filter((m) => m.floor).sort((a, b) => b.ships.length - a.ships.length)[0];
  }, process.env.DARK_MACHINE || '');
  if (!pick?.ships?.length) throw new Error(`FAILED: no machine on the deck with ships to darken (${process.env.DARK_MACHINE || 'any'})`);
  const MACHINE = pick.id;
  const WANT = process.env.DARK_SHIPS ? process.env.DARK_SHIPS.split(',') : pick.ships;
  const KEY = process.env.DARK_KEY || `Digit${TRAVEL.indexOf(pick.slot) + 1}`;
  console.log('DARK', MACHINE, pick.slot, KEY, WANT.join(','));
  await page.addInitScript(([id, since]) => {
    window.__darkId = id;
    window.__darkSince = since;
  }, [MACHINE, Date.now() - 12 * 60000]);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.herdrWorld?.voyage && window.__state && window.__real, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('enter-go')?.click());
  await page.waitForFunction((n) => window.herdrWorld.sorties.list().length >= n, WANT.length, { timeout: 20000 }).catch(() => {});
  await wait(1500);

  // The fleet board over the podium: the dark machine's line on it.
  await evalIn(async () => {
    const { CZ } = await import('/world/bowl.js');
    const V = window.herdrWorld.camera.position.constructor;
    window.herdrWorld.walker.go(new V(0, 0, CZ + 26), new V(0, 21, CZ), 0);
  });
  await wait(2500);
  await shot('fleet-board');
  await page.keyboard.press(KEY);
  await wait(2500);
  await shot('dark-bay');

  const seen = await evalIn((id) => {
    const state = window.__state;
    const machine = state.machines.find((m) => m.id === id);
    const docked = window.herdrWorld.fleet.berths().filter((b) => b.machine === id);
    return {
      online: machine?.online,
      error: machine?.error,
      spaces: (machine?.workspaces ?? []).map((w) => [w.label, w.ship, w.agents.length]),
      free: state.free,
      docked: docked.map((b) => ({ id: b.id, dark: !!b.craft.userData.dark, at: b.anchor.position.toArray().map((v) => +v.toFixed(2)) })),
      everywhere: window.herdrWorld.fleet.berths().map((b) => b.id),
    };
  }, MACHINE);
  console.log('STATE', JSON.stringify(seen));
  check(`${MACHINE} is not answering`, seen.online === false, String(seen.error));
  check('its ships stand in its bay', WANT.every((ship) => seen.docked.some((b) => b.id === ship)), seen.docked.map((b) => b.id).join(','));
  check('they stand dark', seen.docked.length > 0 && seen.docked.every((b) => b.dark));
  check('none of them is in the stores', WANT.every((ship) => !seen.free.includes(ship)));
  check('no ship is drawn twice', new Set(seen.everywhere).size === seen.everywhere.length);
  check('its spaces have no sessions', seen.spaces.length > 0 && seen.spaces.every(([, ship, n]) => WANT.includes(ship) && n === 0), JSON.stringify(seen.spaces));

  // Up to a floor-tier ship and its sign: the prompt says it is dark, and boarding it is refused.
  const close = async (far = 13) => evalIn(async ([id, far]) => {
    const { frontOf } = await import('/world/bowl.js');
    const all = window.herdrWorld.fleet.berths().filter((item) => item.machine === id);
    const b = all.find((item) => item.berth.tier === 0) ?? all[0];
    const sign = window.herdrWorld.fleet.spaces().find((item) => item.berth === `${id}:${b.id}`);
    const front = frontOf(b.berth, far);
    const V = b.anchor.position.constructor;
    const mid = sign && far > 8 ? sign.box.getCenter(new V()) : new V(b.berth.x, 4, b.berth.z);
    window.herdrWorld.walker.go(new V(front.x, 0, front.z), new V((mid.x + b.berth.x) / 2, mid.y + 1.5, (mid.z + b.berth.z) / 2), 0);
    return b.id;
  }, [MACHINE, far]);
  const ship = await close();
  await wait(2500);
  await shot('dark-ship');
  await close(6);
  await wait(1500);
  const prompt = await evalIn(() => document.getElementById('target').textContent);
  await page.screenshot({ path: `${process.argv[4]}/dark-prompt.png` });
  console.log('PROMPT', prompt);
  check('the faced ship says it is dark and not answering', /dark: .*not answering/i.test(prompt));
  const boarded = await evalIn((id) => {
    const key = window.herdrWorld.sorties.list().find((s) => s.id === id)?.key;
    return { ok: window.herdrWorld.voyage.board(key), toast: document.getElementById('toast')?.textContent ?? '' };
  }, ship);
  console.log('BOARD', JSON.stringify(boarded));
  check('it cannot be boarded', boarded.ok === false && /dark/.test(boarded.toast));
  await page.screenshot({ path: `${process.argv[4]}/dark-board-refused.png` });

  // The machine answers again: the same ships light up where they stand. The bridge sends a
  // state only when it changes, so hand the page the last one again with the machine as it was sent.
  await evalIn((id) => {
    window.__answer = true;
    const state = window.__state;
    state.machines = state.machines.map((m) => (m.id === id ? window.__real : m));
    window.herdrWorld.fleet.update(state);
    window.herdrWorld.voyage.update(state);
  }, MACHINE);
  await wait(6000);
  const lit = await evalIn((id) => window.herdrWorld.fleet.berths().filter((b) => b.machine === id).map((b) => ({ id: b.id, dark: !!b.craft.userData.dark, at: b.anchor.position.toArray().map((v) => +v.toFixed(2)) })), MACHINE);
  console.log('LIT', JSON.stringify(lit));
  await close();
  await wait(1500);
  check('when it answers they light up in place', lit.length === seen.docked.length && lit.every((b) => !b.dark && JSON.stringify(b.at) === JSON.stringify(seen.docked.find((d) => d.id === b.id)?.at)));
  await shot('lit-ship');

  const bad = checks.filter((c) => !c.ok);
  console.log(bad.length ? `WALK FAILED: ${bad.map((c) => c.label).join('; ')}` : `WALK PASSED (${checks.length} checks)`);
  if (bad.length) throw new Error('dark bay walk failed');
};
