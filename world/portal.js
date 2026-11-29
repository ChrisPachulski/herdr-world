// A portal: a doorway that shows another scene, live, as if that scene lay just beyond it.
//
// The other scene is drawn from a second camera into a picture the size of the screen. That
// camera stands where the owner's eye would be in the other scene's coordinates and looks the
// same way, and its near plane is laid on the doorway, so nothing on the owner's side of the
// doorway in the other scene gets in the way. The doorway is a shallow box whose every face
// shows that picture at the pixel it covers on screen, so it reads true from any angle and
// stays whole as the eye passes into it. Only the part of the picture the doorway covers on
// screen is drawn, so a doorway seen small costs little.
//
// There is a picture only from before the doorway. From past its face (a room whose floor runs
// on beside the doorway, as the Wasp's wing walk does) the box has nothing to show, and it is
// taken off show until there is a picture again: left on, it would show the last picture it had,
// or none, at whatever pixels it covered.
import { THREE } from '../storyboard/rig.js';
import { dockedPicture } from './outside.js';

const SCALE = 1;                                    // the picture's size against the screen's: whole, so it is as sharp as the frame round it
const SAMPLES = 4;                                  // smoothed edges, as the canvas has them
const DEEP = 0.5;                                   // how far the doorway's box reaches back from its face

