// Matched shots of the Naboo royal starship's passage, corridor and storage bay (corridor.js): for
// each frame of the reference board that shows them (31, 35, 36, 37, 38), the owner is dropped into
// the room, stood where the frame's camera stands, and the camera held where it looks; a pair is made
// of the frame (left) and our shot (right). 31c and 35c are extra views with no frame of their own:
// along the corridor from its hold end, and back along it from the bay's doorway.
//
//   cp p-naboo-corridor.mjs <rig>/ && cd <rig>
//   PORT=<port> UNCAP=1 BERTH=naboo node run.mjs "" p-naboo-corridor.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those. Pairs go to PAIRS (default ../pairs-corridor beside this rig),
// the frames are read from REFS (default ../../refs/naboo). The ship's own code is untouched; the
// camera is held by wrapping the page's render, in this page only.
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rep, until, closePanel } from './common.mjs';
import { docked } from './w-naboo.mjs';

const SHIP = 'naboo';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs-corridor');
const W = 1280;                                                     // the shots' size: the frames' 2.35 to 1
const H = 545;

// In the room's coordinates (the main deck y = 0, +x port, +z forward). `stand` is where the feet
// are put, in the area the shot is of, so its zone and those through its doorways are drawn.
const VIEWS = [
  { n: '38', area: 'passage', stand: [0, 0, -5.0], eye: [0.25, 1.6, -4.72], look: [-0.15, 1.45, -8.0], fov: 46 },
  { n: '31', area: 'corridor', stand: [1.2, 0, 0.6], eye: [1.2, 1.6, 0.6], look: [-3.6, 1.35, -2.6], fov: 44 },
  { n: '31c', area: 'corridor', stand: [-4.6, 0, -2.75], eye: [-3.55, 1.6, -2.35], look: [-5.9, 1.4, -4.2], fov: 50 },
  { n: '35c', area: 'corridor', stand: [-6.1, 0, -4.9], eye: [-6.2, 1.6, -5.65], look: [-4.6, 1.5, -2.7], fov: 50 },
  { n: '35', area: 'storage', stand: [-6.2, 0, -6.6], eye: [-6.0, 1.6, -6.15], look: [-6.4, 1.0, -10.4], fov: 46 },
  { n: '36', area: 'storage', stand: [-6.4, 0, -8.6], eye: [-6.3, 1.15, -8.9], look: [-4.7, 0.55, -7.2], fov: 50 },
  { n: '37', area: 'storage', stand: [-6.6, 0, -8.3], eye: [-6.5, 1.05, -8.1], look: [-8.3, 0.4, -8.7], fov: 50 },
];

// Hide every HTML overlay: only the world's canvas is in the picture.
const bare = (page) => page.evaluate(() => {
  const view = document.getElementById('view');
  for (const el of document.body.querySelectorAll('*')) if (el !== view && !el.contains(view)) el.style.visibility = 'hidden';
});

// Hold the camera at a view from now on, put in place before every picture taken with it.
const pin = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { camera, renderer, voyage } = w;
  w.pinned = v;
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const place = () => {
    const p = w.pinned;
    if (!p) return;
    const V = camera.position.constructor;
    camera.position.set(...p.eye);
    camera.lookAt(new V(...p.look));
    if (camera.fov !== p.fov) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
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
    if (cam === camera && w.grab) {
      const take = w.grab;
      w.grab = null;
      take(renderer.domElement.toDataURL('image/png'));
    }
    return done;
  };
}, view);

// A picture of the world as drawn, read off the canvas in the frame it is drawn.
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

// The pair for frame `n`: the frame and our shot, both 600 px high, side by side, each labelled.
function pair(n, ours) {
  const frames = path.join(REFS, 'frames');
  const ref = readdirSync(frames).find((f) => f.startsWith(`${n}-`));
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${n}.jpg`);
  const face = font();
  const label = (text) => [...(face ? ['-font', face] : []), '-gravity', 'north', '-background', '#111111', '-fill', '#F2F2F2', '-pointsize', '20', '-splice', '0x40', '-annotate', '+0+9', text];
  execFileSync('magick', [
    '(', path.join(frames, ref), '-resize', 'x600', ...label(`reference ${ref.replace(/\.jpg$/, '')}`), ')',
    '(', ours, '-resize', 'x600', ...label(`ours ${n}`), ')',
    '-background', '#111111', '+append', '-quality', '88', out,
  ]);
  return out;
}

const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;

export default async ({ page, wait, evalIn }) => {
  const made = [];
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours-corridor'));
  console.log('berth', await docked(page, wait));
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await page.setViewportSize({ width: W, height: H });
  await wait(1500);
  let inside = false;
  for (const view of VIEWS.filter((v) => !ONLY || ONLY.has(v.n))) {
    await pin(page, null);
    if (!inside) {
      console.log('drop', await evalIn(([id, area]) => window.herdrWorld.voyage.drop(id, area), [SHIP, view.area]));
      await until(page, (r) => r.where === 'room', 150000);
      await wait(2500);
      inside = true;
    }
    const facing = Math.atan2(-(view.look[0] - view.eye[0]), -(view.look[2] - view.eye[2]));
    const went = await evalIn(([at, yaw]) => window.herdrWorld.voyage.goTo(at, yaw), [view.stand, facing]);
    await wait(900);
    await pin(page, { eye: view.eye, look: view.look, fov: view.fov });
    await closePanel(page);
    await bare(page);
    await wait(1400);
    console.log(view.n, 'stood', went, JSON.stringify((await rep(page)).zone));
    made.push([view.n, await snap(page, dir, view.n)]);
  }
  for (const [n, file] of made) console.log('pair', pair(n, file));
  console.log('taken', made.map(([n]) => n).join(','));
};
