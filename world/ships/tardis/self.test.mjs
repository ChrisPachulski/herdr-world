// Whoever the ship's mirrors and floors show (self.js): on the layer reflections alone draw, where the visitor
// stands and turned as they turn, and with a place on it for every outfit of the wardrobe.
//
//   node --test world/ships/tardis/self.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THREE } from '../../../storyboard/rig.js';
import { selfIn, SELF, WORN, GLIMPSE, glimpse, onWater } from './self.js';
import { PLAN } from './plan.js';

const MOST = 100000;                                // triangles, in its fullest clothes
const run = (me, seconds, feet, from = 0, tool = null) => { for (let t = from; t < from + seconds; t += 1 / 60) me.tick(t, feet, tool); };
const count = (root) => { let n = 0; root.traverse((mesh) => { if (mesh.isMesh && mesh.visible) n += mesh.geometry.index.count / 3; }); return n; };

test('it is on the reflections\' layer alone, casts nothing, and is hidden but while one is drawn', () => {
  const scene = new THREE.Scene();
  const me = selfIn(scene);
  assert.equal(selfIn(scene), me, 'there is one of it');
  for (const id of Object.keys(WORN)) me.wear(id, { fez: true });
  me.wear('scarf');
  me.tick(0, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 });
  me.body.traverse((part) => {
    assert.equal(part.layers.mask, 1 << SELF, part.name);
    assert.ok(!part.castShadow && !part.receiveShadow, part.name);
  });
  assert.equal(new THREE.PerspectiveCamera().layers.test(me.body.layers), false, 'no eye in the ship sees it');
  assert.equal(me.body.visible, false);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  camera.position.set(0, 1.5, -4);
  camera.lookAt(0, 1.2, 0);
  camera.updateMatrixWorld();
  let during = null;
  const nothing = { getRenderTarget: () => null };
  me.uniforms.aroundOn.value = 0;
  assert.ok(me.seen(nothing, camera, { survey: false }, () => { during = [me.body.visible, camera.layers.isEnabled(SELF)]; }));
  assert.deepEqual(during, [true, true], 'shown while the glass draws');
  assert.deepEqual([me.body.visible, camera.layers.isEnabled(SELF)], [false, false], 'and gone after');
  camera.lookAt(0, 1.2, -9);
  camera.updateMatrixWorld();
  assert.equal(me.seen(nothing, camera, { survey: false }, () => { during = me.body.visible; }), false);
  assert.equal(during, false, 'not shown to a glass it would not be in');
});

test('it stands where the visitor stands, its eye at theirs, and turns and looks as they do, a little late', () => {
  const me = selfIn(new THREE.Scene());
  const feet = { x: 3, y: -1.2, z: 5, yaw: 0.4, pitch: 0 };
  const eye = () => { me.body.updateMatrixWorld(true); return me.eye.localToWorld(new THREE.Vector3(0, 0, -0.33)); };
  run(me, 1, feet);
  assert.deepEqual(me.body.position.toArray(), [3, -1.2, 5]);
  const at = eye();
  assert.ok(Math.abs(at.y - (feet.y + PLAN.eye)) < 0.01, 'as high as their own');
  assert.ok(Math.hypot(at.x - 3, at.z - 5) < 0.2, 'and where it is');
  assert.ok(Math.abs(me.body.rotation.y - 0.4) < 0.01);
  me.tick(1.02, { ...feet, yaw: 1.4, pitch: -0.4 });
  assert.ok(me.body.rotation.y < 0.8, 'not at once');
  run(me, 2, { ...feet, yaw: 1.4, pitch: -0.4 }, 1.04);
  assert.ok(Math.abs(me.body.rotation.y - 1.4) < 0.01 && Math.abs(me.eye.rotation.x + 0.4) < 0.01);
  run(me, 2, { ...feet, yaw: 1.4 + 2 * Math.PI, pitch: 0 }, 3.1);
  assert.ok(Math.abs(me.body.rotation.y - 1.4) < 0.01, 'a whole turn is no turn');
});

