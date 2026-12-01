// Checks on drawing the hangar lean (lean.js): what each step leaves out could never have been
// seen, and what it draws is the same triangles as before.
//
//   node --test world/lean.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

// The station's skins are drawn on canvases; here stand-ins that do nothing.
const pen = new Proxy({}, {
  get: (kept, key) => {
    if (key === 'measureText') return (words) => ({ width: String(words).length * 50 });
    if (key === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
    if (key in kept) return kept[key];
    return () => ({ addColorStop() {} });
  },
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => pen }), addEventListener() {} };
const { THREE } = await import('../storyboard/rig.js');
await import('./bays.js');                          // first: baykit.js and deck.js import each other, and the world comes in by deck.js
const { buildStation } = await import('./station.js');
const { readRegion, regionFrustum, mayCover, MARGIN, CUT, reach, cutTransmission, cutting } = await import('./transmission.js');
const { warpUniforms } = await import('./warp.js');
const { LEAN } = await import('./lean.js');

test('drawing lean is the default, and ?lean=0 is the only way out of it', () => {
  assert.equal(LEAN, true);
});

test("leanStation draws the station's frame and its wheel in one mesh per paint, and the shuttles instanced", () => {
  const scene = new THREE.Scene();
  const { group } = buildStation(scene, { lean: true });
  const { group: plain } = buildStation(new THREE.Scene(), { lean: false });
  const count = (root, keep) => {
    let meshes = 0;
    let tris = 0;
    root.traverse((o) => {
      if (!o.isMesh || (keep && !keep(o))) return;
      meshes += 1;
      tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    });
    return { meshes, tris };
  };
  const wheel = group.getObjectByName('wheel');
  const shuttles = group.children.filter((o) => o.name.startsWith('shuttle '));
  assert.ok(wheel && wheel.userData.keep && shuttles.length === 5);
  const after = count(group);
  const before = count(plain);
  assert.ok(after.meshes * 1.5 < before.meshes, `the frame is merged (${before.meshes} meshes, now ${after.meshes})`);
  assert.equal(after.tris, before.tris, 'the same triangles');
  // And where they were: the fixed frame has the same area in all, within the same bounds (the
  // merge keeps places to a float's worth, far out as the station is).
  const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  // The wheel turns and the shuttles fly, each build at its own moment: the fixed frame is measured.
  const fixed = (root, visit) => { for (const o of root.children) { if (o.isGroup && o.userData.keep) continue; visit(o); fixed(o, visit); } };
  const measure = (root) => {
    root.updateMatrixWorld(true);
    let area = 0;
    const box = new THREE.Box3();
    fixed(root, (o) => {
      if (!o.isMesh) return;
      const position = o.geometry.attributes.position;
      const index = o.geometry.index;
      for (let i = 0; i < (index ? index.count : position.count); i += 3) {
        for (let k = 0; k < 3; k += 1) box.expandByPoint(p[k].fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(o.matrixWorld));
        area += p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).length() / 2;
      }
    });
    return { area, box };
  };
  const was = measure(plain);
  const now = measure(group);
  assert.ok(Math.abs(now.area - was.area) < was.area * 1e-5, `the same area drawn (${was.area} m2, now ${now.area})`);
  assert.ok(now.box.min.distanceTo(was.box.min) < 0.01 && now.box.max.distanceTo(was.box.max) < 0.01, 'within the same bounds');
  const paints = (root) => new Set(root.children.filter((o) => o.isMesh).map((o) => o.material)).size;
  const frame = group.children.filter((o) => o.isMesh);
  assert.equal(frame.length, paints(group), 'the fixed frame: one mesh per paint');
  assert.ok(frame.every((o) => o.geometry.attributes.color), "the merged frame keeps Blender's baked shade");
  const turning = (root) => count(root.getObjectByName('wheel'));
  assert.equal(turning(group).tris, turning(plain).tris, 'the wheel keeps its triangles');
  assert.equal(turning(group).meshes, paints(wheel), 'the wheel: one mesh per paint, turning on its own');
  const fleet = group.getObjectByName('shuttles');
  assert.ok(fleet.children.length && fleet.children.every((o) => o.isInstancedMesh && o.count === 5), 'the five shuttles share one model, instanced');
  for (const s of shuttles) assert.equal(s.children.filter((o) => o.isMesh).length, 0);
});

