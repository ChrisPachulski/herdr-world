// Matched shots of the Spindle's hull, one for each outside frame of its reference board
// (refs/spindle/board.md: 01 to 20, 40, 42 to 44; the inside, 21 to 39 and 41, is p-inside.mjs), and the pairs: the reference left, ours right.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-hull.mjs <outdir>
//
// The camera is put where each frame's camera stands, in the ship's own coordinates (nose +z,
// port +x), by a pose laid over the main camera just before each picture is drawn. The ship rests
// on its berth; for the lift's frames its pad is lowered on its threads (hull.js hang), and for
// the burn its engines, core and lift thrusters are lit (hull.js look), both straight on the
// hull's parts in the page, nothing sent to the bridge. Frames marked `alone` draw only this ship,
// for cameras a back-row berth would put behind the hangar's wall or in the next row. Pairs go to <outdir>/pairs/<NN>.jpg;
// ONLY=01,05 takes just those.
import path from 'node:path';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SHIP, berthHere } from './w-spindle.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const BASE = path.resolve(here, '..');                                    // the ship's scratch folder
const REFS = process.env.REFS || path.join(BASE, '..', 'refs', SHIP);

const FRAMES = {
  '01': { stage: 'rest', at: [24, 1.6, -5], look: [0, 4.6, 0.5], fov: 50, ref: 'E-3, disc on its body, port profile', ours: 'port profile from below, the platters on the spine' },
  '02': { stage: 'rest', at: [15, 19, 17], look: [0, 4.5, 0], fov: 50, ref: 'E-3 from above, port front three-quarter', ours: 'from above, port front three-quarter' },
  '03': { stage: 'rest', alone: true, at: [0, 2.2, 32], look: [0, 4.8, 0], fov: 36, ref: 'E-3 head-on, disc like a lid', ours: 'head-on, the platters behind the nose' },
  '04': { stage: 'pad', at: [13, 1.7, 15], look: [0, 3.2, 2], fov: 62, ref: 'E-3 landed, stair at the forward door', ours: 'landed, the lift pad down at the way aboard' },
  '05': { stage: 'rest', at: [0, 7.5, 18], look: [0, 4.6, 6], fov: 50, ref: 'Shuttle nose-on from above, black nose and window frames', ours: 'nose-on from above: cap, canopy frames' },
  '06': { stage: 'rest', alone: true, at: [13, 11, -21], look: [0, 4.5, -3], fov: 52, ref: 'Shuttle port rear three-quarter, engines', ours: 'port rear three-quarter from above' },
  '07': { stage: 'rest', at: [32, 4.5, 1.2], look: [0, 4.5, 1.2], fov: 36, ref: 'Shuttle port profile, markings', ours: 'port profile, level: name, ports, belly' },
  '08': { stage: 'rest', at: [0, 27, -1.2], look: [0, 4.5, 1.2], fov: 58, ref: 'Shuttle from above, nose up the frame', ours: 'from above, nose up the frame', up: [0, 0, 1] },
  '09': { stage: 'rest', at: [-3.2, 0.7, 7], look: [0, 3.6, 3.5], fov: 72, ref: 'Shuttle belly tiles, close', ours: 'the tiled belly and the lift surround, from below' },
  '10': { stage: 'rest', alone: true, at: [0, 1.8, -21], look: [0, 4.6, -10.7], fov: 32, ref: 'Shuttle tail: three engines, one high two low', ours: 'the tail from behind and below: the three bells' },
  '11': { stage: 'rest', alone: true, at: [11, 11, -15], look: [0, 4.8, -6.5], fov: 40, ref: 'Hubble, long banded body in foil', ours: 'the aft spine in foil, its bands, the dish' },
  '12': { stage: 'rest', alone: true, at: [0, 20, -27], look: [0, 4.5, 3], fov: 45, ref: 'ISS, modules threaded on one truss', ours: 'the spine from behind and above, platters threaded on it' },
  '13': { stage: 'rest', at: [6.0, 5.4, -0.15], look: [0, 5.0, -0.15], fov: 34, ref: 'Hall thruster plume, blue-violet, white core', ours: 'the lit core between platters II and III, close' },
  '14': { stage: 'rest', at: [2.6, 4.0, 15.2], look: [0, 4.6, 11.5], fov: 50, ref: 'SR-71 inlet spike, a cone with a metal tip', ours: 'the needle nose and its probe, close' },
  '15': { stage: 'rest', at: [-4.5, 7.5, 12], look: [0, 6.2, 8], fov: 45, ref: 'SR-71 front three-quarter, canopies', ours: 'the canopy from the front, above' },
  '16': { stage: 'rest', at: [6.5, 1.1, 12.5], look: [1.2, 1.4, 7.5], fov: 60, ref: 'Apollo LM, splayed legs on dish footpads', ours: 'the fore legs on their dish pads, low from the front' },
  '17': { stage: 'rest', at: [-7, 1.4, -11], look: [-1, 1.0, -1], fov: 55, ref: 'JetRangers on skids and cross tubes', ours: 'the two skids on their cross tubes, low from behind' },
  '18': { stage: 'pad', at: [5.5, 1.2, 9.2], look: [0, 2.2, 4.6], fov: 60, ref: 'Sky crane lowering its load on three threads', ours: 'the pad down on the deck on its three threads' },
  '19': { stage: 'pad', at: [1.4, 0.4, 6.4], look: [0, 3.9, 4.6], fov: 75, ref: 'Sky crane bridles, looking up', ours: 'looking up the three threads to the lit opening' },
  '20': { stage: 'pad', at: [17, 1.2, 9], look: [0, 3.4, 3.5], fov: 50, ref: 'Hoist cable from a hovering helicopter', ours: 'the whole ship above the lowered pad' },
  '40': { stage: 'rest', at: [4, 6.8, 7.5], look: [0, 5, 2.6], fov: 45, ref: 'Voyager Golden Record', ours: 'platter I\'s face: tracks, numeral, rim band' },
  '42': { stage: 'hover', at: [13, 1.6, 9], look: [0, 2.4, -1], fov: 58, ref: 'Harrier hovering off a deck, exhaust blown flat across it', ours: 'lifting off the berth: lift thrusters lit, their wash across the deck' },
  '43': { stage: 'launch', at: [15, 1.2, -9], look: [0, 5.2, -3], fov: 58, ref: 'Shuttle lift-off: white-gold flame, smoke below', ours: 'climbing off the berth: engines, core and lift thrusters burning' },
  '44': { stage: 'burn', alone: true, at: [5, 3.0, -24], look: [0, 4.8, -12.5], fov: 42, ref: 'RS-25 engine bell firing', ours: 'the bells burning, close behind' },
};

