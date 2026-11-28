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

const SAMPLES = 4;                                  // smoothed edges, as the canvas has them
const PICTURE = [768, 432];                         // the screens' picture, in pixels
const ONE = new THREE.Vector3(1, 1, 1);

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

// Whether every group above an object is on show.
function shown(object) {
  for (let at = object; at; at = at.parent) if (!at.visible) return false;
  return true;
}

// The windows and screens of a room's scene, or null when it has none.
export function createWindows(scene, { reuseBerthShadows = false, docked = null } = {}) {
  const panes = [];
  const screens = [];
  scene.traverse((child) => {
    if (!child.isMesh) return;
    if (child.userData.outside === 'window') panes.push(child);
    else if (child.userData.outside === 'screen') screens.push(child);
  });
  if (!panes.length && !screens.length) return null;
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

  return {
    panes,
    screens,
    // Draw what the windows and screens in view show, before the frame itself is drawn.
    // `camera` is the owner's eye in the room; `shipFromRoom` turns the room's coordinates
    // into the hull's; `outside` is what lies outside now: { scene, craft, depth, before };
    // `ahead` is the ship's own camera for its screens, { at, look, fov } in the hull's
    // coordinates; `keepHull` leaves the hull on show in what the windows see.
    render(renderer, camera, outside, shipFromRoom, ahead, keepHull, settled = false) {
      if (!outside?.scene) return;
      outside.craft.updateWorldMatrix(true, false);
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
      for (const view of named.values()) {
        view.target.dispose();
        view.material.dispose();
      }
    },
  };
}
