// The transmission pass, cut to what a transmissive material can read. Whenever one is in view,
// three.js first draws every solid thing in view again, into a picture that only transmissive
// materials read (MeshPhysicalMaterial.transmission; here the Invisible Jet's glass hull). A
// fragment of such a material reads that picture at its own place on screen, moved by the ray
// through its thickness: the point it reads lies within the object's bounds grown by its
// thickness (three's getVolumeTransmissionRay: the ray's length is the thickness times the
// object's scale), and the read blurs only a few pixels round that point at the roughness used
// here (reach, below, for how far). So only the part of the view those grown bounds cover, and a
// margin, is read, and a solid thing wholly outside it is skipped in that pass: what the eye sees
// is the same, and a jet far off across the hangar no longer costs the whole hangar drawn twice.
//
// The curved glass's own pass (warp.js) is not cut this way: it draws every point moved to where
// the glass shows it, so where a thing stands no longer says where it is drawn. Drawn lean, that
// pass has no transmission pass at all (mirror.js draws a hull of glass clear there); drawn as
// before (`?lean=0`), its transmission pass is left whole.
import { THREE } from '../storyboard/rig.js';
import { LEAN } from './lean.js';
import { warpUniforms } from './warp.js';

export const MARGIN = 12;                           // pixels round the part read, for a material read from the picture's two finest mips
export const CUT = {
  turn: 0.5,                                        // roughness allowed for on top of the material's own, where its surface turns quickly on screen
};

// Pixels round the part read that a material's read can reach, in a picture `width` pixels
// across. three reads the picture four texels across (bicubic), at the mip the roughness and
// index of refraction choose and the one above it (getTransmissionSample): three texels of the
// coarser mip either way, twice as many pixels for each mip up. The roughness it reads with is
// the material's, no less than 0.0525, and more where the surface's normal turns from one
// pixel to the next (three's geometryRoughness: a rim, a hull so far off it is a few pixels):
// CUT.turn of that is allowed for. Past it a fragment reads a mip coarser than the margin covers,
// an average over 32 pixels and more, of which what the pass leaves out is a small part. Measured
// on the Invisible Jet from two helms and from 22 to 160 m (.claude/walks/m-lean.mjs): with
// nothing allowed, one or two pixels of a frame differ by one level in 255; with 0.5, none.
export function reach(material, width) {
  const ior = (material.ior ?? 1.5) + ((material.ior ?? 1.5) - 1) * 0.025 * (material.dispersion ?? 0);
  const rough = Math.min(1, Math.max(material.roughness ?? 0, 0.0525) + CUT.turn);
  const mip = Math.ceil(Math.log2(Math.max(2, width)) * rough * Math.min(1, Math.max(0, ior * 2 - 2)));
  return MARGIN * 2 ** Math.max(0, mip - 1);
}

const sphere = new THREE.Sphere();
const box = new THREE.Box3();
const corner = new THREE.Vector3();
const toClip = new THREE.Matrix4();
const ROW = Array.from({ length: 4 }, () => new THREE.Vector4());

// The part of the view, as [x0, y0, x1, y1] in normalized device coordinates, that the
// transmissive render items `items` can read, seen by `camera` into a picture `width` by
// `height` pixels; null when any of them may read anywhere (it reaches behind the eye, or past
// the near plane).
export function readRegion(items, camera, width, height) {
  toClip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  let margin = MARGIN;
  for (const { object, geometry, material } of items) {
    if (!bounds(object, geometry)) return null;
    margin = Math.max(margin, reach(material, width));
    sphere.radius += (material.thickness ?? 0) * object.matrixWorld.getMaxScaleOnAxis();
    sphere.getBoundingBox(box);
    for (let i = 0; i < 8; i += 1) {
      corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
      const w = corner.x * toClip.elements[3] + corner.y * toClip.elements[7] + corner.z * toClip.elements[11] + toClip.elements[15];
      if (w <= camera.near * 0.5) return null;
      corner.applyMatrix4(toClip);
      x0 = Math.min(x0, corner.x);
      y0 = Math.min(y0, corner.y);
      x1 = Math.max(x1, corner.x);
      y1 = Math.max(y1, corner.y);
    }
  }
  if (x0 === Infinity) return null;
  const mx = (2 * margin) / width;
  const my = (2 * margin) / height;
  return [Math.max(-1, x0 - mx), Math.max(-1, y0 - my), Math.min(1, x1 + mx), Math.min(1, y1 + my)];
}

