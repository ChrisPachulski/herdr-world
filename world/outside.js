// What a ship's room shows of the world outside it, while the owner is in the room: through its
// windows, live, as if the world lay just beyond the glass, and on its screens, as a picture of
// what lies ahead of the ship.
//
// A room names these itself, on the meshes it builds:
//
//   mesh.userData.outside = 'window'          // a real opening: the canopy, a porthole, a viewport
//   mesh.userData.outside = 'screen'          // a picture: the main viewer, a monitor
//   mesh.userData.view = 'aft'                // optional, on a screen: a camera of its own
//
// A room may also open on space alone, without the hall or the ship herself:
//
//   mesh.userData.outside = 'space'
//   mesh.userData.space = { centre, seen, all, rim, round, hung, light, uniforms }
//
// The TARDIS's rooms have that laid on the mesh by one call, and what each part of it means is told
// there: openOnSpace in ships/tardis/openspace.js.
//
// Their materials are replaced here once the room is built. A window shows, at each pixel it
// covers on screen, what the owner's eye would see there if the hull were glass: the hangar on
// the berth, the system in orbit, the ship's own flight effect in between. A screen is mapped
// with the picture taken from the ship's own camera (interior.flight.screen), so its uv runs
// from the picture's lower left (0, 0) to its upper right (1, 1). A screen that names a view
// (userData.view) is mapped instead with a picture of its own, taken from that camera of the
// ship's, `views[name]` beside the main camera: { at, look, fov, size }, size in pixels.
//
// Only what is on show is drawn: nothing when no window or screen is in view, and a window's
// picture only over the part of the view the windows cover, through a view cut down to that
// part, so what lies outside it is culled rather than drawn and thrown away.
import { THREE } from '../storyboard/rig.js';
import { LEVEL } from './graphics.js';

const SAMPLES = 4;                                  // smoothed edges, as the canvas has them
const PICTURE = [768, 432];                         // the screens' picture, in pixels
const ONE = new THREE.Vector3(1, 1, 1);
const STILL = 31;                                   // milliseconds a picture of space stands while the eye is still: the sky turns under a third of a pixel in that
const PATIENCE = 4000;                              // milliseconds its programs may take to compile before it is drawn all the same
const SPACE_SAMPLES = LEVEL === 'low' ? 2 : SAMPLES;
const ROUND_WIDE = LEVEL === 'low' ? 256 : 512;     // pixels a side of the picture of space all round
const ROUND_EVERY = 64;                             // milliseconds between two of its six sides: the sky turns under a quarter of a degree in a whole round

// Reuse a docked picture briefly while the view is stationary. A changed camera, projection,
// drawable size or scene needs a fresh image even between timed refreshes.
export function dockedPicture(interval) {
  const pose = new THREE.Matrix4();
  const projection = new THREE.Matrix4();
  let previous = null;
  let time = 0;
  let width = 0;
  let height = 0;
  return (eye, scene, docked, now, w, h) => {
    if (!docked) {
      previous = null;
      return true;
    }
    const samePose = pose.elements.every((value, i) => (
      Math.abs(value - eye.matrixWorld.elements[i]) < (i >= 12 ? 0.004 : 0.0003)
    ));
    if (previous === scene && width === w && height === h && now - time < interval
      && samePose && projection.equals(eye.projectionMatrix)) return false;
    pose.copy(eye.matrixWorld);
    projection.copy(eye.projectionMatrix);
    previous = scene;
    time = now;
    width = w;
    height = h;
    return true;
  };
}

const vertexShader = `
#ifdef WINDOW_OPTICS
varying vec3 glassNormal;
varying vec3 glassEye;
#endif
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  #ifdef WINDOW_OPTICS
  glassNormal = normalize(normalMatrix * normal);
  glassEye = -p.xyz;
  #endif
  gl_Position = projectionMatrix * p;
}`;

