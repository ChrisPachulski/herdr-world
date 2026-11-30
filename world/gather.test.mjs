// Checks on the hall's still meshes gathered for the curved glass's pass (gather.js): which
// materials may share a draw, meshes laid into one where they stand, a set gathered once it has
// stood still and taken apart when anything of it changes, what moves left out, three's order of
// drawing kept, and what cannot be gathered told why.
//
//   node --test world/gather.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const pen = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => pen }) };
const { THREE } = await import('../storyboard/rig.js');
const G = await import('./gather.js');
G.GATHER.budget = Infinity;                         // here every set due is laid in the pass it falls due; the budget has a check of its own

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, what + ': ' + a + ' is not within ' + tol + ' of ' + b);
const box = (material, at = [0, 0, 0], size = 1) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), material);
  mesh.position.set(...at);
  return mesh;
};
// A hall of its own: a scene, a gatherer, and one pass of the walk over it as mirror.js makes it.
function hall(options = {}) {
  const scene = new THREE.Scene();
  const gather = G.createGather(options);
  const pass = (apart = null) => {
    scene.updateMatrixWorld(true);
    const loose = [];
    const hidden = [];
    gather.begin(apart);
    const walk = (object, root) => {
      if (!object.visible) return;
      if (object.userData.spec) root = gather.rootOf(object);
      if (object.material && !gather.take(object, root, 0)) loose.push(object);
      for (const child of object.children) walk(child, root);
    };
    walk(scene, gather.rootOf(scene));
    gather.settle(() => true, (object) => loose.push(object), hidden);
    const shown = [];
    gather.group.traverse((o) => { if (o.isMesh && o.visible) shown.push(o); });
    return { loose, hidden, shown };
  };
  const passes = (n) => { let last = null; for (let k = 0; k < n; k += 1) last = pass(); return last; };
  return { scene, gather, pass, passes };
}
const triangles = (mesh) => mesh.geometry.index.count / 3;

test('materials alike in everything have one likeness; colour, glow and finish are left out of it only where the corners can carry them', () => {
  const a = new THREE.MeshStandardMaterial({ color: '#804020', roughness: 0.4 });
  const b = new THREE.MeshStandardMaterial({ color: '#804020', roughness: 0.4 });
  const c = new THREE.MeshStandardMaterial({ color: '#102030', roughness: 0.9, metalness: 0.5, emissive: '#FF0000', emissiveIntensity: 2 });
  const d = new THREE.MeshStandardMaterial({ color: '#804020', roughness: 0.4, side: THREE.DoubleSide });
  b.name = 'another name';
  assert.equal(G.likeness(a), G.likeness(b), 'two materials with the same values differ');
  assert.notEqual(G.likeness(a), G.likeness(c));
  assert.equal(G.likeness(a, false), G.likeness(c, false), 'colour, glow and finish were not left out');
  assert.notEqual(G.likeness(a, false), G.likeness(d, false), 'a material drawn from both sides passes for one drawn from one');
  const map = new THREE.Texture();
  assert.notEqual(G.likeness(a, false), G.likeness(new THREE.MeshStandardMaterial({ map }), false), 'a picture on it makes no difference');
  assert.equal(G.likeness(new THREE.MeshStandardMaterial({ map }), false), G.likeness(new THREE.MeshStandardMaterial({ map, color: '#00FF00' }), false));
  assert.equal(G.carries(a), true);
  assert.equal(G.carries(new THREE.MeshBasicMaterial()), true);
  assert.equal(G.carries(new THREE.MeshStandardMaterial({ vertexColors: true })), false, 'corners that carry colours of their own cannot carry the material\'s too');
  assert.equal(G.carries(new THREE.MeshNormalMaterial()), false);
  assert.deepEqual(G.finishOf(c), [c.color.r, c.color.g, c.color.b, 2 * c.emissive.r, 0, 0, 0.9, 0.5]);
  assert.deepEqual(G.finishOf(new THREE.MeshNormalMaterial()), [1, 1, 1, 1, 1, 1, 1, 1]);
});