// `object`'s bounding sphere in the world into `sphere`, as three's own culling takes it; false
// when it has none to go by.
function bounds(object, geometry) {
  if (object.boundingSphere !== undefined) {
    if (object.boundingSphere === null) object.computeBoundingSphere();
    sphere.copy(object.boundingSphere);
  } else {
    if (!geometry?.attributes?.position) return false;
    if (geometry.boundingSphere === null) geometry.computeBoundingSphere();
    sphere.copy(geometry.boundingSphere);
  }
  sphere.applyMatrix4(object.matrixWorld);
  return Number.isFinite(sphere.radius);
}

// The frustum of `camera` cut down to `region` (as readRegion gives it), into `frustum`.
export function regionFrustum(camera, region, frustum = new THREE.Frustum()) {
  toClip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const e = toClip.elements;
  for (let r = 0; r < 4; r += 1) ROW[r].set(e[r], e[r + 4], e[r + 8], e[r + 12]);
  const [x0, y0, x1, y1] = region;
  const [rx, ry, rz, rw] = ROW;
  const set = (plane, a, sa, b, sb) => plane.setComponents(
    a.x * sa + b.x * sb, a.y * sa + b.y * sb, a.z * sa + b.z * sb, a.w * sa + b.w * sb,
  ).normalize();
  const [left, right, bottom, top, near, far] = frustum.planes;
  set(left, rx, 1, rw, -x0);                       // x >= x0 w
  set(right, rw, x1, rx, -1);                      // x <= x1 w
  set(bottom, ry, 1, rw, -y0);
  set(top, rw, y1, ry, -1);
  set(near, rz, 1, rw, 1);                         // z >= -w
  set(far, rw, 1, rz, -1);                         // z <= w
  return frustum;
}

// Whether `object` may cover any of `frustum`: true unless its bounds lie wholly outside it.
export function mayCover(object, geometry, frustum) {
  if (object.frustumCulled === false || object.isSprite) return true;
  if (!bounds(object, geometry)) return true;
  return frustum.intersectsSphere(sphere);
}

// Cuts every transmission pass `renderer` draws from now on to the part of the view read. Its
// own draw (renderBufferDirect) is wrapped: in the pass, which three draws into a picture of its
// own in the midst of a render, a solid thing that cannot cover the part read is not drawn, and a
// thing marked userData.viewOnly is never drawn.
const cut = new WeakSet();
export const cutting = { on: LEAN };

// For a level without transmission: every MeshPhysicalMaterial reads 0 for it from now on and
// ignores what it is given, so three never draws the pass and a glass hull is drawn solid, glossy
// as before. Called before anything is made, so no material compiles with it first.
export function dropTransmission() {
  Object.defineProperty(THREE.MeshPhysicalMaterial.prototype, 'transmission', { get: () => 0, set: () => {}, configurable: true });
}                // off only to compare against the pass drawn whole (?lean=0)
export function cutTransmission(renderer) {
  if (cut.has(renderer)) return;
  cut.add(renderer);
  const render = renderer.render.bind(renderer);
  const draw = renderer.renderBufferDirect.bind(renderer);
  const stack = [];                                 // per render under way: its target, and the cut once worked out
  const frusta = [];
  renderer.render = (scene, camera) => {
    stack.push({ target: renderer.getRenderTarget(), depth: stack.length, region: undefined });
    try {
      render(scene, camera);
    } finally {
      stack.pop();
    }
  };
  renderer.renderBufferDirect = (camera, scene, geometry, material, object, group) => {
    const here = stack[stack.length - 1];
    if (here && object.userData.viewOnly && renderer.getRenderTarget() !== here.target) return;  // drawn in the owner's view only (a heavy pilot, people/pilots.js), never in a pass three draws in its midst
    if (cutting.on && here && scene && !camera.isArrayCamera && warpUniforms.uMirrorOn.value < 0.5 && renderer.getRenderTarget() !== here.target) {
      if (here.region === undefined) {
        const items = renderer.renderLists.get(scene, here.depth).transmissive;
        const target = renderer.getRenderTarget();
        here.region = items.length && target ? readRegion(items, camera, target.width, target.height) : null;
        if (here.region) here.frustum = regionFrustum(camera, here.region, frusta[here.depth] ??= new THREE.Frustum());
      }
      if (here.region && !mayCover(object, geometry, here.frustum)) return;
    }
    draw(camera, scene, geometry, material, object, group);
  };
}
