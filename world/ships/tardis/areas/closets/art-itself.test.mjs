// node --test world/ships/tardis/areas/closets/art-itself.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { AWAY, MOST, VIEWS, company, itself, sitting, vantage, watched } from './art-itself.js';
import { THREE } from './kit.js';
import { selfIn } from '../../self.js';
import { POSES } from '../../silent.js';
import { FURNISHED } from '../../plan.js';

const PIC = { x: 6.42, d: 12.35 };
const BLOCKS = FURNISHED.art.filter((each) => Array.isArray(each));
// A place somebody could stand on the last bay's floor: clear of its walls and of what stands there by `room`.
const free = (x, d, room) => x > -4.34 + room && x < 7.34 - room && d > 12.55 + room && d < 17.9 - room
  && BLOCKS.every(([bx, bd, a, b]) => (b === undefined ? Math.hypot(x - bx, d - bd) > a + room : Math.abs(x - bx) > a + room || Math.abs(d - bd) > b + room));
const FLOOR = [];
for (let d = 12.9; d < 17.6; d += 0.35) for (let x = -4; x < 7.1; x += 0.35) if (free(x, d, 0.3)) FLOOR.push({ x, d });
// How far off the middle of what is painted from `view` the place (x, d) is, in radians, and how far from the painter.
const sight = (view, x, d) => {
  const [ax, ad, px, pd] = [view.aim.x - view.eye.x, view.aim.d - view.eye.d, x - view.eye.x, d - view.eye.d];
  return { far: Math.hypot(px, pd), askew: Math.acos((ax * px + ad * pd) / (Math.hypot(ax, ad) * Math.hypot(px, pd))) };
};

test('it is never painted again while it is looked at, and each time it is looked away from one more stands in it', () => {
  const s = sitting();
  const you = { x: 6.3, d: 14.5 };
  let t = 0;
  const run = (seconds, seen, from = you) => { const got = []; for (const until = t + seconds; t < until; t += 1 / 30) { const now = watched(s, t, seen, from); if (now) got.push({ ...now, at: t }); } return got; };
  assert.deepEqual(run(1, false).map((p) => [p.count, p.you]), [[0, null]], 'nobody has looked: the room, empty, once');
  for (let k = 1; k <= MOST + 2; k += 1) {
    assert.deepEqual(run(4, true), [], 'looked at for four seconds (' + k + ')');
    const from = t;
    const got = run(3, false);
    assert.equal(got.length, 1, 'looked away from for three: once (' + k + ')');
    assert.equal(got[0].count, Math.min(k, MOST));
    assert.deepEqual(got[0].you, you);
    assert.ok(got[0].at - from >= AWAY - 1 / 30 - 1e-9 && got[0].at - from < AWAY + 0.1, 'and ' + AWAY + ' s after it went out of sight (' + (got[0].at - from).toFixed(2) + ')');
  }
  assert.deepEqual(run(20, false), [], 'not looked at again, it stands as it is');
});

test('a glance in passing counts, a look that comes while it is being painted is kept, and whoever leaves takes them all', () => {
  const s = sitting();
  let t = 0;
  const run = (seconds, seen, from, ready = true) => { const got = []; for (const until = t + seconds; t < until; t += 1 / 30) { const now = watched(s, t, seen, from, ready); if (now) got.push(now); } return got; };
  run(1, false, { x: 0, d: 14 });
  assert.equal(run(1 / 30, true, { x: 5, d: 15 }).length, 0);
  assert.deepEqual(run(1, false, { x: 3, d: 16 }), [{ count: 1, you: { x: 5, d: 15 } }], 'painted where they stood when they looked, not where they have got to');
  // The brush still at work: looked at and away from twice over, nothing is begun, and the look is not lost.
  assert.equal(run(1, true, { x: 4, d: 14 }, false).length, 0);
  assert.equal(run(2, false, { x: 4, d: 14 }, false).length, 0);
  assert.deepEqual(run(1, false, { x: 4, d: 14 }), [{ count: 2, you: { x: 4, d: 14 } }]);
  // Drawn only now and then (a panel open over the page): eight pictures a second, thirty turns.
  for (let k = 0; k < 90; k += 1, t += 1 / 30) assert.equal(watched(s, t, k % 4 === 0, { x: 4, d: 14 }), null, 'looked at, at eight pictures a second');
  assert.deepEqual(run(1, false, null), [{ count: 0, you: null }], 'gone from the room: it is painted empty');
  assert.deepEqual(run(5, false, null), []);
  run(0.5, true, { x: 6, d: 15 });
  assert.deepEqual(run(1, false, { x: 6, d: 15 }), [{ count: 1, you: { x: 6, d: 15 } }], 'and begins again at one');
});

