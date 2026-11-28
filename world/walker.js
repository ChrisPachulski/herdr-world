// First-person walking. The mouse looks around, W A S D move, Shift runs, Q and E turn the
// view left and right, and the arrow keys turn and step too. The mouse is captured by a
// click on the deck or by the first step or turn from the keyboard; Esc lets it go. Where
// a browser will not capture it, holding a button and dragging on the deck turns the view.
// Q and E are followed everywhere, an open panel included, except while a reply is typed.
// Fast travel is a short glide. A glide can end on a lookout above the deck; the first
// step taken from there brings the owner back down to the floor.
//
// The feet walk the hangar's floor plan (bowl.js walkPlan, given by `plan()`): the plaza, the
// lane to the stores, the ramps and the terrace, and never through a docked hull, a sign or the
// dais. A doorway's floor (the crew gallery's, marked `door`) is walked only while `open(door)`
// says its doors are open (bays.js doorOpen), and the droids (`bodies()`, crew.js bodies) are
// walked round like any block. The eye rides EYE over whatever floor the feet are on.
import { THREE } from '../storyboard/rig.js';
import { NEAR, CZ, HALL, EYE } from './bowl.js';
import { floorsAt, placeAt, walkStep, within } from './floorplan.js';

const WALK = 9;                                     // metres a second
const JOG = 18;
const RUN = 30;
const TURN = Math.PI;                               // initial keyboard turn rate in radians a second
const FAST_TURN = Math.PI * 5 / 3;
const WALK_UP = 0.15;                               // seconds from rest to walking pace
const JOG_UP = 1.6;                                 // seconds from walking pace to a jog
const BRAKE = 0.02;                                 // time constant for releasing a movement key
const TURN_UP = 0.3;
const MOVES = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
const LOOKS = ['KeyQ', 'KeyE'];

function aim(from, to) {
  const d = new THREE.Vector3().subVectors(to, from);
  return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
}

// Where the feet may go from `feet`, as walkStep wants it: the floor at (x, z) nearest the feet's
// height and within a step of it, clear of every block and every droid in `bodies`, a doorway's
// floor only while `open` has its doors open. A block the feet already stand in (a ship that
// glided onto the owner's spot, a droid that rolled into the owner) lets them walk out of it, and
// only out: a step may not take them further into it.
function standingFrom(plan, feet, open, bodies = []) {
  const inside = new Map();                         // block -> how far the feet are from its middle
  for (const area of plan.areas) {
    for (const block of [...(area.blocks ?? []), ...bodies]) {
      if (feet.y >= (block.low ?? -Infinity) && feet.y <= (block.high ?? Infinity) && within(block, feet.x, feet.z)) inside.set(block, Math.hypot(feet.x - block.at[0], feet.z - block.at[1]));
    }
  }
  const stops = (block, x, z) => {
    if (!within(block, x, z)) return false;
    return !inside.has(block) || Math.hypot(x - block.at[0], z - block.at[1]) < inside.get(block) - 1e-6;
  };
  return (x, z) => {
    let best = null;
    for (const floor of floorsAt(plan, x, z, open)) {
      const rise = Math.abs(floor.y - feet.y);
      if (rise > plan.climb + 1e-6) continue;
      if (!best || rise < Math.abs(best.y - feet.y)) best = floor;
    }
    if (!best) return null;
    const hit = [...(best.area.blocks ?? []), ...bodies].some((block) => best.y >= (block.low ?? -Infinity) && best.y <= (block.high ?? Infinity) && stops(block, x, z));
    return hit ? null : { area: best.area.id, zone: best.area.zone ?? best.area.id, y: best.y };
  };
}

// Without a plan, the feet keep inside the hall.
function inHall(x, z) {
  const r = Math.hypot(x, z - CZ);
  const most = HALL - 2;
  if (r <= most) return [x, Math.min(z, NEAR - 2)];
  return [x * (most / r), Math.min(NEAR - 2, CZ + (z - CZ) * (most / r))];
}

