// The held clock (clock.mjs) in a page of node's own, with no browser: its time, its timers and its
// frames move only when they are stepped, and the same way each time.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { steady, written, nowOf, FRAME_MS } from './clock.mjs';

// A stand-in for a Playwright page whose window is a context of node's. Its channels are shut at the
// end, or they keep the test's process up.
const channels = [];
test.after(() => channels.forEach((channel) => { channel.port1.close(); channel.port2.close(); }));
async function page(renderer = null) {
  const window = { Date, Promise, Map, Math: Object.create(Math), Number, Infinity, Uint8Array, console, thrown: [] };
  window.window = window;
  window.MessageChannel = class extends MessageChannel { constructor() { super(); channels.push(this); } };
  window.performance = { now: () => performance.now() };
  window.setTimeout = (...args) => { const id = setTimeout(...args); id.unref(); return id; };
  window.setInterval = (...args) => { const id = setInterval(...args); id.unref(); return id; };
  window.clearTimeout = clearTimeout;
  window.requestAnimationFrame = (run) => setTimeout(() => run(performance.now()), 4).unref();
  window.reportError = (error) => window.thrown.push(error.message);
  window.fetch = () => Promise.resolve('read');
  if (renderer) window.herdrWorld = { renderer };
  vm.createContext(window);
  const run = (text) => vm.runInContext(text, window);
  const it = {
    window,
    addInitScript: async (text) => run(text),
    evaluate: async (fn, arg) => run(typeof fn === 'function' ? `(${fn})(${written(arg)})` : fn),
    waitForTimeout: (ms) => new Promise((done) => setTimeout(done, ms)),
    waitForFunction: async () => 'the browser\'s own',
    reload: async () => {},
  };
  await steady(it);
  return it;
}

test('held, the page\'s time stands still until it is waited for, and then moves by frames', async () => {
  const p = await page();
  await p.steady.hold();
  const from = await p.evaluate(() => performance.now());
  await new Promise((done) => setTimeout(done, 30));
  assert.equal(await p.evaluate(() => performance.now()), from, 'the machine\'s time is not the page\'s');
  await p.evaluate(() => {
    window.seen = [];
    const frame = (now) => { window.seen.push(now); requestAnimationFrame(frame); };
    requestAnimationFrame(frame);
    setTimeout(() => window.seen.push('late'), 40);
    setTimeout(() => window.seen.push('early'), 20);
  });
  for (let k = 0; k < 10; k += 1) await p.waitForTimeout(60);
  const seen = await p.evaluate(() => window.seen);
  const stamps = seen.filter((entry) => typeof entry === 'number');
  assert.equal(stamps.length, 36, '0.6 s is 36 frames, whatever it was waited for in');
  for (let k = 1; k < stamps.length; k += 1) assert.ok(Math.abs(stamps[k] - stamps[k - 1] - FRAME_MS) < 1e-6);
  assert.deepEqual([...seen.slice(0, 5)].map((entry) => (typeof entry === 'number' ? 'frame' : entry)), ['frame', 'early', 'frame', 'late', 'frame']);
  assert.equal(nowOf(p), 600);
});

test('a question that waits on the page moves it on, and a limit is counted in its own time', async () => {
  const p = await page();
  await p.steady.hold();
  assert.equal(await p.evaluate(() => new Promise((done) => setTimeout(() => done('told'), 500))), 'told');
  await p.evaluate(() => { setTimeout(() => { window.open = true; }, 3000); });
  const began = Date.now();
  assert.equal(await p.waitForFunction(() => window.open, null, { timeout: 5000 }), true);
  await assert.rejects(p.waitForFunction(() => window.never, null, { timeout: 60000 }), /60 s of the page's own time/);
  assert.ok(Date.now() - began < 30000, 'a minute of the page is not a minute of the machine');
});

test('chance falls the same way in every page, and an error in a frame is reported without stopping the next', async () => {
  const [a, b] = [await page(), await page()];
  const three = () => [Math.random(), Math.random(), Math.random()];
  assert.deepEqual([...await a.evaluate(three)], [...await b.evaluate(three)]);
  await a.evaluate(three);
  await a.steady.hold();
  await b.steady.hold();
  assert.deepEqual([...await a.evaluate(three)], [...await b.evaluate(three)], 'held, chance begins again');
  assert.equal(await a.evaluate(() => performance.now()), 60000, 'and the time is a whole minute');
  await a.evaluate(() => { window.n = 0; const frame = () => { requestAnimationFrame(frame); window.n += 1; if (window.n === 2) throw new Error('a frame failed'); }; requestAnimationFrame(frame); });
  await a.waitForTimeout(100);
  assert.equal(await a.evaluate(() => window.n), 6);
  assert.deepEqual([...a.window.thrown], ['a frame failed']);
});

test('a frame not looked at is worked out and not painted, and the counts stay those of the last one painted', async () => {
  const seen = { painted: 0, posed: 0, reset: 0 };
  const renderer = { info: { reset: () => { seen.reset += 1; } }, render: () => { seen.painted += 1; } };
  const p = await page(renderer);
  await p.steady.hold();
  p.window.scene = { matrixWorldAutoUpdate: true, updateMatrixWorld: () => { seen.posed += 1; } };
  p.window.eye = { parent: null, matrixWorldAutoUpdate: true, updateMatrixWorld: () => {} };
  await p.evaluate(() => { const frame = () => { requestAnimationFrame(frame); window.herdrWorld.renderer.info.reset(); window.herdrWorld.renderer.render(window.scene, window.eye); }; requestAnimationFrame(frame); });
  await p.waitForTimeout(1000);
  assert.equal(seen.painted, 1, 'the last frame of a second is the one painted');
  assert.equal(seen.posed, 59);
  assert.equal(seen.reset, 1);
  await p.steady.step(100, true);
  assert.equal(seen.painted, 7);
});

test('what goes into a held page is written out whole, and nothing else is let in', () => {
  const value = { at: [1, -0.5, Infinity], name: 'a "ship"', none: null, not: undefined, deep: { on: true } };
  assert.deepEqual(vm.runInNewContext(written(value)).name, value.name);
  assert.equal(vm.runInNewContext(written(value)).at[2], Infinity);
  assert.throws(() => written(new Map()), /plain values/);
});

test('code that moves the page on by itself is asked without another frame beside its own', async () => {
  const p = await page();
  await p.steady.hold();
  const walked = await p.steady.ask(async (count) => {
    const from = performance.now();
    for (let k = 0; k < count; k += 1) await window.__steady.frame(false);
    return performance.now() - from;
  }, 30);
  assert.ok(Math.abs(walked - 500) < 1e-6);
});
