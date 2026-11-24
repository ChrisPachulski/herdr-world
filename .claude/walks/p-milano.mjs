// Matched shots of the Milano as it is: for each frame of the reference board
// (refs/milano/board.md), the camera put where it best matches that frame's view of our ship, and a
// pair made of the frame (left) and our shot (right), the same height. Outside, the camera orbits
// the berthed hull at the frame's angle; a frame taken in the open hides the hangar and the other
// ships against the frame's sky, and a frame taken in flight poses the hull as it flies (the wings
// and feathers spread or raised, the thrusters lit, the landing gear up) with the hull's own posed()
// and burn(), in this page only. Inside, the owner is put in each zone in turn (the hatch bay, the
// lounge, the quarters, the cockpit), stands in the area the frame was taken in, and the camera is
// held where the frame's camera stands, looking where it looks; the jump and the cockpit in flight
// are taken after take-off from the helm. Every height inside is read from plan.js.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-milano.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those frames.
//
// The ship's own code is untouched; the camera is held by wrapping the page's render, in this page
// only. The berth is this page's own (w-milano.mjs). Pairs go to PAIRS (default ../pairs beside this
// rig), the frames are read from REFS (default ../../refs/milano).
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rep, until, closePanel } from './common.mjs';
import { docked } from './w-milano.mjs';

const SHIP = 'milano';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const { DECK: D, COCKPIT: Y, ROOF, HELM, LIFT_K, OPEN } = await import(path.join(process.env.LANE, 'world/ships/milano/plan.js'));
const W = 1410;                                                     // the shots' size: the frames' 2.35 to 1
const H = 600;
const DAY = '#B4BCC4';                                              // an overcast daylight sky
const DUSK = '#6A6E78';
const NIGHT = '#20242C';
const RAIN = '#3C4048';

// Outside, in the hull's coordinates (+z the nose, +x port, the deck y = 0; the canopy over z 3.8
// to 10.55, its crown about 7 m up; the wings hinged at x 3.35, 4.1 up). \`sky\` hides the hangar and
// sets the background, for a frame taken in the open; \`fly\` poses the hull as in flight: 'spread'
// flat with the blades fanned wide (plan.js OPEN, as clear of the hangar), 'raised' the high V of
// lifting off (LIFT_K), both with the engines lit and the gear up; \`up\` is the camera's up, for a
// frame where the ship is rolled or seen from straight above; \`note\` is added to our half's label.
const OUTSIDE = [
  { n: '01', eye: [-9, 0.7, 23], look: [0, 4.6, 1], fov: 40, sky: DAY, note: 'on the berth' },
  { n: '02', eye: [-4.4, 6.6, 0.8], look: [0, 4.9, 7.2], fov: 50, sky: DAY },
  { n: '03', eye: [6.4, 3.4, 6.9], look: [2.6, 3.9, 6.8], fov: 50, sky: DAY, note: 'the marking on the port flank' },
  { n: '04', eye: [0, 44, 0.3], look: [0, 3, 0.3], fov: 36, up: [0, 0, -1], sky: '#3C484A', fly: 'spread' },
  { n: '05', eye: [6, 25, -24], look: [0, 3.5, 2], fov: 40, sky: '#9EA2A6', fly: 'spread' },
  { n: '06', eye: [0, -4, 32], look: [0, 4, 0], fov: 34, sky: DUSK, fly: 'spread' },
  { n: '07', eye: [2, -2, 62], look: [0, 4.5, 0], fov: 22, sky: '#7E7666', fly: 'raised' },
  { n: '08', eye: [-3.0, 4.7, 11.8], look: [0, 5.0, 5.5], fov: 55, sky: DUSK },
  { n: '09', eye: [0.5, 5.7, 14.5], look: [0, 4.9, 6.5], fov: 45, sky: NIGHT, note: 'no crew modelled' },
  { n: '10', eye: [-4, -16, 0], look: [0, 3, 0], fov: 50, up: [0, 0, 1], sky: '#38404C', fly: 'spread' },
  { n: '11', eye: [42, 6, 0], look: [0, 4, 0], fov: 30, sky: '#8C9AA6', fly: 'raised' },
  { n: '12', eye: [-7, 1.6, 16], look: [-1, 3.6, 4], fov: 50, sky: RAIN, note: 'on the berth' },
  { n: '13', eye: [-17, 1.7, -2], look: [0, 3.2, -1], fov: 55, sky: '#56614F', note: 'the frame is the wreck; ours whole, for scale' },
  { n: '14', eye: [0, -8, -28], look: [0, 4, 0], fov: 34, sky: RAIN, fly: 'spread' },
  { n: '15', eye: [-30, 1.5, 22], look: [0, 5, 0], fov: 30, sky: '#3A3A46', fly: 'raised' },
  { n: '16', eye: [-12, -2, 84], look: [0, 4, 0], fov: 14, sky: '#1A2430', fly: 'spread', note: 'Knowhere and the debris not shot' },
  { n: '28', eye: [-4.3, 7.4, 4.3], look: [-0.8, 6.0, 6.4], fov: 46, sky: '#6A7480', note: 'on the berth; no crew modelled' },
];

