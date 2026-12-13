// The tow: droids bring a ship out of the stores behind the plaza to the berth its new space
// has been given, and take a ship whose space has closed back in. Two lifter droids clamp onto
// the hull's flanks and carry it a little off the deck; a marshal droid walks ahead with lit
// wands. The way (bowl.js, towWay) runs from the stores down the lane, nose first and nose in
// as the ship will stand; at the plaza's edge the lifters raise it over the floor tier, carry it
// round the ring, out over its berth, and let it down onto it. Taking a ship in is the same, the
// other way round.
//
// Nothing is passed through: the way is laid out over everything that stands, and
// bowl.test.mjs checks it for every docked set. One tow at a time has the lane and the doorway,
// from the stores to its berth or back, so two ships never meet; the others wait, in the stores
// out of sight or on their berths.
//
// The ship stays in its berth's group throughout, as sorties.js keeps it, and is moved in the
// berth's own coordinates.
import { THREE, basic, cyl, glow } from '../storyboard/rig.js';
import { NEAR, CZ, KEEP, STREET, EYE } from './bowl.js';
import { protocol, has } from './droids/model.js';
import { piece, paint } from './blender/models.js';
import { hallPaints } from './blender/hall/paints.js';

const PACE = { lane: 11, round: 9, out: 6, lift: 3.2, down: 2.6 };  // metres a second on each kind of leg, up or down for lift and down
const SETTLE = 0.6;                                 // seconds a ship takes to settle onto its berth, or to lift off it
const UP = new THREE.Vector3(0, 1, 0);

const smooth = (k) => k * k * (3 - 2 * k);
const easeIn = (p) => p * p * (2 - p);              // from rest, leaving at full pace
const easeOut = (p) => 1 - (1 - p) * (1 - p) * (1 + p);  // arriving at full pace, coming to rest
const spin = (from, to) => {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};

// A lifter: hall.glb's 'lifter' (world/blender/hall/lifter.py), a hover drone on a ring-shaped
// repulsor housing with a clamp arm reaching for the hull along -x, painted with the hall's
// paints, and the page's own wash of light under its lit repulsor face. Its meshes share the
// model's geometry and paints, so release() leaves them be. The one on the left is turned round.
export function lifter(shine = null) {
  const g = new THREE.Group();
  const model = paint(piece('hall', 'lifter'), hallPaints(shine));
  model.traverse((child) => {
    if (!child.isMesh) return;
    child.userData.kept = true;
    child.castShadow = true;
  });
  g.add(model);
  const wash = glow(g, '#7CCBFF', 3.2, 0, -0.6, 0, 0.7);
  return { group: g, wash };
}

// The marshal: one of the crew's protocol droids (world/droids) in white enamel, a lit wand
// held out of each hand. Its model is the crew's own, shared with them, so release() leaves it
// be; only the wands and its two paints are this marshal's to throw away.
function marshal() {
  const droid = protocol('#E4E6E8', '#C6CACF', true);
  droid.root.scale.setScalar(EYE / 1.7);
  droid.frame.traverse((child) => {
    if (child.isMesh) child.userData.kept = true;
  });
  for (const { elbow } of droid.arms) {
    elbow.rotation.x = -0.5;
    cyl(elbow, 0.022, 0.022, 0.5, basic('#FF8A3A', { fog: false }), 0, droid.hand + 0.05, 0.2, 6, false).rotation.x = Math.PI / 2;
    glow(elbow, '#FF8A3A', 0.8, 0, droid.hand + 0.05, 0.38, 0.8);
  }
  return { group: droid.root, legs: droid.legs.map(({ hip }) => hip), arms: droid.arms.map(({ shoulder }) => shoulder), own: droid.own };
}

function release(object) {
  object.traverse((child) => {
    if (child.isSprite) child.material.dispose();
    else if (child.isMesh && !child.userData.kept) {
      child.geometry.dispose();
      child.material.dispose();
    }
  });
  object.removeFromParent();
}

