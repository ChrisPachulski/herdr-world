// Matched shots of the Heron's way aboard (world/ships/heron/lift.js), each beside the frame of the
// reference board it answers: the booms and their falls from under them (17), the cage hanging on its
// falls (18), the cage side on with the sheaves over its beam (19), the cage down on the deck (20), the
// crew hatch from the gangway (21), the ladders on the fin and the face (23, 24), the stowed lift (no
// frame); and inside, the cage looking out of its gate (18) and up its falls (19), the gangway from the
// cage at the top (21), the padded hatch from the airlock (22), the suits (21) and the keypad panel
// (22). Outside, the berthed hull's lift is posed in this page by lift.stow with `instant`, so
// STATE.deployed is never written; inside, the owner is dropped into each area and the camera held at
// each view in the room's coordinates. Nothing reaches the bridge.
//
//   cd <rig> && BERTH=heron PORT=<port> UNCAP=1 node run.mjs "" <this file> <ours dir>
//
// ONLY=<name,name,...> shoots only those. Pairs go to PAIRS (default lift-pairs beside the worktree),
// the frames are read from REFS (default refs/heron two levels over the worktree). FPS=1 measures the
// frame rate once in the airlock.
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const LANE = process.env.LANE;
const { until, closePanel, fps } = await import(pathToFileURL(path.join(process.cwd(), 'common.mjs')).href);
const plan = await import(pathToFileURL(path.join(LANE, 'world/ships/heron/plan.js')).href);
const { DECKS, LAYOUT, HALF, SILL, FACE, RUNGS } = plan;
const REFS = process.env.REFS || path.join(LANE, '..', '..', 'refs', 'heron');
const PAIRS = process.env.PAIRS || path.join(LANE, '..', 'lift-pairs');
const H = 600;                                                      // every shot's height; its width follows its frame
const M = DECKS.mid;
const C = LAYOUT.cage;
const fin = (r, y, off) => [r * Math.sin(RUNGS.fin) - off * Math.cos(RUNGS.fin), y, r * Math.cos(RUNGS.fin) + off * Math.sin(RUNGS.fin)];

// Outside: the frame, how far the lift is let down (0 stowed, 1 on the deck), and the camera in the
// hull's coordinates (the berth's deck y = 0, the lift on -x).
const OUTSIDE = [
  { n: '17', k: 1, eye: [-6.8, 9.6, 5.2], look: [-2.9, 13.7, 0], fov: 50, note: 'the booms and their falls from under them' },
  { n: '18', k: 0.84, eye: [-8.2, 5.4, 4.6], look: [-4.1, 6.4, 0], fov: 45, note: 'the cage hanging on its falls' },
  { n: '19', k: 1, eye: [-4.6, 1.6, 4.2], look: [-4.1, 1.5, 0], fov: 52, note: 'the cage side on, its sheaves over the beam' },
  { n: '20', k: 1, eye: [-11.5, 1.7, 6.2], look: [-3.6, 2.2, 0], fov: 48, note: 'the cage down on the deck' },
  { n: '21', k: 1, eye: [-3.15, SILL + 1.55, 0.35], look: [-FACE, SILL + 0.75, 0], fov: 62, note: 'the crew hatch from the gangway' },
  { n: '23', k: 1, eye: [-7.5, 6.0, 5.5], look: [-1.7, 7.4, 0.4], fov: 55, note: 'the ladders up the fin and the face' },
  { n: '24', k: 1, eye: fin(3.4, 3.8, 2.4), look: fin(3.1, 3.4, 0), fov: 50, note: 'the fin ladder close' },
  { n: 'stowed', k: 0, eye: [-9.5, 8.5, 6.5], look: [-1.8, 11.2, 0], fov: 50, note: 'stowed for flight' },
];

// Inside: the area to drop into, where the owner stands, the camera in the room's coordinates.
const INSIDE = [
  { n: '18', name: 'in-18-gate', area: 'lift', at: [C.mid, DECKS.cage, 0], eye: [C.mid + 0.7, 1.7, 0.35], look: [C.gate, 1.1, 0], fov: 68, note: 'in the cage, out of its gate' },
  { n: '19', name: 'in-19-up', area: 'lift', at: [C.mid, DECKS.cage, 0], eye: [C.mid + 0.95, 1.75, -0.7], look: [C.mid - 0.4, 3.0, 0.55], fov: 72, note: 'the cage beam and sheaves from inside' },
  { n: '21', name: 'in-21-gangway', area: 'lift', at: [C.mid, M, 0], eye: [C.mid + 0.4, M + 1.65, 0.1], look: [LAYOUT.hatch.x, M + 1.1, 0], fov: 68, note: 'the gangway from the cage at the top' },
  { n: '22', name: 'in-22-hatch', area: 'airlock', at: [-1.3, M, 0], eye: [-0.95, M + 1.62, 0.45], look: [-HALF.mid, M + 1.15, 0], fov: 68, note: 'the padded hatch from the airlock' },
  { n: '21', name: 'in-21-suits', area: 'airlock', at: [-1.3, M, 0], eye: [-1.4, M + 1.62, -0.95], look: [-1.62, M + 1.1, 1.45], fov: 72, note: 'a suit on its stand' },
  { n: '22', name: 'in-22-keypad', area: 'airlock', at: [-1.3, M, 0], eye: [-1.75, M + 1.6, 0.2], look: [-0.86, M + 1.25, 0.6], fov: 68, note: 'the keypad panel and inner hatch' },
];