// A camera at the origin looking down -z, 1280 by 800, and a glass ball off to the right.
function view() {
  const camera = new THREE.PerspectiveCamera(60, 1280 / 800, 0.1, 4000);
  camera.updateMatrixWorld();
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  const glass = new THREE.MeshPhysicalMaterial({ transmission: 1, thickness: 1.1, roughness: 0.05, ior: 1.33 });   // the Invisible Jet's
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), glass);
  ball.position.set(12, 2, -40);
  ball.updateMatrixWorld();
  return { camera, ball, glass };
}

test('the part of the view a transmissive mesh reads holds every point its rays can reach', () => {
  const { camera, ball, glass } = view();
  const region = readRegion([{ object: ball, geometry: ball.geometry, material: glass }], camera, 1280, 800);
  assert.ok(region);
  const [x0, y0, x1, y1] = region;
  assert.ok(x1 - x0 < 1 && y1 - y0 < 1, 'a ball off to the side reads a small part of the view');
  // With nothing allowed for the glass turning on screen it is the ball, its thickness and
  // MARGIN; what is allowed for widens it by reach()'s pixels each way and no more.
  const allowed = CUT.turn;
  CUT.turn = 0;
  const tight = readRegion([{ object: ball, geometry: ball.geometry, material: glass }], camera, 1280, 800);
  CUT.turn = allowed;
  assert.ok(tight[2] - tight[0] < 0.3 && tight[3] - tight[1] < 0.4);
  const wider = reach(glass, 1280) - MARGIN;
  assert.ok(Math.abs((x1 - x0) - (tight[2] - tight[0]) - (4 * wider) / 1280) < 1e-9 && Math.abs((y1 - y0) - (tight[3] - tight[1]) - (4 * wider) / 800) < 1e-9);
  // Any point of the ball, moved by a ray as long as the glass is thick in any direction, lands
  // inside, short of the margin.
  const p = new THREE.Vector3();
  const d = new THREE.Vector3();
  const mx = (2 * MARGIN) / 1280;
  for (let i = 0; i < 2000; i += 1) {
    p.randomDirection().add(ball.position);
    p.add(d.randomDirection().multiplyScalar(glass.thickness));
    p.project(camera);
    assert.ok(p.x > x0 + mx * 0.99 && p.x < x1 - mx * 0.99 && p.y > y0 && p.y < y1);
  }
});

test('a transmissive mesh up against the eye may read anywhere: no cut', () => {
  const { camera, glass } = view();
  const near = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 4), glass);
  near.position.set(0, 0, -0.5);
  near.updateMatrixWorld();
  assert.equal(readRegion([{ object: near, geometry: near.geometry, material: glass }], camera, 1280, 800), null);
});

test('what lies outside the part read is skipped; what reaches into it, or opts out of culling, is drawn', () => {
  const { camera, ball, glass } = view();
  const region = readRegion([{ object: ball, geometry: ball.geometry, material: glass }], camera, 1280, 800);
  const frustum = regionFrustum(camera, region);
  const put = (x, y, z, r = 1) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 4), new THREE.MeshStandardMaterial());
    mesh.position.set(x, y, z);
    mesh.updateMatrixWorld();
    return mesh;
  };
  const behind = put(24, 4, -80, 3);                // seen through the ball, twice as far along its line
  const left = put(-15, 0, -40);                    // in view, far from it
  const wide = put(-30, 0, -40, 45);                // a wall that sweeps past it
  const always = put(-15, 0, -40);
  always.frustumCulled = false;
  assert.equal(mayCover(behind, behind.geometry, frustum), true);
  assert.equal(mayCover(left, left.geometry, frustum), false);
  assert.equal(mayCover(wide, wide.geometry, frustum), true);
  assert.equal(mayCover(always, always.geometry, frustum), true);
});

