// For the sortie paths tests (sortiepaths*.test.mjs): every ship's take-off and homecoming
// through one hangar, flown through the real sorties.js and sampled every frame (flightkit.mjs).
// Three things are read from each frame: whether the hull, with the air it keeps for its size,
// comes near anything of the hall; whether it flies nose first; and whether the camera that
// watches it from outside (hangareye.js) has a clear sight of it.
const K = await import('./flightkit.mjs');
const { createHangarEye, blocking, sightOfCraft } = await import('./hangareye.js');
const { THREE, SHIPS, STORYBOARD, BAYS } = K;

// The hangars flown: 0 the storyboard's, then the fleet shuffled into the bays (seeded, so the
// same hangar each time).
export function hangar(index) {
  if (!index) return STORYBOARD;
  let seed = 20261128;
  const chance = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let docked = null;
  for (let k = 0; k < index; k += 1) {
    const pick = SHIPS.map((ship) => ship.id).sort(() => chance() - 0.5);
    docked = {};
    let i = 0;
    for (const [slot, n] of Object.entries(BAYS)) {
      docked[slot] = pick.slice(i, i + n);
      i += n;
    }
  }
  return docked;
}
export const named = (index) => (index ? `shuffled hangar ${index}` : 'the storyboard hangar');
export const first = (list) => `${list.length} frames, first: ${list.slice(0, 12).join(' | ')}`;

const DT = 1 / 60;
const ALONG = -0.02;                                // the nose along the way it moves, at the least (cosine), once under way

// Every frame of every flight in one hangar: what it struck, how its nose lay to its motion, and
// what stood in the camera's sight of it, as lists of what was wrong. `options` go to flyLayout
// (`only`: these ships).
export function fly(docked, options = {}) {
  const struck = [];
  const backward = [];
  const unseen = [];
  const watched = new Map();
  K.flyLayout(docked, (s) => {
    for (const hit of K.struck(s)) struck.push(`${s.id} ${s.state} t ${s.t.toFixed(2)}: ${hit}`);
    let w = watched.get(s.id);
    if (!w) {
      const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 4000);
      const bridge = !!SHIPS.find((spec) => spec.id === s.id)?.interior?.flight?.bridgeDeparture;
      w = { camera, eye: createHangarEye({ camera, aim: new THREE.Vector3() }), leg: null, at: null, t: null, bridge };
      watched.set(s.id, w);
    }
    // Nose first: from the moment it is under way out until it slows over its berth home.
    // (Its motion from one frame to the next: not across the time it was away.)
    if (w.at && s.t - w.t < DT * 1.5 && (s.state === 'outbound' || s.state === 'inbound')) {
      const v = s.at.clone().sub(w.at).divideScalar(DT);
      const away = Math.hypot(s.at.x - s.berth.x, s.at.z - s.berth.z);
      if (v.length() > 1 && away > 12 && v.normalize().dot(s.nose) < ALONG) backward.push(`${s.id} ${s.state} t ${s.t.toFixed(2)}: nose ${v.dot(s.nose).toFixed(2)} along its motion`);
    }
    w.at = s.at.clone();
    w.t = s.t;
    // The camera, as voyage.js runs it: a fresh shot leaving and again coming home, minding what
    // sorties.js says can stand in its way. A ship with a departure from its bridge is watched
    // from its bridge while it winds up and lifts, and from outside from there on (voyage.js
    // windowFlight).
    const leg = ['arriving', 'inbound', 'landing'].includes(s.state) ? 'home' : 'out';
    if (w.bridge && (s.state === 'winding' || s.state === 'lifting')) return;
    const field = s.track.sight().field;
    if (leg !== w.leg) {
      w.eye.reset();
      w.leg = leg;
      w.eye.frame(s.track, DT, true, field, s.plan.wall);
    } else {
      w.eye.frame(s.track, DT, false, field, s.plan.wall);
    }
    if (w.eye.shot !== 'ahead' && s.track.at.z > K.B.CZ - K.B.HALL - 10) {
      const hit = blocking(field, sightOfCraft(w.camera.position, s.track));
      if (hit.length) unseen.push(`${s.id} ${s.state} (${w.eye.shot} shot) t ${s.t.toFixed(2)}: ${hit.join(', ')}`);
    }
  }, options);
  return { struck, backward, unseen };
}

// The three tests on one hangar.
export function testHangar(test, assert, index) {
  const flown = fly(hangar(index));
  test(`${named(index)}: leaving and coming home, no hull comes within the air it keeps of anything in the hall`, () => {
    assert.equal(flown.struck.length, 0, first(flown.struck));
  });
  test(`${named(index)}: under way through the hangar, every ship flies nose first`, () => {
    assert.equal(flown.backward.length, 0, first(flown.backward));
  });
  test(`${named(index)}: the camera watching a ship leave or come home always has a clear sight of it`, () => {
    assert.equal(flown.unseen.length, 0, first(flown.unseen));
  });
}
