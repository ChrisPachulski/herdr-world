// The pilots: one figure for each ship that holds a space with a session, out on the deck by its
// berth while the ship is home. A pilot wears no state colour. It notices the owner: one who comes
// within NOTICE metres it turns to, salutes once and keeps facing, standing easy, while they stay,
// and it goes back to what it was doing when they leave. It can be faced as a ship is (aimed), and F
// on it opens its ship's session (hud.js); while that window is open it stays turned to the owner
// and idles (attend). It idles, strolls a few metres before its ship's nose, stops
// to look the ship over, and keeps off the ship, the floor its waiting session's projection
// stands on, the ramps, the droids and the owner. What it does follows its ship's most urgent
// session, by gesture alone: working, it is busy at the ship; needing the owner, it stands turned
// to the owner and salutes, again after its own SALUTE_GAP; standing by, it strolls. When the ship takes off its pilot goes with
// it, and is back once the ship is home on its berth.
//
// The figure is read once (figure.js) and each pilot is a copy. It stands by the original-design
// ships only (ORIGINALS); a guest ship has its own one or two figures when the cast names them
// (figure.cast, by ship id) and nobody otherwise; two by one ship keep off each other's spots and hold for each
// other. Each pilot walks at the pace its own figure's walk clip measures (gait), at the hall's
// scale, and the clip is played faster or slower with the pilot's speed, so a planted foot stays
// where it was put down. Each stands as tall as its own file makes it, times the hall's scale.
//
// No two pilots move as one. Each has its own steady random stream, seeded from its key (streamOf),
// that times all it does: it plays its standing clips at its own rate (RATE) from a point of their
// length drawn as each starts, picks one of its figure's idles or looks each time it starts one
// (never the last when there are two or more), plays a habit of its figure's now and then while it
// idles or works or waits between calls, at work goes from one of its looks, idles and work clips to another in turns of
// its own length (WORK_TURN), and starts a greeting after a delay of its own, apart from another
// pilot of its ship. Called by its ship, it salutes, or salutes and greets by turns when its figure
// has a greet of its own. One with no spot to stroll to picks its idle again each time it idles on,
// and one time in three looks the ship over instead.
import { THREE, basic } from '../../storyboard/rig.js';
import { EYE, rampRect, foreOf, rectOf, PAINTED } from '../bowl.js';
import { known } from '../words.js';
import { standAt, within } from '../floorplan.js';
import { copyOf, clipsOfKind, kindOf } from './figure.js';
import { SHIPS } from '../ships/index.js';
import { hullStruck } from '../facing.js';

// The original-design ships, whose pilot is the one figure (pilot.glb, the astronaut): the first
// twelve of the stable, as ships/index.js keeps them. Every other ship is a guest, modelled on a
// film, show or game, and has a pilot only when the cast names one for it (figure.js CAST).
export const ORIGINALS = new Set(SHIPS.slice(0, 12).map((ship) => ship.id));

// The figures that stand by a ship, by its id: the cast's for it when the cast names it (none when
// its files did not load), else the one figure for an original-design ship, else nobody.
export function crewOf(id, figure) {
  if (figure.cast?.has(id)) return figure.cast.get(id);
  return ORIGINALS.has(id) ? [figure] : [];
}

export const SCALE = EYE / 1.7;                     // the hall is built to an eye 2.3 m up, as the droids are (crew.js)
const RADIUS = 0.45;                                // metres of floor a pilot keeps round its feet, at the hall's scale
export const HEAVY = 40000;                         // triangles over which a figure is drawn in the owner's view only
export const PEOPLE = 6;                            // the layer such a figure is drawn on: the owner's camera sees it, the curved glass's probes (layers 0 and 2) do not
export const LINE = 0.65;                                  // metres a pilot's middle keeps inside its ship's painted box: its saluting elbow reaches 0.6 m out, at the hall's scale
const HIGH = 60;                                    // metres over the floor the rays that find a ship's hull over a place start from, over any hull
const BODY = 0.3;                                   // the owner's half width, kept from a pilot by the walker
const TURN = 2.6;                                   // radians a second a pilot turns
const AHEAD = 1.8;                                  // metres: a droid, the owner or another pilot this near ahead holds it up
const SHY = 1.8;                                    // metres: a droid this near a standing pilot moves it on
const STAY = { idle: [3, 8], look: [6, 10] };       // seconds spent idling, and looking the ship over
const WORK_PLACE = 1.7;                             // metres before the nose a working pilot stands at the ship
const SQUARE = 0.25;                                // radians: a pilot turns to its way on the spot until it faces it this nearly, so it never turns on a planted foot
const NOTICE = 12;                                  // metres: the owner this near, on the pilot's floor, is noticed and saluted
const FORGET = 15;                                  // metres: the owner this far again is let go, so the edge does not flicker
const REACH = 110;                                  // metres: the furthest a pilot is faced from, as a ship is (facing.js REACH)
const GIRTH = 0.4;                                  // metres: the radius of the upright cylinder the line of sight strikes a pilot by
const SLACK = Math.tan((2.5 * Math.PI) / 180);      // the dot this near a pilot's body, as a share of its distance, takes it when it strikes nothing plainer
export const SALUTE_GAP = [8, 14];                  // seconds between salutes to the owner while the pilot's ship needs them, each pilot its own
export const GREET_DELAY = [0.2, 1.4];              // seconds from noticing the owner (or a salute falling due) to starting the greeting, drawn each time
export const GREET_APART = 0.5;                     // seconds at least between the greetings of two pilots of one ship
export const RATE = [0.9, 1.1];                     // the rate a pilot plays its standing clips at, each pilot its own
export const HABIT_AFTER = [6, 20];                 // seconds of idling before a habit, drawn again after each
export const CALL_CLEAR = 1;                        // seconds before a call falls due in which a calling pilot plays no habit
const HABIT_ROOM = 2;                               // seconds at least left before then for a calling pilot to start one
export const WORK_TURN = [6, 12];                   // seconds a working pilot plays one of its clips before it takes up another, drawn each turn
const LOOPS = new Set(['idle', 'look', 'work', 'ease']);   // the kinds of clip that loop while a pilot stands: started at a point of their own and played at its rate
const TRIES = 12;                                   // spots a strolling pilot tries for one it can walk to straight
const APART = 1.4;                                  // metres: a spot this near where another pilot of the same ship stands or goes is taken
const CLIP = { idle: 'idle', look: 'look', work: 'work' };   // the clip for what a standing pilot is doing

