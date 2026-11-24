// The Manta's hull from outside, shot from where the camera of each hull frame on the reference board
// stands (refs/manta/board.md), and each shot paired with its frame: the frame on the left, our shot
// on the right, the same height. The Manta is an original design and the frames are real craft of
// its kind, so a pair sets the real craft beside the nearest view of ours; it is read for what the
// frame teaches (a silhouette, a jet pipe, a stencil), never copied.
//
//   BERTH=manta PORT=<port> UNCAP=1 node run.mjs "" p-manta.mjs <outdir>
//
// Copy it into the rig beside run.mjs. ONLY=<n,n,...> shoots only those views. Pairs go to PAIRS
// (default ~/herdr-ships/manta/pairs), the frames are read from REFS (default
// ~/herdr-ships/refs/manta) and paired with ImageMagick's `magick` when it is on the path. Every
// view is in the hull's own coordinates (+z the nose, +x port, the deck y = 0). The camera is held by
// wrapping the page's render, in this page only; the other ships, and whatever of the hangar stands
// in the line of sight, are hidden; `bare` hides the whole hangar against `sky`. Nothing is sent to
// the bridge.
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';

const SHIP = 'manta';
const REFS = process.env.REFS || path.join(os.homedir(), 'herdr-ships', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(os.homedir(), 'herdr-ships', SHIP, 'pairs');
const H = 600;                                                      // every shot's height; its width follows its frame
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
// A font for the label under each pair: magick's default font is not found on every machine, which
// left every pair unmade ('unable to read font'). PAIR_FONT, or the first of these that exists.
const FONT = [process.env.PAIR_FONT, '/System/Library/Fonts/Supplemental/Arial.ttf', '/System/Library/Fonts/Helvetica.ttc', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'].find((f) => f && existsSync(f));

// The hull: the nose's edge at z 8.2, the tail at -7.4, the tips at x +-10.4 about y 2.6, the hump's
// top 4.76, the belly about 0.62 under the centre, the four jet pipes at y 1.95 out of the trailing
// edge at x +-1.8 and +-3.1 (mouths at z -7.52), the intakes in the leading edge at x 2.55 to 4.15
// either side, MT-18 at (5.9, -0.9) on the port wing top and under it.
const VIEWS = [
  { n: '01', eye: [0, 1.8, 26], look: [0, 2.4, 0], fov: 42, note: 'head-on on its berth' },
  { n: '03', eye: [30, 2.2, 0.5], look: [0, 2.4, 0.5], fov: 36, note: 'the port flank, nose left' },
  { n: '04', eye: [0, 18, 20], look: [0, 2.5, -0.5], fov: 55, bare: true, sky: '#C9D3DE', note: 'from above and ahead' },
  { n: '05', eye: [-14, 12, -16], look: [0, 2.5, -1], fov: 45, bare: true, sky: '#8FA6BF', note: 'from above, behind and to starboard' },
  { n: '07', eye: [-3.4, 0.9, -12], look: [-2.0, 1.9, -6.5], fov: 50, note: 'the starboard pipes from below and behind' },
  { n: '08', eye: [0, -28, 0.4], look: [0, 1, 0.4], up: [0, 0, 1], fov: 50, bare: true, sky: '#7E9CC4', note: 'from straight below' },
  { n: '09', eye: [0.6, 2.4, 12.5], look: [0, 2.3, 3.5], fov: 55, note: 'head-on to the nose and the intakes' },
  { n: '10', eye: [0, 36, 0.4], look: [0, 0, 0.4], up: [0, 0, -1], fov: 40, bare: true, sky: '#B9A68A', note: 'straight down, nose at the foot' },
  { n: '11', eye: [17, 7, 22], look: [0, 2.4, 0], fov: 42, note: 'front three-quarter from port' },
  { n: '12', eye: [6, 1.6, 14], look: [1, 2.0, 3], fov: 55, note: 'from ahead and to one side, low' },
  { n: '13', eye: [5.5, 4.6, 1.5], look: [1, 3.4, -6.5], fov: 60, note: 'along the root to the tail and the pipes' },
  { n: '14', eye: [0, 2.0, 12], look: [0, 2.2, 3], fov: 55, note: 'head-on, low: the intakes beside the nose' },
  { n: '15', eye: [14, 6, 11], look: [0, 2.5, -1], fov: 50, note: 'port side from ahead, nose left' },
  { n: '16', eye: [0, 7.5, 13], look: [0, 4.0, 4], fov: 40, bare: true, sky: '#5C8FCB', note: 'the canopy head-on from above' },
  { n: '17', eye: [3.6, 7.5, 7.5], look: [1.0, 3.8, 3], fov: 52, bare: true, sky: '#C9CED4', note: 'above the hump and the port root' },
  { n: '21', eye: [5.9, 0.35, 2.6], look: [5.9, 2.2, -0.9], fov: 50, note: 'MT-18 under the port wing' },
  { n: '41', eye: [-3.6, 4.6, 4.2], look: [-1.0, 3.9, 4.0], fov: 40, note: 'the hump\'s starboard side under the canopy rail' },
  { n: '42', eye: [-11.6, 3.0, 0.2], look: [-10.4, 2.66, -1.6], fov: 40, note: 'the starboard tip lamp' },
  { n: '45', eye: [-1.8, 1.95, -9.5], look: [-1.8, 1.95, -6.5], fov: 40, note: 'one jet pipe from behind' },
  { n: 'tail', eye: [0, 2.4, -13.5], look: [0, 2.0, -6], fov: 50, bare: true, sky: '#8FA6BF', note: 'the beaver tail between the inner pipes' },   // bare: the hangar's back wall stood between
  { n: 'seat', eye: [0, 3.55, 3.3], look: [0, 3.2, 23], fov: 70, bare: true, sky: '#222B38', note: 'the nose from the helm seat, as the canopy view shows it' },
  { n: 'nose', eye: [0, 8.5, 7.5], look: [0, 3.0, 6.4], fov: 40, bare: true, sky: '#8FA6BF', note: 'the nose from above: lofted finer, its panel lines and stencil' },
  { n: 'mark', eye: [8, 8, 3], look: [5.9, 2.5, -0.9], fov: 45, bare: true, sky: '#8FA6BF', note: 'MT-18 on the port wing top' },
];

// The frame for view `n` and its size, or null.
function frameOf(n) {
  const dir = path.join(REFS, 'frames');
  if (!existsSync(dir)) return null;
  const name = readdirSync(dir).find((f) => f.startsWith(`${n}-`));
  if (!name) return null;
  const file = path.join(dir, name);
  try {
    const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', `${file}[0]`], { encoding: 'utf8' }).trim().split(' ').map(Number);
    return { file, w, h };
  } catch {
    return { file, w: 3, h: 2 };
  }
}

// The frame and the shot side by side, the same height, labelled underneath.
function pair(frame, shot, out, note) {
  try {
    execFileSync('magick', [
      '(', frame, '-resize', `x${H}`, ')',
      '(', shot, '-resize', `x${H}`, ')',
      '+append', '-gravity', 'south', '-background', '#111', '-splice', '0x28', '-fill', '#ddd', ...(FONT ? ['-font', FONT] : []), '-pointsize', '18', '-annotate', '+0+4', note, out,
    ]);
    return true;
  } catch {
    return false;
  }
}

export default async ({ page, wait }) => {
  const dir = path.resolve(process.argv[4] || 'out');
  mkdirSync(dir, { recursive: true });
  mkdirSync(PAIRS, { recursive: true });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await wait(1200);
  await page.evaluate((id) => {
    const w = window.herdrWorld;
    const s = w.sorties.list().find((entry) => entry.id === id);
    const craft = w.sorties.craft(s.key).craft;
    craft.updateMatrixWorld(true);
    w.hullShots = { craft, home: craft.matrixWorld.clone(), hidden: [], background: w.scene.background };
    for (const el of document.body.querySelectorAll('*')) if (el !== document.getElementById('view') && !el.contains(document.getElementById('view'))) el.style.visibility = 'hidden';
    const { camera, renderer } = w;
    const place = () => {
      const p = w.hullShots.pin;
      if (!p) return;
      const V = camera.position.constructor;
      camera.position.copy(new V(...p.eye));
      camera.up.set(...(p.up ?? [0, 1, 0])).normalize();
      camera.lookAt(new V(...p.look));
      camera.up.set(0, 1, 0);
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
    };
    const pre = w.voyage.prerender;
    w.voyage.prerender = (r) => {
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
  }, SHIP);

  for (const view of VIEWS) {
    if (ONLY.length && !ONLY.includes(view.n)) continue;
    const frame = frameOf(view.n);
    const width = frame ? Math.round((H * frame.w) / frame.h) : Math.round(H * 1.5);
    await page.setViewportSize({ width, height: H });
    await page.evaluate((v) => {
      const w = window.herdrWorld;
      const G = w.hullShots;
      const { craft, home } = G;
      for (const o of G.hidden) o.visible = true;
      G.hidden = [];
      w.scene.background = G.background;
      const own = new Set();
      craft.traverse((o) => own.add(o));
      w.scene.traverse((o) => {
        if (own.has(o) || !(o.isMesh || o.isPoints || o.isSprite || o.isLine) || !o.visible) return;
        if (v.bare) {
          o.visible = false;
          G.hidden.push(o);
          return;
        }
        o.geometry?.computeBoundingBox?.();
        if (!o.geometry?.boundingBox) return;
        const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
        if (b.max.y <= 0.05) return;                                  // the deck stays
        const local = craft.worldToLocal(b.getCenter(new o.position.constructor()));
        if (Math.abs(local.x) < 14 && local.z > -12 && local.z < 16) {
          o.visible = false;
          G.hidden.push(o);
        }
      });
      for (const s of w.sorties.list()) {
        const made = s.key && w.sorties.craft(s.key)?.craft;
        if (made && made !== craft && made.visible) {
          made.visible = false;
          G.hidden.push(made);
        }
      }
      const Color = (G.background?.isColor ? G.background : w.scene.fog?.color)?.constructor;
      if (v.sky && Color) w.scene.background = new Color(v.sky);
      const V = w.camera.position.constructor;
      const at = (p) => new V(...p).applyMatrix4(home).toArray();
      const dir = (p) => new V(...p).transformDirection(home).toArray();
      G.pin = { eye: at(v.eye), look: at(v.look), up: v.up ? dir(v.up) : null, fov: v.fov };
    }, view);
    await wait(1200);
    const data = await page.evaluate(() => new Promise((done) => {
      window.herdrWorld.grab = done;
      setTimeout(() => done(null), 15000);
    }));
    if (!data) throw new Error(`FAILED: no frame drawn for ${view.n}`);
    const file = path.join(dir, `${view.n}.png`);
    writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
    const out = path.join(PAIRS, `${view.n}.png`);
    console.log('shot', file, frame && pair(frame.file, file, out, `${view.n}: ${view.note}`) ? `pair ${out}` : '(no pair)');
  }
  await page.evaluate(() => {
    const G = window.herdrWorld.hullShots;
    for (const o of G.hidden) o.visible = true;
    window.herdrWorld.scene.background = G.background;
  });
};
