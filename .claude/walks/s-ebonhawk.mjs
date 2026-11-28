// Pictures of the Ebon Hawk for its contact sheet, on a berth of its own made in this page: the
// hull from off its starboard bow, the belly and the prong's red tip from the porch, the boarding
// scene under the starboard mandible with the ramp down, one picture of every area of the plan, the
// ramp well's mouth with the ramp up and down, the workbench worked, the view from the pilot's
// seat, and the jump through the windscreen. Then the frame rate
// of its largest area, the main hold, and of the Falcon's ring corridor in the same browser, once
// each, with the draw calls and triangles beside them: those of the last pass drawn (the rig's
// `fps`), and those of the whole frame, every pass summed (the windscreen and the doorways draw
// what they show in passes of their own).
//
//   PORT=<port> UNCAP=1 node run.mjs "" s-ebonhawk.mjs <dir>/shots
import path from 'node:path';
import { writeFile } from 'node:fs/promises';
import { until, key, fps, polar, walkTo } from './common.mjs';
import { berth } from './walk-with-berth.mjs';

const SHIP = 'ebonhawk';
const P = Math.PI;

async function closePanel(page) {
  for (let i = 0; i < 3; i += 1) {
    if (!await page.locator('#panel').isVisible()) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }
  await page.evaluate(() => document.activeElement?.blur?.());
}

const countDraws = (page) => page.evaluate(() => {
  const { renderer } = window.herdrWorld;
  const sum = { calls: 0, triangles: 0, passes: 0 };
  window.__frame = sum;
  const render = renderer.render.bind(renderer);
  renderer.render = (...args) => {
    render(...args);
    sum.calls += renderer.info.render.calls;
    sum.triangles += renderer.info.render.triangles;
    sum.passes += 1;
  };
});