// What a ship's sessions ask of its pilot: 'ask' when one needs the owner, else 'work' when one
// is working, else 'free'. Finished and unsure sessions ask nothing of it, so a ship with one
// working session is busy though words.js ranks a finished one above it.
export function moodOf(statuses) {
  const seen = new Set(statuses.map(known));
  if (seen.has('blocked')) return 'ask';
  if (seen.has('working')) return 'work';
  return 'free';
}

// The ships that have a pilot out: each that holds a space with a session, standing still on its
// berth and not flying. spaces is fleet.spaces(), berths fleet.berths(), flight(key) sorties.track.
// Gives [{ key, berth, mood }].
export function wanted(spaces, berths, flight) {
  const out = [];
  for (const space of spaces) {
    const statuses = space.workspaces.flatMap((workspace) => workspace.agents.map((agent) => agent.status));
    if (!statuses.length) continue;
    const docked = berths.find((item) => item.machine + ':' + item.id === space.berth);
    if (!docked || !docked.berth || !docked.still) continue;
    const state = flight(space.berth)?.state;
    if (state && state !== 'docked') continue;
    out.push({ key: space.berth, berth: docked.berth, mood: moodOf(statuses) });
  }
  return out;
}

// A point in a berth's own frame (x across, z out of the nose) in the world.
export function onBerth(berth, lx, lz) {
  const c = Math.cos(berth.yaw);
  const s = Math.sin(berth.yaw);
  return { x: berth.x + lx * c + lz * s, z: berth.z - lx * s + lz * c };
}

// What stands on the floor before a berth's nose while one of its sessions waits (fleet.js
// hologram), the projection's emitter and the beacon's post, and where the droids work on a
// floor ship, as circles in the world.
function fixtures(berth) {
  const f = berth.foot;
  const mid = (f.minX + f.maxX) / 2;
  const s = foreOf(berth);
  const nose = f.maxZ + (berth.nose - s.r);
  const lip = f.maxZ + 0.75;
  const foot = berth.tier ? [mid + s.w / 2 + 0.9, lip] : [mid, nose + 1.7];
  const beacon = berth.tier ? [mid - s.w / 2 - 0.9, lip] : [mid + 3.2 + 0.9, nose + 1.1];
  // Where the droids stop to work on the ship before its nose (crew.js survey), kept clear for them.
  const job = berth.tier ? [] : [[[mid, f.maxZ + 2.2], 1.6]];
  return [[foot, 0.55], [beacon, 0.1], ...job].map(([[lx, lz], r]) => {
    const at = onBerth(berth, lx, lz);
    return { kind: 'circle', at: [at.x, at.z], r: r + RADIUS + 0.25 };
  });
}

// The walker's floor plan with a berth's own block lifted: inside its painted box a pilot may stand
// where the hull itself is not (clear), though the owner is kept off the hull's whole footprint.
const lifted = new WeakMap();
function without(walk, berth) {
  const own = rectOf(berth, 0.6);
  const key = own.at.join() + ',' + own.turn;
  if (!lifted.has(walk)) lifted.set(walk, new Map());
  const seen = lifted.get(walk);
  if (!seen.has(key)) {
    const same = (block) => block.kind === 'rect' && block.turn === own.turn && Math.abs(block.at[0] - own.at[0]) < 1e-6 && Math.abs(block.at[1] - own.at[1]) < 1e-6;
    seen.set(key, { ...walk, areas: walk.areas.map((area) => ({ ...area, blocks: (area.blocks ?? []).filter((block) => !same(block)) })) });
  }
  return seen.get(key);
}

// Whether a pilot may stand at (x, z) on a berth's floor (y): inside the box painted round its
// ship, LINE metres in from the line; on the walker's floor there at that height with RADIUS to
// spare all round, its own ship's footprint aside; clear of its ship's hull itself (clear(x, z),
// the hull's own meshes in the page); off every ramp and clear of what stands before the nose.
export function standable(walk, plan, berth, x, z, avoid = fixtures(berth), clear = () => true) {
  if (!walk) return false;
  if (!within(rectOf(berth, PAINTED - LINE), x, z)) return false;
  const y = berth.y;
  const floor = without(walk, berth);
  const ring = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [0.7, -0.7], [-0.7, 0.7], [-0.7, -0.7]];
  for (const [u, v] of ring) {
    const at = standAt(floor, x + u * RADIUS, z + v * RADIUS, y);
    if (!at || Math.abs(at.y - y) > 0.05) return false;
  }
  if ((plan?.ramps ?? []).some((ramp) => within(rampRect(ramp, 1.5), x, z) || within({ ...rampRect(ramp, 1.5), half: [ramp.half + 1.2, (ramp.to + 1.5 - ramp.from) / 2 + 1.2] }, x, z))) return false;
  if (avoid.some((shape) => within(shape, x, z))) return false;
  return clear(x, z);
}

