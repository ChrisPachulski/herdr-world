// The Trident's galley and crew quarters, shot from the camera places of reference frames 40 and 41
// and of the galley's counter and wall. Pairs go to PAIRS (default ../pairs beside the rig).
//
//   PORT=<port> UNCAP=1 BERTH=trident node run.mjs "" s-trident-quarters.mjs <outdir>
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
  { n: '41', feet: [0.0, 1.85, -9.4], look: [2.2, 2.9, -9.7], zone: 'bunks', note: 'the surveyor booth and its folding doors from the lobby' },
  { n: '41b', feet: [0.0, 1.85, -9.4], look: [-2.2, 2.9, -9.7], zone: 'bunks', note: 'the pilot booth' },
  { n: '40', feet: [1.7, 1.85, -9.6], look: [1.9, 2.6, -10.5], zone: 'bunks', note: 'the surveyor bunk from the booth' },
  { n: '40b', feet: [-1.7, 1.85, -9.6], look: [-1.9, 2.5, -10.5], zone: 'bunks', note: 'the pilot bunk from the booth' },
  { n: 'lobby', feet: [0.0, 1.85, -9.2], look: [0, 2.7, -10.6], zone: 'bunks', note: 'the lobby looking aft' },
  { n: 'gal1', feet: [-1.8, 1.85, -4.9], look: [-2.7, 2.6, -3.3], zone: 'galley', note: 'the galley counter from the opening' },
  { n: 'gal2', feet: [-0.8, 1.85, -4.2], look: [-3.0, 2.6, -3.0], zone: 'galley', note: 'galley counter wide' },
  { n: 'gal3', feet: [-1.6, 1.85, -4.3], look: [0.2, 2.9, -3.5], zone: 'galley', note: 'the galley airlock wall' },
  { n: 'gal4', feet: [-1.0, 1.85, -3.0], look: [-3.0, 2.2, -4.6], zone: 'galley', note: 'galley window' },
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
  const out = path.join(PAIRS, `${n}-quarters-${Date.now()%1000}.jpg`);
  const face = font();
  const label = (words) => [...(face ? ['-font', face] : []), '-gravity', 'north', '-background', '#111111', '-fill', '#F2F2F2', '-pointsize', '20', '-splice', '0x40', '-annotate', '+0+9', words];
  execFileSync('magick', [
    '(', path.join(frames, ref), '-resize', 'x600', ...label(`reference ${ref.replace(/\.jpg$/, '')}`), ')',
    '(', ours, '-resize', 'x600', ...label(`ours ${n}: ${note}`), ')',
    '-background', '#111111', '+append', '-quality', '88', out,
  ]);
  return out;
}

export default async ({ page, wait, shot, stand, look, evalIn }) => {
  console.log('board', JSON.stringify(await board(page, wait, 'trident')));
  let zone = null;
  for (const view of VIEWS) {
    if (ONLY && !ONLY.has(view.n)) continue;
    if (zone !== view.zone) {
      await evalIn((z) => window.herdrWorld.voyage.drop('trident', z), view.zone);
      await until(page, (r) => r.zone === view.zone, 30000);
      await wait(2000);
      zone = view.zone;
    }
    await stand(view.feet);
    await wait(300);
    await look(view.look);
    await wait(1000);
    const file = await shot(`q-${view.n}`);
    console.log('pair', pair(view.n.slice(0, 2), file, view.note), file);
  }
};
