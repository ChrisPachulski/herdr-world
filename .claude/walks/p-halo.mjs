// Matched shots of the Halo as it is, one for each frame of its reference board
// (refs/halo/board.md), then the pairs: the reference left, ours right, the same height.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-halo.mjs <ours dir>
//
// Outside, the camera stands where the frame's camera stood round the berthed hull, at rest or
// with the ladder out and the canopy up as F leaves them (posed in this page only). Inside, the
// owner boards as F boards them, straight into the seat under the shut canopy (interior.boardingArea
// in halo.js), puts the seat's session window away with Esc, and stands up (Esc again lifts the
// canopy, as w-halo.mjs does); the camera is put where the frame's camera stood (beside the sill,
// over the seat, the canopy up). Then they sit again: the seat views are the real seat, the head
// turned with Q and E and the cursor at an edge. The frames of craft in flight are
// taken off the real take-off, the ship held still a moment while it hangs over its berth,
// and in orbit. Every camera is given in the ship's own metres: nose toward +z, port +x.
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { rep, until, key, board, closePanel } from './common.mjs';
import { berth } from './walk-with-berth.mjs';

const SHIP = 'halo';
const HOME = os.homedir();
const REFS = process.env.REFS || path.join(HOME, 'herdr-ships', 'refs', SHIP, 'frames');
const PAIRS = process.env.PAIRS || path.join(HOME, 'herdr-ships', SHIP, 'pairs');
const { HELM } = await import(path.join(process.env.LANE, 'world/ships/halo/plan.js'));

