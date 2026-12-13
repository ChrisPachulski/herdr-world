// Hulls built ahead of their ships, one to a task (hangar.js update): the ships' files arrive one
// after another, and each hull is built as its file comes in, with a frame free to be drawn between
// two builds, rather than all of them in one block when the last file is in. Each task is a
// MessageChannel message, not a timer, which a hidden tab slows to one a second.

// A task of its own for `then`: a message on a channel opened for it alone. (Node runs the
// messages queued on one channel together, in one turn of its loop.)
function later(then) {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => {
    port1.close();
    then();
  };
  port2.postMessage(0);
}

// A queue of builds. `add(job)` runs `job` in a task of its own after those asked for before it,
// and resolves once it has run. A job gives back whether it built anything: one that built
// nothing (its hull was not needed) leaves the task to the next. A job that throws is said once
// and the rest still run; its ship is built when it stands, as any other.
export function createBuilds() {
  const waiting = [];
  let asked = false;                                // whether a task is on its way
  function run() {
    asked = false;
    while (waiting.length) {
      const { job, done } = waiting.shift();
      let built = true;
      try {
        built = !!job();
      } catch (error) {
        console.error('FAILED: a hull built ahead of its ship did not build; it is built when its ship stands.', error);
      }
      done();
      if (built) break;
    }
    if (waiting.length && !asked) {
      asked = true;
      later(run);
    }
  }
  return {
    add(job) {
      return new Promise((done) => {
        waiting.push({ job, done });
        if (asked) return;
        asked = true;
        later(run);
      });
    },
  };
}

// One state's ships made ready (hangar.js update): each ship it wants is loaded, and as each file
// arrives its hulls are put on `builds`, one for each machine that holds it, each build asking
// `newest()` whether its hull is still wanted (`prepare(id, state)`, fleet.js). A ship already
// `unavailable` is not loaded again; one whose file does not load is marked so and `failed(id,
// error)` is told once, and the rest go on. Resolves when this state's loads and builds are done.
export async function readyShips({ state, loadShip, prepare, builds, newest, unavailable, failed }) {
  const ids = new Set(state.machines.flatMap((m) => m.workspaces.map((w) => w.ship)).filter(Boolean));
  await Promise.all([...ids].map(async (id) => {
    if (unavailable.has(id)) return;
    try {
      await loadShip(id);
    } catch (error) {
      if (!unavailable.has(id)) {
        unavailable.add(id);
        failed(id, error);
      }
      return;
    }
    const holders = state.machines.filter((m) => m.workspaces.some((w) => w.ship === id)).length;
    await Promise.all(Array.from({ length: holders }, () => builds.add(() => prepare(id, newest()))));
  }));
}
