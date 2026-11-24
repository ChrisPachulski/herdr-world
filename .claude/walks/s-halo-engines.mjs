// Shots of the Halo's engines (world/ships/halo/engines.js) from the camera places of their
// reference frames (refs/halo/board.md: 05, 06, 15, 16, 42, 14, 18, 43), cold on the berth, posed
// burning, and in the real take-off; then the pairs: the reference left, ours right, the same
// height. Copy it into the walk rig beside common.mjs and run it there:
//
//   BERTH=halo PORT=<port> UNCAP=1 node run.mjs "" s-halo-engines.mjs <ours dir>
//
// Cold shots are the hull as it stands on its berth. Posed shots light the engines in this page
// only, by calling engines.js motion on the berthed hull with a drive of our own each frame (the
// burn flat out, or the lift jets as it spools up on the deck); nothing reaches the bridge. The
// take-off shots board, sit, take off with T and hold the ship still a moment once it hangs a few metres
// over its berth, the engines as the real drive has them. Every camera is given in the ship's own
// metres: nose toward +z, port +x. ONLY=15,burn-16 picks shots; PAIRS names the folder the pairs
// go to.
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { until, key, closePanel } from './common.mjs';
import { berth } from './walk-with-berth.mjs';

const SHIP = 'halo';
const HOME = os.homedir();
const REFS = process.env.REFS || path.join(HOME, 'herdr-ships', 'refs', SHIP, 'frames');
const PAIRS = process.env.PAIRS || path.join(HOME, 'herdr-ships', SHIP, 'pairs');
const BURN = { phase: 'jump', flight: 1 };          // flat out, as the drive has it on the way out
const SPOOL = { phase: 'lift', flight: 0.3 };       // the lift jets lit, the ring engines barely

// kind: 'cold' (on the berth), 'posed' (on the berth, lit by `drive`), 'lift' (the real take-off).
const SHOTS = [
  { n: '05', kind: 'cold', file: '05-rear-nozzle-tail-skids.jpg', at: [3.5, 4.0, -12.5], look: [0, 5.3, -6.4], fov: 55, ours: 'the stern close, port quarter' },
  { n: '06', kind: 'cold', file: '06-rear34-tail-skid.jpg', at: [9.5, 3.0, -11.8], look: [0, 5.4, -3.5], fov: 62, ours: 'rear three-quarter, port' },
  { n: '15', kind: 'cold', file: '15-ring-thruster-glow-hardware.jpg', at: [3.75, 3.55, -7.4], look: [3.04, 3.16, -5.35], fov: 40, ours: 'the lower port ring engine, cold' },
  { n: '16', kind: 'cold', file: '16-ring-thrusters-concentric.jpg', at: [0.4, 6.0, -12.3], look: [0, 6.1, -4], fov: 74, ours: 'straight from behind: four ring engines, main engine' },
  { n: 'bell', kind: 'cold', file: '05-rear-nozzle-tail-skids.jpg', at: [0.9, 6.7, -9.6], look: [0, 6.2, -6.6], fov: 45, ours: 'into the bell: flutes, orange-red lip, pipes' },
  { n: 'burn-15', kind: 'posed', drive: BURN, file: '15-ring-thruster-glow-hardware.jpg', at: [3.75, 3.55, -7.4], look: [3.04, 3.16, -5.35], fov: 40, ours: 'the lower port ring engine, firing (posed)' },
  { n: 'burn-16', kind: 'posed', drive: BURN, file: '16-ring-thrusters-concentric.jpg', at: [0.4, 6.0, -12.3], look: [0, 6.1, -4], fov: 74, ours: 'straight from behind, burning (posed)' },
  { n: 'burn-42', kind: 'posed', drive: BURN, file: '42-rocket-burn-flight.jpg', at: [-24, 5.3, -6], look: [0, 5.3, -6], fov: 40, ours: 'side profile starboard, burning (posed)' },
  { n: 'spool-14', kind: 'posed', drive: SPOOL, file: '14-ducted-fans-hover-takeoff.jpg', at: [17, 3.5, 1.5], look: [0, 3.5, -2.5], fov: 45, ours: 'spooling up on the berth: lift jets and deck wash (posed)' },
  { n: '14', kind: 'lift', file: '14-ducted-fans-hover-takeoff.jpg', at: [17, 3.5, 1.5], look: [0, 5.3, 0.5], fov: 45, ours: 'just off its berth in the take-off, port, nose left' },
  { n: '18', kind: 'lift', file: '18-hover-open-seat-frame.jpg', at: [10, 2, 12], look: [0, 5.8, 0], fov: 45, ours: 'over its berth in the take-off, port front, from below' },
  { n: '43', kind: 'lift', file: '43-vertical-flight.jpg', at: [-18, -1, 2], look: [0, 5.3, 0], fov: 45, ours: 'rising off its berth, starboard, from below' },
];

