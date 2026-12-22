// Faults planted on purpose, one at a time in a copy of this checkout, to show the proving ground
// catches each and names it. The copy is thrown away; nothing here is changed.
//
//   node tests/proving/seeds.mjs            the ones the part with no browser must catch
//   node tests/proving/seeds.mjs --walk     the ones only the walk in the page can
//   node tests/proving/seeds.mjs --walk doors-stay-shut wall-in-a-doorway     these
//
// Exit 0: every one was caught and named. 1: one was missed. 3: one was not run (a busy machine).
import { appendFileSync, constants, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ROOT } from './still.mjs';

// Changes a ship's own object after it is made: `change` is code with the ship as `ship`.
const inShip = (id, change) => (root) => {
  const file = path.join(root, 'world', 'ships', `${id}.js`);
  const source = readFileSync(file, 'utf8');
  if (!source.includes('export default {')) throw new Error(`${id}.js is not written as seeds.mjs expects`);
  writeFileSync(file, `${source.replace('export default {', () => 'const ship = {')}\n${change}\nexport default ship;\n`);
};
// Something done to the built room: `change` has the room's `scene` and its `parts`.
const inRoom = (id, change) => inShip(id, `const plainBuild = ship.interior.build;
ship.interior.build = (scene, ...more) => { const made = plainBuild(scene, ...more); ${change} return made; };`);

// A .glb with an empty chunk on its end that brings it to `bytes`.
function heavier(bytes, to) {
  const extra = Buffer.alloc(to - bytes.length);
  extra.writeUInt32LE(extra.length - 8, 0);
  extra.writeUInt32LE(0x44415053, 4);
  const out = Buffer.concat([bytes, extra]);
  out.writeUInt32LE(out.length, 8);
  return out;
}

export const SEEDS = [
  { id: 'room-drawn-low', ship: 'trident', kind: 'floor', says: /room bay/, plant: inRoom('trident', "scene.children.find((zone) => zone.userData.zone === 'bay').position.y -= 0.1;") },
  { id: 'plan-floor-high', ship: 'manta', kind: 'floor', says: /10 cm under/, plant: inShip('manta', 'for (const shape of ship.interior.plan.areas.at(-1).shapes) { const plain = shape.floor; if (plain) shape.floor = (x, z) => plain(x, z) + 0.1; else shape.y = (shape.y ?? 0) + 0.1; }') },
  { id: 'doors-move-nothing', ship: 'trident', kind: 'door', says: /moves no part/, plant: inShip('trident', 'ship.interior.doors = () => {};') },
  { id: 'inner-door-shut', ship: 'planetexpress', kind: 'door', says: /does not open/, plant: inShip('planetexpress', 'const plainIdle = ship.idle; ship.idle = (...all) => { plainIdle(...all); for (const area of ship.interior.plan.areas) for (const block of area.blocks ?? []) if (block.low === Infinity) block.low = -Infinity; };') },
  { id: 'room-cut-off', ship: 'heron', kind: 'cut off', says: /cannot|no way on/, plant: inShip('heron', "const far = ship.interior.plan.areas.at(-1); far.blocks = [...(far.blocks ?? []), { kind: 'ring', at: [far.spawn.at[0], far.spawn.at[2]], r0: 0.3, r1: 30 }];") },
  { id: 'lift-dead', ship: 'lancer', kind: 'control', says: /carried nobody/, plant: inShip('lancer', "for (const control of ship.interior.controls) if (control.act === 'go') control.phase = 'orbit';") },
  { id: 'hull-too-heavy', ship: 'halo', kind: 'budget', says: /bytes/, plant: (root) => { const file = path.join(root, 'world/ships/halo/hull.glb'); writeFileSync(file, heavier(readFileSync(file), 2_600_000)); } },
  { id: 'bounds-moved', ship: 'halo', kind: 'bounds', says: /half is/, plant: (root) => { const file = path.join(root, 'world/ships/sizes.json'); const sizes = JSON.parse(readFileSync(file)); sizes.halo.half += 0.3; writeFileSync(file, JSON.stringify(sizes, null, 2)); } },
  { id: 'contract-broken', ship: 'halo', kind: 'contract', says: /depart/, plant: inShip('halo', "ship.interior.controls = ship.interior.controls.filter((control) => control.act !== 'depart');") },
  { id: 'own-test-fails', ship: 'halo', kind: 'test', says: /planted/, plant: (root) => appendFileSync(path.join(root, 'world/ships/halo/halo.test.mjs'), "\ntest('planted', () => { throw new Error('planted'); });\n") },
  { id: 'doors-stay-shut', walk: true, ship: 'trident', kind: 'door', says: /do not open/, plant: inShip('trident', 'ship.interior.plan.threshold.swing = 1e9;') },
  { id: 'wall-in-a-doorway', walk: true, ship: 'trident', kind: 'wall', says: /planted-wall/, plant: inRoom('trident', "const way = ship.interior.plan.doorways.find((entry) => entry.id === 'aft'); let some = null; scene.traverse((object) => { some ??= object.isMesh && !object.isInstancedMesh && object.geometry.type === 'BoxGeometry' ? object : null; }); let mesh = null; scene.traverse((object) => { mesh ??= object.isMesh && !object.isInstancedMesh ? object : null; }); const wall = mesh.clone(); wall.geometry = mesh.geometry.clone(); wall.geometry.computeBoundingBox(); const size = wall.geometry.boundingBox.max.clone().sub(wall.geometry.boundingBox.min); wall.geometry.center(); wall.geometry.scale(2 / Math.max(size.x, 1e-3), 4 / Math.max(size.y, 1e-3), 0.02 / Math.max(size.z, 1e-3)); wall.material = mesh.material; wall.rotation.set(0, 0, 0); wall.position.set(way.at[0], way.at[1], way.at[2]); wall.name = 'planted-wall'; wall.visible = true; scene.add(wall);") },
  { id: 'shader-broken', walk: true, ship: 'lancer', kind: 'shader', says: /did not compile/, plant: inRoom('lancer', "let done = false; scene.traverse((object) => { if (done || !object.isMesh || !object.material?.isMeshStandardMaterial) return; done = true; object.material = object.material.clone(); object.material.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'void main() { planted;'); }; object.material.customProgramCacheKey = () => 'planted'; object.frustumCulled = false; });") },
  { id: 'page-writes-an-error', walk: true, ship: 'lancer', kind: 'page', says: /planted/, plant: inShip('lancer', "const plainIdle = ship.idle; let told = false; ship.idle = (...all) => { if (!told) { told = true; console.error('planted'); } return plainIdle?.(...all); };") },
];

