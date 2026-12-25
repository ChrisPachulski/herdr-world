// Checks on every small find of the ship (eggs/): each lies on something drawn, where one can stand, see and
// point at it; has a line, a sketch, a sound and more than one step; ends at rest where it lay; and
// is neither drawn nor reckoned while its room is out of sight.
//
//   node --test world/ships/tardis/eggs/finds.test.mjs          FINDS=fobwatch,duck only those
import test from 'node:test';
import assert from 'node:assert/strict';

const drawn = { strokes: 0 };
const pen = new Proxy({}, { get: (target, key) => {
  if (key === 'getImageData') return undefined;
  if (['stroke', 'fill', 'fillRect', 'strokeRect', 'fillText'].includes(key)) return () => { drawn.strokes += 1; };
  return () => ({ addColorStop() {}, width: 10 });
} });
globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => pen }) };
const { THREE } = await import('../../../../storyboard/rig.js');
const spec = (await import('../../tardis.js')).default;
const { PLAN, CLOSETS, AREAS, LEVEL, inRoom } = await import('../plan.js');
const { standAt } = await import('../../../floorplan.js');
const { cellsAt } = await import('../../../swim.js');
const { LIST } = await import('./list.js');
const { gather, run, click, putBack, strike, strikes } = await import('./finds.js');
const { hand } = await import('./kit.js');
const { touched } = await import('./touch.js');

const MOST = 30000;                                 // triangles to a find, drawn only within SEEN_FROM of the eye; most need a third of it
const HAND = 3.4;                                   // metres the owner can point from (world/cabin.js)
const only = process.env.FINDS?.split(',');
const finds = LIST.filter((find) => !only || only.includes(find.id));

const scene = new THREE.Scene();
const inner = spec.interior.build(scene);
await scene.userData.ready?.catch?.(() => {});
await new Promise((done) => setTimeout(done, 50));
// Every sonic door open, so that every room behind one is in sight.
const doors = (count) => { for (const id of Object.keys(CLOSETS)) spec.interior.controls.find((control) => control.id === 'door-' + id).move(1, inner, { count }); };
inner.corridors.tool = true;
doors(1);
for (const holder of Object.values(inner.corridors.rooms)) if (holder.room) holder.room.group.visible = true;
scene.updateMatrixWorld(true);
const { all } = inner.eggs;
const view = new THREE.PerspectiveCamera(62, 1.6, 0.1, 100);
const drive = { flight: 0, phase: 'docked', sessions: [], hour: 15, view, hand: null };
let t = 1;
const near = (f) => {
  const at = f.root.getWorldPosition(new THREE.Vector3());
  view.position.set(at.x + 0.6, at.y + 0.5, at.z + 0.6);
  view.lookAt(at);
  view.updateMatrixWorld(true);
  drive.feet = { x: at.x + 0.6, y: at.y - 1.2, z: at.z + 0.6, yaw: 0, pitch: 0 };
};
const pass = (seconds) => { for (const end = t + seconds; t < end; t += 1 / 30) run(all, t, drive); };
const ready = (f) => { near(f); for (let n = 0; n < 400 && !f.made && !f.broken; n += 1) pass(1 / 20); pass(0.1); assert.ok(!f.broken, String(f.broken?.stack)); assert.ok(f.made, f.id + ' is made once it is in sight'); };
const sayings = [];
all.said = (f, name) => sayings.push([f.id, name]);

test('no two finds share an id, and each names a room, a name and a line', () => {
  assert.equal(new Set(LIST.map((find) => find.id)).size, LIST.length);
  for (const find of LIST) {
    assert.match(find.id, /^[a-z][a-z0-9-]*$/);
    assert.ok(CLOSETS[find.room] || AREAS.some((area) => area.id === find.room), find.id + ': a room of the ship');
    assert.ok(find.name && find.line, find.id + ': a name and a line');
    assert.equal(typeof find.sketch, 'function', find.id + ': a sketch');
    assert.ok(Object.keys(find.sound ?? {}).length > 0, find.id + ': a sound');
    assert.equal(typeof find.work, 'function', find.id + ': something it does');
  }
});

