// Checks on a room's opening on space alone (outside.js 'space'): what is drawn there is the
// space round the hangar and none of the hall, hung the one way up the room asks for, drawn from
// the owner's own eye, and again only when there is something new to see.
//
//   node --test world/outside.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

// The worlds' faces are drawn on canvases; here nothing is.
const pen = new Proxy({}, { get: (store, key) => store[key] ?? ((...args) => (key === 'getImageData' || key === 'createImageData' ? { data: new Uint8ClampedArray(args.at(-2) * args.at(-1) * 4) } : { addColorStop() {}, width: 10 })), set: (store, key, value) => { store[key] = value; return true; } });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
const { THREE } = await import('../storyboard/rig.js');
const { buildSpace } = await import('./space.js');
const { createWindows, hung, lightFrom, spaceOf } = await import('./outside.js');

const HOW = { over: [1, -0.2], top: 0.9, roll: 0.75 };
const near = (a, b, by, why) => assert.ok(Math.abs(a - b) <= by, `${why}: ${a} is not ${b}`);

// The hangar: its space, and a hall standing in the same scene.
function hangar() {
  const scene = new THREE.Scene();
  buildSpace(scene, null, { sun: new THREE.Vector3(0.4, 0.5, -0.6), planetAt: new THREE.Vector3(780, 520, -1520), from: new THREE.Vector3(0, 0, 0) });
  const hall = new THREE.Mesh(new THREE.BoxGeometry(100, 40, 100), new THREE.MeshBasicMaterial());
  hall.name = 'hall';
  const craft = new THREE.Group();
  scene.add(hall, craft);
  return { scene, craft, kind: 'hangar' };
}
const lightHeld = () => ({ sun: new THREE.Vector4(), sunTint: new THREE.Color(), body: new THREE.Vector4(), bodyTint: new THREE.Color(), wide: { value: 0 } });

test('the hangar tells of its space as a scene with none of the hall in it, its things still the hangar\'s own', () => {
  const { scene } = hangar();
  const { scene: open } = scene.userData.space;
  assert.ok(open.isScene && open.children.length >= 8);
  assert.ok(!open.getObjectByName('hall'), 'the hall is in it');
  assert.ok(open.getObjectByName('neighbours'), 'the other worlds are not');
  for (const child of open.children) assert.equal(child.parent, scene, 'and each stays in the hangar\'s scene');
  assert.equal(open.backgroundRotation, scene.backgroundRotation, 'the galaxy turns with the hangar\'s');
});

test('the giant hangs over the room with its upper edge where the room asks, and not under the floor', () => {
  const space = spaceOf(hangar());
  const back = hung(HOW, space).invert();
  const way = space.body.at.clone().sub(space.from);
  const disc = Math.asin(space.body.radius / way.length());
  way.normalize().applyQuaternion(back);
  near(Math.asin(way.y) + disc, HOW.top, 1e-4, 'its upper edge');
  near(way.z / way.x, -0.2, 1e-4, 'the way it stands');
  assert.ok(Math.asin(way.y) - disc > 0.3, 'all of it is over the shelves');
  // The sun goes round over the room: the orbit's axis leans, but never stands upright.
  const axis = space.up.clone().applyQuaternion(back);
  near(axis.y, Math.sin(HOW.roll) * Math.cos(Math.asin(way.y)), 1e-3, 'the lean of the sun\'s way');
});

