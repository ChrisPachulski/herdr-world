import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE } from '../storyboard/rig.js';
import { CZ, RISE } from './bowl.js';
import * as U from './upright.js';

const PLAN = { terrace: { r0: 44 } };

test('seeBanners reports overlay mode only in the open hall when banners are shown', () => {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, CZ + 18);
  camera.updateMatrixWorld();
  assert.equal(U.seeBanners(camera, PLAN, true), true, 'plaza eye should use overlay pass');
  assert.equal(U.seeBanners(camera, PLAN, false), false, 'hidden banners should not use overlay pass');
  // Under the terrace inside the crew gallery: banners must stay depth-tested against gallery walls.
  camera.position.set(48, 2.3, CZ);
  camera.updateMatrixWorld();
  assert.equal(U.seeBanners(camera, PLAN, true), false, 'crew gallery eye must not overlay hall banners');
  // Up on the terrace: open hall again.
  camera.position.set(48, RISE + 2.3, CZ);
  camera.updateMatrixWorld();
  assert.equal(U.seeBanners(camera, PLAN, true), true, 'terrace eye should use overlay pass');
});

test('renderBanners clears depth, masks occluder meshes depth-only, draws LABELS opaque, and restores all state', () => {
  const scene = new THREE.Scene();
  const bg = new THREE.Color('#112233');
  scene.background = bg;
  const ring = new THREE.Group();
  const ringMesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial());
  const glowSprite = new THREE.Sprite(new THREE.SpriteMaterial());
  ring.add(ringMesh, glowSprite);
  scene.add(ring);

  const camera = new THREE.PerspectiveCamera();
  camera.layers.enable(U.LABELS);
  const startMask = camera.layers.mask;
  const startRingMask = ringMesh.layers.mask;

  const calls = [];
  let clearedDepth = 0;
  const renderer = {
    autoClear: true,
    shadowMap: { needsUpdate: true },
    clearDepth() { clearedDepth += 1; },
    render(s, cam) {
      calls.push({
        mask: cam.layers.mask,
        override: s.overrideMaterial,
        colorWrite: s.overrideMaterial?.colorWrite ?? true,
        depthWrite: s.overrideMaterial?.depthWrite ?? true,
        bg: s.background,
        autoClear: renderer.autoClear,
        ringHasMask: !!(ringMesh.layers.mask & cam.layers.mask),
        spriteHasMask: !!(glowSprite.layers.mask & cam.layers.mask),
      });
    },
  };

  U.renderBanners(renderer, scene, camera, [ring]);

  assert.equal(clearedDepth, 1, 'depth buffer should be cleared once before banner overlay');
  assert.equal(calls.length, 2, 'should run depth-mask pass for occluders then LABELS pass');
  assert.equal(calls[0].colorWrite, false, 'occluder mask pass must write depth only');
  assert.equal(calls[0].depthWrite, true, 'occluder mask pass must write depth');
  assert.equal(calls[0].ringHasMask, true, 'visible occluder mesh should be included in mask pass');
  assert.equal(calls[0].spriteHasMask, false, 'sprites must not punch holes in banner depth mask');
  assert.equal(calls[0].bg, null, 'background must not be redrawn');
  assert.equal(calls[1].mask, 1 << U.LABELS, 'banner pass must draw only LABELS layer');
  assert.equal(calls[1].override, null, 'banner pass must use banner materials');
  assert.equal(calls[1].autoClear, false, 'banner pass must not clear color buffer');

  // Everything restored cleanly afterward.
  assert.equal(scene.background, bg);
  assert.equal(scene.overrideMaterial, null);
  assert.equal(scene.matrixWorldAutoUpdate, true);
  assert.equal(camera.layers.mask, startMask);
  assert.equal(ringMesh.layers.mask, startRingMask);
  assert.equal(renderer.autoClear, true);
  assert.equal(renderer.shadowMap.needsUpdate, true);
});