// What one can see through, drawn round a find on every side: a glass dome with the find inside it cannot be reached
// into. How much of the way round it closes within a metre, level and slanting up; water, a beam of light or a
// room's own glass close half of it at the most.
const WAYS = Array.from({ length: 32 }, (_, k) => new THREE.Vector3(Math.sin((k * Math.PI) / 8), k < 16 ? 0 : 0.5, Math.cos((k * Math.PI) / 8)).normalize());
const enclosed = (f) => {
  const solid = new Set(f.solids());
  const middle = f.root.localToWorld(f.middle.clone());
  let most = { share: 0, name: '' };
  const walk = (at) => {
    if (!at.visible || at.name.startsWith('find:') || at.name.startsWith('sonic:')) return;
    const m = Array.isArray(at.material) ? at.material[0] : at.material;
    if (at.isMesh && m && m.visible !== false && !solid.has(at)) {
      const share = WAYS.filter((way) => strike([at], middle, way, 1)).length / WAYS.length;
      if (share > most.share) most = { share, name: at.name || at.parent.name };
    }
    for (const child of at.children) walk(child);
  };
  walk(f.room.group);
  return most;
};

for (const find of finds) test(find.id + ' lies where it can be reached, does what it does, and ends as it began', () => {
  const f = all.by.get(find.id);
  ready(f);
  // What it is made of.
  let triangles = 0;
  f.body.traverse((child) => { if (child.isMesh) triangles += ((child.isInstancedMesh ? child.count : 1) * (child.geometry.index ?? child.geometry.attributes.position).count) / 3; });
  assert.ok((triangles > 0 || find.bare) && triangles <= MOST, triangles + ' triangles');
  assert.ok(!f.lost, 'it lies on something that is drawn');
  // Nothing of the room's stands in it: from over it down to just above what it lies on, the way is clear.
  if (f.flat && !find.place.free) {
    const around = f.solids();
    const [lo, hi] = [f.box.min, f.box.max];
    let through = 0;
    let tried = 0;
    for (let i = 0; i < 9; i += 1) for (let j = 0; j < 9; j += 1) {
      const from = f.root.localToWorld(new THREE.Vector3(lo.x + ((hi.x - lo.x) * (i + 0.5)) / 9, hi.y + 0.005, lo.z + ((hi.z - lo.z) * (j + 0.5)) / 9));
      tried += 1;
      if (strike(around, from, f.lies.clone().negate(), Math.max(0.001, hi.y + 0.005 - 0.006))) through += 1;
    }
    assert.ok(through / tried < 0.12, 'something of the room stands in it: ' + through + ' of ' + tried);
  }
  const { share, name } = enclosed(f);
  assert.ok(share < 0.75, 'it stands inside ' + name + ', which one sees through');
  // Somewhere one can stand, look at it and point.
  const at = f.root.localToWorld(f.middle.clone());
  const list = [];
  scene.traverse((child) => {
    if (!child.isMesh || !child.visible || child.material.visible === false || child.material.depthWrite === false || child.material.transparent) return;
    for (let up = child; up; up = up.parent) if (!up.visible || up.name.startsWith('find:') || up.name.startsWith('sonic:')) return;
    child.geometry.computeBoundingSphere();
    if (child.isInstancedMesh || new THREE.Sphere().copy(child.geometry.boundingSphere).applyMatrix4(child.matrixWorld).distanceToPoint(at) < HAND) list.push(child);
  });
  let seen = null;
  for (let ring = 0.4; ring < 2.9 && !seen; ring += 0.2) for (let a = 0; a < 40 && !seen; a += 1) {
    const [x, z] = [at.x + Math.sin((a / 40) * Math.PI * 2) * ring, at.z + Math.cos((a / 40) * Math.PI * 2) * ring];
    // What floats where it is too deep to stand is reached by swimming up to it.
    const water = find.room === 'pool' ? AREAS.find((area) => area.id === 'pool').water : null;
    const swum = water && cellsAt(water, x, z).some(({ cell }) => cell.open) ? [{ y: water.surface + 0.12 - 1.7 }] : [];
    for (const stood of [...[at.y - 0.2, at.y - 0.9, at.y - 1.6, at.y - 2.3].map((y) => standAt(PLAN, x, z, y, true)), ...swum]) {
      if (!stood) continue;
      const eye = new THREE.Vector3(x, stood.y + 1.7, z);
      const far = eye.distanceTo(at);
      if (far > HAND - 0.2) continue;
      const hit = strike(list, eye, at.clone().sub(eye), far - f.size * 0.6 - 0.02);
      if (!hit) { seen = eye; break; }
    }
  }
  assert.ok(seen, 'there is a spot to stand where nothing hides it');
  // Taken up, worked twelve times over all its parts and put back, it lies as it lay, everything still.
  const still = () => f.body.matrix.clone();
  f.body.updateMatrix();
  const was = still();
  const said = sayings.length;
  const lines = new Set([f.line()]);
  click(f);
  pass(1);
  if (find.hold !== false) assert.ok(f.held && f.k > 0.99, 'it comes to the hand');
  lines.add(f.line());
  const names = [null, ...Object.keys(f.parts)];
  for (const name of Object.keys(find.parts ?? {})) assert.ok(f.parts[name], 'make() says which object its ' + name + ' is');
  for (let k = 0; k < 14; k += 1) {
    if (find.hold !== false && !f.held) { click(f); pass(1); }
    const name = names[k % names.length];
    click(f, name);
    assert.ok(!name || f.lineOf(name), name + ' has a line');
    pass(k % 3 ? 0.4 : 3);
    lines.add(f.line());
  }
  assert.ok(!f.broken, String(f.broken?.stack));
  assert.ok(sayings.length > said, 'it makes a sound');
  assert.ok(lines.size > 1 || names.length > 2, 'more than one step, or an answer that changes');
  f.worn?.back();
  putBack(f);
  pass(find.settles ?? 12);
  f.body.updateMatrix();
  assert.ok(f.k === 0 && !f.held, 'it is back');
  for (let i = 0; i < 16; i += 1) assert.ok(Math.abs(f.body.matrix.elements[i] - was.elements[i]) < 1e-3, 'it lies as it lay');
  assert.ok(!f.busy(), 'nothing of it is still on its way: ' + [...f.tracks.keys()].join(', '));
  assert.ok(all.known.has(find.id), 'and it is found');
  // Its sounds, played on a stand-in for the page's own, throw nothing and end.
  let nodes = 0;
  const param = () => new Proxy({ value: 0 }, { get: (target, key) => (key === 'value' ? 0 : () => {}), set: () => true });
  const node = () => { nodes += 1; const n = { connect: (to) => to, disconnect() {}, start() {}, stop(end) { assert.ok(Number.isFinite(end) && end < 40, 'a sound that ends'); }, getChannelData: () => new Float32Array(8), sampleRate: 8 }; return new Proxy(n, { get: (target, key) => (key in target ? target[key] : key === 'then' ? undefined : param()), set: () => true }); };
  const context = { currentTime: 0, sampleRate: 8, createGain: node, createOscillator: node, createBiquadFilter: node, createBufferSource: node, createStereoPanner: node, createBuffer: node };
  return import('./sound.js').then(({ speak }) => {
    for (const [name, act] of Object.entries(find.sound)) act(speak(context, node()), 1, 1, 1);
    assert.ok(nodes > 0);
    // Its sketch draws something.
    const before = drawn.strokes;
    find.sketch(pen, 100, 100, 120, hand(pen));
    assert.ok(drawn.strokes > before, 'a sketch is drawn');
  });
});

