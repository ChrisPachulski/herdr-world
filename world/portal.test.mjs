// Checks on a doorway's live view (portal.js): the box is on show only while it has a picture.
//
//   node --test world/portal.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE } from '../storyboard/rig.js';
import { createPortal } from './portal.js';

// A renderer that draws nothing and counts what it was asked to draw.
function counting() {
  const drawn = [];
  let target = null;
  return {
    drawn,
    getDrawingBufferSize: (into) => into.set(1280, 800),
    getRenderTarget: () => target,
    setRenderTarget: (next) => { target = next; },
    getClearAlpha: () => 1,
    getClearColor: (into) => into.set('#000000'),
    setClearColor() {},
    clear() {},
    render: (scene, eye) => drawn.push(eye.matrixWorld.clone()),
  };
}

// The owner's eye at a point, looking toward -z.
function eyeAt(x, y, z) {
  const camera = new THREE.PerspectiveCamera(62, 1.6, 0.1, 4000);
  camera.position.set(x, y, z);
  camera.updateMatrixWorld(true);
  return camera;
}

test('a doorway box is off show from past its doorway, and on show again from before it', () => {
  // A doorway 0.9 m wide and 2 m high in the plane z = 0, the far scene lying toward -z; its box
  // is the far side's first half metre. Both scenes share their coordinates.
  const portal = createPortal(0.9, 2);
  portal.mesh.rotation.y = Math.PI;
  portal.mesh.updateMatrixWorld(true);
  const renderer = counting();
  const there = new THREE.Scene();
  const same = new THREE.Matrix4();
  const door = { at: new THREE.Vector3(0, 0, 0), into: new THREE.Vector3(0, 0, -1) };
  assert.equal(portal.render(renderer, there, eyeAt(0, 1.7, 2), same, door), true, 'from before the doorway there is a picture');
  assert.equal(renderer.drawn.length, 1);
  assert.equal(portal.mesh.visible, true);
  // Past the doorway's plane and beside the opening, looking back along the box: a room whose
  // floor runs on beside its doorway (the Wasp's wing walk, the Mule's flight deck) puts the eye
  // here with the box in view.
  assert.equal(portal.render(renderer, there, eyeAt(1.2, 1.7, -0.3), same, door), false, 'from past the doorway there is none');
  assert.equal(renderer.drawn.length, 1, 'and nothing is drawn');
  assert.equal(portal.mesh.visible, false, 'the box shows its last picture from past the doorway');
  // With the eye inside the box itself.
  assert.equal(portal.render(renderer, there, eyeAt(0, 1.7, -0.25), same, door), false);
  assert.equal(portal.mesh.visible, false, 'the box shows its last picture round an eye inside it');
  assert.equal(portal.render(renderer, there, eyeAt(0.3, 1.7, 0.6), same, door), true);
  assert.equal(renderer.drawn.length, 2);
  assert.equal(portal.mesh.visible, true, 'the box stays off show once the eye is back before the doorway');
  portal.dispose();
});
