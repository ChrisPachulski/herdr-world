// The Trident's survey bay, shot from where the camera of each of its reference frames stands
// (refs/trident/board.md, frames 35 to 39), and the bay's own fittings: the ladder well from below,
// the seat at the port station, the launch tube worked. Each shot is put beside its frame in
// PAIRS (default ../pairs beside the rig) as <n>-bay.jpg. The berth is this page's own when no
// bridge berths a Trident (BERTH=trident). Copy it into the rig and run it from there:
//
//   PORT=<port> UNCAP=1 BERTH=trident node run.mjs "" s-trident-bay.mjs <outdir>
//
// ONLY=<name,name,...> shoots only those views.
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { until, board, fps } from './common.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', 'trident');
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');

// Where the owner stands in the bay (feet, the floor at 1.85) and the point they look at, for each
// frame; the eye is 1.7 m over the feet.
const VIEWS = [
  { n: '35', feet: [1.05, 1.85, -4.95], look: [3.1, 3.05, -5.75], note: 'the port operator station by its window' },
  { n: '36', feet: [-0.95, 1.85, -6.5], look: [2.45, 2.7, -7.7], note: 'the port rack from the aisle' },
  { n: '37', feet: [0.35, 1.85, -6.75], look: [-1.3, 2.35, -7.9], note: 'the launch tube on its floor mount' },
  { n: '38', feet: [0.8, 1.85, -4.95], look: [-0.1, 2.9, -9.0], note: 'the bay looking aft to the hatch' },
  { n: '39', feet: [0.15, 1.85, -7.1], look: [0, 2.75, -9.0], note: 'the aft hatch in its blue surround' },
  { n: 'well', feet: [0.1, 1.85, -4.95], look: [0, 4.3, -5.95], note: 'the ladder and the well from below' },
  { n: 'fore', feet: [0.2, 1.85, -8.5], look: [0.2, 2.9, -4.7], note: 'the bay looking forward' },
  { n: 'stbd', feet: [0.7, 1.85, -6.2], look: [-2.5, 2.8, -7.8], note: 'the starboard rack and the sondes' },
];
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;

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

// The pair for frame `n`: the frame and our shot, both 600 px high, side by side.
function pair(n, ours, note) {
  const frames = path.join(REFS, 'frames');
  const ref = existsSync(frames) ? readdirSync(frames).find((f) => f.startsWith(`${n}-`)) : null;
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${n}-bay.jpg`);
  const face = font();
  const label = (words) => [...(face ? ['-font', face] : []), '-gravity', 'north', '-background', '#111111', '-fill', '#F2F2F2', '-pointsize', '20', '-splice', '0x40', '-annotate', '+0+9', words];
  execFileSync('magick', [
    '(', path.join(frames, ref), '-resize', 'x600', ...label(`reference ${ref.replace(/\.jpg$/, '')}`), ')',
    '(', ours, '-resize', 'x600', ...label(`ours ${n}: ${note}`), ')',
    '-background', '#111111', '+append', '-quality', '88', out,
  ]);
  return out;
}

export default async ({ page, wait, shot, press, stand, look, evalIn }) => {
  console.log('board', JSON.stringify(await board(page, wait, 'trident')));
  await evalIn(() => window.herdrWorld.voyage.drop('trident', 'bay'));
  const inside = await until(page, (r) => r.zone === 'bay', 30000);
  console.log('in the bay', inside.zone);
  await wait(2500);
  for (const view of VIEWS) {
    if (ONLY && !ONLY.has(view.n)) continue;
    await stand(view.feet);
    await wait(300);
    await look(view.look);
    await wait(1200);
    const file = await shot(`bay-${view.n}`);
    console.log('pair', pair(view.n, file, view.note));
  }
  if (!ONLY || ONLY.has('fps')) {
    await stand([0, 1.85, -4.95]);
    await look([0, 2.9, -9.0]);
    await wait(1500);
    await fps(page, 'Trident: the bay looking aft');
  }
  if (!ONLY || ONLY.has('tube')) {
    await stand([0.35, 1.85, -6.9]);
    await look([-1.25, 2.6, -8.0]);
    await wait(600);
    await press('trident-tube');
    await wait(900);
    await shot('bay-tube-open');
    await wait(2600);
    console.log('tube tip', await evalIn(() => window.herdrWorld.voyage.report().cabin?.pointing ?? null));
  }
  if (!ONLY || ONLY.has('seat')) {
    await stand([1.2, 1.85, -5.0]);
    await wait(300);
    await press('trident-station-port');
    await wait(2500);
    await evalIn(() => {
      document.getElementById('panel-close')?.click();
      document.activeElement?.blur?.();
    });
    await wait(1500);
    await shot('bay-seat-port');
    await page.keyboard.press('Escape');
    await wait(1200);
  }
};
