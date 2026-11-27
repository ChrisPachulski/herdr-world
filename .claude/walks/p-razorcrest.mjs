// Matched shots of the Razor Crest: one picture of our ship for each frame of the reference board
// (refs/razorcrest/board.md), the camera put where it best matches that frame's view. Outside, the
// berthed hull is shot from the frame's angle and framing (the ramp and the side hatch down or up
// as the frame has them); inside, the owner boards and each frame's camera is set in the room where
// the frame's camera stands, looking where it looks; the jump is shot from the helm seat. Then each
// pair is built: the reference frame left, ours right, both 600 px high, each half labelled.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-razorcrest.mjs <shots dir>   (OUT=<dir> for ours/<NN>.png)
//   ONLY=01,02,25 ...                                                    only those frames
//
// The page is set to each frame's shape (1280 px wide, the frame's height by its aspect). Every
// overlay is hidden while shooting, so only the world is in the picture. A camera given here takes
// over from the walker's for the moment of the shot only: in the hull's metres ('ship', moved with
// the hull: the nose toward +z, port toward +x, the hangar deck at y 0) or the room's ('room': the
// hold's deck at y 0). The Razor Crest is berthed in this page only when no bridge berths it.
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { mkdir, copyFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const rig = path.dirname(process.argv[1]);
const { berth } = await import(pathToFileURL(path.join(rig, 'walk-with-berth.mjs')));

const SHIPS = path.join(os.homedir(), 'herdr-ships');
const OUT = process.env.OUT || path.join(SHIPS, 'razorcrest', 'ours');
const PAIRS = process.env.PAIRS || path.join(SHIPS, 'razorcrest', 'pairs');
const REFS = process.env.REFS || path.join(SHIPS, 'refs', 'razorcrest', 'frames');
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const want = (nn) => !ONLY || ONLY.has(nn);
const W = 1280;

// The frame's pixel size, from its JPEG header.
function sizeOf(file) {
  const b = readFileSync(file);
  for (let i = 2; i < b.length - 9;) {
    if (b[i] !== 0xff) { i += 1; continue; }
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  return [1600, 900];
}

// The hull's nose points toward +z, port is +x and the berth is at y=0.
const orbit = ({ a, d, h, ly, fov, lz = 0 }) => ({
  at: [d * Math.sin(a), h, d * Math.cos(a) + lz],
  look: [0, ly, lz],
  fov,
});

const OUTSIDE = [
  ['01', orbit({ a: 0.91, d: 40, h: 2.1, ly: 4.3, fov: 28, lz: -0.25 }), { port: true }],
  ['02', orbit({ a: 0.56, d: 34, h: 1.5, ly: 4.15, fov: 29, lz: 0.9 }), { fit: 'ice' }],
  ['03', orbit({ a: 0, d: 34, h: 2.3, ly: 4.4, fov: 27 })],
  ['04', orbit({ a: 0.48, d: 31, h: 1.62, ly: 4.2, fov: 29, lz: 1.2 })],
  ['06', orbit({ a: 1.31, d: 21, h: 1.0, ly: 2.6, fov: 36, lz: 2.5 }), { port: true }],
  ['08', orbit({ a: 2.0, d: 30, h: 2.0, ly: 4.25, fov: 33, lz: 0.3 }), { port: true }],
  ['12', { at: [12.8, 1.5, 5.9], look: [2.4, 1.85, 2.54], fov: 30 }, { port: true }],
  ['14', { at: [-6.1, 1.46, -26], look: [0, 4.3, -9.3], fov: 45 }, { stern: true }],
  ['15', { at: [2.65, 1.64, -16.7], look: [0, 2.47, -11.83], fov: 56 }, { stern: true }],
  ['16', { at: [1.51, 0.67, -16.5], look: [0, 2.33, -11.65], fov: 48 }, { stern: true }],
  ['17', orbit({ a: 2.66, d: 26, h: 1.4, ly: 4.15, fov: 39, lz: -3.7 }), { stern: true }],
  ['18', { at: [0.7, 1.45, -18], look: [0, 1.13, -12.7], fov: 39 }, { stern: true, steam: true }],
  ['24', { at: [3.75, 6.03, 13.6], look: [0.43, 5.32, 9.12], fov: 41 }],
  ['43', orbit({ a: 0.12, d: 34, h: 1.18, ly: 4.3, fov: 27 })],
];

const FLIGHT = [
  ['05', { at: [-56, 10.3, 3.2], look: [0, 4, -0.8], fov: 24 }, { stage: 'outbound', t: 3, sky: '#070A10' }],
  ['07', { at: [5.48, 137, 8.27], look: [0, 3.7, -0.7], up: [-1, 0, 0], fov: 9.9 }, { stage: 'outbound', t: 3, sky: '#A6B5C0' }],
  ['09', orbit({ a: 0.95, d: 35, h: -3.5, ly: 4.1, fov: 31 }), { stage: 'lifting', t: 0.83, sky: '#808A93' }],
  ['10', orbit({ a: -0.81, d: 32, h: -3.4, ly: 4.1, fov: 32 }), { stage: 'landing', t: 2.13, sky: '#7A8797' }],
  ['11', { at: [18, 6.0, 16], look: [0, 4.38, 0], fov: 38 }, { stage: 'outbound', t: 3.15, sky: '#080B11' }],
  ['13', { at: [11, -7.8, -16], look: [0, 2.7, -4.5], fov: 58 }, { stage: 'landing', t: 2.1, sky: '#99B4C9', fit: 'repaired' }],
  ['19', { at: [-8.8, -3.0, 8.8], look: [0, 1.3, 0.9], fov: 64 }, { stage: 'lifting', t: 0.86, sky: '#81909A', fit: 'ice' }],
  ['20', { at: [-20, -25, 17], look: [0, 3.6, 1.1], up: [-0.4, 0.2, 1], fov: 39 }, { stage: 'outbound', t: 3.2, sky: '#979C9F' }],
  ['21', { at: [29, 8.9, -78], look: [0, 4.3, 0], up: [0.23, 1, 0], fov: 21 }, { stage: 'outbound', t: 4, sky: '#080B11' }],
  ['22', { at: [-5.4, 5.75, -64], look: [0, 4.4, 0], up: [-0.16, 1, 0], fov: 26 }, { stage: 'outbound', t: 4, sky: '#080B11' }],
  ['23', { at: [7.68, 2.62, -15.6], look: [4.28, 6.65, -5.75], fov: 45 }, { stage: 'outbound', t: 4, sky: '#829AAE' }],
  ['31', { at: [0, -53, 0], look: [0, 2.6, 0], up: [1, 0, 0], fov: 28 }, { stage: 'outbound', t: 3, sky: '#8A9BA9' }],
];

// Frame 45 crops the Crest off the left edge. Frame 10 supplies the full descent.
const NOTES = { '06': 'port entry placement on the intact hull' };

// The room (plan.js), in metres: the hold's deck at y 0, the stern doorway at z -10.6, the hold from
// there to z 1.6 (1.5 m either side, 2.5 m high), the alcove to 5.2, the corridor to 8.05, the
// cockpit's deck at 2.25 over it; the locker and the nets on the starboard wall (-x), the slabs,
// chamber and shelves on the port (+x), the berth along the starboard of the alcove.
const HOLD = [
  ['35', { at: [0.03, 1.7, -0.87], look: [0, 1.22, 3.66], fov: 47 }],
  ['36', { at: [0.52, 1.66, -5.2], look: [-0.06, 1.23, 2.4], fov: 51 }],
  ['37', { at: [-0.05, 1.7, -5.78], look: [0, 1.15, -10.6], fov: 55, ramp: true }],
  ['38', { at: [0.17, 1.42, -2.83], look: [-1.68, 1.28, -3.18], fov: 49, press: 'hold-locker', settle: 1500 }],
  ['39', { at: [0.36, 1.60, 0.28], look: [-1.33, 1.23, -0.13], fov: 55 }],
  ['40', { at: [-0.19, 1.47, -3.55], look: [1.87, 1.18, -3.1], fov: 47, press: 'hold-carbonite', freeze: 0.36 }],
  ['41', { at: [0.6, 1.91, -7.38], look: [1.24, 1.60, -7.65], fov: 44 }],
  ['44', { at: [-0.06, 1.7, -0.25], look: [0.03, 1.14, 3.82], fov: 48 }],
];
const CORRIDOR = [
  ['42', { at: [-0.3, 1.62, 5.85], look: [0.21, 1.54, 7.84], fov: 53 }],
];
const BEHIND = { at: [0.56, 3.64, 7.65], look: [0.15, 3.58, 12.1], fov: 60 };
const COCKPIT = [
  ['25', { at: [0.04, 3.69, 10.06], look: [0, 3.44, 7.3], fov: 64 }],
  ['26', BEHIND],
  ['27', { at: [0.3, 3.64, 7.93], look: [0.02, 3.51, 9.46], fov: 49 }],
  ['28', { at: [0.06, 3.55, 10.28], look: [-0.14, 3.25, 8.43], fov: 57 }],
  ['29', { at: [-0.41, 3.17, 9.14], look: [-0.626, 2.965, 9.61], fov: 32 }],
  ['30', { at: [-0.02, 3.43, 9.14], look: [-0.25, 3.08, 9.95], fov: 38 }],
  ['32', { at: [-0.72, 3.51, 8.35], look: [-0.36, 3.13, 10.01], fov: 53 }],
];
const JUMP = [
  ['33', { ...BEHIND, at: [0.34, 3.62, 7.45], look: [0.04, 3.62, 12.1], fov: 61 }],
  ['34', COCKPIT.find(([n]) => n === '30')[1]],
];

export default async ({ page, wait, shot, press, evalIn }) => {
  await mkdir(OUT, { recursive: true });
  const taken = [];
  const refs = readdirSync(REFS).filter((f) => /^\d\d-.*\.jpg$/.test(f)).sort();
  const shape = Object.fromEntries(refs.map((f) => [f.slice(0, 2), sizeOf(path.join(REFS, f))]));
  const snap = async (nn, study = '') => {
    const [w, h] = shape[nn] ?? [1600, 900];
    await page.setViewportSize({ width: W, height: Math.round((W * h) / w) });
    await wait(380);
    const name = study ? `${nn}-${study}` : nn;
    const file = await shot(`p${name}`);
    await copyFile(file, path.join(OUT, `${name}.png`));
    if (!study) taken.push(nn);
  };

  // A berth for this page only, unless a bridge has one.
  await berth(page, 'razorcrest');
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'razorcrest' && s.state === 'docked'), null, { timeout: 120000 });
  await page.click('#enter-go', { timeout: 1400 }).catch(() => {});
  await page.addStyleTag({ content: 'body * { visibility: hidden !important; } #view { visibility: visible !important; }' });

  // The camera for a shot, applied just before the frame is drawn.
  await evalIn(() => {
    const world = window.herdrWorld;
    const s = world.sorties.list().find((e) => e.id === 'razorcrest' && e.state === 'docked');
    window.__craft = world.sorties.craft(s.key).craft;
    window.__key = s.key;
    window.__shot = null;
    const cam = world.camera;
    const upAtRest = cam.up.clone();
    const apply = () => {
      const want = window.__shot;
      if (!want) { cam.up.copy(upAtRest); return; }
      const at = cam.position.clone().set(...want.at);
      const look = cam.position.clone().set(...want.look);
      if (want.space === 'ship') {
        window.__craft.updateWorldMatrix(true, false);
        window.__craft.localToWorld(at);
        window.__craft.localToWorld(look);
      }
      cam.position.copy(at);
      cam.up.set(...(want.up ?? [0, 1, 0]));
      if (want.up && want.space === 'ship') {
        const up = cam.position.clone().set(...want.up).transformDirection(window.__craft.matrixWorld);
        cam.up.copy(up);
      }
      cam.lookAt(look);
      if (want.fov && cam.fov !== want.fov) {
        cam.fov = want.fov;
        cam.updateProjectionMatrix();
      }
      cam.aspect = window.innerWidth / window.innerHeight;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
    };
    const tick = world.sorties.tick.bind(world.sorties);
    window.__sortieTick = tick;
    world.sorties.tick = (dt, t) => { if (!window.__flightShot) tick(dt, t); };
    window.__restoreSky = () => {
      const sky = window.__sky;
      if (!sky) return;
      for (const object of sky.items) object.visible = true;
      world.scene.remove(sky.keyLight, sky.keyLight.target, sky.fill);
      world.scene.background = sky.background;
      world.scene.fog = sky.fog;
      window.__sky = null;
    };
    const pre = world.voyage.prerender;
    world.voyage.prerender = (r) => {
      apply();
      return pre.call(world.voyage, r);
    };
    const render = world.renderer.render.bind(world.renderer);
    world.renderer.render = (scene, camera) => {
      if (window.__shot && camera === cam) apply();
      return render(scene, camera);
    };
  });
  const aim = (s) => evalIn((x) => { window.__shot = x; }, s);
  const free = () => evalIn(() => { window.__shot = null; });

  // What stands round the berth and is not the ship is hidden while the hull is shot: the berth's
  // sign and whatever hangs over it, beside the hull under the same anchor, and the roaming
  // droids, each a group carrying its soft shadow disc.
  const clutter = (hide) => evalIn((h) => {
    const world = window.herdrWorld;
    const craft = window.__craft;
    const out = [];
    const here = craft.getWorldPosition(craft.position.clone());
    const near = (o) => o.getWorldPosition(o.position.clone()).distanceTo(here) < 15;
    if (craft.parent && craft.parent !== world.scene) for (const o of craft.parent.children) if (o !== craft && !o.isLight && near(o)) out.push(o);
    for (const o of world.scene.children) {
      if (o.children.some((c) => c.isMesh && c.geometry?.type === 'CircleGeometry' && Math.abs((c.material?.opacity ?? 1) - 0.34) < 0.01)) out.push(o);
    }
    const holds = new Set();
    for (let p = craft; p; p = p.parent) holds.add(p);
    const mine = (o) => { for (let p = o; p; p = p.parent) if (p === craft) return true; return false; };
    const boards = [];
    world.scene.traverse((o) => {
      if (!(o.isMesh || o.isSprite) || mine(o) || !o.material?.map?.image) return;
      const image = o.material.map.image;
      if (!(image.getContext || image instanceof ImageBitmap)) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      if (o.geometry.boundingSphere.radius * Math.max(...o.getWorldScale(o.scale.clone()).toArray()) > 9) return;
      if (o.getWorldPosition(o.position.clone()).distanceTo(here) < 24) boards.push(o);
    });
    for (const o of boards) {
      let p = o;
      while (p.parent && p.parent !== world.scene && !holds.has(p.parent)) p = p.parent;
      if (!out.includes(p)) out.push(p);
      const at = p.getWorldPosition(p.position.clone());
      for (const q of p.parent?.children ?? []) {
        if (q === p || holds.has(q) || mine(q) || q.isLight || out.includes(q)) continue;
        if (q.getWorldPosition(q.position.clone()).distanceTo(at) > 4) continue;
        let size = 0;
        q.traverse((m) => {
          if (!m.geometry) return;
          if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
          size = Math.max(size, m.geometry.boundingSphere.radius * Math.max(...m.getWorldScale(m.scale.clone()).toArray()));
        });
        if (size < 2.5) out.push(q);
      }
    }
    for (const o of out) {
      if (h) { o.userData.shotWas ??= o.visible; o.visible = false; } else if (o.userData.shotWas !== undefined) { o.visible = o.userData.shotWas; delete o.userData.shotWas; }
    }
    return out.length;
  }, hide);

  const report = (test, arg) => page.waitForFunction(test, arg, { timeout: 120000 });
  const awaitRamp = (open) => report((want) => (window.herdrWorld.voyage.drive().ajar >= 0.995) === want &&
    (want || window.herdrWorld.voyage.drive().ajar <= 0.005), open);

  const enter = async (area, at = null, facing = null) => {
    const ok = await evalIn(([zone, feet, yaw]) => window.herdrWorld.voyage.drop(window.__key, zone, feet, yaw), [area, at, facing]);
    if (!ok) throw new Error(`FAILED: could not board for ${area}`);
    await report((where) => window.herdrWorld.voyage.report().cabin?.where === where, area === 'porch' ? 'porch' : 'room');
    await evalIn(() => {
      const drive = window.herdrWorld.voyage.drive();
      Object.defineProperty(drive, 'cloister', { get: () => false, set: () => {}, configurable: true });
    });
  };
  const leave = async () => {
    for (let i = 0; i < 3; i += 1) {
      if (await evalIn(() => window.herdrWorld.voyage.report().mode === 'base')) break;
      await page.keyboard.press('Escape');
      await wait(520);
    }
    await report(() => window.herdrWorld.voyage.report().mode === 'base');
  };
  const frame = async (n, view, space, study = '') => {
    if (view) await aim({ ...view, space });
    try { await snap(n, study); }
    finally { await free(); }
  };
  const go = async (at, facing) => {
    const ok = await evalIn(([feet, yaw]) => window.herdrWorld.voyage.goTo(feet, yaw), [at, facing]);
    if (!ok) throw new Error(`FAILED: invalid floor point ${at}`);
  };

  if ([...HOLD, ...CORRIDOR].some(([n]) => want(n))) {
    await enter('hold');
    for (const [n, view] of HOLD) {
      if (!want(n)) continue;
      if (view.ramp) {
        await go([0, 0, -6.15], 0);
        await press('ramp-control');
        await awaitRamp(true);
      }
      if (view.press) await press(view.press);
      if (view.freeze) {
        await report((p) => window.herdrWorld.voyage.scene().getObjectByName('razorcrest-carbonite')?.userData.freeze.at >= p, view.freeze);
      } else if (view.settle) await wait(view.settle);
      await frame(n, view, 'room');
      if (view.ramp) {
        await press('ramp-control');
        await awaitRamp(false);
      }
      if (view.press) await press(view.press);
    }
    for (const [n, view] of CORRIDOR) {
      if (!want(n)) continue;
      await go('corridor', Math.PI);
      await frame(n, view, 'room');
    }
    await leave();
  }

  const jumping = JUMP.some(([n]) => want(n));
  if (COCKPIT.some(([n]) => want(n)) || jumping) {
    await enter('cockpit');
    for (const [n, view] of COCKPIT) if (want(n)) await frame(n, view, 'room');
    for (const [n, seat, study] of [['28', 'passenger', 'front-perch'], ['32', 'seat-starboard', 'starboard-rear']]) {
      if (!want(n)) continue;
      await press(`cockpit-${seat}`);
      await report(() => !!window.herdrWorld.voyage.report().cabin?.sitting);
      await frame(n, null, 'room', study);
      await press(`cockpit-${seat}`);
      await report(() => !window.herdrWorld.voyage.report().cabin?.sitting);
    }
    if (jumping) {
      await press('cockpit-helm');
      await report(() => !!window.herdrWorld.voyage.report().cabin?.sitting);
      await wait(700);
      const pane = await evalIn(() => !document.getElementById('panel')?.hidden);
      if (pane) await page.keyboard.press('Escape');
      await press('cockpit-hyperdrive');
      if (await evalIn(() => window.herdrWorld.voyage.drive().phase === 'docked')) {
        const selected = await evalIn(() => {
          const button = document.querySelector('#cockpit-spaces button.go:not(:disabled)');
          button?.click();
          return !!button;
        });
        if (!selected) throw new Error('FAILED: no flight destination in the photo berth');
      }
      await report(() => window.herdrWorld.voyage.drive().phase === 'jump');
      await wait(1700);
      for (const [n, view] of JUMP) if (want(n)) await frame(n, view, 'room');
      await report(() => window.herdrWorld.voyage.drive().phase === 'orbit');
      await press('cockpit-home');
      await report(() => window.herdrWorld.voyage.drive().phase === 'docked');
    }
    await leave();
  }

  if (OUTSIDE.some(([n]) => want(n))) {
    await enter('porch');
    await awaitRamp(true);
    await press('ramp-control');
    await awaitRamp(false);
    await clutter(true);
    const fit = (name) => evalIn((value) => window.__craft.userData.parts.setFit(value), name);
    try {
      for (const [n, view, options = {}] of OUTSIDE.filter(([, , pose]) => !pose?.stern && !pose?.port)) {
        if (!want(n)) continue;
        await fit(options.fit ?? 'standard');
        await frame(n, view, 'ship');
      }
      const port = OUTSIDE.filter(([n, , pose]) => want(n) && pose?.port);
      if (port.length) {
        await fit('standard');
        await press('alcove-hatch');
        await report(() => window.__craft.userData.parts.hatch.rotation.z < -2.09);
        for (const [n, view] of port) await frame(n, view, 'ship');
        await press('alcove-hatch');
        await report(() => Math.abs(window.__craft.userData.parts.hatch.rotation.z) < 0.003);
      }
      const stern = OUTSIDE.filter(([n, , pose]) => want(n) && pose?.stern);
      if (stern.length) {
        await fit('standard');
        for (const [n, view, options] of stern) {
          if (options.steam || n === stern[0][0]) {
            if (n !== stern[0][0]) {
              await press('ramp-control');
              await awaitRamp(false);
            }
            await press('ramp-control');
            await awaitRamp(true);
          }
          await frame(n, view, 'ship');
        }
      }
    } finally {
      await fit('standard');
      await clutter(false);
      await leave();
    }
  }

  const inFlight = FLIGHT.filter(([n]) => want(n));
  if (inFlight.length) {
    // Step the game's sortie state machine at 60 Hz and park its clock while each picture is drawn.
    const pose = (wanted) => evalIn(async ({ stage, t, fit = 'standard', sky }) => {
      const w = window.herdrWorld;
      const key = window.__key;
      const parts = window.__craft.userData.parts;
      const { sorties, scene } = w;
      const track = () => sorties.track(key);
      const seconds = window.__motionTime ?? 0;
      let count = 0;
      const step = () => window.__sortieTick(1 / 60, seconds + ++count / 60);
      const reach = (state, time = 0) => {
        while (count < 3500) {
          const now = track();
          if (now.state === state && now.t + 1e-5 >= time) return;
          step();
        }
        throw new Error(`FAILED: ${stage} at ${t} s, stopped at ${track().state}`);
      };
      window.__flightShot = true;
      if (track().state !== 'docked') {
        if (['arriving', 'inbound', 'landing'].includes(track().state)) sorties.land(key);
        else {
          sorties.skip(key);
          if (!sorties.recall(key)) throw new Error('FAILED: sortie recall');
          sorties.land(key);
        }
      }
      parts.setFit(fit);
      if (stage !== 'docked') {
        if (!sorties.launch(key, 'Razor Crest')) throw new Error('FAILED: sortie launch');
        if (stage === 'landing') {
          sorties.skip(key);
          if (!sorties.recall(key)) throw new Error('FAILED: sortie recall');
        }
        reach(stage, t);
        if (stage === 'outbound') {
          for (let i = 0; i < 10 && parts.exhaust.core.opacity < 0.85; i += 1) step();
        }
      }
      window.__motionTime = seconds + count / 60;
      if (!sky) window.__restoreSky();
      if (sky && !window.__sky) {
        const { THREE } = await import('/storyboard/rig.js');
        const keyLight = new THREE.DirectionalLight('#F7F3EC', 2.05);
        const fill = new THREE.HemisphereLight('#DBE1E7', '#919498', 0.86);
        window.__sky = { background: scene.background, fog: scene.fog, items: [], keyLight, fill };
        const own = new Set();
        window.__craft.traverse((o) => own.add(o));
        scene.traverse((o) => {
          if (!own.has(o) && o.visible && (o.isMesh || o.isSprite || o.isLine || o.isPoints || o.isLight)) {
            window.__sky.items.push(o);
            o.visible = false;
          }
        });
        scene.add(keyLight, keyLight.target, fill);
        scene.fog = null;
      }
      if (sky) {
        const material = window.__craft.userData.paint.hull;
        scene.background = material.color.clone().set(sky);
        const { keyLight } = window.__sky;
        window.__craft.updateWorldMatrix(true, false);
        window.__craft.localToWorld(keyLight.position.set(18, 25, 14));
        window.__craft.getWorldPosition(keyLight.target.position);
      }
      const current = track();
      return { state: current.state, t: current.t, height: current.at.y - current.home.y,
        gear: parts.legs.map(({ visible, scale }) => visible ? +scale.x.toFixed(3) : 0), rim: parts.exhaust.rim.opacity };
    }, wanted);
    try {
      for (const [n, view, options] of inFlight) {
        console.log('sortie', n, JSON.stringify(await pose(options)));
        await frame(n, view, 'ship');
        if (n === '09') {
          for (const [name, stage, t] of [['folding', 'lifting', 1.84], ['redeploying', 'landing', 1.32]]) {
            console.log('sortie', name, JSON.stringify(await pose({ ...options, stage, t })));
            await frame(n, view, 'ship', name);
          }
          console.log('sortie touchdown', JSON.stringify(await pose({ stage: 'landing', t: 3.16 })));
          await frame(n, orbit({ a: 1.12, d: 31, h: 1.65, ly: 3.35, fov: 32 }), 'ship', 'touchdown');
        }
      }
    } finally {
      await evalIn(() => {
        window.__restoreSky();
        window.__craft.userData.parts.setFit('standard');
        window.__flightShot = false;
      });
    }
  }
  console.log('taken', taken.join(','));

  // The pairs: the reference frame left, ours right, both 600 px high, each half labelled.
  await mkdir(PAIRS, { recursive: true });
  const script = [
    'import sys', 'from PIL import Image, ImageDraw, ImageFont',
    'ref, ours, out, a, b = sys.argv[1:6]',
    'fonts = ["/System/Library/Fonts/Supplemental/Arial.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]',
    'font = None',
    'for f in fonts:',
    '    try:',
    '        font = ImageFont.truetype(f, 24); break',
    '    except OSError: pass',
    'font = font or ImageFont.load_default()',
    'halves = []',
    'for path, text in ((ref, a), (ours, b)):',
    '    im = Image.open(path).convert("RGB")',
    '    im = im.resize((round(im.width * 600 / im.height), 600), Image.LANCZOS)',
    '    d = ImageDraw.Draw(im, "RGBA")',
    '    box = d.textbbox((12, 10), " " + text + " ", font=font)',
    '    d.rectangle((box[0] - 2, box[1] - 4, box[2] + 2, box[3] + 4), fill=(0, 0, 0, 176))',
    '    d.text((12, 10), " " + text + " ", font=font, fill=(255, 255, 255))',
    '    halves.append(im)',
    'sheet = Image.new("RGB", (halves[0].width + halves[1].width, 600), (17, 17, 17))',
    'sheet.paste(halves[0], (0, 0)); sheet.paste(halves[1], (halves[0].width, 0))',
    'sheet.save(out, quality=88)',
  ].join('\n');
  for (const ref of refs) {
    const nn = ref.slice(0, 2);
    if (!want(nn)) continue;
    if (nn === '45') { console.log('Frame 45 crops the Crest. Use 10 for the low descent.'); continue; }
    const ours = path.join(OUT, `${nn}.png`);
    if (!taken.includes(nn) || !existsSync(ours)) {
      console.log(`FAILED: no ${ours}`);
      continue;
    }
    const note = NOTES[nn] ? `ours ${nn} -- ${NOTES[nn]}` : `ours ${nn}`;
    const pair = path.join(PAIRS, `${nn}.jpg`);
    execFileSync('python3', ['-I', '-c', script, path.join(REFS, ref), ours, pair, `reference ${ref.replace(/\.jpg$/, '')}`, note]);
    console.log(`pair ${pair}`);
  }
};
