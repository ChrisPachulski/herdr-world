// What the Iron Giant does: his whole pose from one state, the life in him (breathing, blinking,
// glancing), and the rockets in his feet with their flame, their light on the deck and the steam
// they throw up. pose() is the only code that turns a joint of his. It is handed a state (giant.js
// and scrap.js work it out; irongiant.js hands it here for every Giant drawn and flight.js for the
// burn's) and sets the pose from it, the arms by working back from where a hand must be.
//
// He carries and seats the owner on his right (plan.js, RIDE) and eats with his left (EAT).
import { THREE, basic, glow } from '../../../storyboard/rig.js';
import { ground } from '../stock.js';
import {
  HIP, ARM, HEAD, KNEEL, LEGS_X, TOE, LEAN, THIGH, SHIN, FLY, PIECES, TIMING, SKULL, S_MARK, WAIST,
  RIDE, EAT, SIDE, ROCKET, UPPER, FORE,
} from './plan.js';
import { PAL, clamp, mix, ease, flame, puff } from './kit.js';
import { frameOf, leg, handFrame, limb, curl, wristFor } from './skeleton.js';

const smooth = (p) => p * p * (3 - 2 * p);
const bump = (t, start, peak, end) => (t <= start || t >= end ? 0 : t < peak ? smooth((t - start) / (peak - start)) : smooth((end - t) / (end - peak)));
// The figures below were first worked out with the owner on his left; F turns them to his right.
const F = SIDE[RIDE];

// The blink table: the shutters' close, 0 to 1, at t. Each gap of the table ends in a blink of
// TIMING.blink seconds; after the fourth comes a second one, a double blink once a cycle.
export function blinkAt(t) {
  const gaps = TIMING.blinks;
  const cycle = gaps.reduce((sum, gap) => sum + gap, 0);
  const u = ((t % cycle) + cycle) % cycle;
  const half = TIMING.blink / 2;
  let close = 0;
  let at = 0;
  for (let i = 0; i < gaps.length; i += 1) {
    at += gaps[i];
    const shut = (centre) => Math.max(0, 1 - Math.abs(u - centre) / half);
    close = Math.max(close, shut(at - half), shut(at - half - cycle));
    if (i === 3) close = Math.max(close, shut(at + 0.3), shut(at + 0.3 - cycle));
  }
  return smooth(close);
}

// How far into a glance at the owner the head is at t, 0 to 1: every TIMING.glance[0] seconds,
// for TIMING.glance[1].
export function glanceAt(t) {
  const [every, long] = TIMING.glance;
  const u = ((t % every) + every) % every;
  return bump(u, every - long, every - long / 2, every);
}

const M = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);
const AHEAD = new THREE.Vector3(0, 0, 1);
const LEVEL = { left: handFrame(-1, UP, AHEAD), right: handFrame(1, UP, AHEAD) };
const look = new THREE.Vector3();

// The hanging hand, on a straight arm a little forward of the hip, in the giant's coordinates.
function hangs(b, arm, out) {
  return out.set(arm.side * ARM[0], ARM[1] - (UPPER + FORE) * 0.985, 0.35).applyMatrix4(frameOf(b.waist, b.root, M));
}

// Kneeling, a hand not offered rests on the deck before his knee: the wrist (x, y, z) off the
// knee, the fingers ahead.
function onKnee(b, key, x, y, z) {
  return KNEE_AT.setFromMatrixPosition(frameOf(b.legs[key].knee, b.root, M)).add(W[15].set(x, y, z));
}
const KNEE = {
  left: handFrame(-1, new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, -1, 0.35)),
  right: handFrame(1, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0.35)),
};

