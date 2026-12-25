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
const { createWindows, hang, lightFrom, spaceOf } = await import('./outside.js');
const { openOnSpace } = await import('./ships/tardis/openspace.js');

const HOW = { over: [1, -0.2], top: 1.15, roll: 1.15 };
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

test('the giant stands over the room with its upper edge where the room asks when it is highest over the hangar, and goes on from there', () => {
  const space = spaceOf(hangar());
  const back = hang(HOW, space).invert();
  const way = space.body.highest.clone().sub(space.from);
  const disc = Math.asin(space.body.radius / way.length());
  way.normalize().applyQuaternion(back);
  near(Math.asin(way.y) + disc, HOW.top, 1e-4, 'its upper edge');
  near(way.z / way.x, -0.2, 1e-4, 'the way it stands');
  assert.ok(Math.asin(way.y) - disc > 0.3, 'all of it is over the shelves');
  assert.equal(space.body.at, space.scene.children.find((child) => child.getObjectByName('giant')).position, 'where it is now is read off the giant itself');
  // The sun goes round over the room: the orbit's axis leans, but never stands upright.
  const axis = space.up.clone().applyQuaternion(back);
  near(axis.y, Math.sin(HOW.roll) * Math.cos(Math.asin(way.y)), 1e-3, 'the lean of the sun\'s way');
});

test('the sun\'s light goes as the giant hides it, and the giant\'s is strongest when it is full', () => {
  const space = spaceOf(hangar());
  const turn = hang(HOW, space);
  const light = lightHeld();
  space.body = { ...space.body, at: space.body.highest.clone() };   // up, whatever the clock says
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
  space.body.at.copy(space.from).addScaledVector(sight, -1700);
  lightFrom(space, turn, light);
  assert.equal(light.body.w, 0, 'and it is gone once the giant has set');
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
  const turn = hang(HOW, space);
  const over = () => space.body.at.clone().sub(space.from).normalize().applyQuaternion(space.ship.clone().multiply(held).invert()).toArray();
  const held = space.ship.clone().invert().multiply(turn);
  const was = over();
  craft.position.set(340, 0, 0);                    // a quarter of the way round, its top still away from the planet
  craft.rotation.z = -Math.PI / 2;
  sun.position.set(0, 1000, 0);
  space.follow();
  over().forEach((v, i) => near(v, was[i], 1e-6, 'the planet\'s place over the room'));
  near(space.suns[0].dir.y, 1, 1e-6, 'and the sun is where its light stands now');
  const light = lightHeld();
  lightFrom(space, hang(HOW, space), light);
  assert.ok(light.body.y > 0.3, 'its light comes from what shows of it over the shelves, though its middle lies lower');
  assert.ok(light.body.w > 0 && light.wide.value > 0.2);
});

// A renderer that draws nothing and keeps what it was asked to draw.
function counting() {
  const drawn = [];
  let target = null;
  let face = 0;
  return {
    drawn,
    coordinateSystem: THREE.WebGLCoordinateSystem,
    getDrawingBufferSize: (into) => into.set(1280, 800),
    getRenderTarget: () => target,
    getActiveCubeFace: () => face,
    getActiveMipmapLevel: () => 0,
    setRenderTarget: (next, side = 0) => { [target, face] = [next, side]; },
    clear() {},
    compileAsync: () => Promise.resolve(),
    render: (scene, eye) => {
      const craft = scene.getObjectByName('craft');
      drawn.push({ scene, target, face, ship: !!craft?.children.some((child) => child.visible && !child.isLight), lamp: craft?.children.some((child) => child.isLight && child.visible), turn: new THREE.Quaternion().setFromRotationMatrix(eye.matrixWorld), at: new THREE.Vector3().setFromMatrixPosition(eye.matrixWorld) });
    },
  };
}
const lidOf = (parent, how) => {
  const lid = new THREE.Mesh(new THREE.SphereGeometry(5, 12, 8), new THREE.MeshBasicMaterial());
  lid.userData.tightWindow = true;
  parent.add(lid);
  return { lid, ...openOnSpace(lid, how) };
};
async function shownOnce(windows, frame) {
  frame();
  for (let i = 0; i < 6; i += 1) await Promise.resolve();
  frame();
}