// Inside, in the room's coordinates, which are the hull's (plan.js: scale 1, turn 0), by the zone
// the owner is put in. \`stand\` is where the feet are put (the zone's own when left out), so the
// room's zones are drawn as from there. The cameras are the per-area rigs' (p-milano-ways, -lounge,
// -cockpit), checked against their pairs.
const ZONES = [
  { zone: 'hatch', stand: [-1.2, D, 5.4] },
  { zone: 'lounge', stand: [0, D, 0.5] },
  { zone: 'quarters', stand: [1.3, D, 6.2] },
  { zone: 'cockpit', stand: [0, Y, 6.5] },
];
const INSIDE = [
  // The way aboard: the belly hatch, the bay, the hex door.
  { n: '18', zone: 'hatch', eye: [-1.25, D + 1.55, 5.45], look: [-1.25, D - 0.1, 6.5], fov: 62, note: 'the belly hatch; no crew modelled' },
  { n: '19', zone: 'hatch', stand: [-1.0, D, 5.6], eye: [-0.5, D + 1.9, 5.0], look: [-1.3, ROOF - 0.3, 6.6], fov: 66, note: 'the bay ceiling; the frame is the wreck' },
  { n: '36', zone: 'hatch', stand: [-1.2, D, 6.8], eye: [-0.4, D + 1.55, 7.2], look: [-1.9, D + 1.0, 4.6], fov: 62, note: 'the hex door, from the bay' },
  // The lounge.
  { n: '29', zone: 'lounge', eye: [1.5, D + 1.3, 2.3], look: [2.65, D + 1.2, 3.7], fov: 50, note: 'no crew modelled' },
  { n: '30', zone: 'lounge', eye: [0, D + 1.55, -2.7], look: [0, D + 0.9, 4.0], fov: 60 },
  { n: '31', zone: 'lounge', eye: [0.5, D + 1.75, 3.2], look: [-0.3, D + 0.8, -3.0], fov: 66 },
  { n: '32', zone: 'lounge', eye: [0, D + 1.55, 2.3], look: [0, D + 1.3, -4.6], fov: 66 },
  { n: '33', zone: 'lounge', eye: [0, D + 1.5, -1.2], look: [0, D + 1.4, -4.6], fov: 50 },
  { n: '34', zone: 'lounge', eye: [0.3, D + 1.6, 0.4], look: [-0.9, D + 1.7, 3.35], fov: 55 },
  { n: '35', zone: 'lounge', eye: [0.6, D + 1.6, -0.75], look: [-0.9, D + 1.2, 1.3], fov: 55 },
  // Quill's quarters: the stereo wall and the red wall with its ladder.
  { n: '37', zone: 'quarters', stand: [1.8, D, 7.0], eye: [1.85, D + 1.5, 7.15], look: [1.0, D + 1.2, 8.4], fov: 66, note: 'past the roll chair' },
  { n: '38', zone: 'quarters', stand: [1.3, D, 7.0], eye: [1.2, D + 1.35, 7.55], look: [1.25, D + 1.25, 8.4], fov: 45 },
  { n: '39', zone: 'quarters', eye: [1.75, D + 1.6, 7.6], look: [0.15, D + 1.0, 5.9], fov: 62 },
  // The cockpit, docked.
  { n: '21', zone: 'cockpit', eye: [-0.05, Y + 1.75, 7.35], look: [0, Y + 1.2, 14], fov: 72, note: 'docked, the hangar ahead; no crew modelled' },
  { n: '22', zone: 'cockpit', eye: [0, Y + 1.45, 9.05], look: [0, Y + 0.75, 3.8], fov: 74, note: 'no crew modelled' },
  { n: '23', zone: 'cockpit', eye: [0, Y + 1.08, 8.2], look: [0, Y + 0.98, 9.7], fov: 60 },
  { n: '24', zone: 'cockpit', eye: [0.25, Y + 1.25, 9.0], look: [1.3, Y + 1.05, 7.9], fov: 58, note: 'no pilot modelled' },
  { n: '25', zone: 'cockpit', eye: [0.85, Y + 1.05, 6.95], look: [0.45, Y + 0.9, 4.3], fov: 62, note: 'no crew modelled' },
  { n: '26', zone: 'cockpit', eye: [0.45, Y + 1.15, 7.0], look: [-0.75, Y + 0.85, 4.5], fov: 55, note: 'no crew modelled' },
  { n: '27', zone: 'cockpit', eye: [0, Y + 1.65, 8.3], look: [0.2, Y + 0.2, 4.6], fov: 62 },
];