test('wherever in the bay they stood to look, one of the painter\'s two places has them well in the picture', () => {
  assert.ok(FLOOR.length > 250, FLOOR.length + ' places tried');
  const across = (70 / 2) * Math.PI / 180;
  let [first, second] = [0, 0];
  for (const you of FLOOR) {
    const view = vantage(you);
    const seen = sight(view, you.x, you.d);
    assert.ok(VIEWS.includes(view));
    assert.ok(seen.askew < across - 0.06 && seen.far > 2, JSON.stringify(you) + ' ' + seen.askew.toFixed(2) + ' off the middle, ' + seen.far.toFixed(1) + ' m off');
    if (view === VIEWS[0]) first += 1; else second += 1;
  }
  assert.equal(vantage(null), VIEWS[0], 'and the empty room is painted from the first');
  assert.ok(first > second && second > 20, first + ' from the corner, ' + second + ' from across the bay');
  // Before the picture itself, where it is looked at from, it is always the corner.
  for (let d = 13; d < 16.4; d += 0.2) for (let x = 3.6; x < 7.2; x += 0.2) if (free(x, d, 0.3)) assert.equal(vantage({ x, d }), VIEWS[0], x.toFixed(1) + ', ' + d.toFixed(1));
});

test('the others stand on free floor, apart, in the picture, out of the painter\'s sight of whoever looked, never between them and it, and behind them where there is room', () => {
  const across = (70 / 2) * Math.PI / 180;
  const off = (p, a, b) => { const [ux, ud] = [b[0] - a[0], b[1] - a[1]]; const along = Math.min(1, Math.max(0, ((p[0] - a[0]) * ux + (p[1] - a[1]) * ud) / (ux * ux + ud * ud))); return Math.hypot(p[0] - a[0] - ux * along, p[1] - a[1] - ud * along); };
  let behind = 0;
  for (const you of FLOOR) {
    const view = vantage(you);
    const stood = company(PIC, you, MOST);
    assert.equal(stood.length, MOST, MOST + ' of them fit, with ' + JSON.stringify(you));
    for (let k = 1; k <= MOST; k += 1) assert.deepEqual(company(PIC, you, k), stood.slice(0, k), 'one more leaves the others where they were');
    const all = [[you.x, you.d], ...stood];
    stood.forEach(([x, d], k) => {
      assert.ok(free(x, d, 0.49), 'on free floor: ' + x + ', ' + d);
      for (let j = 0; j <= k; j += 1) assert.ok(Math.hypot(x - all[j][0], d - all[j][1]) >= 1.2 - 1e-9, 'apart');
      const seen = sight(view, x, d);
      assert.ok(seen.askew < across - 0.08 && seen.far >= 3.5, 'in the picture, and not filling it');
      assert.ok(off([x, d], [view.eye.x, view.eye.d], [you.x, you.d]) >= 0.55 - 1e-9, 'clear of the painter\'s sight of them');
      assert.ok(off([x, d], [you.x, you.d], [PIC.x, PIC.d]) >= 0.8 - 1e-9, 'and not between them and the picture');
    });
    // Before the picture, with floor behind: none stands close under the painter, and the first two to come are behind them.
    if (you.x > 4.5 && you.d > 13.4 && you.d < 15.2) {
      const far = Math.hypot(you.x - PIC.x, you.d - PIC.d);
      for (const [x, d] of stood) assert.ok(sight(view, x, d).far >= 5, 'five metres and more from the painter: ' + x + ', ' + d);
      for (const [x, d] of stood.slice(0, 2)) { assert.ok(((x - you.x) * (you.x - PIC.x) + (d - you.d) * (you.d - PIC.d)) / far > 0.3, 'behind ' + JSON.stringify(you) + ': ' + x + ', ' + d); behind += 1; }
    }
  }
  assert.ok(behind > 50, behind + ' checked standing behind');
});

test('they can be counted: with three about them nobody is hidden behind another, and with all six in few pictures', () => {
  // How much of the width of each, 0.45 either side of its middle, those nearer the painter have before it.
  const hidden = (view, all) => {
    const seen = all.map(([x, d]) => { const [dx, dd] = [x - view.eye.x, d - view.eye.d]; const far = Math.hypot(dx, dd); return { far, way: Math.atan2(dx, dd), half: Math.asin(0.45 / far) }; });
    const turn = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    return seen.filter((one) => {
      let before = 0;
      for (let k = 0; k < 40; k += 1) { const a = one.way + one.half * ((k + 0.5) / 20 - 1); if (seen.some((other) => other.far < one.far && turn(a - other.way) < other.half)) before += 1; }
      return before > 24;
    }).length;
  };
  let some = 0;
  for (const you of FLOOR) {
    const view = vantage(you);
    const stood = company(PIC, you, MOST, view);
    assert.equal(hidden(view, [[you.x, you.d], ...stood.slice(0, 3)]), 0, 'three, with ' + JSON.stringify(you));
    if (hidden(view, [[you.x, you.d], ...stood])) some += 1;
  }
  assert.ok(some < FLOOR.length * 0.2, some + ' of ' + FLOOR.length + ' pictures of all six have one hidden');
});

