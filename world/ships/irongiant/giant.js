// The carry and the flight: his open hand and his shoulder, the two places the owner stands on
// him, and how he moves them between. Nobody goes inside the Iron Giant; the "room" is the world
// round him seen through one window sphere (kit.js, sky), the Giant himself included: all that is
// seen of him is the hull, his round rivet heads and all. The room holds only what is pointed at
// on him, undrawn, riding his joints: his fingertips and thumb, the plates on his shoulder to hold
// on by, his ear, his face, the S on his chest and his hanging hand.
//
// He carries the owner in his right hand and seats them on his right shoulder (plan.js, RIDE).
// He is posed by pose.js alone. This file only works out what he is doing (idle keeps `state`,
// which irongiant.js hands to pose, for every Giant drawn and the burn's too, so all are one
// pose) and keeps the things pointed at on his joints (follow).
//
//   On the deck: the owner near his fingertips, he kneels and lays his hand open; they walk up his
//   fingers into the palm. Standing still there, or F, the fingers close round them (the beam,
//   which moves them nowhere). The thumb lifts them: his hand rises in step with the climb,
//   holding the palm under their feet, his hips rising from the kneel, until the palm is level
//   beside his head; they step across onto his shoulder and the hand drops to hang at his side.
//   The shoulder is the seat. Pointing at his face asks him to fly; at his ear, to fly home; at
//   the scrap S on his chest, he looks down at it, taps his chest beside it and holds his other
//   hand open toward it, saying nothing. His hanging hand takes them down again, and he kneels to
//   set them on the deck.
import { THREE } from '../../../storyboard/rig.js';
import { HAND, SHOULDER_AREA, PAD, RAISED, SPOT, SEAT, SEAT_YAW, SH_Y, PALM_Y, TIP, TIMING, FINGERS, THUMB, SKULL, S_MARK, HIP, WAIST, HOLD, HOLD_SIZE, RIDE, SIDE } from './plan.js';
import { sky, clamp, ease, aimAt, aim } from './kit.js';
import { joints, jointAt, frameOf, inShip, pose, palmTop } from './hull.js';

export const AREAS = [HAND, SHOULDER_AREA];
export const DOORWAYS = [];

// Seated, the owner looks ahead past his jaw, turned toward his head enough that his right eye's
// glow is at the left edge of the view, and a little down into the bay (plan.js, SEAT).
const LOOK = SEAT.look;
const TIPS = [PAD[0], TIP.z];                       // the fingertips on the deck, for how near the owner is
const HELD = new THREE.Matrix4();

// Where his joints fall with his hand on the deck, and standing with his hands hanging, for placing
// the close-ups before he is first posed.
const ON_DECK = joints();
pose(ON_DECK, { kneel: 1, palm: { at: PAD, w: 1 } });
const STOOD = joints();
// The middle of the scrap S on the front of his chest, and his hanging right palm, standing.
const S_AT = inShip(STOOD.waist, STOOD.root, [S_MARK.at[0], S_MARK.at[1] - HIP - WAIST, S_MARK.at[2]]);
const HUNG = palmTop(STOOD, RIDE);

// A group that rides a joint of his, by the joint's path (hull.js, jointAt).
function rider(parent, path, list, rig) {
  const group = new THREE.Group();
  group.userData.rides = path;
  frameOf(jointAt(rig, path), rig.root, HELD).decompose(group.position, group.quaternion, group.scale);
  parent.add(group);
  list.push(group);
  return group;
}
// What is pointed at on his right hand: the ends of his fingers, to step down by, and his thumb, to
// hold on by as he lifts.
function handTargets(parent, hidden, list, rig) {
  const tips = new THREE.Group();
  tips.name = 'ig-tips';
  parent.add(tips);
  FINGERS.forEach(([, , b, r], i) => {
    const ride = rider(tips, `${RIDE}.f${i}.tip`, list, rig);
    box3(ride, r * 0.95 * 2.4, 0.4, r * 0.95 * 2.4, hidden, 0, -b, 0);
  });
  const thumb = rider(parent, `${RIDE}.thumb.base`, list, rig);
  box3(thumb, THUMB[2] * 2.6, THUMB[0] + THUMB[1], THUMB[2] * 2.6, hidden, 0, -THUMB[0], 0).name = 'ig-thumb';
}