test('what is pointed at is no mesh, so no room can show it, count it or be walked into by it', () => {
  const caster = new THREE.Raycaster();
  for (const f of all.by.values()) {
    assert.ok(!f.proxy.isMesh, f.id);
    f.root.updateMatrixWorld(true);
    const middle = f.proxy.getWorldPosition(new THREE.Vector3());
    caster.set(middle.clone().add(new THREE.Vector3(0, 2, 0)), new THREE.Vector3(0, -1, 0));
    assert.ok(caster.intersectObject(f.proxy, false).length === 1, f.id + ': its box can be pointed at');
    caster.set(middle, new THREE.Vector3(0, -1, 0));
    assert.equal(caster.intersectObject(f.proxy, false).length, 0, f.id + ': not from within');
  }
});

// A small ship of one room, for what no find in the list shows.
const alone = (list) => {
  const own = new THREE.Scene();
  const room = new THREE.Group();
  room.add(new THREE.Mesh(new THREE.BoxGeometry(4, 0.1, 4), new THREE.MeshBasicMaterial()));
  own.add(room);
  own.updateMatrixWorld(true);
  const known = new Set();
  const them = gather(list, { zones: new Proxy({}, { get: () => room }), corridors: { rooms: {} }, scene: own, known, found: (id) => known.add(id) });
  return { room, them, known };
};