const fragmentShader = `
uniform sampler2D map;
uniform vec2 size;
#ifdef WINDOW_OPTICS
uniform vec3 glassTint;
uniform float glassDensity;
varying vec3 glassNormal;
varying vec3 glassEye;
#endif
void main() {
  vec3 view = texture2D(map, gl_FragCoord.xy / size).rgb;
  #ifdef WINDOW_OPTICS
  vec3 n = normalize(glassNormal);
  float graze = pow(1.0 - abs(dot(n, normalize(glassEye))), 2.3);
  float band = smoothstep(0.54, 0.66, abs(n.y)) * (1.0 - smoothstep(0.67, 0.83, abs(n.y)));
  view = view * (1.0 - glassDensity - 0.19 * graze) + glassTint * (0.06 + 0.28 * graze + 0.09 * band);
  #endif
  gl_FragColor = vec4(view, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ---- an opening on space alone ----

// What hangs in the space round the ship: { scene, from, body: { at, highest, radius, tint }, up,
// suns: [{ dir, tint, strength }], near, far, craft }. The hangar says so itself (space.js), the hall
// left out. Out in a system it is read from the scene (cosmos.js): the body that fills most of the
// sky from the ship, and the suns as its lights stand. Anything else is drawn as it is, with no
// body in it. What moves is read afresh each frame (follow()).
const DAY = new THREE.Color('#A9C4E8');
const WARM = new THREE.Color('#FFD9A8');
export function spaceOf(outside) {
  const told = outside.scene.userData.space;
  if (told) return { near: 1, far: 4000, ...told, follow() {} };
  const { craft, scene } = outside;
  craft.updateWorldMatrix(true, false);
  const from = new THREE.Vector3().setFromMatrixPosition(craft.matrixWorld);
  const at = new THREE.Vector3();
  let body = null;
  scene.traverse((child) => {
    if (!child.isMesh || child.geometry?.type !== 'SphereGeometry' || child.material.transparent) return;
    child.updateWorldMatrix(true, false);
    const radius = child.geometry.parameters.radius * child.matrixWorld.getMaxScaleOnAxis();
    const wide = radius / Math.max(1e-6, at.setFromMatrixPosition(child.matrixWorld).distanceTo(from));
    if (wide >= 1 || (body && wide <= body.wide)) return;
    const { pale, air } = child.material.uniforms ?? {};
    body = { wide, at: at.clone(), radius, tint: (pale ?? air)?.value?.isColor ? (pale ?? air).value.clone().lerp(DAY, 0.5) : DAY.clone() };
  });
  // It keeps its place as the ship on its path has it, so it hangs over the rooms as it did.
  const ship = craft.getWorldQuaternion(new THREE.Quaternion());
  const off = body?.at.clone().sub(from).applyQuaternion(ship.clone().invert());
  const lamps = scene.children.filter((child) => child.isDirectionalLight);
  const suns = lamps.map((lamp) => ({ dir: lamp.position.clone().normalize(), tint: lamp.color.clone().lerp(WARM, 0.4), strength: Math.min(1, lamp.intensity / 2.1) }));
  return {
    scene, from, body, suns, craft, ship, before: outside.before,
    up: new THREE.Vector3(1, 0, 0).transformDirection(craft.matrixWorld),
    near: outside.depth?.near ?? 1,
    far: outside.depth?.far ?? 4000,
    follow() {
      craft.updateWorldMatrix(true, false);
      craft.getWorldQuaternion(ship);
      from.setFromMatrixPosition(craft.matrixWorld);
      body?.at.copy(off).applyQuaternion(ship).add(from);
      suns.forEach((sun, i) => sun.dir.copy(lamps[i].position).normalize());
    },
  };
}

// The turn from the room's coordinates to space's that hangs it as the room asks: the body, where it is
// highest over the hangar, toward `over` ([x, z]) with its upper edge `top` radians up, or `limb` if it is
// so near that it looks wider than NEAR to either side, and the axis it all wheels on leaned `roll` radians off the level.
const NEAR = 0.6;
const basis = (sight, up) => {
  const y = up.clone().addScaledVector(sight, -up.dot(sight)).normalize();
  return new THREE.Matrix4().makeBasis(sight, y, new THREE.Vector3().crossVectors(sight, y));
};
export function hang({ over, top, limb = top, roll }, { body, from, up: axis }) {
  const sight = body ? (body.highest ?? body.at).clone().sub(from) : new THREE.Vector3(0, 0, 1);
  const disc = body ? Math.asin(Math.min(0.99, body.radius / sight.length())) : 0.2;
  const rise = (disc > NEAR ? limb : top) - disc;
  const [x, z] = over.map((v) => v / Math.hypot(...over));
  const there = new THREE.Vector3(x * Math.cos(rise), Math.sin(rise), z * Math.cos(rise));
  const level = new THREE.Vector3(z, 0, -x);         // square to the way to it, and level
  const aloft = new THREE.Vector3().crossVectors(there, level);   // square to both, and up
  const up = level.multiplyScalar(Math.cos(roll)).addScaledVector(aloft, Math.sin(roll));
  return new THREE.Quaternion().setFromRotationMatrix(basis(sight.normalize(), axis).multiply(basis(there, up).transpose()));
}

// The light that falls into a room from `space`, hung by `turn`, between walls `rim` high.
const back = new THREE.Quaternion();
const way = new THREE.Vector3();
const seenAt = new THREE.Vector3();
export function lightFrom(space, turn, light, rim = 0.35) {
  back.copy(turn).invert();
  const [sun] = space.suns;
  let disc = 0;
  if (space.body) {
    seenAt.copy(space.body.at).sub(space.from);
    disc = Math.asin(Math.min(0.99, space.body.radius / seenAt.length()));
    seenAt.normalize();
  }
  if (sun) {
    const shown = space.body ? THREE.MathUtils.smoothstep(sun.dir.angleTo(seenAt), disc * 0.94, disc * 1.05) : 1;
    way.copy(sun.dir).applyQuaternion(back);
    light.sun.set(way.x, way.y, way.z, shown * sun.strength);
    light.sunTint.copy(sun.tint);
  } else light.sun.w = 0;
  if (!space.body) {
    light.body.w = 0;
    return;
  }
  // As a dull ball's light falls with its phase: 1 full, 0 new.
  const phase = sun ? Math.acos(Math.min(1, Math.max(-1, -sun.dir.dot(seenAt)))) : Math.PI / 2;
  const full = (Math.sin(phase) + (Math.PI - phase) * Math.cos(phase)) / Math.PI;
  way.copy(seenAt).applyQuaternion(back);
  const rise = Math.asin(Math.min(1, Math.max(-1, way.y)));
  const top = rise + disc;
  const foot = Math.max(rim, rise - disc);
  let shows = 1;
  if (foot > rise - disc) {
    // Only its upper part stands over the walls, as when it rises and sets, or all along for a world as
    // near as one in orbit: its light comes from the middle of that part, and goes as it does.
    shows = Math.min(1, Math.max(0, (top - foot) / Math.min(disc * 2, 0.5)));
    const mid = Math.min(1.5, Math.max(rim, (Math.min(top, Math.PI / 2) + foot) / 2));
    const flat = Math.cos(mid) / Math.max(1e-6, Math.hypot(way.x, way.z));
    way.set(way.x * flat, Math.sin(mid), way.z * flat);
  }
  light.wide.value = Math.tan(Math.min(1.2, Math.max(0.04, (Math.min(top, Math.PI / 2) - foot) / 2)));
  light.body.set(way.x, way.y, way.z, shows * (0.06 + 0.94 * full) * 2.4 * Math.sin(disc) ** 0.7);
  light.bodyTint.copy(space.body.tint);
}

// Whether every group above an object is on show.
function shown(object) {
  for (let at = object; at; at = at.parent) if (!at.visible) return false;
  return true;
}

// The windows and screens of a room's scene, or null when it has none.
export function createWindows(scene, { reuseBerthShadows = false, docked = null } = {}) {
  const panes = [];
  const screens = [];
  const skies = [];
  scene.traverse((child) => {
    if (!child.isMesh) return;
    if (child.userData.outside === 'space') skies.push(child);
    else if (child.userData.outside === 'window') panes.push(child);
    else if (child.userData.outside === 'screen') screens.push(child);
  });
  if (!panes.length && !screens.length && !skies.length) return null;
  const live = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: true, samples: SAMPLES });
  live.texture.name = 'outside-window';
  const refresh = docked && dockedPicture(docked.interval);
  const glass = new THREE.ShaderMaterial({
    uniforms: { map: { value: live.texture }, size: { value: new THREE.Vector2(1, 1) } },
    vertexShader,
    fragmentShader,
    side: THREE.DoubleSide,
  });
  const picture = new THREE.WebGLRenderTarget(...PICTURE, { type: THREE.HalfFloatType, depthBuffer: true, samples: SAMPLES });
  const screen = new THREE.MeshBasicMaterial({ map: picture.texture, fog: false });
  const optics = panes.find((pane) => pane.userData.windowOptics)?.userData.windowOptics;
  const tinted = optics && new THREE.ShaderMaterial({
    defines: { WINDOW_OPTICS: 1 },
    uniforms: {
      ...glass.uniforms,
      glassTint: { value: new THREE.Color(optics.tint) },
      glassDensity: { value: optics.density },
    },
    vertexShader,
    fragmentShader,
    side: THREE.DoubleSide,
  });
  for (const pane of panes) {
    pane.material = pane.userData.windowOptics ? tinted : glass;
    pane.renderOrder = -1;
  }
  // The screens of the main camera, and those of each named view with its own picture.
  const plain = [];
  const named = new Map();
  for (const item of screens) {
    const name = item.userData.view;
    if (!name) {
      plain.push(item);
      item.material = screen;
      continue;
    }
    if (!named.has(name)) {
      const target = new THREE.WebGLRenderTarget(...PICTURE, { type: THREE.HalfFloatType, depthBuffer: true, samples: SAMPLES });
      named.set(name, { target, material: new THREE.MeshBasicMaterial({ map: target.texture, fog: false }), meshes: [] });
    }
    const view = named.get(name);
    view.meshes.push(item);
    item.material = view.material;
  }
  const eye = new THREE.PerspectiveCamera();
  eye.matrixAutoUpdate = false;
  eye.matrixWorldAutoUpdate = false;
  const lens = new THREE.PerspectiveCamera(50, PICTURE[0] / PICTURE[1]);
  lens.matrixAutoUpdate = false;
  lens.matrixWorldAutoUpdate = false;
  const pixels = new THREE.Vector2();
  const frustum = new THREE.Frustum();
  const view = new THREE.Matrix4();
  const box = new THREE.Box3();
  const corner = new THREE.Vector3();
  const clipped = new THREE.Vector3();
  const triangle = Array.from({ length: 3 }, () => new THREE.Vector3());
  const glassView = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const grown = new THREE.Vector3();
  const toOut = new THREE.Matrix4();
  const aim = new THREE.Matrix4();
  const UP = new THREE.Vector3(0, 1, 0);
  const up = new THREE.Vector3();
  const screenFrames = new WeakMap();
  let berthScene;

  // Which of `list` are on show and in view from `camera`.
  function inView(list, camera) {
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(view);
    return list.filter((mesh) => shown(mesh) && frustum.intersectsBox(box.setFromObject(mesh)));
  }

  // Where `list` lies on the picture, in its pixels, a little wide; null when any of it is
  // behind the eye and it may cover any part of the view.
  function cover(list, camera, w, h) {
    let x0 = 1;
    let y0 = 1;
    let x1 = -1;
    let y1 = -1;
    function coverPoint(point) {
      corner.copy(point).applyMatrix4(camera.projectionMatrix);
      x0 = Math.min(x0, corner.x);
      y0 = Math.min(y0, corner.y);
      x1 = Math.max(x1, corner.x);
      y1 = Math.max(y1, corner.y);
    }
    for (const mesh of list) {
      if (mesh.userData.tightWindow) {
        // A wraparound pane can straddle the camera. Clip its triangles at the
        // near plane so its bounding box does not force a full hangar render.
        const { index, attributes: { position } } = mesh.geometry;
        const count = index?.count ?? position.count;
        const near = -camera.near;
        glassView.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
        for (let i = 0; i < count; i += 3) {
          for (let j = 0; j < 3; j += 1) {
            triangle[j].fromBufferAttribute(position, index ? index.getX(i + j) : i + j).applyMatrix4(glassView);
          }
          for (let j = 0; j < 3; j += 1) {
            const a = triangle[j];
            const b = triangle[(j + 1) % 3];
            if (a.z <= near) coverPoint(a);
            if ((a.z <= near) !== (b.z <= near)) coverPoint(clipped.copy(a).lerp(b, (near - a.z) / (b.z - a.z)));
          }
        }
        continue;
      }
      box.setFromObject(mesh);
      for (let i = 0; i < 8; i += 1) {
        corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(camera.matrixWorldInverse);
        if (corner.z > -camera.near) return null;
        coverPoint(corner);
      }
    }
    const left = Math.max(0, Math.floor(((Math.max(-1, x0) + 1) / 2) * w) - 2);
    const bottom = Math.max(0, Math.floor(((Math.max(-1, y0) + 1) / 2) * h) - 2);
    const right = Math.min(w, Math.ceil(((Math.min(1, x1) + 1) / 2) * w) + 2);
    const top = Math.min(h, Math.ceil(((Math.min(1, y1) + 1) / 2) * h) + 2);
    return [left, bottom, Math.max(0, right - left), Math.max(0, top - bottom)];
  }

  // Draw `outside.scene` into `target` from `from`, with the ship's own hull put out of sight
  // unless `keepHull`, since the eye stands inside it. With `rect`, only that part of `target`,
  // which `from` is then cut down to (cut), is drawn.
  function draw(renderer, outside, from, target, rect, keepHull, cut = false) {
    const hull = outside.craft?.userData?.hull;
    const was = hull?.visible;
    if (hull && !keepHull) hull.visible = false;
    outside.before?.(from);
    target.scissorTest = !!rect;
    if (rect) target.scissor.set(...rect);
    if (cut) target.viewport.set(...rect);
    else target.viewport.set(0, 0, target.width, target.height);
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.clear();
    const shadows = renderer.shadowMap;
    const reuse = shadows && reuseBerthShadows && outside.kind === 'hangar' && berthScene === outside.scene;
    const refresh = shadows?.autoUpdate;
    const dirty = shadows?.needsUpdate;
    if (reuse) {
      shadows.autoUpdate = false;
      shadows.needsUpdate = false;
    }
    try {
      renderer.render(outside.scene, from);
      berthScene = outside.kind === 'hangar' ? outside.scene : null;
    } finally {
      if (reuse) {
        shadows.autoUpdate = refresh;
        shadows.needsUpdate = dirty;
      }
      renderer.setRenderTarget(before);
      if (hull) hull.visible = was;
    }
  }

  const space = skies.length ? createSpace() : null;

  // What the ship's openings on space show. Those hung the same way up share one
  // picture, drawn once a frame, from the owner's own eye, over the part of the view they cover, so it
  // keeps its place as the head turns and moves against an opening's edge as one walks; and again only
  // every STILL milliseconds while the eye is still. Rooms whose shaders look space up by direction share
  // one picture of it all round, drawn a side at a time. Nothing is drawn with no opening in sight.
  function createSpace() {
    const views = new Map();                        // by the way up: { turn, held, target, stale, meshes }
    for (const mesh of skies) {
      const { hung, uniforms } = mesh.userData.space;
      const key = JSON.stringify([hung.over, hung.top, hung.limb, hung.roll]);
      if (!views.has(key)) {
        // Drawn into in the page's own colours, toned and laid one light over another as on the page
        // itself: so this is the hangar's sky to the last glow, which in linear light it would not be
        // (the sun came out grey, in a halo with an edge). Three asks that of a target by this name.
        const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, colorSpace: THREE.SRGBColorSpace, depthBuffer: true, samples: SPACE_SAMPLES });
        target.isXRRenderTarget = true;
        target.texture.name = 'outside-space';
        const material = new THREE.ShaderMaterial({
          uniforms: { map: { value: target.texture }, size: { value: new THREE.Vector2(1, 1) } },
          vertexShader,
          fragmentShader: 'uniform sampler2D map; uniform vec2 size; void main() { gl_FragColor = vec4(texture2D(map, gl_FragCoord.xy / size).rgb, 1.0); }',
          side: THREE.DoubleSide,
          toneMapped: false,
        });
        views.set(key, { hung, target, material, meshes: [], turn: new THREE.Quaternion(), held: new THREE.Quaternion(), stale: dockedPicture(STILL) });
      }
      const view = views.get(key);
      view.meshes.push(mesh);
      mesh.material = view.material;
      mesh.renderOrder = -1;
      uniforms.spacePicture.value = view.target.texture;
      uniforms.spaceSize.value = view.material.uniforms.size.value;
    }
    // Space all round, in linear light, with the smaller pictures of it that a blurred look wants.
    const asked = skies.some((mesh) => mesh.userData.space.round);
    const round = asked ? new THREE.WebGLCubeRenderTarget(ROUND_WIDE, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) : null;
    if (round) round.texture.name = 'outside-space-round';
    const eyes = round && new THREE.CubeCamera(1, 4000, round);
    let side = 0;
    let sided = 0;
    let looking = false;                            // whether a room that asked for it was in sight last frame
    for (const mesh of round ? skies : []) mesh.userData.space.uniforms.spaceRound.value = round.texture;
    const facing = new THREE.Quaternion();
    const gaze = new THREE.Vector3();
    const matrix = new THREE.Matrix4();
    const warmed = new WeakMap();                   // each scene's programs: 'made', or when they were asked for
    let now = null;                                 // what lies outside, as last hung

    function follow(outside) {
      if (now?.outside === outside && now.scene === outside.scene) {
        now.space.follow();
      } else {
        const space = spaceOf(outside);
        now = { outside, scene: outside.scene, space, points: [], drawn: { scene: space.scene, craft: space.craft, before: space.before, kind: 'space' } };
        space.scene.traverse((child) => { if (child.isPoints && child.material.uniforms?.scale) now.points.push(child.material.uniforms.scale); });
        for (const view of views.values()) {
          view.turn.copy(hang(view.hung, space));
          if (space.craft) view.held.copy(space.ship).invert().multiply(view.turn);
        }
      }
      // Out in a system it turns with the ship on its path.
      if (now.space.craft) for (const view of views.values()) view.turn.copy(now.space.ship).multiply(view.held);
      return now;
    }
    // Draw with nothing of the ship herself in sight, whatever is on her; her own lights stay, so that
    // no program is made again without them.
    function alone(paint) {
      const parts = now.space.craft?.children.filter((child) => child.visible && !child.isLight) ?? [];
      for (const part of parts) part.visible = false;
      try {
        paint();
      } finally {
        for (const part of parts) part.visible = true;
      }
    }
    // One side of the picture all round, or all six. A star is a few pixels wide on the page and one
    // of these is wider than those, so they are drawn as small as they go.
    function turnRound(renderer, sides) {
      if (eyes.coordinateSystem !== renderer.coordinateSystem) {
        eyes.coordinateSystem = renderer.coordinateSystem;
        eyes.updateCoordinateSystem();
      }
      eyes.position.copy(now.space.from);
      eyes.updateMatrixWorld(true);
      const before = [renderer.getRenderTarget(), renderer.getActiveCubeFace(), renderer.getActiveMipmapLevel()];
      const sizes = now.points.map((scale) => scale.value);
      for (const scale of now.points) scale.value = 0.4;
      try {
        for (let i = 0; i < sides; i += 1) {
          const lens = eyes.children[side];
          if (lens.near !== now.space.near || lens.far !== now.space.far) {
            [lens.near, lens.far] = [now.space.near, now.space.far];
            lens.updateProjectionMatrix();
          }
          round.texture.generateMipmaps = i === sides - 1;
          now.space.before?.(lens);
          renderer.setRenderTarget(round, side);
          renderer.clear();
          renderer.render(now.space.scene, lens);
          side = (side + 1) % 6;
        }
      } finally {
        now.points.forEach((scale, i) => { scale.value = sizes[i]; });
        renderer.setRenderTarget(...before);
      }
    }
    // Its programs are made ahead, off the page's thread where the browser can, and used once on a
    // picture of a few pixels, so the first look up is not held up by them.
    function ready(renderer) {
      const { scene: at } = now.drawn;
      const state = warmed.get(at);
      if (state === 'made') return true;
      if (state?.done || (state && performance.now() - state.since > PATIENCE)) {
        warmed.set(at, 'made');
        const [first] = views.values();
        alone(() => {
          draw(renderer, now.drawn, eye, first.target, null, false);
          if (round) turnRound(renderer, 6);
        });
        return true;
      }
      if (!state) {
        const begun = { since: performance.now(), done: false };
        warmed.set(at, begun);
        const before = [renderer.getRenderTarget(), renderer.getActiveCubeFace(), renderer.getActiveMipmapLevel()];
        const done = () => { begun.done = true; };
        try {
          const [first] = views.values();
          Promise.all([first.target, round].filter(Boolean).map((target) => {
            renderer.setRenderTarget(target);
            return renderer.compileAsync(at, eye);
          })).then(done, done);
        } finally {
          renderer.setRenderTarget(...before);
        }
      }
      return false;
    }
    return {
      render(renderer, camera, outside) {
        const { space } = follow(outside);
        gaze.setFromMatrixPosition(camera.matrixWorld);
        const made = ready(renderer);
        let mirrored = false;
        for (const view of views.values()) {
          const open = [];
          for (const mesh of view.meshes) {
            const told = mesh.userData.space;
            if (!shown(mesh)) continue;
            lightFrom(space, view.turn, told.light, told.rim);
            told.uniforms.spaceTurn.value.setFromMatrix4(matrix.makeRotationFromQuaternion(view.turn));
            if (told.seen && !told.seen(gaze)) continue;
            mirrored ||= told.round;
            open.push(mesh);
          }
          if (!made || !open.length) continue;
          const all = open.some((mesh) => mesh.userData.space.all);
          const seen = all ? open : inView(open, camera);
          if (!seen.length) continue;
          const { target, material, turn } = view;
          renderer.getDrawingBufferSize(pixels);
          const [w, h] = [Math.max(4, pixels.x), Math.max(4, pixels.y)];
          if (target.width !== w || target.height !== h) target.setSize(w, h);
          material.uniforms.size.value.copy(pixels);
          if (!view.stale(camera, space.scene, true, performance.now(), w, h)) continue;
          const rect = all ? null : cover(seen, camera, w, h);
          if (rect && !(rect[2] > 0 && rect[3] > 0)) continue;
          camera.matrixWorld.decompose(place, facing, grown);
          place.sub(corner.set(...seen[0].userData.space.centre)).applyQuaternion(turn).add(space.from);
          eye.matrixWorld.compose(place, facing.premultiply(turn), ONE);
          eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
          eye.fov = camera.fov;
          eye.aspect = camera.aspect;
          eye.near = space.near;
          eye.far = space.far;
          if (rect) eye.setViewOffset(w, h, rect[0], h - rect[1] - rect[3], rect[2], rect[3]);
          else eye.clearViewOffset();
          eye.updateProjectionMatrix();
          alone(() => draw(renderer, now.drawn, eye, target, rect, false, !!rect));
        }
        // The picture all round, a side at a time, for as long as a room that asked for it is in sight,
        // whether or not its opening is: its water shows the sky while one looks down.
        const time = performance.now();
        const stayed = looking;
        looking = mirrored;
        if (!made || !mirrored || time - sided < ROUND_EVERY) return;
        // Out of sight a while: all of it is old. Not for a slow frame alone, which six sides would make slower.
        const late = time - sided > (stayed ? 5000 : 1000);
        sided = time;
        alone(() => turnRound(renderer, late ? 6 : 1));
      },
      dispose() {
        round?.dispose();
        for (const { target, material } of views.values()) {
          target.dispose();
          material.dispose();
        }
      },
    };
  }

  return {
    panes,
    screens,
    skies,
    // Draw what the windows and screens in view show, before the frame itself is drawn.
    // `camera` is the owner's eye in the room; `shipFromRoom` turns the room's coordinates
    // into the hull's; `outside` is what lies outside now: { scene, craft, depth, before };
    // `ahead` is the ship's own camera for its screens, { at, look, fov } in the hull's
    // coordinates; `keepHull` leaves the hull on show in what the windows see.
    render(renderer, camera, outside, shipFromRoom, ahead, keepHull, settled = false) {
      if (!outside?.scene) return;
      outside.craft.updateWorldMatrix(true, false);
      space?.render(renderer, camera, outside);
      const near = outside.depth?.near ?? 0.1;
      const far = outside.depth?.far ?? 4000;
      const seen = inView(panes, camera);
      if (seen.length) {
        renderer.getDrawingBufferSize(pixels);
        const scale = settled && docked ? docked.scale : 1;
        const w = Math.max(4, Math.round(pixels.x * scale));
        const h = Math.max(4, Math.round(pixels.y * scale));
        live.samples = settled && docked ? 2 : SAMPLES;
        if (live.width !== w || live.height !== h) live.setSize(w, h);
        glass.uniforms.size.value.copy(pixels);
        toOut.multiplyMatrices(outside.craft.matrixWorld, shipFromRoom);
        eye.matrixWorld.multiplyMatrices(toOut, camera.matrixWorld);
        eye.matrixWorld.decompose(place, turn, grown);
        eye.matrixWorld.compose(place, turn, ONE);
        eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
        eye.fov = camera.fov;
        eye.aspect = camera.aspect;
        eye.near = near;
        eye.far = far;
        const rect = cover(seen, camera, w, h);
        const cut = !!rect && rect[2] > 0 && rect[3] > 0;
        if (cut) eye.setViewOffset(w, h, rect[0], h - rect[1] - rect[3], rect[2], rect[3]);
        else eye.clearViewOffset();
        eye.updateProjectionMatrix();
        const needed = !rect || cut || !seen.some((mesh) => mesh.userData.tightWindow);
        if (needed && (!refresh || refresh(eye, outside.scene, settled, performance.now(), w, h))) {
          draw(renderer, outside, eye, live, rect, keepHull, cut);
        }
      }
      // The ship's camera `from` { at, look, fov }, its picture drawn into `target`.
      const shoot = (from, target) => {
        if (outside.kind === 'hangar' && from.hangarHz) {
          const now = performance.now();
          const last = screenFrames.get(target);
          if (last?.craft === outside.craft && now - last.at < 1000 / from.hangarHz) return;
          screenFrames.set(target, { craft: outside.craft, at: now });
        } else {
          screenFrames.delete(target);
        }
        aim.lookAt(place.set(...from.at), corner.set(...from.look), from.up ? up.set(...from.up) : UP);
        aim.setPosition(place);
        const recorded = from.recording?.();
        if (recorded) lens.matrixWorld.copy(aim);
        else lens.matrixWorld.multiplyMatrices(outside.craft.matrixWorld, aim);
        lens.matrixWorld.decompose(place, turn, grown);
        lens.matrixWorld.compose(place, turn, ONE);
        lens.matrixWorldInverse.copy(lens.matrixWorld).invert();
        lens.fov = from.fov ?? 50;
        lens.aspect = target.width / target.height;
        lens.near = near;
        lens.far = far;
        lens.updateProjectionMatrix();
        draw(renderer, recorded ? { scene: recorded } : outside, lens, target, null, keepHull);
      };
      if (plain.length && ahead && inView(plain, camera).length) shoot(ahead, picture);
      const time = performance.now();
      for (const [name, view] of named) {
        const from = ahead?.views?.[name];
        if (!from || !inView(view.meshes, camera).length) continue;
        const lensSpec = outside.kind === 'hangar' ? (from.docked ?? from) : from;
        const sourceChanged = view.outside !== outside;
        if (!sourceChanged && lensSpec.recording && view.recording === lensSpec) continue;
        if (!sourceChanged && time < view.next) continue;
        view.outside = outside;
        view.next = time + (from.interval ?? 0);
        const [w, h] = lensSpec.size ?? from.size ?? PICTURE;
        view.target.samples = from.samples ?? SAMPLES;
        if (view.target.width !== w || view.target.height !== h) view.target.setSize(w, h);
        shoot(lensSpec, view.target);
        view.recording = lensSpec.recording ? lensSpec : null;
      }
    },
    dispose() {
      live.dispose();
      picture.dispose();
      glass.dispose();
      tinted?.dispose();
      screen.dispose();
      space?.dispose();
      for (const view of named.values()) {
        view.target.dispose();
        view.material.dispose();
      }
    },
  };
}
