// The hall's layout held still for a walk. The live fleet changes under a walk: a space opens or
// closes on some machine, a pairing moves, a machine that was asleep answers, and the hall lays
// every berth out again while the walk is half way round it (fleet.js relayout). With the pin, the
// page hears the bridge as it is but for the layout: which machines stand on the deck, which
// ships each holds and on which berths stay as they were in the first full picture, the first
// message in which every machine has answered or failed once. Sessions, names and whether a
// machine answers pass through as sent.
//
// It works on the page's event stream, before main.js reads a message, so a walk's own change to
// what the hall is told (walk-with-berth.mjs, a wrapped fleet.update) still lands. run.mjs turns
// it on for every walk; PIN=0, or `export const pin = false` in the steps module, leaves the hall
// live. The run's closing line `hall pinned:` says what was held.

// The pin itself, with nothing from outside it, so the page can be given its text. take(state, now)
// changes `state` (one message, parsed) in place and gives whether it changed anything; `log` is
// what the closing line reports.
export function pinner() {
  let pin = null;                                   // machine id -> { machine, at, spaces: ship -> its space as last sent }
  const log = { at: null, machines: 0, ships: 0, held: [], waiting: [], error: null };
  const clone = (value) => JSON.parse(JSON.stringify(value));
  // bridge/server.mjs sends a machine it has not read yet as offline with this error.
  const answered = (machine) => machine.source === 'none' || machine.online || machine.error !== 'not polled yet';
  const shipsOf = (machine) => {
    const out = new Map();
    for (const space of machine.workspaces ?? []) if (space.ship && !out.has(space.ship)) out.set(space.ship, space);
    return out;
  };
  const note = (line) => {
    if (!log.held.includes(line)) log.held.push(line);
  };
  function take(state, now = 0) {
    if (!state || !Array.isArray(state.machines)) return false;
    if (!pin) {
      log.waiting = state.machines.filter((machine) => !answered(machine)).map((machine) => machine.id);
      if (log.waiting.length) return false;
      pin = new Map(state.machines.map((machine, at) => [machine.id, { machine: clone(machine), at, spaces: new Map([...shipsOf(machine)].map(([ship, space]) => [ship, clone(space)])) }]));
      log.at = now;
      log.machines = pin.size;
      log.ships = [...pin.values()].reduce((sum, held) => sum + held.spaces.size, 0);
      return false;
    }
    let changed = false;
    const hold = (line) => {
      note(line);
      changed = true;
    };
    for (const [id, held] of pin) {
      let machine = state.machines.find((entry) => entry.id === id);
      if (!machine) {
        machine = clone(held.machine);
        machine.workspaces = [];
        state.machines.splice(Math.min(held.at, state.machines.length), 0, machine);
        hold(`${id} left the fleet`);
      }
      if (machine.slot !== held.machine.slot) {
        hold(`${id} moved on the deck`);
        machine.slot = held.machine.slot;
      }
      if (machine.berths !== held.machine.berths) {
        hold(`${id}'s bay changed size`);
        machine.berths = held.machine.berths;
      }
      machine.workspaces ??= [];
      for (const [ship, last] of held.spaces) {
        let space = machine.workspaces.find((entry) => entry.ship === ship);
        if (!space) {
          space = machine.workspaces.find((entry) => entry.id === last.id);
          if (space) {
            hold(`${id}: ${ship} left its space`);
            space.ship = ship;
          } else {
            space = clone(last);
            machine.workspaces.push(space);
            hold(`${id}: the space on ${ship} closed`);
          }
        }
        if (space.slot !== last.slot) {
          hold(`${id}: ${ship} changed berth`);
          space.slot = last.slot;
        }
        held.spaces.set(ship, clone(space));
      }
      for (const space of machine.workspaces) {
        if (!space.ship || held.spaces.has(space.ship)) continue;
        hold(`${id}: a new space on ${space.ship}`);
        space.ship = null;
        space.slot = null;
      }
    }
    for (const machine of state.machines) {
      if (pin.has(machine.id)) continue;
      if (machine.slot !== null || shipsOf(machine).size) hold(`${machine.id} joined the fleet`);
      machine.slot = null;
      for (const space of machine.workspaces ?? []) {
        if (!space.ship) continue;
        space.ship = null;
        space.slot = null;
      }
    }
    // A ship still standing here is not offered for a new space (the bridge frees it when its space closes).
    if (Array.isArray(state.free)) {
      const standing = new Set([...pin.values()].flatMap((held) => [...held.spaces.keys()]));
      const free = state.free.filter((ship) => !standing.has(ship));
      if (free.length !== state.free.length) {
        state.free = free;
        changed = true;
      }
    }
    return changed;
  }
  return { take, log };
}

// In the page: every message of the bridge's /events stream goes through the pin before the page's
// own handler reads it. A message the pin leaves alone is handed on as it came.
function install(make) {
  const hall = make();
  window.__rigPin = hall.log;
  const descriptor = Object.getOwnPropertyDescriptor(EventSource.prototype, 'onmessage');
  Object.defineProperty(EventSource.prototype, 'onmessage', {
    ...descriptor,
    set(handler) {
      if (typeof handler !== 'function' || !new URL(this.url, window.location.href).pathname.endsWith('/events')) return descriptor.set.call(this, handler);
      return descriptor.set.call(this, (event) => {
        let sent = event;
        try {
          const state = JSON.parse(event.data);
          if (hall.take(state, Math.round(performance.now()))) sent = new MessageEvent('message', { data: JSON.stringify(state), origin: event.origin, lastEventId: event.lastEventId });
        } catch (error) {
          hall.log.error = String(error?.message ?? error);
        }
        return handler.call(this, sent);
      });
    },
  });
}

// Pin the hall for every load of this page. Call it before the page loads.
export const pinHall = (page) => page.addInitScript(`(${install})(${pinner})`);

// The run's closing line, from the page's own record of the pin (null: no page to ask).
export async function pinReport(page) {
  const log = await page.evaluate(() => window.__rigPin ?? null).catch(() => null);
  if (!log) return 'no (the page gave no record of it)';
  if (log.error) return `no (the pin threw: ${log.error})`;
  if (log.at === null) return log.waiting.length ? `no (still waiting on the first answer of ${log.waiting.join(', ')})` : 'no (the page never heard the bridge)';
  return `${log.ships} ships on ${log.machines} machines, as the bridge sent them ${(log.at / 1000).toFixed(1)} s into the page; held: ${log.held.length ? log.held.join(' | ') : 'nothing'}`;
}
