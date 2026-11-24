// Matched pairs for any ship: for each board frame NN, the reference frame left and our shot right,
// both 600 px high, each half labelled. A frame the ship's matched-shot script lists in its MISSING
// export (p-<ship>.mjs, here beside this file) is labelled "missing" with the nearest place shot.
//
//   node pairs.mjs <ship> [<ship dir>]      (default ship dir: ~/herdr-ships/<ship>)
//
// Reads <ship dir>/../refs/<ship>/frames/NN-*.jpg and <ship dir>/ours/NN.png; writes
// <ship dir>/pairs/NN.jpg.
import path from 'node:path';
import os from 'node:os';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ship = process.argv[2];
if (!ship) {
  console.error('usage: node pairs.mjs <ship> [<ship dir>]');
  process.exit(2);
}
const dir = path.resolve(process.argv[3] ?? path.join(os.homedir(), 'herdr-ships', ship));
const refs = path.join(dir, '..', 'refs', ship, 'frames');
const script = path.join(here, `p-${ship}.mjs`);
const missing = existsSync(script) ? (await import(pathToFileURL(script).href)).MISSING ?? {} : {};
const fonts = ['/System/Library/Fonts/Supplemental/Arial.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'];
const font = fonts.find((f) => existsSync(f)) ?? 'DejaVu-Sans';
mkdirSync(path.join(dir, 'pairs'), { recursive: true });

const half = (file, label) => ['(', file, '-resize', 'x600', '-gravity', 'NorthWest', '-font', font, '-pointsize', '24',
  '-fill', 'white', '-undercolor', '#000000B0', '-annotate', '+12+10', ` ${label} `, ')'];
let made = 0;
for (const name of readdirSync(refs).filter((f) => /^\d\d-.*\.jpg$/.test(f)).sort()) {
  const nn = name.slice(0, 2);
  const ours = path.join(dir, 'ours', `${nn}.png`);
  if (!existsSync(ours)) {
    console.log(`FAILED: no ${ours}`);
    continue;
  }
  const note = missing[nn] ? `ours ${nn} -- missing: ${missing[nn]}` : `ours ${nn}`;
  const out = path.join(dir, 'pairs', `${nn}.jpg`);
  execFileSync('magick', [...half(path.join(refs, name), `reference ${name.replace(/\.jpg$/, '')}`), ...half(ours, note),
    '-background', '#111', '+append', '-quality', '88', out]);
  made += 1;
  console.log(`pair ${out}`);
}
console.log(`${made} pairs`);