// Scratch for pose(), made once: it runs every frame, twice in the burn.
const W = Array.from({ length: 16 }, () => new THREE.Vector3());
const WQ = Array.from({ length: 8 }, () => new THREE.Quaternion());
const WAISTED = new THREE.Matrix4();
const KNEE_AT = new THREE.Vector3();
// Flying, in the waist's frame (his up is then ahead): the eating hand a fist straight out ahead of
// its shoulder, its palm toward his middle and its thumb up (38, 45); the riding arm stays down by
// his side, trailing along his body (hangs), so only the fist is placed here.
const FLY_AT = { eat: [-F * (ARM[0] - 0.3), ARM[1] + UPPER + FORE - 0.12, 0.3] };
const FLY_HAND = { eat: [new THREE.Vector3(F, 0, 0), new THREE.Vector3(0, 1, 0.05)] };
const FLY_FOOT = 0.12;                              // the soles face straight back along him, toes a little down, the flames trailing
const FLY_HEAD = 0.25;                              // how far short of level ahead his head looks, down between the shoulders
const FLY_UP = 0.6;                                 // the least he is reckoned over for that: standing, he looks up
const GRAB_PALM = new THREE.Vector3(0, -1, 0);
const LIFT = handFrame(-F, new THREE.Vector3(F * 0.35, 0.8, -0.45), new THREE.Vector3(F * 0.6, 0.25, 0.75));
const SHOW = [new THREE.Vector3(F * 1, 0, -0.35), new THREE.Vector3(F * 0.1, 1, 0.25)];   // presenting the S: the palm toward it, fingers up
// Away from the hangar: the light of his own his steel keeps, and how strongly the sky below lights
// him, so the side away from the sun still has its shape. On his berth the bay's floods land on
// his dark matte paint at about a tenth of the film's lit colour, so there his steel keeps more of
// its own (`home`): his plates read near the film's #44 to #4D, his ink lines and recesses darker.
const SPACE = { fill: 0.1, sky: 1.1, home: 0.3 };
// The spray his rockets throw up off the deck at take-off (36): billows per foot, half low and half
// high; their sizes, heights and reach out from the foot, low then high; and how thick each is.
const STEAM = { count: 6, size: [8.0, 10.0], y: [2.0, 3.4], reach: [1.3, 1.9], opacity: 0.85 };   // one massed billow round each foot, up over his shins (36)
const MOUTH = [0, SKULL.jaw.bottom * 0.5, SKULL.deep / 2 + SKULL.jaw.jut + 0.3];   // in front of his jaw, in the head's frame
const S_WAIST = [S_MARK.at[0], S_MARK.at[1] - HIP - WAIST, S_MARK.at[2]];          // the S in the waist's frame
const FROM_WAIST = (point, out) => out.set(point[0], point[1], point[2]).applyMatrix4(WAISTED);
const EYE_DAY = new THREE.Color(PAL.eye);
const EYE_FLY = new THREE.Color(PAL.flying);
const TINT = new THREE.Color();
// Kneeling: both knees on the deck before him, the shins along the deck behind, the hips back over
// the heels. Where the ankles go, in the body's frame.
const KNEE_Y = 0.45;
const KNEE_Z = KNEEL[1] + Math.sqrt(THIGH * THIGH - (KNEEL[0] - KNEE_Y) ** 2);
const ANKLE_DOWN = [0.75, KNEE_Z - Math.sqrt(SHIN * SHIN - (0.75 - KNEE_Y) ** 2)];

