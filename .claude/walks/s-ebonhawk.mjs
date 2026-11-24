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
import { until, key, closePanel, fps, polar, rep, walkTo } from './common.mjs';
import { berth } from './walk-with-berth.mjs';

const SHIP = 'ebonhawk';
const P = Math.PI;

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

  // Boarding: the porch under the starboard mandible, the ramp let down with F, the lit slot.
  await evalIn((id) => window.herdrWorld.voyage.drop(id), SHIP);
  await until(page, (r) => r.where === 'porch', 150000);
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
    ['01-ramp', [-5, 0, 2.2], [-5, 1.0, -0.2]],
    ['02-hold', [-2.4, 0, 0.9], [1.0, 1.1, -1.6]],
    ['03-arms', [-4.0, 0, -0.4], [-8.5, 1.2, -0.4]],
    ['04-storage', [-3.0, 0, 1.6], [-3.5, 1.0, 2.4]],
    ['05-corridor', [1.0, 0, 3.0], [0.6, 1.4, 6.2]],
    ['06-comms', [-0.8, 0, 5.5], [-1.7, 1.2, 3.5]],
    ['07-cockpit', [0, 0, 7.3], [0, 1.0, 10.6]],
    ['08-port-dorm', [7.2, 0, 1.0], [8.8, 1.0, 3.6]],
    ['09-starboard-dorm', [-7.2, 0, 1.0], [-8.8, 1.0, 3.6]],
    ['10-med-bay', [2.0, 0, -4.2], [4.3, 0.9, -2.0]],
    ['11-aft-corridor', [0, 0, -3.9], [0, 1.2, -7.4]],
    ['12-turret', [0.2, 2.7, -5.45], [0, 3.9, -1.0]],
    ['13-cargo', [4.6, 0, -6.0], [5.8, 0.4, -7.4]],
    ['14-garage', [-4.4, 0, -4.4], [-6.0, 0.7, -6.4]],
    ['15-engine', [0, 0, -6.4], [0, 1.1, -10.5]],
  ];
  await stand([-5, 0, 2.1], 0);
  await until(page, (r) => r.where === 'room', 60000);
  await wait(1500);
  for (const [name, at, to] of AREAS) {
    await park();
    await stand(at, 0);
    await wait(1200);
    await look(to);
    await wait(500);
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
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await wait(1400);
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

  // Every pass drawn in a frame, summed, from here on: renderer.render is wrapped to add up what each call drew.
  await evalIn(() => {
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
  // The frame rate of the cockpit, the largest area (22000 triangles), and of the main hold: from
  // the door looking at the pedestal and windscreen, and across the hold from the starboard arm.
  await stand([0, 0, 7.3], 0);
  await park();
  await wait(1500);
  await look([0, 1.0, 10.6]);
  const across = await fps(page, 'Ebon Hawk: cockpit from its door');
  const acrossWhole = await whole('Ebon Hawk: cockpit from its door');
  await stand([-2.4, 0, 0.9], 0);
  await wait(1500);
  await look([1.0, 1.1, -1.6]);
  const fore = await fps(page, 'Ebon Hawk: main hold from the starboard arm');
  const foreWhole = await whole('Ebon Hawk: main hold from the starboard arm');

  // Out, and into the Falcon's ring corridor where w-falcon.mjs measures it.
  for (let i = 0; i < 6 && (await rep(page)).vmode !== 'base'; i += 1) {
    await key(page, 'Escape');
    await wait(1500);
  }
  console.log('left', JSON.stringify(await rep(page)));
  const dropped = await evalIn(() => window.herdrWorld.voyage.drop('falcon', 'corridor'));
  console.log('falcon', dropped);
  await until(page, (r) => r.where === 'room', 120000);
  await wait(2000);
  await stand(polar(-0.35, 6.4), 0);
  await look(polar(-1.6, 7.45, 1.4), 0);
  await park();
  await wait(1500);
  const falcon = await fps(page, 'Falcon: ring corridor by the well passage');
  const falconWhole = await whole('Falcon: ring corridor by the well passage');
  // The Falcon's own cockpit, looking out of its windows: what a cockpit whose windows show the
  // hangar costs in this rig, the like-for-like bar for the Ebon Hawk's.
  await evalIn(() => window.herdrWorld.voyage.goTo('cockpit'));
  await wait(2500);
  const falconPit = await fps(page, 'Falcon: cockpit looking out');
  const falconPitWhole = await whole('Falcon: cockpit looking out');
  console.log('COCKPITS', JSON.stringify({ ebonhawk: { fps: across.fps, ...acrossWhole }, falcon: { fps: falconPit.fps, ...falconPitWhole } }));
  const pct = (a) => `${(((a.fps - falcon.fps) / falcon.fps) * 100).toFixed(1)}%`;
  console.log(`COMPARE cockpit ${across.fps} fps (${pct(across)}), hold ${fore.fps} fps (${pct(fore)}), Falcon corridor ${falcon.fps} fps`);
  console.log('COUNTS', JSON.stringify({ acrossWhole, foreWhole, falconWhole }));
};