test('meshes laid into one stand where they stood: corners in the world, normals turned with them, a mirrored mesh\'s faces turned back, each corner\'s finish its own', () => {
  const geometry = new THREE.BoxGeometry(1, 2, 3);
  const plain = new THREE.Matrix4().compose(new THREE.Vector3(10, 0, 5), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.7), new THREE.Vector3(1, 1, 1));
  const mirrored = new THREE.Matrix4().compose(new THREE.Vector3(-4, 2, 0), new THREE.Quaternion(), new THREE.Vector3(-2, 1, 1));
  const origin = new THREE.Vector3(3, 1, 2.5);
  const made = G.lay([[geometry, plain, [1, 0, 0, 0, 0, 0, 0.5, 0]], [geometry, mirrored, [0, 1, 0, 0.25, 0, 0, 1, 1]]], origin);
  const count = geometry.attributes.position.count;
  assert.equal(made.attributes.position.count, 2 * count);
  assert.equal(made.index.count, 2 * geometry.index.count);
  const p = new THREE.Vector3();
  const q = new THREE.Vector3();
  for (const [k, matrix] of [plain, mirrored].entries()) {
    for (let v = 0; v < count; v += 1) {
      p.fromBufferAttribute(geometry.attributes.position, v).applyMatrix4(matrix);
      q.fromBufferAttribute(made.attributes.position, k * count + v).add(origin);
      near(p.distanceTo(q), 0, 1e-5, 'a corner of mesh ' + k);
      assert.equal(made.attributes.uv.getX(k * count + v), geometry.attributes.uv.getX(v));
    }
  }
  // Every face still turns the way its corners' normals point: outward, the mirrored box's too.
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < made.index.count; i += 3) {
    a.fromBufferAttribute(made.attributes.position, made.index.getX(i));
    b.fromBufferAttribute(made.attributes.position, made.index.getX(i + 1));
    c.fromBufferAttribute(made.attributes.position, made.index.getX(i + 2));
    const face = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    n.fromBufferAttribute(made.attributes.normal, made.index.getX(i));
    near(n.length(), 1, 1e-5, 'a normal\'s length');
    near(face.dot(n), 1, 1e-4, 'face ' + i / 3 + ' against its normal');
  }
  // Each corner carries its own mesh's colour, glow and finish.
  assert.deepEqual([...made.attributes.gatherTint.array.slice(0, 3)], [1, 0, 0]);
  assert.deepEqual([...made.attributes.gatherTint.array.slice(count * 3, count * 3 + 3)], [0, 1, 0]);
  assert.deepEqual([...made.attributes.gatherGlow.array.slice(count * 3, count * 3 + 3)], [0.25, 0, 0]);
  assert.deepEqual([...made.attributes.gatherFinish.array.slice(0, 2)], [0.5, 0]);
  assert.deepEqual([...made.attributes.gatherFinish.array.slice(count * 2, count * 2 + 2)], [1, 1]);
  near(made.boundingSphere.center.clone().add(origin).distanceTo(new THREE.Vector3(3, 1, 2.5)), 0, 8, 'its bounds lie round the two');
  // With no finish to carry, the corners carry none.
  assert.equal(G.lay([[geometry, plain, null]]).attributes.gatherTint, undefined);
});

test('still meshes of one material are gathered once they have stood GATHER.steady passes: one mesh drawn for them, and they are hidden', () => {
  const { scene, gather, pass } = hall();
  const paint = new THREE.MeshStandardMaterial();
  const other = new THREE.MeshStandardMaterial({ map: new THREE.Texture() });
  const meshes = [box(paint, [0, 0, 0]), box(paint, [5, 0, 0]), box(paint, [0, 0, 7]), box(other, [9, 0, 9])];
  scene.add(...meshes);
  // First seen, then steady for a pass: still drawn one by one.
  for (let k = 0; k < G.GATHER.steady; k += 1) {
    const got = pass();
    assert.equal(got.loose.length, 4, 'gathered at pass ' + k);
    assert.equal(got.shown.length, 0);
  }
  const got = pass();
  assert.deepEqual(got.loose, []);
  assert.equal(got.hidden.length, 4);
  assert.equal(got.shown.length, 2, 'one mesh for each material');
  const three = got.shown.find((mesh) => mesh.material === paint);
  assert.ok(three, 'the three are not drawn with their own material');
  assert.equal(triangles(three), 3 * 12);
  assert.equal(three.frustumCulled, false);
  assert.equal(gather.stats.gathered, 2);
  assert.equal(gather.stats.hidden, 4);
  // The hall itself is not touched: the gathered meshes hang from the gatherer's own group.
  assert.equal(scene.children.length, 4);
  assert.ok(meshes.every((mesh) => mesh.visible && mesh.material && mesh.parent === scene));
  // And so it stays.
  const again = pass();
  assert.deepEqual(again.shown, got.shown);
  assert.equal(gather.stats.builds, 2);
});