///////////////
// As the page runs it
///////////////

// A renderer that draws nothing: what it was asked for is kept, and the picture it reads back is one flat colour.
const renderer = () => {
  const r = {
    target: null, drawn: [], xr: { enabled: true }, shadowMap: { autoUpdate: true }, autoClear: false,
    state: { buffers: { depth: { setMask() {} } } },
    getRenderTarget: () => r.target,
    setRenderTarget(target) { r.target = target; },
    render(scene, camera) {
      if (camera.isOrthographicCamera) return;      // (what was drawn, brought down to the size it is painted from)
      const shown = [];
      scene.traverse((part) => { if (part.isMesh && part.visible && part.layers.test(camera.layers) && /^(self-(body|worn-)|silent-suit)/.test(part.name)) { let up = part; let seen = true; while (up) { seen &&= up.visible; if (/^(self|silent-\d)$/.test(up.name)) break; up = up.parent; } if (seen && up) shown.push([up.name, part.name, up.position.toArray().map((v) => +v.toFixed(2))]); } });
      r.drawn.push({ into: r.target, at: camera.position.toArray().map((v) => +v.toFixed(2)), shown });
    },
    readRenderTargetPixels(target, x, y, w, h, bytes) { bytes.fill(120); },
    compileAsync: () => Promise.resolve(),
  };
  return r;
};
// A canvas that keeps count of what is drawn on it.
const canvas = () => {
  const c = { width: 0, height: 0, strokes: 0, images: [] };
  const pen = new Proxy({}, {
    get: (own, key) => {
      if (key === 'stroke') return () => { c.strokes += 1; };
      if (key === 'drawImage') return (from) => { c.images.push(from); };
      if (key === 'createRadialGradient' || key === 'createLinearGradient') return () => ({ addColorStop() {} });
      if (key === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
      return key in own ? own[key] : () => {};
    },
    set: (own, key, value) => { own[key] = value; return true; },
  });
  c.getContext = () => pen;
  return c;
};

test('in the room: taken only in the page\'s own drawing, with whoever looked and the others in it, and hung only out of sight', () => {
  const had = globalThis.document;
  globalThis.document = { createElement: () => canvas() };
  try {
    const scene = new THREE.Scene();
    const room = new THREE.Group();
    room.position.set(30, 4, -20);
    room.rotation.y = 0.7;
    scene.add(room);
    const hung = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 1.17), new THREE.MeshBasicMaterial());
    hung.position.set(PIC.x, 2.7, -PIC.d - 0.02);
    hung.rotation.y = Math.PI;
    room.add(hung);
    const texture = { image: Object.assign(canvas(), { width: 800, height: 600 }), needsUpdate: false };
    const [queue, r, me] = [[], renderer(), selfIn(scene)];
    let changed = 0;
    const tick = itself({ room, canvas: hung, texture, pic: PIC, later: (task) => queue.push(task), whole: () => !queue.length, shown: () => { changed += 1; } });
    const painter = room.getObjectByName('art-itself-painter');
    scene.updateMatrixWorld(true);
    const eye = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 400);
    const [sees, picture] = [new THREE.Frustum(), new THREE.Matrix4()];
    const you = { x: 6.3, d: 14.5 };
    let t = 0;
    // The page for `seconds`: whoever walks it at `from` looking at (x, y, d) of the room; each picture drawn as
    // three.js draws one (what is in it is told so), a mirror's picture first, and three pieces of the brush's work.
    const page = (seconds, from, look) => {
      for (const until = t + seconds; t < until; t += 1 / 30) {
        tick(t, from);
        eye.position.copy(room.localToWorld(new THREE.Vector3(from?.x ?? 1.5, 1.7, -(from?.d ?? -3))));
        eye.lookAt(room.localToWorld(new THREE.Vector3(look[0], look[1], -look[2])));
        eye.updateMatrixWorld(true);
        sees.setFromProjectionMatrix(picture.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
        for (const target of [{}, null]) {
          r.target = target;
          if (sees.intersectsObject(hung)) hung.onBeforeRender(r, scene, eye);
          painter.onBeforeRender(r, scene, eye);
        }
        for (let k = 0; k < 3; k += 1) queue.shift()?.();
      }
    };
    const wall = [1.5, 2.4, 17.9];
    page(3, null, wall);
    assert.equal(r.drawn.length, 1, 'the empty room, once');
    assert.ok(r.drawn[0].into?.isWebGLRenderTarget && r.drawn[0].into.isXRRenderTarget, 'into a picture of its own, toned as the page is');
    assert.deepEqual(r.drawn[0].shown, [], 'with nobody in it');
    assert.deepEqual([r.target, r.xr.enabled, r.shadowMap.autoUpdate, r.autoClear], [null, true, true, false], 'and the renderer left as it was');
    assert.equal(changed, 1);
    assert.equal(texture.image.images.length, 1, 'hung');
    assert.ok(texture.image.images[0].strokes > 5000, texture.image.images[0].strokes + ' strokes of the brush on it');
    me.wear('scarf');
    for (let k = 1; k <= 3; k += 1) {
      page(2, you, [PIC.x, 2.7, PIC.d]);
      assert.equal(r.drawn.length, k, 'looked at, it is left alone (' + k + ')');
      page(0.2, you, wall);
      assert.equal(r.drawn.length, k, 'and for a moment after');
      page(2, you, wall);
      assert.equal(r.drawn.length, k + 1, 'out of sight, it is taken again');
      const { shown, at } = r.drawn[k];
      const from = room.worldToLocal(new THREE.Vector3(...at));
      assert.deepEqual([from.x, from.y, -from.z].map((v) => +v.toFixed(2)), [VIEWS[0].eye.x, VIEWS[0].eye.y, VIEWS[0].eye.d], 'from the painter\'s corner');
      const who = shown.filter(([, part]) => part === 'self-body');
      assert.deepEqual(who.map(([name]) => name), ['self'], 'whoever looked, once');
      const mine = room.worldToLocal(new THREE.Vector3(...who[0][2]));
      assert.ok(Math.hypot(mine.x - you.x, -mine.z - you.d) < 0.02 && Math.abs(mine.y) < 0.02, 'where they stood');
      const worn = shown.filter(([, part]) => part.startsWith('self-worn-')).map(([name, part]) => [name === 'self', part.slice(10)]);
      assert.deepEqual(worn, [[true, 'scarf']], 'in what they wear');
      const others = shown.filter(([, part]) => part === 'silent-suit').map(([name]) => name);
      assert.deepEqual(others, Array.from({ length: k }, (_, j) => 'silent-' + j), 'and ' + k + ' of the Silents, each once');
      assert.equal(changed, k + 1);
      assert.equal(me.body.visible, false);
      assert.ok(scene.children.filter((one) => /^silent-\d$/.test(one.name)).every((one) => !one.visible), 'afterwards none of them is anywhere');
    }
    assert.equal(me.outfit, 'scarf');
    // Looked back at before the brush is done: what is on the wall stays until it is out of sight again.
    page(1, you, [PIC.x, 2.7, PIC.d]);
    const before = changed;
    for (let k = 0; k < 15; k += 1) { tick(t, you); t += 1 / 30; }
    r.target = null;
    painter.onBeforeRender(r, scene, eye);
    assert.equal(r.drawn.length, 5, 'taken');
    page(3, you, [PIC.x, 2.7, PIC.d]);
    assert.equal(queue.length, 0, 'the brush has done');
    assert.equal(changed, before, 'but not hung while it is looked at');
    page(0.5, you, wall);
    assert.equal(changed, before + 1, 'hung once it is not');
  } finally {
    globalThis.document = had;
  }
});