// Whether a pilot may walk straight from a to b: every quarter metre of the way standable.
export function clearWay(walk, plan, berth, a, b, avoid = fixtures(berth), clear = () => true) {
  const far = Math.hypot(b.x - a.x, b.z - a.z);
  const parts = Math.max(1, Math.ceil(far / 0.25));
  for (let i = 1; i <= parts; i += 1) {
    if (!standable(walk, plan, berth, a.x + ((b.x - a.x) * i) / parts, a.z + ((b.z - a.z) * i) / parts, avoid, clear)) return false;
  }
  return true;
}

// Whether a ship's hull leaves a pilot's place clear: rays down from high over the middle and 0.3 m
// round it strike none of its meshes before the floor (facing.js hullStruck). A ray that starts
// inside a hull strikes nothing, so they start high; and so a place under a wing, however high,
// counts as taken. Asked once a place, a tenth of a metre apart.
export function hullClear(hull, floorY) {
  const seen = new Map();
  const ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
  return (x, z) => {
    if (!hull) return true;
    const key = Math.round(x * 10) + ',' + Math.round(z * 10);
    if (!seen.has(key)) {
      let free = true;
      for (const [dx, dz] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) {
        ray.origin.set(x + dx, floorY + HIGH, z + dz);
        if (hullStruck(ray, hull, HIGH - 0.03) !== null) free = false;
        if (!free) break;
      }
      seen.set(key, free);
    }
    return seen.get(key);
  };
}

// The places a pilot stops at by its ship, all inside its painted box: a ring round the hull's
// footprint, half a metre out, which no hull reaches into, and places under the hull's
// footprint where the hull leaves the floor clear (beside a nose, under a wing), each standable.
// Each looks at the ship's middle. The one marked work, the nearest the middle of the nose, is
// where it works.
export function spotsOf(walk, plan, berth, clear = () => true) {
  const f = berth.foot;
  const mid = (f.minX + f.maxX) / 2;
  const avoid = fixtures(berth);
  const middle = onBerth(berth, mid, (f.minZ + f.maxZ) / 2);
  const out = [];
  const add = (lx, lz) => {
    const at = onBerth(berth, lx, lz);
    if (standable(walk, plan, berth, at.x, at.z, avoid, clear)) out.push({ x: at.x, z: at.z, look: middle, rank: f.maxZ + PAINTED - lz + Math.abs(lx - mid) * 0.5 });
  };
  const ring = PAINTED - LINE - 0.1;                 // out from the footprint
  for (let lx = f.minX - ring; lx <= f.maxX + ring + 1e-6; lx += 0.6) {
    add(lx, f.maxZ + ring);
    add(lx, f.minZ - ring);
  }
  for (let lz = f.minZ - ring + 0.6; lz <= f.maxZ + ring - 0.6 + 1e-6; lz += 0.6) {
    add(f.minX - ring, lz);
    add(f.maxX + ring, lz);
  }
  // Under the footprint, within 3 m of its edge, where the hull is clear.
  for (let lx = f.minX + 0.3; lx <= f.maxX - 0.3; lx += 0.6) {
    for (let lz = f.minZ + 0.3; lz <= f.maxZ - 0.3; lz += 0.6) {
      if (Math.min(lx - f.minX, f.maxX - lx, lz - f.minZ, f.maxZ - lz) <= 3) add(lx, lz);
    }
  }
  out.sort((a, b) => a.rank - b.rank);
  if (out.length) out[0].work = true;
  return out;
}

// The pilot the line from origin along dir (a unit vector) is on, each body an upright cylinder
// { x, z, y, h } of GIRTH round its feet, within most metres: { body, reach, exact } or null. A body
// the line strikes is exact, the nearest first; else the one it passes nearest, by angle, within
// SLACK of its distance (the dot near the figure takes it), which is not exact.
export function aimAt(origin, dir, bodies, most = REACH) {
  let struck = null;
  let near = null;
  for (const body of bodies) {
    const ox = origin.x - body.x;
    const oz = origin.z - body.z;
    const a = dir.x * dir.x + dir.z * dir.z;
    // Struck: where the line is inside the cylinder and between its foot and its top.
    let lo = -Infinity;
    let hi = Infinity;
    let inside = true;
    if (a > 1e-9) {
      const b = 2 * (ox * dir.x + oz * dir.z);
      const c = ox * ox + oz * oz - GIRTH * GIRTH;
      const disc = b * b - 4 * a * c;
      if (disc < 0) inside = false;
      else {
        lo = (-b - Math.sqrt(disc)) / (2 * a);
        hi = (-b + Math.sqrt(disc)) / (2 * a);
      }
    } else if (ox * ox + oz * oz > GIRTH * GIRTH) inside = false;
    if (inside && Math.abs(dir.y) > 1e-9) {
      const t0 = (body.y - origin.y) / dir.y;
      const t1 = (body.y + body.h - origin.y) / dir.y;
      lo = Math.max(lo, Math.min(t0, t1));
      hi = Math.min(hi, Math.max(t0, t1));
    } else if (inside && (origin.y < body.y || origin.y > body.y + body.h)) inside = false;
    const reach = Math.max(lo, 0);
    if (inside && reach <= hi && reach <= most) {
      if (!struck || reach < struck.reach) struck = { body, reach, exact: true };
      continue;
    }
    // Passed near: where the line comes nearest the body's upright axis.
    if (a <= 1e-9) continue;
    const t = -(ox * dir.x + oz * dir.z) / a;
    if (t <= 0 || t > most) continue;
    const side = Math.hypot(ox + dir.x * t, oz + dir.z * t);
    const y = origin.y + dir.y * t;
    const off = Math.hypot(side, Math.max(0, body.y - y, y - body.y - body.h));
    if (off <= Math.max(GIRTH, t * SLACK) && (!near || off / t < near.angle)) near = { body, reach: t, exact: false, angle: off / t };
  }
  if (struck) return struck;
  return near && { body: near.body, reach: near.reach, exact: false };
}