// A box in a group, not drawn: a thing to point at.
function box3(parent, w, h, d, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// What is pointed at from his right shoulder: the rim of his shoulder's disc to sit by,
// his face, his ear, the S on his chest and his hanging hand.
function shoulderTargets(zone, hidden, list, rig) {
  // The hand-hold: the rim of the shoulder's disc beside where the owner sits.
  const hold = new THREE.Group();
  hold.name = 'ig-hold';
  rider(zone, `${RIDE}.cap`, list, rig).add(hold);
  for (const at of HOLD) box3(hold, ...HOLD_SIZE, hidden, ...at);
  const head = rider(zone, 'head', list, rig);
  // His ear: the plate on the side of his head toward the owner, and the rod standing up from it.
  const ear = new THREE.Group();
  ear.name = 'ig-ear';
  head.add(ear);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 12), hidden);
  plate.rotation.z = Math.PI / 2;
  plate.position.set(SIDE[RIDE] * (SKULL.ears.x + 0.16), SKULL.ears.y - 0.1, -0.05);
  ear.add(plate);
  box3(ear, 0.15, SKULL.ears.rod.long + 0.1, 0.15, hidden, SIDE[RIDE] * (SKULL.ears.x + 0.14), SKULL.ears.y + 0.3, -0.05);
  // His face: the face itself and each eye, to be looked in.
  const face = new THREE.Group();
  face.name = 'ig-face';
  head.add(face);
  const front = SKULL.deep / 2 + SKULL.jaw.jut + 0.2;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.7, 20), hidden);
  disc.position.set(0, (SKULL.eyes.y + SKULL.jaw.bottom) / 2, front);
  face.add(disc);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.CircleGeometry(SKULL.eyes.socket * 1.4, 12), hidden);
    eye.position.set(side * SKULL.eyes.x, SKULL.eyes.y, front + 0.02);
    face.add(eye);
  }

  // The S on his chest, out of sight below the shoulder: pointed at through a disc on the line
  // from the eye, sitting or standing.
  const mark = aimAt(zone, SEAT.eye, S_AT, S_MARK.ring * 2, 'ig-s');
  // His right hand hanging at his side, far below the shoulder: the same, the disc near enough the
  // shoulder's top to reach from it.
  const rest = aimAt(zone, SEAT.eye, HUNG, 1.6, 'ig-rest', 1.1);
  return { hold, face, ear, mark, rest };
}

// What is pointed at and never drawn.
const unseen = () => new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });

export function build({ zones }) {
  const hidden = unseen();
  const riders = [];
  const hand = zones.hand;
  const shoulder = zones.shoulder;
  sky(hand).renderOrder = -1;
  // The shoulder's window notes what draws it, so the burn can be made ready while they sit there.
  const seen = { renderer: null, camera: null };
  const pane = sky(shoulder);
  pane.renderOrder = -1;
  pane.onBeforeRender = (renderer, scene, camera) => {
    seen.renderer = renderer;
    seen.camera = camera;
  };
  handTargets(hand, hidden, riders, ON_DECK);
  const near = shoulderTargets(shoulder, hidden, riders, STOOD);
  return {
    riders,
    near,
    seen,
    state: { t: 0 },
    last: null,
    boarded: 0,
    kneel: 0,
    far: 0,
    hand: new THREE.Vector3(...RAISED),
    hang: 1,
    carry: null,
    landed: 0,
    grip: 0,
    beam: null,
    inside: false,
    nodAt: -9,
    chestAt: -99,
    sitAt: -99,
    seated: null,
    space: 0,
  };
}

// Where the feet are on him: on the deck or in his palm ('porch'), in his hand on the way up or
// down ('carry'), or up at his shoulder ('shoulder'). Feet anywhere else are the deck's.
function placeOf(feet) {
  const across = Math.hypot(feet.x - RAISED[0], feet.z - RAISED[2]);
  const spot = Math.hypot(feet.x - SPOT[0], feet.z - SPOT[2]);
  if (Math.abs(feet.y - SH_Y) < 0.06 && (spot < 0.75 || across < 0.9 || segment(feet) < 0.4)) return 'shoulder';
  if (feet.y > PALM_Y + 0.04 && feet.y < SH_Y - 0.03) {
    const k = (feet.y - PALM_Y) / (SH_Y - PALM_Y);
    const x = PAD[0] + (RAISED[0] - PAD[0]) * k;
    const z = PAD[2] + (RAISED[2] - PAD[2]) * k;
    if (Math.hypot(feet.x - x, feet.z - z) < 1.6) return 'carry';
  }
  return 'porch';
}

