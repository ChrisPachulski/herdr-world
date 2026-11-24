// Matched shots of the TIE fighter as it is: for each frame of the reference board
// (refs/tie/board.md), the camera put where it best matches that frame's view of our ship, and a
// pair made of the frame (left) and our shot (right), the same height. Outside, the camera orbits
// the berthed hull at the frame's angle; a frame taken in space hides the hangar, the other ships
// and the gantry (ground equipment, which stays on the berth in flight) against the frame's sky,
// and a frame taken in a hangar hides only what of the hangar stands in the line of sight. Inside,
// the owner boards, stands in the area the frame was taken in, and the camera is held where the
// frame's camera stands, looking where it looks; the window views are taken from the seat, docked
// and in orbit, with the targeting computer down and the cannons fired where the frame has them.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-tie.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those frames.
//
// The ship's own code is untouched; the camera is held by wrapping the page's render, in this page
// only. The berth is this page's own (w-tie.mjs). Pairs go to PAIRS (default ../pairs beside this
// rig), the frames are read from REFS (default ../../refs/tie).
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rep, walkTo, route, until, board, closePanel } from './common.mjs';
import { docked } from './w-tie.mjs';

const SHIP = 'tie';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const { CY, DECK, FLOOR, STAIR, HELM } = await import(path.join(process.env.LANE, 'world/ships/tie/plan.js'));
const W = 1410;                                                     // the shots' size: the frames' 2.35 to 1
const H = 600;
const SPACE = '#020306';                                            // the sky of a frame taken in space
const TRENCH = '#525C68';                                           // the Death Star trench's grey, behind a trench frame
const MID = (STAIR.z0 + STAIR.z1) / 2;
const UP = [[STAIR.foot - 0.6, 0, -6.6], [STAIR.foot - 0.6, 0, MID], [STAIR.foot + 0.4, 0, MID], [-4.8, 0, MID], [STAIR.head - 0.15, 0, MID], [-0.4, 0, -4.8]];

// Outside, in the hull's coordinates (+z the nose, +x port, the deck y = 0, the ball's middle at
// [0, CY, 0], the wings' planes at x = +-3.25). `sky` hides the hangar and the gantry and sets the
// background, for a frame taken in flight; `up` is the camera's up, for a frame where the ship is
// rolled; `note` is added to our half's label.
const OUTSIDE = [
  { n: '01', eye: [-34, CY + 2, 3], look: [0, CY, 9], fov: 30, up: [0, 1, 0.3], sky: SPACE },
  { n: '02', eye: [0, CY + 1.5, 46], look: [2.5, CY + 0.5, 0], fov: 30, sky: SPACE },
  { n: '03', eye: [-4, CY + 3, 42], look: [-6, CY, 0], fov: 30, sky: TRENCH, note: 'the TIE/ln at right; the trench and the TIE Advanced not ours' },
  { n: '04', eye: [-2, CY + 2.5, 26], look: [-6.5, CY + 0.5, 0], fov: 30, sky: TRENCH, note: 'the TIE/ln at right' },
  { n: '05', eye: [-8, CY - 3, 13], look: [0.5, CY + 0.5, 0], fov: 42, up: [0.35, 1, 0], sky: '#05070D' },
  { n: '06', eye: [-12, CY + 4, 70], look: [-4, CY, 0], fov: 25, sky: SPACE, falcon: [-62, CY - 24, -270, 1.75], note: 'the Falcon built beside it, far astern' },
  { n: '07', eye: [6, CY - 10, 30], look: [0, CY, 0], fov: 32, up: [0.75, 0.66, 0], sky: SPACE },
  { n: '08', eye: [-16, CY + 9, 40], look: [-4, CY, 0], fov: 30, up: [-0.6, 0.8, 0], sky: SPACE },
  { n: '09', eye: [-11, CY + 0.5, 10], look: [-2.7, CY, -3], fov: 44, sky: TRENCH, note: 'the TIE/ln at right' },
  { n: '10', eye: [-14, CY + 1, 12], look: [-3.2, CY, -3.8], fov: 36, sky: TRENCH, note: 'the TIE/ln at right' },
  { n: '11', eye: [-12, CY + 1, -12], look: [2.8, CY, -2.8], fov: 36, sky: TRENCH, note: 'the TIE/ln at right' },
  { n: '12', eye: [-20, CY + 2, -16], look: [3.7, CY, -4.7], fov: 30, sky: TRENCH, note: 'the TIE/ln at right' },
  { n: '13', eye: [-6.5, CY + 5, -5], look: [0, CY, 0.5], fov: 52, up: [-0.5, 0.85, 0], sky: TRENCH },
  { n: '14', eye: [2.0, CY + 2.2, -7.5], look: [-2.5, CY + 1.5, 1], fov: 46, sky: SPACE },
  { n: '15', eye: [-5, CY + 6, 52], look: [-7, CY - 2, 0], fov: 28, sky: SPACE, note: 'the Death Star surface not shot' },
  { n: '16', eye: [17, CY + 18, 11], look: [0, CY, 0], fov: 30, sky: SPACE },
  { n: '17', eye: [-6, CY - 1, 14], look: [-1, CY + 0.5, 0], fov: 50, sky: '#060A1C' },
  { n: '18', eye: [-15, CY + 7, 17], look: [-5, CY, 0], fov: 34, sky: '#15171C' },
  { n: '19', eye: [-10, CY + 13, -22], look: [-3, CY + 3, 3], fov: 40, sky: '#0A0B0E' },
  { n: '20', eye: [8, CY + 26, 22], look: [-4, CY, -3], fov: 34, up: [0, 0.3, -1], sky: SPACE, bolts: 0.07, note: 'the Star Destroyer not shot; the bolts 0.07 s after a shot' },
  { n: '32', eye: [12, 1.6, 9], look: [3.5, CY - 0.8, -3.5], fov: 50, note: 'the frame is the TIE Avenger' },
  { n: '33', eye: [2.0, 1.2, -10.5], look: [-0.3, CY - 0.5, 0], fov: 56, missing: 'the fold-down stair into a rear hatch (ours: the gantry and top hatch)' },
  { n: '36', eye: [1.7, CY + 0.6, 4.4], look: [-0.2, CY, 0.2], fov: 52, note: 'the frame is the TIE Avenger' },
];