test('a rougher transmissive material reads wider round its place: the margin grows with the mip it reads', () => {
  const jet = new THREE.MeshPhysicalMaterial({ transmission: 1, thickness: 1.1, roughness: 0.05, ior: 1.33 });
  const frosted = new THREE.MeshPhysicalMaterial({ transmission: 1, roughness: 0.5, ior: 1.5 });
  const allowed = CUT.turn;
  try {
    // With nothing allowed for the surface turning on screen: the material's own roughness.
    CUT.turn = 0;
    assert.equal(reach(jet, 1280), MARGIN, "the Invisible Jet's glass, face on, reads the two finest mips");
    assert.equal(reach(new THREE.MeshPhysicalMaterial({ transmission: 1, roughness: 0 }), 1280), MARGIN, 'three never reads smoother than 0.0525');
    const mip = Math.ceil(Math.log2(1280) * 0.5);
    assert.equal(reach(frosted, 1280), MARGIN * 2 ** (mip - 1));
    assert.ok(reach(frosted, 1280) >= 3 * 2 ** mip, 'three texels of the coarsest mip read, either way');
    // All of it allowed for: the coarsest mip the index of refraction lets it read.
    CUT.turn = 1;
    assert.equal(reach(jet, 1280), MARGIN * 2 ** (Math.ceil(Math.log2(1280) * (1.33 * 2 - 2)) - 1));
  } finally {
    CUT.turn = allowed;
  }
  assert.ok(reach(jet, 1280) > MARGIN && reach(jet, 1280) <= 96, 'as built, room for the hull turning on screen, well short of the whole view');
  assert.ok(reach(jet, 320) <= reach(jet, 1280), 'a smaller picture has fewer mips to read');
  // And the part read grows by it.
  const { camera, ball } = view();
  const smooth = readRegion([{ object: ball, geometry: ball.geometry, material: jet }], camera, 1280, 800);
  jet.roughness = 0.5;
  jet.ior = 1.5;
  const rough = readRegion([{ object: ball, geometry: ball.geometry, material: jet }], camera, 1280, 800);
  assert.ok(rough[0] < smooth[0] && rough[2] > smooth[2] && rough[1] < smooth[1] && rough[3] > smooth[3]);
});

// A renderer that draws as three's does, as far as the cut can tell: a transmission pass into a
// picture of its own in the midst of a render, each thing drawn by its own renderBufferDirect.
function renderer(transmissive) {
  let target = null;
  const made = {
    drawn: [],
    getRenderTarget: () => target,
    renderLists: { get: () => ({ transmissive }) },
    renderBufferDirect(camera, scene, geometry, material, object) { made.drawn.push([target ? 'pass' : 'view', object.name]); },
    render(scene, camera) {
      const outer = target;
      target = { width: 1280, height: 800 };
      for (const thing of scene.solid) made.renderBufferDirect(camera, scene, thing.geometry, thing.material, thing, null);
      target = outer;
      for (const thing of [...scene.solid, ...transmissive.map((item) => item.object)]) made.renderBufferDirect(camera, scene, thing.geometry, thing.material, thing, null);
    },
  };
  return made;
}
const names = (list, where) => list.filter(([at]) => at === where).map(([, name]) => name);

test('in the transmission pass only what the glass can read is drawn; the view itself is drawn whole', () => {
  const { camera, ball, glass } = view();
  ball.name = 'glass';
  const solid = [['behind', 24, 4, -80, 3], ['left', -15, 0, -40, 1]].map(([name, x, y, z, r]) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 4), new THREE.MeshStandardMaterial());
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.updateMatrixWorld();
    return mesh;
  });
  const scene = { solid };
  const draw = (set) => {
    const made = renderer([{ object: ball, geometry: ball.geometry, material: glass }]);
    cutTransmission(made);
    set?.();
    try {
      made.render(scene, camera);
    } finally {
      cutting.on = true;                              // left on for the next draw: each case below turns off what it compares
      warpUniforms.uMirrorOn.value = 0;
    }
    return made.drawn;
  };
  cutting.on = true;                                // these checks are of the cut itself, whatever the page's default
  const lean = draw();
  assert.deepEqual(names(lean, 'pass'), ['behind']);
  assert.deepEqual(names(lean, 'view'), ['behind', 'left', 'glass']);
  // Drawn whole to compare (?lean=0).
  assert.deepEqual(names(draw(() => { cutting.on = false; }), 'pass'), ['behind', 'left']);
  // The curved glass's own pass moves every point: where a thing stands no longer says where it
  // is drawn, so nothing is left out of it.
  assert.deepEqual(names(draw(() => { warpUniforms.uMirrorOn.value = 1; }), 'pass'), ['behind', 'left']);
  // No transmissive thing in view: three draws no such pass, and nothing here is in the way.
  const none = renderer([]);
  cutTransmission(none);
  none.render(scene, camera);
  assert.deepEqual(names(none.drawn, 'pass'), ['behind', 'left']);
});
