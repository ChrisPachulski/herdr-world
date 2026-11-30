// Two runs of w-truth3.mjs compared pixel by pixel: where the second is nearer the truth than the
// first, and where further.
//
//   node truth-compare.mjs <dir of the first> <mode> <dir of the second> <mode> [out dir]
//
// For each spot both have: the glass's pixels, each run's mean distance from the truth (of 255),
// and the pixels the second has nearer or further by more than BY (default 4). The hall is live
// (a bay door lit in one run and dark in the next), so a pixel whose truth differs between the two
// runs by more than SAME (default 12, the mean over its three colours) is another scene: counted
// as "changed" and left out of the rest. The same run made twice gives the capture's own noise.
// With an out dir, <spot>-further.ppm: red where further, green where nearer, blue where the scene
// changed, grey as far as the second is.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';

const [dirA, modeA, dirB, modeB, out] = process.argv.slice(2);
if (!dirA || !modeA || !dirB || !modeB) {
  console.error('usage: node truth-compare.mjs <dir> <mode> <dir> <mode> [out dir]');
  process.exit(2);
}
const BY = Number(process.env.BY || 4);
const SAME = Number(process.env.SAME || 12);
const read = (file) => { try { return readFileSync(file); } catch { return null; } };
const size = JSON.parse(readFileSync(path.join(dirB, 'truth.json'), 'utf8'));
if (out) mkdirSync(out, { recursive: true });
for (const file of readdirSync(dirA).filter((name) => name.endsWith('-' + modeA + '.err')).sort()) {
  const spot = file.slice(0, -('-' + modeA + '.err').length);
  let a;
  let b;
  try { a = readFileSync(path.join(dirA, file)); b = readFileSync(path.join(dirB, spot + '-' + modeB + '.err')); } catch { continue; }
  if (a.length !== b.length) { console.log('COMPARE', spot, 'sizes differ'); continue; }
  const [W, H] = size.rows[spot]?.[modeB]?.size ?? [1280, a.length / 1280];
  const map = out ? Buffer.alloc(W * H * 3) : null;
  const ta = read(path.join(dirA, spot + '-' + modeA + '.truth'));
  const tb = read(path.join(dirB, spot + '-' + modeB + '.truth'));
  const scenes = ta && tb && ta.length === a.length * 3 && tb.length === ta.length;
  let n = 0; let sumA = 0; let sumB = 0; let nearer = 0; let further = 0; let worst = 0; let changed = 0;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] === 255 || b[i] === 255) continue;
    if (scenes && Math.abs(ta[i * 3] - tb[i * 3]) + Math.abs(ta[i * 3 + 1] - tb[i * 3 + 1]) + Math.abs(ta[i * 3 + 2] - tb[i * 3 + 2]) > SAME * 3) {
      changed += 1;
      if (map) { const o = ((H - 1 - Math.floor(i / W)) * W + (i % W)) * 3; map[o] = 30; map[o + 1] = 60; map[o + 2] = 220; }
      continue;
    }
    n += 1; sumA += a[i]; sumB += b[i];
    if (b[i] < a[i] - BY) nearer += 1;
    if (b[i] > a[i] + BY) { further += 1; worst += b[i] - a[i]; }
    if (map) {
      const o = ((H - 1 - Math.floor(i / W)) * W + (i % W)) * 3;
      if (b[i] > a[i] + BY) { map[o] = 255; map[o + 1] = 30; map[o + 2] = 30; } else if (b[i] < a[i] - BY) { map[o] = 30; map[o + 1] = 200; map[o + 2] = 30; } else map[o] = map[o + 1] = map[o + 2] = 40 + (b[i] >> 1);
    }
  }
  console.log('COMPARE', spot, JSON.stringify({ pixels: n, changed: scenes ? changed : null, first: n ? +(sumA / n).toFixed(2) : null, second: n ? +(sumB / n).toFixed(2) : null, nearer, further, furtherBy: further ? +(worst / further).toFixed(1) : 0 }));
  if (map) writeFileSync(path.join(out, spot + '-further.ppm'), Buffer.concat([Buffer.from('P6\n' + W + ' ' + H + '\n255\n'), map]));
}
