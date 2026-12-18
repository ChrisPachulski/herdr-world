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
import { LEVEL } from './wear.js';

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
  const follow = () => probe.wearProbeFrame.value.copy(zone.matrixWorld).invert();
  const capture = () => {
    const begun = performance.now();
    zone.updateWorldMatrix(true, true);
    const target = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
    const camera = new THREE.CubeCamera(near, far, target);
    camera.position.copy(point).applyMatrix4(zone.matrixWorld);
    camera.updateMatrixWorld(true);
    // The lamps' lenses brighter while the room is taken, as a lamp's face is far brighter than
    // the colour it is drawn in: the pools on the deck are of the lamps, not of their paint.
    const kept = lamps.map((material) => [material, material.color?.clone(), material.emissiveIntensity]);
    for (const [material] of kept) {
      material.color?.multiplyScalar(glow);
      if (material.emissiveIntensity !== undefined) material.emissiveIntensity *= glow;
    }
    // Each of the zone's point lamps as a bright ball of `bulbs` metres while the room is taken, for
    // lamps whose faces are drawn small or not at all.
    const balls = [];
    if (bulbs > 0) zone.traverse((o) => {
      if (!o.isPointLight) return;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(bulbs, 12, 8), new THREE.MeshBasicMaterial({ color: o.color.clone().multiply(new THREE.Color(warm)).multiplyScalar(glow) }));
      ball.position.copy(o.position);
      o.parent.add(ball);
      balls.push(ball);
    });
    const lights = [];
    scene.traverse((o) => { if (o.isLight) lights.push([o, o.intensity]); });
    for (const [light, power] of lights) light.intensity = power * dim;
    camera.update(renderer, scene);
    for (const [light, power] of lights) light.intensity = power;
    for (const ball of balls) { ball.removeFromParent(); ball.geometry.dispose(); ball.material.dispose(); }
    for (const [material, color, emissive] of kept) {
      if (color) material.color.copy(color);
      if (emissive !== undefined) material.emissiveIntensity = emissive;
    }
    const pmrem = new THREE.PMREMGenerator(renderer);
    const blurred = pmrem.fromCubemap(target.texture);
    pmrem.dispose();
    target.dispose();
    // The probe was taken along the world's axes as the zone then lay: a way in the zone's
    // metres is turned back into those axes to be looked up.
    probe.wearProbeBack.value.setFromMatrix4(new THREE.Matrix4().extractRotation(zone.matrixWorld));
    follow();
    for (const material of materials) {
      material.envMap = blurred.texture;
      material.defines = { ...material.defines, WEAR_PROBE: '' };
      Object.assign(material.userData.wear, probe);
      if (mirror !== null) material.envMapIntensity = mirror;
      if (rough !== null) material.roughness = rough;
      if (fill !== null) material.userData.wear.wearFinish.value.w = fill;
      material.needsUpdate = true;
    }
    Object.assign(state, { done: true, ms: performance.now() - begun, texture: blurred.texture });
    console.info(`reflect: ${zone.name || 'room'} taken in ${state.ms.toFixed(1)} ms, ${materials.length} materials, at ${point.toArray().map((v) => v.toFixed(2))}, box ${bounds.min.toArray().map((v) => v.toFixed(2))} to ${bounds.max.toArray().map((v) => v.toFixed(2))}`);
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
    mesh.onBeforeRender = function onBeforeRender(r, s, ...rest) {
      if (!renderer) {
        renderer = r;
        scene = s;
        drawn = performance.now();
        setTimeout(wait, 0);
      }
      if (state.done) follow();
      before.call(this, r, s, ...rest);
    };
  }
  return state;
}
