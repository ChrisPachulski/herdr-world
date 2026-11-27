// Shared by w-endurance.mjs and p-endurance.mjs.

// A berth that exists only in this page (as walk-with-berth.mjs makes one), on the host's bay, or
// on this machine's first bay when the bridge has no machine of its own, and that bay marked online
// since a fleet with no live source berths nothing; one idle session stands in for the space's, so the helm can take off. Nothing is written to the bridge or its keep.
export async function berthHere(page, ship) {
  await page.addInitScript((id) => {
    const add = (state) => {
      const bay = state?.machines?.find((m) => m.id === state.host) ?? state?.machines?.find((m) => m.source === 'local') ?? state?.machines?.[0];
      if (!bay || state.machines.some((m) => m.workspaces.some((w) => w.ship === id))) return;
      bay.online = true;
      const used = new Set(bay.workspaces.filter((w) => w.ship && Number.isInteger(w.slot)).map((w) => w.slot));
      const free = [...Array(bay.berths).keys()].filter((s) => !used.has(s));
      if (!free.length) return;
      bay.workspaces.push({ id: `local${id}`, label: `${id} (this page)`, shells: 0, latest: null, agents: [{ key: `${bay.id}/trial`, pane: 'trial', name: 'trial', kind: 'claude', title: '', status: 'idle', folder: '~', focused: false, since: Date.now(), approx: false, tab: null, seq: 0, meter: null, dialog: null }], ship: id, slot: free[0], system: `${id} trial`, custom: null });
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
  }, ship);
}
