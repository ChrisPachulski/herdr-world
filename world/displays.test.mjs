import assert from 'node:assert/strict';
import test from 'node:test';
import { THREE } from '../storyboard/rig.js';
import { buildChart } from './chart.js';
import { createBanner, seeBanners } from './upright.js';
import { createRing } from './wall.js';
import { GRAPHICS } from './graphics.js';

function canvasDocument() {
  return {
    createElement() {
      const pen = new Proxy({
        measureText: (s) => ({ width: s.length * 8 }),
        createRadialGradient: () => ({ addColorStop() {} }),
      }, { get: (o, k) => o[k] ?? (() => {}) });
      return { getContext: () => pen };
    },
  };
}

test('the first frame after navigating already has the settled banner pose and board size', () => {
  globalThis.document = canvasDocument();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const holder = createBanner(scene, { w: 4, h: 1, face: { name: 'SHIP' }, grow: { least: 1, most: 3, seen: 10 } });
  const label = holder.userData.banner;
  const board = createRing(scene, 0, 10, 0, { least: 1, most: 2, seen: 15 });
  scene.updateMatrixWorld();
  camera.position.set(0, 10, 1);
  board.fit(camera.position, 1 / 60);
  camera.position.set(42, 10, 0);
  board.fit(camera.position, 1 / 60);
  seeBanners(camera, null);
  const normal = new THREE.Vector3(0, 0, 1).transformDirection(label.matrixWorld);
  assert.ok(normal.distanceTo(new THREE.Vector3(1, 0, 0)) < 1e-9);
  assert.equal(label.scale.x, 3);
  assert.equal(board.object.children[0].scale.x, 2);
});

test('the system locator animates between map uploads and all three signs use the display density', () => {
  globalThis.document = canvasDocument();
  globalThis.devicePixelRatio = 2;
  try {
    const scene = new THREE.Scene();
    const holder = createBanner(scene, { w: 4, h: 1, ppm: 100, face: { name: 'SHIP' } });
    const ring = createRing(scene, 0, 10, 0, { width: 800, height: 300 });
    const chart = buildChart(scene, { x: 0, y: 0, z: 0, sunAt: () => 1, year: 500 });
    const face = chart.object.getObjectByName('system chart');
    const density = Math.min(GRAPHICS.pixelRatio, 2);   // the screen's two pixels, up to the graphics level's most (medium under Node)
    assert.equal(holder.userData.banner.material.map.image.width, 400 * density);
    assert.equal(ring.object.children[0].children[0].material.map.image.width, 800 * density);
    assert.deepEqual([face.material.map.image.width, face.material.map.image.height], [1700 * density, 700 * density]);
    const program = { uniforms: {}, fragmentShader: '#include <map_fragment>' };
    face.material.onBeforeCompile(program);
    chart.tick(10);
    const version = face.material.map.version;
    const pulse = program.uniforms.chartPulse.value.clone();
    chart.tick(10.25);
    assert.ok(program.uniforms.chartPulse.value.z > pulse.z);
    assert.ok(program.uniforms.chartPulse.value.w < pulse.w);
    assert.equal(face.material.map.version, version);
    chart.tick(11);
    assert.ok(face.material.map.version > version);
  } finally {
    delete globalThis.devicePixelRatio;
  }
});