test('a thing of the room\'s own answers a touch and a sonic by the function the room gives it', () => {
  const { room, them, known } = alone([touched({ id: 'statue', name: 'A statue', room: 'console', at: [0, 0, 0], reach: [0.6, 1.8, 0.5], on: 'statue', line: 'Do not blink', sketch() {} })]);
  const statue = new THREE.Group();
  statue.name = 'statue';
  const had = [];
  statue.userData.touch = (how, f) => { had.push(how, f.id); return how === 'sonic' ? false : undefined; };
  room.add(statue);
  const f = them.by.get('statue');
  const said = [];
  them.said = (g, name) => said.push(name);
  const own = { ...drive, hand: null };
  view.position.set(0, 1.7, 2);
  view.updateMatrixWorld(true);
  run(them, 1, own, null);
  run(them, 1.1, own, null);
  click(f);
  run(them, 1.2, own, { id: 'tenth' });
  click(f);
  assert.deepEqual(had, ['touch', 'statue', 'sonic', 'statue']);
  assert.deepEqual(said, ['grind']);
  assert.ok(!f.held && !own.hand && known.has('statue'), 'it stays where it is, and is found');
  assert.ok(Math.abs(f.box.max.y - 1.8) < 1e-9, 'and is as tall as it can be pointed at');
});

test('where there is a renderer a find is made ready unseen, one large picture a frame, and then shown', async () => {
  const seen = { compiled: 0, sent: 0, most: 0 };
  const renderer = { compileAsync(some) { some.traverse(() => { seen.compiled += 1; }); return Promise.resolve(); }, initTexture() { seen.sent += 1; seen.now += 1; seen.most = Math.max(seen.most, seen.now); }, properties: { get: () => ({ currentProgram: { getUniforms() {} } }) } };
  const picture = () => new THREE.Texture({ width: 1024, height: 1024 });
  const later = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ map: picture() }));
  const make = (f) => { for (let k = 0; k < 3; k += 1) f.put(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial({ map: picture() })).visible = k === 0; f.warm(later); };
  const { them } = alone([{ id: 'one', name: 'One', room: 'console', place: { at: [0, 1, 0] }, line: 'One', shadow: false, make, work() {}, sketch() {} }]);
  const f = them.by.get('one');
  view.position.set(0, 1.7, 2);
  view.updateMatrixWorld(true);
  const own = { ...drive, hand: null, renderer };
  let frames = 0;
  for (; frames < 60 && !f.made; frames += 1) {
    seen.now = 0;
    run(them, 1 + frames / 60, own, null);
    assert.ok(f.made || !f.root.visible, 'not seen before it is ready');
    click(f);
    assert.ok(f.made || !f.held, 'nor to be taken');
    if (f.held) putBack(f);
    await null;
  }
  assert.ok(f.made && f.root.visible && !f.broken, 'shown at last');
  assert.equal(seen.compiled, 5, 'its three pieces, hidden ones too, what it keeps for later, and the veil');
  assert.equal(seen.sent, 4);
  assert.equal(seen.most, 1, 'one large picture a frame');
});

test('a find under a glass dome is caught, and one beside it is not', () => {
  const one = (x) => ({ id: 'one', name: 'One', room: 'console', place: { at: [x, 1.4, 0] }, line: 'One', shadow: false, make(f) { f.put(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial()); }, work() {}, sketch() {} });
  for (const [x, caught] of [[0, true], [0.3, false]]) {
    const { room, them } = alone([one(x)]);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.2, depthWrite: false }));
    dome.position.y = 0.05;
    room.add(dome);
    view.position.set(0, 1.7, 2);
    view.updateMatrixWorld(true);
    run(them, 1, { ...drive, hand: null }, null);
    assert.equal(enclosed(them.by.get('one')).share >= 0.75, caught);
  }
});