test('the sun\'s light goes as the giant hides it, and the giant\'s is strongest when it is full', () => {
  const space = spaceOf(hangar());
  const turn = hung(HOW, space);
  const light = lightHeld();
  const sight = space.body.at.clone().sub(space.from).normalize();
  const aside = new THREE.Vector3().crossVectors(sight, space.up).normalize();
  space.suns = [{ ...space.suns[0], dir: sight.clone() }];
  lightFrom(space, turn, light);
  assert.equal(light.sun.w, 0, 'behind the giant it lights nothing');
  const crescent = light.body.w;
  space.suns[0].dir = aside;
  lightFrom(space, turn, light);
  assert.equal(light.sun.w, 1);
  near(new THREE.Vector3(light.sun.x, light.sun.y, light.sun.z).applyQuaternion(turn).dot(aside), 1, 1e-5, 'the way to it');
  const half = light.body.w;
  space.suns[0].dir = sight.clone().negate();
  lightFrom(space, turn, light);
  assert.ok(light.body.w > half && half > crescent, 'new, half and full');
});

test('out in a system the planet the ship goes round stands over the room, and stays there as the ship goes round it', () => {
  const scene = new THREE.Scene();
  const planet = new THREE.Mesh(new THREE.SphereGeometry(300, 8, 6), new THREE.MeshBasicMaterial());
  const sun = new THREE.DirectionalLight('#FFEEDD', 2.1);
  sun.position.set(1000, 0, 0);
  const craft = new THREE.Group();
  craft.position.set(0, 340, 0);
  scene.add(planet, sun, craft);
  const space = spaceOf({ scene, craft, kind: 'orbit' });
  assert.equal(space.body.radius, 300);
  const light = lightHeld();
  lightFrom(space, hung(HOW, space), light);
  assert.ok(light.body.y > 0.3, 'its light comes from what shows of it over the shelves, though its middle lies lower');
  assert.ok(light.body.w > 0 && light.wide.value > 0.2);
});

test('the opening draws space from the owner\'s eye, not the hall, and not again while nothing moves', async () => {
  const drawn = [];
  let target = null;
  const renderer = {
    getDrawingBufferSize: (into) => into.set(1280, 800), getRenderTarget: () => target, setRenderTarget: (next) => { target = next; },
    clear() {}, compileAsync: () => Promise.resolve(), render: (scene, eye) => drawn.push({ scene, turn: eye.quaternion.clone().setFromRotationMatrix(eye.matrixWorld), at: eye.position.clone().setFromMatrixPosition(eye.matrixWorld) }),
  };
  const room = new THREE.Scene();
  const lid = new THREE.Mesh(new THREE.SphereGeometry(5, 12, 8), new THREE.MeshBasicMaterial());
  let open = true;
  Object.assign(lid.userData, { outside: 'space', tightWindow: true, space: { ...HOW, centre: [0, 1.7, 0], light: lightHeld(), seen: () => open } });
  room.add(lid);
  const windows = createWindows(room);
  const outside = hangar();
  const camera = new THREE.PerspectiveCamera(62, 1.6, 0.1, 4000);
  camera.position.set(0, 1.7, 0);
  const frame = () => { camera.updateMatrixWorld(true); windows.render(renderer, camera, outside, new THREE.Matrix4(), null, false); };
  frame();
  assert.equal(drawn.length, 0, 'its programs are made first');
  await Promise.resolve();
  await Promise.resolve();
  frame();
  assert.ok(drawn.length >= 1);
  assert.ok(drawn.every(({ scene }) => scene === outside.scene.userData.space.scene), 'space and nothing else');
  near(drawn.at(-1).at.length(), 0, 1e-6, 'from the middle of the hangar');
  const count = drawn.length;
  frame();
  assert.equal(drawn.length, count, 'still: the picture stands');
  const was = drawn.at(-1).turn;
  camera.rotation.y = 0.1;
  frame();
  assert.equal(drawn.length, count + 1, 'the head turns: a new one at once');
  near(drawn.at(-1).turn.angleTo(was), 0.1, 1e-4, 'turned just as far as the head');
  camera.position.x = 1;
  frame();
  near(drawn.at(-1).at.length(), 1, 1e-6, 'and moved as far as the feet');
  open = false;
  camera.rotation.y = 0.4;
  frame();
  assert.equal(drawn.length, count + 2, 'not from where it cannot be seen');
  windows.dispose();
});