// How far the feet are off the line across from RAISED to the shoulder.
function segment(feet) {
  const ax = SPOT[0] - RAISED[0];
  const az = SPOT[2] - RAISED[2];
  const k = clamp(((feet.x - RAISED[0]) * ax + (feet.z - RAISED[2]) * az) / (ax * ax + az * az));
  return Math.hypot(feet.x - (RAISED[0] + ax * k), feet.z - (RAISED[2] + az * k));
}

// What he does in flight, from what the cabin is doing: how far into the flying pose and how long
// the rockets burn.
function flightOf(drive) {
  const flight = clamp(drive.flight ?? 0);
  switch (drive.phase) {
    case 'lift': return { fly: flight, burn: 0.25 + 0.75 * flight };
    case 'jump': case 'vortex': return { fly: 1, burn: 1 };
    case 'drop': return { fly: 1, burn: 0.35 + 0.4 * flight };
    case 'orbit': return { fly: 1, burn: 0.35 };
    case 'land': return { fly: flight, burn: 0.35 * flight };
    default: return { fly: 0, burn: 0 };
  }
}

// Whether his body goes over into the flight itself (1) or stands straight in a hull that the flight
// turns (0). In the hall and on the way home from orbit he is flown as every upright hull is, tipped
// head first along his way and stood up again over his berth (airway.js, turns.js), so his own lean
// on top of that would fly him feet first. Out in the burn and on his path round the planet he is
// held level, and leans over himself.
function leanOf(drive) {
  const phase = drive.phase ?? 'docked';
  return phase === 'jump' || phase === 'vortex' || phase === 'orbit' || (phase === 'drop' && drive.outside === 'orbit') ? 1 : 0;
}