test('the gathered mesh carries what three sorts and shades by: shadows, order, layers, and the cut faces the pass draws', () => {
  const cut = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2);
  const { scene, pass, passes } = hall({ cutOf: (object) => (object.userData.cut ? cut : null) });
  const paint = new THREE.MeshStandardMaterial();
  const lit = [box(paint), box(paint, [3, 0, 0])];
  const shaded = [box(paint, [0, 3, 0]), box(paint, [3, 3, 0])];
  const late = [box(paint, [0, 6, 0]), box(paint, [3, 6, 0])];
  for (const mesh of shaded) mesh.receiveShadow = true;
  for (const mesh of late) { mesh.renderOrder = 4; mesh.layers.enable(3); }
  lit[0].userData.cut = true;
  scene.add(...lit, ...shaded, ...late);
  const { shown } = passes(G.GATHER.steady + 1);
  assert.equal(shown.length, 3, 'meshes three sorts or shades differently were laid together');
  const of = (list) => shown.find((mesh) => mesh.receiveShadow === list[0].receiveShadow && mesh.renderOrder === list[0].renderOrder);
  assert.equal(of(shaded).receiveShadow, true);
  assert.equal(of(late).renderOrder, 4);
  assert.equal(of(late).layers.mask, late[0].layers.mask);
  assert.equal(triangles(of(lit)), cut.index.count / 3 + 12, 'the cut faces were not the ones laid');
  assert.equal(pass().shown.length, 3);
});

test('a mesh that moves while its root stands is drawn by itself, and for good after GATHER.restless moves; the rest are gathered again without it', () => {
  const { scene, gather, pass, passes } = hall();
  const paint = new THREE.MeshStandardMaterial();
  const still = [box(paint), box(paint, [4, 0, 0])];
  const door = box(paint, [8, 0, 0]);
  scene.add(...still, door);
  assert.equal(passes(G.GATHER.steady + 1).shown.length, 1);
  for (let k = 1; k <= G.GATHER.restless; k += 1) {
    door.position.x += 0.1;
    const got = pass();
    assert.equal(got.shown.length, 0, 'the set was drawn gathered with a member out of place');
    assert.ok(got.loose.includes(door));
  }
  assert.equal(gather.why(door), 'moves');
  // The two that stand are laid again (after twice the wait, having been found changed), the door never.
  let got = null;
  for (let k = 0; k < 2 * G.GATHER.steady + 2; k += 1) got = pass();
  assert.equal(got.shown.length, 1);
  assert.equal(triangles(got.shown[0]), 2 * 12);
  assert.deepEqual(got.loose, [door]);
  assert.deepEqual(new Set(got.hidden), new Set(still));
});

test('a root that moves takes its meshes with it: drawn one by one while it moves, none left out for good, gathered again once it rests', () => {
  const { scene, gather, pass, passes } = hall();
  const paint = new THREE.MeshStandardMaterial();
  const ship = new THREE.Group();
  ship.userData.spec = { id: 'tug' };
  const parts = [box(paint), box(paint, [2, 0, 0]), box(paint, [4, 0, 0])];
  ship.add(...parts);
  const floor = [box(paint, [0, -5, 0], 3), box(paint, [9, -5, 0], 3)];
  scene.add(ship, ...floor);
  // The ship's parts and the hall's are gathered apart: each root by itself.
  assert.equal(passes(G.GATHER.steady + 1).shown.length, 2);
  for (let k = 0; k < 2 * G.GATHER.restless; k += 1) {
    ship.position.z += 1.5;
    const got = pass();
    assert.equal(got.shown.length, 1, 'only the hall stays gathered while the ship flies');
    assert.deepEqual(new Set(got.loose), new Set(parts));
  }
  for (const part of parts) assert.equal(gather.why(part), '', 'a part of a ship that flew is left out for good');
  let got = null;
  for (let k = 0; k < 2 * G.GATHER.steady + 2; k += 1) got = pass();
  assert.equal(got.shown.length, 2);
  assert.deepEqual(got.loose, []);
  // Laid where the ship stands now.
  const mine = got.shown.find((mesh) => triangles(mesh) === 3 * 12);
  mine.geometry.computeBoundingBox();
  near(mine.geometry.boundingBox.getCenter(new THREE.Vector3()).add(mine.position).z, ship.position.z, 1e-4, 'where the gathered ship stands');
});

