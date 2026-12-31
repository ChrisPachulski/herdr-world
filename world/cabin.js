// The cabin: what happens between pressing F on a docked ship and taking off in it. F is
// aboard: a short dip to dark and the owner is inside, with no walk up, no scene and nothing
// to answer. In a ship with no room that is its seat, where the owner can look around until
// they take off or get out.
// A ship with a room inside it that is bigger than its hull is walked about in instead.
//
// A ship whose room has a floor plan (interior.plan) and is entered on foot (interior.entry
// 'walk') sets the owner down just inside its doors (boardingSpot in floorplan.js). The room
// is seen live through the open doors, and the hangar through them from inside; crossing the
// doorway changes which of the two is drawn, with the eye where it was. Inside, only the parts
// of the room the owner can see into are drawn, and the console's controls can be worked.
//
// A ship whose doorway faces some other way, or whose hull is built under true size, is walked
// into the same way: the plan's threshold turns and grows the room to meet the hull (see
// hullMap in floorplan.js). Across a doorway into a room grown from its hull, the eye comes
// down from the hull's measure to the room's over the first few metres, and the pace with it,
// so the step across is never felt.
//
// A ship entered by beaming (interior.entry 'beam') has no doorway: boarding plays the last
// of the ship's own beam look as the owner arrives on the pad in its room, and the pads
// carry them out and back in the same way.
//
// In a room the owner can also sit (a control whose act is 'sit'), be carried by a lift or a
// ladder (act 'go'), and see out through windows and on screens (world/outside.js).
//
// On foot, in a room or on the porch, Space jumps as it does on the deck (walker.js), at the
// room's measure: only the eye goes up, the feet walk on below it over the plan as they would,
// and the head is kept under whatever is drawn over it (world/headroom.js).
//
// Where a room's plan has water (an area's `water`, world/swim.js) the owner wades into it, floats where
// it is too deep to stand, and swims and dives the way they look: Space up, C or Ctrl down.
//
// A ship says how it is boarded in its own file under ships/; contract.md there has the
// rules. A ship that says nothing gets the plain scene and cockpit from ships/stock.js.
import { THREE, glow } from '../storyboard/rig.js';
import { stockSeat, stockBoarding, stockCockpit } from './ships/stock.js';
import { createEdgeLook } from './edgelook.js';
import { createAboard, prepareAboard } from './people/aboard.js';
import { PEOPLE } from './people/pilots.js';
import { standAt, walkThrough, porchAt, grownAt, placeAt, seenFrom, zonesAt, hullMap, doorwayOf, onStorey, walkedHalf, boardingSpot, WALK, STROLL, STRIDE } from './floorplan.js';
import { createPortal } from './portal.js';
import { createWindows } from './outside.js';
import { EYE as DECK_EYE } from './bowl.js';
import { LEAP as DECK_LEAP, FALL as DECK_FALL, CROWN } from './walker.js';
import { gatherFaces, firstHit } from './headroom.js';
import { createBreath, breathe, airOf, createSwimmer, swim, cellsAt, nearest, wayOut, over, depthAt, stands } from './swim.js';
import { createBreathRing, lineFor } from './breathring.js';
import { wet } from './sound.js';

const BOARD = 0.2;                                  // seconds of darkening on boarding, and again of clearing once aboard
const ARRIVE = 1;                                   // seconds at most that a beam takes to set down an owner who boards
const ALOFT = 0.5;                                  // metres off the deck above which a porch is not somewhere to be set down
const LEAVE = 0.5;                                  // seconds of dark on the way out
const FOV = 62;
const LAMP = 1.2;                                   // the cockpit lamp's strength when a ship asks for 1
const FLOOD = 0.9;                                  // the berth floods' strength while a ship is being boarded
const DOOR = 1.3;                                   // metres from a room's door at which the owner walks out through it
const REACH = { yaw: 1.9, pitch: 0.95 };            // how far the head turns in a seat, in radians
const TALL = 1.7;                                   // eye height on foot inside a room
const TURN = 1.8;                                   // radians a second for Q and E
const SWING = 1.6;                                  // seconds for a pair of doors to swing fully open or shut, unless the plan's threshold says (swing)
const NEAR_DOORS = 2.8;                             // metres from the doorway at which walking up to it opens the doors, unless the plan's threshold says (near)
const NEAR_PORCH = 4.2;                             // the same from outside: the first step toward them from where the owner is set down
const PASS = 0.6;                                   // how far open the doors must be for the feet to go through
const FAR_DOORS = 7;                                // metres from it at which they swing shut again behind the owner
const GLOWS = 0.6;                                  // metres: the widest control, from its middle, that glows when pointed at
const HAND = 3.4;                                   // metres the owner can reach a control from
const POOL = 10;                                    // lamps that light a room at once; the nearest of those in view get them
const SHELL = 0.4;                                  // how far in from the footprint of a hull walked into its inside begins
const LINTEL = 0.3;                                 // how far over the top of its doorway that inside reaches
// Stepping into a room bigger than its hull: degrees the view opens out, seconds to open and to
// settle back; the pitch the gaze lifts to for the first `up` seconds, up the rotor to the dome,
// the pitch it then comes back to, and how fast it eases.
const REVEAL = { wider: 10, rise: 0.9, settle: 2.6, lift: 0.12, up: 1.0, level: 0, ease: 2.2 };
// How a room flown from inside throws the owner about at full shake: metres of judder sideways
// and up, radians of fast roll, and a slow roll that swings at `hz` under it. A lurch is one
// throw as the lever goes (and a smaller one as the room comes to rest), dying away over `lasts`.
const SHAKE = { side: 0.08, up: 0.08, roll: 0.012, sway: 0.05, hz: 0.4 };
const LURCH = { side: 0.16, drop: 0.07, roll: 0.07, lasts: 1.6, land: 0.6 };
const STILL = 1.4;                                  // seconds of standing still on a pad that work it
const GO = 1.2;                                     // seconds a lift or a ladder takes, when its control does not say
const HELM = 2 * BOARD;                             // seconds of the dip to the helm (N or H aboard): dark and clear again as quick as boarding
const MOVES = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyQ', 'KeyE'];
// A jump on foot is the deck's at the room's measure: the eye stands TALL here and DECK_EYE on the
// deck, so the take-off and the fall are both that share of the deck's. It rises the same share
// of the deck's 1.2 m (0.9 m) and is in the air the same 0.7 s.
const LEAP = DECK_LEAP * TALL / DECK_EYE;           // metres a second up at take-off
const FALL = DECK_FALL * TALL / DECK_EYE;           // metres a second, a second, down
const APEX = LEAP * LEAP / (2 * FALL);              // metres the eye rises with nothing over it
const AIRSPACE = 4.5;                               // metres round the feet in which what is over the head is gathered for a jump
const PITCH_WET = 1.45;                             // how far the head tips in the water, where one looks straight up and down
const WADING = 0.5;                                 // the share of the walking pace that water a metre and more deep takes
const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
const smooth = (p) => p * p * (3 - 2 * p);
const GAZE = { yaw: 0, pitch: 0 };                  // the head, while a thing is held up before the eye
const PULLED = 6;                                   // pixels: a press that moves less is a click, not a turn of what is in the hand

// The keys that take the owner aboard straight to the helm (voyage.js): N, as on the deck it goes
// to whoever needs them, and H. Shift N is a new space, and a key held with Cmd, Ctrl or Alt is the browser's.
export const helmKey = (event) => !event.metaKey && !event.ctrlKey && !event.altKey && (event.code === 'KeyH' || (event.code === 'KeyN' && !event.shiftKey));

// What such a press comes to at a given moment: 'go' to the helm now; 'wait' while something that
// ends of itself puts it off (`held`: the fade of boarding, a beam, a lift, a ladder or the dip to
// the helm, the view out watching the ship leave), for up to HELD seconds after the press (`age`),
// and then go; 'drop' where it is not done at all (`open` false: out of the ship or on the way
// out, a window open, the view outside, the TARDIS's room gone out to the vortex), at the helm
// already (`there`), or once the press is older than that, when going would come as a surprise.
export const HELD = 8;
export function helmCall({ open, there, held, age = 0 }) {
  if (!open || there) return 'drop';
  if (held) return age <= HELD ? 'wait' : 'drop';
  return 'go';
}

// Whether the list of sessions a room's monitor brought up stays up: only while the owner is in
// the room and within the monitor's reach of it ({ at, reach }, the feet in the room's
// coordinates). Out on the porch it goes, however near the hull's monitor the porch is: the
// Wasp's porch is 2.9 m from its panel, inside the 3 m its list is read from.
export function listKept({ where, feet, monitor }) {
  if (where !== 'room') return false;
  return Math.hypot((feet?.x ?? 0) - monitor.at[0], (feet?.z ?? 0) - monitor.at[2]) <= monitor.reach;
}

// What taking off from the berth comes to at a given moment, for a ship flown with the owner in
// its room: 'go' once everything that opens with its doors is shut (`shut`: the doors, the
// canopy, the ramp, the ladder), 'wait' while they are still coming in, for up to CLOSING seconds
// after take-off was asked for (`age`), and then 'go' whatever they are doing, so the key is
// never dead.
export const CLOSING = 12;
export function departCall({ shut, age = 0 }) {
  return shut || age > CLOSING ? 'go' : 'wait';
}

// The doorway's box in a room, which shows what lies outside from inside (world/portal.js): the
// opening itself, half a metre deep past the doorway's face. A plan whose way out is not an
// upright opening in a wall gives the box that fills the real one as `threshold.mouth`
// ({ wide, high, deep }, in the hull's metres: the Mule's hatch at the head of its stair), so
// the picture never stands over the room's own walls past the doorway. `map` is the plan's
// hullMap; `picture` the ship's docked picture, if it keeps one.
export function roomDoorway(threshold, map, picture = null) {
  const mouth = threshold.mouth ?? null;
  const into = (threshold.out ?? 0) + map.turn;
  const portal = createPortal((mouth?.wide ?? threshold.half * 2) * map.scale, (mouth?.high ?? threshold.high) * map.scale, mouth ? { deep: mouth.deep * map.scale } : null, picture);
  portal.mesh.position.set(threshold.room[0] + 0.04 * Math.sin(into), threshold.room[1], threshold.room[2] + 0.04 * Math.cos(into));
  portal.mesh.rotation.y = into + Math.PI;
  return portal;
}

// Where the owner is put to work a ship with a room: the helm's seat, the one it is flown from,
// and the spot beside it, facing it; or, for a ship flown from anywhere in its room (the TARDIS),
// no seat and where its first room starts, by the console. N and H aboard go there.
export function workAt(interior) {
  const seat = (interior.controls ?? []).find((control) => control.act === 'sit' && control.seat?.helm)?.seat ?? null;
  if (!seat?.stand) {
    const { spawn } = interior.plan.areas[0];
    return { seat, at: spawn.at, facing: spawn.facing };
  }
  const [x, , z] = seat.stand;
  return { seat, at: seat.stand, facing: Math.atan2(-(seat.look[0] - x), -(seat.look[2] - z)) };
}

function release(group) {
  group.traverse((child) => {
    if (child.isSprite) {
      child.material.dispose();
    } else if (child.isMesh || child.isLineSegments || child.isPoints) {
      child.geometry.dispose();
      for (const material of [].concat(child.material)) {
        material.map?.dispose();
        material.dispose();
      }
    }
  });
  group.removeFromParent();
}

// A hull's bounding box in the ship's own coordinates, whichever way its bay is turned.
function sizeOf(craft, hull) {
  craft.updateWorldMatrix(true, true);
  const inverse = craft.matrixWorld.clone().invert();
  const bounds = new THREE.Box3();
  const one = new THREE.Box3();
  hull.traverse((child) => {
    if (!child.isMesh) return;
    child.geometry.computeBoundingBox();
    bounds.union(one.copy(child.geometry.boundingBox).applyMatrix4(inverse.clone().multiply(child.matrixWorld)));
  });
  return { min: bounds.min.toArray(), max: bounds.max.toArray() };
}

// Whether every group above an object is on show.
function shown(object) {
  for (let at = object; at; at = at.parent) if (!at.visible) return false;
  return true;
}

// `busy` is true while a panel has the keyboard; `typing` says whether a key was typed into a box.
// `onControl(control)` is told whenever a control in a room is worked. `tip` shows a control's name.
// `onSit(seat)` is told when the owner sits down in a room, and `onSit(null)` when they get up.
// Turn a craft about the upright only, the way it faces or flies along, at its own scale, and
// hand back what it was. Tipped head first, its top leads; standing, its front does.
const LEVEL = { z: new THREE.Vector3(), y: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) };
function levelled(craft) {
  const kept = { quaternion: craft.quaternion.clone(), scale: craft.scale.clone() };
  const z = LEVEL.z.set(0, 0, 1).applyQuaternion(craft.quaternion);
  const y = LEVEL.y.set(0, 1, 0).applyQuaternion(craft.quaternion);
  const lead = Math.sign(-z.y) || 1;
  const x = z.x + lead * y.x;
  const w = z.z + lead * y.z;
  craft.quaternion.setFromAxisAngle(LEVEL.up, Math.atan2(x, w));
  craft.scale.set(1, 1, 1);
  craft.updateMatrixWorld(true);
  return kept;
}