export function idle(t, own, drive = {}) {
  if (!own) return;
  const feet = drive.feet ?? { x: 0, y: 0, z: 0 };
  // A new visit, told by the fittings cockpit() built for it (follow notes them), or the first
  // call. A gap in the calls is only the page stalling, and he carries on as he was.
  const gap = own.last === null || t < own.last || t - own.last > 1;
  const fresh = own.last === null || t < own.last || own.visit !== own.visited;
  own.visited = own.visit;
  const dt = gap ? 0 : Math.min(0.1, t - own.last);
  own.last = t;
  if (fresh) {
    own.boarded = t;
    own.kneel = 0;
    own.far = 0;
    own.inside = false;
    own.grip = 0;
    own.carry = null;
    own.seated = null;
    own.chestAt = -99;
    own.shown = false;
  }
  const at = new THREE.Vector3(feet.x, feet.y, feet.z);
  own.feet = [feet.x, feet.y, feet.z, feet.yaw ?? 0, feet.pitch ?? 0];
  // Seated, the eye is the seat's. The cabin holds the feet, and the way they face, still while
  // the owner sits, and standing up (by the seat or by Esc) puts them back level at the seat's
  // stand: any change in them means the owner is up.
  if (own.seated && own.feet.some((v, i) => Math.abs(v - own.seated[i]) > 1e-4)) own.seated = null;
  const eye = own.seated ? SEAT.eye : [feet.x, feet.y + 1.7, feet.z];
  const place = placeOf(feet);
  const state = { t, eye, watch: 1 };

  if (place === 'porch') {
    own.carry = null;
    // Set straight in his palm as the visit begins (boarded from the launcher, or the page come
    // back to), he is down on his knees with the hand laid open already, as if they had walked up
    // to him; the arrival's fade covers it.
    if (t - own.boarded < 1.5 && Math.hypot(feet.x - PAD[0], feet.z - PAD[2]) < 1.2 && Math.abs(feet.y - PALM_Y) < 0.3) own.kneel = 1;
    // He kneels while the owner is near his fingertips (and from the moment they come to him),
    // and stands once they have been further off for a while.
    const near = t - own.boarded < 4 || Math.hypot(feet.x - TIPS[0], feet.z - TIPS[1]) < TIMING.near;
    own.far = near ? 0 : own.far + dt;
    const down = near || own.far < TIMING.wait;
    own.kneel = clamp(own.kneel + (down ? dt / TIMING.kneel : -dt / TIMING.stand));
    state.kneel = own.kneel;
    state.palm = { at: PAD, w: clamp((own.kneel - 0.25) / 0.75) };
    own.hand.set(...PAD);
    own.hang = 0;
  } else if (place === 'carry') {
    // In his hand on the way up or down: the palm under the feet, the hips rising with it. Where
    // the feet stood on the palm when the carry began is eased out over the climb.
    const k = clamp((feet.y - PALM_Y) / (SH_Y - PALM_Y));
    if (!own.carry) own.carry = { from: feet.y, off: own.hand.clone().sub(at).setY(0) };
    const to = own.carry.from < (PALM_Y + SH_Y) / 2 ? SH_Y : PALM_Y;
    const gone = clamp(Math.abs(feet.y - own.carry.from) / Math.abs(to - own.carry.from));
    own.hand.copy(at).addScaledVector(own.carry.off, 1 - gone);
    // His hips follow the hand up or down, never faster than he kneels or stands of himself, so a
    // carry begun before he is all the way down carries on from where he is.
    const most = dt / Math.min(TIMING.kneel, TIMING.stand) * 1.5;
    own.kneel += clamp(1 - k - own.kneel, -most, most);
    state.kneel = own.kneel;
    state.palm = { at: own.hand.toArray(), w: 1 };
    own.landed = t;
    own.hang = 0;
  } else {
    // At the shoulder: the hand holds level beside his head while the owner steps across, then
    // drops to hang at his side; it comes up again as they step back onto it.
    own.carry = null;
    own.kneel = 0;
    const onSpot = Math.hypot(feet.x - SPOT[0], feet.z - SPOT[2]) < 0.5;
    if (!onSpot) own.landed = t;
    const hang = onSpot && t - own.landed > 0.6 ? 1 : 0;
    const rate = hang ? 1 / (TIMING.drop * 0.35) : 1 / 0.3;
    own.hang += (hang - own.hang) * (1 - Math.exp(-dt * rate));
    own.hand.set(...RAISED);
    state.palm = { at: RAISED, w: 1 - own.hang };
    state.watch = 0;
    state.glance = onSpot;
  }

  // The fingers close round the owner in the palm and open as they step off onto the shoulder.
  if (own.beam) own.grip = own.beam.grip;
  else {
    const hold = place === 'carry' || (place === 'porch' && own.inside && Math.hypot(feet.x - PAD[0], feet.z - PAD[2]) < 1.2) ? 1 : 0;
    own.grip += (hold - own.grip) * (1 - Math.exp(-dt * 4));
  }
  state.grip = own.grip;
  // The first time the owner stands held in his palm on the deck, he shows them the S, as he
  // showed it to Hogarth standing before him: from there it faces them, where from his shoulder
  // his barrel chest hides it.
  const held = place === 'porch' && own.inside && !own.beam && own.grip > 0.9 && Math.hypot(feet.x - PAD[0], feet.z - PAD[2]) < 1.2;
  if (held && !own.shown) {
    own.shown = true;
    own.chestAt = t + 0.4;
  }

  // Flight, and the nod when asked to fly; his eyes brighten as he nods, and as he first sees the
  // owner come to him. His lean comes and goes over a second, as the hull turns under him.
  Object.assign(state, flightOf(drive));
  const lean = leanOf(drive);
  own.lean = gap || own.lean === undefined ? lean : own.lean + (lean - own.lean) * (1 - Math.exp(-dt * 2.5));
  state.lean = Math.min(own.lean, state.fly);
  // Away from the hangar's lights his steel keeps a light of its own, in the burn and in orbit.
  const away = drive.phase === 'jump' || drive.phase === 'vortex' || (drive.outside === 'orbit' && drive.phase !== 'land');
  own.space += ((away ? 1 : 0) - own.space) * (1 - Math.exp(-dt * 3));
  if (gap) own.space = away ? 1 : 0;
  state.space = own.space;
  const since = t - own.nodAt;
  state.nod = since >= 0 && since < TIMING.nod ? Math.sin((since / TIMING.nod) * Math.PI) : 0;
  state.flare = Math.max(state.nod, place === 'porch' ? 0.5 * ease(t - own.boarded, 0, 1.2) : 0);

  // The S: his left hand held open beside it while he looks down at it, then he looks back up at the
  // owner. Only on his berth; he does not stop flying for it.
  const docked = (drive.phase ?? 'docked') === 'docked';
  const laid = t - own.chestAt;
  if (!docked) own.chestAt = -99;
  else if (laid >= 0 && laid < TIMING.chest) state.chest = laid;
  const back = docked && place === 'shoulder' ? ease(laid, TIMING.chest - 1.2, TIMING.chest - 0.4) * (1 - ease(laid, TIMING.chest + 1.4, TIMING.chest + 2.2)) : 0;
  // As the owner sits he glances round at them once.
  const sat = t - own.sitAt;
  const turn = place === 'shoulder' && sat >= 0 ? ease(sat, 0.2, 0.9) * (1 - ease(sat, 2.0, 2.8)) : 0;
  if (back > 0 || turn > 0) state.watch = Math.max(state.watch, 0.9 * Math.max(back, turn));
  if (own.near?.mark) {
    own.near.mark.visible = docked;
    aim(own.near.mark, eye);
    aim(own.near.rest, eye);
  }
  // In flight he looks ahead: no watching, no glancing.
  if (state.fly > 0) {
    state.watch = 0;
    state.glance = false;
  }
  own.state = state;
}