const asked = process.argv.slice(2);
const walk = asked.includes('--walk');
const names = asked.filter((word) => word !== '--walk');
const todo = SEEDS.filter((seed) => !!seed.walk === walk && (!names.length || names.includes(seed.id)));
if (names.some((name) => !todo.some((seed) => seed.id === name)) || !todo.length) {
  console.error(`no such planted fault here; there are: ${SEEDS.filter((seed) => !!seed.walk === walk).map((seed) => seed.id).join(', ')}`);
  process.exit(2);
}
let [missed, held] = [0, 0];
for (const seed of todo) {
  const root = mkdtempSync(path.join(tmpdir(), 'proving-seed-'));
  try {
    for (const part of ['bridge', 'storyboard', 'tests', 'vendor', 'world', 'fleet.example.json']) cpSync(path.join(ROOT, part), path.join(root, part), { recursive: true, mode: constants.COPYFILE_FICLONE });
    seed.plant(root);
    const run = spawnSync(process.execPath, ['tests/proving/run.mjs', seed.ship, walk ? '--walk' : '--still', '--out', path.join(root, 'out')], { cwd: root, encoding: 'utf8' });
    const { still, walks } = JSON.parse(readFileSync(path.join(root, 'out', 'report.json'))).ships[seed.ship];
    const faults = [...(still?.faults ?? []), ...walks.flatMap((walked) => walked.faults)];
    const named = faults.find((fault) => fault.kind === seed.kind && fault.whose === 'ship' && seed.says.test(fault.what));
    const state = run.status === 3 && !faults.length ? 'NOT RUN' : named && run.status === 1 ? 'CAUGHT' : 'MISSED';
    if (state === 'MISSED') missed += 1;
    if (state === 'NOT RUN') held += 1;
    console.log(`${state.padEnd(8)} ${seed.id} in ${seed.ship}: ${named ? `${named.kind}: ${named.what}` : `exit ${run.status}; ${faults.map((fault) => `${fault.kind}: ${fault.what}`).join(' | ') || run.stderr.trim().split('\n')[0] || 'nothing was said'}`}`);
    const beside = faults.filter((fault) => fault !== named);
    if (named && beside.length) console.log(`         and beside it: ${beside.map((fault) => `${fault.kind}: ${fault.what.slice(0, 140)}`).join(' | ')}`);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
console.log(`${todo.length - missed - held} of ${todo.length} planted faults caught and named${held ? `, ${held} not run` : ''}`);
process.exit(missed ? 1 : held ? 3 : 0);
