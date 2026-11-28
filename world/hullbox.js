// A hull's box in its own coordinates as it is posed now, from what is shown of it: for laying
// its way (sorties.js) and for checking it (flightkit.mjs).
import { THREE } from '../storyboard/rig.js';

// The hull's box in its own coordinates, as it is now: what is shown of it (its gear as far as
// it is down, the ground equipment it left behind not counted, its own moving parts where they
// are), less its glows.
const inverse = new THREE.Matrix4();
const each = new THREE.Matrix4();
const piece = new THREE.Box3();
// Light, not matter: a glow, a flame or a plume drawn added onto what is behind it.
const isLight = (material) => [material].flat().every((m) => m.blending === THREE.AdditiveBlending || (m.transparent && m.depthWrite === false));
export function hullBox(craft) {
  craft.updateMatrixWorld(true);
  inverse.copy(craft.matrixWorld).invert();
  const out = new THREE.Box3();
  const walk = (object, top) => {
    if (!object.visible || (!top && object.userData.apart)) return;
    if (object.isMesh && !object.userData.groundOf && !isLight(object.material)) {
      const geometry = object.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      if (!geometry.boundingBox.isEmpty()) {
        piece.copy(geometry.boundingBox).applyMatrix4(each.multiplyMatrices(inverse, object.matrixWorld));
        out.union(piece);
      }
    }
    for (const child of object.children) walk(child, false);
  };
  walk(craft, true);
  return out;
}

// The same, as a few boxes that each turn with the part of the hull they hold, so a hull that
// tips part of itself (onto a cradle, a wing folded up) is held close: [{ turn, box }], `turn`
// the part's turn in the craft's own coordinates and `box` round its meshes in coordinates
// turned with it about the craft's origin. Parts turned alike share a box.
const SAME = 0.03;                                  // radians two parts' turns may differ by and share a box
const placed = new THREE.Vector3();
const turnOf = new THREE.Quaternion();
const scaled = new THREE.Vector3();
const local = new THREE.Matrix4();
export function hullPieces(craft) {
  craft.updateMatrixWorld(true);
  inverse.copy(craft.matrixWorld).invert();
  const pieces = [];
  const pieceOf = (holder) => {
    local.multiplyMatrices(inverse, holder.matrixWorld).decompose(placed, turnOf, scaled);
    let piece = pieces.find((p) => p.turn.angleTo(turnOf) < SAME);
    if (!piece) {
      piece = { turn: turnOf.clone(), unturn: new THREE.Matrix4().makeRotationFromQuaternion(turnOf).invert(), box: new THREE.Box3() };
      pieces.push(piece);
    }
    return piece;
  };
  const walk = (object, top) => {
    if (!object.visible || (!top && object.userData.apart)) return;
    if (object.isMesh && !object.userData.groundOf && !isLight(object.material)) {
      const geometry = object.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      if (!geometry.boundingBox.isEmpty()) {
        const piece = pieceOf(object === craft ? craft : object.parent);
        each.multiplyMatrices(inverse, object.matrixWorld).premultiply(piece.unturn);
        piece.box.union(boxed.copy(geometry.boundingBox).applyMatrix4(each));
      }
    }
    for (const child of object.children) walk(child, false);
  };
  walk(craft, true);
  return pieces.map(({ turn, box }) => ({ turn, box }));
}
const boxed = new THREE.Box3();
