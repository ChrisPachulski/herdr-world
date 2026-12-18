// A room's own reflections: what the polished metal of a room mirrors, taken from the room itself
// rather than from the painted surroundings wear.js gives every room alike. reflect(zone) renders
// the room once, from a point in it, into a cube (THREE.CubeCamera), blurs that by roughness
// (THREE.PMREMGenerator), and hands it to the room's mirroring worn materials in place of their
// surroundings. Their reflections are read box-projected: the way a point reflects is followed out
// to the room's box and looked up from the probe's point toward where it meets the box, so a lamp
// on the ceiling lands on the deck under it as seen from the eye, not as seen from the probe.
//
// One call per room, after its occlude (shade.js), which may hand its meshes copies of their
// materials: reflect(zone, { at, box, only }). Taken once, when the room is first drawn and every
// bake in the zone is in; nothing moves in it afterwards (moving parts are caught as they stand).
// Nothing is done where there is no page (Node, the tests) or at the lowest graphics level, where
// nothing is worn; a room that does not call it is drawn exactly as before.
import { THREE } from '../rig.js';
import { LEVEL, wear } from './wear.js';

const WAIT = 700;                                   // milliseconds after the room's bakes are in (their fade is 500)

// `zone` the room's group; `at` the probe's point and `box` [[x, y, z], [x, y, z]] the room's
// walls, deck and ceiling, both in the zone's metres (the box defaults to the bounds of every worn
// mesh in the zone, the point to the box's middle); `only` picks the meshes that take it; `size` the
// cube's side in pixels; `near` and `far` the cube camera's range; `mirror` and `rough` the
// materials' envMapIntensity and roughness once the probe is in (as they were until then);
// `lamps` the materials of the lamps' faces, drawn `glow` times brighter while the room is taken
// (and with `bulbs`, a ball that many metres across at each of the zone's point lights, as bright
// and tinted `warm`),
// and every light in the scene `dim` times as strong then, so the lamps stand out of the room they
// light; `sharp` scales the roughness the probe is read at, `streak` draws what it mirrors out
// toward the eye by that many radians either way, `contrast` a power on what it mirrors about
// `pivot` (above it brighter, below darker); `fill` the share of the room's fill the materials then
// take (wear's `fill`), as the room's own light round them is darker than a painted room's. Returns the probe's state
// ({ materials, done, ms }), or null where there is nothing to do.
export function reflect(zone, { at = null, box = null, only = null, size = 256, near = 0.05, far = 40, mirror = null, rough = null, lamps = [], glow = 1, bulbs = 0, warm = '#FFFFFF', dim = 1, sharp = 1, streak = 0, contrast = 1, pivot = 1, patience = 4000, fill = null } = {}) {
  if (typeof globalThis.document?.createElementNS !== 'function' || LEVEL === 'low') return null;
  const meshes = [];
  zone.traverse((o) => {
    if (o.isMesh && !Array.isArray(o.material) && o.material?.userData?.wear && o.material.envMap && (!only || only(o))) meshes.push(o);
  });
  if (!meshes.length) return null;
  zone.updateWorldMatrix(true, true);
  const into = zone.matrixWorld.clone().invert();
  const bounds = new THREE.Box3();
  if (box) bounds.set(new THREE.Vector3(...box[0]), new THREE.Vector3(...box[1]));
  else zone.traverse((o) => { if (o.isMesh && o.material?.userData?.wear) bounds.union(new THREE.Box3().setFromObject(o).applyMatrix4(into)); });
  const point = at ? new THREE.Vector3(...at) : bounds.getCenter(new THREE.Vector3());
  const probe = {
    wearProbeFrame: { value: new THREE.Matrix4() },
    wearProbeAt: { value: point.clone() },
    wearProbeMin: { value: bounds.min.clone() },
    wearProbeMax: { value: bounds.max.clone() },
    wearProbeBack: { value: new THREE.Matrix3() },
    wearProbeLook: { value: new THREE.Vector4(sharp, streak, contrast, pivot) },
  };
  const materials = [...new Set(meshes.map((mesh) => mesh.material))];
  const state = { materials, done: false, ms: null, size };
  zone.userData.probes = [...(zone.userData.probes ?? []), state];
  let renderer = null;
  let scene = null;
  let asked = 0;
  let drawn = 0;
  let view = null;
  const follow = () => probe.wearProbeFrame.value.copy(zone.matrixWorld).invert();
  // The room taken a step a frame, so no frame is held up: the programs the room is drawn with into
  // the cube (a cube is drawn untoned, in linear colour, so every material needs a program of its
  // own for it) compiled a few milliseconds' worth at a time and off the page's thread where the
  // browser can (renderer.compileAsync); then one face of the cube a frame; then the blur; then the
  // mirroring materials' copies, made with the probe in them and compiled before they are swapped in.
  // state.steps holds each step's milliseconds, state.ms the longest.
  const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
  const step = async (name, work) => {
    await frame();
    const t = performance.now();
    const out = await work();
    state.steps.push([name, performance.now() - t, t]);
    return out;
  };
  const capture = async () => {
    const begun = performance.now();
    const programs = () => renderer.info.programs?.length ?? 0;
    state.programs = { before: programs() };
    state.steps = [];
    zone.updateWorldMatrix(true, true);
    const target = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
    const camera = new THREE.CubeCamera(near, far, target);
    camera.position.copy(point).applyMatrix4(zone.matrixWorld);
    camera.updateMatrixWorld(true);
    if (camera.coordinateSystem !== renderer.coordinateSystem) {
      camera.coordinateSystem = renderer.coordinateSystem;
      camera.updateCoordinateSystem();
    }
    // Each of the zone's point lamps as a bright ball of `bulbs` metres while the room is taken, for
    // lamps whose faces are drawn small or not at all; hidden but for the cube's faces.
    const balls = [];
    if (bulbs > 0) zone.traverse((o) => {
      if (!o.isPointLight) return;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(bulbs, 12, 8), new THREE.MeshBasicMaterial({ color: o.color.clone().multiply(new THREE.Color(warm)).multiplyScalar(glow) }));
      ball.position.copy(o.position);
      ball.visible = false;
      balls.push(ball);
    });
    for (const ball of balls) zone.add(ball);
    // The programs for the cube, a slice at a time, the cube's target bound while they are made.
    const drawnThings = [];
    scene.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) drawnThings.push(o); });
    const some = (list) => ({ traverse: (fn) => list.forEach(fn), traverseVisible: () => {} });
    // A slice a frame, and each slice's programs ready before the next is begun, so the driver's
    // compiling is spread too.
    for (let i = 0; i < drawnThings.length;) {
      const ready = await step('compile', () => {
        const until = performance.now() + 4;
        const slice = [];
        while (i < drawnThings.length && (performance.now() < until || !slice.length) && slice.length < 12) {
          slice.push(drawnThings[i]);
          i += 1;
        }
        const was = renderer.getRenderTarget();
        renderer.setRenderTarget(target, 0);
        const made = renderer.compileAsync(some(slice), camera.children[0], scene);
        renderer.setRenderTarget(was);
        return { made };
      });
      await ready.made;
    }
    state.programs.compiled = programs();
    // The cube, a face a frame, the lamps brighter and the room's light dimmer only while each is drawn.
    for (let face = 0; face < 6; face += 1) {
      await step(`face ${face}`, () => {
        const kept = lamps.map((material) => [material, material.color?.clone(), material.emissiveIntensity]);
        for (const [material] of kept) {
          material.color?.multiplyScalar(glow);
          if (material.emissiveIntensity !== undefined) material.emissiveIntensity *= glow;
        }
        const lights = [];
        scene.traverse((o) => { if (o.isLight) lights.push([o, o.intensity]); });
        for (const [light, power] of lights) light.intensity = power * dim;
        for (const ball of balls) ball.visible = true;
        const was = [renderer.getRenderTarget(), renderer.getActiveCubeFace(), renderer.getActiveMipmapLevel()];
        const xr = renderer.xr.enabled;
        renderer.xr.enabled = false;
        target.texture.mipmapsAutoUpdate = false;
        // The shadows as the page last drew them, not drawn again for each face.
        const shadows = renderer.shadowMap.autoUpdate;
        renderer.shadowMap.autoUpdate = false;
        renderer.setRenderTarget(target, face, 0);
        renderer.render(scene, camera.children[face]);
        renderer.shadowMap.autoUpdate = shadows;
        renderer.setRenderTarget(...was);
        renderer.xr.enabled = xr;
        for (const ball of balls) ball.visible = false;
        for (const [light, power] of lights) light.intensity = power;
        for (const [material, color, emissive] of kept) {
          if (color) material.color.copy(color);
          if (emissive !== undefined) material.emissiveIntensity = emissive;
        }
      });
    }
    state.programs.drawn = programs();
    for (const ball of balls) { ball.removeFromParent(); ball.geometry.dispose(); ball.material.dispose(); }
    // ?probeshow in the page's address: the cube laid out flat, as globalThis.__probeShot (a PNG's
    // data URL), to see what a room mirrors. Nothing is done without it.
    if (/probeshow/.test(globalThis.location?.search ?? '')) await step('show', () => { globalThis.__probeShot = show(renderer, target); });
    const pmrem = await step('blur setup', () => {
      const made = new THREE.PMREMGenerator(renderer);
      made.compileCubemapShader();
      return made;
    });
    const blurred = await step('blur', () => pmrem.fromCubemap(target.texture));
    pmrem.dispose();
    target.dispose();
    // The probe was taken along the world's axes as the zone then lay: a way in the zone's
    // metres is turned back into those axes to be looked up.
    probe.wearProbeBack.value.setFromMatrix4(new THREE.Matrix4().extractRotation(zone.matrixWorld));
    follow();
    // Copies of the mirroring materials with the probe in them, compiled for the page before they
    // are swapped in (a material changed in place would compile on the frame it is next drawn).
    const copies = await step('copies', () => {
      const made = new Map();
      for (const material of materials) {
        const kept = material.userData;
        material.userData = {};
        const copy = material.clone();
        material.userData = kept;
        copy.userData = { ...kept, wear: Object.fromEntries(Object.entries(kept.wear).filter(([name]) => name.startsWith('wearAo'))) };
        wear(copy, kept.wearWith);
        copy.envMap = blurred.texture;
        copy.defines = { ...copy.defines, WEAR_PROBE: '' };
        Object.assign(copy.userData.wear, probe);
        if (mirror !== null) copy.envMapIntensity = mirror;
        if (rough !== null) copy.roughness = rough;
        if (fill !== null) copy.userData.wear.wearFinish.value.w = fill;
        made.set(material, copy);
      }
      const stand = meshes.map((mesh) => Object.assign(Object.create(mesh), { material: made.get(mesh.material) }));
      const was = renderer.getRenderTarget();
      renderer.setRenderTarget(null);
      const ready = renderer.compileAsync(some(stand), view ?? camera.children[0], scene);
      renderer.setRenderTarget(was);
      return ready.then(() => made);
    });
    await step('swap', () => {
      for (const mesh of meshes) mesh.material = copies.get(mesh.material) ?? mesh.material;
    });
    state.materials = [...copies.values()];
    state.programs.after = programs();
    const longest = Math.max(...state.steps.map(([, ms]) => ms));
    Object.assign(state, { done: true, ms: longest, wall: performance.now() - begun, texture: blurred.texture });
    console.info(`reflect: ${zone.name || 'room'} taken over ${state.wall.toFixed(0)} ms in ${state.steps.length} steps, the longest ${longest.toFixed(1)} ms (${state.steps.find(([, ms]) => ms === longest)[0]}), ${materials.length} materials, programs ${JSON.stringify(state.programs)}`);
    console.debug(`reflect steps: ${JSON.stringify(state.steps.map(([name, ms, t]) => [name, Math.round(t), Math.round(ms)]))}`);
  };
  // Every bake in the zone in, and a moment for its shade to come on, before the room is taken; or,
  // where a bake runs long, `patience` milliseconds after the room was first drawn.
  const ready = () => (zone.userData.shades ?? []).every((shade) => shade.done);
  const wait = () => {
    if (state.done) return;
    if (!ready() && performance.now() - drawn < patience) { asked = 0; setTimeout(wait, 100); return; }
    if (!asked) asked = performance.now();
    if (performance.now() - asked < WAIT) { setTimeout(wait, 100); return; }
    capture();
  };
  // The renderer and the scene come from the first time one of the meshes is drawn.
  // Any of them: one may be out of sight, hidden or never drawn.
  for (const mesh of meshes) {
    const before = mesh.onBeforeRender;
    mesh.onBeforeRender = function onBeforeRender(r, s, c, ...rest) {
      if (!renderer) {
        renderer = r;
        scene = s;
        view = c;
        drawn = performance.now();
        setTimeout(wait, 0);
      }
      if (state.done) follow();
      before.call(this, r, s, c, ...rest);
    };
  }
  return state;
}