// kind: 'rest' or 'open' (outside, the hull posed), 'hold' (stood up in the tub, the canopy up,
// the camera put), 'seat' (the seat, head yaw left-positive and
// pitch), 'lift' (over the berth in the take-off), 'orbit'. `ours` names what our shot shows;
// `missing` says what of the frame our ship has nothing of.
const FRAMES = [
  { n: '01', file: '01-front34-above-spine-canopy.jpg', kind: 'rest', at: [13.4, 17, 15.9], look: [0, 4.8, 0], fov: 50, ours: 'front three-quarter from above, port' },
  { n: '02', file: '02-side-profile-landed-skids.jpg', kind: 'rest', at: [-26, 3.6, 1.5], look: [0, 5.0, 1.5], fov: 45, ours: 'side profile, starboard, nose right' },
  { n: '03', file: '03-front34-low-nose-gear.jpg', kind: 'rest', at: [7.5, 1.3, 11], look: [0, 5.0, 1.0], fov: 62, ours: 'front three-quarter low, port, nose leg' },
  { n: '04', file: '04-side-below-hanging.jpg', kind: 'rest', at: [-14, 0.5, 3], look: [0, 6.5, 0.5], fov: 60, ours: 'starboard from below' },
  { n: '05', file: '05-rear-nozzle-tail-skids.jpg', kind: 'rest', at: [3.5, 4.0, -12.5], look: [0, 5.3, -6.4], fov: 55, ours: 'the stern close, port quarter' },
  { n: '06', file: '06-rear34-tail-skid.jpg', kind: 'rest', at: [12, 3.0, -16], look: [0, 5.0, -2.5], fov: 55, ours: 'rear three-quarter, port' },
  { n: '07', file: '07-head-on-ladder-canopy-open.jpg', kind: 'open', at: [-1.2, 3.8, 15], look: [0, 6.2, 1.5], fov: 42, ours: 'head-on, ladder down (image left), canopy up' },
  { n: '08', file: '08-underside-nose.jpg', kind: 'rest', at: [1.6, 2.3, 4.5], look: [0, 5.2, 8.6], fov: 62, ours: 'under the nose, looking up' },
  { n: '09', file: '09-annular-wing-ring-legs.jpg', kind: 'rest', at: [-10, 1.0, -14], look: [0, 5.6, -3.4], fov: 55, ours: 'the ring from low behind, starboard', missing: 'legs on the ring' },
  { n: '10', file: '10-ring-wing-planform-above.jpg', kind: 'rest', at: [0, 32, -0.6], look: [0, 5.3, 0], fov: 55, ours: 'straight down from above, nose up' },
  { n: '11', file: '11-ring-wing-front34.jpg', kind: 'rest', at: [-14, 3.4, 9], look: [0, 5.3, -2.0], fov: 55, ours: 'front three-quarter, starboard' },
  { n: '12', file: '12-four-ducted-rings-flight.jpg', kind: 'orbit', at: [14, 9, 15], look: [0, 5.3, -1], fov: 45, ours: 'in orbit, front three-quarter above, port' },
  { n: '13', file: '13-duct-ring-vanes-close.jpg', kind: 'rest', at: [-9.5, 2.3, 3.5], look: [-1.0, 6.2, -3.4], fov: 58, ours: 'the ring close, starboard front', missing: 'vanes behind the ring' },
  { n: '14', file: '14-ducted-fans-hover-takeoff.jpg', kind: 'lift', at: [17, 3.5, 1.5], look: [0, 5.3, 0.5], fov: 45, ours: 'just off its berth in the take-off, port, nose left' },
  { n: '15', file: '15-ring-thruster-glow-hardware.jpg', kind: 'rest', at: [2.2, 4.4, -11.5], look: [0, 5.3, -7.2], fov: 42, ours: 'the main engine from behind, close' },
  { n: '16', file: '16-ring-thrusters-concentric.jpg', kind: 'rest', at: [0, 5.3, -19], look: [0, 5.3, -4], fov: 50, ours: 'straight from behind: ring, four engines, main engine' },
  { n: '17', file: '17-landed-legs-engine-run.jpg', kind: 'open', at: [-13, 2.3, 9], look: [0, 4.2, -1], fov: 55, ours: 'landed, ladder down, front three-quarter starboard' },
  { n: '18', file: '18-hover-open-seat-frame.jpg', kind: 'lift', at: [10, 2, 12], look: [0, 5.8, 0], fov: 45, ours: 'hanging over its berth in the take-off, port front, from below' },
  { n: '19', file: '19-landed-legs-footpads.jpg', kind: 'rest', at: [9, 1.4, 13], look: [0, 4.3, -1], fov: 55, ours: 'landed, front three-quarter low, port' },
  { n: '20', file: '20-ladder-on-leg.jpg', kind: 'open', at: [-3.6, 1.6, 4.2], look: [-0.8, 3.4, 1.45], fov: 60, ours: 'the ladder down, close' },
  { n: '21', file: '21-canopy-open-rear-hinge.jpg', kind: 'open', at: [7, 2.3, 9], look: [0, 6.2, 1.4], fov: 55, ours: 'canopy up on its back hinge, port, nose left' },
  { n: '22', file: '22-canopy-open-colour.jpg', kind: 'open', at: [2.6, 3.8, 8.4], look: [0, 6.3, 1.6], fov: 60, ours: 'canopy up, close by the nose, port' },
  { n: '23', file: '23-ladder-to-cockpit.jpg', kind: 'open', at: [-12, 2.6, 2.5], look: [0, 5.6, 1.5], fov: 50, ours: 'canopy up and ladder at the cockpit, starboard' },
  { n: '24', file: '24-climb-in-over-sill.jpg', kind: 'hold', at: [1.7, 7.7, 1.9], look: [0.3, 6.6, 1.3], fov: 58, ours: 'over the sill step into the cockpit, canopy up' },
  { n: '25', file: '25-integral-ladder-out.jpg', kind: 'open', at: [-3.2, 0.6, 5.0], look: [-0.7, 4.2, 1.45], fov: 62, ours: 'the ladder out of the spine, from low' },
  { n: '26', file: '26-integral-ladder-climb.jpg', kind: 'open', at: [-1.9, 2.3, 3.0], look: [-0.78, 3.6, 1.45], fov: 55, ours: 'the ladder rails and rungs, close' },
  { n: '27', file: '27-stepladder-into-cockpit.jpg', kind: 'open', at: [-3.4, 2.3, 5.4], look: [-0.4, 5.5, 2.6], fov: 60, ours: 'ladder against the spine, canopy up' },
  { n: '28', file: '28-over-sill-into-seat.jpg', kind: 'hold', at: [-1.45, 7.0, 1.7], look: [0.3, 6.3, 1.0], fov: 60, ours: 'beside the sill: the canopy up, the seat in the tub' },
  { n: '29', file: '29-canopy-outside-close.jpg', kind: 'rest', at: [1.2, 10.5, 8.5], look: [0, 6.0, 1.8], fov: 42, ours: 'canopy shut, from above and ahead' },
  { n: '30', file: '30-panel-wide.jpg', kind: 'seat', yaw: 0, pitch: -0.3, ours: 'from the seat: panel and consoles' },
  { n: '31', file: '31-panel-seat-sticks.jpg', kind: 'hold', at: [0.9, 7.05, 0.75], look: [-0.15, 5.95, 2.1], fov: 65, ours: 'over the port sill: panel, stick, seat' },
  { n: '32', file: '32-consoles-seat-side.jpg', kind: 'hold', at: [-0.8, 7.2, 1.25], look: [0.1, 5.85, 1.5], fov: 65, ours: 'down into the tub from the starboard sill' },
  { n: '33', file: '33-pilots-eye-scope.jpg', kind: 'seat', yaw: 0, pitch: 0.05, ours: 'the pilot\'s eye' },
  { n: '34', file: '34-cockpit-wide-canopy-bow.jpg', kind: 'hold', at: [0, 7.5, 1.0], look: [0, 5.95, 2.5], fov: 62, ours: 'the cockpit from above and behind' },
  { n: '35', file: '35-cockpit-from-sill.jpg', kind: 'hold', at: [-0.95, 6.85, 0.95], look: [0.15, 6.0, 2.3], fov: 60, ours: 'from the sill, canopy up' },
  { n: '36', file: '36-left-console-throttle.jpg', kind: 'seat', yaw: 0.85, pitch: -0.6, ours: 'from the seat: the left console and throttle' },
  { n: '37', file: '37-right-console.jpg', kind: 'seat', yaw: -0.85, pitch: -0.6, ours: 'from the seat: the right console and side stick' },
  { n: '38', file: '38-panel-centre-stick.jpg', kind: 'seat', yaw: 0, pitch: -0.45, ours: 'from the seat: the panel head-on' },
  { n: '39', file: '39-ejection-seat-handle.jpg', kind: 'hold', at: [0.6, 6.6, 2.0], look: [0, 6.15, 1.07], fov: 70, ours: 'the seat, three-quarter from ahead' },
  { n: '40', file: '40-ejection-seat-front.jpg', kind: 'hold', at: [0, 6.45, 2.05], look: [0, 6.1, 1.07], fov: 72, ours: 'the seat from the front' },
  { n: '41', file: '41-sill-rescue-seat.jpg', kind: 'rest', at: [6.5, 6.4, 1.6], look: [0, 6.0, 1.9], fov: 45, ours: 'the canopy and sill close, port', missing: 'rescue and ejection markings' },
  { n: '42', file: '42-rocket-burn-flight.jpg', kind: 'orbit', at: [-24, 5.3, 0], look: [0, 5.3, 0], fov: 40, ours: 'in orbit, side profile starboard' },
  { n: '43', file: '43-vertical-flight.jpg', kind: 'lift', at: [-18, -1, 2], look: [0, 5.3, 0], fov: 45, ours: 'rising off its berth, starboard, from below' },
  { n: '44', file: '44-underside-flight.jpg', kind: 'orbit', at: [6, -14, 4], look: [0, 5.3, 0], fov: 45, ours: 'in orbit, from below' },
];

