// Matched shots of the Heron's engine end and its ground equipment (engine.js), each beside the
// frame of the reference board (refs/heron/board.md) it answers: the base, the bell and the verniers
// from below (09); the fins, the bell and the ground equipment on the berth (13); the vapour before
// ignition (43); ignition on the berth (04); the sparks as it lifts off (40); the plume as long as
// the ship at full thrust (34); the landing burn over the deck (39), settling into its dust (35); the
// legs taking the load as the engine is cut, and the bell after the cut (42); a burn in vacuum from
// astern (41); and the thruster puffs at the quads (no frame: 08 and 11 show the quads). The berthed
// hull is held in each state of plan.js flightState by calling engine.burn on its own parts in this
// page, lifted off its berth where the frame has it flying (its ground groups left on the deck, its
// lift folded away as it is in flight), and the camera held at the frame's view. Nothing reaches the
// bridge. `key` names a second shot paired with the same frame.
//
//   cp p-heron-engine.mjs <rig> && cd <rig> && BERTH=heron PORT=<port> UNCAP=1 node run.mjs "" p-heron-engine.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those. Pairs go to PAIRS (default ../engine-pairs beside the rig), the
// frames are read from REFS (default ../../refs/heron). FPS=1 also reads the frame rate, the draw calls
// and the triangles at each view, after its shot (common.mjs fps).
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fps } from './common.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', 'heron');
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'engine-pairs');
const H = 600;                                                      // every shot's height; its width follows its frame

// Each view: the frame, the state the engine is held in, how high the hull is lifted off its berth,
// and the camera in the hull's coordinates (the berth's deck y = 0, the canopy +z, the lift -x).
// `space` hides everything but the hull against black.
const VIEWS = [
  { n: '09', state: { phase: 'docked' }, eye: [3.2, 0.22, 4.6], look: [0, 1.45, 0], fov: 60, note: 'cold on the berth, the base from below' },
  { n: '13', state: { phase: 'docked' }, eye: [9.5, 1.6, 7.5], look: [1.2, 1.5, -1.2], fov: 55, note: 'the engine end and the ground equipment on the berth' },
  { n: '43', state: { phase: 'lift', flight: 0.1 }, eye: [10, 1.5, 8.5], look: [0, 1.6, 0], fov: 50, note: 'venting before ignition' },
  { n: '04', state: { phase: 'lift', flight: 0.3 }, eye: [4, 1.2, 22], look: [0, 6, 0], fov: 42, note: 'ignition on the berth' },
  { n: '40', state: { phase: 'lift', flight: 0.45 }, lift: 1.2, eye: [14, 2.2, 16], look: [0, 3.5, 0], fov: 45, note: 'lifting off, sparks from the plate' },
  { n: '34', state: { phase: 'lift', flight: 0.62 }, lift: 14, stow: true, eye: [6, 9, 52], look: [0, 13, 0], fov: 48, note: 'full thrust, 14 m up, the plume to the deck' },
  { n: '39', state: { phase: 'land', flight: 0.4 }, lift: 6.5, stow: true, eye: [0.5, 2, 17], look: [0, 4.5, 0], fov: 55, note: 'the landing burn over the deck' },
  { n: '35', state: { phase: 'land', flight: 0.12 }, lift: 1.2, stow: true, eye: [10, 1, 30], look: [0, 5, 0], fov: 35, note: 'settling into its dust' },
  { n: '42', state: { phase: 'land', flight: 0.06 }, lift: 0.08, stow: true, eye: [2, 3, 40], look: [0, 6, 0], fov: 36, note: 'touchdown, the legs taking the load' },
  { n: '42', key: '42-cut', state: { phase: 'land', flight: 0.01 }, stow: true, eye: [3.2, 0.3, 4.6], look: [0, 1.2, 0], fov: 60, note: 'the engine cut, the bell still hot' },
  { n: '41', state: { phase: 'jump', main: 1, rcs: 0, stroke: 0 }, lift: 8, space: true, stow: true, eye: [5, 1.0, 7], look: [0, 6.5, 0], fov: 50, note: 'a burn in vacuum, from astern' },
  { n: '08', state: { phase: 'orbit', rcs: 0.4, stroke: 0 }, eye: [6.5, 13.4, 6.5], look: [0, 15.2, 0], fov: 45, t: 0.05, note: 'the thruster quads firing' },
];