test('every outfit of the wardrobe has its place on it, and shows which it is', () => {
  const source = readFileSync(new URL('./areas/wardrobe.js', import.meta.url), 'utf8');
  const ids = [...source.slice(source.indexOf('const OUTFITS = ['), source.indexOf('const SCARF')).matchAll(/\{ id: '(\w+)'/g)].map(([, id]) => id);
  assert.ok(ids.length >= 5);
  assert.deepEqual(ids.filter((id) => !WORN[id]), [], 'each is in WORN');
  const me = selfIn(new THREE.Scene());
  const bare = count(me.body);
  for (const id of ids) {
    me.wear(id);
    const shown = Object.entries(me.clothes).filter(([, mesh]) => mesh.visible).map(([key]) => key);
    assert.ok(shown.includes('worn-' + id) && shown.filter((key) => key.startsWith('worn-')).length === 1, id);
    assert.equal(shown.includes('hat'), Boolean(WORN[id].hat), id);
    assert.ok(count(me.body) > bare + 5000 && count(me.body) < MOST, id + ': ' + count(me.body));
    const p = me.clothes['worn-' + id].geometry.attributes.position.array;
    assert.ok(p.every(Number.isFinite), id);
  }
  me.wear('scarf', { fez: true });
  assert.deepEqual([me.clothes.fez.visible, me.clothes.hat.visible], [true, false], 'the fez goes over all');
  me.wear(null);
  assert.equal(count(me.body), bare, 'and off again');
});

test('what the visitor holds is in the plunger, and what is said on the screen its lamps say', () => {
  const me = selfIn(new THREE.Scene());
  const feet = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  const held = { made: { parts: [new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.2), new THREE.MeshBasicMaterial())] } };
  run(me, 1, feet);
  run(me, 1, feet, 1, { held, buzz: 0 });
  assert.equal(me.grip.children.length, 1);
  assert.equal(me.grip.children[0].layers.mask, 1 << SELF);
  const at = new THREE.Vector3().setFromMatrixPosition(held.hip);
  assert.ok(at.z < -0.2 && at.y > 0.9 && at.y < 1.4, 'out before it');
  run(me, 0.2, feet, 2, { held: null });
  assert.equal(me.grip.children.length, 0);
  me.say('You would make a good one', 3);
  let [most, least] = [0, 1];
  for (let t = 3; t < 4.6; t += 1 / 60) { me.tick(t, feet); const v = me.uniforms.speech.value; most = Math.max(most, v); if (most > 0.5) least = Math.min(least, v); }
  assert.ok(most > 0.8 && least < 0.3, 'they blink');
  run(me, 2, feet, 5);
  assert.ok(me.uniforms.speech.value < 0.01);
});

test('no more than the two nearest surfaces are drawn in a frame, one beside a real mirror, and none past its own edge', () => {
  const scene = new THREE.Scene();
  const me = selfIn(scene);
  const eye = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  const camera = new THREE.PerspectiveCamera(62, 1.6, 0.1, 100);
  camera.position.set(0, 1.7, 0);
  camera.updateMatrixWorld();
  let drawn = 0;
  const renderer = { autoClear: false, xr: {}, shadowMap: {}, state: { viewport() {} }, getRenderTarget: () => null, getActiveCubeFace: () => 0, getActiveMipmapLevel: () => 0, getClearAlpha: () => 1, getClearColor: (ink) => ink, setClearColor() {}, setRenderTarget() {}, render: () => { drawn += 1; } };
  const pane = (z, x = 0) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial());
    mesh.position.set(x, 1.5, z);
    mesh.updateMatrixWorld();
    mesh.geometry.computeBoundingSphere();
    return { mesh, own: glimpse(mesh, { every: 1 }) };
  };
  const panes = [pane(-4), pane(-3), pane(-2), pane(-1.5)];
  let t = 0;
  const frame = (mirror = false) => { me.tick(t += 1 / 60, eye); drawn = 0; if (mirror) me.looked(); for (const { mesh } of panes) mesh.onBeforeRender(renderer, scene, camera); return panes.map(({ own }) => own.uniforms.selfOn.value); };
  assert.ok(frame().reduce((a, b) => a + b, 0) <= 2);
  for (let k = 0; k < 4; k += 1) { assert.ok(frame().reduce((a, b) => a + b, 0) <= 2); assert.ok(drawn <= 2); }
  assert.deepEqual(frame(), [0, 0, 1, 1], 'the nearest two');
  frame(true);
  assert.deepEqual(frame(true), [0, 0, 0, 1], 'one beside a mirror');
  const aside = pane(-2, 9);
  aside.mesh.onBeforeRender(renderer, scene, camera);
  assert.equal(aside.own.uniforms.selfOn.value, 0, 'nor on a pane they are not before');
  camera.rotation.y = Math.PI;
  camera.updateMatrixWorld();
  frame();
  assert.deepEqual([frame(), drawn], [[0, 0, 0, 0], 0], 'nothing at all with one\'s back to them');
});

