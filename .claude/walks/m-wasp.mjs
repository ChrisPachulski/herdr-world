// The Wasp's markings shot against their reference frames: for each frame the markings part answers
// to (board.md: 01, 02, 04, 06, 07, 09, 10, 12, 13), the camera put where that frame's camera
// stands relative to a craft of its kind, the berthed hull shot with the other ships and the
// hangar in the line of sight hidden, and a pair made: the reference left, ours right. Then the
// owner's own view: boarded onto the deck off the port bow (the porch) and walked up the ladder,
// down onto the wing walk and out along the beam to the port engine, looking back.
//
//   cp <worktree>/.claude/walks/m-wasp.mjs <rig>/ && cd <rig> && PORT=<port> UNCAP=1 LANE=<worktree> node run.mjs "" m-wasp.mjs <outdir>
//
// ONLY=<n,n,...> shoots only those frames; WALK=0 leaves out the walk. Pairs go to PAIRS (default
// ../pairs beside this rig) as m<n>.jpg, so they never overwrite another part's pairs; frames are
// read from REFS (default ../../refs/wasp). The berth is this page's own (w-wasp.mjs).
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { walkTo, route, face, closePanel } from './common.mjs';
import { docked, seat, ashore } from './w-wasp.mjs';

const SHIP = 'wasp';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const H = 600;                                                      // every shot's height; its width is its frame's
const plan = await import(pathToFileURL(path.join(process.env.LANE, 'world/ships/wasp/plan.js')).href);
const { THRESHOLD, LADDER, SILL, WALK_Y } = plan;

// Views in the hull's coordinates (+z the nose, +x port, the deck y = 0). A frame with the nose to
// the right shows a starboard flank (-x); nose to the left, the port flank (+x). `sky` hides the
// hangar against the frame's sky; `up` is the camera's up where the frame is rolled.
const VIEWS = [
  { n: '01', eye: [-15, 1.4, -1.0], look: [0, 1.5, -1.0], fov: 34, note: 'true side, starboard: registration on the boom, cheat line, fin band' },
  { n: '02', eye: [8.5, 2.6, 8.0], look: [0, 1.3, -0.8], fov: 40, note: 'front three-quarter, port: nacelle bands, badge, cheat line' },
  { n: '04', eye: [1.0, 2.5, 6.2], look: [0, 1.45, 1.4], fov: 46, note: 'nose close: the anti-glare panel and the badge' },
  { n: '06', eye: [-3.5, -9, 0.5], look: [0, 1.3, -0.8], fov: 46, up: [0, 0, 1], sky: '#A9C9EA', note: 'from below, the hangar hidden: WASP 01 under the port beam' },
  { n: '07', eye: [-6.0, 6.5, 6.0], look: [0, 1.3, -0.4], fov: 44, note: 'front, from above, starboard: glare panel, beam top' },
  { n: '09', eye: [-5.5, 2.6, -9.5], look: [0, 1.6, -2.2], fov: 40, note: 'rear three-quarter, starboard: fin, rings, heat stains' },
  { n: '10', eye: [-9.5, 1.7, 4.0], look: [0, 1.4, -0.6], fov: 40, note: 'side three-quarter, starboard' },
  { n: '12', eye: [0, 24, -0.8], look: [0, 1.3, -0.8], fov: 26, up: [-1, 0, 0], sky: '#9DB8DE', note: 'plan from above, the hangar hidden' },
  { n: '13', eye: [-14, 26, 12], look: [0, 1.3, -0.6], fov: 34, note: 'from high above on its berth: the identity' },
];

// Hold the camera at a view, placed before every picture taken with it, following the hull.
const pin = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { camera, renderer } = w;
  w.pinned = v;
  if (w.camMask === undefined) w.camMask = camera.layers.mask;
  camera.layers.mask = w.camMask;
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const V = camera.position.constructor;
  const place = () => {
    const p = w.pinned;
    const craft = w.pCraft;
    if (!p || !craft) return;
    craft.updateWorldMatrix(true, false);
    camera.position.copy(craft.localToWorld(new V(...p.eye)));
    camera.up.copy(new V(...(p.up ?? [0, 1, 0])).transformDirection(craft.matrixWorld));
    camera.lookAt(craft.localToWorld(new V(...p.look)));
    camera.up.set(0, 1, 0);
    if (camera.fov !== p.fov) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
    if (p.only) camera.layers.set(31);
    camera.updateMatrixWorld(true);
  };
  const render = renderer.render.bind(renderer);
  renderer.render = (scene, cam) => {
    if (cam === camera) place();
    const done = render(scene, cam);
    if (cam === camera && w.grab && w.pinned) {
      const take = w.grab;
      w.grab = null;
      take(renderer.domElement.toDataURL('image/png'));
    }
    return done;
  };
}, view);

