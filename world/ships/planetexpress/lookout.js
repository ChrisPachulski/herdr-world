// What the rooms' windows show. The rooms are bigger than the hull and stand door to door from the
// nose stair, so by that one join the hall's portholes and the bridge's window would lie out in the
// hangar, past the hull altogether. Each window looks out from a window of the hull instead
// (LOOKOUTS in plan.js): the owner's eye is put as far behind the hull's own window, at the hull's
// measure, as it stands behind the room's, and the world outside is drawn from there, cut off at the
// window, so nothing on the ship's side of the glass is ever in the way.
//
//   const look = lookouts(scene);              // once the rooms are built
//   interior.prepareWindows = look;            // draws what is in view; world/cabin.js calls it each frame
//
// The panes are windows like any ship's (userData.outside, world/outside.js); each frame the pictures
// are drawn here and the panes kept out of world/outside.js's own drawing, which has one join for all.
import { THREE } from '../../../storyboard/rig.js';
import { LOOKOUTS, GROW } from './plan.js';

const SAMPLES = 4;                                  // smoothed edges, as the canvas has them

const vertexShader = 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const fragmentShader = `
uniform sampler2D map;
uniform vec2 size;
void main() {
  gl_FragColor = vec4(texture2D(map, gl_FragCoord.xy / size).rgb, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// The room's coordinates into the hull's, for a window at `room` that looks out of the hull's at `ship`.
export const hullFromRoom = ({ room, ship }) => new THREE.Matrix4().makeTranslation(...ship)
  .scale(new THREE.Vector3(1, 1, 1).divideScalar(GROW))
  .multiply(new THREE.Matrix4().makeTranslation(...room.map((v) => -v)));

const shown = (object) => {
  for (let at = object; at; at = at.parent) if (!at.visible) return false;
  return true;
};

// Where the panes lie in the view of `camera`, [x0, y0, x1, y1] from -1 to 1, or null out of it. The
// great window goes round the eye, so each triangle is cut at the near plane first.
const corners = [0, 1, 2].map(() => new THREE.Vector3());
const crossing = new THREE.Vector3();
const toView = new THREE.Matrix4();
export function cover(panes, camera) {
  const box = [1, 1, -1, -1];
  const take = (point) => {
    const { x, y } = crossing.copy(point).applyMatrix4(camera.projectionMatrix);
    box.splice(0, 4, Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y));
  };
  for (const pane of panes) {
    pane.updateWorldMatrix(true, false);
    toView.multiplyMatrices(camera.matrixWorldInverse, pane.matrixWorld);
    const { index, attributes: { position } } = pane.geometry;
    for (let i = 0; i < index.count; i += 3) {
      corners.forEach((corner, k) => corner.fromBufferAttribute(position, index.getX(i + k)).applyMatrix4(toView));
      corners.forEach((a, k) => {
        const b = corners[(k + 1) % 3];
        const [da, db] = [a.z + camera.near, b.z + camera.near];
        if (da <= 0) take(a);
        if (da * db < 0) take(crossing.copy(a).lerp(b, da / (da - db)));
      });
    }
  }
  const cut = box.map((v) => Math.min(1, Math.max(-1, v)));
  return cut[2] > cut[0] && cut[3] > cut[1] ? cut : null;
}

// The lens `eye` takes a picture with: the owner's own, from `near` to `far`, cut down to the part of
// the view in `rect` (pixels of w by h), its near plane laid on `plane` while the eye is behind it
// (Lengyel's oblique near plane, as world/portal.js has it).
const crop = new THREE.Matrix4();
const facing = new THREE.Plane();
const clip = new THREE.Vector4();
const q = new THREE.Vector4();
export function fitLens(eye, camera, { near, far, rect: [x, y, wide, high], w, h, plane }) {
  const e = eye.projectionMatrix.copy(camera.projectionMatrix).elements;
  e[10] = -(far + near) / (far - near);
  e[14] = (-2 * far * near) / (far - near);
  crop.set(w / wide, 0, 0, (w - 2 * x) / wide - 1, 0, h / high, 0, (h - 2 * y) / high - 1, 0, 0, 1, 0, 0, 0, 0, 1);
  eye.projectionMatrix.premultiply(crop);
  facing.copy(plane).applyMatrix4(eye.matrixWorldInverse);
  if (facing.constant < -near) {
    clip.set(facing.normal.x, facing.normal.y, facing.normal.z, facing.constant);
    q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    [e[2], e[6], e[10], e[14]] = [clip.x, clip.y, clip.z + 1, clip.w];
  }
  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
}

function lookout(panes, view) {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: true, samples: SAMPLES });
  target.texture.name = 'pe-lookout';
  target.scissorTest = true;
  const size = new THREE.Vector2(1, 1);
  const glass = new THREE.ShaderMaterial({ uniforms: { map: { value: target.texture }, size: { value: size } }, vertexShader, fragmentShader, side: THREE.DoubleSide });
  return { panes, target, size, glass, toHull: hullFromRoom(view), plane: new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(...view.out), new THREE.Vector3(...view.from ?? view.room)) };
}

export function lookouts(scene) {
  const looks = Object.entries(LOOKOUTS).map(([name, view]) => {
    const panes = [];
    scene.getObjectByName(name).traverse((child) => { if (child.userData.outside === 'window') panes.push(child); });
    return lookout(panes, view);
  });
  const eye = new THREE.PerspectiveCamera();
  eye.matrixAutoUpdate = false;
  eye.matrixWorldAutoUpdate = false;
  const toOut = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const grown = new THREE.Vector3();
  const plane = new THREE.Plane();

  function draw(renderer, camera, outside, look) {
    const seen = look.panes.filter(shown);
    const box = seen.length ? cover(seen, camera) : null;
    if (!box) return;
    const { target, size } = look;
    renderer.getDrawingBufferSize(size);
    const [w, h] = [Math.max(4, size.x), Math.max(4, size.y)];
    if (target.width !== w || target.height !== h) target.setSize(w, h);
    const [x0, y0, x1, y1] = box.map((v, k) => (((v + 1) / 2) * (k % 2 ? h : w)));
    const [x, y] = [Math.max(0, Math.floor(x0) - 2), Math.max(0, Math.floor(y0) - 2)];
    const rect = [x, y, Math.min(w, Math.ceil(x1) + 2) - x, Math.min(h, Math.ceil(y1) + 2) - y];
    toOut.multiplyMatrices(outside.craft.matrixWorld, look.toHull);
    eye.matrixWorld.multiplyMatrices(toOut, camera.matrixWorld).decompose(place, turn, grown);
    eye.matrixWorld.compose(place, turn, grown.set(1, 1, 1));
    eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
    const { near = 0.1, far = 4000 } = outside.depth ?? {};
    Object.assign(eye, { near, far, fov: camera.fov, aspect: camera.aspect });
    fitLens(eye, camera, { near, far, rect, w, h, plane: plane.copy(look.plane).applyMatrix4(toOut) });
    outside.before?.(eye);
    target.scissor.set(...rect);
    target.viewport.set(...rect);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(outside.scene, eye);
  }

  // What lies outside as each window in view shows it. What it returns puts the panes back once
  // world/outside.js, which finds them out of sight, is done.
  return (outside, { renderer, view: camera }) => {
    if (!outside?.scene || !renderer) return undefined;
    const panes = looks.flatMap((look) => look.panes);
    outside.craft.updateWorldMatrix(true, false);
    const { hull } = outside.craft.userData;
    const was = hull?.visible;
    const before = renderer.getRenderTarget();
    if (hull) hull.visible = false;
    try {
      for (const look of looks) {
        for (const pane of look.panes) pane.material = look.glass;
        draw(renderer, camera, outside, look);
      }
    } finally {
      if (hull) hull.visible = was;
      renderer.setRenderTarget(before);
    }
    for (const pane of panes) pane.visible = false;
    return () => {
      for (const pane of panes) pane.visible = true;
    };
  };
}