// The labels' font, found at run time: FONT, or a common system one.
export function font() {
  const roots = [process.env.FONT, path.join('/System', 'Library', 'Fonts', 'Supplemental', 'Arial Bold.ttf'), path.join('/Library', 'Fonts', 'Arial Bold.ttf'), path.join('/usr', 'share', 'fonts', 'truetype', 'dejavu', 'DejaVuSans-Bold.ttf')];
  return roots.find((f) => f && existsSync(f)) ?? null;
}

// One pair: the reference left, ours right, each 600 px high under a label strip.
export function pair(nn, frame, ours, out, face) {
  const ref = readdirSync(path.join(REFS, 'frames')).find((f) => f.startsWith(`${nn}-`));
  const half = (img, label, tone) => {
    const w = Number(execFileSync('magick', [img, '-resize', 'x600', '-format', '%w', 'info:'], { encoding: 'utf8' }).trim());
    return ['(', img, '-resize', 'x600', '(', '-size', `${w}x64`, '-background', tone, '-fill', 'white', ...(face ? ['-font', face] : []), '-pointsize', '19', '-gravity', 'center', `caption:${label}`, ')', '+swap', '-append', ')'];
  };
  const left = half(path.join(REFS, 'frames', ref), `REFERENCE ${nn}: ${frame.ref}`, '#1E2A36');
  const right = half(ours, `OURS ${nn}: ${frame.ours}`, '#183A2A');
  execFileSync('magick', [...left, ...right, '-background', '#0A0D10', '-gravity', 'north', '+append', '-quality', '88', out]);
}