test('the opening draws space from the owner\'s eye, not the hall, and not again while nothing moves', async () => {
  const renderer = counting();
  const { drawn } = renderer;
  const room = new THREE.Scene();
  let open = true;
  lidOf(room, { centre: [0, 1.7, 0], seen: () => open });
  const windows = createWindows(room);
  const outside = hangar();
  const camera = new THREE.PerspectiveCamera(62, 1.6, 0.1, 4000);
  camera.position.set(0, 1.7, 0);
  const frame = () => { camera.updateMatrixWorld(true); windows.render(renderer, camera, outside, new THREE.Matrix4(), null, false); };
  frame();
  assert.equal(drawn.length, 0, 'its programs are made first');
  await shownOnce(windows, frame);
  assert.ok(drawn.length >= 1);
  assert.ok(drawn.every(({ scene }) => scene === outside.scene.userData.space.scene), 'space and nothing else');
  assert.ok(drawn.every(({ target }) => !target.isWebGLCubeRenderTarget), 'nor a picture all round that no room asked for');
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

test('two rooms open on one sky, hung the same way up and drawn once for both', async () => {
  const renderer = counting();
  const { drawn } = renderer;
  const room = new THREE.Scene();
  const zones = [new THREE.Group(), new THREE.Group()];
  room.add(...zones);
  const [a, b] = zones.map((zone, i) => lidOf(zone, { centre: [i * 3, 1.7, 0], all: i === 1, round: i === 1 }));
  const windows = createWindows(room);
  assert.equal(a.lid.material, b.lid.material);
  assert.equal(a.uniforms.spacePicture.value, b.uniforms.spacePicture.value);
  const outside = hangar();
  const camera = new THREE.PerspectiveCamera(62, 1.6, 0.1, 4000);
  const frame = () => { camera.updateMatrixWorld(true); windows.render(renderer, camera, outside, new THREE.Matrix4(), null, false); };
  await shownOnce(windows, frame);
  for (let i = 0; i < 6; i += 1) frame();
  const flat = () => drawn.filter(({ target }) => !target.isWebGLCubeRenderTarget).length;
  assert.deepEqual([...new Set(drawn.filter(({ target }) => target.isWebGLCubeRenderTarget).map(({ face }) => face))].sort(), [0, 1, 2, 3, 4, 5], 'all six sides within the first frames');
  assert.ok(b.uniforms.spaceRound.value.isCubeTexture);
  const count = flat();
  camera.rotation.y = 0.2;
  frame();
  assert.equal(flat(), count + 1, 'once for the two of them');
  assert.deepEqual(a.uniforms.spaceTurn.value.elements, b.uniforms.spaceTurn.value.elements, 'the same way up');
  // The way the room's shaders are told the sun lies is the way space has it, by the turn they are given.
  const way = new THREE.Vector3(a.light.sun.x, a.light.sun.y, a.light.sun.z).applyMatrix3(a.uniforms.spaceTurn.value);
  near(way.dot(outside.scene.userData.space.suns[0].dir), 1, 1e-6, 'the sun by direction');
  for (const zone of zones) zone.visible = false;
  const before = drawn.length;
  camera.rotation.y = 0.5;
  frame();
  assert.equal(drawn.length, before, 'both rooms out of sight: nothing is drawn');
  windows.dispose();
});

test('the ship never sees herself: her hull is out of the picture out in a system, and back after it', async () => {
  const renderer = counting();
  const scene = new THREE.Scene();
  const craft = new THREE.Group();
  craft.name = 'craft';
  const hull = new THREE.Group();
  craft.userData.hull = hull;
  const halo = new THREE.Group();
  craft.add(hull, halo, new THREE.PointLight());
  craft.position.y = 340;
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(300, 8, 6), new THREE.MeshBasicMaterial()), craft);
  const room = new THREE.Scene();
  lidOf(room, { round: true });
  const windows = createWindows(room);
  const camera = new THREE.PerspectiveCamera(62, 1.6, 0.1, 4000);
  const outside = { scene, craft, kind: 'orbit', depth: { near: 1, far: 44000 } };
  const frame = () => { camera.updateMatrixWorld(true); windows.render(renderer, camera, outside, new THREE.Matrix4(), null, false); };
  await shownOnce(windows, frame);
  for (let i = 0; i < 6; i += 1) frame();
  assert.ok(renderer.drawn.length > 6);
  assert.ok(renderer.drawn.every(({ ship, lamp }) => !ship && lamp), 'neither hull nor halo, and her lights still lit');
  assert.ok(hull.visible && halo.visible);
  windows.dispose();
});