export default async ({ page, wait, shot, press }) => {
  const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
  const want = (f) => !only || only.has(f.n);
  // ---- the Halo on a berth, the deck entered ----
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await wait(1500);
  const docked = () => page.evaluate((id) => window.herdrWorld.sorties.list().some((s) => s.id === id && s.state === 'docked'), SHIP);
  if (!(await docked())) {
    await berth(page, SHIP);
    await page.reload({ waitUntil: 'load' });
  }
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  const shipKey = await page.evaluate((id) => window.herdrWorld.sorties.list().find((s) => s.id === id && s.state === 'docked').key, SHIP);
  await page.click('#enter-go').catch(() => {});
  await wait(1000);
  // Nothing but the view in the pictures: the seat card, the orbit card and the deck's labels go.
  await page.addStyleTag({ content: '#cockpit, #orbit, #tags, #skip, #link, #compass, #crosshair, #new-space, #control-tip, #panel, #keys { visibility: hidden !important; }' });
  // A camera put in the ship's metres, applied just before each frame is drawn, so whatever
  // placed the camera this frame (the walker, the scene, the take-off, the orbit) is overruled.
  await page.evaluate((k) => {
    const w = window.herdrWorld;
    w.__halo = w.sorties.craft(k).craft;
    w.__fov = w.camera.fov;
    const r = w.renderer;
    const draw = r.render.bind(r);
    const V = w.camera.position.constructor;
    const Q = w.camera.quaternion.constructor;
    r.render = (scene, cam) => {
      const s = window.__cam;
      if (s && cam === w.camera) {
        const craft = s.orbit ? (() => { let f = null; (w.voyage.scene() ?? scene).traverse((o) => { if (!f && o.userData?.spec?.id === 'halo' && o.userData.hull) f = o; }); return f; })() : w.__halo;
        if (craft) {
          craft.updateWorldMatrix(true, false);
          cam.position.copy(craft.localToWorld(new V(...s.at)));
          cam.up.set(0, 1, 0).applyQuaternion(craft.getWorldQuaternion(new Q()));
          cam.lookAt(craft.localToWorld(new V(...s.look)));
          if (cam.fov !== s.fov) {
            cam.fov = s.fov;
            cam.updateProjectionMatrix();
          }
          cam.updateMatrixWorld();
        }
      }
      return draw(scene, cam);
    };
  }, shipKey);
  const setCam = (s) => page.evaluate((c) => { window.__cam = c; }, s);
  // Walked in, the room is drawn from the owner's own eye: put the feet so the eye stands at `at`
  // (1.7 m over them), turned toward `look`.
  const put = (f) => page.evaluate((c) => {
    const w = window.herdrWorld;
    const feet = w.voyage.drive().feet;
    const [ax, ay, az] = c.at;
    const [lx, ly, lz] = c.look;
    feet.x = ax;
    feet.y = ay - 1.7;
    feet.z = az;
    feet.yaw = Math.atan2(-(lx - ax), -(lz - az));
    feet.pitch = Math.atan2(ly - ay, Math.hypot(lx - ax, lz - az));
    w.camera.fov = c.fov;
    w.camera.updateProjectionMatrix();
  }, f);
  const clearCam = () => page.evaluate(() => {
    const w = window.herdrWorld;
    window.__cam = null;
    w.camera.up.set(0, 1, 0);
    w.camera.fov = w.__fov;
    w.camera.updateProjectionMatrix();
  });
  // The hull posed as F leaves it (1: ladder out, canopy up) or at rest (0).
  const pose = (open) => page.evaluate(async (o) => {
    const spec = (await import('/world/ships/halo.js')).default;
    spec.interior.doors(o, window.herdrWorld.__halo.userData.parts);
  }, open);
  // Stand the deck's own camera at a point of the ship's, looking at another.
  const standAt = (f) => page.evaluate(([k, ff]) => {
    const w = window.herdrWorld;
    const craft = w.__halo;
    const V = w.camera.position.constructor;
    craft.updateWorldMatrix(true, false);
    const at = craft.localToWorld(new V(...ff.at));
    const look = craft.localToWorld(new V(...ff.look));
    w.walker.go(new V(at.x, 0, at.z), look, 0, at.y - 2.3);
    w.camera.fov = ff.fov;
    w.camera.updateProjectionMatrix();
  }, [shipKey, f]);
  // Sitting at the helm brings up the latest session's window over the view (voyage.js onSit),
  // once the seat's session is fetched: it is waited for, then put away with Esc, since T and the
  // head's keys do nothing while it is up.
  const windowUp = () => page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden && getComputedStyle(p).display !== 'none'; });
  const seated = async (label) => {
    const sat = await until(page, (r) => r.sitting === 'halo-seat', 15000);
    if (sat.timedOut) throw new Error(`${label}: not in the helm seat: ${JSON.stringify(sat)}`);
    let up = false;
    for (let i = 0; i < 16 && !(up = await windowUp()); i += 1) await wait(250);
    await closePanel(page);
    console.log(`${label}: in the seat, window ${up ? 'put away' : 'never came up'}, now ${(await windowUp()) ? 'still up' : 'down'}`);
  };
  let ours = null;                                  // the folder the shots go to
  const take = async (f) => {
    ours = path.dirname(await shot(f.n));
  };

  // ---- outside, on the berth ----
  for (const kind of ['rest', 'open']) {
    const list = FRAMES.filter((f) => f.kind === kind && want(f));
    if (!list.length) continue;
    await pose(kind === 'open' ? 1 : 0);
    for (const f of list) {
      await standAt(f);
      await wait(700);
      await take(f);
    }
  }
  await pose(0);
  await page.evaluate(() => {
    const w = window.herdrWorld;
    w.camera.fov = w.__fov;
    w.camera.updateProjectionMatrix();
  });

  // ---- walked in, the canopy up ----
  const holds = FRAMES.filter((f) => f.kind === 'hold' && want(f));
  const seats = FRAMES.filter((f) => f.kind === 'seat' && want(f));
  const flights = FRAMES.filter((f) => (f.kind === 'lift' || f.kind === 'orbit') && want(f));
  if (holds.length || seats.length || flights.length) {
    await board(page, wait, 'halo');
    await seated('boarded');
    // Up from the seat: the canopy lifts and the ladder runs out, and the owner stands in the tub.
    await key(page, 'Escape');
    const rose = await until(page, (r) => !r.sitting && r.ajar >= 0.99, 20000);
    if (rose.timedOut) throw new Error(`did not stand up with the canopy lifted: ${JSON.stringify(rose)}`);
    const stood = rose.feet;
    await wait(900);
    for (const f of holds) {
      await put(f);
      await wait(600);
      await take(f);
    }
    await clearCam();
    // Shot for the areas: a wide view of the cockpit from the sill.
    if (!only || only.has('wide')) {
      await put({ at: [0.55, 7.55, 0.2], look: [0, 6.2, 2.0], fov: 70 });
      await wait(600);
      await shot('wide-cockpit');
      await put({ at: [0.9, 7.9, 3.4], look: [0.1, 6.5, 1.2], fov: 62 });
      await wait(600);
      await shot('wide-tub');
      await clearCam();
    }
    // Back where they stood up, and down into the seat again; the canopy stays up until T shuts it.
    await put({ at: [stood[0], stood[1] + 1.7, stood[2]], look: [0, stood[1], 3], fov: await page.evaluate(() => window.herdrWorld.__fov) });
    await wait(300);
    await press('halo-seat');
    await seated('sat again');
    await wait(500);
  }

  // ---- the seat ----
  // The head's yaw (left positive) and pitch in the ship's frame, read off the camera. Seated in the
  // room the camera stands at the helm's eye in the hull's own coordinates (as put() above uses
  // them), so the turn of the hull on its berth, which differs from berth to berth, is taken off only
  // when the camera is out in the hangar's.
  const head = () => page.evaluate((eye) => {
    const w = window.herdrWorld;
    const Q = w.camera.quaternion.constructor;
    const d = w.camera.getWorldDirection(new w.camera.position.constructor());
    if (w.camera.position.distanceTo(new w.camera.position.constructor(...eye)) > 0.5) d.applyQuaternion(w.__halo.getWorldQuaternion(new Q()).invert());
    return { yaw: Math.atan2(d.x, d.z), pitch: Math.asin(Math.max(-1, Math.min(1, d.y))) };
  }, HELM.eye);
  const steer = async (yaw, pitch) => {
    for (let i = 0; i < 40; i += 1) {
      const h = await head();
      const dy = yaw - h.yaw;
      const dp = pitch - h.pitch;
      if (Math.abs(dy) < 0.04 && Math.abs(dp) < 0.04) return h;
      if (Math.abs(dy) >= 0.04) await key(page, dy > 0 ? 'KeyQ' : 'KeyE', Math.min(400, Math.max(25, (Math.abs(dy) / 1.8) * 1000 * 0.8)));
      if (Math.abs(dp) >= 0.04) {
        await page.mouse.move(640, dp > 0 ? 2 : 798);
        await wait(Math.min(500, Math.max(30, (Math.abs(dp) / 0.85) * 1000 * 0.8)));
        await page.mouse.move(640, 400);
      }
      await wait(120);
    }
    return head();
  };
  if (seats.length || flights.length) {
    const eye = await page.evaluate(() => window.herdrWorld.camera.position.toArray().map((v) => +v.toFixed(2)));
    console.log(`seated: eye ${JSON.stringify(eye)}, head ${JSON.stringify(await head())}, ajar ${(await rep(page)).ajar}`);
  }
  for (const f of seats) {
    const h = await steer(f.yaw, f.pitch);
    console.log(`seat ${f.n} head ${JSON.stringify({ yaw: +h.yaw.toFixed(2), pitch: +h.pitch.toFixed(2) })}`);
    await wait(500);
    await take(f);
  }

  // ---- in flight: over the berth in the take-off, then in orbit ----
  if (flights.length) {
    await steer(0, 0);
    await key(page, 'KeyT');
    const off = await until(page, (r) => r.phase === 'lift', 20000, 100);
    if (off.timedOut) throw new Error(`T did not take off: ${JSON.stringify(off)}`);
    const lift = flights.filter((f) => f.kind === 'lift');
    if (lift.length) {
      // Hold the ship still a moment once it hangs a few metres over its berth.
      await page.waitForFunction((k) => {
        const w = window.herdrWorld;
        const s = w.sorties.track(k);
        if (!s || s.state !== 'lifting' || s.at.y - s.home.y < 3.2) return false;
        w.__tick = w.sorties.tick;
        w.sorties.tick = () => {};
        return true;
      }, shipKey, { polling: 'raf', timeout: 30000 });
      for (const f of lift) {
        await setCam(f);
        await wait(500);
        await take(f);
      }
      await clearCam();
      await page.evaluate(() => {
        const w = window.herdrWorld;
        w.sorties.tick = w.__tick;
      });
    }
    const orbit = flights.filter((f) => f.kind === 'orbit');
    if (orbit.length) {
      await until(page, (r) => r.phase === 'orbit', 120000, 200);
      await wait(2000);
      await closePanel(page);
      // From inside, orbit is seen through the canopy: V looks out, where the ship is drawn in the
      // system and the camera can be put round it; V again looks back in.
      await key(page, 'KeyV');
      const out = await until(page, (r) => r.view === 'outside', 10000);
      if (out.timedOut) throw new Error(`V did not look out in orbit: ${JSON.stringify(out)}`);
      await wait(1000);
      for (const f of orbit) {
        await setCam({ ...f, orbit: true });
        await wait(600);
        await take(f);
      }
      await clearCam();
      await key(page, 'KeyV');
      await until(page, (r) => r.view === 'inside', 10000);
      await press('halo-home');
      await until(page, (r) => r.phase === 'docked', 120000, 200);
    }
  }

  if (ours) pairs(ours, FRAMES.filter(want));
};