export default async ({ page, wait, shot, press }) => {
  const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
  const list = SHOTS.filter((s) => !only || only.has(s.n));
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
  await page.addStyleTag({ content: '#cockpit, #orbit, #tags, #skip, #link, #compass, #crosshair, #new-space, #control-tip, #panel, #keys { visibility: hidden !important; }' });
  // A camera put in the ship's metres just before each frame is drawn, and the engines lit by a
  // drive of our own when one is set.
  await page.evaluate(async (k) => {
    const w = window.herdrWorld;
    w.__halo = w.sorties.craft(k).craft;
    w.__fov = w.camera.fov;
    w.__engines = await import('/world/ships/halo/engines.js');
    const r = w.renderer;
    const draw = r.render.bind(r);
    const V = w.camera.position.constructor;
    r.render = (scene, cam) => {
      const s = window.__cam;
      if (s && cam === w.camera) {
        const craft = w.__halo;
        craft.updateWorldMatrix(true, false);
        if (window.__drive) w.__engines.motion(performance.now() / 1000, craft.userData.parts, window.__drive);
        cam.position.copy(craft.localToWorld(new V(...s.at)));
        cam.up.set(0, 1, 0);
        cam.lookAt(craft.localToWorld(new V(...s.look)));
        if (cam.fov !== s.fov) {
          cam.fov = s.fov;
          cam.updateProjectionMatrix();
        }
        cam.updateMatrixWorld();
      }
      return draw(scene, cam);
    };
  }, shipKey);
  const setCam = (s, drive = null) => page.evaluate(([c, d]) => { window.__cam = c; window.__drive = d; }, [s, drive]);
  const clearCam = () => page.evaluate(() => {
    const w = window.herdrWorld;
    if (window.__drive) w.__engines.motion(0, w.__halo.userData.parts, { phase: 'docked', flight: 0 });
    window.__cam = null;
    window.__drive = null;
    w.camera.up.set(0, 1, 0);
    w.camera.fov = w.__fov;
    w.camera.updateProjectionMatrix();
  });
  let ours = null;
  const take = async (s) => {
    ours = path.dirname(await shot(s.n));
  };

  // ---- on the berth: cold, then lit by a drive of our own ----
  for (const s of list.filter((f) => f.kind === 'cold' || f.kind === 'posed')) {
    await setCam(s, s.drive ?? null);
    await wait(700);
    await take(s);
    await clearCam();
  }

  // ---- the real take-off, held a moment over the berth ----
  const lift = list.filter((f) => f.kind === 'lift');
  if (lift.length) {
    // Aboard on the porch, put in the tub and the seat worked by its id (the walk w-halo-in.mjs
    // climbs to it).
    await page.evaluate((k) => window.herdrWorld.voyage.board(k), shipKey);
    console.log('board', JSON.stringify(await until(page, (r) => r.where === 'porch', 20000, 50)));
    await page.evaluate(() => window.herdrWorld.voyage.goTo([0.45, 6.80, 1.40], Math.PI / 2));
    console.log('in', JSON.stringify(await until(page, (r) => r.where === 'room', 10000, 50)));
    await press('halo-seat');
    console.log('seated', JSON.stringify(await until(page, (r) => r.sitting === 'halo-seat', 15000, 50)));
    await wait(1500);
    await closePanel(page);
    await wait(500);
    // T takes off, as the owner does from the helm.
    await key(page, 'KeyT');
    console.log('lift', JSON.stringify(await until(page, (r) => r.phase === 'lift', 20000, 100)));
    await page.waitForFunction((k) => {
      const w = window.herdrWorld;
      const s = w.sorties.track(k);
      if (!s || s.state !== 'lifting' || s.at.y - s.home.y < 3.2) return false;
      w.__tick = w.sorties.tick;
      w.sorties.tick = () => {};
      return true;
    }, shipKey, { polling: 'raf', timeout: 30000 });
    for (const s of lift) {
      await setCam(s);
      await wait(500);
      const drive = await page.evaluate(() => {
        const d = window.herdrWorld.voyage.drive();
        return { phase: d.phase, flight: +d.flight.toFixed(2) };
      });
      console.log(`lift ${s.n} drive ${JSON.stringify(drive)}`);
      await take(s);
    }
    await clearCam();
    await page.evaluate(() => {
      const w = window.herdrWorld;
      w.sorties.tick = w.__tick;
    });
  }
  if (ours) pairs(ours, list);
};

// The pairs: the reference frame left, ours right, both 600 px high, each half labelled.
export function pairs(ours, shots = SHOTS) {
  mkdirSync(PAIRS, { recursive: true });
  const fonts = [process.env.FONT, '/System/Library/Fonts/Supplemental/Arial.ttf', '/System/Library/Fonts/Helvetica.ttc', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 'C:\\Windows\\Fonts\\arial.ttf'];
  const font = fonts.find((f) => f && existsSync(f));
  for (const s of shots) {
    const ref = path.join(REFS, s.file);
    const mine = path.join(ours, `${s.n}.png`);
    if (!existsSync(ref) || !existsSync(mine)) {
      console.log(`pair ${s.n}: FAILED, missing ${existsSync(ref) ? mine : ref}`);
      continue;
    }
    const half = (file, label) => ['(', file, '-resize', 'x600', '-background', '#15181C', '-gravity', 'North', '-splice', '0x34', ...(font ? ['-font', font] : []), '-fill', '#F2F4F6', '-pointsize', '19', '-annotate', '+0+7', label, ')'];
    const out = path.join(PAIRS, `engines-${s.n}.jpg`);
    execFileSync('magick', [...half(ref, `reference: ${s.file.replace(/^\d+-|\.jpg$/g, '')}`), ...half(mine, `ours ${s.n}: ${s.ours}`), '+append', '-quality', '88', out]);
    console.log(`pair ${out}`);
  }
}