test('materials alike but for colour, glow and finish share a draw, each face keeping its own; a material that changes takes the set apart until it rests', () => {
  const { scene, gather, pass, passes } = hall();
  const red = new THREE.MeshStandardMaterial({ color: '#FF0000', roughness: 0.2 });
  const redToo = new THREE.MeshStandardMaterial({ color: '#FF0000', roughness: 0.2 });  // made next, so next in three's order
  const green = new THREE.MeshStandardMaterial({ color: '#00FF00', roughness: 0.7, emissive: '#101010' });
  const a = box(red);
  const b = box(green, [3, 0, 0]);
  scene.add(a, b);
  const { shown } = passes(G.GATHER.steady + 1);
  assert.equal(shown.length, 1, 'two materials that differ only in colour and finish were drawn apart');
  const [mesh] = shown;
  const twin = mesh.material;
  assert.notEqual(twin, red);
  // The twin draws as its like does, white, so each corner's own colour is all the colour there is.
  assert.equal(twin.id, red.id, 'the twin does not stand where its like stands in three\'s order');
  assert.equal(twin.isMeshStandardMaterial, true);
  assert.deepEqual([twin.color.r, twin.color.g, twin.color.b, twin.roughness, twin.metalness], [1, 1, 1, 1, 1]);
  assert.deepEqual([red.color.r, red.roughness], [1, 0.2], 'the like was changed');
  const tint = mesh.geometry.attributes.gatherTint;
  assert.deepEqual([tint.getX(0), tint.getY(0), tint.getX(24), tint.getY(24)], [1, 0, 0, 1]);
  assert.equal(mesh.geometry.attributes.gatherFinish.getX(24), Math.fround(0.7));
  // Its shader reads them unblended and multiplies where three's own values multiplied.
  const lib = THREE.ShaderLib.standard;
  const shader = { vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader, uniforms: {} };
  twin.onBeforeCompile(shader);
  assert.ok(shader.vertexShader.includes('flat varying vec3 vGatherTint;') && shader.vertexShader.includes('vGatherTint = gatherTint;'));
  for (const line of ['diffuseColor.rgb *= vGatherTint;', 'vec3 totalEmissiveRadiance = emissive * vGatherGlow;', 'roughnessFactor *= vGatherFinish.x;', 'metalnessFactor *= vGatherFinish.y;']) assert.ok(shader.fragmentShader.includes(line), line);
  // A lamp that changes colour: its set is drawn mesh by mesh until it rests, then laid anew.
  green.color.set('#0000FF');
  let got = pass();
  assert.equal(got.shown.length, 0);
  assert.deepEqual(new Set(got.loose), new Set([a, b]));
  for (let k = 0; k < 2 * G.GATHER.steady + 1; k += 1) got = pass();
  assert.equal(got.shown.length, 1);
  assert.equal(got.shown[0].geometry.attributes.gatherTint.getZ(24), 1);
  // GATHER.share 'same' shares only between materials alike in everything, 'none' not at all.
  const share = G.GATHER.share;
  try {
    const c = box(redToo, [6, 0, 0]);
    scene.add(c);
    G.GATHER.share = 'same';
    got = passes(G.GATHER.steady + 2);
    assert.equal(got.shown.length, 2, 'red and its like together, blue by itself');
    assert.ok(got.shown.some((m) => m.material === red && triangles(m) === 24));
    G.GATHER.share = 'none';
    assert.equal(passes(G.GATHER.steady + 2).shown.length, 3);
  } finally {
    G.GATHER.share = share;
  }
  assert.equal(gather.stats.asked, 3);
});