// The other ships hidden and whatever of the hangar stands between the eye and the hull; or, for a
// frame against the sky, everything but the hull itself.
const clear = (page, v) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { sorties, scene } = w;
  for (const o of w.pHidden ?? []) o.visible = true;
  w.pHidden = [];
  if (w.pSky === undefined) w.pSky = { background: scene.background, fog: scene.fog };
  scene.background = w.pSky.background;
  scene.fog = w.pSky.fog;
  const craft = w.pCraft;
  craft.updateMatrixWorld(true);
  const own = new Set();
  craft.traverse((o) => own.add(o));
  for (const s of sorties.list()) {
    const made = s.id === v.ship ? null : sorties.craft(s.key)?.craft;
    if (made && made.visible) {
      made.visible = false;
      w.pHidden.push(made);
    }
  }
  const solid = [];
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
  });
  if (v.sky) {
    for (const o of solid) {
      o.visible = false;
      w.pHidden.push(o);
    }
    const mark = (o) => {
      if (o.userData?.ground) {
        if (o.visible) {
          o.visible = false;
          w.pHidden.push(o);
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
    let tone = null;
    craft.traverse((o) => {
      if (!tone && o.material?.color) tone = o.material.color.clone();
    });
    scene.background = tone.set(v.sky);
    scene.fog = null;
    return w.pHidden.length;
  }
  const V = craft.position.constructor;
  const eye = craft.localToWorld(new V(...v.eye));
  const pts = [];
  for (let x = -4; x <= 4; x += 1) for (let z = -5.5; z <= 4; z += 1.5) for (const y of [0.5, 1.4, 2.4]) pts.push(craft.localToWorld(new V(x, y, z)));
  for (const o of solid) {
    if (!o.geometry) continue;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    if (b.max.y <= 0.3 && eye.y > 0.2) continue;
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
        w.pHidden.push(o);
        break;
      }
    }
  }
  return w.pHidden.length;
}, { ...v, ship: SHIP });

const restore = (page) => page.evaluate(() => {
  const w = window.herdrWorld;
  for (const o of w.pHidden ?? []) o.visible = true;
  w.pHidden = [];
  if (w.pSky) {
    w.scene.background = w.pSky.background;
    w.scene.fog = w.pSky.fog;
  }
});

const frames = path.join(REFS, 'frames');
const refOf = (n) => readdirSync(frames).find((f) => f.startsWith(`${n}-`));
const sizeOf = (file) => execFileSync('magick', ['identify', '-format', '%w %h', file], { encoding: 'utf8' }).trim().split(' ').map(Number);

async function snap(page, dir, name) {
  const data = await page.evaluate(() => new Promise((done) => {
    window.herdrWorld.grab = done;
    setTimeout(() => done(null), 30000);
  }));
  if (!data) throw new Error(`FAILED: no frame drawn for ${name} in 30 s`);
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${name}.png`);
  writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
  console.log(`shot ${file}`);
  return file;
}

function font() {
  for (const f of ['/System/Library/Fonts/Supplemental/Arial.ttf', '/Library/Fonts/Arial.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']) if (existsSync(f)) return f;
  return null;
}

// The pair for frame n: the reference left, ours right, both H high, each under a label strip.
function pair(n, ours, note) {
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `m${n}.jpg`);
  const face = font();
  const ref = refOf(n);
  const [fw, fh] = sizeOf(path.join(frames, ref));
  const wide = Math.round((H * fw) / fh);
  const half = (file, text) => ['(', '-size', `${wide}x66`, '-background', '#111111', '-fill', '#F2F2F2', ...(face ? ['-font', face] : []), '-pointsize', '19', '-gravity', 'center', `caption:${text}`, '(', '+size', file, '-resize', `${wide}x${H}!`, ')', '-append', ')'];
  execFileSync('magick', [...half(path.join(frames, ref), `reference ${ref.replace(/\.jpg$/, '')}`), ...half(ours, `ours ${n}: ${note}`), '-background', '#111111', '+append', '-quality', '88', out]);
  console.log('pair', out);
  return out;
}

const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;

export default async ({ page, wait, shot }) => {
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours-markings'));
  const key = await docked(page);
  console.log('berthed', key);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  await page.evaluate((k) => {
    window.herdrWorld.pCraft = window.herdrWorld.sorties.craft(k).craft;
  }, key);
  for (const view of VIEWS.filter((v) => !ONLY || ONLY.has(v.n))) {
    const [fw, fh] = sizeOf(path.join(frames, refOf(view.n)));
    await page.setViewportSize({ width: Math.round((H * fw) / fh), height: H });
    const hidden = await clear(page, view);
    await pin(page, { ...view, only: !!view.sky });
    await wait(1200);
    console.log(view.n, 'hid', hidden);
    pair(view.n, await snap(page, dir, view.n), view.note);
  }
  await pin(page, null);
  await restore(page);
  if (process.env.WALK === '0') return;

  // The owner's view: the porch, then up the ladder and out to the port engine, looking back.
  await page.setViewportSize({ width: 1280, height: 800 });
  const mid = THRESHOLD.ship[2];
  await seat(page);                                 // boarding ends in the seat
  await ashore(page);                               // these shots start from the deck off the port bow
  await face(page, [0.2, 1.6, mid]);
  await wait(1200);
  await shot('porch');
  await face(page, [-2.5, 1.2, -3.5]);
  await wait(900);
  await shot('porch-aft');
  console.log('up', JSON.stringify(await walkTo(page, [0.42, SILL, mid], { label: 'up', where: 'room' })));
  console.log('walk', JSON.stringify(await route(page, [[0.5, SILL, 0.22], [0.88, SILL, 0.22], [0.88, WALK_Y, 0.05], [1.05, WALK_Y, -0.45]], { label: 'walk', tol: 0.12 })));
  await face(page, [2.8, WALK_Y - 0.3, 0.0]);
  await wait(900);
  await shot('wingwalk-out');
  console.log('beam', JSON.stringify(await route(page, [[1.6, WALK_Y, -0.48], [2.3, WALK_Y, -0.23], [2.78, WALK_Y, 0.0]], { label: 'beam', tol: 0.2 })));
  await face(page, [0, 1.6, -1.6]);
  await wait(900);
  await shot('beam-looking-back');
  await face(page, [3.4, 1.0, 1.9]);
  await wait(900);
  await shot('beam-nacelle-lip');
  await closePanel(page);
};