export default async ({ page, wait, shot, stand, look, press, evalIn }) => {
  await berth(page, SHIP);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  // The hull, from high off its starboard bow, as hull-shots.mjs places the eye: in the ship's own
  // coordinates turned onto its berth.
  const key0 = await evalIn((id) => window.herdrWorld.sorties.list().find((s) => s.id === id && s.state === 'docked')?.key ?? null, SHIP);
  // Every other ship is hidden for this one picture, and shown again after it.
  const shown = (on) => evalIn(([k, show]) => {
    const { sorties } = window.herdrWorld;
    for (const s of sorties.list()) {
      const held = s.key === k ? null : sorties.craft(s.key);
      if (held) held.craft.visible = show;
    }
    // The tag naming the nearest ship to board names a hidden one: it is put away with them.
    for (const el of document.querySelectorAll('body *')) {
      const words = el.textContent ?? '';
      if (el.querySelectorAll('*').length <= 3 && words.length < 120 && /BOARD/i.test(words) && /SESSION/i.test(words)) el.style.visibility = show ? '' : 'hidden';
    }
  }, [key0, on]);
  await shown(false);
  await evalIn(([k, v]) => {
    const { walker, camera, sorties } = window.herdrWorld;
    const t = sorties.track(k);
    const world = ([x, y, z]) => new camera.position.constructor(t.home.x + t.forward.z * x + t.forward.x * z, t.home.y + y, t.home.z - t.forward.x * x + t.forward.z * z);
    walker.go(world(v.eye), world(v.look), 0, v.eye[1] - 1.7);
  }, [key0, { eye: [-16, 6.5, 21], look: [0, 3.0, 1.0] }]);
  await page.mouse.move(640, 400);
  await wait(2500);
  await shot('00a-hull');
  await shown(true);
  // The pointer is kept on the status banner at the top, off the view: no control's name shows,
  // and the head does not turn as it would with the pointer near an edge of the view.
  const park = () => page.mouse.move(640, 400);
  const take = async (name, settle = 900) => {
    await park();
    await wait(settle);
    await closePanel(page);
    await wait(150);
    return shot(name);
  };
  const whole = async (where) => {
    const r = await evalIn(() => new Promise((done) => {
      const sum = window.__frame;
      const seen = [];
      let frames = 0;
      const tick = () => {
        if (frames > 0) seen.push({ ...sum });
        sum.calls = 0;
        sum.triangles = 0;
        sum.passes = 0;
        frames += 1;
        if (frames <= 20) requestAnimationFrame(tick);
        else done(seen.reduce((a, b) => (b.calls > a.calls ? b : a)));
      };
      requestAnimationFrame(tick);
    }));
    console.log('FRAME', where, JSON.stringify(r));
    return r;
  };
  const measure = async (ship, zone) => {
    const label = `${ship}/${zone}`;
    const assertLocation = async () => {
      const place = await evalIn(() => window.herdrWorld.voyage.report().cabin);
      if (place.ship !== ship || place.zone !== zone || place.where !== 'room') {
        throw new Error(`Expected ${label} in a room, saw ${place.ship}/${place.zone} (${place.where})`);
      }
    };
    await wait(2200);
    await assertLocation();
    const samples = [];
    for (let i = 0; i < 3; i += 1) samples.push(await fps(page, label));
    await assertLocation();
    const frame = await whole(label);
    if (samples.filter(({ worst }) => worst >= 200).length >= 2) {
      const cdp = await page.context().newCDPSession(page);
      const events = [];
      cdp.on('Tracing.dataCollected', ({ value }) => events.push(...value));
      const complete = new Promise((resolve) => cdp.once('Tracing.tracingComplete', resolve));
      await cdp.send('Tracing.start', { categories: 'devtools.timeline,blink.user_timing,v8,cc,gpu' });
      try {
        await fps(page, `${label} trace`);
        await assertLocation();
      } finally {
        await cdp.send('Tracing.end');
        await complete;
        await cdp.detach();
        const file = path.resolve(process.argv[4] ?? '.', `ebonhawk-${ship}-${zone}-trace.json`);
        await writeFile(file, JSON.stringify({ traceEvents: events }));
        console.log('TRACE', file);
      }
    }
    return { fps: samples.toSorted((a, b) => a.fps - b.fps)[1].fps, ...frame };
  };

  // Boarding: the porch under the starboard mandible, the ramp let down with F, the lit slot.
  const onPorch = await evalIn((id) => window.herdrWorld.voyage.drop(id, 'porch'), SHIP);
  if (!onPorch) throw new Error('Cannot board on the porch for the ramp capture');
  await until(page, (r) => r.where === 'porch', 60000);
  await wait(1200);
  await walkTo(page, [-5, 0, 6.4], { label: 'under the mandible' });
  await look([-5, 2.6, 0.6]);
  await take('00b-belly', 1200);
  await key(page, 'KeyF');
  await until(page, (r) => r.ajar >= 1, 10000);
  await walkTo(page, [-5, 0, 6.4], { label: 'boarding view' });
  await look([-5, 1.2, 0.0]);
  await take('00-boarding', 1500);

  // Every area of the plan, one wide view each, standing where the owner would.
  const AREAS = [
    ['01-ramp', [-5, -0.23, 1.2], [-5, 1.0, -0.2]],
    ['02-hold', [-2.4, 0, 0.9], [1.0, 1.1, -1.6]],
    ['03-arms', [-4.0, 0, -0.4], [-8.5, 1.2, -0.4]],
    ['04-storage', [-3.0, 0, 1.6], [-3.5, 1.0, 2.4]],
    ['04-storage-hatch', [-1.9, 0, 1.08], [-3.3, 1.2, 2.05]],
    ['05-corridor', [1.0, 0, 3.0], [0.6, 1.4, 6.2]],
    ['06-comms', [-1.28, 0, 5.30], [-1.44, 1.30, 3.84]],
    ['07-cockpit', [0, 0, 7.3], [0, 1.0, 10.6]],
    ['08-port-dorm', [7.2, 0, 1.0], [8.8, 1.0, 3.6]],
    ['09-starboard-dorm', [-7.2, 0, 1.0], [-8.8, 1.0, 3.6]],
    ['10-med-bay', [2.0, 0, -4.2], [4.3, 0.9, -2.0]],
    ['11-aft-corridor', [0, 0, -3.9], [0, 1.2, -7.4]],
    ['12-turret', [0.2, 2.7, -5.45], [0, 4.22, -1.0]],
    ['13-cargo', [5.8, 0, -5.0], [5.7, 1.0, -8.3]],
    ['14-garage', [-4.8, 0, -5.35], [-6.8, 0.45, -5.1]],
    ['15-engine', [0, 0, -7.95], [0, 1.15, -10.5]],
  ];
  if (!await stand('ramp', 0)) throw new Error('Cannot stand in the boarding ramp');
  await until(page, (r) => r.where === 'room', 60000);
  await wait(1500);
  for (const [name, at, to] of AREAS) {
    await park();
    if (!await stand(at, 0)) throw new Error(`Cannot stand at ${at} for ${name}`);
    await wait(1200);
    await look(to);
    await wait(500);
    await closePanel(page);
    await look(to);                                                                  // the head drifts up while it waits: turned again just before the picture
    await take(name, 0);
  }
  await stand([-4.0, 0, -0.4], P);
  await look([-5, 1.0, 0.8]);
  await wait(600);

  // The seat, and the flight.
  await stand([1.05, 0, 9.15], P);
  await press('cockpit-pilot');
  await until(page, (r) => !!r.sitting, 8000);
  await wait(1500);
  await take('09-helm-seat');
  await key(page, 'KeyT');
  await until(page, (r) => r.phase === 'lift', 20000);
  await page.waitForFunction(() => window.herdrWorld.voyage.report().watch === 'jump', null, { timeout: 120000, polling: 20 });
  await page.waitForFunction(() => {
    const { voyage } = window.herdrWorld;
    return voyage.drive().phase === 'jump' && !voyage.report().watch;
  }, null, { timeout: 60000, polling: 20 });
  await take('10-jump', 0);
  await until(page, (r) => r.phase === 'orbit', 120000);
  await wait(2500);
  await take('11-orbit');
  await press('cockpit-navmap');
  await until(page, (r) => r.phase === 'docked', 150000);
  await wait(2000);
  await closePanel(page);
  await key(page, 'Escape');
  await until(page, (r) => !r.sitting, 5000);

  await countDraws(page);
  if (!await stand([0, 0, 7.3], P)) throw new Error('Cannot stand at the cockpit entrance');
  await park();
  await look([0, 1.0, 10.6]);
  const cockpit = await measure(SHIP, 'cockpit');
  if (!await stand([-2.4, 0, 0.9], 0)) throw new Error('Cannot stand at the main hold entrance');
  await look([1.0, 1.1, -1.6]);
  const hold = await measure(SHIP, 'hold');
  if (!await stand([0.2, 2.7, -5.45], P)) throw new Error('Cannot stand in the turret for the benchmark');
  await look([0, 4.25, -1.0]);
  const turret = await measure(SHIP, 'turret');

  // Give this page a Falcon berth even if the bridge only has spaces for other ships.
  await berth(page, 'falcon');
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'falcon' && s.state === 'docked'), null, { timeout: 120000 });
  await page.click('#enter-go').catch(() => {});
  if (!await evalIn(() => window.herdrWorld.voyage.drop('falcon', 'ring'))) throw new Error('The Falcon corridor could not be boarded');
  const ready = await until(page, (r) => r.ship === 'falcon' && r.zone === 'ring' && r.where === 'room', 60000);
  if (ready.timedOut) throw new Error('The Falcon corridor did not load ' + JSON.stringify(ready));
  if (!await stand(polar(-0.35, 6.4), 0)) throw new Error('Cannot stand in the Falcon ring corridor');
  await look(polar(-1.6, 7.45, 1.4), 0);
  await park();
  await countDraws(page);
  const falcon = await measure('falcon', 'ring');
  console.log('MEDIAN SAMPLES', JSON.stringify({ cockpit, hold, turret, falcon }));
  for (const [zone, result] of Object.entries({ cockpit, hold, turret })) {
    const difference = 100 * (result.fps / falcon.fps - 1);
    const costsMore = result.calls > falcon.calls || result.triangles > falcon.triangles;
    console.log(`COMPARE ${zone}: ${difference.toFixed(1)}% vs Falcon corridor${difference < -10 && costsMore ? ' (rendering cost also higher)' : ''}`);
  }
};