test('three\'s order of drawing is kept: materials share a draw only as neighbours in it, drawn in that order at the first one\'s place', () => {
  const { scene, pass, passes } = hall();
  // Made in this order, so numbered in it: hull, a panel with a picture on it, trim like the hull.
  const hull = new THREE.MeshStandardMaterial({ color: '#888888' });
  const panel = new THREE.MeshStandardMaterial({ map: new THREE.Texture() });
  const trim = new THREE.MeshStandardMaterial({ color: '#222222' });
  const paint = new THREE.MeshStandardMaterial({ color: '#AA0000' });
  assert.ok(hull.id < panel.id && panel.id < trim.id && trim.id < paint.id);
  // The trim's box lies exactly on the panel's: at one depth the later drawn shows, here the trim.
  scene.add(box(trim), box(panel), box(hull, [3, 0, 0]), box(paint, [6, 0, 0]));
  let { shown } = passes(G.GATHER.steady + 1);
  const like = (mesh) => Object.getPrototypeOf(mesh.material);
  assert.equal(shown.length, 3, 'hull by itself, the panel, and trim with paint: the panel stands between hull and trim');
  const order = shown.map((mesh) => mesh.material.id).sort((x, y) => x - y);
  assert.deepEqual(order, [hull.id, panel.id, trim.id], 'the draws do not stand in three\'s order where the materials stood');
  const run = shown.find((mesh) => mesh.material.id === trim.id);
  assert.equal(like(run), trim, 'the run is not drawn at its first material\'s place');
  assert.equal(triangles(run), 24);
  // Within a run the faces lie in the materials' order: trim's first, paint's after.
  const tint = run.geometry.attributes.gatherTint;
  near(tint.getX(0), trim.color.r, 1e-6, 'the first faces\' colour');
  near(tint.getX(24), paint.color.r, 1e-6, 'the later faces\' colour');
  // A see-through thing is not in that order (three sorts those by distance): it parts no run.
  panel.transparent = true;
  panel.needsUpdate = true;
  const glass = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.5 });
  scene.add(box(glass, [9, 0, 0]), box(glass, [12, 0, 0]));
  for (let k = 0; k < 2 * G.GATHER.steady + 3; k += 1) shown = pass().shown;
  const solid = shown.filter((mesh) => !mesh.material.transparent);
  assert.equal(solid.length, 2, 'the panel still parts the hull from the trim');
  // The panel is still remembered as it was first seen; a hall laid afresh has all three in one.
  const fresh = hall();
  fresh.scene.add(box(trim), box(panel), box(hull, [3, 0, 0]), box(paint, [6, 0, 0]));
  const again = fresh.passes(G.GATHER.steady + 1).shown.filter((mesh) => !mesh.material.transparent);
  assert.equal(again.length, 1);
  assert.equal(like(again[0]), hull);
  assert.equal(triangles(again[0]), 36);
});

test('a solid material that comes to be drawn between two that share a draw parts them', () => {
  const { scene, passes } = hall();
  const hull = new THREE.MeshStandardMaterial({ color: '#888888' });
  const panel = new THREE.MeshStandardMaterial({ map: new THREE.Texture() });
  const trim = new THREE.MeshStandardMaterial({ color: '#222222' });
  const hidden = box(panel, [0, 4, 0]);
  hidden.visible = false;
  scene.add(box(hull), box(trim, [3, 0, 0]), hidden);
  assert.equal(passes(G.GATHER.steady + 1).shown.length, 1);
  hidden.visible = true;
  const { shown, loose } = passes(2 * G.GATHER.steady + 3);
  assert.deepEqual(loose, []);
  assert.equal(shown.length, 3, 'hull and trim are still drawn as one, past the panel between them');
});