// `door` is the stores' doors (deck.js).
export function createTow(scene, door) {
  const tows = new Set();
  let lane = null;                                  // the tow that has the lane and the doorway

  // The hull's size in its own coordinates, at rest: how far its nose and tail reach, its
  // half width and its height.
  function sizeOf(craft) {
    const keep = [craft.position.clone(), craft.quaternion.clone()];
    const parent = craft.parent;
    craft.removeFromParent();
    craft.position.set(0, 0, 0);
    craft.quaternion.identity();
    craft.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(craft);
    craft.position.copy(keep[0]);
    craft.quaternion.copy(keep[1]);
    parent?.add(craft);
    return { fore: Math.max(1, bounds.max.z), aft: Math.max(1, -bounds.min.z), half: Math.max(1, -bounds.min.x, bounds.max.x), tall: Math.max(1, bounds.max.y) };
  }

  // The way as legs between its stops, each with how long it takes.
  function legsOf(stops) {
    const legs = [];
    for (let i = 1; i < stops.length; i += 1) {
      const a = stops[i - 1];
      const b = stops[i];
      // A leg is of the kind of the stop it runs to going out; coming in it is the same leg.
      const kind = (b.leg === 'stores' ? a.leg : b.leg) ?? 'round';
      const pace = PACE[kind] ?? PACE.round;
      const seconds = kind === 'lift' || kind === 'down' ? Math.max(1.2, Math.abs(b.y - a.y) / pace) : Math.max(0.12, Math.hypot(b.x - a.x, b.z - a.z) / pace);
      legs.push({ a, b, seconds, kind });
    }
    return legs;
  }

  function dock(tow) {
    tow.lifters.forEach((item) => release(item.group));
    if (tow.marshal) {
      release(tow.marshal.group);
      tow.marshal.own.forEach((paint) => paint.dispose());
    }
    tows.delete(tow);
    if (lane === tow) lane = null;
  }

  // Start a tow along `way` (bowl.js towWay, from the stores outward). `inward` brings the ship
  // out of the stores to its berth; otherwise it is taken from its berth into the stores.
  // `done` runs once it is there.
  function start(craft, anchor, { inward, way, done }) {
    anchor.updateWorldMatrix(true, false);
    const size = sizeOf(craft);
    const stops = (inward ? way : [...way].reverse()).map((stop) => ({ ...stop }));
    // Yaws kept within half a turn of the stop before, so a turn is never the long way round.
    for (let i = 1; i < stops.length; i += 1) stops[i].yaw = stops[i - 1].yaw + spin(stops[i - 1].yaw, stops[i].yaw);
    const lift = way.find((stop) => stop.leg === 'lift') ?? way[1];
    const tow = {
      craft, anchor, inward, size, done, stops,
      legs: legsOf(stops),
      ring: Math.hypot(lift.x, lift.z - CZ),
      inverse: anchor.getWorldQuaternion(new THREE.Quaternion()).invert(), at: new THREE.Vector3(), yaw: stops[0].yaw,
      leg: -1, t: 0, settle: inward ? 0 : 1, door: false,
      marshal: null,
      lifters: [-1, 1].map((sx) => {
        const item = lifter(door.shine);
        item.group.position.set(sx * (size.half + 1.5), Math.min(3.2, size.tall * 0.42), (size.fore - size.aft) / 2);
        if (sx < 0) item.group.rotation.y = Math.PI;
        craft.add(item.group);
        return item;
      }),
    };
    join(tow);
    craft.visible = true;
    tows.add(tow);
    place(tow, 0, 0, poseAt(tow), 0);
    return tow;
  }

  // The marshal's model is read after the deck is drawn (droids/model.js ready). A tow asked for
  // before then sets off with its lifters alone, on time, and the marshal joins it once the model
  // is there; if the model cannot be read, the lifters tow alone throughout.
  function join(tow) {
    if (tow.marshal || !has('protocol')) return;
    tow.marshal = marshal();
    scene.add(tow.marshal.group);
  }

  // Where the hull is: on a leg `t` seconds in, or waiting at the start (leg -1: in the stores
  // for the doors, or settled on its berth) or at the end of the way.
  function poseAt(tow) {
    if (tow.leg < 0) return { ...tow.stops[0], kind: 'wait' };
    if (tow.leg >= tow.legs.length) return { ...tow.stops[tow.stops.length - 1], kind: 'wait' };
    const { a, b, seconds, kind } = tow.legs[tow.leg];
    const p = Math.min(1, tow.t / seconds);
    // A run of legs of one kind starts from rest and comes to rest; between them it runs on.
    const first = tow.leg === 0 || tow.legs[tow.leg - 1].kind !== kind;
    const last = tow.leg === tow.legs.length - 1 || tow.legs[tow.leg + 1].kind !== kind;
    const q = first && last ? smooth(p) : first ? easeIn(p) : last ? easeOut(p) : p;
    return { x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q, z: a.z + (b.z - a.z) * q, yaw: a.yaw + (b.yaw - a.yaw) * q, kind };
  }

  // Put the hull and the marshal where the tow has them.
  function place(tow, dt, seconds, pose, wobble) {
    const at = new THREE.Vector3(pose.x, pose.y + wobble, pose.z);
    // On its berth the hull sits on the berth itself; lifting off or settling, it eases between.
    if (tow.settle > 0) {
      const home = tow.inward ? tow.stops[tow.stops.length - 1] : tow.stops[0];
      at.lerp(new THREE.Vector3(home.x, home.y, home.z), smooth(tow.settle));
    }
    tow.at.copy(at);
    tow.craft.position.copy(tow.anchor.worldToLocal(at.clone()));
    tow.craft.quaternion.copy(tow.inverse).multiply(new THREE.Quaternion().setFromAxisAngle(UP, pose.yaw));
    tow.yaw = pose.yaw;
    const walking = !['wait', 'lift', 'down'].includes(pose.kind);
    // The marshal walks the floor ahead of the nose, facing the way the ship is going, kept in the
    // lane or the plaza: it never walks in among the ships or onto the dais.
    const nose = new THREE.Vector3(Math.sin(pose.yaw), 0, Math.cos(pose.yaw));
    const spot = new THREE.Vector3(at.x, 0, at.z).addScaledVector(nose, tow.size.fore + 4.5);
    const r = Math.hypot(spot.x, spot.z - CZ);
    const inLane = Math.abs(spot.x) < STREET - 2 && spot.z > CZ + tow.ring - tow.size.fore;
    const most = Math.max(KEEP + 2, tow.ring - tow.size.fore - 3);
    const keep = !inLane && r > most ? most : r < KEEP + 1.5 ? KEEP + 1.5 : r;
    if (keep !== r) spot.set(spot.x * (keep / Math.max(r, 0.1)), 0, CZ + (spot.z - CZ) * (keep / Math.max(r, 0.1)));
    const m = tow.marshal;
    if (m) {
      if (!m.placed) {
        m.group.position.copy(spot);
        m.placed = true;
      } else {
        m.group.position.lerp(spot, Math.min(1, dt * 4));
      }
      m.group.rotation.y = pose.yaw;
      m.legs.forEach((item, i) => {
        item.rotation.x = Math.sin(seconds * 8 + i * Math.PI) * 0.32 * (walking ? 1 : 0);
      });
      m.arms.forEach((item, i) => {
        item.rotation.x = -1.2 + Math.sin(seconds * 3 + i * Math.PI) * 0.6;
        item.rotation.z = (i ? -1 : 1) * (0.2 + 0.25 * Math.sin(seconds * 3));
      });
    }
    for (const item of tow.lifters) item.wash.material.opacity = 0.55 + 0.25 * Math.sin(seconds * 13 + item.group.position.x);
  }

  function finish(tow) {
    if (tow.inward) {
      // Square on its berth, exactly where the berth has it.
      tow.craft.position.set(0, 0, 0);
      tow.craft.quaternion.identity();
    }
    dock(tow);
    tow.done?.();
  }

  return {
    // Bring a ship out of the stores onto its berth along `way`: `craft` stands on its berth in
    // `anchor` when called, and is moved to the stores before the doors open.
    bring(craft, anchor, opts) {
      return start(craft, anchor, { ...opts, inward: true });
    },
    // Take a ship off its berth into the stores along `way`. `done` runs once the doors are shut on it.
    take(craft, anchor, opts) {
      return start(craft, anchor, { ...opts, inward: false });
    },
    // The ships being towed, so nothing else moves them.
    holds(craft) {
      return [...tows].some((tow) => tow.craft === craft);
    },
    // Stop towing a ship whose machine has gone dark: its droids go, and nothing is called.
    drop(craft) {
      for (const tow of [...tows]) if (tow.craft === craft) dock(tow);
    },
    busy: () => tows.size > 0,
    // Skip to the end (the owner pressed Skip): every ship on its way in stands on its berth and
    // every ship on its way out is gone into the stores, at once. The doors then shut at their pace.
    rush() {
      for (const tow of [...tows]) finish(tow);
      lane = null;
    },
    // What each tow is doing, for checking from the console: its leg, how far into it, where
    // the hull is, whether it has the lane, and the doors.
    peek: () => [...tows].map((tow) => ({ hull: tow.craft.uuid, inward: tow.inward, leg: tow.leg < 0 ? 'wait' : tow.legs[tow.leg]?.kind ?? 'end', t: +tow.t.toFixed(2), at: tow.at.toArray().map((v) => +v.toFixed(1)), lane: lane === tow, door: +door.open.toFixed(2) })),
    tick(dt, seconds) {
      if (lane && !tows.has(lane)) lane = null;
      for (const tow of [...tows]) {
        join(tow);
        // One tow at a time has the lane, the whole way.
        if (!lane) lane = tow;
        if (lane !== tow) {
          // Not its turn: one in the stores stays out of sight, one on its berth stays put.
          tow.craft.visible = !tow.inward;
          if (tow.marshal) tow.marshal.group.visible = !tow.inward;
          continue;
        }
        tow.craft.visible = true;
        if (tow.marshal) tow.marshal.group.visible = true;
        if (tow.leg < 0) {
          // Coming in: waiting in the stores for the doors. Going out: lifting off its berth.
          if (tow.inward) {
            if (door.open >= 0.999) tow.leg = 0;
          } else {
            tow.settle = Math.max(0, tow.settle - dt / SETTLE);
            if (tow.settle === 0) tow.leg = 0;
          }
          tow.t = 0;
        } else if (tow.leg < tow.legs.length) {
          tow.t += dt;
          const leg = tow.legs[tow.leg];
          // Going in, it waits short of the doorway, halfway along the last leg, until the doors are open.
          if (!tow.inward && tow.leg === tow.legs.length - 1 && door.open < 0.999) tow.t = Math.min(tow.t, leg.seconds * 0.5);
          if (tow.t >= leg.seconds) {
            tow.leg += 1;
            tow.t = 0;
          }
        } else if (tow.inward) {
          tow.settle = Math.min(1, tow.settle + dt / SETTLE);
          if (tow.settle === 1) {
            finish(tow);
            continue;
          }
        } else {
          tow.t += dt;
          if (door.open <= 0.001 && tow.t > 0.6) {
            finish(tow);
            continue;
          }
        }
        // The doors are wanted open while the hull is in the doorway or near it, and by a hull going
        // in that has come to where it waits for them: a short one is not near enough there.
        const end = tow.leg >= tow.legs.length;
        const waiting = !tow.inward && tow.leg === tow.legs.length - 1 && tow.t >= tow.legs[tow.leg].seconds * 0.5;
        tow.door = !(end && !tow.inward) && (tow.at.z + tow.size.aft > NEAR - 30 || (tow.inward && tow.leg < 0) || waiting);
        const moving = tow.leg >= 0 && !end;
        place(tow, dt, seconds, poseAt(tow), moving ? Math.sin(seconds * 2.1) * 0.05 : 0);
      }
      const wanted = !!lane && tows.has(lane) && lane.door;
      return door.drive(wanted ? 1 : 0, dt, seconds) || tows.size > 0;
    },
  };
}
