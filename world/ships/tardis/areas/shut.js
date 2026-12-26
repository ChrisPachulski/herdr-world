// What stands behind a room's own doors is not drawn while they are shut and nobody is in there. The leaves
// themselves, the floor they stand on and the room's lamps are let be: the corridor sees the one, a strip of the
// other before them, and is lit by the last.
//   A room drawn for the first time, or after a while, all in one frame, holds that frame up, and just as its doors
// give. So behind the shut doors its things are still drawn in turn, one a tick, wherever the eye is turned.
import { THREE } from '../../../../storyboard/rig.js';

// 'stays' are the leaves and the floor. Close behind the shut leaves stands a dark board, 'wide' by 'tall' on its
// foot at 'at' (a matrix, its z into the room), so that the crack between them and round them shows dark and not
// nothing. Call what is returned every tick with whether the room can be seen into; things that come to the room
// later, as its models do when they have been read, are put away as they come. 'ahead', if there is one, is given the
// renderer, the scene and the eye after each frame drawn with the doors shut, to ready what the room will need.
export function behindDoors(room, stays, at, wide, tall, ahead = null) {
  const board = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall).translate(0, tall / 2, 0), new THREE.MeshBasicMaterial({ color: '#060403', side: THREE.DoubleSide }));
  board.name = 'tardis-behind-doors';
  board.matrixAutoUpdate = false;
  board.matrix.copy(at);
  board.visible = false;
  if (ahead) {
    let asked = false;
    board.frustumCulled = false;                      // whichever way the eye is turned
    board.onBeforeRender = (...drawn) => {
      if (asked) return;
      asked = true;
      Promise.resolve().then(() => { asked = false; ahead(...drawn); });      // once the frame is done, not in the midst of it
    };
  }
  room.add(board);
  const away = new Set();
  const culled = [];                                  // of the one drawn this tick, its meshes drawn only when they are in view
  let turn = null;
  let next = 0;
  return (open) => {
    board.visible = !open;
    for (const mesh of culled.splice(0)) mesh.frustumCulled = true;
    if (open) {
      for (const thing of away) thing.visible = true;
      away.clear();
      turn = null;
      return;
    }
    if (turn) turn.visible = false;
    turn = null;
    for (const thing of room.children) if (thing.visible && !thing.isLight && thing !== board && !stays.includes(thing)) {
      thing.visible = false;
      away.add(thing);
    }
    if (!room.visible || !away.size) return;
    next = (next + 1) % away.size;
    turn = [...away][next];
    turn.traverse((mesh) => { if (mesh.frustumCulled) { mesh.frustumCulled = false; culled.push(mesh); } });
    turn.visible = true;
  };
}