export default async ({ page, wait, shot }) => {
  const by = await berthHere(page);
  console.log(`berthed by the ${by}`);
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await wait(800);
  await page.evaluate((id) => {
    const w = window.herdrWorld;
    const V = w.camera.position.constructor;
    const s = w.sorties.list().find((e) => e.id === id);
    const craft = w.sorties.craft(s.key).craft;
    craft.updateWorldMatrix(true, false);
    window.__craft = craft;
    window.__home = craft.matrixWorld.clone();
    const r = w.renderer;
    const draw = r.render.bind(r);
    r.render = (scene, cam) => {
      const p = window.__pose;
      if (p && cam === w.camera) {
        const m = window.__home;
        cam.position.copy(new V(...p.at).applyMatrix4(m));
        cam.up.copy(new V(...(p.up ?? [0, 1, 0])).transformDirection(m));
        cam.lookAt(new V(...p.look).applyMatrix4(m));
        if (cam.fov !== p.fov) {
          cam.fov = p.fov;
          cam.updateProjectionMatrix();
        }
      }
      const kept = window.__hold;
      if (kept) kept();
      if (!p?.alone || cam !== w.camera) return draw(scene, cam);
      // Only this ship is drawn: a back-row berth puts the hangar's wall behind the tail and the
      // front row before the nose, where these cameras stand.
      const mine = window.__mine ?? (window.__mine = new Set());
      if (!mine.size) window.__craft.traverse((o) => mine.add(o));
      const hidden = [];
      scene.traverse((o) => {
        if ((o.isMesh || o.isSprite || o.isLine || o.isPoints) && o.visible && !mine.has(o)) {
          o.visible = false;
          hidden.push(o);
        }
      });
      const made = draw(scene, cam);
      for (const o of hidden) o.visible = true;
      return made;
    };
  }, SHIP);
  await page.addStyleTag({ content: '#compass, #link, #new-space, #keys, #crosshair, #target, #control-tip, #toast, #enter, #panel, #cockpit, #skip, #orbit { visibility: hidden !important; }' });
  // What the hull shows: at rest, the pad lowered, or burning; held every picture.
  const stage = (name) => page.evaluate(async (n) => {
    const hull = await import('/world/ships/spindle/hull.js');
    const { DROP } = await import('/world/ships/spindle/plan.js');
    const parts = window.__craft.userData.parts;
    // Off the berth (hover, launch) the ship is lifted in the page, its wash kept on the deck.
    const craft = window.__craft;
    window.__baseY ??= craft.position.y;
    const rise = n === 'hover' ? 1.6 : n === 'launch' ? 4.5 : 0;
    const lit = { burn: { core: 1, engines: 1, lifters: 1 }, hover: { core: 0.8, engines: 0.05, lifters: 1 }, launch: { core: 1, engines: 1, lifters: 1 } }[n] ?? { core: 0.3, engines: 0.05, lifters: 0 };
    window.__hold = () => {
      craft.position.y = window.__baseY + rise;
      craft.updateMatrixWorld(true);
      hull.hang(parts, n === 'pad' ? DROP : 0);
      hull.look(parts, { spin: [0, 0.4, 0.8, 1.2, 1.6], ...lit });
      if (parts.wash) parts.wash.position.y = 0.05 - rise / craft.scale.y;
    };
  }, name);
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  for (const nn of Object.keys(FRAMES)) {
    if (only && !only.includes(nn)) continue;
    const f = FRAMES[nn];
    await stage(f.stage);
    await page.evaluate((x) => { window.__pose = x; }, { at: f.at, look: f.look, fov: f.fov, up: f.up ?? null, alone: f.alone ?? false });
    await wait(600);
    await shot(nn);
  }
  await page.evaluate(() => {
    window.__pose = null;
    window.__hold = null;
    if (window.__baseY !== undefined) window.__craft.position.y = window.__baseY;
    window.herdrWorld.camera.up.set(0, 1, 0);
  });
  const out = path.resolve(process.argv[4]);
  const pairs = path.join(out, 'pairs');
  mkdirSync(pairs, { recursive: true });
  const face = font();
  for (const nn of Object.keys(FRAMES)) {
    const mine = path.join(out, `${nn}.png`);
    if ((only && !only.includes(nn)) || !existsSync(mine)) continue;
    pair(nn, FRAMES[nn], mine, path.join(pairs, `${nn}.jpg`), face);
    console.log(`pair ${path.join(pairs, `${nn}.jpg`)}`);
  }
};
