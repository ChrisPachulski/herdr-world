// Keeps sizes.json: each ship's size as the tow (world/tow.js) measures it, for the bridge,
// which cannot build ships. It is what the bridge berths ships by, so a tall ship is never
// put where the tow would have to lift it over another tall one under the ceiling.
//
//   node world/ships/sizes.mjs           check sizes.json is up to date (status 1 if not)
//   node world/ships/sizes.mjs --write   write it again
//
// For each ship, in metres to the centimetre: `fore` and `aft`, how far its nose and tail
// reach from its middle; `half`, its half width; `tall`, its height; `below`, how far it
// reaches under its origin.
import path from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// The hull lettering is drawn on a canvas. Here a canvas that draws nothing stands in, as in check.mjs.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), 'sizes.json');
const { THREE } = await import('../../storyboard/rig.js');
const { SHIPS, buildShip } = await import('./index.js');

const cm = (value) => Math.round(value * 100) / 100;
const sizes = {};
for (const { id } of [...SHIPS].sort((a, b) => a.id.localeCompare(b.id))) {
  const craft = buildShip(id);
  craft.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(craft);
  sizes[id] = { fore: cm(bounds.max.z), aft: cm(-bounds.min.z), half: cm(Math.max(-bounds.min.x, bounds.max.x)), tall: cm(bounds.max.y), below: cm(Math.max(0, -bounds.min.y)) };
}
const text = `${JSON.stringify(sizes, null, 2)}\n`;

if (process.argv.includes('--write')) {
  await writeFile(file, text);
  console.log(`wrote ${Object.keys(sizes).length} ships to ${path.basename(file)}`);
} else {
  const kept = await readFile(file, 'utf8').catch(() => '');
  if (kept === text) {
    console.log(`PASS ${path.basename(file)} matches all ${Object.keys(sizes).length} ships`);
  } else {
    console.log(`FAIL ${path.basename(file)} is out of date: run node world/ships/sizes.mjs --write`);
    process.exitCode = 1;
  }
}