// Whether a pilot the dot is on (aimed) takes the aim from what else the line strikes: solid is the
// nearest hull, name or podium struck that the owner does not stand inside, sign the reach of a
// waiting session's projection struck (Infinity for none). Struck, it is faced when nearer than
// both; only near it, when nearer than solid and no projection is struck.
export function takesAim(man, solid, sign = Infinity) {
  if (!man || man.reach >= solid) return false;
  return man.exact ? man.reach < sign : sign === Infinity;
}

// The session a ship's pilot opens: its first pilot (index 0) the ship's lead (the session that has
// needed the owner longest, else the first: hud.js shipLead), its second the session after the
// lead in the ship's order if there is another, else the lead.
export function pilotOpens(index, sessions, lead) {
  if (!index || sessions.length < 2) return lead;
  const at = sessions.findIndex((entry) => entry === lead || (entry?.key !== undefined && entry.key === lead?.key));
  return sessions[(at + 1) % sessions.length] ?? lead;
}

// A steady random stream from a string (a pilot's key): FNV-1a's hash of it seeds mulberry32. The
// same key gives the same numbers on every load; two keys give two streams.
export function streamOf(key) {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i += 1) hash = Math.imul(hash ^ key.charCodeAt(i), 16777619);
  let roll = hash >>> 0;
  return () => {
    roll = (roll + 0x6d2b79f5) >>> 0;
    let t = roll;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = ([low, high], chance) => low + chance() * (high - low);

// What a pilot keeps for its life from its key: its stream, the rate it plays its standing clips at
// and the gap between its salutes to an owner its ship needs.
export function natureOf(key) {
  const chance = streamOf(key);
  return { chance, rate: between(RATE, chance), gap: between(SALUTE_GAP, chance) };
}

// One of names, never last when there are two or more; null for none.
export function pickClip(names, last, chance) {
  const choices = names.length > 1 ? names.filter((name) => name !== last) : names;
  return choices.length ? choices[Math.floor(chance() * choices.length)] : null;
}

// When a greeting asked for at seconds starts: after the pilot's own delay (GREET_DELAY), or at once
// for the next salute of a run of them (delay false, so the gap between them is the pilot's own),
// and at least GREET_APART from the start of any other greeting of its ship's pilots (others).
export function greetStart(seconds, chance, others = [], delay = true) {
  let at = seconds + (delay ? between(GREET_DELAY, chance) : 0);
  for (const other of [...others].sort((a, b) => a - b)) if (Math.abs(at - other) < GREET_APART) at = other + GREET_APART;
  return at;
}

function turnTo(now, want, most) {
  const gap = Math.atan2(Math.sin(want - now), Math.cos(want - now));
  return now + Math.max(-most, Math.min(most, gap));
}

const SHADE = new THREE.CircleGeometry(0.42, 18);

// The pilots in the hall. figure is a read figure (figure.js readFigure); sources gives what they
// follow each frame: { spaces, berths, flight, walk, plan, droids } (fleet.js, sorties.js, crew.js).
export function createPilots(scene, figure, sources, camera) {
  const paceOf = (f) => f.gait.speed * SCALE;       // metres a second on the deck that a figure's walk clip's stride agrees with
  const pace = paceOf(figure);
  const pilots = new Map();
  const spare = new Map();                          // copies of each figure put by, for the next ship that wants one
  camera.layers.enable(PEOPLE);
  let attended = null;                              // the key of the pilot whose session's window is open
  const crew = (key) => crewOf(key.slice(key.indexOf(':') + 1), figure);
  const shadeMaterial = basic('#000000', { opacity: 0.34, depthWrite: false });
  const kinds = new WeakMap();                      // each figure's clips by kind, worked out once
  const ofKind = (figure, kind) => {
    if (!kinds.has(figure)) kinds.set(figure, new Map());
    const seen = kinds.get(figure);
    if (!seen.has(kind)) seen.set(kind, clipsOfKind(figure.clips, kind));
    return seen.get(kind);
  };
  const feetAt = new THREE.Vector3();
  const slides = { steps: 0, total: 0, most: 0 };   // what the planted feet did on the deck, steady walking only

  function make(key, ship, own) {
    const copy = spare.get(own)?.pop() ?? copyOf(own);
    // A heavy figure (a ship's own, over HEAVY triangles) is drawn in the owner's view alone: not
    // in the curved glass's probes (its layer) nor in the picture three draws for a glass hull
    // (transmission.js, viewOnly). It throws no shadow, as no figure does.
    if (own.triangles > HEAVY) copy.root.traverse((part) => part.isMesh && (part.layers.set(PEOPLE), (part.userData.viewOnly = true)));
    if (!copy.shade) {
      copy.root.scale.setScalar(SCALE);
      copy.shade = new THREE.Mesh(SHADE, shadeMaterial);
      copy.shade.rotation.x = -Math.PI / 2;
      copy.shade.position.y = 0.015 / SCALE;
      copy.root.add(copy.shade);
    }
    scene.add(copy.root);
    const low = (own.gait.low ?? 0) * SCALE;        // the feet's lowest, over the floor, when planted
    const { chance, rate, gap } = natureOf(key);
    const pilot = { engaged: null, before: null, greeted: false, greetAt: -Infinity, greetUntil: -Infinity, greetClip: 'salute', key, ship, figure: own, pace: paceOf(own), low, copy, x: 0, z: 0, y: 0, heading: 0, speed: 0, state: 'idle', until: 0, goal: null, purpose: null, spots: [], spotKey: '', held: 0, mood: 'free', plants: [null, null], gaps: { droid: Infinity },
      chance, rate, gap, kind: 'idle', chosen: {}, last: {}, idled: 0, habitAfter: between(HABIT_AFTER, chance), habit: null, habitUntil: -Infinity, turn: null, turnUntil: -Infinity, lastCall: null };
    for (const [name, action] of copy.actions) action.timeScale = LOOPS.has(kindOf(name)) ? rate : 1;
    pilot.chosen.idle = pick(pilot, 'idle');
    copy.start(pilot.chosen.idle ?? 'idle', chance());
    return pilot;
  }

  // One of the pilot's figure's clips of a kind, never the one of that kind it played last when there are two or more.
  function pick(pilot, kind) {
    const name = pickClip(ofKind(pilot.figure, kind), pilot.last[kind], pilot.chance);
    pilot.last[kind] = name;
    return name;
  }

  function drop(pilot) {
    pilot.copy.root.removeFromParent();
    pilot.copy.mixer.stopAllAction();
    pilot.copy.play('idle', 0);
    if (!spare.has(pilot.figure)) spare.set(pilot.figure, []);
    spare.get(pilot.figure).push(pilot.copy);
    pilots.delete(pilot.key);
  }

  // The spots before a berth, worked out again when the berth or the floor changes.
  function spotsFor(pilot, berth, walk, plan, ships) {
    const key = [berth.x, berth.z, berth.y, berth.yaw].map((v) => v.toFixed(2)).join();
    if (key !== pilot.spotKey || walk !== pilot.walkSeen) {
      const hull = (ships ?? []).find((ship) => ship.key === pilot.ship)?.hull ?? null;
      pilot.clear = hullClear(hull, berth.y);
      pilot.spots = spotsOf(walk, plan, berth, pilot.clear);
      pilot.spotKey = key;
      pilot.walkSeen = walk;
    }
  }

  function send(pilot, goal, purpose) {
    pilot.goal = goal;
    pilot.purpose = purpose;
    pilot.state = 'walk';
    pilot.held = 0;
  }

  // Whether a spot is where another pilot of the same ship stands or is going.
  function taken(pilot, spot) {
    for (const other of pilots.values()) {
      if (other === pilot || other.ship !== pilot.ship) continue;
      if (Math.hypot(other.x - spot.x, other.z - spot.z) < APART) return true;
      if (other.state === 'walk' && other.goal && Math.hypot(other.goal.x - spot.x, other.goal.z - spot.z) < APART) return true;
    }
    return false;
  }

  // What to do next, by the ship's mood and what the pilot has just done.
  function decide(pilot, berth, seconds, source) {
    const lookedOn = pilot.lookedOn;
    pilot.lookedOn = false;
    const spots = pilot.spots;
    if (!spots.length) {
      pilot.state = 'idle';
      pilot.until = seconds + 4;
      return;
    }
    const here = { x: pilot.x, z: pilot.z };
    const reach = (spot) => clearWay(source.walk, source.plan, berth, here, spot, undefined, pilot.clear);
    if (pilot.mood === 'work' || pilot.mood === 'ask') {
      const place = spots.find((spot) => spot.work && !taken(pilot, spot)) ?? spots.find((spot) => !taken(pilot, spot)) ?? spots[0];
      if (Math.hypot(place.x - pilot.x, place.z - pilot.z) > 0.3 && reach(place)) return send(pilot, place, pilot.mood);
      pilot.state = pilot.mood;
      pilot.until = seconds + 3;
      return;
    }
    if (pilot.state === 'walk' || pilot.state === 'idle' || lookedOn) {
      // Up to TRIES spots in the pilot's own order, each tried once: a pilot in a corner by its hull
      // reaches few of them straight, and four tries left one there for a minute.
      const near = spots.filter((spot) => Math.hypot(spot.x - pilot.x, spot.z - pilot.z) > 1.2 && !taken(pilot, spot));
      for (let tries = 0; tries < TRIES && near.length; tries += 1) {
        const [spot] = near.splice(Math.floor(pilot.chance() * near.length), 1);
        if (reach(spot)) return send(pilot, spot, pilot.chance() < 0.6 ? 'look' : 'idle');
      }
    }
    // Idling on where it stands (no spot to go to): it picks its idle again, and one time in three
    // looks the ship over instead, so a pilot with no room still varies.
    if (pilot.state === 'idle') {
      pilot.renewed = (pilot.renewed ?? 0) + 1;
      if (pilot.renewed % 3 === 0 && ofKind(pilot.figure, 'look').length) {
        pilot.state = 'look';
        pilot.until = seconds + between(STAY.look, pilot.chance);
        pilot.lookedOn = true;                      // at its end it tries for a spot again, as an idle spell does
        return;
      }
      if (seconds - pilot.habitUntil > 0.1) pilot.kind = null;   // standing() picks its idle again; just back from a habit, it keeps the idle the habit returned to
    }
    pilot.state = 'idle';
    pilot.until = seconds + between(STAY.idle, pilot.chance);
  }

  // Something in the way ahead: the owner on the pilot's floor, a droid or another pilot.
  function blockedAhead(pilot, owner, droids) {
    const ahead = (x, z) => {
      const dx = x - pilot.x;
      const dz = z - pilot.z;
      const far = Math.hypot(dx, dz);
      return far < AHEAD && (Math.sin(pilot.heading) * dx + Math.cos(pilot.heading) * dz) / (far || 1) > 0.3;
    };
    if (Math.abs(owner.y - EYE - pilot.y) < 2 && ahead(owner.x, owner.z)) return true;
    if (droids.some((droid) => ahead(droid.x, droid.z))) return true;
    for (const other of pilots.values()) if (other !== pilot && ahead(other.x, other.z)) return true;
    return false;
  }

  // Engaged: greeting the owner who came near, or attending while its session's window is open.
  // What it was doing is kept and taken up again when it is let go.
  function engage(pilot, why, seconds) {
    if (!pilot.engaged) pilot.before = { state: pilot.state, goal: pilot.goal, purpose: pilot.purpose, until: pilot.until };
    if (why === 'greet' && pilot.engaged !== 'greet' && !pilot.greeted) greet(pilot, seconds, 'greet');
    if (why === 'greet') pilot.greeted = true;
    pilot.engaged = why;
    pilot.state = why;
    pilot.speed = 0;
  }

  // One greeting, then standing easy until the next is asked for: the figure's own greet clip when
  // it has one and clip is 'greet', else the salute. A call from a ship that needs the owner (clip
  // 'call') is the salute or, when the figure has its own greet, the salute and the greet by turns. It starts after the pilot's own delay and apart
  // from the greetings of the other pilots of its ship (greetStart), so none fire in unison.
  function greet(pilot, seconds, clip, delay = true) {
    if (clip === 'call') {
      const both = pilot.figure.clips.has('greet') && pilot.figure.clips.has('salute');
      clip = !both ? 'salute' : pilot.lastCall ? (pilot.lastCall === 'salute' ? 'greet' : 'salute') : pilot.chance() < 0.5 ? 'salute' : 'greet';
      pilot.lastCall = clip;
    }
    const others = [...pilots.values()].filter((other) => other !== pilot && other.ship === pilot.ship && other.greetUntil > seconds).map((other) => other.greetAt);
    pilot.greetClip = pilot.figure.clips.has(clip) ? clip : 'salute';
    pilot.greetAt = greetStart(seconds, pilot.chance, others, delay);
    pilot.greetUntil = pilot.greetAt + (pilot.figure.clips.get(pilot.greetClip)?.duration ?? 0);
  }

  function release(pilot, seconds) {
    Object.assign(pilot, pilot.before, { engaged: null, held: 0 });
    pilot.until = Math.max(pilot.until, seconds + 1);
    pilot.before = null;
  }

  function step(pilot, berth, dt, seconds, source, owner) {
    // The owner near, on the pilot's floor: noticed (a pilot whose ship needs them already faces
    // and salutes them, from any distance). Its session open: attended.
    const onFloor = Math.abs(owner.y - EYE - pilot.y) < 2;
    const near = onFloor ? Math.hypot(owner.x - pilot.x, owner.z - pilot.z) : Infinity;
    if (pilot.key === attended) engage(pilot, 'attend', seconds);
    else if (pilot.engaged === 'attend') release(pilot, seconds);
    if (!pilot.engaged && pilot.mood !== 'ask' && near < NOTICE) engage(pilot, 'greet', seconds);
    else if (pilot.engaged === 'greet' && (near > FORGET || pilot.mood === 'ask')) release(pilot, seconds);
    if (near > FORGET) pilot.greeted = false;     // greeted again only after the owner has gone and come back
    if (pilot.engaged) {
      pilot.speed = 0;
      pilot.heading = turnTo(pilot.heading, Math.atan2(owner.x - pilot.x, owner.z - pilot.z), TURN * dt);
      return;
    }
    const droids = pilot.y < 1 ? source.droids : [];
    const nearest = droids.reduce((best, droid) => Math.min(best, Math.hypot(droid.x - pilot.x, droid.z - pilot.z)), Infinity);
    pilot.gaps.droid = Math.min(pilot.gaps.droid, nearest);
    // A droid has come up to a pilot standing in its way: the pilot steps aside, to the spot
    // furthest from it that it can walk to.
    if (pilot.state !== 'walk' && nearest < SHY) {
      const droid = droids.find((item) => Math.hypot(item.x - pilot.x, item.z - pilot.z) === nearest);
      const away = [...pilot.spots].sort((a, b) => Math.hypot(b.x - droid.x, b.z - droid.z) - Math.hypot(a.x - droid.x, a.z - droid.z));
      const spot = away.find((item) => Math.hypot(item.x - droid.x, item.z - droid.z) > nearest + 1 && clearWay(source.walk, source.plan, berth, pilot, item, undefined, pilot.clear));
      if (spot) send(pilot, spot, 'idle');
    }
    if (pilot.state === 'walk') {
      const dx = pilot.goal.x - pilot.x;
      const dz = pilot.goal.z - pilot.z;
      const far = Math.hypot(dx, dz);
      if (far < 0.04) {
        pilot.speed = 0;
        pilot.state = pilot.purpose;
        pilot.until = seconds + (pilot.purpose === 'look' ? between(STAY.look, pilot.chance) : pilot.purpose === 'idle' ? between(STAY.idle, pilot.chance) : 3);
      } else {
        const want = Math.atan2(dx, dz);
        pilot.heading = turnTo(pilot.heading, want, TURN * dt);
        const off = Math.abs(Math.atan2(Math.sin(want - pilot.heading), Math.cos(want - pilot.heading)));
        const hold = blockedAhead(pilot, owner, droids);
        pilot.held = hold ? pilot.held + dt : 0;
        const top = hold || (off > SQUARE && pilot.speed < 0.05) ? 0 : pilot.pace * Math.min(1, Math.max(0.3, far / 0.8));
        pilot.speed += (top - pilot.speed) * Math.min(1, dt * 4);
        const move = Math.min(far, pilot.speed * dt);
        pilot.x += (dx / far) * move;                 // along the line that was found clear, whatever way the body faces
        pilot.z += (dz / far) * move;
        if (pilot.held > 2.5) {
          pilot.state = 'idle';
          pilot.until = seconds + 1;
        }
      }
    } else {
      pilot.speed = 0;
      // Standing: turned to the owner when its ship needs them, and saluting them every so often
      // (its own gap), else to the ship.
      // A salute falling due in a run of them comes at once; the first of a run (the gap long past) after its own delay.
      if (pilot.state === 'ask' && seconds > pilot.greetUntil + pilot.gap) greet(pilot, seconds, 'call', seconds - pilot.greetUntil - pilot.gap > 0.5);
      const look = pilot.state === 'ask' ? { x: owner.x, z: owner.z } : pilot.goal?.look ?? pilot.spots[0]?.look;
      if (look) pilot.heading = turnTo(pilot.heading, Math.atan2(look.x - pilot.x, look.z - pilot.z), TURN * 0.6 * dt);
      const moodChanged = (pilot.mood === 'free') !== (pilot.state === 'idle' || pilot.state === 'look') || (pilot.mood !== 'free' && pilot.state !== pilot.mood);
      if (seconds > pilot.until || moodChanged) decide(pilot, berth, seconds, source);
    }
  }

  // The clip a standing pilot plays for what it is doing: one of its figure's clips of that kind,
  // picked as it starts doing it; while it idles, now and then one of its figure's habits, played
  // once, back to the same idle after.
  function standing(pilot, dt, seconds) {
    if (pilot.state === 'work') return working(pilot, dt, seconds);
    const named = CLIP[pilot.state] ?? 'idle';
    const kind = ofKind(pilot.figure, named).length ? named : 'idle';
    if (kind !== pilot.kind) {
      pilot.kind = kind;
      pilot.habitUntil = -Infinity;
      pilot.chosen[kind] = pick(pilot, kind);
    }
    if (kind === 'idle' && pilot.state === 'idle') {
      const habit = habitual(pilot, dt, seconds);
      if (habit) return habit;
    }
    return pilot.chosen[kind] ?? 'idle';
  }

  // A habit of the pilot's figure when one is playing or falls due (after HABIT_AFTER seconds of
  // idling or working, counted together), else null.
  function habitual(pilot, dt, seconds) {
    if (!ofKind(pilot.figure, 'habit').length) return null;
    if (seconds < pilot.habitUntil) return pilot.habit;
    pilot.idled += dt;
    if (pilot.idled < pilot.habitAfter) return null;
    pilot.habit = pick(pilot, 'habit');
    pilot.habitUntil = seconds + pilot.figure.clips.get(pilot.habit).duration;
    pilot.until = Math.max(pilot.until, pilot.habitUntil);   // it finishes the habit before it moves on
    pilot.idled = 0;
    pilot.habitAfter = between(HABIT_AFTER, pilot.chance);
    return pilot.habit;
  }

  // A habit between a calling pilot's calls, by the rule an idling pilot keeps (habitual), else null:
  // none within CALL_CLEAR seconds before the next call falls due (one playing then is let go, back to
  // ease), and none started with less than HABIT_ROOM seconds left before that.
  function betweenCalls(pilot, dt, seconds) {
    const next = pilot.greetAt > seconds ? pilot.greetAt : pilot.greetUntil + pilot.gap;
    if (seconds >= next - CALL_CLEAR) {
      pilot.habitUntil = -Infinity;
      return null;
    }
    if (seconds >= pilot.habitUntil && next - CALL_CLEAR - seconds < HABIT_ROOM) return null;
    return habitual(pilot, dt, seconds);
  }

  // A pilot at work by its ship: in turns of its own length (WORK_TURN) one of its figure's looks,
  // idles and work clips, never the one of the turn before when there are two or more, and a habit
  // now and then as when it idles. It keeps its place and keeps facing the ship.
  function working(pilot, dt, seconds) {
    if (pilot.kind !== 'working') {
      pilot.kind = 'working';
      pilot.habitUntil = -Infinity;
      pilot.turnUntil = -Infinity;
    }
    const habit = habitual(pilot, dt, seconds);
    if (habit) return habit;
    if (seconds >= pilot.turnUntil) {
      const names = ['look', 'idle', 'work'].flatMap((kind) => ofKind(pilot.figure, kind));
      pilot.turn = pickClip(names, pilot.turn, pilot.chance) ?? 'idle';
      pilot.turnUntil = seconds + between(WORK_TURN, pilot.chance);
    }
    return pilot.turn;
  }

  // The clip for what the pilot is doing; the walk's rate follows the speed, so stride and speed agree.
  function animate(pilot, dt, seconds) {
    const copy = pilot.copy;
    const walking = pilot.speed > 0.02;
    // Facing the owner (greeting them, called by its ship, or its window open) it salutes, then
    // stands easy: square to them, feet together. The library's idle stands with one foot well
    // ahead of the other and turns the shoulders 30 to 60 degrees each way, so a pilot standing in
    // it looked mid-stride and turned away though it faced the owner.
    // Its greeting starts after its own delay; till then it turns to them standing easy.
    // Called by its ship, between calls it plays a habit now and then (betweenCalls).
    const facing = pilot.state === 'greet' || pilot.state === 'ask' || pilot.state === 'attend';
    if (facing && pilot.kind !== 'facing') pilot.habitUntil = -Infinity;
    if (walking || facing) pilot.kind = walking ? 'walk' : 'facing';
    const calling = pilot.greetAt <= seconds && seconds < pilot.greetUntil;
    const clip = walking ? 'walk' : facing ? (calling ? pilot.greetClip : (pilot.state === 'ask' && betweenCalls(pilot, dt, seconds)) || 'ease') : standing(pilot, dt, seconds);
    const name = copy.actions.has(clip) ? clip : 'idle';
    if (name !== copy.playing()) copy.play(name, walking ? 0.25 : 0.4, LOOPS.has(kindOf(name)) ? pilot.chance() : 0);
    const walk = copy.actions.get('walk');
    if (walk) walk.timeScale = walking ? pilot.speed / pilot.pace : 1;
    copy.mixer.update(dt);
    copy.root.position.set(pilot.x, pilot.y, pilot.z);
    copy.root.rotation.y = pilot.heading;
    // How far each planted foot moves on the deck while the walk is all that is played.
    const steady = walking && walk && walk.getEffectiveWeight() > 0.999 && pilot.held === 0;
    copy.root.updateMatrixWorld(true);
    copy.feet.forEach((foot, i) => {
      if (!foot) return;
      foot.getWorldPosition(feetAt);
      const down = steady && feetAt.y - pilot.y < pilot.low + 0.006 * SCALE;
      const plant = pilot.plants[i];
      if (down && !plant) pilot.plants[i] = { x: feetAt.x, z: feetAt.z, most: 0 };
      else if (down) plant.most = Math.max(plant.most, Math.hypot(feetAt.x - plant.x, feetAt.z - plant.z));
      else if (plant) {
        slides.steps += 1;
        slides.total += plant.most;
        slides.most = Math.max(slides.most, plant.most);
        pilot.plants[i] = null;
      }
    });
  }

  return {
    tick(dt, seconds) {
      if (!dt) return;
      const source = sources();
      const want = wanted(source.spaces, source.berths, source.flight).flatMap((item) => crew(item.key).map((own, i) => ({ ...item, ship: item.key, key: i ? item.key + '#' + (i + 1) : item.key, own })));
      const keys = new Set(want.map((item) => item.key));
      for (const pilot of [...pilots.values()]) if (!keys.has(pilot.key) || !crew(pilot.ship).includes(pilot.figure)) drop(pilot);
      const owner = camera.position;
      for (const { key, ship, own, berth, mood } of want) {
        let pilot = pilots.get(key);
        if (!pilot) {
          pilot = make(key, ship, own);
          pilots.set(key, pilot);
          spotsFor(pilot, berth, source.walk, source.plan, source.ships);
          const start = pilot.spots.find((spot) => spot.work && !taken(pilot, spot)) ?? pilot.spots.find((spot) => !taken(pilot, spot)) ?? pilot.spots[0];
          if (!start) {
            pilot.copy.root.visible = false;
            continue;
          }
          Object.assign(pilot, { x: start.x, z: start.z, y: berth.y, heading: Math.atan2(start.look.x - start.x, start.look.z - start.z), until: seconds + between(STAY.idle, pilot.chance) });
        } else spotsFor(pilot, berth, source.walk, source.plan, source.ships);
        pilot.copy.root.visible = pilot.spots.length > 0;
        if (!pilot.spots.length) continue;
        pilot.y = berth.y;
        pilot.mood = mood;
        // A spot that is no longer standable (the floor changed under it) sends the pilot back to the nearest that is.
        if (!standable(source.walk, source.plan, berth, pilot.x, pilot.z, undefined, pilot.clear) && pilot.state !== 'walk') {
          const near = [...pilot.spots].sort((a, b) => Math.hypot(a.x - pilot.x, a.z - pilot.z) - Math.hypot(b.x - pilot.x, b.z - pilot.z))[0];
          Object.assign(pilot, { x: near.x, z: near.z, state: 'idle', until: seconds + 2 });
        }
        step(pilot, berth, dt, seconds, source, owner);
        animate(pilot, dt, seconds);
      }
    },
    // The floor each pilot takes, for the walker (walker.js bodies), as the droids' do.
    bodies: () => [...pilots.values()].filter((pilot) => pilot.copy.root.visible).map((pilot) => ({ kind: 'circle', at: [pilot.x, pilot.z], r: RADIUS * 0.8 + BODY, low: pilot.y - 1, high: pilot.y + 3 })),
    // What each is doing, for a check from outside, and how far planted feet have moved on the deck.
    report() {
      return {
        pace: Number(pace.toFixed(3)),
        slide: { steps: slides.steps, mean: slides.steps ? Number((slides.total / slides.steps).toFixed(4)) : null, most: Number(slides.most.toFixed(4)) },
        pilots: [...pilots.values()].map((pilot) => ({ key: pilot.key, ship: pilot.ship, pace: Number(pilot.pace.toFixed(3)), rate: Number(pilot.rate.toFixed(3)), height: Number((pilot.figure.height * SCALE).toFixed(2)), state: pilot.state, clip: pilot.copy.playing(), mood: pilot.mood, x: Number(pilot.x.toFixed(2)), z: Number(pilot.z.toFixed(2)), y: pilot.y, speed: Number(pilot.speed.toFixed(2)), spots: pilot.spots.length, engaged: pilot.engaged, heading: Number(pilot.heading.toFixed(3)), shown: pilot.copy.root.visible, droid: Number(pilot.gaps.droid.toFixed(2)) })),
      };
    },
    where: () => [...pilots.values()],
    // The pilot the line from origin along dir strikes first: { key, ship, index, reach } or null.
    aimed(origin, dir, most = REACH) {
      const shown = [...pilots.values()].filter((pilot) => pilot.copy.root.visible);
      const hit = aimAt(origin, dir, shown.map((pilot) => ({ pilot, x: pilot.x, z: pilot.z, y: pilot.y, h: pilot.figure.height * SCALE })), most);
      if (!hit) return null;
      const { pilot } = hit.body;
      return { key: pilot.key, ship: pilot.ship, index: crew(pilot.ship).indexOf(pilot.figure), reach: hit.reach, exact: hit.exact };
    },
    // The pilot whose session's window is open (null when it closes): it stays turned to the owner.
    attend(key) {
      attended = key;
    },
  };
}