test('what cannot be gathered is told why and drawn by itself; see-through meshes only with GATHER.sheer', () => {
  const custom = new THREE.MeshStandardMaterial();
  const { scene, gather, passes } = hall({ own: (material) => material === custom, hook: (material) => !material.userData.unmovable });
  const paint = new THREE.MeshStandardMaterial();
  const sheer = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4 });
  const stepped = box(paint, [0, 9, 0]);
  stepped.onBeforeRender = () => {};
  const part = box(paint, [3, 9, 0]);
  part.geometry.setDrawRange(0, 6);
  const fixed = new THREE.MeshStandardMaterial();
  fixed.userData.unmovable = true;
  const cases = [
    [new THREE.InstancedMesh(new THREE.BoxGeometry(), paint, 2), 'not a plain mesh'],
    [new THREE.Mesh(new THREE.BoxGeometry(), [paint, paint]), 'several materials'],
    [box(new THREE.ShaderMaterial()), 'a shader of its own'],
    [box(new THREE.MeshPhysicalMaterial({ transmission: 1 })), 'glass or displaced'],
    [stepped, 'a step of its own when drawn'],
    [part, 'drawn in part'],
    [box(custom), 'a shader step of its own'],
    [box(fixed), 'cannot be moved'],
    [new THREE.Sprite(new THREE.SpriteMaterial()), 'not a plain mesh'],
  ];
  const veils = [box(sheer, [0, 0, 5]), box(sheer, [3, 0, 5])];
  const plain = [box(paint), box(paint, [3, 0, 0])];
  scene.add(...cases.map(([object]) => object), ...veils, ...plain);
  for (const [object, reason] of cases) assert.equal(gather.why(object), reason);
  let got = passes(G.GATHER.steady + 1);
  assert.deepEqual(new Set(got.loose), new Set(cases.map(([object]) => object)));
  assert.equal(got.shown.length, 2, 'the plain meshes and the see-through ones, each as one');
  const sheerWas = G.GATHER.sheer;
  try {
    G.GATHER.sheer = false;
    assert.equal(gather.why(veils[0]), 'see-through');
    got = passes(3);
    assert.equal(got.shown.length, 1, 'the plain meshes stay gathered');
    assert.ok(veils.every((veil) => got.loose.includes(veil)));
  } finally {
    G.GATHER.sheer = sheerWas;
  }
});

test('sets whose meshes are gone are let go after GATHER.idle passes, their gathered meshes with them', () => {
  const { scene, gather, passes } = hall();
  const paint = new THREE.MeshStandardMaterial();
  const ship = new THREE.Group();
  ship.userData.spec = { id: 'tug' };
  ship.add(box(paint), box(paint, [2, 0, 0]));
  scene.add(ship, box(paint, [0, -5, 0]), box(paint, [4, -5, 0]));
  assert.equal(passes(G.GATHER.steady + 1).shown.length, 2);
  const held = () => gather.group.children.reduce((n, under) => n + under.children.length, 0);
  assert.equal(held(), 2);
  scene.remove(ship);                               // towed away to the stores
  assert.equal(passes(3).shown.length, 1);
  assert.equal(gather.sets.size, 2, 'let go at once: a ship hidden for a moment would be laid again');
  passes(2 * G.GATHER.idle);
  assert.equal(gather.sets.size, 1);
  assert.equal(held(), 1, 'its gathered mesh was left behind');
});

test('a pass lays one set at least, and no more once its time is spent: the rest are drawn mesh by mesh until their turn', () => {
  const { scene, gather, pass, passes } = hall();
  const maps = [0, 1, 2].map(() => new THREE.MeshStandardMaterial({ map: new THREE.Texture() }));
  for (const [k, material] of maps.entries()) scene.add(box(material, [3 * k, 0, 0]), box(material, [3 * k, 3, 0]));
  const budget = G.GATHER.budget;
  G.GATHER.budget = -1;                             // spent before it starts
  try {
    passes(G.GATHER.steady);
    for (let laid = 1; laid <= 3; laid += 1) {
      const got = pass();
      assert.equal(got.shown.length, laid);
      assert.equal(got.loose.length, 2 * (3 - laid));
      assert.equal(gather.stats.waiting, 2 * (3 - laid));
    }
  } finally {
    G.GATHER.budget = budget;
  }
});

test('materials the pass changes one by one keep a draw each; everything let go is laid anew', () => {
  const { scene, gather, pass, passes } = hall();
  const a = new THREE.MeshBasicMaterial({ color: '#00AAFF' });
  const b = new THREE.MeshBasicMaterial({ color: '#00AAFF' });
  scene.add(box(a), box(a, [2, 0, 0]), box(b, [4, 0, 0]), box(b, [6, 0, 0]));
  assert.equal(passes(G.GATHER.steady + 1).shown.length, 1, 'two materials alike in everything were drawn apart');
  const apart = new Set([a]);
  let got = null;
  for (let k = 0; k < 2 * G.GATHER.steady + 3; k += 1) got = pass(apart);
  assert.equal(got.shown.length, 2);
  assert.ok(got.shown.some((mesh) => mesh.material === a) && got.shown.some((mesh) => mesh.material === b));
  const builds = gather.stats.builds;
  gather.clear();
  assert.equal(gather.group.children.reduce((n, under) => n + under.children.length, 0), 0, 'gathered meshes were left behind');
  assert.equal(pass(apart).shown.length, 0);
  assert.equal(passes(G.GATHER.steady + 1).shown.length, 1);
  assert.ok(gather.stats.builds > builds);
});