// Inside, in the room's coordinates, which are the hull's (plan.js: scale 1, turn 0). `stand` is
// where the feet are put, so the room's zones are drawn as from there.
const C = [0, FLOOR, 0.05];
const INSIDE = [
  { n: '31', stand: [0, DECK, -3.5], eye: [0, DECK + 1.62, -3.9], look: [0, DECK + 1.35, 0.6], fov: 62, missing: 'the Death Star corridor to the hangar (nearest: our boarding tube)' },
  { n: '34', stand: [0, DECK, -0.8], eye: [0, DECK + 1.55, -1.25], look: [0, DECK - 1.3, 0.35], fov: 62, missing: 'the climb up a rear stair (nearest: our arm over the top hatch)' },
  { n: '21', stand: C, eye: [0, CY + 0.08, 0.8], look: [0, CY + 0.2, -1.3], fov: 72, note: 'no pilot modelled' },
  { n: '22', stand: C, eye: [0.28, CY + 0.12, 0.78], look: [-0.25, CY + 0.25, -1.3], fov: 72, note: 'no pilot modelled' },
  { n: '23', stand: C, eye: [0, CY + 0.05, 0.8], look: [0, CY + 0.35, -1.3], fov: 62, note: 'no pilot modelled' },
  { n: '24', stand: C, eye: [0, CY + 0.1, 0.8], look: [0, CY + 0.05, -1.3], fov: 52, note: 'no pilot modelled' },
  { n: '25', stand: C, eye: [-0.62, CY + 0.15, 0.45], look: [0.6, CY - 0.1, -0.55], fov: 72, note: 'no pilot modelled' },
  { n: '35', stand: C, eye: [0, CY + 0.1, 0.82], look: [0, CY + 0.15, -1.3], fov: 84, note: 'the frame is the TIE Avenger' },
];

// From the seat, docked, the hangar ahead (the Falcon is berthed across the aisle).
const SEATED = [
  { n: '26', eye: HELM.eye, look: [0, CY + 0.12, 20], fov: 34, note: 'docked, the hangar ahead' },
];

// From the seat in orbit, the targeting computer down: the X-wings it plays against out of the
// window, the cannons fired, the planet below; and the cockpit from the front.
const ORBIT = [
  { n: '27', eye: HELM.eye, look: [0, CY + 0.12, 20], fov: 34 },
  { n: '28', eye: HELM.eye, look: [0, CY + 0.12, 20], fov: 34, fire: true },
  { n: '29', eye: HELM.eye, look: [8, CY - 5, 20], fov: 50, note: 'in orbit; the planet lies outside the window from the seat' },
  { n: '30', eye: [0, CY + 0.08, 0.8], look: [0, CY + 0.2, -1.3], fov: 66, note: 'in orbit; no pilot modelled' },
];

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
    if (p.only) camera.layers.set(31);                // a frame in space: only what is on the ship's own layer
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