// In flight, from behind the front seats: the jump, then orbit.
const JUMP = [{ n: '17', eye: [0, Y + 1.5, 7.55], look: [0, Y + 1.2, 14], fov: 70, note: 'our jump through the canopy; the frame is a crash' }];
const ORBIT = [{ n: '20', eye: [0, Y + 1.5, 7.55], look: [0, Y + 1.1, 14], fov: 70, note: 'in orbit; no crew modelled' }];

// Hide every HTML overlay: only the world's canvas is in the picture.
const bare = (page) => page.evaluate(() => {
  const view = document.getElementById('view');
  for (const el of document.body.querySelectorAll('*')) if (el !== view && !el.contains(view)) el.style.visibility = 'hidden';
});

// Hold the camera at a view from now on: put in place before every picture taken with it, after
// everything else in the frame has moved it. `view` is in the drawn scene's coordinates.
const pin = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { camera, renderer, voyage } = w;
  w.pinned = v;
  if (w.camMask === undefined) w.camMask = camera.layers.mask;
  camera.layers.mask = w.camMask;
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const place = () => {
    const p = w.pinned;
    if (!p) return;
    const V = camera.position.constructor;
    camera.position.set(...p.eye);
    camera.up.set(...(p.up ?? [0, 1, 0])).normalize();
    camera.lookAt(new V(...p.look));
    camera.up.set(0, 1, 0);
    if (camera.fov !== p.fov) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
    if (p.only) camera.layers.set(31);                // a frame in the open: only what is on the ship's own layer
    camera.updateMatrixWorld(true);
  };
  const pre = voyage.prerender;
  voyage.prerender = (r) => {
    place();
    return pre(r);
  };
  const render = renderer.render.bind(renderer);
  renderer.render = (scene, cam) => {
    if (cam === camera) place();
    const done = render(scene, cam);
    // A picture asked for is read off the canvas straight after the world is drawn into it.
    if (cam === camera && w.grab) {
      const take = w.grab;
      w.grab = null;
      take(renderer.domElement.toDataURL('image/png'));
    }
    return done;
  };
}, view);

// A view in the hull's coordinates, in the hangar's.
const toWorld = (page, view) => page.evaluate(([id, v]) => {
  const { sorties } = window.herdrWorld;
  const s = sorties.list().find((entry) => entry.id === id && entry.state === 'docked');
  const t = sorties.track(s.key);
  const [hx, hy, hz] = [t.home.x, t.home.y, t.home.z];
  const [fx, fz] = [t.forward.x, t.forward.z];
  const at = ([x, y, z]) => [hx + fz * x + fx * z, hy + y, hz - fx * x + fz * z];
  const dir = ([x, y, z]) => [fz * x + fx * z, y, -fx * x + fz * z];
  return { eye: at(v.eye), look: at(v.look), up: v.up ? dir(v.up) : null, fov: v.fov, key: s.key };
}, [SHIP, view]);

// The berthed hull posed as in flight, or put back as it stands: flat with the blades fanned wide
// (OPEN) or in the high V (LIFT_K), the engines lit, the landing gear up. the hull's own pose() and
// burn() (on its userData.milano) do it; nothing on the berth is kept that way after the shot.
const fly = (page, key, how) => page.evaluate(async ([k, h, cfg]) => {
  const craft = window.herdrWorld.sorties.craft(k)?.craft;
  if (!craft) return null;
  let body = null;
  craft.traverse((o) => { if (!body && o.userData?.milano) body = o; });
  if (!body) return null;
  const spread = h === 'spread' ? cfg.open : h === 'raised' ? cfg.lift : 0;
  body.userData.milano.pose(spread, 0);
  body.userData.milano.burn(h ? 1 : 0);
  let gear = 0;
  craft.traverse((o) => {
    if (o.userData?.gear) {
      o.visible = !h;
      gear += 1;
    }
  });
  return { spread, lit: !!h, gear };
}, [key, how ?? null, { open: OPEN, lift: LIFT_K }]);

