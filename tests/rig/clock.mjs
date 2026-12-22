// The page's time held in the runner's hand. A walk used to run on the machine's own clock: a busy
// machine drew fewer frames between two looks at the feet, the feet went further, and a leg that
// passed alone failed beside other work. With the clock held, the page's time moves only when the
// walk waits, a sixtieth of a second a frame, however long the machine takes to draw it. The same
// walk then takes the same strides every time, and waits as long as the page needs and no longer.
//
// steady(page) before the page loads puts the clock in it, running freely with the machine's.
// page.steady.hold() stops it, and from then on:
//   page.waitForTimeout(ms)      moves the page on by that much, frame by frame
//   page.waitForFunction(fn)     moves it on until fn is true, its timeout in the page's own time
//   page.evaluate(fn)            moves it on for as long as what fn returns is still to come
// page.steady.free() lets it run again. A reload runs free until it is held again.
export const FRAME_MS = 1000 / 60;

// In the page, before any of its own code. Nothing from outside it is used: it is sent as text.
function install(FRAME_MS) {
  const real = {
    now: performance.now.bind(performance),
    date: Date,
    raf: window.requestAnimationFrame.bind(window),
    timeout: window.setTimeout.bind(window),
    interval: window.setInterval.bind(window),
    clear: window.clearTimeout.bind(window),
    fetch: window.fetch.bind(window),
  };
  const began = real.date.now() - real.now();
  let held = false;
  let at = 0;                                       // the page's time while it is held
  let offset = 0;                                   // the machine's time less the page's while it runs
  let owed = 0;                                     // time asked for that did not make a whole frame
  let next = 1e6;
  let loading = 0;                                  // things asked for over the wire and not yet here
  let frames = 0;
  const timers = new Map();                         // id -> { due, every, run, order }
  let queue = new Map();                            // id -> what to call on the next frame
  const now = () => (held ? at : real.now() - offset);
  const guard = (run, ...args) => {
    try {
      run(...args);
    } catch (error) {
      window.reportError(error);
    }
  };
  // Every timer due by `until`, in the order they fall due.
  function ring(until) {
    for (let n = 0; n < 10000; n += 1) {
      let first = null;
      for (const [id, timer] of timers) if (timer.due <= until && (!first || timer.due < first.timer.due || (timer.due === first.timer.due && timer.order < first.timer.order))) first = { id, timer };
      if (!first) return;
      const { id, timer } = first;
      if (timer.every === null) timers.delete(id);
      else timer.due = Math.max(timer.due + timer.every, until - 1000);
      guard(timer.run);
    }
  }
  function draw(stamp) {
    const due = queue;
    queue = new Map();
    frames += 1;
    for (const run of due.values()) guard(run, stamp);
  }
  const set = (run, ms, every, args) => {
    const id = next += 1;
    const wait = Math.max(every ? 1 : 0, Number(ms) || 0);
    timers.set(id, { due: now() + wait, every: every ? wait : null, run: typeof run === 'function' ? () => run(...args) : () => {}, order: id });
    return id;
  };
  const clear = (id) => { if (!timers.delete(id)) real.clear(id); };
  window.setTimeout = (run, ms, ...args) => set(run, ms, false, args);
  window.setInterval = (run, ms, ...args) => set(run, ms, true, args);
  window.clearTimeout = clear;
  window.clearInterval = clear;
  window.requestAnimationFrame = (run) => { const id = next += 1; queue.set(id, run); return id; };
  window.cancelAnimationFrame = (id) => { queue.delete(id); };
  performance.now = now;
  window.Date = class extends real.date {
    constructor(...args) { if (args.length) super(...args); else super(began + now()); }
    static now() { return Math.floor(began + now()); }
  };
  window.fetch = (...args) => {
    loading += 1;
    const done = () => { loading -= 1; };
    const got = real.fetch(...args);
    got.then(done, done);
    return got;
  };
  // What the world leaves to chance (which droid goes where, which look a pilot gives) falls the same way each time.
  let seed = 20261221;
  Math.random = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pump = () => {
    real.raf(pump);
    if (held) return;
    ring(now());
    draw(now());
  };
  real.raf(pump);
  real.interval(() => { if (!held) ring(now()); }, 10);
  // The page's own turn: answers from the bridge, workers and promises come in between two frames.
  const channel = new MessageChannel();
  const turns = [];
  channel.port1.onmessage = () => turns.shift()?.();
  const turn = () => new Promise((done) => { turns.push(done); channel.port2.postMessage(0); });
  const rest = (ms) => new Promise((done) => real.timeout(done, ms));
  async function arrived() {
    for (let k = 0; loading > 0 && k < 1500; k += 1) await rest(20);
  }
  // A frame not to be looked at is worked out in full and not painted: every matrix is brought up
  // to date as three would, and the drawing left out.
  let blind = false;
  let unseen = 0;                                   // frames since one was painted
  function shutter() {
    const renderer = window.herdrWorld?.renderer;
    if (!renderer || renderer.rigRender) return;
    const reset = renderer.info.reset;
    renderer.info.reset = function () { if (!blind) reset.call(this); };   // the counts stay those of the last frame painted
    renderer.rigRender = renderer.render;
    renderer.render = function (scene, camera) {
      if (!blind) return renderer.rigRender.call(this, scene, camera);
      if (scene.matrixWorldAutoUpdate) scene.updateMatrixWorld();
      if (camera.parent === null && camera.matrixWorldAutoUpdate) camera.updateMatrixWorld();
      return undefined;
    };
  }
  async function frame(seen) {
    await turn();
    if (loading) await arrived();
    at += FRAME_MS;
    shutter();
    blind = !seen;
    unseen = seen ? 0 : unseen + 1;
    try {
      ring(at);
      draw(at);
    } finally {
      blind = false;
    }
  }
  window.__steady = {
    // From a whole minute on and with chance begun again, however long the machine took to load the
    // page: what goes by the clock (a droid's round, a lamp's beat) is then where it was the last time.
    hold() { if (!held) { at = Math.ceil(Math.max(1, now()) / 60000) * 60000; seed = 20261221; owed = 0; held = true; } },
    free() { if (held) { offset = real.now() - at; held = false; } },
    held: () => held,
    now,
    frame,
    frames: () => frames,
    // Move the page on by ms. The last frame of a wait of a tenth of a second or more is painted, and
    // of shorter ones, a walk's looks at the feet, one in every six; so is every frame with `paint`.
    async step(ms, paint = false) {
      owed += ms;
      const count = Math.floor(owed / FRAME_MS + 1e-6);
      owed -= count * FRAME_MS;
      for (let k = 1; k <= count; k += 1) await frame(paint || (k === count && (ms >= 100 || unseen >= 5)));
      await turn();
      return at;
    },
    // What `asked` comes to, the page moved on while it is still to come. What is on its way over
    // the wire is given a moment of the machine's time first.
    async whilst(asked) {
      if (!held || typeof asked?.then !== 'function') return asked;
      let done = false;
      const over = () => { done = true; };
      asked.then(over, over);
      for (let k = 0; k < 4 && !done; k += 1) await turn();
      for (let k = 0; k < 5 && !done; k += 1) await rest(4);
      for (let k = 0; !done && k < 36000; k += 1) await frame(true);
      return asked;
    },
    // What `count` frames cost this machine, each painted and waited for: milliseconds, sorted.
    async cost(count) {
      const gl = window.herdrWorld.renderer.getContext();
      const pixel = new Uint8Array(4);
      const took = [];
      for (let k = 0; k < count; k += 1) {
        await turn();
        const from = real.now();
        at += FRAME_MS;
        ring(at);
        draw(at);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        took.push(real.now() - from);
      }
      return took.sort((a, b) => a - b);
    },
  };
}