// The frame for `n`, and its width at the shots' height.
function frameOf(n) {
  const frames = path.join(REFS, 'frames');
  const ref = existsSync(frames) ? readdirSync(frames).find((f) => f.startsWith(`${n}-`) && f.endsWith('.jpg')) : null;
  if (!ref) return null;
  const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', path.join(frames, ref)], { encoding: 'utf8' }).trim().split(' ').map(Number);
  return { file: path.join(frames, ref), name: ref.replace(/\.jpg$/, ''), width: Math.max(400, Math.min(1600, Math.round((H * w) / h))) };
}

// The pair for a shot: its frame on the left and the shot on the right, unlabelled (this machine's
// ImageMagick has no font to letter with).
function pair(n, name, ours) {
  const ref = frameOf(n);
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${name}.jpg`);
  execFileSync('magick', ['(', ref.file, '-resize', `x${H}`, ')', '(', ours, '-resize', `x${H}`, ')', '-background', '#111111', '-splice', '8x0', '+append', '-quality', '88', out]);
  return out;
}

// Hide or show every HTML overlay: only the world's canvas is in the picture.
const bare = (page, hide) => page.evaluate((hidden) => {
  const view = document.getElementById('view');
  for (const el of document.body.querySelectorAll('*')) if (el !== view && !el.contains(view)) el.style.visibility = hidden ? 'hidden' : '';
}, hide);

// Hold the camera at a view from now on, in whatever coordinates the scene drawn is in, before every
// picture taken with it, the windows' pass included.
const pin = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { camera, renderer, voyage } = w;
  w.pinned = v;
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const place = () => {
    const p = w.pinned;
    if (!p) return;
    camera.position.set(...p.eye);
    camera.up.set(0, 1, 0);
    camera.lookAt(...p.look);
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
    return render(scene, cam);
  };
}, view);

export default async ({ page, wait, shot }) => {
  const dir = path.resolve(process.argv[4] || path.join(LANE, '..', 'ours-lift'));
  const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
  const wanted = (name) => !only || only.has(name);
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'heron'), null, { timeout: 90000 });
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  const made = [];

  // Outside, on the berth: the other ships hidden, the lift posed, the camera in the hull's frame.
  const outside = OUTSIDE.filter((v) => wanted(v.n === 'stowed' ? 'stowed' : `out-${v.n}`));
  if (outside.length) {
    const found = await page.evaluate(async () => {
      const w = window.herdrWorld;
      const key = w.sorties.list().find((s) => s.id === 'heron').key;
      const craft = w.sorties.craft(key).craft;
      w.heronLift = { key, craft, own: craft.userData.parts?.lift, lift: await import('/world/ships/heron/lift.js') };
      w.heronHidden = [];
      for (const s of w.sorties.list()) {
        const other = s.key === key ? null : w.sorties.craft(s.key)?.craft;
        if (other?.visible) {
          other.visible = false;
          w.heronHidden.push(other);
        }
      }
      return { key, lift: !!w.heronLift.own?.cage };
    });
    console.log('berthed', JSON.stringify(found));
    if (!found.lift) throw new Error('FAILED: no lift parts on the berthed hull');
    await pin(page, null);
    await bare(page, true);
    for (const view of outside) {
      const ref = frameOf(view.n);
      await page.setViewportSize({ width: ref ? ref.width : 900, height: H });
      await page.evaluate((v) => {
        const w = window.herdrWorld;
        const { craft, own, lift } = w.heronLift;
        lift.stow(0, own, {}, true, v.k);
        craft.updateMatrixWorld(true);
        const at = (p) => craft.localToWorld(new craft.position.constructor(...p)).toArray();
        w.pinned = { eye: at(v.eye), look: at(v.look), fov: v.fov };
      }, view);
      await wait(1200);
      const name = view.n === 'stowed' ? 'stowed' : `out-${view.n}`;
      const file = await shot(name);
      made.push([view.n, name, file ?? path.join(dir, `${name}.png`), view.note]);
    }
    await page.evaluate(() => {
      const w = window.herdrWorld;
      const { own, lift } = w.heronLift;
      lift.stow(0, own, {}, true, 1);
      for (const o of w.heronHidden ?? []) o.visible = true;
      w.pinned = null;
    });
  }

  // Inside: dropped into each area, stood where the view wants the cage, the camera held.
  const inside = INSIDE.filter((v) => wanted(v.name));
  let area = null;
  let dropped = false;
  for (const view of inside) {
    await pin(page, null);
    if (!dropped) {
      await bare(page, false);
      await page.setViewportSize({ width: 1200, height: 800 });
      console.log('drop', view.area, await page.evaluate((a) => window.herdrWorld.voyage.drop('heron', a), view.area));
      await until(page, (r) => r.vmode === 'aboard', 90000);
      await wait(2500);
      await closePanel(page);
      dropped = true;
    }
    const ref = frameOf(view.n);
    await page.setViewportSize({ width: ref ? ref.width : 900, height: H });
    await page.evaluate(([at]) => window.herdrWorld.voyage.goTo(at), [view.at]);
    await wait(1200);
    if (view.area !== area && view.area === 'airlock' && process.env.FPS === '1') await fps(page, 'Heron airlock');
    area = view.area;
    await bare(page, true);
    await pin(page, view);
    await wait(1000);
    const file = await shot(view.name);
    made.push([view.n, view.name, file ?? path.join(dir, `${view.name}.png`), view.note]);
  }
  await pin(page, null);
  for (const [n, name, file, note] of made) console.log('pair', pair(n, name, file), note);
};