// `spoken()` says whether Space belongs to something else just now (skipping a flight, voyage.js),
// so it is not taken for a jump.
export function createCabin({ canvas, camera, scene, sorties, shade, tip, onSeated, onLeft, onControl, onSit, typing, busy, spoken = () => false }) {
  // Lights are made once and left dark, so boarding never changes how many lights the hangar has.
  const lamp = new THREE.PointLight('#FFE9C8', 0, 14, 0);  // lights the cockpit; dark until someone is aboard
  const floods = [-1, 1].map(() => new THREE.PointLight('#EEF3FF', 0, 90, 0));  // one over each side of the berth
  scene.add(lamp, ...floods);
  const rooms = new Map();                          // ship id -> the room: built once and kept
  const keys = new Set();
  const eye = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const head = { yaw: 0, pitch: 0 };
  const edge = createEdgeLook(canvas);              // the cursor at an edge of the view turns the head
  const feet = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };  // on foot: y is the floor; in the room's coordinates, or the ship's outside it
  const cursor = { x: 0, y: 0, in: false };         // where the pointer is on the canvas
  const ray = new THREE.Raycaster();
  const point = new THREE.Vector2();
  const look = new THREE.Euler(0, 0, 0, 'YXZ');
  const turn = new THREE.Quaternion();
  // What the cabin is doing, for the room to show: written by this file and by voyage.js.
  // `sky` is the colour of the light outside the doors when it is not the hangar's, or null.
  const drive = { t: 0, flight: 0, phase: 'docked', shake: 0, kick: Infinity, cloister: false, screen: 'idle', sessions: [], ajar: 0, zone: null, outside: 'hangar', sky: null, hour: 12, month: 1, day: 1, feet, view: camera, hand: null, worn: null, finger: null, go: (to) => goBy(to) };
  // How the owner is in a room's water, for the room to answer and the ear to hear: `how` is dry, wade,
  // fall or swim; `lap`, the room's own word (set by it), is how far the surface stands over its level at
  // (x, z) now; `events` what happened this frame; `air` as swim.js airOf has it;
  // `rate` how fast a breath is used up, for a check that cannot wait three minutes.
  drive.water = { how: 'dry', under: false, depth: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, air: { left: 1, sign: 0, faint: 0 }, spent: false, lap: null, events: [], said: 0, rate: 1 };
  const breath = createBreath();
  const ring = createBreathRing();
  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: false };
  // What lies outside the doors: the hangar, or wherever the ship is now. `craft` places the
  // box there; `step` is whether the owner may walk out into it; `depth` is how near and far a
  // camera there must see.
  let outside = null;
  let mode = 'none';                                // none, approach, scene, seated, leaving
  let t = 0;
  let ship = null;                                  // the ship boarded: its craft, its file's spec and what was built for this visit
  let held = null;                                  // a moment of the scene to stand still at, for looking at it
  let dragging = false;
  let steering = true;                              // false while voyage.js has the camera
  let hover = null;                                 // the control the owner is pointing at
  let landing = null;                               // where a quick visit puts the owner down: { area }
  // A room may put a small thing in the owner's hand, held up before the eye to be looked at closely:
  // drive.hand, { fov, point(ray) => the line for what the finger is on, click(), turn(dx, dy), back() }.
  // Then the free cursor is a fingertip, a drag or the arrows turn the thing, a click works what is
  // under the finger, and Esc puts it back; the feet still walk, which puts it back as well.
  const inHand = () => (mode === 'seated' && steering && ship?.where === 'room' ? drive.hand : null);
  const turning = new Set();                        // the arrows held down while they turn it
  let grip = null;                                  // the thing in hand as of the last frame
  let recapture = false;                            // the mouse was captured when it was picked up
  let tipped = '';                                  // the line last shown for it
  let hourAt = -1;                                  // the second the hour was last read
  let opening = false;                              // the view is widening again after it was put back
  let pulled = 0;                                   // pixels dragged since the button went down
  const working = [];                               // controls moving after a click: { control, start }
  let retip = false;                                // a control was worked: its tip may now read otherwise

  function put(pose, inRoom) {
    eye.set(...pose.at);
    aim.set(...pose.look);
    if (!inRoom) {
      ship.craft.localToWorld(eye);
      ship.craft.localToWorld(aim);
    }
    camera.position.copy(eye);
    camera.lookAt(aim);
  }

  function setFov(fov) {
    if (Math.abs(camera.fov - fov) < 0.01) return;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  function dark(amount) {
    shade.style.opacity = String(amount);
    shade.hidden = amount <= 0;
  }

  function show(pose) {
    ship.inRoom = !!pose.room && !!ship.room;
    ship.hull.visible = !(pose.inside && !ship.seat.keepHull) && !ship.inRoom;
    ship.cabin.visible = !ship.inRoom;
    put(pose, ship.inRoom);
    setFov(pose.fov ?? FOV);
    dark(pose.fade ?? 0);
    // The cockpit lamp comes on as the owner goes in, and hangs just above and behind the seat.
    // The berth's floods stay up for as long as the hull is on show.
    const light = ship.seat.light ?? {};
    lamp.color.set(light.color ?? '#FFE9C8');
    lamp.intensity = pose.inside && !ship.inRoom ? LAMP * (light.intensity ?? 1) : 0;
    flood(ship.hull.visible ? 1 : 0);
  }

  function flood(amount) {
    for (const light of floods) light.intensity = FLOOD * amount;
  }

  // ---- a room ----

  // The places a room's crew keep clear of: its controls, and where the owner stands at them.
  const keepOf = (room) => {
    const at = new THREE.Vector3();
    return room.controls.flatMap(({ control, object }) => [object && (object.getWorldPosition(at), [at.x, at.z]), control.seat?.stand && [control.seat.stand[0], control.seat.stand[2]]].filter(Boolean));
  };
  const ahead = new Map();                            // ship id -> its crew's way being made ready ahead of boarding (people/aboard.js prepareAboard)

  // Build a ship's room once: its scene, its zones, its lamps gathered into a pool of a few
  // that light whatever is in view, and its controls found by name.
  function roomOf(spec, paint) {
    if (rooms.has(spec.id)) return rooms.get(spec.id);
    const within = new THREE.Scene();
    const parts = spec.interior.build(within, paint) ?? {};
    const zones = new Map();
    for (const child of within.children) if (child.userData.zone) zones.set(child.userData.zone, child);
    const lamps = [];
    const pool = [];
    if (zones.size) {
      for (const [zone, group] of zones) {
        group.traverse((child) => {
          if (!child.isPointLight) return;
          child.visible = false;
          lamps.push({ light: child, zone, at: new THREE.Vector3() });
        });
      }
      for (let i = 0; i < POOL; i += 1) {
        const light = new THREE.PointLight('#FFFFFF', 0, 10, 1);
        within.add(light);
        pool.push(light);
      }
    }
    const controls = (within.userData.controls ?? spec.interior.controls ?? []).map((control) => ({ control, object: within.getObjectByName(control.part) ?? null, state: { on: false, count: 0 } }));
    const marker = glow(within, '#FFE6B0', 0.5, 0, -100, 0, 0.55);
    marker.visible = false;
    const windows = createWindows(within, { reuseBerthShadows: spec.interior.reuseBerthShadows, docked: spec.interior.flight?.dockedPicture });
    const plan = within.userData.floorplan ?? spec.interior.plan ?? null;
    const room = { scene: within, parts, zones, lamps, pool, controls, marker, windows, plan, inner: null, zone: null };
    rooms.set(spec.id, room);
    return room;
  }

  // A room not yet stood in, shown as it is on coming aboard: how many lights are in sight decides
  // which shaders it needs, and what is in sight is made ready first (hangar.js).
  function asEntered(room, spec) {
    const { plan } = spec.interior;
    if (!room.plan || !plan?.areas || (!plan.pads && !plan.threshold)) return;
    const { at: [x, y, z], facing } = boardingSpot(plan, plan.threshold || plan.hull ? hullMap(plan) : null);
    const floor = placeAt(plan, x, z, y, true);
    if (!floor) return;
    const eye = camera.clone(false);
    eye.position.set(x, floor.y + (plan.eye ?? 1.7), z);
    eye.rotation.set(plan.pads?.room?.pitch ?? spec.interior.entryPitch ?? 0, facing, 0, 'YXZ');
    eye.updateMatrixWorld();
    room.scene.updateMatrixWorld();
    frame(room, floor.zone, eye, zonesAt(plan, x, z, floor.y, true));
  }

  // Which zones to draw from a camera standing in `zone`, and in each of `also`: those and the
  // ones seen through their doorways. Then light them from the pool: every lamp of the zone the
  // eye is in first, then the nearest of the rest.
  const sight = new THREE.Frustum();
  const sightBox = new THREE.Sphere();
  const viewing = new THREE.Matrix4();
  const lampAt = new THREE.Vector3();
  function frame(room, zone, view, also = []) {
    if (!room.zones.size) return;
    viewing.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse);
    sight.setFromProjectionMatrix(viewing);
    const sees = (doorway) => sight.intersectsSphere(sightBox.set(lampAt.set(doorway.at[0], doorway.at[1] + doorway.span[1] / 2, doorway.at[2]), Math.hypot(...doorway.span) / 2));
    const drawn = room.plan ? seenFrom(room.plan, [zone, ...also], sees) : new Set(room.zones.keys());
    for (const [id, group] of room.zones) group.visible = drawn.has(id);
    const eyeAt = new THREE.Vector3().setFromMatrixPosition(view.matrixWorld);
    const lit = room.lamps.filter((entry) => drawn.has(entry.zone));
    for (const entry of lit) entry.at.setFromMatrixPosition(entry.light.matrixWorld);
    lit.sort((a, b) => (b.zone === zone) - (a.zone === zone) || a.at.distanceToSquared(eyeAt) - b.at.distanceToSquared(eyeAt));
    room.pool.forEach((light, i) => {
      const entry = lit[i];
      if (!entry) {
        light.intensity = 0;
        return;
      }
      light.position.copy(entry.at);
      light.color.copy(entry.light.color);
      light.intensity = entry.light.intensity;
      light.distance = entry.light.distance;
      light.decay = entry.light.decay;
    });
    room.zone = zone;
  }

  // The room from the owner's own eye, in every zone whose floor the feet are on. Across a
  // doorway two areas' floors overlap, and ship.zone is the first one's: the Falcon's tube runs on
  // under the cockpit's first metre, and there, looking forward with the doorway behind, the
  // cockpit itself was left undrawn and the whole view went black.
  function frameHere() {
    const plan = ship.room.plan;
    frame(ship.room, ship.zone, camera, plan ? zonesAt(plan, feet.x, feet.z, feet.y, plan.sideEntry ? doorOpen : drive.ajar > PASS) : []);
  }

  // ---- on foot: the porch outside the doors, and the room ----

  const walkIn = () => ship?.spec.interior?.entry === 'walk';
  const beamIn = () => ship?.spec.interior?.entry === 'beam';
  // A ship with a porch outside and a planned room inside, walked or beamed into.
  const onFoot = () => walkIn() || beamIn();
  // The way out through the doorway: its bearing in the hull's coordinates and in the room's.
  const outShip = () => ship.spec.interior.plan.threshold.out ?? 0;
  const outRoom = () => outShip() + ship.map.turn;
  // Whether a height in the room is on the doorway's own storey (onStorey in floorplan.js).
  const atDoorway = (y) => onStorey(ship.spec.interior.plan.threshold, y, ship.map?.scale ?? 1);
  const sideRoute = () => ship.spec.interior.plan.sideEntry;
  const sideLevel = () => sideRoute()?.level(ship.room.parts) ?? 0;
  const doorOpen = (door) => door === 'side' ? !!outside?.step && drive.phase === 'docked' && sideLevel() >= 0.97 : drive.ajar > PASS;
  // A rising shutter keeps a fixed floor and needs more room than a swinging door.
  const shutter = () => ship.spec.interior.plan?.threshold?.shutter;
  const shutterClear = () => ship.spec.interior.plan.threshold.high * ease(drive.ajar) >= TALL + shutter().headroom;
  function atShutter(x, z, y, where = ship.where) {
    const gate = shutter();
    if (!gate) return false;
    const { threshold, climb } = ship.spec.interior.plan;
    const porch = where === 'porch';
    const sill = porch ? threshold.ship : threshold.room;
    const scale = porch ? 1 : ship.map.scale;
    const { out, across } = doorwayOf(sill, porch ? outShip() : outRoom(), x, z);
    return Math.abs(y - sill[1]) <= climb && Math.abs(out) <= gate.depth * scale && Math.abs(across) < threshold.half * scale;
  }
  // A ship flown with the owner kept in the room, the world outside seen through its windows.
  const windowed = () => ship?.spec.interior?.flight?.view === 'windows';

  // How far the room is from its own measure at the feet: 1 for a room the size of its hull, and
  // for one grown from it the hull's measure at the doorway, coming to 1 over BLEND metres in.
  function stature() {
    const map = ship.map;
    if (!map || map.scale === 1 || ship.where !== 'room' || !walkIn()) return 1;
    return grownAt(ship.spec.interior.plan.threshold, map, outRoom(), feet.x, feet.y, feet.z);
  }

  // Where feet at height y, on the porch or in the room, may go, and the floor there: { y, zone }
  // or null. With `wide`, where they could go with every door fully open.
  function standingIn(where, x, z, y, wide = false) {
    const interior = ship.spec.interior;
    const plan = ship.room?.plan ?? interior.plan;
    if (!wide && atShutter(x, z, y, where) && !shutterClear()) return null;
    // The porch: round a box, or over its own floor a step at a time (porchAt in floorplan.js).
    if (where === 'porch') return porchAt(plan, x, z, y, wide || drive.ajar > PASS, wide ? 1 : ease(drive.ajar), plan.porch.body ? undefined : sideRoute()?.floor(x, z, wide ? 1 : sideLevel()));
    if (plan) {
      const at = standAt(plan, x, z, y, wide || (plan.sideEntry ? doorOpen : drive.ajar > PASS));
      if (!at) return null;
      if (interior.airlock && !interior.airlock.allows(ship.room.parts, x, at.y, z)) return null;
      // Seen from the doors, the way out ends at the doorway unless there is somewhere to step out to.
      const threshold = plan.threshold;
      if (threshold && walkIn() && !outside?.step) {
        const d = doorwayOf(threshold.room, outRoom(), x, z);
        if (Math.abs(d.across) < walkedHalf(threshold) * ship.map.scale && d.out > -0.3 && atDoorway(at.y)) return null;
      }
      return at;
    }
    const walk = interior.walk;
    const [cx, cz] = walk.centre ?? [0, 0];
    if (Math.hypot(x - cx, z - cz) > walk.radius) return null;
    if ((walk.blocks ?? []).some((block) => Math.hypot(x - block.at[0], z - block.at[1]) < block.r)) return null;
    return { y: walk.floor ? walk.floor(x, z) : 0, zone: null };
  }
  // Where the feet may go from where they stand.
  const standing = (x, z) => standingIn(ship.where, x, z, feet.y);

  // The doorways a stride from where the feet stand could take them through, as walkThrough in
  // floorplan.js wants them: the way in at the side when it is open, and the doors. Each says
  // whether feet set down past it have a floor under them on the far side, by what cross and
  // crossSide go on to ask, and with `wide` whether they would with the doors fully open.
  const NO_DOORS = [];
  function doorsHere() {
    if (!walkIn()) return NO_DOORS;
    const plan = ship.spec.interior.plan;
    const { threshold } = plan;
    const map = ship.map;
    const inside = ship.where === 'room';
    const doors = [];
    const side = sideRoute();
    if (side && doorOpen('side') && Math.abs(feet.y - (inside ? side.room : side.ship)[1]) <= side.storey) {
      doors.push({
        at: inside ? side.room : side.ship,
        bearing: side.out + (inside ? map.turn : 0),
        half: side.half * (inside ? map.scale : 1),
        way: inside ? 1 : -1,
        lands: (at, wide = false) => {
          if (inside) {
            const [x, y, z] = map.toShip([at.x, at.y, at.z]);
            return !!standingIn('porch', x, z, side.floor(x, z, wide ? 1 : sideLevel()) ?? y, wide);
          }
          const [x, y, z] = map.toRoom([at.x, at.y, at.z]);
          return !!standAt(plan, x, z, y, wide || doorOpen);
        },
      });
    }
    if (inside ? outside?.step && atDoorway(feet.y) : true) {
      doors.push({
        at: inside ? threshold.room : threshold.ship,
        bearing: inside ? outRoom() : outShip(),
        half: walkedHalf(threshold) * (inside ? map.scale : 1),
        way: inside ? 1 : -1,
        lands: (at, wide = false) => {
          if (!wide && shutter() && !shutterClear()) return false;
          if (inside) {
            const [x, y, z] = map.toShip([at.x, at.y, at.z]);
            return !!standingIn('porch', x, z, y, wide);
          }
          const [x, y, z] = map.toRoom([at.x, at.y, at.z]);
          return !!standAt(plan, x, z, y, wide || drive.ajar > PASS);
        },
      });
    }
    return doors;
  }

  // How high the eye stands over the floor where the feet are.
  function eyeHeight() {
    const standingEye = TALL * stature();
    return ship.where === 'room' ? ship.room.plan?.eyeAt?.(feet, standingEye) ?? standingEye : standingEye;
  }

  // ---- a jump ----

  // In the air (ship.air: { y, climb, faces }) the feet's own height over the plan's floors is `y`,
  // rising at `climb`: the eye is that far over the floor the feet are on, and comes down on it
  // as it is when they meet. `faces` is what is drawn round the feet in the coordinates they walk
  // in, gathered at take-off and again once the feet have gone far from where it was gathered.
  const hop = () => (ship?.air ? Math.max(0, ship.air.y - feet.y) : 0);
  // A key pressed with nothing on the page holding the keyboard: no box, button or other control.
  const loose = (target) => !target || target === canvas || target === document.body || target === document.documentElement;
  function gather(air) {
    const inRoom = ship.where === 'room';
    const root = inRoom ? ship.room.scene : ship.craft;
    root.updateMatrixWorld(true);
    const toFrame = inRoom ? new THREE.Matrix4() : ship.craft.matrixWorld.clone().invert();
    const skip = new Set([ship.room?.portal?.mesh, ship.porchPortal?.mesh, ship.sidePortal?.mesh].filter(Boolean));
    const top = Math.max(feet.y + APEX * Math.max(1, stature()), air.y) + eyeHeight() + CROWN + 0.3;
    air.faces = gatherFaces(root, toFrame, { min: [feet.x - AIRSPACE, feet.y + 0.3, feet.z - AIRSPACE], max: [feet.x + AIRSPACE, top, feet.z + AIRSPACE] }, skip);
    air.at = { x: feet.x, y: feet.y, z: feet.z, where: ship.where };
  }
  // What is drawn round the feet now, gathered again when they have walked or climbed away from
  // where it was gathered, or through the doorway.
  function facesHere(air) {
    const at = air.at;
    if (!at || at.where !== ship.where || Math.hypot(feet.x - at.x, feet.z - at.z) > AIRSPACE - 1.5 || Math.abs(feet.y - at.y) > 0.25) gather(air);
    return air.faces;
  }
  // How far the eye may rise over standing height at (x, y, z), y the floor: up to the first
  // thing drawn over it, less the head.
  function roomOver(x, y, z, reach) {
    const h = eyeHeight();
    const d = firstHit(facesHere(ship.air), [x, y + h, z], [x, y + h + reach + CROWN, z]);
    return d - CROWN;
  }
  // Whether the head, held at the jump's height, would meet something on the way from `from` to
  // `to` (each { x, y, z }, y the floor): straight up from the eye where the feet come down, or
  // across at the top of the head.
  function headMeets(from, to) {
    const air = ship.air;
    if (air.y <= to.y + 1e-9) return false;
    const faces = facesHere(air);
    const h = eyeHeight();
    const crown = air.y + h + CROWN;
    if (firstHit(faces, [to.x, to.y + h, to.z], [to.x, crown, to.z]) < Infinity) return true;
    return firstHit(faces, [from.x, crown, from.z], [to.x, crown, to.z]) < Infinity;
  }
  // Space: one jump a press, on foot, from the floor. Whether it was taken.
  function jump(event) {
    if (event.repeat || !loose(event.target) || !steering || spoken()) return false;
    if (!(ship.inRoom || ship.where === 'porch') || ship.sitting || ship.going || ship.beaming || ship.air) return false;
    const air = { y: feet.y, climb: LEAP, faces: null, at: null };
    ship.air = air;
    if (roomOver(feet.x, feet.y, feet.z, APEX) <= 0.02) {
      ship.air = null;                              // the head already at what is over it
      return false;
    }
    return true;
  }
  // A frame in the air, worked out exactly for its dt so the jump is the same at any frame rate,
  // and coming down only on the way down: the frame after the press can be of no length.
  function fly(dt) {
    const air = ship.air;
    const step = Math.max(0, dt);
    air.y += air.climb * step - FALL * step * step / 2;
    air.climb -= FALL * step;
    const room = roomOver(feet.x, feet.y, feet.z, Math.max(0, air.y - feet.y));
    if (air.y - feet.y > room) {
      air.y = feet.y + Math.max(0, room);           // the head meets what is over it
      air.climb = Math.min(0, air.climb);
    }
    if (air.y - feet.y <= 1e-9 && air.climb <= 0) ship.air = null;
    else if (air.y < feet.y) air.y = feet.y;        // still rising off a floor that came up to it
  }
  // A jump carried through the doorway: its height and speed in the coordinates the feet are in now.
  function carryAir(was) {
    const air = ship.air;
    const map = ship.map;
    if (!air || !map || was === ship.where) return;
    const [x, y, z] = [feet.x, air.y, feet.z];
    air.y = (ship.where === 'room' ? map.toRoom([x, y, z]) : map.toShip([x, y, z]))[1];
    air.climb *= ship.where === 'room' ? map.scale : 1 / map.scale;
    air.at = null;
  }

  // ---- in the water ----

  const waters = new WeakMap();                     // a plan -> its water, or null
  function waterHere() {
    const plan = ship?.where === 'room' ? ship.room?.plan : null;
    if (!plan) return null;
    if (!waters.has(plan)) waters.set(plan, plan.areas.find((area) => area.water)?.water ?? null);
    return waters.get(plan);
  }
  // Whether the owner is in it, wading or swimming, so that its keys are the water's.
  const inWater = () => !!ship && (!!ship.swim || (drive.water.how === 'wade' && drive.water.depth > 0.3));
  const readingNow = () => busy() || !!globalThis.document?.body?.dataset?.systems;
  const lapAt = (x, z) => (drive.water.lap ? drive.water.lap(x, z) : 0);

  // Into the water with the eye where it is now, going as the body goes.
  function enter(vx, vy, vz, falling = false) {
    const y = feet.y + eyeHeight() + hop() - (ship.dip ?? 0);
    ship.swim = createSwimmer({ x: feet.x, y, z: feet.z, vx, vy, vz, falling });
    ship.air = null;
    ship.dip = 0;
  }

  // Off the board, or in a jump from the deck: whether the stride (dx, dz) goes out over the water.
  function overEdge(dx, dz, pace) {
    const water = waterHere();
    if (!water || ship.swim) return false;
    const board = water.board && feet.y > water.deck + 0.4 && Math.abs(feet.z - water.basin.at[1]) < water.board.half + 0.1;
    if (!ship.air && !board) return false;
    const far = Math.hypot(dx, dz);
    if (!far || standing(feet.x + dx, feet.z + dz) || !over(water, feet.x + (dx / far) * 0.85, feet.z + (dz / far) * 0.85)) return false;
    enter((dx / far) * pace * 0.8, ship.air ? ship.air.climb : 1.2, (dz / far) * pace * 0.8, true);
    return true;
  }

  // Out by a ladder or over the side: whether there was a way.
  function climbOut(haul) {
    const water = waterHere();
    const at = ship.swim ?? { x: feet.x, y: Math.max(water.surface, feet.y + eyeHeight()), z: feet.z, open: true, falling: false };
    const way = wayOut(water, at, feet.yaw, haul, (x, z) => !!standAt(ship.room.plan, x, z, water.deck));
    if (!way) return false;
    ship.swim = null;
    ship.dip = 0;
    drive.water.events.push({ kind: 'climb', x: feet.x, z: feet.z });
    return goBy({ at: way.to, from: way.via, how: 'climb', seconds: 1.25 });
  }

  // A frame of swimming, and the change to wading where the feet find the floor.
  function paddle(dt, ahead, across) {
    const water = waterHere();
    const s = ship.swim;
    const h = eyeHeight();
    // Moved by something else since (put down elsewhere by a check): on from there.
    if (Math.abs(feet.x - s.x) + Math.abs(feet.z - s.z) + Math.abs(feet.y + h - s.y) > 1e-3) {
      const at = nearest(water, feet.x, feet.y + h, feet.z);
      if (at) Object.assign(s, { x: at.x, y: at.y, z: at.z, open: !!at.cell.open, falling: false, vx: 0, vy: 0, vz: 0 });
    }
    const away = readingNow();
    const rise = away ? 0 : (keys.has('Space') ? 1 : 0) - (keys.has('KeyC') || keys.has('ControlLeft') || keys.has('ControlRight') ? 1 : 0);
    if (away) [ahead, across] = [0, 0];
    const lap = lapAt(s.x, s.z);
    drive.water.events.push(...swim(water, s, dt, { ahead, across, rise, yaw: feet.yaw, pitch: feet.pitch }, { lap, spent: breath.spent }));
    feet.x = s.x;
    feet.z = s.z;
    feet.y = s.y - h;
    if (s.falling) return;
    if ((ahead > 0 && climbOut(false)) || (ship.haul && climbOut(true))) return;
    ship.haul = false;
    // Up on the feet where they reach the floor with the eye clear of the water.
    if (!s.open || rise < 0 || s.y < water.surface + lap + 0.02 || (ahead > 0 && feet.pitch < -0.35 && s.under)) return;
    const floor = cellsAt(water, s.x, s.z).find(({ cell }) => cell.open)?.cell.floor(s.x, s.z);
    const at = floor === undefined ? null : standAt(ship.room.plan, s.x, s.z, floor);
    if (!at || !stands(water, at.y, 0.06)) return;
    ship.dip = at.y + h - s.y;                      // the eye comes up to its height from where it is
    feet.y = at.y;
    ship.swim = null;
  }

  // The rest of a frame in or by the water: into a swim where it is too deep to stand or the owner
  // goes under, the breath, and what the room and the ear are told.
  function soaked(dt, seconds, from) {
    const told = drive.water;
    const water = waterHere();
    if (ship.dip) ship.dip = Math.abs(ship.dip) < 0.004 ? 0 : ship.dip * Math.exp(-dt * 5);
    if (!water) {
      if (told.how !== 'dry') Object.assign(told, { how: 'dry', under: false, depth: 0 });
    } else if (!ship.swim && !ship.going) {
      const depth = depthAt(water, feet.x, feet.y, feet.z);
      const down = keys.has('KeyC') || keys.has('ControlLeft') || keys.has('ControlRight');
      if (depth > 0 && !ship.air && (!stands(water, feet.y) || (down && depth > 0.85 && !readingNow()))) enter((feet.x - from.x) / Math.max(dt, 1e-3), down ? -1.2 : 0, (feet.z - from.z) / Math.max(dt, 1e-3));
      else if (depth > 0.1 && told.depth <= 0.1 && told.how === 'dry') told.events.push({ kind: 'wade', x: feet.x, z: feet.z });
      if (depth > 0.2 && ship.wasAir && !ship.air) told.events.push({ kind: 'splash', x: feet.x, z: feet.z, speed: 2.2, dive: false });
      told.depth = depth;
    }
    ship.wasAir = !!ship.air;
    const s = ship.swim;
    told.how = s ? (s.falling ? 'fall' : 'swim') : water && told.depth > 0.05 && !ship.going ? 'wade' : 'dry';
    if (told.how === 'dry') told.depth = 0;
    told.under = !!s?.under;
    const h = eyeHeight();
    Object.assign(told, { x: feet.x, y: feet.y + h, z: feet.z, vx: (feet.x - from.x) / Math.max(dt, 1e-3), vy: s ? s.vy : 0, vz: (feet.z - from.z) / Math.max(dt, 1e-3) });
    const said = breathe(breath, dt * told.rate, { under: told.under, paused: readingNow() });
    if (said) {
      told.events.push({ kind: said, x: feet.x, y: told.y, z: feet.z });
      if (said === 'gasp') ring.say(lineFor(breath.times), seconds);
    }
    told.air = airOf(breath, told.under);
    told.spent = breath.spent;
    // A breath let go every few seconds under, and the heart in the last half minute.
    ship.puff = told.under ? (ship.puff ?? 0) + dt : 0;
    if (ship.puff > 4.4) {
      ship.puff = 0;
      told.events.push({ kind: 'puff', x: feet.x, y: told.y, z: feet.z, yaw: feet.yaw });
    }
    const beat = told.air.faint > 0 && told.under ? (ship.beat ?? 0) + dt * (0.95 + 0.55 * told.air.faint) : 0;
    if (Math.floor(beat) > Math.floor(ship.beat ?? 0)) told.events.push({ kind: 'beat', loud: told.air.faint });
    ship.beat = beat;
    const p = beat % 1;
    told.heart = beat ? Math.exp(-((p / 0.09) ** 2)) + 0.6 * Math.exp(-(((p - 0.24) / 0.09) ** 2)) : 0;
    ring.show(told.air, seconds);
    // The view draws in a little under the water, as it does behind a mask of it.
    if (!calm.matches && (told.under || ship.lens > 0)) {
      ship.lens = Math.min(1, Math.max(0, (ship.lens ?? 0) + (told.under ? dt : -dt) * 4));
      if (!grip && !opening && (ship.reveal === undefined || ship.reveal === null)) setFov(FOV - 5 * ship.lens);
    }
    const body = globalThis.document?.body;
    if (body?.dataset) {
      const wetNow = inWater();
      if (wetNow !== (body.dataset.swim === 'yes')) {
        if (wetNow) body.dataset.swim = 'yes';
        else delete body.dataset.swim;
      }
    }
    told.said = told.events.length;
    wet.now = told;
    wet.tick += 1;
  }

  // Out of the ship, or its room no longer about the owner.
  function dried() {
    Object.assign(drive.water, { how: 'dry', under: false, depth: 0, spent: false, events: [], said: 0, air: airOf(createBreath(), false) });
    Object.assign(breath, createBreath());
    ring.away();
    wet.now = null;
    if (globalThis.document?.body?.dataset?.swim) delete document.body.dataset.swim;
  }

  // Put the camera where the feet are: in the room, or outside in the hangar about the box.
  function place(seconds) {
    look.set(feet.pitch, feet.yaw, 0, 'YXZ');
    turn.setFromEuler(look);
    // Taking off throws the room once, and landing once more, gentler.
    if (drive.phase !== ship.phaseWas) {
      if (drive.phase === 'lift') ship.lurch = { at: seconds, size: 1 };
      else if (drive.phase === 'land') ship.lurch = { at: seconds, size: LURCH.land };
      ship.phaseWas = drive.phase;
    }
    const since = ship.lurch ? seconds - ship.lurch.at : Infinity;
    const thrown = since >= 0 && since < LURCH.lasts ? Math.exp(-since * 3) * Math.sin(since * 10) * ship.lurch.size : 0;
    const shake = drive.shake;
    const jolt = shake ? [Math.sin(seconds * 37) * 0.6 + Math.sin(seconds * 23) * 0.4, Math.sin(seconds * 41) * 0.5 + Math.sin(seconds * 17) * 0.5, Math.sin(seconds * 29)] : [0, 0, 0];
    // In the water the head rolls a little with it.
    const rocked = ship.swim && !ship.swim.falling && !calm.matches ? Math.sin(seconds * 0.9) * 0.012 + Math.sin(seconds * 0.53 + 1) * 0.01 : 0;
    const roll = jolt[2] * SHAKE.roll * shake + Math.sin(seconds * Math.PI * 2 * SHAKE.hz) * SHAKE.sway * shake + thrown * LURCH.roll + rocked;
    if (ship.sitting) {
      // Seated: the eye at the seat, the head turned from the way the seat faces.
      const { eye: at, look: ahead } = ship.sitting.seat;
      eye.set(at[0] + jolt[0] * SHAKE.side * shake + thrown * LURCH.side, at[1] + jolt[1] * SHAKE.up * shake - Math.abs(thrown) * LURCH.drop + Math.sin(seconds * 1.1) * 0.006, at[2]);
      camera.position.copy(eye);
      camera.lookAt(aim.set(ahead[0] + eye.x - at[0], ahead[1] + eye.y - at[1], ahead[2] + eye.z - at[2]));
      camera.rotateY(head.yaw);
      camera.rotateX(head.pitch);
      if (roll) camera.rotateZ(roll);
      return;
    }
    eye.set(feet.x + jolt[0] * SHAKE.side * shake + thrown * LURCH.side, feet.y + eyeHeight() + hop() - (ship.dip ?? 0) + jolt[1] * SHAKE.up * shake - Math.abs(thrown) * LURCH.drop, feet.z);
    if (ship.where === 'porch') {
      ship.craft.updateWorldMatrix(true, false);
      camera.position.copy(ship.craft.localToWorld(eye));
      camera.quaternion.copy(ship.craft.getWorldQuaternion(new THREE.Quaternion()).multiply(turn));
    } else {
      camera.position.copy(eye);
      camera.quaternion.copy(turn);
      if (roll) camera.rotateZ(roll);
    }
  }

  // The doors: open when F or a click asks, or when the owner walks up to them facing them;
  // shut again once they are well away. Both pairs, outside and in, move together. Walking up
  // opens them once, as the owner comes near; F then has the last word until they walk off.
  function doorsFollow(dt) {
    const plan = ship.spec.interior.plan;
    const [dx, , dz] = ship.where === 'porch' ? plan.threshold.ship : plan.threshold.room;
    const far = Math.hypot(feet.x - dx, feet.z - dz);
    const toward = ship.where === 'porch' ? Math.cos(feet.yaw - outShip()) : -Math.cos(feet.yaw - outRoom());  // 1 when facing the doors square on
    // The doors stay shut in flight, and in orbit for a ship that keeps its way in shut out there.
    const still = drive.phase === 'docked' || (drive.phase === 'orbit' && !windowed());
    const near = far < (ship.where === 'porch' ? NEAR_PORCH : plan.threshold.near ?? NEAR_DOORS) && toward > 0.45 && still && (ship.where === 'porch' || atDoorway(feet.y));
    if (near && !ship.nearDoors) ship.doorsWanted = 1;
    ship.nearDoors = near;
    if (!still) ship.doorsWanted = 0;
    if (far > (plan.threshold.far ?? FAR_DOORS)) ship.doorsWanted = 0;
    const was = drive.ajar;
    const lock = ship.spec.interior.airlock;
    const occupied = atShutter(feet.x, feet.z, feet.y);
    const motion = ship.doorsWanted || (occupied && !shutterClear()) ? 1 : occupied ? 0 : -1;
    drive.ajar = lock
      ? lock.advance(dt, ship.room.parts, { feet, where: ship.where, still, requested: !!ship.doorsWanted })
      : Math.min(1, Math.max(0, drive.ajar + motion * (dt / (plan.threshold.swing ?? SWING))));
    if (drive.ajar !== was || ship.doorsShown !== drive.ajar) swing();
  }

  function swing() {
    ship.doorsShown = drive.ajar;
    const p = ease(drive.ajar);
    drive.ajarShown = p;
    ship.spec.interior.doors?.(p, ship.parts, ship.room.parts);
    ship.porchPortal.mesh.visible = drive.ajar > 0;
    ship.room.portal.mesh.visible = drive.ajar > 0;
  }

  function sideDoorsFollow() {
    const side = sideRoute();
    if (!side || ship.where !== 'porch' || !outside?.step || drive.phase !== 'docked') {
      ship.nearSide = false;
      return;
    }
    const { out, across } = doorwayOf(side.ship, side.out, feet.x, feet.z);
    const near = out >= 0 && out <= NEAR_PORCH && Math.abs(across) < side.half + 0.55 && Math.cos(feet.yaw - side.out) > 0.45;
    if (near && !ship.nearSide) ship.spec.interior.sideEntry?.(true, ship.room.parts);
    ship.nearSide = near;
  }

  // Just over the sill of a room bigger than its hull the view opens out, as if the room drew
  // back from the eye, and then settles to its usual width while the owner takes it in. The
  // gaze comes level meanwhile, from the doors to the room.
  function reveal(dt) {
    if (ship.reveal === undefined || ship.reveal === null || ship.spec.interior.reveal === false) return;
    const since = drive.t - ship.reveal;
    const looked = ship.looked !== undefined && ship.looked > ship.reveal;  // the owner has turned the head themselves
    if (since < REVEAL.rise + REVEAL.settle * 0.5 && !looked) feet.pitch += ((since < REVEAL.up ? REVEAL.lift : REVEAL.level) - feet.pitch) * Math.min(1, dt * REVEAL.ease);
    const open = since < REVEAL.rise ? smooth(Math.max(0, since) / REVEAL.rise) : 1 - smooth(Math.min(1, (since - REVEAL.rise) / REVEAL.settle));
    setFov(FOV + REVEAL.wider * open);
    if (since >= REVEAL.rise + REVEAL.settle) settle();
  }

  function settle() {
    if (!ship || ship.reveal === undefined || ship.reveal === null) return;
    ship.reveal = null;
    setFov(FOV);
  }

  // Walk. Returns 'out' when the owner has walked out of the ship.
  function stroll(dt, seconds) {
    drive.water.events.splice(0, drive.water.said);   // what the last frame told; a key since then may have added to it
    drive.water.said = 0;
    const lean = inHand() ? GAZE : edge.turn(dt);
    const turning = ((keys.has('KeyQ') || keys.has('ArrowLeft') ? 1 : 0) - (keys.has('KeyE') || keys.has('ArrowRight') ? 1 : 0)) * TURN * dt;
    if (ship.sitting || ship.going || ship.beaming) {
      // Seated, carried or beamed: the head turns and the feet stay where they are.
      if (ship.sitting) {
        head.yaw = Math.min(REACH.yaw, Math.max(-REACH.yaw, head.yaw + lean.yaw + turning));
        head.pitch = Math.min(REACH.pitch, Math.max(-REACH.pitch, head.pitch + lean.pitch));
      } else {
        feet.yaw += lean.yaw + turning;
        feet.pitch = Math.min(REACH.pitch, Math.max(-REACH.pitch, feet.pitch + lean.pitch));
      }
      if (ship.going) carry(seconds);
      if (ship.beaming) beaming();
      // The way in still shuts for flight while the owner sits.
      if (ship.sitting && walkIn()) doorsFollow(dt);
      soaked(dt, seconds, feet);
      place(seconds);
      camera.updateMatrixWorld();
      if (ship.room.plan && ship.where === 'room') frameHere();
      return null;
    }
    feet.yaw += lean.yaw + turning;
    // The head tips further in the water, and comes back to what it does on land over a moment.
    ship.tips = ship.swim ? PITCH_WET : Math.max(REACH.pitch, (ship.tips ?? REACH.pitch) - dt * 1.4);
    const tips = ship.tips;
    feet.pitch = Math.min(tips, Math.max(-tips, feet.pitch + lean.pitch));
    const ahead = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const across = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    const was = { x: feet.x, y: feet.y, z: feet.z };
    // A frame's walk is taken in strides no longer than STRIDE, each as a quick frame would take
    // it: its own pace, its own floor and its own step across a doorway. So a slow frame climbs
    // every stair and goes through every door a quick one does. A stride that passes a doorway is
    // cut just past it (walkThrough in floorplan.js), and the rest of the frame is walked on the
    // far side.
    if (ship.swim) paddle(dt, ahead, across);
    const wading = drive.water.how === 'wade' ? 1 - WADING * Math.min(1, drive.water.depth / 1.1) : 1;   // water about the legs holds them back
    for (let left = !ship.swim && !ship.going && (ahead || across) ? dt : 0, strides = 0; left > 1e-9 && strides < 32; strides += 1) {
      const from = { x: feet.x, y: feet.y, z: feet.z, where: ship.where };
      // In a room grown from its hull the pace comes up from the porch's, in the hull's measure,
      // to the room's own over the first metres in from the doorway.
      const grown = ship.where === 'room' && ship.map && ship.map.scale !== 1 ? stature() : 1;
      const k = grown === 1 ? 1 : (grown - ship.map.scale) / (1 - ship.map.scale);
      const walking = grown === 1 ? WALK : STROLL * ship.map.scale + (WALK - STROLL * ship.map.scale) * k;
      const speed = (ship.where === 'porch' ? STROLL : walking) * wading;
      const part = Math.min(left, STRIDE / speed);
      const pace = (speed * part) / Math.hypot(ahead, across);
      const dx = (-Math.sin(feet.yaw) * ahead + Math.cos(feet.yaw) * across) * pace;
      const dz = (-Math.cos(feet.yaw) * ahead - Math.sin(feet.yaw) * across) * pace;
      if (overEdge(dx, dz, speed)) break;           // off the board's end, or a jump that carries over the water
      if (wading < 1 && ahead > 0 && climbOut(false)) break;
      const step = walkThrough(feet, dx, dz, standing, ship.where === 'room' ? ship.room.plan : null, doorsHere());
      if (!step) break;
      if (ship.air && headMeets(feet, step)) break;  // in the air the feet wait until the head is clear of it
      feet.x = step.x;
      feet.z = step.z;
      feet.y = step.y;
      if (step.zone) ship.zone = step.zone;
      left -= part * (step.cut ?? 1);
      if (walkIn() && !crossSide(from)) cross(from);
      carryAir(from.where);
      if (ship.where === from.where && feet.x === from.x && feet.z === from.z) break;  // turned back at the doorway
    }
    if (walkIn()) {
      doorsFollow(dt);
      sideDoorsFollow();
    }
    if (beamIn()) pads(dt, was);
    if (ship.where === 'room') reveal(dt);
    if (ship.air) fly(dt);
    soaked(dt, seconds, was);
    place(seconds);
    camera.updateMatrixWorld();
    if (ship.room.plan && ship.where === 'room') frameHere();
    if (onFoot()) {
      if (ship.where === 'porch' && Math.hypot(feet.x, feet.z) > ship.spec.interior.plan.porch.away) return 'away';
      return null;
    }
    // Walking up to the door is walking out. The owner must first have come away from it.
    const door = ship.spec.interior.door.at;
    const far = Math.hypot(feet.x - door[0], feet.z - door[2]);
    if (far > DOOR * 2) ship.cameAway = true;
    return ship.cameAway && far < DOOR ? 'out' : null;
  }

  // Stepping across the doorway changes which world the feet are in, and nothing else.
  function crossSide(was) {
    const side = sideRoute();
    if (!side || !doorOpen('side')) return false;
    const inside = ship.where === 'room';
    const map = ship.map;
    const at = inside ? side.room : side.ship;
    const bearing = side.out + (inside ? map.turn : 0);
    const before = doorwayOf(at, bearing, was.x, was.z);
    const after = doorwayOf(at, bearing, feet.x, feet.z);
    const across = side.half * (inside ? map.scale : 1);
    if (Math.abs(after.across) >= across || Math.abs(feet.y - at[1]) > side.storey) return false;
    if (inside && before.out <= 0 && after.out > 0) {
      [feet.x, feet.y, feet.z] = map.toShip([feet.x, feet.y, feet.z]);
      feet.y = side.floor(feet.x, feet.z, sideLevel()) ?? feet.y;
      feet.yaw -= map.turn;
      goOutside();
      settle();
      return true;
    }
    if (!inside && before.out >= 0 && after.out < 0) {
      const [x, y, z] = map.toRoom([feet.x, feet.y, feet.z]);
      const floor = standAt(ship.spec.interior.plan, x, z, y, doorOpen);
      if (!floor) {
        [feet.x, feet.y, feet.z] = [was.x, was.y, was.z];
        return true;
      }
      [feet.x, feet.y, feet.z] = [x, floor.y, z];
      feet.yaw += map.turn;
      goInside();
      return true;
    }
    return false;
  }

  function cross(was) {
    const { threshold } = ship.spec.interior.plan;
    const map = ship.map;
    const put = (at) => {
      [feet.x, feet.y, feet.z] = at;
    };
    if (ship.where === 'porch') {
      const before = doorwayOf(threshold.ship, outShip(), was.x, was.z);
      const after = doorwayOf(threshold.ship, outShip(), feet.x, feet.z);
      if (before.out >= 0 && after.out < 0 && Math.abs(after.across) < walkedHalf(threshold)) {
        // Through the doorway only onto a floor of the room within a step: under a shut ramp the
        // feet are below the room's floor, and there the doorway is a wall.
        const inside = map.toRoom([feet.x, feet.y, feet.z]);
        if ((shutter() && !shutterClear()) || !standAt(ship.spec.interior.plan, inside[0], inside[2], inside[1], drive.ajar > PASS)) {
          put([was.x, was.y, was.z]);
          return null;
        }
        put(inside);
        feet.yaw += map.turn;
        goInside();
        ship.reveal = drive.t;
      }
    } else if (ship.where === 'room' && outside?.step) {
      const before = doorwayOf(threshold.room, outRoom(), was.x, was.z);
      const after = doorwayOf(threshold.room, outRoom(), feet.x, feet.z);
      if (before.out <= 0 && after.out > 0 && Math.abs(after.across) < walkedHalf(threshold) * map.scale && atDoorway(feet.y)) {
        if (shutter() && !shutterClear()) {
          put([was.x, was.y, was.z]);
          return null;
        }
        put(map.toShip([feet.x, feet.y, feet.z]));
        feet.yaw -= map.turn;
        goOutside();
        settle();
      }
    }
    return null;
  }

  // ---- pads, seats, lifts ----

  // Whether the feet stand on a pad: { at, r } in the coordinates of where they are.
  const onPad = (pad) => !!pad && Math.hypot(feet.x - pad.at[0], feet.z - pad.at[2]) < pad.r;
  const padHere = () => ship.spec.interior.plan.pads?.[ship.where === 'porch' ? 'hangar' : 'room'] ?? null;

  // The pads of a ship beamed into: standing still on one works it, once the owner has stepped
  // onto it (arriving on it by the beam does not count until they have stepped off again).
  function pads(dt, was) {
    const pad = padHere();
    if (ship.air) {
      ship.still = 0;                               // a jump on a pad is not standing still on it
      return;
    }
    if (!onPad(pad)) {
      ship.padArmed = true;
      ship.still = 0;
      return;
    }
    const moved = Math.hypot(feet.x - was.x, feet.z - was.z) > 1e-4;
    ship.still = moved ? 0 : (ship.still ?? 0) + dt;
    if (ship.padArmed && drive.phase === 'docked' && ship.still >= STILL) beam();
  }

  // Beam from the pad the owner stands on to the other: the ship's own look plays over both, and
  // the owner is carried across when it says. False when there is nothing to beam to from here.
  function beam() {
    const plan = ship.spec.interior.plan;
    if (!beamIn() || ship.beaming || ship.sitting || !onPad(padHere())) return false;
    // Only docked: in flight or in orbit there is no hangar pad under the ship to beam to.
    if (drive.phase !== 'docked') return false;
    ship.beaming = { start: drive.t, leaving: ship.where === 'room', moved: false };
    ship.air = null;
    ship.still = 0;
    keys.clear();
    hover = null;
    showTip(null);
    mark(null);
    return !!plan;
  }

  // One moment of a beam: the ship's look, the owner carried across at its cut, and done.
  function beaming() {
    const look = ship.spec.interior.beam;
    const seconds = ship.beaming.seconds ?? look.seconds ?? 4;
    const cut = look.cut ?? 0.5;
    const p = Math.min(1, (drive.t - ship.beaming.start) / seconds);
    if (p >= cut && !ship.beaming.moved) {
      ship.beaming.moved = true;
      const { pads: both, porch } = ship.spec.interior.plan;
      const to = ship.beaming.leaving ? both.hangar : both.room;
      feet.x = to.at[0];
      feet.z = to.at[2];
      feet.yaw = to.facing ?? feet.yaw;
      feet.pitch = to.pitch ?? 0;                                       // a pad may set the head's tilt on arrival
      if (ship.beaming.leaving) {
        feet.y = porch.floor(feet.x, feet.z, 0) ?? to.at[1];
        goOutside();
      } else {
        feet.y = placeAt(ship.spec.interior.plan, feet.x, feet.z, to.at[1])?.y ?? to.at[1];
        goInside();
      }
      ship.padArmed = false;
    }
    const shown = look.frame?.(p, { leaving: ship.beaming.leaving, arrived: ship.beaming.moved, parts: ship.parts, room: ship.room.parts, where: ship.where }) ?? {};
    shade.style.background = shown.tint ?? '';
    dark(shown.fade ?? 0);
    if (p === 1) {
      const leaving = ship.beaming.leaving;
      ship.beaming = null;
      look.frame?.(1, { leaving: false, arrived: true, done: true, parts: ship.parts, room: ship.room.parts, where: ship.where });
      shade.style.background = '';
      dark(0);
      // A room pad may carry the owner on at once (pads.room.then: a goBy, often ending in a seat).
      const then = ship.spec.interior.plan.pads?.room?.then;
      if (!leaving && then) goBy(then);
    }
  }

  function sizeSeatCard(compact) {
    const card = document.getElementById?.('cockpit');
    if (!card) return;
    if (compact) {
      card.style.setProperty('--card', 'min(310px, calc(100vw - 48px))');
      card.style.setProperty('max-height', 'min(23vh, 190px)');
    } else {
      card.style.removeProperty('--card');
      card.style.removeProperty('max-height');
    }
  }

  // Sit in a seat of the room: { eye, look, helm }. Esc, or working the seat again, gets up.
  // A seat under a canopy (seat.open) shuts it over the owner as they sit, as getting up opens it:
  // boarded straight into the seat it is shut already, and sitting down again leaves it no other way.
  function sitDown(seat) {
    ship.sitting = { seat, from: { x: feet.x, y: feet.y, z: feet.z, yaw: feet.yaw } };
    ship.air = null;
    if (seat.open && walkIn()) ship.doorsWanted = 0;
    if (seat.fov) setFov(seat.fov);
    if (seat.compactCard) sizeSeatCard(true);
    head.yaw = 0;
    head.pitch = 0;
    keys.clear();
    onSit?.(seat);
  }

  function rise(force = false) {
    if (!ship?.sitting) return false;
    // A seat under a canopy (seat.open): getting up opens it on the berth, and is not done in
    // flight or in orbit, where the doors stay shut.
    if (ship.sitting.seat.open && walkIn() && !force) {
      if (drive.phase !== 'docked') return false;
      ship.doorsWanted = 1;
    }
    const { from } = ship.sitting;
    const { stand, up, fov, compactCard } = ship.sitting.seat;
    ship.sitting = null;
    ship.air = null;
    if (fov) setFov(FOV);
    if (compactCard) sizeSeatCard(false);
    if (stand) {
      feet.x = stand[0];
      feet.z = stand[2];
      feet.y = placeAt(ship.spec.interior.plan, stand[0], stand[2], stand[1])?.y ?? from.y;
    }
    feet.yaw = from.yaw;
    feet.pitch = 0;
    keys.clear();
    onSit?.(null);
    // A seat with `up` (a ladder's foot): getting up on the berth is the climb out.
    if (up && !force && drive.phase === 'docked') goBy(up);
    return true;
  }

  // Be carried somewhere in the room by a lift or a ladder: { at: [x, y, z], facing, seconds,
  // how }. 'dip' goes dark for a moment and moves the owner at the darkest; 'climb' carries them
  // along a straight line at an even pace, the view held.
  function goBy(to) {
    if (ship.going || ship.sitting || ship.beaming) return false;   // a carry never starts mid-beam, which would move the owner under it
    if (to.openDoors && (!outside?.step || drive.phase !== 'docked' || drive.ajar < 1 || !ship.doorsWanted)) return false;
    const plan = ship.spec.interior.plan;
    const at = placeAt(plan, to.at[0], to.at[2], to.at[1], true);
    if (!at) return false;
    ship.going = { sit: to.sit ?? null, done: to.done ?? null, inside: !!to.inside, from: [feet.x, feet.y, feet.z], via: to.from ?? null, lift: feet.pitch, pitch: to.pitch ?? null, tilt: to.tilt ?? 0.6, yaw: feet.yaw, to: [to.at[0], at.y, to.at[2]], facing: to.facing ?? feet.yaw, start: drive.t, seconds: to.seconds ?? GO, how: to.how ?? 'dip', zone: at.zone, moved: false };
    // A climb with `turn` brings the body round to `facing` the shorter way as it goes.
    if (to.turn && to.facing !== undefined) Object.assign(ship.going, { turn: Math.atan2(Math.sin(to.facing - feet.yaw), Math.cos(to.facing - feet.yaw)), turned: 0 });
    ship.air = null;
    ship.swim = null;
    ship.dip = 0;
    keys.clear();
    return true;
  }

  function carry() {
    const go = ship.going;
    const p = Math.min(1, (drive.t - go.start) / go.seconds);
    if (go.how === 'climb') {
      // Straight to `to.at`, or by way of `to.from` (a ladder's head), the time split by length.
      let k = smooth(p);
      let [a, b] = [go.from, go.to];
      if (go.via) {
        const first = Math.hypot(...go.via.map((v, i) => v - go.from[i]));
        const split = first / (first + Math.hypot(...go.to.map((v, i) => v - go.via[i])) || 1);
        [a, b, k] = k < split ? [go.from, go.via, k / split] : [go.via, go.to, (k - split) / (1 - split || 1)];
      }
      feet.x = a[0] + (b[0] - a[0]) * k;
      feet.y = a[1] + (b[1] - a[1]) * k;
      feet.z = a[2] + (b[2] - a[2]) * k;
      // With `to.pitch`, the head comes round to it from `to.tilt` of the way on (the last 40% unless said).
      if (go.pitch !== null) feet.pitch = go.lift + (go.pitch - go.lift) * smooth(Math.max(0, (p - go.tilt) / (1 - go.tilt)));
      // With `to.turn`, the body over the middle of it, a share each frame, so turning meanwhile is kept.
      if (go.turn !== undefined) {
        const turned = smooth(Math.min(1, Math.max(0, (p - 0.2) / 0.6)));
        feet.yaw += go.turn * (turned - go.turned);
        go.turned = turned;
      }
      if (p === 1) {
        if (go.turn === undefined) feet.yaw = go.facing;
        ship.zone = go.zone;
      }
    } else {
      dark(p < 0.5 ? smooth(p * 2) : smooth(2 - p * 2));
      if (p >= 0.5 && !go.moved) {
        go.moved = true;
        if (go.inside && ship.where !== 'room') goInside();   // from the porch: in, while it is dark
        [feet.x, feet.y, feet.z] = go.to;
        feet.yaw = go.facing;
        feet.pitch = 0;
        ship.zone = go.zone;
      }
    }
    if (p === 1) {
      ship.going = null;
      dark(0);
      // A climb with `sit` ends in that seat: a cockpit too low to stand in.
      if (go.sit) sitDown(go.sit);
      go.done?.();
    }
  }

  // The helm's seat, the one the ship is flown from: { eye, look, helm, stand }, or null for a
  // ship flown from anywhere in its room (the TARDIS).
  function helmSeat() {
    if (ship?.room) return ship.room.controls.find(({ control }) => control.act === 'sit' && control.seat?.helm)?.control.seat ?? null;
    return (ship?.spec.interior?.controls ?? []).find((control) => control.act === 'sit' && control.seat?.helm)?.seat ?? null;
  }

  function workSpot() {
    return workAt(ship.spec.interior);
  }

  function goInside() {
    ship.where = 'room';
    ship.inRoom = true;
    ship.hull.visible = false;
    ship.cabin.visible = false;
    const at = placeAt(ship.spec.interior.plan, feet.x, feet.z, feet.y, true);
    ship.zone = at?.zone ?? ship.zone;
    flood(0);
  }

  function goOutside() {
    ship.where = 'porch';
    ship.inRoom = false;
    ship.hull.visible = true;
    ship.cabin.visible = true;
    hover = null;
    showTip(null);
  }

  // ---- the controls ----

  function showTip(control) {
    if (!tip) return;
    tip.hidden = !control;
    if (control) tip.textContent = control.tip?.(ship.room?.parts, drive) || control.label;
  }

  // The control under the cursor, or under the middle of the view while the mouse is captured.
  const markAt = new THREE.Vector3();
  const sphere = new THREE.Sphere();
  const bounds = new THREE.Box3();
  function aimAt() {
    const room = ship.room;
    if (!room.controls.length || ship.where !== 'room' || !steering) return null;
    const locked = document.pointerLockElement === canvas;
    if (!locked && !cursor.in) return null;
    const rect = canvas.getBoundingClientRect();
    point.set(locked ? 0 : ((cursor.x - rect.left) / rect.width) * 2 - 1, locked ? 0 : -((cursor.y - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(point, camera);
    ray.far = HAND;
    const live = room.controls.filter((entry) => entry.object && shown(entry.object));
    let best = null;
    for (const entry of live) {
      const hit = ray.intersectObject(entry.object, true)[0];
      if (hit && (!best || hit.distance < best.distance)) best = { entry, distance: hit.distance };
    }
    if (best) return best.entry;
    // Nothing struck square on: the control whose surrounds the line passes nearest, as small
    // controls are hard to point at exactly. Not one whose surrounds hold the eye, such as the seat
    // being sat in: every line from the eye passes near it, so every blank look would point at it.
    let near = Infinity;
    for (const entry of live) {
      bounds.setFromObject(entry.object).getBoundingSphere(sphere);
      const off = sphere.center.distanceTo(ray.ray.origin);
      if (off > HAND || off < Math.max(0.06, sphere.radius * 1.25)) continue;
      const miss = ray.ray.distanceToPoint(sphere.center) / Math.max(0.06, sphere.radius * 1.25);
      if (miss < 1 && miss < near) {
        near = miss;
        best = { entry };
      }
    }
    return best?.entry ?? null;
  }

  // The finger's line into the room, or null with the cursor off the view.
  function finger() {
    const locked = document.pointerLockElement === canvas;
    if (!locked && !cursor.in) return null;
    const rect = canvas.getBoundingClientRect();
    point.set(locked ? 0 : ((cursor.x - rect.left) / rect.width) * 2 - 1, locked ? 0 : -((cursor.y - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(point, camera);
    ray.far = HAND;
    return ray;
  }

  // A thing has come to the hand or gone from it: the captured mouse is let go to be a fingertip, and
  // taken again after; the view draws in on it and out again.
  function handled(dt) {
    const hand = inHand();
    if (hand !== grip) {
      turning.clear();
      keys.delete('ArrowLeft'); keys.delete('ArrowRight'); keys.delete('ArrowUp'); keys.delete('ArrowDown');
      if (hand && !grip && document.pointerLockElement === canvas) {
        recapture = true;
        const rect = canvas.getBoundingClientRect();
        Object.assign(cursor, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, in: true });
        document.exitPointerLock?.();
      }
      if (!hand && grip) {
        settle();
        opening = true;
        if (recapture) canvas.requestPointerLock?.()?.catch?.(() => {});
        recapture = false;
        if (canvas.style) canvas.style.cursor = '';
      }
      hover = null;
      showTip(null);
      tipped = '';
      grip = hand;
    }
    if (hand) {
      const side = (turning.has('ArrowRight') ? 1 : 0) - (turning.has('ArrowLeft') ? 1 : 0);
      const over = (turning.has('ArrowDown') ? 1 : 0) - (turning.has('ArrowUp') ? 1 : 0);
      if (side || over) hand.turn(side * 2.2 * dt, over * 2.2 * dt);
      setFov(hand.fov);
      const at = finger();
      const said = (at && hand.point(at)) || '';
      if (tip && said !== tipped) {
        tipped = said;
        tip.hidden = !said;
        if (said) tip.textContent = said;
      }
      if (ship.room) ship.room.marker.visible = false;
      opening = false;
    } else if (opening) {
      const wide = ship.sitting?.seat.fov ?? FOV - 5 * (ship.lens ?? 0);
      const next = camera.fov + (wide - camera.fov) * Math.min(1, dt * 9);
      opening = Math.abs(wide - next) > 0.1;
      setFov(opening ? next : wide);
    }
  }

  function mark(entry) {
    const { marker } = ship.room;
    if (!entry) {
      marker.visible = false;
      return;
    }
    // The glow lies over a small control, on the eye's side of it, where nothing the control stands on
    // cuts across it. One as big as a door has none: spread over it, it reads as a haze with an edge.
    bounds.setFromObject(entry.object).getBoundingSphere(sphere);
    if (sphere.radius > GLOWS) {
      marker.visible = false;
      return;
    }
    const far = camera.position.distanceTo(sphere.center);
    const near = Math.min(1, (sphere.radius * 1.2) / Math.max(far, 1e-3), 0.6);
    marker.position.copy(markAt.copy(sphere.center).lerp(camera.position, near));
    marker.scale.setScalar(Math.max(0.25, sphere.radius * 2.6) * (1 - near));
    marker.visible = true;
  }

  // Work a control: it moves, the rotor answers, and whatever it does is done.
  function work(entry) {
    const { control } = entry;
    if (control.phase && control.phase !== drive.phase) return false;
    if (control.act === 'sit') {
      if (ship.sitting) rise();
      else sitDown(control.seat);
    } else if (control.act === 'go' && !goBy(control.to)) {
      return true;
    }
    entry.state.on = !entry.state.on;
    entry.state.count += 1;
    retip = true;
    working.push({ entry, start: drive.t });
    drive.kick = 0;
    onControl?.(control, entry.state);
    return true;
  }

  function animate() {
    for (let i = working.length - 1; i >= 0; i -= 1) {
      const { entry, start } = working[i];
      const p = Math.min(1, (drive.t - start) / (entry.control.seconds ?? 0.9));
      entry.control.move?.(p, ship.room.parts, entry.state);
      if (p === 1) working.splice(i, 1);
    }
    // Once the control has moved, the tip under the cursor says what it holds now.
    if (retip) {
      retip = false;
      if (hover?.control) showTip(hover.control);
    }
  }

  // ---- starting and stopping ----

  // Sit down: the scene is over, or was skipped.
  function sit() {
    mode = 'seated';
    const last = ship.boarding.frame(ship.boarding.seconds, ship.parts);
    show({ ...last, at: ship.seat.eye, look: ship.seat.look, fade: 0, inside: true });
    head.yaw = 0;
    head.pitch = 0;
    if (ship.room) {
      ship.where = 'room';
      feet.pitch = 0;
      feet.x = ship.seat.eye[0];
      feet.z = ship.seat.eye[2];
      feet.y = ship.seat.eye[1] - TALL;
      feet.yaw = Math.atan2(-(ship.seat.look[0] - ship.seat.eye[0]), -(ship.seat.look[2] - ship.seat.eye[2]));
      ship.zone = ship.room.plan ? placeAt(ship.room.plan, feet.x, feet.z, feet.y)?.zone ?? null : null;
    }
    onSeated();
  }

  // On foot before the doors: the glide is over. Or, for a quick visit, straight into an area.
  function stand() {
    mode = 'seated';
    ship.air = null;
    const plan = ship.spec.interior.plan;
    ship.cabin.visible = true;
    ship.hull.visible = true;
    setFov(FOV);
    dark(0);
    flood(1);
    let helm = null;
    if (landing?.helm) {
      landing = null;
      helm = helmSeat();
      const { at, facing } = workSpot();
      feet.x = at[0];
      feet.z = at[2];
      feet.y = placeAt(plan, at[0], at[2], at[1], true)?.y ?? at[1];
      feet.yaw = facing;
      feet.pitch = 0;
      goInside();
    } else if (landing?.area === 'porch') {
      landing = null;
      toPorch();
    } else if (landing) {
      const area = plan.areas.find((entry) => entry.id === landing.area) ?? plan.areas[0];
      const [x, y, z] = landing.at ?? area.spawn.at;
      feet.x = x;
      feet.z = z;
      feet.y = placeAt(plan, x, z, y, true)?.y ?? y;
      feet.yaw = landing.facing ?? area.spawn.facing;
      feet.pitch = landing.at ? 0 : area.spawn.pitch ?? 0;  // a spawn may look up (or down) by its pitch
      landing = null;
      goInside();
    } else {
      stepAboard();
    }
    place(0);
    camera.updateMatrixWorld();
    if (ship.where === 'room') frameHere();
    onSeated();
    if (helm) sitDown(helm);                        // after onSeated, which clears the screen the seat brings up
  }

  // Boarded: inside, with the doors shut behind. A beam shows only its arrival, over in a moment.
  function stepAboard() {
    const plan = ship.spec.interior.plan;
    const { at, facing } = boardingSpot(plan, ship.map);
    const [x, y, z] = at;
    feet.x = x;
    feet.z = z;
    feet.y = placeAt(plan, x, z, y, true)?.y ?? y;
    feet.yaw = facing;
    feet.pitch = plan.pads?.room?.pitch ?? ship.spec.interior.entryPitch ?? 0;
    goInside();
    ship.padArmed = false;
    if (beamIn()) {
      const look = ship.spec.interior.beam;
      const cut = look.cut ?? 0.5;
      const seconds = Math.min(look.seconds ?? 4, ARRIVE / (1 - cut));
      ship.beaming = { start: drive.t - seconds * cut, seconds, leaving: false, moved: true };
    } else {
      ship.reveal = drive.t;
    }
  }

  // On foot outside the doors, for looking at them (`?drop=<ship>:porch`).
  function toPorch() {
    const { porch } = ship.spec.interior.plan;
    ship.where = 'porch';
    const [x, , z] = porch.stand;
    feet.x = x;
    feet.z = z;
    feet.y = porch.floor(x, z, 0) ?? 0;
    ship.padArmed = true;
    feet.yaw = Math.atan2(-(porch.look[0] - x), -(porch.look[2] - z));
    feet.pitch = Math.atan2(porch.look[1] - (feet.y + TALL), Math.hypot(porch.look[0] - x, porch.look[2] - z));
  }

  // Where the owner stands on the deck on getting out of a room or a seat: on the porch's spot
  // before the doors, looking out from them, or at the porch's `exit` if it gives one. A porch
  // that gives `exitLook`, a point of the hull, has them look at that from there whichever way
  // they came (`fixed`): a spot off the bow or astern has no doors to look out from. Null, to
  // be back where they boarded, for a ship with no porch and for a porch up a stand or a ramp:
  // the deck under that is inside the stand or the hull.
  function exitPose() {
    const porch = onFoot() ? ship.spec.interior.plan?.porch : null;
    if (!porch) return null;
    const stand = porch.exit ?? porch.stand;
    if (!porch.exit && (porch.floor(stand[0], stand[2], 0) ?? 0) > ALOFT) return null;
    ship.craft.updateWorldMatrix(true, false);
    const at = ship.craft.localToWorld(new THREE.Vector3(...stand));
    const out = ship.spec.interior.plan.threshold?.out ?? 0;  // a ship beamed into has no doorway
    const way = new THREE.Vector3(Math.sin(out), 0, Math.cos(out)).transformDirection(ship.craft.matrixWorld);
    if (porch.exitLook) return { stand: at, look: ship.craft.localToWorld(new THREE.Vector3(...porch.exitLook)), fixed: true };
    return { stand: at, look: at.clone().addScaledVector(way, 12).setY(at.y + TALL), fixed: false };
  }

  // Put the ship back as it stood: hull on show, moving parts at rest, cockpit gone.
  function restore() {
    if (!ship) return;
    dried();
    if (onFoot()) {
      if (ship.sitting) rise(true);
      if (ship.beaming) ship.spec.interior.beam?.frame?.(1, { leaving: false, arrived: true, done: true, parts: ship.parts, room: ship.room.parts, where: ship.where });
      ship.beaming = null;
      ship.going = null;
      shade.style.background = '';
      drive.ajar = 0;
      if (walkIn()) {
        swing();
        ship.porchPortal.dispose();
        if (ship.sidePortal) {
          ship.spec.interior.sideEntry?.(false, ship.room.parts, ship.parts);
          ship.sidePortal.dispose();
        }
      }
      ship.room.marker.visible = false;
      showTip(null);
      working.length = 0;
    } else {
      ship.boarding.frame(0, ship.parts);
    }
    ship.crew?.dispose();
    ship.hull.visible = true;
    release(ship.cabin);
    lamp.intensity = 0;
    flood(0);
    setFov(FOV);
    dark(0);
    keys.clear();
    ship = null;
    hover = null;
    mode = 'none';
  }

  window.addEventListener('keydown', (event) => {
    if (mode !== 'seated' || busy() || typing(event.target) || event.metaKey || event.altKey) return;
    // Ctrl goes down in the water, and whatever is pressed with it there is still a stroke.
    if (event.ctrlKey && !inWater()) return;
    // What is worn (drive.worn, { back }) comes off with Esc.
    if (event.code === 'Escape' && drive.worn && !inHand()) {
      drive.worn.back();
      event.preventDefault();
      event.stopImmediatePropagation?.();
      return;
    }
    const hand = inHand();
    if (hand && ['Escape', 'Space', 'Enter', 'KeyF', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.code)) {
      if (event.code === 'Escape') hand.back();
      else if (event.code.startsWith('Arrow')) turning.add(event.code);
      else if (!event.repeat) hand.click();
      event.preventDefault();
      event.stopImmediatePropagation?.();             // nor does Esc get up, or out of the ship (voyage.js)
      return;
    }
    if (inWater() && steering && !ship.sitting && !ship.going) {
      const up = event.code === 'Space' && loose(event.target) && !spoken();
      if (up && !ship.swim && !event.repeat && climbOut(true)) {
        event.preventDefault();
        return;
      }
      if ((up && ship.swim) || ['KeyC', 'ControlLeft', 'ControlRight'].includes(event.code)) {
        if (up && !event.repeat) ship.haul = true;
        keys.add(event.code);
        event.preventDefault();
        return;
      }
      if (event.ctrlKey && MOVES.includes(event.code)) event.preventDefault();
    }
    const afoot = (ship.where === 'room' || ship.where === 'porch') && !ship.sitting;
    if (MOVES.includes(event.code) && (afoot || event.code === 'KeyQ' || event.code === 'KeyE')) keys.add(event.code);
    // Space jumps on foot; otherwise it is left alone, for a button that has the keyboard or the
    // skip of a flight (voyage.js).
    if (event.code === 'Space' && afoot && jump(event)) event.preventDefault();
    // F works the control pointed at, and otherwise opens or shuts the doors when near them, or
    // works the pad the owner stands on.
    if (event.code === 'KeyF' && (afoot || ship.sitting) && onFoot() && steering && !event.repeat) {
      if (hover) work(hover);
      else if (beamIn()) beam();
      else if (walkIn() && ship.nearSide) ship.spec.interior.sideEntry?.(sideLevel() < 0.5, ship.room.parts);
      else if (walkIn()) ship.doorsWanted = ship.doorsWanted ? 0 : 1;
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    turning.delete(event.code);
  });
  window.addEventListener('blur', () => {
    keys.clear();
    turning.clear();
  });
  // Letting go of the captured mouse to pick a thing up is not the press of Esc that voyage.js takes it for.
  document.addEventListener('pointerlockchange', (event) => {
    if (document.pointerLockElement === canvas) return;
    if (recapture) event.stopImmediatePropagation?.();
    // With the mouse captured the browser keeps Esc to itself, and this is that press.
    else if (drive.worn && document.hasFocus?.()) {
      drive.worn.back();
      event.stopImmediatePropagation?.();
    }
  });
  canvas.addEventListener('mousedown', () => {
    pulled = 0;
    dragging = mode === 'seated';
  });
  window.addEventListener('mouseup', () => {
    dragging = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    cursor.x = event.clientX;
    cursor.y = event.clientY;
    cursor.in = true;
  });
  canvas.addEventListener('mouseleave', () => {
    cursor.in = false;
  });
  document.addEventListener('mousemove', (event) => {
    if (mode !== 'seated' || !steering || (document.pointerLockElement !== canvas && !dragging)) return;
    if (inHand()) {
      pulled += Math.abs(event.movementX) + Math.abs(event.movementY);
      if (dragging) inHand().turn(event.movementX * 0.008, event.movementY * 0.008);
      return;
    }
    const afoot = (ship.inRoom || ship.where === 'porch') && !ship.sitting;
    if (afoot) ship.looked = drive.t;
    const view = afoot ? feet : head;
    view.yaw -= event.movementX * 0.0022;
    const tips = afoot ? ship.tips ?? REACH.pitch : REACH.pitch;
    view.pitch = Math.min(tips, Math.max(-tips, view.pitch - event.movementY * 0.0022));
    if (!afoot) head.yaw = Math.min(REACH.yaw, Math.max(-REACH.yaw, head.yaw));
  });

  return {
    drive,
    // Build a ship's room ahead of boarding it. Its scene the first time, else null. Its crew's way (their
    // spots, the room's solid, their poses) is begun with it (people/aboard.js prepareAboard), a share a
    // frame from here on (tick).
    ready(key) {
      const craft = sorties.craft(key)?.craft;
      const spec = craft?.userData.spec;
      if (!spec?.interior || rooms.has(spec.id)) return null;
      const room = roomOf(spec, craft.userData.paint);
      asEntered(room, spec);
      if (room.plan) ahead.set(spec.id, prepareAboard({ scene: room.scene, zones: room.zones, plan: room.plan, ship: spec.id, keep: keepOf(room) }));
      return room.scene;
    },
    // Board a docked ship. False when it cannot be boarded just now. `area` drops the owner
    // straight into that area of a ship with a floor plan, at its spawn or at `at` facing `facing`.
    enter(key, area = null, at = null, facing = null) {
      const found = sorties.craft(key);
      if ((mode !== 'none' && !(mode === 'leaving' && !ship)) || !found) return false;
      const { craft } = found;
      const { spec, hull, parts, paint } = craft.userData;
      const size = sizeOf(craft, hull);
      const seat = spec.seat ?? stockSeat(size);
      const cabin = new THREE.Group();
      craft.add(cabin);
      const build = spec.cockpit ?? ((g, m) => stockCockpit(g, m, seat));
      const fittings = build(cabin, paint, parts) ?? {};
      const fresh = !!spec.interior && !rooms.has(spec.id);
      const room = spec.interior ? roomOf(spec, paint) : null;
      if (fresh && !area) asEntered(room, spec);
      const plan = spec.interior?.plan ?? null;
      const map = plan && (plan.threshold || plan.hull) ? hullMap(plan) : null;
      ship = { key, craft, spec, hull, parts, paint, seat, cabin, fittings, room, map, boarding: spec.boarding ?? stockBoarding(size, seat), inRoom: false, where: 'seat', zone: null, doorsWanted: 0, nearDoors: false, doorsShown: -1, sitting: null, going: null, beaming: null, padArmed: true, still: 0 };
      // The ship's own crew about its rooms while the owner is aboard (people/aboard.js), kept off its controls.
      if (room?.plan) {
        camera.layers.enable(PEOPLE);
        const keep = keepOf(room);
        // through the fade and at the seat the crew's way goes on being made ready (tick); afoot, the crew does it
        if (!ahead.has(spec.id)) ahead.set(spec.id, prepareAboard({ scene: room.scene, zones: room.zones, plan: room.plan, ship: spec.id, keep }));
        ship.crew = createAboard({ scene: room.scene, zones: room.zones, plan: room.plan, ship: spec.id, keep });
        if (globalThis.herdrWorld) globalThis.herdrWorld.aboard = ship.crew;   // for probes, as herdrWorld is
      }
      if (map) {
        // The room's coordinates from the hull's, and back.
        ship.roomFromShip = new THREE.Matrix4().makeTranslation(...map.room).multiply(new THREE.Matrix4().makeScale(map.scale, map.scale, map.scale)).multiply(new THREE.Matrix4().makeRotationY(map.turn)).multiply(new THREE.Matrix4().makeTranslation(-map.ship[0], -map.ship[1], -map.ship[2]));
        ship.shipFromRoom = ship.roomFromShip.clone().invert();
      }
      outside = { scene, craft, step: true, depth: null, kind: 'hangar' };
      drive.outside = 'hangar';
      drive.phase = 'docked';
      lamp.position.copy(craft.localToWorld(new THREE.Vector3(...seat.eye).add(new THREE.Vector3(0, 0.55, -0.35))));
      floods.forEach((light, i) => {
        light.position.copy(craft.localToWorld(new THREE.Vector3((i ? 1 : -1) * (Math.max(-size.min[0], size.max[0]) + 9), size.max[1] + 8, size.max[2] + 7)));
      });
      if (onFoot()) {
        if (walkIn()) {
          // The doorway, both sides: outside it shows the room, inside it shows outside. It faces
          // the way out, `out`, in the hull's coordinates, and that turned by `turn` in the room's.
          const { threshold } = plan;
          const { porch: shell } = plan;
          const out = outShip();
          const hollow = threshold.hollow ?? { wide: 2 * (shell.body.half[0] - SHELL), high: threshold.high + LINTEL, deep: threshold.ship[2] + shell.body.half[1] - SHELL - 0.04 };
          ship.porchPortal = createPortal(threshold.half * 2, threshold.high, hollow);
          ship.porchPortal.mesh.position.set(threshold.ship[0] - 0.04 * Math.sin(out), threshold.ship[1], threshold.ship[2] - 0.04 * Math.cos(out));
          ship.porchPortal.mesh.rotation.y = out;
          cabin.add(ship.porchPortal.mesh);
          if (plan.sideEntry) {
            const side = plan.sideEntry;
            ship.sidePortal = createPortal(side.half * 2, side.high, side.hollow);
            ship.sidePortal.mesh.position.set(side.ship[0] - 0.035 * Math.sin(side.out), side.ship[1], side.ship[2] - 0.035 * Math.cos(side.out));
            ship.sidePortal.mesh.rotation.y = side.out;
            ship.sidePortal.mesh.visible = false;
            cabin.add(ship.sidePortal.mesh);
          }
          if (!room.portal) {
            const picture = ship.spec.interior.flight?.dockedPicture;
            room.portal = roomDoorway(threshold, map, picture);
            const portalZone = room.zones.get(picture?.portalZone);
            (portalZone ?? room.scene).add(room.portal.mesh);
          }
          drive.ajar = 0;
          swing();
        } else {
          drive.ajar = 0;
        }
        landing = area === 'helm' ? { helm: true } : area ? { area, at, facing } : null;
      } else {
        ship.boarding.frame(0, parts);
      }
      // No walk up and no scene: a short dip to dark and the owner is aboard.
      ship.approach = area ? 0 : BOARD;
      ship.fade = area ? 0 : BOARD;
      mode = 'approach';
      t = 0;
      held = null;
      steering = true;
      return true;
    },
    // Stand still at one moment of the boarding scene, in seconds, so it can be looked at.
    // Nothing moves on until skip() or leave(). A ship walked into has no scene.
    hold(seconds) {
      if (mode === 'none' || !ship || onFoot()) return;
      mode = 'scene';
      held = Math.min(ship.boarding.seconds, Math.max(0, seconds));
    },
    // Cut the scene short and sit down.
    skip() {
      held = null;
      if (onFoot()) {
        if (mode === 'approach') stand();
      } else if (mode === 'approach' || mode === 'scene') {
        sit();
      }
    },
    // Get out. On the porch the owner is already out on the deck: the view is handed straight
    // back, where it is and facing as it does. From a room or a seat, a moment's dark and they
    // stand outside the doors, facing out (exitPose); a ship with no porch puts them back where
    // they stood before boarding.
    leave() {
      if (mode !== 'seated' && held === null) return;
      held = null;
      if (mode === 'seated' && onFoot() && ship.where === 'porch' && !ship.sitting && !ship.beaming) {
        restore();
        onLeft('walked');
        return;
      }
      mode = 'leaving';
      t = 0;
    },
    // The ship is about to fly: put it back as it stood. The owner stays aboard in name only.
    // From a room, the view is first brought back out to the berth, where the ship is.
    stow() {
      if (ship?.inRoom && !onFoot()) put(ship.boarding.frame(0, ship.parts), false);
      restore();
    },
    // Not once the owner has been handed back to the deck, while the dark of leaving clears.
    active: () => mode !== 'none' && !!ship,
    seated: () => mode === 'seated',
    // True while the owner is on foot inside a ship's room rather than in a seat.
    afoot: () => mode === 'seated' && !!ship?.inRoom,
    // Where the owner is: 'seat', 'porch' (on foot before the doors), 'room', or null.
    where: () => (mode === 'seated' ? ship.where : null),
    // The room being walked in, to be drawn in place of the hangar, or nothing.
    scene: () => (ship?.inRoom ? ship.room.scene : null),
    // The boarded ship's room, whether the owner is in it yet or still on its porch or in its seat.
    roomScene: () => ship?.room?.scene ?? null,
    // The crew now in the boarded ship's rooms, each by the digest of its figure's file (people/aboard.js digests).
    aboard: () => ship?.crew?.digests() ?? [],
    // What the boarded ship's room shows of the world outside, through its windows or its open
    // doorway, to be compiled ahead: { scene, hull }, the hull being the one put out of sight
    // while it is drawn (null where the ship keeps it on show), or null for a room that shows none.
    outsideView() {
      if (!ship?.room || !outside?.scene || (!ship.room.windows && !walkIn())) return null;
      const kept = ship.spec.interior.flight?.hull || ship.spec.interior.hullInView || ship.spec.interior.keepHull;
      return { scene: outside.scene, hull: kept ? null : outside.craft?.userData?.hull ?? null };
    },
    // What lies outside the doors now: { scene, craft, step, depth, kind }.
    // Nothing puts it back to the hangar the ship stands in.
    setOutside(next) {
      outside = next ? { step: false, depth: null, ...next } : { scene, craft: ship.craft, step: true, depth: null, kind: 'hangar' };
      drive.outside = outside.kind ?? 'hangar';
    },
    // While the view is out at the berth watching the box come or go, the box and its berth
    // lights are on show, though the owner is still in the room.
    peek(on) {
      if (!ship || !onFoot()) return;
      ship.hull.visible = on || !ship.inRoom;
      flood(ship.hull.visible ? 1 : 0);
    },
    // Whether this file places the camera. voyage.js takes it while it shows the flight.
    steer(on) {
      if (!on) drive.hand?.back();
      steering = on;
      if (!on) {
        handled(0);
        if (opening) setFov(ship?.sitting?.seat.fov ?? FOV);
        opening = false;
        settle();
        keys.clear();
        if (ship) ship.air = null;
        hover = null;
        showTip(null);
        if (ship?.room) ship.room.marker.visible = false;
      }
    },
    // Put the owner on foot in a room with a floor plan: at an area's spawn, by its id, looking up
    // by the spawn's pitch if it has one, or at a point [x, y, z] with y the floor, level, facing
    // `facing` (0 looks toward -z). For looking at a room.
    goTo(where, facing = null) {
      if (mode !== 'seated' || !ship?.room?.plan) return false;
      const plan = ship.room.plan;
      const area = typeof where === 'string' ? plan.areas.find((entry) => entry.id === where) : null;
      const [x, y, z] = area ? area.spawn.at : where;
      let at = placeAt(plan, x, z, y, true);
      const water = plan.areas.find((entry) => entry.water);
      // In deep water, with no floor to stand on there: afloat or under, the eye at its height over y.
      const deep = water && cellsAt(water.water, x, z).length && (!at || at.y > y + 1) ? nearest(water.water, x, y + TALL, z) : null;
      if (deep) at = { y: deep.y - TALL, zone: water.zone ?? water.id };
      if (!at) return false;
      if (ship.where !== 'room') goInside();
      ship.air = null;
      ship.dip = 0;
      ship.swim = deep ? createSwimmer({ x, y: deep.y, z }) : null;
      if (deep) ship.swim.open = !!deep.cell.open;
      feet.x = x;
      feet.z = z;
      feet.y = at.y;
      feet.yaw = facing ?? area?.spawn.facing ?? feet.yaw;
      feet.pitch = area?.spawn.pitch ?? 0;          // a spawn may look up (or down) by its pitch
      if (area?.spawn.pitch !== undefined) ship.looked = drive.t + 1e-6;  // and a reveal begun by now does not pull it level
      ship.zone = at.zone;
      hover = null;
      showTip(null);
      return true;
    },
    // Go to the helm from wherever aboard the owner is, and sit at it: a dip to dark and they
    // are there. A ship with no helm is gone to where its room starts. `done` is called on
    // arrival. True when the owner is on the way.
    toHelm(done = null) {
      if (mode !== 'seated' || !steering || !ship?.spec.interior?.plan || ship.going || ship.beaming) return false;
      const seat = helmSeat();
      if (seat && ship.sitting?.seat === seat) return false;
      if (ship.sitting) rise(true);                 // up from another seat, without its ladder or canopy
      const { at, facing } = workSpot();
      return goBy({ at, facing, sit: seat, how: 'dip', seconds: HELM, inside: true, done });
    },
    // Whether the owner is on the way somewhere in the room, carried by a lift, a ladder or toHelm.
    carried: () => !!ship?.going,
    // How far a jump has the eye over standing height; 0 on the floor.
    hop: () => (mode === 'seated' ? hop() : 0),
    // Whether a beam is under way, to the room or back to the hangar.
    beaming: () => !!ship?.beaming,
    // Whether the owner is on the way out of the ship.
    leaving: () => mode === 'leaving',
    // Work a control by its id, as a click on it would.
    press(id) {
      const entry = ship?.room?.controls.find((item) => item.control.id === id);
      if (!entry || mode !== 'seated') return false;
      return work(entry);
    },
    // A click on the view: works the control pointed at. True when it did.
    click() {
      if (mode !== 'seated' || !steering || !ship) return false;
      if (inHand()) {
        if (pulled < PULLED) inHand().click();        // a drag turned it
        return true;
      }
      if (ship.where === 'room' && hover) {
        return work(hover);
      }
      if (ship.where === 'porch' && walkIn()) {
        ship.doorsWanted = 1;
        return true;
      }
      if (ship.where === 'porch' && beamIn()) return beam();
      return false;
    },
    // Seated in a room: { eye, look, helm, stand } of the seat, or null.
    sitting: () => (mode === 'seated' && ship?.sitting ? ship.sitting.seat : null),
    // Get up from a seat in a room. False when the owner is not sitting.
    rise: () => (mode === 'seated' ? rise() : false),
    // Beam from the pad the owner stands on. False when they are not on a pad, a beam is under
    // way, or there is nothing to beam to (in orbit).
    beam: () => (mode === 'seated' && steering ? beam() : false),
    // Open or shut the doors.
    doors(open) {
      if (ship && walkIn()) ship.doorsWanted = open ? 1 : 0;
    },
    // Whether everything that opens with the doors is shut: the doors, the canopy, the ramp, the
    // ladder. A ship beamed into has none.
    shut: () => !ship || !walkIn() || drive.ajar <= 0,
    // Whether this ship keeps the owner in the room while it flies, the world outside seen
    // through its windows and on its screens.
    windowed: () => !!ship && windowed(),
    // Draw what is seen through the open doors, before the frame itself is drawn.
    prerender(renderer) {
      drive.renderer = renderer;                    // for what a room makes ready ahead of its being seen
      if (!ship || !onFoot() || mode !== 'seated' || !steering) return;
      const room = ship.room;
      const settled = drive.phase === 'docked' && outside?.kind === 'hangar' && (drive.ajar <= 0 || drive.ajar >= 1);
      // What the windows and screens of the room show, wherever the ship is.
      if (ship.where === 'room' && room.windows && outside) {
        const screen = ship.spec.interior.flight?.screen ?? null;
        // A ship that asks for it (interior.hullInView) has its own hull drawn in what its windows show.
        const hull = ship.spec.interior.hullInView ? outside.craft?.userData?.hull : null;
        const hullShown = hull?.visible;
        const cover = hull && outside.craft.userData.parts?.windowCover;
        const coverShown = cover?.visible;
        const restore = ship.spec.interior.prepareWindows?.(outside, drive);
        // A ship the owner rides through the hall (interior.flight.ride) is seen from level: what
        // its windows show turns with it about the upright only, never tipped as it flies.
        const kept = ship.spec.interior.flight?.ride && outside.kind === 'hangar' && outside.craft ? levelled(outside.craft) : null;
        try {
          if (hull) hull.visible = true;
          if (cover) cover.visible = false;
          room.windows.render(renderer, camera, outside, ship.shipFromRoom ?? new THREE.Matrix4(), (outside.kind === 'orbit' && screen?.orbit) || screen, !!ship.spec.interior.flight?.hull || !!hull, settled);
        } finally {
          if (cover) cover.visible = coverShown;
          if (hull) hull.visible = hullShown;
          restore?.();
          if (kept) {
            outside.craft.quaternion.copy(kept.quaternion);
            outside.craft.scale.copy(kept.scale);
            outside.craft.updateMatrixWorld(true);
          }
        }
      }
      if (!walkIn()) return;
      const { threshold } = ship.spec.interior.plan;
      const into = outRoom();
      if (ship.where === 'porch') {
        const side = sideRoute();
        const sidePortal = ship.sidePortal;
        if (sidePortal) sidePortal.mesh.visible = sideLevel() > 0 && sidePortal.seen(camera);
        const showStern = drive.ajar > 0 && ship.porchPortal.seen(camera);
        if (!showStern && !sidePortal?.mesh.visible) return;
        ship.craft.updateWorldMatrix(true, false);
        const toRoom = ship.roomFromShip.clone().multiply(ship.craft.matrixWorld.clone().invert());
        const view = new THREE.PerspectiveCamera(camera.fov, camera.aspect);
        view.matrixWorld.multiplyMatrices(toRoom, camera.matrixWorld);
        view.matrixWorldInverse.copy(view.matrixWorld).invert();
        view.projectionMatrix.copy(camera.projectionMatrix);
        if (sidePortal?.mesh.visible) {
          const bearing = side.out + ship.map.turn;
          const way = new THREE.Vector3(-Math.sin(bearing), 0, -Math.cos(bearing));
          const at = new THREE.Vector3(...(side.sight ?? side.room));
          const inside = at.clone().addScaledVector(way, 0.5);
          const zone = placeAt(room.plan, inside.x, inside.z, inside.y, true)?.zone ?? null;
          const sternShown = room.portal.mesh.visible;
          room.portal.mesh.visible = false;
          frame(room, zone, view);
          sidePortal.mesh.visible = sidePortal.render(renderer, room.scene, camera, toRoom, { at, into: way });
          room.portal.mesh.visible = sternShown;
        }
        if (!showStern) return;
        const doorZone = placeAt(room.plan, threshold.room[0] - 0.5 * Math.sin(into), threshold.room[2] - 0.5 * Math.cos(into), threshold.room[1], true)?.zone ?? null;
        // A hull that is all glass (interior.glass) shows the room's windows live through the
        // doorway too, so the doorway does not stand out against what lies round it.
        if (ship.spec.interior.glass && room.windows && outside) {
          ship.porchPortal.mesh.visible = false;
          room.windows.render(renderer, view, outside, ship.shipFromRoom ?? new THREE.Matrix4(), null, true);
          ship.porchPortal.mesh.visible = true;
        }
        frame(room, doorZone, view);
        room.portal.mesh.visible = false;
        const drawn = ship.porchPortal.render(renderer, room.scene, camera, toRoom, { at: new THREE.Vector3(...threshold.room), into: new THREE.Vector3(-Math.sin(into), 0, -Math.cos(into)) });
        room.portal.mesh.visible = true;
        // From behind the doorway there is no picture for its box, which a closed hull hides
        // and an open cockpit does not; it is left out there, except with the eye inside it.
        const eyeAt = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
        ship.porchPortal.mesh.visible = drawn || new THREE.Box3().setFromObject(ship.porchPortal.mesh).containsPoint(eyeAt);
      } else if (drive.ajar > 0 && ship.where === 'room' && outside) {
        if (room.portal.mesh.parent?.visible === false || !room.portal.seen(camera)) return;
        outside.craft.updateWorldMatrix(true, false);
        const toOut = outside.craft.matrixWorld.clone().multiply(ship.shipFromRoom);
        const sill = outside.craft.localToWorld(new THREE.Vector3(...threshold.ship));
        const out = outShip();
        const way = new THREE.Vector3(Math.sin(out), 0, Math.cos(out)).transformDirection(outside.craft.matrixWorld);
        const portalShown = ship.porchPortal.mesh.visible;
        ship.porchPortal.mesh.visible = false;
        if (ship.sidePortal) ship.sidePortal.mesh.visible = false;
        // The hull itself is not seen from inside its own doorway, unless the ship keeps it on
        // show: the eye stands within it.
        const hullShown = outside.craft.userData.hull?.visible;
        if (outside.craft.userData.hull && !ship.spec.interior.keepHull) outside.craft.userData.hull.visible = false;
        if (outside.craft.userData.hull && ship.spec.interior.hullInView) outside.craft.userData.hull.visible = true;
        room.portal.render(renderer, outside.scene, camera, toOut, { at: sill, into: way }, outside.depth?.near ?? 0.1, outside.depth?.far ?? 4000, settled);
        ship.porchPortal.mesh.visible = portalShown;
        if (outside.craft.userData.hull) outside.craft.userData.hull.visible = hullShown;
        camera.updateMatrixWorld();
        frameHere();
      }
    },
    tick(dt, seconds) {
      // A crew's way made ready ahead, a share a frame, one ship at a time and the boarded one first. Afoot
      // aboard, the crew works its own, so nothing here does.
      if (ahead.size && !(ship?.crew && (ship.inRoom || ship.where === 'porch'))) {
        const id = ship && ahead.has(ship.spec.id) ? ship.spec.id : [...ahead.keys()].at(-1);
        if (ahead.get(id).tick(dt)) ahead.delete(id);
      }
      if (mode === 'none') return;
      t += dt;
      drive.t = seconds;
      drive.kick += dt;
      if (!(hourAt === Math.floor(seconds))) {
        const now = new Date();
        hourAt = Math.floor(seconds);
        drive.hour = now.getHours() + now.getMinutes() / 60;   // the owner's own hour, for what in a room keeps time
        drive.month = now.getMonth() + 1;                      // and the date, for what keeps the year
        drive.day = now.getDate();
      }
      if (mode === 'approach') {
        dark(Math.min(1, t / Math.max(1e-6, ship.approach)));
        if (t >= ship.approach) {
          t = 0;
          if (onFoot()) stand();
          else sit();
          if (ship?.fade > 0 && !ship.beaming) dark(1);
        }
      } else if (mode === 'scene') {
        if (held !== null) t = held;
        show(ship.boarding.frame(Math.min(t, ship.boarding.seconds), ship.parts));
        if (held === null && t >= ship.boarding.seconds) sit();
      } else if (mode === 'seated') {
        if (ship.fade > 0 && !ship.beaming) {
          ship.fade = Math.max(0, ship.fade - dt);
          dark(ship.fade / BOARD);
        }
        if (ship.inRoom || ship.where === 'porch') {
          if (!steering) {
            camera.updateMatrixWorld();
            if (ship.room.plan && ship.where === 'room') frameHere();
          } else {
            const gone = stroll(dt, seconds);
            if (gone === 'out') {
              mode = 'leaving';
              t = 0;
            } else if (gone === 'away') {
              restore();
              onLeft('walked');
              return;
            }
            if (ship.where === 'room') {
              handled(dt);
              drive.finger = grip ? null : finger();
              const next = grip ? null : aimAt();
              if (next !== hover || (next?.control.phase && ship.tipPhase !== drive.phase)) {
                hover = next;
                ship.tipPhase = drive.phase;
                showTip(hover?.control ?? null);
              }
              if (!grip) mark(hover);
              // A small thing's line may change under the cursor as it is worked.
              if (hover?.control.kind === 'find') {
                const said = hover.control.tip?.(ship.room.parts, drive) || hover.control.label;
                if (tip && tip.textContent !== said) tip.textContent = said;
              }
            }
          }
          if (ship.room.controls.length) animate();
          drive.zone = ship.zone;
          ship.crew?.tick(dt, seconds, ship.where === 'room' ? { x: feet.x, z: feet.z, zone: ship.zone } : null);
        } else {
          const lean = edge.turn(dt);
          head.yaw = Math.min(REACH.yaw, Math.max(-REACH.yaw, head.yaw + lean.yaw + ((keys.has('KeyQ') ? 1 : 0) - (keys.has('KeyE') ? 1 : 0)) * TURN * dt));
          head.pitch = Math.min(REACH.pitch, Math.max(-REACH.pitch, head.pitch + lean.pitch));
          put({ at: ship.seat.eye, look: ship.seat.look }, false);
          camera.rotateY(head.yaw);
          camera.rotateX(head.pitch);
          camera.position.y += Math.sin(seconds * 1.1) * 0.006;
        }
      } else if (mode === 'leaving') {
        const p = Math.min(1, t / LEAVE);
        dark(p < 0.5 ? p * 2 : 2 - p * 2);
        if (p >= 0.5 && ship) {
          const out = exitPose();
          restore();
          dark(2 - p * 2);                          // restore() clears the dark: not for this frame
          mode = 'leaving';
          onLeft('left', out);
        }
        if (p === 1) {
          dark(0);
          mode = 'none';
        }
      }
      drive.seated = !!ship?.sitting;
      drive.where = ship?.where ?? null;
      if (ship) {
        const outsideParts = outside?.kind === 'orbit' ? outside.craft?.userData.parts : undefined;
        ship.spec.idle?.(seconds, ship.parts, ship.fittings, ship.room?.parts, drive, outsideParts);
        const exterior = outside?.craft?.userData.parts;
        if (exterior && exterior !== ship.parts) ship.spec.interior?.flight?.mirror?.(exterior, ship.room?.parts);
      }
      if (outside?.kind === 'orbit' && outside.craft) {
        ship?.spec.interior?.flight?.orbitPose?.(outside.craft.userData.parts, drive, seconds);
      }
    },
    // What the cabin is doing, for a check from outside.
    report: () => ({
      mode, ship: ship?.spec.id ?? null, t: Number(t.toFixed(2)), inRoom: !!ship?.inRoom,
      where: mode === 'seated' ? ship?.where ?? null : null,
      zone: ship?.zone ?? null,
      sitting: ship?.sitting ? (ship.room?.controls.find((entry) => entry.control.seat === ship.sitting.seat)?.control.id ?? true) : null,
      beaming: ship?.beaming ? (ship.beaming.leaving ? 'out' : 'in') : null,
      going: !!ship?.going,
      feet: ship ? [feet.x, feet.y, feet.z].map((v) => Number(v.toFixed(2))) : null,
      ajar: Number(drive.ajar.toFixed(2)),
      drawn: ship?.room?.zones.size ? [...ship.room.zones].filter(([, group]) => group.visible).map(([id]) => id) : null,
      pointing: hover?.control.id ?? null,
      outside: drive.outside,
    }),
  };
}