// Keep what is pointed at on his joints, as `parts` (the Giant drawn) is posed, and note the visit
// by the fittings built for it.
export function follow(own, parts, fittings) {
  if (own && fittings) own.visit = fittings;
  if (!parts?.root) return;
  for (const list of [own?.riders, fittings?.riders]) {
    for (const group of list ?? []) frameOf(jointAt(parts, group.userData.rides), parts.root, HELD).decompose(group.position, group.quaternion, group.scale);
  }
}

// The beam, as a carry: his fingers close round the owner standing in his palm and the scene
// changes under them; going back out they open again. No wash and no dark.
export const beam = {
  seconds: TIMING.beam,
  cut: 0.5,
  frame(p, state) {
    const own = state.room?.giant;
    if (!own) return { fade: 0 };
    const k = ease(p, 0, 0.6);
    own.beam = state.done ? null : { grip: state.leaving ? 1 - k : k };
    if (state.done) {
      own.inside = state.where === 'room';
      own.grip = own.inside ? 1 : 0;
    }
    return { fade: 0 };
  },
};

// A nod as he is asked: once for each time the control is worked.
const nod = (p, own, state) => {
  if (!own || own.nodCount === state?.count) return;
  own.nodCount = state?.count;
  own.nodAt = own.last ?? 0;
};

// The owner sits on the shoulder or stands up from it; sitting, he glances round at them. Whether
// they sit is the cabin's: a click while seated stands them up, and a stand by Esc is seen in the
// feet (idle).
const sit = (p, own, state) => {
  if (!own || own.sitCount === state?.count) return;
  own.sitCount = state?.count;
  const sitting = !own.seated;
  own.seated = sitting ? [...(own.feet ?? [...SPOT, Math.PI, 0])] : null;
  if (sitting) own.sitAt = own.last ?? 0;
};

// The S: once each time it is pointed at and clicked, unless he is laying his hand on it already.
const chest = (p, own, state) => {
  if (!own || own.chestCount === state?.count) return;
  own.chestCount = state?.count;
  const now = own.last ?? 0;
  if (now - own.chestAt >= TIMING.chest) own.chestAt = now;
};

export const controls = [
  {
    id: 'ig-lift',
    part: 'ig-thumb',
    kind: 'hand',
    act: 'go',
    label: 'His hand: hold on, and he lifts you to his shoulder',
    seconds: 0.4,
    to: { at: SPOT, from: RAISED, facing: SEAT_YAW, turn: true, pitch: -0.08, seconds: TIMING.carry, how: 'climb' },
  },
  {
    id: 'ig-step-off',
    part: 'ig-tips',
    kind: 'hand',
    act: 'beam',
    label: 'His fingers: step down onto the deck',
    seconds: 0.4,
  },
  {
    id: 'ig-shoulder',
    part: 'ig-hold',
    kind: 'seat',
    act: 'sit',
    label: 'His shoulder: sit, and hold on here',
    seconds: 0.4,
    move: sit,
    seat: { eye: SEAT.eye, look: LOOK, helm: true, stand: SEAT.stand },
  },
  {
    id: 'ig-down',
    part: 'ig-rest',
    kind: 'hand',
    act: 'go',
    label: 'His hand: climb in, and he sets you down',
    seconds: 0.4,
    to: { at: PAD, from: RAISED, facing: Math.PI, turn: true, pitch: -0.25, seconds: TIMING.carry, how: 'climb' },
  },
  {
    id: 'ig-fly',
    part: 'ig-face',
    kind: 'face',
    act: 'depart',
    label: 'Look him in the eye: ask him to fly',
    seconds: TIMING.nod,
    move: nod,
  },
  {
    id: 'ig-home',
    part: 'ig-ear',
    kind: 'face',
    act: 'home',
    label: 'Lean in to his ear: ask him to fly home',
    seconds: TIMING.nod,
    move: nod,
  },
  {
    id: 'ig-chest',
    part: 'ig-s',
    kind: 'mark',
    label: 'The S on his chest',
    seconds: TIMING.chest,
    move: chest,
  },
];

// Seen from the deck before the owner is in his hand: nothing of the room's, since all of him
// that is drawn is the hull.
export function cockpit() {
  return { riders: [] };
}