test('a laid mesh tells each mesh\'s own stretch of it and its bounds in plan, so a drawing can draw some of them', () => {
  const a = new THREE.BoxGeometry(1, 1, 1);
  const b = new THREE.BoxGeometry(2, 2, 2);
  const made = G.lay([
    [a, new THREE.Matrix4().makeTranslation(10, 0, -4), null],
    [b, new THREE.Matrix4().makeTranslation(-30, 5, 7).multiply(new THREE.Matrix4().makeScale(3, 3, 3)), null],
  ], new THREE.Vector3(1, 2, 3));
  const parts = made.userData.parts;
  assert.equal(parts.n, 2);
  assert.deepEqual(Array.from(parts.start), [0, a.index.count]);
  assert.deepEqual(Array.from(parts.count), [a.index.count, b.index.count]);
  assert.equal(parts.start[1] + parts.count[1], made.index.count, 'the stretches do not cover the mesh');
  // Where each stands in the world (not about the laid mesh's own place), its radius with its scale.
  near(parts.ball[0], 10, 1e-6, 'the first one\'s x');
  near(parts.ball[1], -4, 1e-6, 'the first one\'s z');
  near(parts.ball[2], Math.sqrt(3) / 2, 1e-6, 'the first one\'s radius');
  near(parts.ball[3], -30, 1e-6, 'the second one\'s x');
  near(parts.ball[4], 7, 1e-6, 'the second one\'s z');
  near(parts.ball[5], 3 * Math.sqrt(3), 1e-5, 'the second one\'s radius');
  // Each stretch's corners are that mesh's own.
  const position = made.attributes.position;
  for (let i = parts.start[1]; i < parts.start[1] + parts.count[1]; i += 1) {
    const x = position.getX(made.index.getX(i)) + 1;
    assert.ok(x < -26.9 && x > -33.1, 'a corner of the first mesh in the second one\'s stretch: x ' + x);
  }
});

test('a mesh wider than GATHER.wide is laid in chunks, its faces sorted by the square they stand in', () => {
  const floor = new THREE.PlaneGeometry(100, 100, 20, 20).rotateX(-Math.PI / 2);
  const crate = new THREE.BoxGeometry(1, 1, 1);
  const at = new THREE.Matrix4().makeTranslation(7, 0, -3);
  const made = G.lay([[crate, new THREE.Matrix4(), null], [floor, at, null]], new THREE.Vector3(2, 0, 2));
  const parts = made.userData.parts;
  assert.ok(parts.n > 40, 'chunks: ' + (parts.n - 1));
  assert.equal(parts.count[0], crate.index.count, 'the crate is one stretch');
  // The stretches follow one another and cover the mesh; every face of the floor is in one.
  let next = 0;
  for (let i = 0; i < parts.n; i += 1) { assert.equal(parts.start[i], next); next += parts.count[i]; }
  assert.equal(next, made.index.count);
  assert.equal(made.index.count, crate.index.count + floor.index.count);
  const position = made.attributes.position;
  let widest = 0;
  for (let i = 1; i < parts.n; i += 1) {
    const [x, z, r] = [parts.ball[i * 3], parts.ball[i * 3 + 1], parts.ball[i * 3 + 2]];
    widest = Math.max(widest, r);
    for (let k = parts.start[i]; k < parts.start[i] + parts.count[i]; k += 1) {
      const v = made.index.getX(k);
      assert.ok(Math.hypot(position.getX(v) + 2 - x, position.getZ(v) + 2 - z) <= r + 1e-4, 'a corner outside its chunk\'s bounds');
    }
  }
  assert.ok(widest < G.GATHER.cell * 1.5, 'a chunk ' + widest + ' m in radius');
  // The floor's faces all there, each once: its area is whole.
  let area = 0;
  const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let k = parts.start[1]; k < made.index.count; k += 3) {
    for (let c = 0; c < 3; c += 1) p[c].fromBufferAttribute(position, made.index.getX(k + c));
    area += p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).length() / 2;
  }
  near(area, 10000, 1e-2, 'the floor\'s area');
  // See-through faces keep their order: one stretch.
  assert.equal(G.lay([[floor, at, null]], new THREE.Vector3(), false).userData.parts.n, 1);
});