// His whole pose from `state`, in layers: the base (standing, kneeling, carrying, flying), what he
// does with his left hand (eating, the S) and the life in him (breathing, blinking, glancing).
// Every field may be left out:
//   t       seconds, for breathing and blinking
//   kneel   0 standing to 1 down on his knees
//   palm    { at, w }: where his right palm's face is offered (palm up, fingers ahead) and how far
//           the hand has gone there from hanging
//   grip    0 to 1: his right fingers close round the owner in his palm
//   fly     0 to 1: going over into flight about the shoulder under the owner, legs together
//   lean    0 to 1: how far of that is his body going over (fly when left out); 0 where the
//           hull he is drawn in is turned into the flight round him instead (a sortie in the hall)
//   burn    0 to 1: how long the foot rockets' flames are; their light flickers on the deck
//   space   0 to 1: away from the hangar's lights, his steel keeps a little light of its own and
//           takes a soft light from a sky round him, brighter above than below
//   eye     [x, y, z]: the owner's eye, which he watches with weight `watch`, or glances at
//           (`glance` true) on the table of glanceAt
//   nod     0 to 1, flare 0 to 1 (his eyes brighten), narrow 0 to 1 (his eyes narrow)
//   eat     { p, n }: seconds into eating piece n of the heap; eaten: how many are gone from it
//   chest   seconds into showing off the S: his left hand comes up beside it, taps the chest
//           twice and holds open toward it while he looks down at it
export function pose(b, state = {}) {
  const t = state.t ?? 0;
  const k = clamp(state.kneel ?? 0);
  const fly = smooth(clamp(state.fly ?? 0));

  // ---- the base: hips, legs, lean ----
  const down = smooth(k);
  const back = smooth(clamp((k - 0.25) / 0.75));
  const bow = smooth(clamp((k - 0.1) / 0.9));
  const hy = mix(HIP, KNEEL[0], down);
  const hz = mix(0, KNEEL[1], down);
  const lean = state.lean === undefined ? fly : smooth(clamp(state.lean));
  b.pivot.rotation.set(FLY.lean * lean, 0, 0);
  b.pelvis.position.set(0, hy, hz);
  const stretch = HIP - (THIGH + SHIN) * 0.999;
  const ankleY = mix(stretch, ANKLE_DOWN[0], back) + 1.2 * Math.sin(Math.PI * back);
  const ankleZ = mix(0, ANKLE_DOWN[1], back);
  for (const [key, lag] of [[RIDE, 0], [EAT, 0.08]]) {
    const late = smooth(clamp((back - lag) / (1 - lag)));
    leg(b.legs[key], hy, hz, mix(mix(stretch, ankleY, late), stretch, fly), mix(mix(0, ankleZ, late), -0.1, fly), mix(TOE * late, FLY_FOOT, fly));
  }
  b.waist.rotation.set(LEAN * bow * (1 - fly), 0, 0);
  b.neck.rotation.set(0, 0, 0);
  const eating = state.eat && state.eat.n >= 0 && state.eat.n < PIECES.length;
  const showing = !eating && state.chest !== undefined && state.chest !== null;
  const shown = showing ? ease(state.chest, 0, 1.0) * (1 - ease(state.chest, 3.4, 4.6)) : 0;

  // ---- the arms ----
  b.root.updateMatrixWorld();
  frameOf(b.waist, b.root, WAISTED);
  const waistTurn = WQ[0].setFromRotationMatrix(WAISTED);
  const waistY = WAISTED.elements[13];
  const pole = (side, high, out) => out.set(side * 0.5, -high, -(1 - high)).applyQuaternion(waistTurn);
  const flyHand = (role, p, out) => handFrame(p, W[14].copy(FLY_HAND[role][0]).applyQuaternion(waistTurn), W[13].copy(FLY_HAND[role][1]).applyQuaternion(waistTurn), out);

  // His right hand: hanging, or offered open at `palm`, then down by his side in flight.
  const ride = b.arms[RIDE];
  const offer = state.palm?.at ?? null;
  const w = offer ? smooth(clamp(state.palm.w ?? 1)) : 0;
  const at = hangs(b, ride, W[0]);
  if (down > 0) at.lerp(onKnee(b, RIDE, F * 0.75, 1.5, 0.35), down * (1 - w));
  if (w > 0) {
    at.lerp(wristFor(ride.p, offer, LEVEL[RIDE], W[1]), w);
    at.y += 1.25 * Math.sin(Math.PI * w) * (1 - w) * 2;
  }
  const want = WQ[1].copy(waistTurn).slerp(KNEE[RIDE], down * (1 - w)).slerp(LEVEL[RIDE], w);
  // Showing the S from the shoulder, his right hand comes up to the other side of it, framing it;
  // it is the carrying hand while the owner is in it, and then stays where it is.
  const frame = showing ? shown * (1 - w) * (1 - down) : 0;
  if (frame > 0) {
    const side = W[2].set(S_WAIST[0] + F * (S_MARK.ring + 0.55), S_WAIST[1] + 0.08, S_WAIST[2] + 0.45).applyMatrix4(WAISTED);
    const open = handFrame(ride.p, W[14].set(-SHOW[0].x, 0, SHOW[0].z).applyQuaternion(waistTurn), W[13].set(-SHOW[1].x, SHOW[1].y, SHOW[1].z).applyQuaternion(waistTurn), WQ[2]);
    at.lerp(wristFor(ride.p, side, open, W[15]), frame);
    want.slerp(open, frame);
  }
  limb(b, ride, at, pole(ride.side, clamp((at.y - (waistY + ARM[1] - 4)) / 4), W[3]), want);
  const grip = clamp(state.grip ?? 0);
  const lying = w * clamp((2.36 - (offer?.[1] ?? 99)) / 1.57);
  curl(ride, mix(mix(0.25, 0.12, w), -0.12, lying) + 0.95 * grip, mix(mix(0.3, 0.15, w), -0.1, lying) + 0.85 * grip, mix(0.2, 0.1, w) + 0.75 * grip);
  if (fly > 0) curl(ride, mix(0.12, 0.25, fly), mix(0.15, 0.3, fly), 0.2);

  // His left hand: hanging, eating, showing off the S, or a fist leading in flight.
  const eat = b.arms[EAT];
  const home = hangs(b, eat, W[4]);
  const rest = WQ[3].copy(waistTurn);
  if (down > 0) {
    home.lerp(onKnee(b, EAT, F * -0.3, 1.25, 0.45), down);
    rest.slerp(KNEE[EAT], down);
  }
  const rat = W[5].copy(home);
  const rq = WQ[4].copy(rest);
  let fist = 0;
  let narrow = clamp(state.narrow ?? 0);
  let jaw = 0;
  let headTo = null;
  let headWeight = 0;
  const eaten = state.eaten ?? 0;
  let held = -1;
  let inMouth = 0;                                  // the held piece is in his mouth, how much of it is left
  if (eating) {
    const p = state.eat.p;
    const piece = W[6].set(...PIECES[state.eat.n].at);
    const shoulder = W[7].setFromMatrixPosition(frameOf(eat.shoulder, b.root, M));
    const grab = handFrame(eat.p, GRAB_PALM, W[8].copy(piece).sub(shoulder).normalize(), WQ[5]);
    const grabAt = wristFor(eat.p, W[9].copy(piece).addScaledVector(UP, 0.25), grab, W[10]);
    const mouth = W[11].set(...MOUTH).applyMatrix4(frameOf(b.head, b.root, M));
    const liftAt = wristFor(eat.p, mouth, LIFT, W[12]);
    const reachK = ease(p, 0, 1.6);
    const raise = ease(p, 2.2, 3.1);
    const done = ease(p, 3.7, 4.7);                 // the hand goes home once the piece is in his mouth
    rat.lerp(grabAt, reachK).lerp(liftAt, raise).lerp(home, done);
    rq.slerp(grab, reachK).slerp(LIFT, raise).slerp(rest, done);
    fist = 0.55 * ease(p, 1.6, 2.2) * (1 - ease(p, 3.1, 3.5));
    // The jaw opens wide as the piece comes up, holds while it goes in, then chews round it.
    jaw = SKULL.jaw.open * ease(p, 2.2, 2.9) * (1 - ease(p, 3.5, 3.9));
    if (p > 3.9 && p < 5.6) jaw = 0.05 + 0.13 * Math.abs(Math.sin(((p - 3.9) / 1.7) * Math.PI * 3));
    narrow = Math.max(narrow, 0.5 * bump(p, 5.5, 5.8, 6.4));
    headTo = p < 2.2 ? piece : mouth.addScaledVector(AHEAD, 2);
    headWeight = ease(p, 0, 0.8) * (1 - ease(p, 5.4, 6.4)) * (p < 2.2 ? 1 : 0.4);
    if (p >= 2.2 && p < 5.4) held = state.eat.n;
    inMouth = p >= 3.1 ? clamp(1 - (p - 4.2) / 1.2, 0.25, 1) : 0;
  } else if (showing) {
    // Beside the S on his left, a hand's width off the chest, open toward it; two taps on the
    // chest as it comes up.
    const p = state.chest;
    const tap = 0.22 * (bump(p, 1.0, 1.15, 1.35) + bump(p, 1.4, 1.55, 1.75));
    const mark = W[6].set(S_WAIST[0] - F * (S_MARK.ring + 0.55), S_WAIST[1] + 0.08, S_WAIST[2] + 0.45 - tap).applyMatrix4(WAISTED);
    const show = handFrame(eat.p, W[7].copy(SHOW[0]).applyQuaternion(waistTurn), W[8].copy(SHOW[1]).applyQuaternion(waistTurn), WQ[5]);
    const on = wristFor(eat.p, mark, show, W[9]);
    rat.lerp(on, shown);
    rq.slerp(show, shown);
    headTo = W[10].set(...S_WAIST).applyMatrix4(WAISTED);
    headWeight = 0.8 * shown;
  }
  if (fly > 0) {
    rat.lerp(FROM_WAIST(FLY_AT.eat, W[13]), fly);
    rq.slerp(flyHand('eat', eat.p, WQ[6]), fly);
  }
  limb(b, eat, rat, pole(eat.side, clamp((rat.y - (waistY + ARM[1] - 4)) / 4), W[3]), rq);
  const clench = Math.max(fist, fly);
  curl(eat, mix(0.25, 1.45, clench), mix(0.3, 1.5, clench), mix(0.2, 0.9, clench));

  // The pieces of scrap: on the heap until eaten, and moved into his hand while he holds one.
  const gone = held >= 0 ? Math.max(eaten, held + 1) : eaten;
  b.pieces.heap.forEach((piece, i) => {
    const { yard, at: spot, turn, grip: inHand, tilt } = piece.userData;
    const holding = i === held;
    const place = holding ? (inMouth > 0 ? b.head : eat.wrist) : yard;
    if (piece.parent !== place) {
      place.add(piece);
      if (place === yard) {
        piece.position.copy(spot);
        piece.rotation.copy(turn);
      } else if (place === b.head) {
        piece.position.set(0, MOUTH[1], SKULL.deep / 2 + 0.05);      // across his open mouth, the rest sticking out
        piece.rotation.set(0.2, 0.5, 0);
      } else {
        piece.position.copy(inHand);
        piece.rotation.copy(tilt);
      }
    }
    piece.scale.setScalar(holding && inMouth > 0 ? 0.55 * inMouth + 0.1 : 1);
    piece.visible = holding || i >= gone;
  });
  b.pieces.held = held;

  // ---- the head: watching the owner, glancing at them, nodding ----
  b.root.updateMatrixWorld();
  let watch = clamp(state.watch ?? 0);
  if (state.glance) watch = Math.max(watch, glanceAt(t));
  let yaw = Math.sin(t * 0.43) * 0.06 + Math.sin(t * 1.1) * 0.015;
  let pitch = 0;
  const aimHead = (target, weight, most0, most1) => {
    if (!target || weight <= 0) return;
    const frame = frameOf(b.neck, b.root, M).invert();
    if (Array.isArray(target)) look.set(target[0], target[1], target[2]);
    else look.copy(target);
    look.applyMatrix4(frame);
    look.y -= HEAD[0] + SKULL.eyes.y;
    look.z -= HEAD[1];
    const turn = clamp(Math.atan2(look.x, look.z), -most0, most0);
    const tilt = clamp(Math.atan2(-look.y, Math.hypot(look.x, look.z)), -most1, most1);
    yaw = mix(yaw, turn, weight);
    pitch = mix(pitch, tilt, weight);
  };
  if (state.glance && !state.watch) aimHead(state.eye, watch, 0.55, 0.3);
  else aimHead(state.eye, watch, 0.6, 0.5);
  aimHead(headTo, headWeight, 0.9, 0.6);
  const react = clamp(Math.max(state.nod ?? 0, state.flare ?? 0));
  pitch += 0.12 * clamp(state.nod ?? 0);
  // Flying, his head looks ahead along the flight, down between the shoulders (38, 45).
  // How far over he is: his own lean and however far the hull he is drawn in is tipped. Upright on
  // the deck as he lifts, he looks up the way he will go.
  const over = FLY.lean * lean + Math.acos(clamp(b.root.matrixWorld.elements[5], -1, 1));
  pitch = mix(pitch, -(Math.max(over, FLY_UP) - FLY_HEAD), fly);
  yaw *= 1 - fly;
  // The head cocks to one side as he glances at the owner and when he nods, and his jaw drops a
  // little when he reacts (04, 07).
  const cock = (0.13 * watch * (state.glance ? 1 : 0.4) + 0.1 * clamp(state.nod ?? 0)) * (1 - fly);
  jaw = Math.max(jaw, 0.2 * react * (1 - fly) * SKULL.jaw.open / 0.32);
  b.head.rotation.set(pitch, yaw, F * cock);
  b.jaw.rotation.set(Math.min(jaw, SKULL.jaw.open), 0, 0);

  // ---- the life in him ----
  const breath = Math.sin((t / TIMING.breathe) * Math.PI * 2);
  if (b.chest) b.chest.scale.z = (b.chest.userData.depth ?? 1) * (1 + 0.003 * (1 + breath));
  const shut = Math.max(blinkAt(t), narrow);
  for (const lid of b.lids) {
    lid.userData.shut = shut;
    if (lid.userData.close) lid.userData.close(shut);
    else lid.rotation.x = -Math.PI * (1 - shut);
  }
  const glowing = (0.89 + 0.07 * breath) * (1 + 0.2 * clamp(state.flare ?? 0));
  for (const lamp of b.lamps) lamp.userData.lit = Math.min(1, glowing * (1 - 0.9 * shut));
  // White by day, going amber as he flies (45).
  TINT.copy(EYE_DAY).lerp(EYE_FLY, fly);
  for (const lamp of b.lamps) lamp.material.color.copy(TINT);
  for (const eye of b.eyes) eye.color.copy(TINT);

  // ---- the foot rockets, their light on the deck, and the steam ----
  const burn = clamp(state.burn ?? 0);
  const flicker = 1 + 0.06 * Math.sin(t * 37) + 0.04 * Math.sin(t * 23);
  b.flames.forEach(({ group, halo }, i) => {
    const on = burn > 0.01;
    group.visible = on;
    halo.visible = on;
    const each = 1 + 0.06 * Math.sin(t * 37 + i * 2.1) + 0.04 * Math.sin(t * 23 + i);
    group.scale.set(1, on ? (0.6 + 6.5 * burn) * each : 0.001, 1);
    halo.scale.setScalar(on ? ROCKET.r * 4 : 0.001);
    halo.material.opacity = 0.9 * Math.min(1, burn * 3);
  });
  for (const ring of b.rings) ring.emissive?.set(PAL.nozzle).multiplyScalar(Math.min(1, burn * 2));
  const below = burn * (1 - 0.75 * fly);            // the rockets on the deck, strongest as they light
  for (const pool of b.pools) {
    pool.visible = below > 0.01;
    pool.material.opacity = Math.min(1, 0.6 * below * flicker);
  }
  b.steam.forEach((cloud, i) => {
    const rise = 0.7 + 0.3 * Math.sin(t * 0.9 + i * 1.7);
    cloud.visible = below > 0.02;
    cloud.material.opacity = Math.min(STEAM.opacity, 1.2 * below) * (0.75 + 0.25 * rise);
    cloud.scale.setScalar(cloud.visible ? cloud.userData.size * (0.55 + 0.55 * below) * (0.9 + 0.1 * rise) : 0.001);   // folded away while it is not drawn, so it never counts in his size
  });
  // On his berth his steel keeps the light of its own that brings it up to the film's colour; away
  // from the hangar's lights it keeps a little and the sky round him lights it softly, from above
  // more than below.
  const away = clamp(state.space ?? 0);
  for (const metal of b.steel) {
    metal.emissive.copy(metal.color).multiplyScalar(mix(SPACE.home, SPACE.fill, away));
    metal.envMapIntensity = SPACE.sky * away;
  }
}

