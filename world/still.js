// The hall's still meshes gathered for the owner's own view. A full hall is thousands of small
// meshes, most of them parts of ships standing in their berths, each a draw of its own though
// nothing about it changes from one frame to the next; on a laptop's built-in graphics it is the
// number of draws that costs, not the triangles. Here the gatherer the curved glass's pass
// already uses (gather.js) lays every plain mesh that stands still, with the others of its root (a
// docked ship, or the hall) that are drawn alike, into one mesh, and the view draws that instead:
// the same triangles in the same places with the same paint, in a few hundred draws. The shadow
// pass, drawn inside the same render, draws them too, so a gathered mesh casts as its meshes did.
//
// Drawn alike here: materials the same in everything but colour, glow, roughness, metalness and
// the strength of the hall's reflection in them, which each corner then carries unblended, so
// every face is shaded with the very values its own material had; a Blender model's baked shade
// stays on the corners beside them. Each mesh is laid where it stands in its root's own frame, so
// a root that moves whole keeps its gathered meshes: a ship under tow or in flight, and each part
// of a droid that is posed as one piece (userData.rigid, droids/model.js). What moves within its
// root is left as it was (a ramp coming down, a leg folding), and so is whatever cannot be drawn
// this way: see-through things (their order from the eye is theirs), instanced and skinned
// meshes, sprites, lines, a material with a shader step of its own, a mesh with a step of its own
// as it is drawn, the names and banners of the labels' pass.
//
// The scene itself is changed only while it is drawn: dress() hides the meshes gathered and puts
// the gathered ones in, the caller draws, undress() puts everything back as found, so nothing
// else that reads the scene (the dot, the walker, the glass's own pass, the pictures a room's
// windows show) ever sees a gathered mesh.
//
// It is off unless asked for: `?still=1` turns it on. Its checks (still.test.mjs) hold the
// triangles, the paint and the shadows to what the meshes had, but the view as it stands now has
// not been looked at drawn on a real graphics card, so the owner's hall is drawn mesh by mesh as
// before until it has. It stays off where the curved glass reflects (graphics ultra) whatever is
// asked: there every program carries the glass's pass, and that pass keeps its own gathered copy
// of the hall already.
import { THREE } from '../storyboard/rig.js';
import { createGather } from './gather.js';

const query = globalThis.location?.search ?? '';
export const STILL = {
  on: new URLSearchParams(query).get('still') === '1',
  // This view's rules for the gatherer (gather.js GATHER, and the five of createGather's own).
  rules: { share: 'finish', sheer: false, tinted: true, shine: true, shadows: true, culled: true, rigid: true, steady: 2, patience: 64, restless: 3, budget: 4, idle: 120 },
};

const plainCompile = THREE.Material.prototype.onBeforeCompile;

// The gatherer for `scene` as the owner sees it. `labels` is the layer of the names and banners
// drawn in a pass of their own (displays.js LABELS): what is on it is never gathered.
export function createStill(scene, { labels = null, rules = STILL.rules } = {}) {
  const gather = createGather({ own: (material) => material.onBeforeCompile !== plainCompile, rules });
  const hidden = [];
  let dressed = false;
  let auto = true;

  // Down through all that is shown: each mesh either taken to be drawn gathered with the rest of
  // its root (a ship, a droid's rigid part, or the hall for all that is no other root's) or left
  // to be drawn by itself. "order" is the group order three sorts by; "depth" counts the levels
  // under the root, each with its place in the root's own frame kept in frames[depth].
  const frames = [new THREE.Matrix4()];
  function walk(object, root, order, depth) {
    if (!object.visible) return;
    if (object.isGroup) order = object.renderOrder;
    if (object.userData.spec || object.userData.rigid) {
      root = gather.rootOf(object);
      depth = 0;
      frames[0].identity();
    } else if (depth >= 0) {
      depth += 1;
      if (frames.length <= depth) frames.push(new THREE.Matrix4());
      frames[depth].multiplyMatrices(frames[depth - 1], object.matrix);
    }
    // A line or a sprite is never taken: only its material's place in three's order is noted.
    if ((object.isMesh || object.isLine || object.isPoints || object.isSprite) && !(labels !== null && object.layers.isEnabled(labels))) gather.take(object, root, order, depth >= 0 ? frames[depth] : null);
    const children = object.children;
    for (let i = 0, n = children.length; i < n; i += 1) walk(children[i], root, order, depth);
  }

  return {
    gather,
    rules,                                          // read afresh each pass: a probe may raise the budget to have every set laid at once
    stats: gather.stats,
    // Before the scene is drawn for the owner: gives whether anything is drawn gathered.
    dress() {
      if (dressed) return true;
      // Every part where it stands now: three sets each part's place only as it draws.
      auto = scene.matrixWorldAutoUpdate;
      if (auto) scene.updateMatrixWorld();
      hidden.length = 0;
      gather.begin(null);
      frames[0].identity();
      walk(scene, gather.rootOf(scene), 0, 0);
      gather.settle(() => true, () => {}, hidden);
      for (let i = 0; i < hidden.length; i += 1) hidden[i].visible = false;
      scene.matrixWorldAutoUpdate = false;          // nothing moves between the walk and the drawing
      scene.add(gather.group);
      dressed = true;
      return hidden.length > 0;
    },
    // After it: the scene as it was found.
    undress() {
      if (!dressed) return;
      scene.remove(gather.group);
      for (let i = 0; i < hidden.length; i += 1) hidden[i].visible = true;
      hidden.length = 0;
      scene.matrixWorldAutoUpdate = auto;
      dressed = false;
    },
    // Everything gathered let go (the level's paints changed under it, or to compare).
    clear: () => gather.clear(),
  };
}