// Outside: the other ships hidden, and whatever of the hangar stands between the eye and the hull;
// or, for a frame in flight, everything but the hull itself (the gantry too), against its sky.
const clear = (page, view) => page.evaluate((v) => {
  const { sorties, scene } = window.herdrWorld;
  for (const o of window.tieHidden ?? []) o.visible = true;
  window.tieHidden = [];
  if (window.tieSky === undefined) window.tieSky = { background: scene.background, fog: scene.fog };
  scene.background = window.tieSky.background;
  scene.fog = window.tieSky.fog;
  const craft = sorties.craft(v.key)?.craft;
  if (!craft) return 0;
  craft.updateMatrixWorld(true);
  const own = new Set();
  craft.traverse((o) => own.add(o));
  for (const s of sorties.list()) {
    const made = s.key === v.key ? null : sorties.craft(s.key)?.craft;
    if (made && made.visible) {
      made.visible = false;
      window.tieHidden.push(made);
    }
  }
  const solid = [];
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
  });
  if (v.sky) {
    for (const o of solid) {
      o.visible = false;
      window.tieHidden.push(o);
    }
    // The hull and the hangar's lights on a layer of their own, so whatever of the hangar shows
    // itself again each frame (lamps, lanes) is still left out of the picture.
    const mark = (o) => {
      if (o.userData?.ground) {
        if (o.visible) {
          o.visible = false;
          window.tieHidden.push(o);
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
    return window.tieHidden.length;
  }
  // Lines of sight from the eye to points over the hull: any hangar box they cross is hidden.
  const V = craft.position.constructor;
  const eye = new V(...v.eye);
  const pts = [];
  for (let x = -3.5; x <= 3.5; x += 1.75) for (let z = -3.6; z <= 3.6; z += 1.2) for (const y of [0.6, 2.5, 4.5, 6.5, 8.5]) pts.push(craft.localToWorld(new V(x, y, z)));
  for (const o of solid) {
    if (!o.geometry) continue;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    if (b.max.y <= 0.3 && v.eye[1] > 0.2) continue;
    for (const to of pts) {
      const d = to.clone().sub(eye);
      const far = d.length();
      d.normalize();
      let lo = 0;
      let hi = far - 0.5;
      let hit = true;
      for (const k of ['x', 'y', 'z']) {
        if (Math.abs(d[k]) < 1e-9) {
          if (eye[k] < b.min[k] || eye[k] > b.max[k]) hit = false;
          continue;
        }
        let a = (b.min[k] - eye[k]) / d[k];
        let c = (b.max[k] - eye[k]) / d[k];
        if (a > c) [a, c] = [c, a];
        lo = Math.max(lo, a);
        hi = Math.min(hi, c);
        if (lo > hi) hit = false;
      }
      if (hit) {
        o.visible = false;
        window.tieHidden.push(o);
        break;
      }
    }
  }
  return window.tieHidden.length;
}, view);

// Everything hidden for the outside shots shown again, the sky and the camera given back.
const restore = (page) => page.evaluate(() => {
  const { scene } = window.herdrWorld;
  for (const o of window.tieHidden ?? []) o.visible = true;
  window.tieHidden = [];
  if (window.tieSky) {
    scene.background = window.tieSky.background;
    scene.fog = window.tieSky.fog;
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

// How much of a picture is the bolts' bright green, 0 to 1.
const green = (file) => Number(execFileSync('magick', [file, '-resize', '50%', '-fx', '(g>0.6&&r<0.55&&b<0.55)?1:0', '-format', '%[fx:mean]', 'info:'], { encoding: 'utf8' }));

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

  // Outside, the arm in and the hatch shut.
  for (const view of wanted(OUTSIDE)) {
    const v = await toWorld(page, view);
    const hidden = await clear(page, { ...v, sky: view.sky ?? null });
    await pin(page, { ...v, only: !!view.sky });
    await bare(page);
    // A frame with the Falcon in it: the Falcon built in this page alone and set by the hull at
    // `falcon` ([x, y, z] in the hull's coordinates and a yaw), on the ship's layer; taken away
    // again after the picture.
    if (view.falcon) await page.evaluate(async ([key, [x, y, z, yaw]]) => {
      const { buildShip } = await import('/world/ships/index.js');
      const craft = window.herdrWorld.sorties.craft(key)?.craft;
      const falcon = buildShip('falcon');
      falcon.position.set(x, y, z);
      falcon.rotation.y = yaw;
      falcon.traverse((o) => o.layers.enable(31));
      craft.add(falcon);
      window.tieFalcon = falcon;
    }, [v.key, view.falcon]);
    // A frame with the cannons firing: the hull's bolts drawn as they are `bolts` seconds after a
    // shot (hull.js guns, which tie.js calls only aboard), and put away again after the picture.
    if (view.bolts) await page.evaluate(async ([key, since]) => {
      const { guns } = await import('/world/ships/tie/hull.js');
      guns(window.herdrWorld.sorties.craft(key)?.craft.userData.parts, since);
    }, [v.key, view.bolts]);
    await wait(1400);
    console.log(view.n, 'hid', hidden);
    keep(view, await snap(page, dir, view.n));
    if (view.falcon) await page.evaluate(() => {
      window.tieFalcon?.removeFromParent();
      window.tieFalcon = null;
    });
    if (view.bolts) await page.evaluate(async (key) => {
      const { guns } = await import('/world/ships/tie/hull.js');
      guns(window.herdrWorld.sorties.craft(key)?.craft.userData.parts, Infinity);
    }, v.key);
  }
  await restore(page);

  // Aboard: up the gantry, the arm run out, into the tube.
  const inside = wanted(INSIDE);
  const seated = wanted(SEATED);
  const orbit = wanted(ORBIT);
  if (inside.length || seated.length || orbit.length) {
    const boarded = await board(page, wait, SHIP);
    console.log('board', JSON.stringify(boarded));
    await route(page, UP, { label: 'stair', tol: 0.3 });
    const open = await until(page, (r) => r.ajar >= 0.99, 12000);
    console.log('arm', open.ajar);
    await walkTo(page, [0, DECK, -3.3], { label: 'in', where: 'room' });
    console.log('aboard', JSON.stringify(await rep(page)));
  }
  for (const view of inside) {
    await pin(page, null);
    const went = await evalIn(([at]) => window.herdrWorld.voyage.goTo(at, Math.PI), [view.stand]);
    await wait(700);
    await pin(page, { eye: view.eye, look: view.look, fov: view.fov });
    await closePanel(page);
    await bare(page);
    await wait(1200);
    console.log(view.n, 'stood', went, JSON.stringify((await rep(page)).zone));
    keep(view, await snap(page, dir, view.n));
  }

  // The seat: docked, then in orbit.
  if (seated.length || orbit.length) {
    await pin(page, null);
    await evalIn(([at]) => window.herdrWorld.voyage.goTo(at, Math.PI), [C]);
    await wait(700);
    await press('tie-seat');
    await wait(1800);
    await closePanel(page);
    console.log('seated', (await rep(page)).sitting);
    for (const view of seated) {
      await pin(page, view);
      await bare(page);
      await wait(1200);
      keep(view, await snap(page, dir, view.n));
    }
    await pin(page, null);
  }
  if (orbit.length) {
    await press('tie-targeting');
    await wait(1400);
    await press('tie-throttle');
    const up = await until(page, (r) => r.phase === 'orbit', 150000);
    console.log('orbit', up.phase);
    await wait(3000);
    for (const view of orbit) {
      await pin(page, view);
      await bare(page);
      await wait(900);
      if (!view.fire) {
        keep(view, await snap(page, dir, view.n));
        continue;
      }
      // The bolts are in flight for under a second and the page draws a frame every 80 ms or so
      // here: fire, take a run of pictures, and keep the one with the most of the bolts' green.
      await press('tie-fire');
      const takes = [];
      for (let i = 0; i < 8; i += 1) takes.push(await snap(page, path.join(dir, 'takes'), `${view.n}-${i}`));
      const best = takes.map((file) => [file, green(file)]).sort((a, b) => b[1] - a[1])[0];
      console.log(view.n, 'green', best[1].toFixed(5), path.basename(best[0]));
      copyFileSync(best[0], path.join(dir, `${view.n}.png`));
      keep(view, path.join(dir, `${view.n}.png`));
    }
    await pin(page, null);
    await press('tie-targeting');
    await wait(1200);
    await press('tie-nav');
    const home = await until(page, (r) => r.phase === 'docked', 150000);
    console.log('home', home.phase);
  }

  // The pairs.
  for (const [n, file, label] of made.sort((a, b) => a[0].localeCompare(b[0]))) console.log('pair', pair(n, file, label));
};
