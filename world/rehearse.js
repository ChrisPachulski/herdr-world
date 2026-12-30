// Things drawn once before they are first seen. A compiled shader is only half of what a first sight
// waits for: the graphics card also makes a state of its own for each shader and each kind of
// picture it is drawn into (its format and how many samples a pixel has), and that at the first
// drawing, on the thread that every other call then waits behind: the hangar's hundred shaders cost
// two seconds that way at the ultra level, in the first picture aboard a ship. So each is drawn
// ahead into a picture of a few pixels, a few things at a time, the next only once the card has done
// with the last, so that no frame meanwhile waits for more than one such lot.
import { THREE } from '../storyboard/rig.js';

const ALONE = 1 << 30;                              // the layer the things of one lot, and the lights, are on while they are drawn
const LOT = 2;                                      // things in one lot
const PATIENCE = 2000;                              // milliseconds the card is given for a lot before the next is sent all the same

// Draw `lot`, and nothing else of `scene`, into `target` as `eye` sees it. The lights stay as they
// are, or the shaders would be others; the shadows are left as they were drawn last. All of it is put
// back as it was.
export function drawAlone(renderer, lot, scene, eye, target) {
  const shadows = renderer.shadowMap;
  const kept = [];
  const put = (object) => {
    kept.push([object, object.layers.mask, object.frustumCulled]);
    object.layers.mask = ALONE;
  };
  const was = [renderer.getRenderTarget(), renderer.getActiveCubeFace(), renderer.getActiveMipmapLevel()];
  const [stale, seen] = [shadows.needsUpdate, eye.layers.mask];
  try {
    scene.traverseVisible((object) => { if (object.isLight) put(object); });
    for (const object of lot) {
      put(object);
      object.frustumCulled = false;
    }
    eye.layers.mask = ALONE;
    shadows.needsUpdate = false;
    renderer.setRenderTarget(target);
    renderer.render(scene, eye);
  } finally {
    renderer.setRenderTarget(...was);
    shadows.needsUpdate = stale;
    eye.layers.mask = seen;
    for (const [object, mask, culled] of kept.reverse()) {
      object.layers.mask = mask;
      object.frustumCulled = culled;
    }
  }
}

// Pictures of a few pixels, as the rooms' windows, doorways and screens are drawn (outside.js,
// portal.js), one for each number of samples in `samples`.
export const pictures = (samples) => samples.map((count) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: count }));

// `things` of `scene` each drawn once into every one of `targets` (null is the page itself, whose
// frame must then be drawn over it), a lot each time it is stepped at most. A thing gone from the
// scene, or out of sight by now, is passed over, and so is one with a step of its own when drawn,
// which is meant for the eye that sees it.
export function* rehearse(renderer, things, scene, targets) {
  const gl = renderer.getContext();
  const eye = new THREE.PerspectiveCamera();
  const plain = things.filter((object) => object.onBeforeRender === THREE.Object3D.prototype.onBeforeRender && object.onAfterRender === THREE.Object3D.prototype.onAfterRender);
  const stands = (object) => {
    for (let at = object; at; at = at.parent) {
      if (!at.visible) return false;
      if (at === scene) return true;
    }
    return false;
  };
  try {
    for (const target of targets) {
      for (let i = -LOT; i < plain.length; i += LOT) {
        const lot = i < 0 ? [] : plain.slice(i, i + LOT).filter(stands);   // first the scene's background, alone
        if (i >= 0 && !lot.length) continue;
        drawAlone(renderer, lot, scene, eye, target);
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const since = performance.now();
        do yield; while (gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - since < PATIENCE);
        gl.deleteSync(sync);
      }
    }
  } finally {
    for (const target of targets) target?.dispose();
  }
}
