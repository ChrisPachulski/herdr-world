// The observatory made ready before it is seen. Its thirty-odd shaders and its pictures, finished all in the frame it was
// first looked into, held that frame up for seconds. So a speck in the corridor, drawn as one comes along to the
// door, has them made a little a frame. Whoever is through the door before that is done finds the dome dim,
// and its lamps coming up.
import { THREE, basic } from './kit.js';

const SLICE = 3;                                      // milliseconds a frame
const PIXELS = 1.2e6;                                 // and of its pictures, so many dots
const PATIENCE = 300;                                 // frames of the dark at most, then the lamps come up on what there is
const RISE = 50;                                      // frames the lamps take to come up

export function madeReady(room, light, [low, high]) {
  const outside = room.parent;
  if (!outside) return { tick() {}, up: true };
  const things = [];
  room.traverse((o) => { if (o.isMesh || o.isPoints) things.push(o); });
  // The largest first: the walls, the floor and the dome are there before what stands about in them.
  const big = new Map(things.map((o) => { o.geometry.computeBoundingSphere(); return [o, o.geometry.boundingSphere.radius]; }));
  things.sort((a, b) => big.get(b) - big.get(a));
  // The dark itself: the inside of a black box as large as the room, open toward the door.
  const box = new THREE.BoxGeometry(high[0] - low[0], high[1] - low[1], low[2] - high[2]);
  box.setIndex([...box.index.array].filter((_, i) => i < 24 || i >= 30));
  const dark = new THREE.Mesh(box.translate((low[0] + high[0]) / 2, (low[1] + high[1]) / 2, (low[2] + high[2]) / 2), basic('#040302', { side: THREE.BackSide }));
  dark.name = 'observatory-dark';
  const spark = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }));
  spark.name = 'observatory-spark';
  spark.frustumCulled = false;
  outside.add(spark);
  let [steps, done, asked, target, open, risen] = [null, false, false, undefined, 0, 0];
  let [held, all, shown] = [false, false, 0];
  const fresh = [], first = [];                       // ready to be shown; and those drawn for the first time in this frame
  const some = (list) => ({ traverse: (act) => list.forEach(act), traverseVisible() {} });
  function* making(renderer, scene, camera) {
    const lots = [];
    for (let i = 0; i < things.length; yield) {
      const until = performance.now() + SLICE, before = renderer.getRenderTarget();
      renderer.setRenderTarget(target ?? null);       // as the picture on the screen is drawn: another is another shader
      do { const lot = { list: things.slice(i, i + 8), made: false }, end = () => { lot.made = true; }; renderer.compileAsync(some(lot.list), camera, scene).then(end, end); lots.push(lot); i += 8; } while (i < things.length && performance.now() < until);
      renderer.setRenderTarget(before);
    }
    const known = new Set();
    let sent = 0;
    while (lots.length) {
      const next = lots.findIndex((lot) => lot.made);
      if (next < 0) { yield; continue; }
      const [{ list }] = lots.splice(next, 1);
      for (const m of new Set(list.flatMap((o) => o.material))) {
        const program = renderer.properties.get(m).currentProgram;
        if (program && !known.has(program)) { known.add(program); const from = performance.now(); program.getUniforms(); if (performance.now() - from > SLICE / 3) yield; }
        for (const v of [...Object.values(m), ...Object.values(m.uniforms ?? {}).map((u) => u?.value)]) {
          if (!v?.isTexture || v.isRenderTargetTexture || !v.image || known.has(v)) continue;
          known.add(v);
          const dots = (v.image.width ?? 512) * (v.image.height ?? 512);
          if (sent && sent + dots > PIXELS) { yield; sent = 0; }
          sent += dots;
          renderer.initTexture(v);
        }
      }
      fresh.push(...list);
    }
  }
  spark.onBeforeRender = (renderer, scene, camera) => {
    const now = renderer.getRenderTarget();
    if (target === undefined || now === null) target = now;
    if (asked || done) return;
    asked = true;
    // Once the frame is drawn, not in the midst of it.
    Promise.resolve().then(() => {
      asked = false;
      steps ??= making(renderer, scene, camera);
      if (steps.next().done) { done = true; spark.onBeforeRender = () => {}; spark.visible = false; }
    });
  };
  // Every light of the room's own, as it is when it is up.
  const lamps = [...light.lamps, ...['moonlight', 'cove', 'above', 'below'].map((name) => light.shared[name].value)], full = lamps.map((c) => c.clone());
  const show = (o) => { if (o.userData.kept !== undefined) { o.layers.mask = o.userData.kept; delete o.userData.kept; } };
  const dim = (k) => lamps.forEach((c, i) => c.copy(full[i]).multiplyScalar(k));
  return {
    // Called every frame the room's door stands open. Nothing is shown before it is ready; what is, a few a
    // frame, since the first drawing of a thing sends its shape up too, and the lamps come up with them.
    tick() {
      if (risen >= 1 && all) return;
      open += 1;
      if (!held && !all) { held = true; room.add(dark); for (const o of things) { o.userData.kept = o.layers.mask; o.layers.mask = 0; } }
      for (const o of first.splice(0)) o.frustumCulled = true;
      if (!steps && open > 8) fresh.push(...things);  // nothing draws here that could make anything ready
      if (!all) {
        for (const o of fresh.splice(0, steps ? 4 : Infinity)) { show(o); shown += 1; if (o.frustumCulled) { o.frustumCulled = false; first.push(o); } }
        if ((done || !steps) && !fresh.length && !first.length && (steps || open > 8)) { all = true; dark.removeFromParent(); dark.geometry.dispose(); }
      }
      if (all || open > PATIENCE) { risen = Math.min(1, risen + 1 / RISE); }
      const up = risen * risen * (3 - 2 * risen), some = 0.05 + 0.5 * Math.min(1, shown / things.length);
      dim(some + (1 - some) * up);
    },
    get up() { return risen >= 1; },
  };
}