// An argument written into the page as text, as Playwright would hand it over.
export function written(value) {
  if (value === undefined) return 'undefined';
  if (typeof value === 'number') return Object.is(value, -0) ? '-0' : String(value);
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(written).join(',')}]`;
  if (Object.getPrototypeOf(value) === Object.prototype) return `({${Object.entries(value).map(([key, entry]) => `${JSON.stringify(key)}:${written(entry)}`).join(',')}})`;
  throw new Error('the clock is held: only plain values go into the page');
}

export async function steady(page) {
  await page.addInitScript(`(${install})(${FRAME_MS})`);
  const raw = { evaluate: page.evaluate.bind(page), wait: page.waitForTimeout.bind(page), until: page.waitForFunction.bind(page), reload: page.reload.bind(page) };
  let held = false;
  let walked = 0;                                   // the page's milliseconds this run has waited
  const call = (fn, arg) => (typeof fn === 'function' ? `(${fn})(${written(arg)})` : `(${fn})`);
  const step = async (ms, paint = false) => {
    walked += ms;
    await raw.evaluate(`__steady.step(${ms}, ${paint})`);
  };
  page.evaluate = (fn, arg) => (held ? raw.evaluate(`__steady.whilst(${call(fn, arg)})`) : raw.evaluate(fn, arg));
  page.waitForTimeout = (ms) => (held ? step(ms) : raw.wait(ms));
  page.waitForFunction = async (fn, arg, { timeout = 30000, polling = 100 } = {}) => {
    if (!held) return raw.until(fn, arg, { timeout, polling: polling === 100 ? 'raf' : polling });
    const every = typeof polling === 'number' ? Math.max(FRAME_MS, polling) : FRAME_MS;
    for (let spent = 0; ; spent += every) {
      if (await raw.evaluate(`__steady.whilst(${call(fn, arg)}).then((got) => !!got)`)) return true;
      if (spent > timeout) throw new Error(`waitForFunction: not so after ${(timeout / 1000).toFixed(0)} s of the page's own time`);
      await step(every);
    }
  };
  page.steady = {
    async hold() { await raw.evaluate('__steady.hold()'); held = true; },
    async free() { held = false; await raw.evaluate('__steady.free()'); },
    held: () => held,
    now: () => walked,
    // A question to code that moves the page on by itself, frame by frame (tests/proving): nothing else
    // may, or the frames between two of its looks would be as many as the machine had time for.
    ask: (fn, arg) => raw.evaluate(call(fn, arg)),
    cost: (count = 60) => raw.evaluate(`__steady.cost(${count})`),
    step,
  };
  page.reload = async (options) => {
    held = false;
    return raw.reload(options);
  };
  return page.steady;
}

// The time a walk's own limits are counted in: the page's while its clock is held, else the machine's.
export const nowOf = (page) => (page.steady?.held() ? page.steady.now() : Date.now());
