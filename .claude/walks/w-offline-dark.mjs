// A machine that is not answering keeps its ships in its bay, dark. Run against a test bridge on
// the example fleet with HERDR_BIN=<this folder>/herdr-stub-dark.sh (studio saved but never answering)
// and a keep that berths studio's spaces: berths.json { "studio": { "wA1": { "ship": "tie", "slot": 0,
// "label": "notes", "system": "notes" }, ... } } and seen.json { "studio": <ms> }. Copy it into the rig.
//
//   PORT=<port> UNCAP=1 node run.mjs "" w-offline-dark.mjs <outdir>
//
// DARK_MACHINE (studio), DARK_SHIPS (tie,bebop,ranger), DARK_KEY (Digit2: travel to its wedge).
const MACHINE = process.env.DARK_MACHINE || 'studio';
const WANT = (process.env.DARK_SHIPS || 'tie,bebop,ranger').split(',');
const KEY = process.env.DARK_KEY || 'Digit2';

export default async ({ page, wait, shot, evalIn }) => {
  const checks = [];
  const check = (label, ok, detail = '') => {
    checks.push({ label, ok });
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  ${detail}` : ''}`);
  };
  // Keep each state the bridge sends, and let the walk light the machine up as if it answered.
  await page.addInitScript((id) => {
    let world;
    Object.defineProperty(window, 'herdrWorld', { configurable: true, get: () => world, set(value) {
      world = value;
      const update = value.fleet.update;
      value.fleet.update = (state) => {
        window.__state = state;
        if (window.__answer) for (const m of state?.machines ?? []) if (m.id === id) m.online = true;
        return update.call(value.fleet, state);
      };
    } });
  }, MACHINE);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.herdrWorld?.voyage && window.__state, null, { timeout: 60000 });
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
  check('its spaces have no sessions', seen.spaces.length === WANT.length && seen.spaces.every(([, , n]) => n === 0), JSON.stringify(seen.spaces));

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

  // The machine answers again: the same ships light up where they stand.
  // The bridge sends a state only when it changes, so hand the page the last one again.
  await evalIn(() => {
    window.__answer = true;
    window.herdrWorld.fleet.update(window.__state);
  });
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