test('space hangs the same way whenever one comes aboard: the giant rises on one side, passes high and sets on the other', async () => {
  const { HUNG } = await import('./ships/tardis/openspace.js');
  const real = Date.now;
  const round = 1 / (1 / (230 * (Math.hypot(780, 520, 1520) / 1080) ** 1.5) - 1 / 1150);
  const turns = [];
  const path = [];
  try {
    for (let k = 0; k < 10; k += 1) {
      Date.now = () => (Math.ceil(1766500000 / round) + k / 10) * round * 1000;
      const space = spaceOf(hangar());
      turns.push(hang(HUNG, space));
      path.push(space.body.at.clone().sub(space.from).normalize().applyQuaternion(turns[k].clone().invert()));
    }
  } finally {
    Date.now = real;
  }
  for (const turn of turns) assert.ok(turn.angleTo(turns[0]) < 1e-6, 'not hung by where the giant happens to stand');
  assert.ok(Math.max(...path.map((way) => way.y)) > 0.85, 'it passes high over the room');
  const up = (k) => path[(k + 10) % 10].y > 0;
  const rises = path.findIndex((way, k) => up(k) && !up(k - 1));
  const sets = path.findIndex((way, k) => up(k) && !up(k + 1));
  assert.ok(path[rises].x < 0 && path[sets].x > 0, 'up over the aisle, and down behind the room\'s far shelves');
});

test('of the picture all round no more than one side is drawn a frame, not at first, nor on a slow page, nor back in the room', async () => {
  const renderer = counting();
  const room = new THREE.Scene();
  let open = true;
  lidOf(room, { round: true, seen: () => open });
  const windows = createWindows(room);
  const outside = hangar();
  const camera = new THREE.PerspectiveCamera(62, 1.6, 0.1, 4000);
  const real = performance.now;
  let time = 1e5;
  performance.now = () => time;
  try {
    const frame = () => { camera.updateMatrixWorld(true); windows.render(renderer, camera, outside, new THREE.Matrix4(), null, false); };
    const sides = (after) => { time += after; const before = renderer.drawn.length; frame(); return renderer.drawn.slice(before).filter(({ target }) => target.isWebGLCubeRenderTarget).length; };
    frame();
    for (let i = 0; i < 6; i += 1) await Promise.resolve();
    for (let i = 0; i < 6; i += 1) assert.equal(sides(1), 1, 'filled one a frame');
    assert.equal(sides(1), 0, 'and then only now and then');
    for (let i = 0; i < 8; i += 1) assert.equal(sides(1500), 1, 'a slow frame draws one side');
    open = false;
    assert.equal(sides(1500), 0);
    open = true;
    for (let i = 0; i < 6; i += 1) assert.equal(sides(i ? 1 : 1500), 1, 'back in the room: all of it, one a frame');
    assert.equal(sides(1), 0);
  } finally {
    performance.now = real;
  }
  windows.dispose();
});

test('a world so near that it fills much of the sky has its edge lower, and space over it', () => {
  const up = new THREE.Vector3(0, 0, 1);
  const from = new THREE.Vector3();
  const edge = (distance) => {
    const at = new THREE.Vector3(0, -distance, 0);
    const way = at.clone().normalize().applyQuaternion(hang({ over: [1, 0], top: 1.03, limb: 0.66, roll: -0.7 }, { body: { at, radius: 300 }, from, up }).invert());
    return Math.asin(way.y) + Math.asin(300 / distance);
  };
  near(edge(340), 0.66, 1e-4, 'from an orbit');
  near(edge(1800), 1.03, 1e-4, 'from far off');
});