const vertexShader = `
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const fragmentShader = `
uniform sampler2D map;
uniform vec2 size;
void main() {
  vec4 picture = texture2D(map, gl_FragCoord.xy / size);
  #ifdef OPEN_PORTAL
  if (picture.a < 0.5) discard;
  #endif
  gl_FragColor = vec4(picture.rgb, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// `width` and `height` are the opening's size; its face is at the group's origin, its bottom
// edge on y = 0, facing +z, and the box reaches back to -z. `hollow` makes the box bigger than
// the opening, for a doorway in a closed shell: { wide, high, deep }, the space behind the
// doorway that the shell hides from everywhere but the doorway. Then every line of sight
// through the opening, however steep, and every one from the doorway itself, meets the far side.
export function createPortal(width, height, hollow = null, docked = null) {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: true, samples: SAMPLES });
  target.texture.name = 'outside-portal';
  const refresh = docked && dockedPicture(docked.interval);
  const material = new THREE.ShaderMaterial({
    uniforms: { map: { value: target.texture }, size: { value: new THREE.Vector2(1, 1) } },
    defines: hollow?.open ? { OPEN_PORTAL: 1 } : {},
    vertexShader,
    fragmentShader,
    side: THREE.DoubleSide,
  });
  const wide = Math.max(width, hollow?.wide ?? width);
  const high = Math.max(height, hollow?.high ?? height);
  const deep = Math.max(DEEP, hollow?.deep ?? DEEP);
  const geometry = new THREE.BoxGeometry(wide, high, deep).translate(0, high / 2, -deep / 2);
  const rise = Math.min(high, Math.max(0, hollow?.rise ?? 0));
  if (rise > 0) {
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i += 1) {
      if (positions.getY(i) === 0) positions.setY(i, -positions.getZ(i) * rise / deep);
    }
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  const eye = new THREE.PerspectiveCamera();
  eye.matrixAutoUpdate = false;
  eye.matrixWorldAutoUpdate = false;
  const pixels = new THREE.Vector2();
  const clear = new THREE.Color();
  const plane = new THREE.Plane();
  const clip = new THREE.Vector4();
  const q = new THREE.Vector4();
  const normal = new THREE.Vector3();
  const point = new THREE.Vector3();
  const box = new THREE.Box3();
  const frustum = new THREE.Frustum();
  const view = new THREE.Matrix4();
  const corner = new THREE.Vector3();
  const place = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const grown = new THREE.Vector3();
  const ONE = new THREE.Vector3(1, 1, 1);

  // Where the doorway's box lies on the picture, in its pixels, a little wide; null when the eye
  // is in or beside it and it may cover any part of the view.
  function cover(camera, w, h) {
    mesh.updateWorldMatrix(true, false);
    box.setFromObject(mesh);
    let x0 = 1;
    let y0 = 1;
    let x1 = -1;
    let y1 = -1;
    for (let i = 0; i < 8; i += 1) {
      corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(camera.matrixWorldInverse);
      if (corner.z > -camera.near) return null;
      corner.applyMatrix4(camera.projectionMatrix);
      x0 = Math.min(x0, corner.x);
      y0 = Math.min(y0, corner.y);
      x1 = Math.max(x1, corner.x);
      y1 = Math.max(y1, corner.y);
    }
    const left = Math.max(0, Math.floor(((Math.max(-1, x0) + 1) / 2) * w) - 2);
    const bottom = Math.max(0, Math.floor(((Math.max(-1, y0) + 1) / 2) * h) - 2);
    const right = Math.min(w, Math.ceil(((Math.min(1, x1) + 1) / 2) * w) + 2);
    const top = Math.min(h, Math.ceil(((Math.min(1, y1) + 1) / 2) * h) + 2);
    return [left, bottom, Math.max(0, right - left), Math.max(0, top - bottom)];
  }

  return {
    mesh,
    // Whether the doorway is on screen from `camera` at all, so the far side need not be drawn.
    seen(camera) {
      mesh.updateWorldMatrix(true, false);
      box.setFromObject(mesh);
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(view);
      return frustum.intersectsBox(box);
    },
    // Draw `scene` as seen through the doorway. `camera` is the owner's eye; `toThere` turns
    // the owner's world into the other scene's, and may grow or shrink it (a hull built under
    // true size); the eye there keeps its place and its turn but not the change of size, which
    // leaves the picture as it is. `door` is the doorway's face in the other scene: a point on
    // it and the way into that scene. `near` and `far` suit that scene. True when the box has a
    // picture for this frame, and then it is on show; false, and off show, when the eye is past
    // the doorway. A caller that wants it on show even so says so after the call.
    render(renderer, scene, camera, toThere, door, near = 0.05, far = 4000, settled = false) {
      renderer.getDrawingBufferSize(pixels);
      const scale = settled && docked ? docked.scale : SCALE;
      const w = Math.max(4, Math.round(pixels.x * scale));
      const h = Math.max(4, Math.round(pixels.y * scale));
      target.samples = settled && docked ? 2 : SAMPLES;
      if (target.width !== w || target.height !== h) target.setSize(w, h);
      material.uniforms.size.value.copy(pixels);
      eye.matrixWorld.multiplyMatrices(toThere, camera.matrixWorld);
      eye.matrixWorld.decompose(place, turn, grown);
      if (Math.abs(grown.x - 1) > 1e-6) eye.matrixWorld.compose(place, turn, ONE);
      eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
      eye.fov = camera.fov;
      eye.aspect = camera.aspect;
      eye.near = near;
      eye.far = far;
      const rect = cover(camera, w, h);
      const cut = docked && rect && rect[2] > 0 && rect[3] > 0;
      if (cut) eye.setViewOffset(w, h, rect[0], h - rect[1] - rect[3], rect[2], rect[3]);
      else eye.clearViewOffset();
      eye.updateProjectionMatrix();
      // Lay the near plane on the doorway (Lengyel's oblique near plane, as three.js's mirror does).
      normal.copy(door.into);
      point.copy(door.at);
      plane.setFromNormalAndCoplanarPoint(normal, point).applyMatrix4(eye.matrixWorldInverse);
      // The eye is on the far side already: nothing to draw, and nothing to show.
      if (plane.constant > -0.002) {
        mesh.visible = false;
        return false;
      }
      mesh.visible = true;
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const e = eye.projectionMatrix.elements;
      q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
      clip.multiplyScalar(2 / clip.dot(q));
      e[2] = clip.x;
      e[6] = clip.y;
      e[10] = clip.z + 1;
      e[14] = clip.w;
      eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
      if (refresh && !refresh(eye, scene, settled, performance.now(), w, h)) return true;
      target.scissorTest = !!rect;
      if (rect) target.scissor.set(...rect);
      if (cut) target.viewport.set(...rect);
      else target.viewport.set(0, 0, w, h);
      const was = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      // An open passage can show the surrounding scene through gaps in its lining.
      const open = hollow?.open;
      const clearAlpha = open ? renderer.getClearAlpha() : 1;
      if (open) renderer.setClearColor(renderer.getClearColor(clear), 0);
      try {
        renderer.clear();
        renderer.render(scene, eye);
      } finally {
        if (open) renderer.setClearColor(clear, clearAlpha);
        renderer.setRenderTarget(was);
      }
      return true;
    },
    dispose() {
      target.dispose();
      material.dispose();
      mesh.geometry.dispose();
      mesh.removeFromParent();
    },
  };
}