test('there are six Silents, no two standing alike, each on its feet, taller than whoever looks and under the painter\'s eye', () => {
  assert.equal(MOST, POSES.length);
  assert.equal(new Set(POSES.map((pose) => JSON.stringify(pose))).size, MOST);
  const scene = new THREE.Scene();
  const me = selfIn(scene);
  let made = 1;
  while (me.rehearse()) made += 1;
  const they = scene.children.filter((one) => /^silent-\d$/.test(one.name));
  assert.deepEqual([they.length, made - 1], [MOST, MOST], 'made one at a time ahead of being wanted');
  for (const one of they) {
    assert.equal(one.visible, false, 'nobody sees one');
    one.traverse((part) => assert.ok(!part.isMesh || !part.layers.test(new THREE.Layers()), 'nor is it on a layer an eye in the ship draws'));
    one.updateMatrixWorld(true);
    const box = new THREE.Box3();
    one.traverse((part) => { if (part.isMesh && part.name !== 'silent-shade') box.expandByObject(part, true); });
    assert.ok(Math.abs(box.min.y) < 0.02, one.name + ' stands on the floor: ' + box.min.y.toFixed(3));
    assert.ok(box.max.y > 2.1 && box.max.y < 2.6, one.name + ' is ' + box.max.y.toFixed(2) + ' m tall');
    assert.ok(box.min.x > -0.6 && box.max.x < 0.6 && box.min.z > -0.85 && box.max.z < 0.45, one.name + ' keeps to its own place');
  }
});