// Outside: the other ships hidden, and whatever of the hangar stands between the eye and the hull;
// or, for a frame in the open, everything but the hull itself, against its sky.
const clear = (page, view) => page.evaluate((v) => {
  const { sorties, scene } = window.herdrWorld;
  for (const o of window.milanoHidden ?? []) o.visible = true;
  window.milanoHidden = [];
  if (window.milanoSky === undefined) window.milanoSky = { background: scene.background, fog: scene.fog };
  scene.background = window.milanoSky.background;
  scene.fog = window.milanoSky.fog;
  const craft = sorties.craft(v.key)?.craft;
  if (!craft) return 0;
  craft.updateMatrixWorld(true);
  const own = new Set();
  craft.traverse((o) => own.add(o));
  for (const s of sorties.list()) {
    const made = s.key === v.key ? null : sorties.craft(s.key)?.craft;
    if (made && made.visible) {
      made.visible = false;
      window.milanoHidden.push(made);
    }
  }
  const solid = [];
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
  });
  if (v.sky) {
    for (const o of solid) {
      o.visible = false;
      window.milanoHidden.push(o);
    }
    // The hull and the hangar's lights on a layer of their own, so whatever of the hangar shows
    // itself again each frame (lamps, lanes) is still left out of the picture.
    const mark = (o) => {
      if (o.userData?.ground) {
        if (o.visible) {
          o.visible = false;
          window.milanoHidden.push(o);
        }
        return;
      }
      o.layers.enable(31);
      o.children.forEach(mark);
    };
    mark(craft);
    scene.traverse((o) => {
      if (o.isLight) o.layers.enable(31);
    });
    const tone = craft.children.find((o) => o.material?.color)?.material.color.clone();
    if (tone) scene.background = tone.set(v.sky);
    scene.fog = null;
    return window.milanoHidden.length;
  }
  return window.milanoHidden.length;
}, view);

// Everything hidden for the outside shots shown again, the sky and the camera given back.
const restore = (page) => page.evaluate(() => {
  const { scene } = window.herdrWorld;
  for (const o of window.milanoHidden ?? []) o.visible = true;
  window.milanoHidden = [];
  if (window.milanoSky) {
    scene.background = window.milanoSky.background;
    scene.fog = window.milanoSky.fog;
  }
  window.herdrWorld.pinned = null;
});

// The font for the pairs' labels: FONT, or the first of a few common ones found on this machine.
function font() {
  if (process.env.FONT) return process.env.FONT;
  const roots = ['/System/Library/Fonts/Supplemental', '/usr/share/fonts', path.join(process.env.SystemRoot || 'C:\\Windows', 'Fonts')];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    const found = readdirSync(root, { recursive: true }).map(String).find((f) => /^(Arial Bold|DejaVuSans-Bold|arialbd)\.ttf$/i.test(path.basename(f)));
    if (found) return path.join(root, found);
  }
  return null;
}

// The pair for frame `n`: the frame and our shot, both 600 px high, side by side, each labelled
// over its top.
function pair(n, ours, { missing = null, note = null } = {}) {
  const frames = path.join(REFS, 'frames');
  const ref = readdirSync(frames).find((f) => f.startsWith(`${n}-`));
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${n}.jpg`);
  const face = font();
  const label = (text) => [...(face ? ['-font', face] : []), '-gravity', 'north', '-background', '#111111', '-fill', '#F2F2F2', '-pointsize', '22', '-splice', '0x40', '-annotate', '+0+8', text];
  const name = ref.replace(/\.jpg$/, '');
  const ourText = missing ? `ours ${n}: MISSING ${missing}` : note ? `ours ${n} (${note})` : `ours ${n}`;
  execFileSync('magick', [
    '(', path.join(frames, ref), '-resize', 'x600', ...label(`reference ${name}`), ')',
    '(', ours, '-resize', 'x600', ...label(ourText), ')',
    '-background', '#111111', '+append', '-quality', '88', out,
  ]);
  return out;
}

// A picture of the world as drawn, read off the canvas in the frame it is drawn, so a busy page's
// compositor cannot hold it up; written to <dir>/<n>.png.
async function snap(page, dir, n) {
  const data = await page.evaluate(() => new Promise((done) => {
    window.herdrWorld.grab = done;
    setTimeout(() => done(null), 20000);
  }));
  if (!data) throw new Error(`FAILED: no frame drawn for ${n} in 20 s`);
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${n}.png`);
  writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
  console.log(`shot ${file}`);
  return file;
}