// At rest: standing, his hands hanging, his eyes open.
export function rest(b) {
  pose(b, {});
}

// The rockets: a flame under the middle of each sole, as wide as the foot, its glow at the nozzle;
// their light on the deck under him as they light, left behind as he rises; and the steam they
// throw up round his legs (36). `g` is the hull's group: what lies on the deck is ground
// equipment, which stays on the berth while he flies.
export function effects(g, b) {
  const deck = ground(g);
  const pool = basic(PAL.nozzle, { additive: true, opacity: 0, fog: false });
  pool.map = glow(new THREE.Group(), PAL.nozzle, 1, 0, 0, 0).material.map;   // feathered to nothing at its rim
  const ring = new THREE.PlaneGeometry(4.8, 4.8).rotateX(-Math.PI / 2);
  for (const key of [RIDE, EAT]) {
    const side = SIDE[key];
    b.flames.push(flame(b.legs[key].ankle, ROCKET.at[1], ROCKET.at[2]));
    const lit = new THREE.Mesh(ring, pool);
    lit.position.set(side * LEGS_X, 0.03, ROCKET.at[2]);
    lit.visible = false;
    lit.renderOrder = 2;
    deck.add(lit);
    b.pools.push(lit);
    // The spray bank: a low ring of big billows round the foot and a taller ring over it, up past
    // his shins, thrown out wider on his outer side.
    for (let i = 0; i < STEAM.count; i += 1) {
      const high = i % 2;
      const a = (i / STEAM.count) * Math.PI * 2 + side;
      const out = (high ? STEAM.reach[1] : STEAM.reach[0]) * (1 + 0.25 * Math.max(0, Math.sin(a) * side));
      const size = STEAM.size[high] * (0.85 + 0.3 * ((i * 7) % 3) / 2);
      const cloud = puff(deck, PAL.steam, size, side * LEGS_X + Math.sin(a) * out, STEAM.y[high] + 0.4 * ((i * 5) % 3), ROCKET.at[2] + Math.cos(a) * out, 0);
      cloud.userData.size = size;
      cloud.scale.setScalar(0.001);
      cloud.visible = false;
      b.steam.push(cloud);
    }
  }
  return deck;
}
