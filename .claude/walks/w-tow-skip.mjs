// Ships brought into the hangar can be skipped like a take-off (the owner, 2026-11-27). Gives the
// page one more space on a ship that stands in the stores, so the droids tow it out; the Skip
// button must show while they do, and Space must put the ship on its berth at once.
//   PORT=<port> UNCAP=1 node run.mjs "" w-tow-skip.mjs <dir>     (run from a rig: ~/herdr-ships/rig-template)
export default async ({ page, wait, shot, evalIn }) => {
  await page.waitForFunction(() => !!window.herdrWorld?.fleet, null, { timeout: 90000 });
  await wait(3000);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  // Every snapshot from here on carries one more space, on the first ship free in the stores.
  await evalIn(() => {
    const f = window.herdrWorld.fleet;
    const update = f.update.bind(f);
    const CANDIDATES = ['wasp', 'tug', 'trident', 'kestrel', 'heron', 'spindle', 'manta', 'anvil', 'halo', 'lancer', 'mule', 'twinhull'];
    window.__skipTest = { id: null };
    const inject = (state) => {
      // The test bridge's machines are the example fleet's, all dark: the first stands in, online.
      const machine = state.machines?.find((m) => m.online) ?? state.machines?.[0];
      if (!machine) return state;
      const used = new Set(state.machines.flatMap((m) => m.workspaces.map((w) => w.ship)));
      const id = window.__skipTest.id ?? CANDIDATES.find((c) => !used.has(c));
      window.__skipTest.id = id;
      const extra = window.__skipTest.second ? [{ id: 'skip-test-2', name: 'Skip test 2', ship: (window.__skipTest.id2 ??= CANDIDATES.find((c) => !used.has(c) && c !== id)), agents: [] }] : [];
      return { ...state, free: (state.free ?? []).filter((x) => x !== id), machines: state.machines.map((m) => (m === machine ? { ...m, online: true, workspaces: [...m.workspaces, { id: 'skip-test', name: 'Skip test', ship: id, agents: [] }, ...extra] } : m)) };
    };
    f.update = (state) => update(inject(state));
    // The bridge sends only on a change: hear its stream here too, and apply the first snapshot now.
    const token = document.querySelector('meta[name="herdr-world-token"]').content;
    const source = new EventSource('/events?t=' + token);
    source.onmessage = (event) => { source.close(); f.update(JSON.parse(event.data)); };
  });
  const started = await page.waitForFunction(() => window.herdrWorld.fleet.towing(), null, { timeout: 30000 }).then(() => true, () => false);
  await wait(2500);
  const during = await evalIn(() => ({ id: window.__skipTest.id, towing: window.herdrWorld.fleet.towing(), tows: window.herdrWorld.tow.peek(), button: !document.getElementById('skip-scene').hidden }));
  console.log('DURING', JSON.stringify(during));
  await shot('1-towing');
  const t0 = Date.now();
  await page.keyboard.press('Space');
  await wait(400);
  const after = await evalIn(() => ({ towing: window.herdrWorld.fleet.towing(), tows: window.herdrWorld.tow.peek().length, button: !document.getElementById('skip-scene').hidden, docked: window.herdrWorld.sorties.list().filter((s) => s.id === window.__skipTest.id).map((s) => s.state) }));
  console.log('AFTER', Date.now() - t0, 'ms', JSON.stringify(after));
  await wait(1500);
  await shot('2-skipped');
  await evalIn(() => {
    window.__skipTest.second = true;
    const token = document.querySelector('meta[name="herdr-world-token"]').content;
    const source = new EventSource('/events?t=' + token);
    source.onmessage = (event) => { source.close(); window.herdrWorld.fleet.update(JSON.parse(event.data)); };
  });
  const again = await page.waitForFunction(() => window.herdrWorld.fleet.towing() && !document.getElementById('skip-scene').hidden, null, { timeout: 30000 }).then(() => true, () => false);
  await page.click('#skip-scene').catch(() => {});
  await wait(400);
  const clicked = await evalIn(() => ({ towing: window.herdrWorld.fleet.towing(), button: !document.getElementById('skip-scene').hidden, states: window.herdrWorld.sorties.list().filter((s) => ['wasp', window.__skipTest.id2].includes(s.id)).map((s) => s.id + ':' + s.state) }));
  console.log('BUTTON', again, JSON.stringify(clicked));
  await shot('3-button');
  const ok = again && !clicked.towing && !clicked.button && clicked.states.length === 2 && started && during.towing && during.button && !after.towing && !after.button && after.tows === 0 && after.docked.includes('docked');
  console.log(ok ? 'TOWSKIP PASSED' : 'TOWSKIP FAILED');
};
