// The ships as seen from afar (far.js), under node: each far version still looks like the hull it
// stands for, and the swap leaves the ship itself as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { THREE } from '../../storyboard/rig.js';
import { LEAST, compare, compareShip, readTriangles } from './outline.mjs';
import { SWAP, createFar, merged } from './far.js';

const here = (path) => new URL('./' + path, import.meta.url);

test('every ship with a far version is swapped, at the distance its measures ask for', () => {
  const ids = readdirSync(here('.')).filter((id) => existsSync(here(id + '/far.glb')));
  assert.ok(ids.length >= 30, 'only ' + ids.length + ' far versions found');
  assert.deepEqual(ids.sort(), Object.keys(SWAP).sort());
  for (const id of ids) {
    const off = Number(readFileSync(here(id + '/blender/measures.py'), 'utf8').match(/^FAR = ([\d.]+)/m)?.[1]);
    assert.ok(off > 0, id + ' has no FAR');
    assert.ok(SWAP[id] >= Math.max(25, 900 * off - 1e-6), id + ' is swapped nearer than its FAR allows');
  }
});

test('every far version looks like its hull from where it is swapped', () => {
  for (const id of Object.keys(SWAP)) {
    const { outline, colour, triangles: [full, far] } = compareShip(id, 4);
    assert.ok(outline >= LEAST.outline, id + ': the outlines overlap by ' + outline.toFixed(4) + '; build it again (blender/README.md, "Far versions")');
    assert.ok(colour <= LEAST.colour, id + ': the colours are off by ' + colour.toFixed(4) + '; build it again');
    assert.ok(far < full * 0.8, id + ': ' + far + ' of ' + full + ' triangles is no lighter');
  }
});

test('the comparison sees a missing part and a wrong paint', () => {
  const full = readTriangles(here('wasp/hull.glb'));
  const part = { ...full, corners: full.corners.slice(0, full.corners.length / 2), inks: full.inks.slice(0, full.inks.length / 2) };
  assert.ok(compare(full, part, SWAP.wasp, 4).outline < LEAST.outline);
  const grey = { ...full, tones: full.tones.map(() => [0.5, 0.5, 0.5]) };
  assert.ok(compare(full, grey, SWAP.wasp, 4).colour > LEAST.colour);
  assert.deepEqual(compare(full, full, SWAP.wasp, 4), { outline: 1, colour: 0 });
});

///////////////
// The swap, on a ship of four boxes
///////////////

const paint = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1, emissive: color, emissiveIntensity: 0.05, ...more });
function ship() {
  const craft = new THREE.Group();
  craft.userData.spec = { id: 'wasp' };
  const add = (name, material, x) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
    mesh.name = name;
    mesh.position.x = x;
    craft.add(mesh);
    return mesh;
  };
  const parts = { blue: add('blue', paint('#2040C0'), 0), orange: add('orange', paint('#E08020', { roughness: 0.2 }), 2), glass: add('glass', paint('#FFFFFF', { transparent: true }), 4), fan: add('fan', paint('#808080'), 6) };
  new THREE.Group().add(craft);
  return { craft, parts };
}

test('paints merged into one mesh each keep their own colour, glow and shine', () => {
  const { craft, parts } = ship();
  const { group, hidden } = merged(craft, new Map());
  assert.deepEqual(hidden.map(({ name }) => name), ['blue', 'orange', 'fan']);   // glass is drawn as it is
  assert.equal(group.children.length, 1);
  const { position, color, glow, shine } = group.children[0].geometry.attributes;
  for (const [name, x] of [['blue', 0], ['orange', 2]]) {
    const { material } = parts[name];
    const at = Array.from({ length: position.count }, (_, i) => i).find((i) => Math.abs(position.getX(i) - x) <= 0.5);
    [['getX', 'r'], ['getY', 'g'], ['getZ', 'b']].forEach(([get, k]) => {
      assert.ok(Math.abs(color[get](at) - material.color[k]) < 1e-3, name + ' has lost its colour');
      assert.ok(Math.abs(glow[get](at) / 8 - material.emissive[k] * material.emissiveIntensity) < 1e-3, name + ' has lost its glow');
    });
    assert.ok(Math.abs(shine.getX(at) - material.roughness) < 0.01, name + ' has lost its shine');
  }
});

function hall() {
  const { craft, parts } = ship();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1000);
  const state = { ships: [{ key: 'one', craft }], held: null, settled: true };
  const far = createFar(camera, { ships: () => state.ships, held: () => state.held, height: () => 1080, settled: () => state.settled });
  let clock = 0;
  const run = async (seconds, each = () => {}) => {
    for (const end = clock + seconds; clock < end; clock += 0.1) {
      each(clock);
      camera.updateMatrixWorld(true);
      far.tick(clock);
      await null;
    }
  };
  const isFar = () => craft.parent.children.length === 2 && parts.blue.layers.mask === 0;
  const isFull = () => craft.parent.children.length === 1 && Object.values(parts).every(({ layers }) => layers.mask === 1);
  return { craft, parts, camera, state, far, run, isFar, isFull };
}
const settle = () => new Promise((done) => setTimeout(done, 100));   // the far model is read from disk

test('a ship is swapped beyond its distance and is whole again near by, aboard, and once cleared', async () => {
  const { camera, state, far, run, isFar, isFull } = hall();
  camera.position.z = SWAP.wasp - 1;
  await run(5);
  assert.ok(isFull(), 'swapped too near');
  camera.position.z = SWAP.wasp + 1;
  await run(1);
  await settle();
  await run(5);
  assert.ok(isFar(), 'not swapped');
  camera.position.z = SWAP.wasp * 0.97;
  await run(1);
  assert.ok(isFar(), 'flickers at the edge');
  camera.position.z = SWAP.wasp * 0.9;
  await run(1);
  assert.ok(isFull(), 'still far, near by');
  camera.position.z = SWAP.wasp + 1;
  await run(1);
  assert.ok(isFar(), 'not swapped the second time');
  state.held = 'one';
  await run(1);
  assert.ok(isFull(), 'far, with the owner aboard');
  state.held = null;
  await run(1);
  far.clear();
  assert.ok(isFull(), 'not whole once cleared');
});

test('no far version is fetched before the hall has settled', async () => {
  const { camera, state, run, isFar, isFull } = hall();
  state.settled = false;
  camera.position.z = SWAP.wasp + 20;
  await run(6);
  await settle();
  await run(6);
  assert.ok(isFull(), 'swapped while the hall was filling');
  state.settled = true;
  await run(1);
  await settle();
  await run(6);
  assert.ok(isFar(), 'not swapped once it had');
});

test('what turns on a ship far off goes on turning, and a ship that leaves is whole', async () => {
  const { parts, camera, state, run, isFar, isFull } = hall();
  camera.position.z = SWAP.wasp + 20;
  const spin = (t) => { parts.fan.rotation.x = t; };
  await run(1, spin);
  await settle();
  await run(6, spin);
  assert.ok(isFar(), 'not swapped');
  assert.equal(parts.fan.layers.mask, 1, 'the fan is frozen in the merged mesh');
  state.ships = [];
  await run(0.2, spin);
  assert.ok(isFull(), 'a ship that left is not whole');
});