// The cube laid out flat (longitude across, latitude up), toned for a screen, as a PNG data URL.
function show(renderer, target) {
  const [w, h] = [1024, 512];
  const out = new THREE.WebGLRenderTarget(w, h);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { cube: { value: target.texture } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: 'uniform samplerCube cube; varying vec2 vUv; void main() { float lon = ( vUv.x - 0.5 ) * 6.2831853; float lat = ( vUv.y - 0.5 ) * 3.14159265; vec3 d = vec3( cos( lat ) * sin( lon ), sin( lat ), - cos( lat ) * cos( lon ) ); vec3 c = texture( cube, vec3( - d.x, d.yz ) ).rgb; c = c / ( 1.0 + c ); gl_FragColor = vec4( pow( c, vec3( 1.0 / 2.2 ) ), 1.0 ); }',
    depthTest: false,
  }));
  const flat = new THREE.Scene();
  flat.add(quad);
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(out);
  renderer.render(flat, new THREE.Camera());
  const px = new Uint8Array(w * h * 4);
  renderer.readRenderTargetPixels(out, 0, 0, w, h, px);
  renderer.setRenderTarget(was);
  out.dispose();
  quad.geometry.dispose();
  quad.material.dispose();
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const image = canvas.getContext('2d').createImageData(w, h);
  for (let y = 0; y < h; y += 1) image.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  canvas.getContext('2d').putImageData(image, 0, 0);
  return canvas.toDataURL('image/png');
}