// Only the frames named in ONLY (a comma list of numbers), when it is set.
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const wanted = (list) => list.filter((view) => !ONLY || ONLY.has(view.n));

export default async ({ page, wait, press, evalIn }) => {
  const made = [];
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours'));    // run.mjs's <outdir>
  const keep = (view, file) => made.push([view.n, file, { missing: view.missing ?? null, note: view.note ?? null }]);
  console.log('berthed in this page', JSON.stringify(await docked(page)));
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await page.setViewportSize({ width: W, height: H });
  await wait(1500);

  // Outside, the ramp shut, the hull posed for each frame and put back after it.
  for (const view of wanted(OUTSIDE)) {
    const v = await toWorld(page, view);
    const posed = await fly(page, v.key, view.fly);
    const hidden = await clear(page, { ...v, sky: view.sky ?? null });
    await pin(page, { ...v, only: !!view.sky });
    await bare(page);
    await wait(1400);
    console.log(view.n, 'hid', hidden, 'pose', JSON.stringify(posed));
    keep(view, await snap(page, dir, view.n));
    if (view.fly) await fly(page, v.key, null);
  }
  await restore(page);

  // Aboard: each zone in turn, put there directly, the feet turned the way the camera looks (the
  // room draws the zones beyond the doorways the owner faces, so a doorway behind them shows black).
  const inside = wanted(INSIDE);
  const jump = wanted(JUMP);
  const orbit = wanted(ORBIT);
  const zones = ZONES.filter(({ zone }) => inside.some((view) => view.zone === zone) || (zone === 'cockpit' && (jump.length || orbit.length)));
  for (const { zone, stand } of zones) {
    await pin(page, null);
    const dropped = await page.evaluate(([id, z]) => window.herdrWorld.voyage.drop(id, z), [SHIP, zone]);
    const there = dropped ? await until(page, (r) => r.zone === zone, 60000) : await rep(page);   // aboard already, the feet are put there below
    console.log('dropped', zone, dropped, JSON.stringify(there.zone));
    for (const view of inside.filter((entry) => entry.zone === zone)) {
      await pin(page, null);
      const facing = Math.atan2(-(view.look[0] - view.eye[0]), -(view.look[2] - view.eye[2]));
      const went = await evalIn(([at, yaw]) => window.herdrWorld.voyage.goTo(at, yaw), [view.stand ?? stand, facing]);
      await wait(700);
      await pin(page, { eye: view.eye, look: view.look, fov: view.fov });
      await closePanel(page);
      await bare(page);
      await wait(1200);
      console.log(view.n, 'stood', went, JSON.stringify((await rep(page)).zone));
      keep(view, await snap(page, dir, view.n));
    }
  }

  // In flight: sit at the helm, the throttles, the jump and orbit seen from behind the front seats,
  // then home.
  if (jump.length || orbit.length) {
    await pin(page, null);
    await evalIn(([at]) => window.herdrWorld.voyage.goTo(at, Math.PI), [HELM.stand]);
    await wait(700);
    await press('cockpit-seat');
    await wait(1800);
    await closePanel(page);
    console.log('seated', (await rep(page)).sitting);
    await press('cockpit-launch');
    await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
    for (const view of jump) {
      await pin(page, view);
      await bare(page);
      await wait(1200);
      keep(view, await snap(page, dir, view.n));
    }
    await pin(page, null);
    const up = await until(page, (r) => r.phase === 'orbit', 150000);
    console.log('orbit', up.phase);
    await wait(3000);
    for (const view of orbit) {
      await pin(page, view);
      await bare(page);
      await wait(1200);
      keep(view, await snap(page, dir, view.n));
    }
    await pin(page, null);
    await press('cockpit-home');
    const home = await until(page, (r) => r.phase === 'docked', 150000);
    console.log('home', home.phase);
  }

  // The pairs.
  for (const [n, file, label] of made.sort((a, b) => a[0].localeCompare(b[0]))) console.log('pair', pair(n, file, label));
};