test('a surface that only glimpses it draws nothing while it is out of reach, and it alone when it is leant over', () => {
  const scene = new THREE.Scene();
  const me = selfIn(scene);
  me.tick(0, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial());
  const own = glimpse(floor, { normal: [0, 1, 0] });
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  camera.position.set(40, 1.7, 0);
  camera.updateMatrixWorld();
  floor.onBeforeRender(new Proxy({}, { get() { throw new Error('drawn'); } }), scene, camera);
  assert.equal(own.uniforms.selfOn.value, 0);
  // Leant over, it is drawn, by itself, tipped onto its fender; and stands up again.
  const eye = { x: 0, y: 0, z: 0, yaw: 0, pitch: -0.9 };
  run(me, 3, eye, 0.1);
  camera.position.set(0, 1.7, 0);
  camera.rotation.x = -0.9;
  camera.updateMatrixWorld();
  const drawn = [];
  const renderer = {
    autoClear: false, xr: { enabled: false }, shadowMap: { autoUpdate: true }, state: { viewport() {} }, getRenderTarget: () => null, getActiveCubeFace: () => 0, getActiveMipmapLevel: () => 0, getClearAlpha: () => 1, getClearColor: (ink) => ink, setClearColor() {}, setRenderTarget() {},
    render: (what) => drawn.push([what, what.visible, me.stood.rotation.x]),
  };
  for (const id of [null, 'scarf']) {
    me.wear(id);
    floor.onBeforeRender(renderer, scene, camera);
    assert.equal(own.uniforms.selfOn.value, 1);
  }
  assert.equal(drawn.length, 2);
  assert.ok(drawn.every(([what, shown, tip]) => what === me.body && shown && tip < -0.6));
  assert.ok(!me.body.visible && Math.abs(me.stood.rotation.x) < 1e-9 && renderer.autoClear === false);
  assert.match(GLIMPSE, /vec4 glimpsed\(vec3 where, vec2 shake, float soft\)/);
});

test('in a pool it neither jumps nor blinks, however one walks by, turns or rises out of it', () => {
  const flat = new THREE.PlaneGeometry(10, 8).rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(flat);
  water.updateMatrixWorld(true);
  const rule = onWater(water, { under: true });
  const eye = new THREE.Vector3();
  const ways = {                                    // [x, z, yaw, the eye's height over the water], t from 0 to 1
    'along the edge': (t) => [-8 + 16 * t, 4.4, 0], 'along it, looking ahead': (t) => [-8 + 16 * t, 4.4, -Math.PI / 2], 'past a corner': (t) => [-9 + 18 * t, 4.6, -0.9],
    'away from it': (t) => [0.7, 4.4 + 4 * t, 0], 'turning at the edge': (t) => [0.7, 4.4, -2 * Math.PI * t], 'turning at a corner': (t) => [4.4, 4.4, -2 * Math.PI * t],
    'turning at the end': (t) => [-5.4, 0.5, -2 * Math.PI * t], 'round it': (t) => [7 * Math.cos(2 * Math.PI * t), 6 * Math.sin(2 * Math.PI * t), 0.5],
  };
  for (const [name, way] of Object.entries(ways)) {
    let last = null;
    for (let i = 0; i <= 4000; i += 1) {
      const [x, z, yaw, high = 1.85] = way(i / 4000);
      const [dx, dz] = [-Math.sin(yaw), -Math.cos(yaw)];
      const [metres, , much] = rule(eye.set(x, high, z), [dx, dz]) ?? [0, 0, 0];
      // Whether any of it is on the water: it lies there from about a third to three quarters of the way to where it stands, 0.36 m to either side.
      let on = false;
      if (much > 0.02) for (const k of [0.3, 0.4, 0.5, 0.6, 0.75]) for (const s of [-0.36, 0, 0.36]) if (Math.abs(x + dx * metres * k - dz * s) < 5 && Math.abs(z + dz * metres * k + dx * s) < 4) on = true;
      if (last && (on || last.on)) {
        assert.ok(Math.abs(much - last.much) < 0.06, `${name}: from ${last.much.toFixed(2)} to ${much.toFixed(2)} of it at ${i / 4000}`);
        if (much && last.much) assert.ok(Math.abs(metres - last.metres) < 0.1, `${name}: ${last.metres.toFixed(2)} m to ${metres.toFixed(2)} m at ${i / 4000}`);
      }
      last = { metres, much, on };
    }
  }
});
