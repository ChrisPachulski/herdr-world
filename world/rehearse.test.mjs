// Checks on the drawings made ahead (rehearse.js): only the things of a lot are drawn and with every
// light, all is put back, the card's word is waited for between lots, and what is out of sight, gone or
// has a step of its own is passed over.
//
//   node --test world/rehearse.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE } from '../storyboard/rig.js';
import { drawAlone, rehearse, pictures } from './rehearse.js';

function hall() {
  const scene = new THREE.Scene();
  const light = new THREE.PointLight();
  const things = ['a', 'b', 'c', 'd', 'e'].map((name) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    mesh.name = name;
    return mesh;
  });
  things[1].layers.set(2);
  scene.add(light, ...things);
  return { scene, light, things };
}

// A renderer that notes what each drawing shows: what the eye's layers let through, as three does.
function fakeRenderer() {
  const drawn = [];
  let target = 'page';
  let done = true;
  const gl = {
    SYNC_GPU_COMMANDS_COMPLETE: 1, SYNC_STATUS: 2, SIGNALED: 3, synced: 0,
    fenceSync: () => ({}), flush: () => {}, deleteSync: () => { gl.synced += 1; },
    getSyncParameter: () => (done ? 3 : 0),
  };
  return {
    drawn, gl, finish: (value) => { done = value; },
    shadowMap: { needsUpdate: true },
    getContext: () => gl,
    getRenderTarget: () => target, getActiveCubeFace: () => 0, getActiveMipmapLevel: () => 0,
    setRenderTarget: (next) => { target = next; },
    render(scene, eye) {
      const seen = [];
      let lights = 0;
      scene.traverseVisible((o) => {
        if (!o.layers.test(eye.layers)) return;
        if (o.isLight) lights += 1;
        else if (o.isMesh) seen.push([o.name, o.frustumCulled]);
      });
      drawn.push({ target, seen, lights, shadows: this.shadowMap.needsUpdate });
    },
  };
}

test('a lot is drawn alone, with the lights, and everything is put back', () => {
  const { scene, light, things } = hall();
  const renderer = fakeRenderer();
  const eye = new THREE.PerspectiveCamera();
  const masks = [light, ...things, eye].map((o) => o.layers.mask);
  drawAlone(renderer, things.slice(0, 2), scene, eye, 'small');
  assert.deepEqual(renderer.drawn, [{ target: 'small', seen: [['a', false], ['b', false]], lights: 1, shadows: false }]);
  assert.deepEqual([light, ...things, eye].map((o) => o.layers.mask), masks);
  assert.ok(things.every((o) => o.frustumCulled));
  assert.equal(renderer.getRenderTarget(), 'page');
  assert.equal(renderer.shadowMap.needsUpdate, true, 'shadows that were due are still due');
});

test('a drawing that throws still puts everything back', () => {
  const { scene, things } = hall();
  const renderer = fakeRenderer();
  renderer.render = () => { throw new Error('no card'); };
  assert.throws(() => drawAlone(renderer, [things[0]], scene, new THREE.PerspectiveCamera(), 'small'), /no card/);
  assert.equal(things[0].layers.mask, 1);
  assert.equal(things[0].frustumCulled, true);
  assert.equal(renderer.getRenderTarget(), 'page');
});

test('the background is drawn first, then every plain thing in sight, once into each picture', () => {
  const { scene, things } = hall();
  things[2].visible = false;
  things[3].onBeforeRender = () => {};
  const gone = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  gone.name = 'gone';
  const renderer = fakeRenderer();
  const targets = pictures([4, 2]);
  assert.deepEqual(targets.map((target) => target.samples), [4, 2]);
  for (const _ of rehearse(renderer, [...things, gone], scene, targets)) { /* a frame */ }
  for (const target of targets) {
    const mine = renderer.drawn.filter((d) => d.target === target);
    assert.deepEqual(mine[0].seen, []);
    assert.deepEqual(mine.flatMap((d) => d.seen.map(([name]) => name)), ['a', 'b', 'e']);
  }
  assert.equal(renderer.gl.synced, renderer.drawn.length, 'every fence is let go');
});

test('the next lot waits for the card to be done with the last', () => {
  const { scene, things } = hall();
  const renderer = fakeRenderer();
  const steps = rehearse(renderer, things, scene, [null]);
  renderer.finish(false);
  for (let i = 0; i < 5; i += 1) steps.next();
  assert.equal(renderer.drawn.length, 1);
  renderer.finish(true);
  steps.next();
  assert.equal(renderer.drawn.length, 2);
});