// The pairs: the reference frame left, ours right, both 600 px high, each half labelled. The
// label font is the first of a few system fonts found (FONT overrides); magick has no default.
export function pairs(ours, frames = FRAMES) {
  mkdirSync(PAIRS, { recursive: true });
  const fonts = [process.env.FONT, '/System/Library/Fonts/Supplemental/Arial.ttf', '/System/Library/Fonts/Helvetica.ttc', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 'C:\\Windows\\Fonts\\arial.ttf'];
  const font = fonts.find((f) => f && existsSync(f));
  for (const f of frames) {
    const ref = path.join(REFS, f.file);
    const mine = path.join(ours, `${f.n}.png`);
    if (!existsSync(ref) || !existsSync(mine)) {
      console.log(`pair ${f.n}: FAILED, missing ${existsSync(ref) ? mine : ref}`);
      continue;
    }
    const half = (file, label) => ['(', file, '-resize', 'x600', '-background', '#15181C', '-gravity', 'North', '-splice', '0x34', ...(font ? ['-font', font] : []), '-fill', '#F2F4F6', '-pointsize', '19', '-annotate', '+0+7', label, ')'];
    const right = `ours ${f.n}${f.missing ? ` (missing: ${f.missing})` : ''}: ${f.ours}`;
    const out = path.join(PAIRS, `${f.n}.jpg`);
    execFileSync('magick', [...half(ref, `reference ${f.n}: ${f.file.replace(/^\d+-|\.jpg$/g, '')}`), ...half(mine, right), '+append', '-quality', '88', out]);
    console.log(`pair ${out}`);
  }
}

// Run on its own, it only builds the pairs from shots already taken:
//   node p-halo.mjs pairs <ours dir>
if (process.argv[1] && path.basename(process.argv[1]) === 'p-halo.mjs' && process.argv[2] === 'pairs') pairs(path.resolve(process.argv[3] || path.join(HOME, 'herdr-ships', SHIP, 'ours')));