export function createWalker(camera, canvas, busy, plan = () => null, open = () => false, bodies = () => []) {
  const keys = new Set();
  const position = new THREE.Vector3(0, EYE, NEAR - 5);
  const feet = { x: 0, y: 0, z: NEAR - 5 };          // where the owner stands: the floor under the eye
  let yaw = 0;
  let pitch = 0.06;
  let glide = null;
  let grounded = true;                              // false while standing on a lookout
  const baseFov = camera.fov;
  let speed = 0;
  let dx = 0;
  let dz = 0;
  let turnTime = 0;
  let lastTurn = 0;
  let widening = 0;
  function setWidening(value) {
    if (value === widening) return;
    widening = value;
    camera.fov = baseFov + widening;
    camera.updateProjectionMatrix();
  }
  function resetMotion() {
    speed = 0;
    turnTime = 0;
    lastTurn = 0;
  }
  function clearInput() {
    keys.clear();
    resetMotion();
    setWidening(0);
  }
  camera.rotation.order = 'YXZ';
  const typing = (target) => target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement;

  let dragging = false;
  const grab = () => {
    if (busy() || document.pointerLockElement === canvas) return;
    try {
      canvas.requestPointerLock?.()?.catch?.(() => {});
    } catch {
      // Refused. Dragging on the deck still turns the view.
    }
  };
  canvas.addEventListener('click', grab);
  canvas.addEventListener('mousedown', () => {
    dragging = !busy();
  });
  window.addEventListener('mouseup', () => {
    dragging = false;
  });
  document.addEventListener('mousemove', (event) => {
    if (busy() || (document.pointerLockElement !== canvas && !dragging)) return;  // aboard or in a panel, the deck's view stays put
    yaw -= event.movementX * 0.0022;
    pitch = Math.min(1.2, Math.max(-1.2, pitch - event.movementY * 0.0022));
  });
  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (LOOKS.includes(event.code) && !typing(event.target)) {
      keys.add(event.code);
      glide = null;
    }
    if (busy()) return;
    if (event.code === 'KeyG') {
      if (!glide && !event.repeat && !typing(event.target)) pointAndGo();
      return;
    }
    keys.add(event.code);
    if (MOVES.includes(event.code)) {
      glide = null;
      event.preventDefault();
    }
    if (MOVES.includes(event.code) || LOOKS.includes(event.code)) grab();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', clearInput);

  // G: glide along the floor the way the owner faces, to where the look meets the floor or 90
  // metres on, stopping short of anything the feet could not walk through.
  function pointAndGo() {
    const x = -Math.sin(yaw);
    const z = -Math.cos(yaw);
    const hits = pitch < 0 ? (position.y - feet.y) / -Math.tan(pitch) : Infinity;
    const range = Math.min(90, hits - 2);
    const walk = plan();
    let at = { x: feet.x, y: feet.y, z: feet.z };
    let travel = 0;
    for (let t = 1; t <= range; t += 1) {
      const px = feet.x + x * t;
      const pz = feet.z + z * t;
      const next = walk ? standingFrom(walk, at, open, bodies())(px, pz) : { y: 0 };
      if (!next) break;
      if (!walk) {
        const [cx, cz] = inHall(px, pz);
        if (Math.hypot(cx - px, cz - pz) > 0.01) break;
      }
      at = { x: px, y: next.y, z: pz };
      travel = t;
    }
    if (travel < 1) return;
    const stand = new THREE.Vector3(at.x, at.y, at.z);
    const look = new THREE.Vector3(stand.x + x, at.y + EYE + Math.tan(pitch), stand.z + z);
    walker.go(stand, look);
  }

  // The feet put down at (x, z) on the floor nearest `near`; the nearest open floor within a few
  // metres if that spot is taken (inside a hull, on the dais).
  function putDown(x, z, near) {
    const walk = plan();
    if (!walk) {
      const [cx, cz] = inHall(x, z);
      return { x: cx, y: 0, z: cz };
    }
    const fine = (px, pz) => {
      const floor = placeAt(walk, px, pz, near);
      if (!floor) return null;
      const blocked = walk.areas.some((area) => (area.blocks ?? []).some((block) => floor.y >= (block.low ?? -Infinity) && floor.y <= (block.high ?? Infinity) && within(block, px, pz)));
      return blocked ? null : { x: px, y: floor.y, z: pz };
    };
    const here = fine(x, z);
    if (here) return here;
    for (let r = 0.5; r <= 12; r += 0.5) {
      for (let k = 0; k < 16; k += 1) {
        const a = (k / 16) * Math.PI * 2;
        const spot = fine(x + Math.sin(a) * r, z + Math.cos(a) * r);
        if (spot) return spot;
      }
    }
    const floor = placeAt(walk, x, z, near);
    return { x, y: floor ? floor.y : near, z };
  }

  // A frame's walk by (mx, mz): along the floor plan, sliding along what it meets.
  function step(mx, mz) {
    const walk = plan();
    if (!walk) {
      [feet.x, feet.z] = inHall(feet.x + mx, feet.z + mz);
      return;
    }
    // Long frames are walked in short strides, so nothing thin is stepped over.
    const n = Math.max(1, Math.ceil(Math.hypot(mx, mz) / 0.6));
    const droids = bodies();
    for (let i = 0; i < n; i += 1) {
      const next = walkStep(feet, mx / n, mz / n, standingFrom(walk, feet, open, droids), walk);
      if (!next) break;
      feet.x = next.x;
      feet.y = next.y;
      feet.z = next.z;
    }
  }

  const walker = {
    position,
    feet,
    yaw: () => yaw,
    // Turn the head to `turn` (0 looks toward -z), and to `tilt` if given, as the mouse would:
    // for a scripted check that walks with the keys.
    face(turn, tilt = null) {
      yaw = turn;
      if (tilt !== null) pitch = Math.min(1.2, Math.max(-1.2, tilt));
      glide = null;
    },
    // How far the eye is over walking height, on a lookout; 0 on the floor.
    lift: () => (position.y - feet.y - EYE > 0.05 ? position.y - feet.y - EYE : 0),
    captured: () => document.pointerLockElement === canvas,
    release() {
      clearInput();
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    },
    // Stop walking the deck but leave the mouse as it is: boarding a ship the owner walks or is
    // beamed into goes on looking round with the same capture.
    pause() {
      glide = null;
      clearInput();
    },
    // Carry on walking from wherever the camera stands now, facing the way it faces. The eye
    // eases to walking height from there.
    take(view) {
      clearInput();
      const turn = new THREE.Euler().setFromQuaternion(view.quaternion, 'YXZ');
      position.copy(view.position);
      yaw = turn.y;
      pitch = Math.min(1.2, Math.max(-1.2, turn.x));
      glide = null;
      grounded = true;
      Object.assign(feet, putDown(position.x, position.z, position.y - EYE));
      position.x = feet.x;
      position.z = feet.z;
    },
    // Stand at `stand` and face `look`; `ms` of 0 jumps there. `lift` raises the owner
    // that many metres above the floor there, for a look over a wedge. The feet go down on the
    // floor at `stand` nearest its height (the floor they are on, for the walker's own position).
    go(stand, look, ms = 700, lift = 0) {
      resetMotion();
      const down = stand === position ? { x: feet.x, y: feet.y, z: feet.z } : putDown(stand.x, stand.z, stand.y ?? 0);
      const to = new THREE.Vector3(down.x, down.y + EYE + lift, down.z);
      grounded = lift === 0;
      const end = aim(to, look);
      if (!ms) {
        Object.assign(feet, down);
        position.copy(to);
        yaw = end.yaw;
        pitch = end.pitch;
        glide = null;
        return;
      }
      const turn = Math.atan2(Math.sin(end.yaw - yaw), Math.cos(end.yaw - yaw));
      glide = { from: position.clone(), to, down, yaw, turn, pitch, tilt: end.pitch - pitch, start: performance.now(), ms };
    },
    update(dt) {
      if (glide) {
        const p = Math.min(1, (performance.now() - glide.start) / glide.ms);
        const eased = 1 - (1 - p) ** 4;
        position.lerpVectors(glide.from, glide.to, eased);
        yaw = glide.yaw + glide.turn * eased;
        pitch = glide.pitch + glide.tilt * eased;
        if (p === 1) {
          Object.assign(feet, glide.down);
          glide = null;
        }
      } else {
        const left = keys.has('KeyQ') || keys.has('ArrowLeft') ? 1 : 0;
        const right = keys.has('KeyE') || keys.has('ArrowRight') ? 1 : 0;
        const turn = left - right;
        if (turn !== lastTurn) turnTime = 0;
        const rate = TURN + (FAST_TURN - TURN) * turnTime / TURN_UP;
        yaw += turn * rate * dt;
        lastTurn = turn;
        turnTime = turn ? Math.min(TURN_UP, turnTime + dt) : 0;
        const ahead = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
        const across = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
        if (ahead || across) {
          grounded = true;
          const length = Math.hypot(ahead, across);
          dx = (-Math.sin(yaw) * ahead + Math.cos(yaw) * across) / length;
          dz = (-Math.cos(yaw) * ahead - Math.sin(yaw) * across) / length;
          if (keys.has('ShiftLeft') || keys.has('ShiftRight')) speed = RUN;
          else if (speed < WALK) speed = Math.min(WALK, speed + WALK * dt / WALK_UP);
          else if (speed > JOG) speed = Math.max(JOG, speed - RUN * dt / WALK_UP);
          else speed = Math.min(JOG, speed + (JOG - WALK) * dt / JOG_UP);
          step(dx * speed * dt, dz * speed * dt);
        } else if (speed > 0) {
          const next = speed * Math.exp(-dt / BRAKE);
          const distance = (speed - next) * BRAKE;
          step(dx * distance, dz * distance);
          speed = next < 0.01 ? 0 : next;
        }
        position.x = feet.x;
        position.z = feet.z;
        const eye = feet.y + EYE;
        if (grounded && position.y !== eye) position.y = Math.abs(position.y - eye) < 0.02 ? eye : position.y + (eye - position.y) * Math.min(1, dt * 6);
      }
      const target = 8 * Math.max(0, speed - WALK) / (RUN - WALK);
      const next = target + (widening - target) * Math.exp(-dt / 0.12);
      setWidening(Math.abs(next - target) < 0.01 ? target : next);
      camera.position.copy(position);
      camera.rotation.set(pitch, yaw, 0);
    },
  };
  return walker;
}