// Hide every HTML overlay: only the world's canvas is in the picture.
const bare = (page) => page.evaluate(() => {
  const view = document.getElementById('view');
  for (const el of document.body.querySelectorAll('*')) if (el !== view && !el.contains(view)) el.style.visibility = 'hidden';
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

// The frame for `n`, and its width at the shots' height.
function frameOf(n) {
  const frames = path.join(REFS, 'frames');
  const ref = readdirSync(frames).find((f) => f.startsWith(`${n}-`) && f.endsWith('.jpg'));
  if (!ref) return null;
  const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', path.join(frames, ref)], { encoding: 'utf8' }).trim().split(' ').map(Number);
  return { file: path.join(frames, ref), name: ref.replace(/\.jpg$/, ''), width: Math.max(400, Math.min(1600, Math.round((H * w) / h))) };
}

// The pair for frame `n`: the frame and our shot side by side, each labelled over its top.
function pair(n, ours, note, key = n) {
  const ref = frameOf(n);
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${key}.jpg`);
  const face = font();
  const label = (words, wide) => [...(face ? ['-font', face] : []), '-gravity', 'north', '-background', '#111111', '-fill', '#F2F2F2', '-pointsize', String(Math.max(11, Math.min(20, Math.floor((wide - 16) / (words.length * 0.6))))), '-splice', '0x40', '-annotate', '+0+10', words];
  execFileSync('magick', [
    '(', ref.file, '-resize', `x${H}`, ...label(`reference ${ref.name}`, ref.width), ')',
    '(', ours, '-resize', `x${H}`, ...label(`ours ${key} (${note})`, ref.width), ')',
    '-background', '#111111', '+append', '-quality', '88', out,
  ]);
  return out;
}

const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const chosen = (v) => !ONLY || ONLY.has(v.n) || ONLY.has(v.key);

// The pairs again from shots already taken in `dir`, with no browser:
//   node -e "import('./p-heron-engine.mjs').then((m) => m.remake('<ours dir>'))"
export function remake(dir) {
  for (const view of VIEWS) {
    const key = view.key ?? view.n;
    const file = path.join(dir, `${key}.png`);
    if (existsSync(file)) console.log('pair', pair(view.n, file, view.note, key));
  }
}

export default async ({ page, wait, shot }) => {
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours-engine'));
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'heron'), null, { timeout: 90000 });
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  // The berthed hull, its engine's parts and where it stands, and the camera held from now on.
  const found = await page.evaluate(async () => {
    const w = window.herdrWorld;
    const key = w.sorties.list().find((s) => s.id === 'heron').key;
    const craft = w.sorties.craft(key).craft;
    craft.updateMatrixWorld(true);
    w.heron = { key, craft, home: craft.position.clone(), own: craft.userData.parts?.engine, lifted: craft.userData.parts?.lift, engine: await import('/world/ships/heron/engine.js'), plan: await import('/world/ships/heron/plan.js'), lift: await import('/world/ships/heron/lift.js') };
    // Where each ground group hangs, to put it back exactly: re-attaching it to a lifted hull would
    // carry it down by the lift when the hull goes home.
    const own = w.heron.own;
    w.heron.grounds = own ? [own.ground, own.deck].map((o) => ({ o, parent: o.parent, at: o.position.clone(), turn: o.quaternion.clone(), size: o.scale.clone() })) : [];
    w.heron.restore = () => {
      for (const { o, parent, at, turn, size } of w.heron.grounds) {
        parent.add(o);
        o.position.copy(at);
        o.quaternion.copy(turn);
        o.scale.copy(size);
      }
    };
    const { camera, renderer } = w;
    const render = renderer.render.bind(renderer);
    renderer.render = (scene, cam) => {
      const p = w.pinned;
      if (p && cam === camera) {
        camera.position.set(...p.eye);
        camera.up.set(0, 1, 0);
        camera.lookAt(...p.look);
        if (camera.fov !== p.fov) {
          camera.fov = p.fov;
          camera.updateProjectionMatrix();
        }
        camera.updateMatrixWorld(true);
      }
      return render(scene, cam);
    };
    return { key, parts: Object.keys(craft.userData.parts ?? {}), engine: !!craft.userData.parts?.engine };
  });
  console.log('berthed', JSON.stringify(found));
  if (!found.engine) throw new Error('FAILED: no engine parts on the berthed hull');
  await bare(page);
  const made = [];
  for (const view of VIEWS.filter(chosen)) {
    const ref = frameOf(view.n);
    await page.setViewportSize({ width: ref ? ref.width : 900, height: H });
    const told = await page.evaluate((v) => {
      const w = window.herdrWorld;
      const { craft, home, own, engine, plan, lift, lifted } = w.heron;
      const state = (() => {
        const base = ['jump', 'orbit'].includes(v.state.phase) ? plan.flightState({ phase: v.state.phase }, 3, 0.5) : plan.flightState(v.state, 3);
        return { ...base, ...v.state };
      })();
      // Back on the berth with everything shown, then lifted where the frame has it flying, its
      // ground groups left on the deck.
      for (const o of w.heronHidden ?? []) o.visible = true;
      w.heronHidden = [];
      if (w.heronSky) w.scene.background = w.heronSky;
      craft.position.copy(home);
      w.heron.restore();
      craft.updateMatrixWorld(true);
      const eye = craft.localToWorld(new craft.position.constructor(...v.eye)).toArray();
      const look = craft.localToWorld(new craft.position.constructor(...v.look)).toArray();
      if (v.lift) {
        for (const g of [own.ground, own.deck]) craft.parent.attach(g);
        craft.position.y += v.lift;
        craft.updateMatrixWorld(true);
      }
      // The other ships hidden; in space, everything but the hull, against black.
      const mine = new Set();
      craft.traverse((o) => mine.add(o));
      for (const s of w.sorties.list()) {
        const other = s.key === w.heron.key ? null : w.sorties.craft(s.key)?.craft;
        if (other?.visible) {
          other.visible = false;
          w.heronHidden.push(other);
        }
      }
      if (v.space) {
        w.heronSky ??= w.scene.background;
        w.scene.traverse((o) => {
          if ((o.isMesh || o.isSprite || o.isPoints || o.isLine) && o.visible && !mine.has(o)) {
            o.visible = false;
            w.heronHidden.push(o);
          }
        });
        w.scene.background = new w.scene.background.constructor('#020205');
      }
      lift.stow(0, lifted, {}, true, v.stow ? 0 : 1);
      engine.burn(own, state, v.t ?? 3);
      w.pinned = { eye, look, fov: v.fov };
      return { main: +state.main.toFixed(2), vapour: +state.vapour.toFixed(2), wash: +state.wash.toFixed(2), rcs: state.rcs, stroke: +state.stroke.toFixed(2), shown: engine.shown(own).map((o) => o.name) };
    }, view);
    const key = view.key ?? view.n;
    console.log(key, JSON.stringify(told));
    await wait(1500);
    const file = await shot(key);
    if (process.env.FPS) await fps(page, `Heron engine ${key}: ${view.note}`);
    made.push([view.n, file ?? path.join(dir, `${key}.png`), view.note, key]);
  }
  // Put it back as it stood.
  await page.evaluate(() => {
    const w = window.herdrWorld;
    const { craft, home, own, engine, lift, lifted } = w.heron;
    for (const o of w.heronHidden ?? []) o.visible = true;
    lift.stow(0, lifted, {}, true, 1);
    if (w.heronSky) w.scene.background = w.heronSky;
    craft.position.copy(home);
    w.heron.restore();
    engine.burn(own, { phase: 'docked' }, 0);
    w.pinned = null;
  });
  for (const [n, file, note, key] of made) console.log('pair', pair(n, file, note, key));
};
