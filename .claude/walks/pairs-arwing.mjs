// Rebuild every pair of the Arwing's board from the shots already taken (p-arwing.mjs), with no
// browser: for each frame, the frame left and our shot right, labelled as p-arwing.mjs labels them.
//
//   LANE=<worktree> node pairs-arwing.mjs [<ours dir>]
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pair, VIEWS } from './p-arwing.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const dir = path.resolve(process.argv[2] || path.join(HERE, '..', 'ours'));
for (const [n, label] of Object.entries(VIEWS).sort((a, b) => a[0].localeCompare(b[0]))) {
  const ours = path.join(dir, `${n}.png`);
  console.log(n, existsSync(ours) ? pair(n, ours, label) : 'FAILED: no shot');
}