test('casting many rays at once finds what three finds for each', () => {
  const knot = new THREE.TorusKnotGeometry(0.6, 0.2, 90, 14);
  const list = [new THREE.Mesh(knot, new THREE.MeshBasicMaterial()), new THREE.Mesh(knot.toNonIndexed(), new THREE.MeshBasicMaterial({ side: THREE.BackSide }))];
  list[0].position.set(0.2, -1, 0);
  list[0].rotation.set(0.4, 1, 0.2);
  list[1].scale.set(1.4, 0.5, -0.8);
  list[1].position.set(-0.3, -1.6, 0.2);
  const many = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshBasicMaterial(), 40);
  for (let k = 0; k < 40; k += 1) many.setMatrixAt(k, new THREE.Matrix4().makeRotationY(k).setPosition(Math.sin(k * 7) * 0.9, -0.6 - (k % 5) * 0.3, Math.cos(k * 3) * 0.9));
  list.push(many, new THREE.Mesh(new THREE.BoxGeometry(3, 0.1, 3), Array.from({ length: 6 }, () => new THREE.MeshBasicMaterial())));
  list[3].position.y = -2.4;
  const froms = Array.from({ length: 60 }, (_, k) => new THREE.Vector3(Math.sin(k * 2.4) * k * 0.018, 0.3, Math.cos(k * 2.4) * k * 0.018));
  const way = new THREE.Vector3(0.15, -1, 0.05);
  const caster = new THREE.Raycaster();
  for (const mesh of list) mesh.updateMatrixWorld(true);
  const got = strikes(list, froms, way, 2.6);
  for (const mesh of list) for (const m of [mesh.material].flat()) m.side = THREE.DoubleSide;
  const met = new Set();
  froms.forEach((from, k) => {
    caster.set(from, way.clone().normalize());
    caster.far = 2.6;
    const hit = caster.intersectObjects(list, false)[0];
    assert.equal(got[k]?.distance, hit?.distance);
    if (hit) { met.add(hit.object); assert.equal(got[k].point.distanceTo(hit.point), 0); }
  });
  assert.ok(met.size >= 3, 'of several kinds');
});

test('a find set down before its table is shown is set down again when it is', () => {
  const { room, them } = alone([{ id: 'one', name: 'One', room: 'console', place: { at: [0, 1.4, 0] }, line: 'One', shadow: false, make(f) { f.put(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial()); }, work() {}, sketch() {} }]);
  const table = new THREE.Mesh(new THREE.BoxGeometry(1, 0.8, 1), new THREE.MeshBasicMaterial());
  table.position.y = 0.4;
  table.visible = false;
  room.add(table);
  const f = them.by.get('one');
  view.position.set(0, 1.7, 2);
  view.updateMatrixWorld(true);
  const own = { ...drive, hand: null };
  for (let k = 0; k < 20; k += 1) run(them, 1 + k / 10, own, null);
  assert.ok(f.root.position.y < 0.1, 'on the floor, with nothing else there');
  table.visible = true;
  for (let k = 0; k < 20; k += 1) run(them, 3 + k / 10, own, null);
  assert.ok(Math.abs(f.root.position.y - 0.8) < 1e-6, 'on the table');
  let n = 0;
  for (let k = 0; k < 200; k += 1) { run(them, 5 + k / 10, own, null); n = f.looks; }
  assert.equal(n, 0, 'and it stops looking');
});

test('many of one shape measure as they lie, not as the shape they share', () => {
  const make = (f) => {
    const many = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial(), 2);
    for (const k of [0, 1]) many.setMatrixAt(k, new THREE.Matrix4().makeScale(0.01, 0.01, 0.01).setPosition(k * 0.2, 0.01, 0));
    f.body.add(many);
  };
  const { them } = alone([{ id: 'one', name: 'One', room: 'console', place: { at: [0, 1.4, 0] }, line: 'One', shadow: false, make, work() {}, sketch() {} }]);
  view.position.set(0, 1.7, 2);
  view.updateMatrixWorld(true);
  run(them, 1, { ...drive, hand: null }, null);
  assert.ok(Math.abs(them.by.get('one').size - 0.22) < 1e-6);
});

test('a find lies on furniture that its room still holds back', () => {
  const top = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 1), new THREE.MeshBasicMaterial());
  top.layers.mask = 0;
  top.updateMatrixWorld(true);
  const hit = strike([top], new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0));
  assert.ok(hit && Math.abs(hit.point.y - 0.05) < 1e-6);
});

test('nothing of a find is drawn or reckoned while its room is out of sight', () => {
  for (const find of finds) {
    const f = all.by.get(find.id);
    ready(f);
    const { group } = f.room;
    group.visible = false;
    pass(0.2);
    let reckoned = 0;
    const every = f.spec.every;
    f.spec.every = () => { reckoned += 1; };
    pass(0.5);
    f.spec.every = every;
    group.visible = true;
    assert.ok(!f.body.visible && reckoned === 0, find.id);
    pass(0.1);
  }
});
