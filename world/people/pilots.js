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
import { EYE, rampRect, foreOf, rectOf, PAINTED, paintedBy } from '../bowl.js';
import { known } from '../words.js';
import { standAt, within } from '../floorplan.js';
import { copyOf, clipsOfKind, kindOf, envelopeOf, workOnFigure, figureWork, fadeRoomOf, BINS } from './figure.js';
import { solidOf, solidBuilder, refreshSolid, poseOf, localOf, anyNear, CELL } from './solid.js';
import { CATALOG as SHIPS } from '../ships/catalog.js';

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
const OVER = 0.3;                                   // metres round a place within which nothing of its ship's hull, at any height, may stand over it
const MARGIN = 0.08;                                // metres a figure standing easy keeps from its ship past its own reach
const SKIN = 0.03;                                  // metres any other clip keeps from its ship past its reach: what lies between the vertices it is read from
const STRIDE = 0.125;                               // metres: a way is fitted for the walk at the middle of each piece this long, each fit holding for half a piece either way
const SWAY = 0.3;                                   // radians either side of a way's heading its walk is fitted at
const TIGHT = 0.1;                                  // radians either side of its heading a way's walk is fitted at when it does not fit SWAY either side (two of the room's 3-degree bearings)
const SQUARE_UP = 0.08;                             // radians: on such a tight way the pilot turns on the spot until it faces the way this nearly before its first step
const FADE_SLACK = 0.01;                             // metres a pilot may still drift while a cross-fade plays: one stopping under 0.02 m a second, slowing
const SETTLE = 0.15;                                // radians: a one-shot starts only once the pilot is turned this near where it turns to, and fits this far either side of its heading
const LOOK_AGAIN = 0.5;                             // seconds between two looks at whether a ship's parts have moved (solid.js refreshSolid)
const PACE = 60;                                    // ticks a second the work budgets below are set for: a slower tick does the work of the ticks it stands for
const CATCH_UP = 4;                                 // the most a slow tick's budgets grow, so a stalled tick never does more than four ticks' work at once
const POSES = 8;                                    // poses of the pilots' figures worked out a tick at PACE ticks a second (figure.js workOnFigure), about 3 ms in the page; grows with a slower tick, up to CATCH_UP times
const MAP_SHARE = 3000;                             // triangles of a ship's solid drawn a tick at PACE ticks a second (solid.js solidBuilder), about 4 ms in the page; grows with a slower tick, up to CATCH_UP times
// Both are counted in work for the length of the tick they are given, never in measured time, so the
// same run of tick lengths gives the same result, and so the same first place for a pilot, on any machine.
const FIRST = ['ease', 'walk', 'idle'];             // the clips a figure's room is worked out for first: its places need the one, its ways the other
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
const TRIES = 12;
const STARTS = 30;                                  // spots a pilot put out for the first time is asked to start at, for one with a way out                                   // spots a strolling pilot tries for one it can walk to straight
const WAY_WORK = 12;                                // units of ways worked out a tick at PACE ticks a second over all pilots (wayJob), under a millisecond: no decision fits a way itself; grows with a slower tick, up to CATCH_UP times
const LEAD = 3;                                     // ticks' way work the owner's nearest pilot not yet out has of its own each tick (waysWork), over and above the tick's: some 2 to 3 ms more while it is out of sight
const STAND_COST = 4;                               // units a quarter metre of a way stood on costs, against an eighth of a metre walked
const MOVES = 3;                                    // clip fits a tick at PACE ticks a second over all pilots asking whether one of a pilot's loops fits at a spot (movesWork); grows with a slower tick, up to CATCH_UP times
export const PLACES = 60;                           // candidates for places asked a tick at PACE ticks a second over all pilots (spotsJob, placesWork); grows with a slower tick, up to CATCH_UP times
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
// spare all round, its own ship's footprint aside; clear of its ship's hull itself (clear(x, z):
// in the hall a pilot's clearance, clearanceOf, from its ship's solid); off every ramp and clear
// of what stands before the nose.
export function standable(walk, plan, berth, x, z, avoid = fixtures(berth), clear = () => true) {
  if (!walk) return false;
  if (!within(rectOf(berth, paintedBy(berth) - LINE), x, z)) return false;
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

// Whether a pilot may walk straight from a to b: every quarter metre of the way standable, and,
// given stride(x, z, heading) (a clearance's), its walk fitted at the middle of every eighth of a
// metre, along the way's heading.
export function clearWay(walk, plan, berth, a, b, avoid = fixtures(berth), clear = () => true, stride = null) {
  const far = Math.hypot(b.x - a.x, b.z - a.z);
  const parts = Math.max(1, Math.ceil(far / 0.25));
  for (let i = 1; i <= parts; i += 1) {
    if (!standable(walk, plan, berth, a.x + ((b.x - a.x) * i) / parts, a.z + ((b.z - a.z) * i) / parts, avoid, clear)) return false;
  }
  if (stride) {
    const heading = Math.atan2(b.x - a.x, b.z - a.z);
    const pieces = Math.max(1, Math.ceil(far / STRIDE));
    for (let i = 0; i < pieces; i += 1) if (!stride(a.x + ((b.x - a.x) * (i + 0.5)) / pieces, a.z + ((b.z - a.z) * (i + 0.5)) / pieces, heading)) return false;
  }
  return true;
}

// Whether a room (figure.js envelopeOf: how far a clip reaches, by slab and bearing) stands clear
// of a ship's solid (solid.js) with the figure's axis at (x, z) in the world, the hull where pose
// puts it. At every heading (spread Infinity): no square the hull marks in a slab within the
// clip's reach in that slab, plus margin. At one heading, and spread either side of it: no such
// square within the reach along the bearings it lies on. slack is how far the axis may be from
// (x, z), for a walk fitted at the middle of a piece of its way. Only ever too strict: the
// squares count from their nearest point and over every bearing they span.
export function roomFits(solid, pose, room, x, z, heading = 0, { spread = Infinity, slack = 0, margin = SKIN } = {}) {
  const [lx, , lz] = localOf(pose, x, pose.matrix.elements[13], z);
  const local = heading - pose.yaw;
  const width = (2 * Math.PI) / BINS;
  const struck = anyNear(solid, lx, lz, room.most + margin + slack, (bits, near, cx, cz) => {
    let from = 0;
    let to = BINS - 1;
    if (spread !== Infinity && near > slack + 1e-9) {
      // The bearings the square spans from the place, in the figure's own frame.
      const middle = Math.atan2(cx - lx, cz - lz);
      let lo = 0;
      let hi = 0;
      for (const [u, v] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
        const turn = Math.atan2(cx + (u * CELL) / 2 - lx, cz + (v * CELL) / 2 - lz) - middle;
        const off = Math.atan2(Math.sin(turn), Math.cos(turn));
        lo = Math.min(lo, off);
        hi = Math.max(hi, off);
      }
      const wide = spread + Math.asin(Math.min(1, slack / near));
      from = Math.floor((middle - local + lo - wide + Math.PI) / width);
      to = Math.floor((middle - local + hi + wide + Math.PI) / width);
      if (to - from >= BINS) {
        from = 0;
        to = BINS - 1;
      }
    }
    for (let s = 0; bits >> s; s += 1) {
      if (!((bits >> s) & 1) || !room.reach[s] || room.reach[s] + margin < near - slack) continue;
      if (spread === Infinity) return true;
      for (let b = from; b <= to; b += 1) {
        const far = room.sectors[s * BINS + (((b % BINS) + BINS) % BINS)];
        if (far && far + margin >= near - slack) return true;
      }
    }
    return false;
  });
  return !struck;
}

// Whether anything of a ship's hull, at any height, stands within OVER of (x, z) in the world.
export function hullOver(solid, pose, x, z) {
  const [lx, , lz] = localOf(pose, x, pose.matrix.elements[13], z);
  return anyNear(solid, lx, lz, OVER, () => true);
}

// The clip a figure stands easy in: its ease, or its idle when it has none (as copyOf plays it).
export const easeOf = (figure) => (figure.clips.has('ease') ? 'ease' : 'idle');

// What a pilot of a figure may do beside a ship, from the ship's solid and where its hull is
// (poseOf, taken when the clearance is made; a pilot makes another when either changes):
// place(x, z), whether it may stand there: nothing of the hull over the place within OVER, and the
// figure standing easy fits at every heading, MARGIN to spare; stride(x, z, heading), whether its
// walk fits there going along heading, SWAY either side, for half an eighth of a metre round;
// loops(name, x, z), whether a looping clip fits there at every heading; once(name, x, z, heading),
// whether a one-shot fits there at that heading, SETTLE either side; loopsAt(name, x, z, heading),
// whether a looping clip fits there at that heading (to the hundredth of a radian), SETTLE either
// side; fades(room, x, z, heading), whether a cross-fade's room (figure.js fadeRoomOf) fits there at
// that heading, the pilot neither turning nor stepping while it fades but for FADE_SLACK. A clip
// whose room is not worked out yet does not fit. ready says whether its place can be asked yet.
// stride takes a narrower sway for a tight way (wayOf).
export function clearanceOf(solid, pose, figure) {
  const ease = envelopeOf(figure, easeOf(figure), SCALE);
  const places = new Map();
  const loops = new Map();
  const ways = new Map();
  const key = (x, z) => Math.round(x * 100) + ',' + Math.round(z * 100);
  return {
    ready: !!ease,
    walks: !!envelopeOf(figure, 'walk', SCALE),
    ways,
    place(x, z) {
      if (!ease) return false;
      const at = key(x, z);
      if (!places.has(at)) places.set(at, !hullOver(solid, pose, x, z) && roomFits(solid, pose, ease, x, z, 0, { margin: MARGIN }));
      return places.get(at);
    },
    stride(x, z, heading, sway = SWAY) {
      const walk = envelopeOf(figure, 'walk', SCALE);
      return !!walk && roomFits(solid, pose, walk, x, z, heading, { spread: sway, slack: STRIDE / 2 });
    },
    loops(name, x, z) {
      const room = envelopeOf(figure, name, SCALE);
      if (!room) return false;
      const at = name + ':' + key(x, z);
      if (!loops.has(at)) loops.set(at, roomFits(solid, pose, room, x, z));
      return loops.get(at);
    },
    loopsAt(name, x, z, heading) {
      const room = envelopeOf(figure, name, SCALE);
      if (!room) return false;
      const at = name + ':' + key(x, z) + ':' + Math.round(heading * 100);
      if (!loops.has(at)) loops.set(at, roomFits(solid, pose, room, x, z, Math.round(heading * 100) / 100, { spread: SETTLE + 0.005 }));
      return loops.get(at);
    },
    once(name, x, z, heading) {
      const room = envelopeOf(figure, name, SCALE);
      return !!room && roomFits(solid, pose, room, x, z, heading, { spread: SETTLE });
    },
    fades(room, x, z, heading) {
      return !!room && roomFits(solid, pose, room, x, z, heading, { spread: 0, slack: FADE_SLACK });
    },
  };
}

// What spotsJob is given for a clearance's walk: whether it fits at a place going along a heading
// as on a tight way (TIGHT either side); null while the figure's walk is not worked out.
export const stridesOf = (clear) => (clear.walks ? (x, z, heading) => clear.stride(x, z, heading, TIGHT) : null);

// wayOf a share at a time: step(units) works out up to units more of the way (a quarter metre
// stood on, STAND_COST units, the walker's floor asked nine times round it; then an eighth of a
// metre walked, one unit, SWAY either side, then, when that fails, TIGHT either side) and gives how
// many units it took; once done, value is what wayOf gives.
export function wayJob(walk, plan, berth, a, b, clear, avoid = fixtures(berth)) {
  const far = Math.hypot(b.x - a.x, b.z - a.z);
  const parts = Math.max(1, Math.ceil(far / 0.25));
  const pieces = Math.max(1, Math.ceil(far / STRIDE));
  const heading = Math.atan2(b.x - a.x, b.z - a.z);
  let phase = 'stand';
  let i = 1;
  const job = {
    done: false,
    value: undefined,
    step(units) {
      let used = 0;
      while (used < units && !job.done) {
        used += phase === 'stand' ? STAND_COST : 1;
        if (phase === 'stand') {
          if (!standable(walk, plan, berth, a.x + ((b.x - a.x) * i) / parts, a.z + ((b.z - a.z) * i) / parts, avoid, clear.place)) Object.assign(job, { done: true, value: false });
          else if (++i > parts) [phase, i] = ['wide', 0];
          continue;
        }
        const x = a.x + ((b.x - a.x) * (i + 0.5)) / pieces;
        const z = a.z + ((b.z - a.z) * (i + 0.5)) / pieces;
        if (!clear.stride(x, z, heading, phase === 'wide' ? SWAY : TIGHT)) {
          if (phase === 'wide') [phase, i] = ['tight', 0];
          else Object.assign(job, { done: true, value: false });
        } else if (++i >= pieces) Object.assign(job, { done: true, value: phase === 'wide' ? true : 'tight' });
      }
      return used;
    },
  };
  return job;
}

// Whether a pilot may walk straight from a to b beside its ship, given its clearance: true when the
// way is clear (clearWay) with its walk fitted SWAY either side of the way, 'tight' when it is clear
// only with its walk fitted TIGHT either side (the pilot then squares up to the way, SQUARE_UP, before
// its first step), else false.
export function wayOf(walk, plan, berth, a, b, clear) {
  if (clearWay(walk, plan, berth, a, b, undefined, clear.place, clear.stride)) return true;
  return clearWay(walk, plan, berth, a, b, undefined, clear.place, (x, z, heading) => clear.stride(x, z, heading, TIGHT)) ? 'tight' : false;
}

// Whether a ship's hull leaves a pilot's place clear, asked afresh: a solid made now from the hull
// as it is (solid.js), nothing of it within OVER of the place at any height; given a figure, its
// standing easy fitting there too (clearanceOf place), its room worked out first. No hull, no place.
export function hullClear(hull, floorY, figure = null) {
  if (!hull) return () => false;
  const solid = solidOf(hull, floorY);
  const pose = poseOf(hull);
  if (!figure) return (x, z) => !hullOver(solid, pose, x, z);
  while (workOnFigure(figure, SCALE, 1000, FIRST));
  return clearanceOf(solid, pose, figure).place;
}

// The places a pilot stops at by its ship, all inside its painted box: a ring round the hull's
// footprint, half a metre out, which no hull reaches into, and places under the hull's
// footprint where the hull leaves the floor clear (beside a nose, under a wing), each standable.
// Each looks at the ship's middle. The one marked work, the nearest the middle of the nose, is
// where it works. Given strides(x, z, heading), whether the pilot's walk fits there going along
// heading, a place of the ring is one its walk fits at along the ring, both ways, where there is
// one (spotsJob). spotsJob asked to the end.
export function spotsOf(walk, plan, berth, clear = () => true, strides = null) {
  const job = spotsJob(walk, plan, berth, clear, strides);
  job.step(Infinity);
  return job.value;
}

// spotsOf a share at a time: step(units) asks up to units more of its candidates, each a place
// asked whether a pilot may stand there (standable), in spotsOf's order, and gives how many it
// asked; once done, value is what spotsOf gives. So the pilots make their places a few at a tick
// (PLACES) and none holds up a frame.
export function spotsJob(walk, plan, berth, clear = () => true, strides = null) {
  const f = berth.foot;
  const mid = (f.minX + f.maxX) / 2;
  const avoid = fixtures(berth);
  const middle = onBerth(berth, mid, (f.minZ + f.maxZ) / 2);
  const out = [];
  const placeAt = (lx, lz) => {
    const at = onBerth(berth, lx, lz);
    if (!standable(walk, plan, berth, at.x, at.z, avoid, clear)) return null;
    return { x: at.x, z: at.z, look: middle, rank: f.maxZ + PAINTED - lz + Math.abs(lx - mid) * 0.5 };
  };
  // Whether the pilot's walk fits at a place going along the ring there, both ways (along: the
  // ring's direction in the berth's own frame).
  const walksAlong = (lx, lz, [tx, tz]) => {
    const a = onBerth(berth, lx, lz);
    const b = onBerth(berth, lx + tx, lz + tz);
    const heading = Math.atan2(b.x - a.x, b.z - a.z);
    return strides(a.x, a.z, heading) && strides(a.x, a.z, heading + Math.PI);
  };
  // Each try is a list of candidates in their berth's own frame, the next asked only when the one
  // before is not a place.
  const tries = [];
  // The ring, and where a figure standing easy does not fit on it, the same place moved out to
  // the line less LINE (a centimetre in), as far from the hull as the box lets a pilot stand.
  // Where it can stand on the ring and its walk does not fit along it (strides), the place moved
  // out is taken too, and the ring's own only when that one is no place: the Doctor stands easy
  // half a metre from the TARDIS, whose walls fill its footprint, and walks no nearer than 0.54 m,
  // so with every place on the ring he had no way between two of them and never strolled
  // (2026-12-31), while the astronaut, who does not fit standing on that ring, was moved out and did.
  const ring = PAINTED - LINE - 0.1;                 // out from the footprint
  const out2 = paintedBy(berth) - LINE - 0.01;
  const around = (lx, lz, ux, uz) => tries.push({ at: [[lx, lz], [lx + ux * (out2 - ring), lz + uz * (out2 - ring)]], along: [uz, ux] });
  let last = f.minX - ring;
  for (let lx = f.minX - ring; lx <= f.maxX + ring + 1e-6; lx += 0.6) {
    around(lx, f.maxZ + ring, 0, 1);
    around(lx, f.minZ - ring, 0, -1);
    last = lx;
  }
  // The ring's far corners too, where the steps from its near end stop short of them: with a place at two
  // corners only, a pilot had no way round the other two and kept to one side of the TARDIS (2026-12-31).
  if (f.maxX + ring - last > 0.1) {
    around(f.maxX + ring, f.maxZ + ring, 0, 1);
    around(f.maxX + ring, f.minZ - ring, 0, -1);
  }
  for (let lz = f.minZ - ring + 0.6; lz <= f.maxZ + ring - 0.6 + 1e-6; lz += 0.6) {
    around(f.minX - ring, lz, -1, 0);
    around(f.maxX + ring, lz, 1, 0);
  }
  // Under the footprint, within 3 m of its edge, where the hull is clear.
  for (let lx = f.minX + 0.3; lx <= f.maxX - 0.3; lx += 0.6) {
    for (let lz = f.minZ + 0.3; lz <= f.maxZ - 0.3; lz += 0.6) {
      if (Math.min(lx - f.minX, f.maxX - lx, lz - f.minZ, f.maxZ - lz) <= 3) tries.push({ at: [[lx, lz]], along: null });
    }
  }
  let at = 0;
  let next = 0;
  let kept = null;                                  // the ring's own place, stood at though its walk does not fit along the ring, while the place moved out is asked
  const job = {
    done: false,
    value: undefined,
    step(units) {
      let used = 0;
      while (at < tries.length && used < units) {
        const { at: places, along } = tries[at];
        const [lx, lz] = places[next];
        const more = next + 1 < places.length;
        const spot = placeAt(lx, lz);
        used += 1;
        if (spot && !(more && strides && along && !walksAlong(lx, lz, along))) {
          out.push(spot);
          [at, next, kept] = [at + 1, 0, null];
        } else if (more) {
          kept ??= spot;
          next += 1;
        } else {
          if (kept) out.push(kept);
          [at, next, kept] = [at + 1, 0, null];
        }
      }
      if (at >= tries.length && !job.done) {
        out.sort((a, b) => a.rank - b.rank);
        if (out.length) out[0].work = true;
        Object.assign(job, { done: true, value: out });
      }
      return used;
    },
  };
  return job;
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
const clock = () => globalThis.performance?.now() ?? Date.now();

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
  const crew = (key) => {
    const id = key.slice(key.indexOf(':') + 1);
    figure.loadCast?.(id);
    return crewOf(id, figure);
  };
  const shadeMaterial = basic('#000000', { opacity: 0.34, depthWrite: false });
  const kinds = new WeakMap();                      // each figure's clips by kind, worked out once
  const ofKind = (figure, kind) => {
    if (!kinds.has(figure)) kinds.set(figure, new Map());
    const seen = kinds.get(figure);
    if (!seen.has(kind)) seen.set(kind, clipsOfKind(figure.clips, kind));
    return seen.get(kind);
  };
  const feetAt = new THREE.Vector3();
  const solids = new Map();                         // each ship's solid by its hull (solid.js), made for a ship with a pilot out
  let making = null;                                // the solid being made: { hull, ship, job, ticks }
  let turn = 0;                                     // the pilot out whose turn it is to have a way worked out (waysWork)
  let waitTurn = 0;                                 // whose turn it is among the pilots not yet out, for their ways (waysWork)
  let moveTurn = 0;                                 // and for where each works (movesWork)
  // The pilots of a list the owner is nearest to first, by their berths; those as near as each other in the
  // order they came. What is worked out for the pilots not yet out goes in this order, so the ones by the
  // ship the owner stands at are out first, and the order follows the owner about the hall.
  const nearest = (list) => list.map((pilot) => [Math.hypot(pilot.berth.x - camera.position.x, pilot.berth.z - camera.position.z), pilot]).sort((a, b) => a[0] - b[0]).map(([, pilot]) => pilot);
  const costs = { maps: [], mapTick: 0, rooms: 0, roomTicks: 0, roomTime: 0, roomSlow: 0, looks: 0, looked: 0, look: 0, spotsMade: 0, spotsMost: 0, spotsAsked: 0, decideMost: 0, wayTick: 0, wayUnits: 0, ways: 0, wayTime: 0, wayMost: 0 };   // what the solids and the rooms have taken, in milliseconds
  let placesTime = 0;                               // milliseconds spent on places this tick (spotsFor, placesWork)
  let share = 1;                                    // this tick's share of a second over a tick at PACE, 1 to CATCH_UP: each budget is so many times its own this tick
  const budget = (amount) => Math.round(amount * share);
  const slides = { steps: 0, total: 0, most: 0 };   // what the planted feet did on the deck, steady walking only

  // The rooms of the figures out, a few poses a tick (figure.js workOnFigure), standing easy and
  // walking first.
  function rooms(want) {
    const most = budget(POSES);
    const slice = budget(2);
    let left = most;
    const started = clock();
    const figures = [...new Set(want.map((item) => item.own))];
    // Every figure out has its standing easy, its walk and its idle before any has its other clips,
    // so the last of thirty pilots to come out is not kept from its places behind the others' habits.
    for (const only of [true, false]) {
      for (const figure of figures) {
        left -= workOnFigure(figure, SCALE, Math.min(left, slice), FIRST, { only });
        if (left <= 0) break;
      }
      if (left <= 0) break;
    }
    if (left < most) {
      const ms = clock() - started;
      costs.rooms = Math.max(costs.rooms, ms);
      costs.roomTicks += 1;
      costs.roomTime += ms;
      if (ms > 8) costs.roomSlow += 1;
    }
  }

  // The ships' solids: one made at a time, for a ship with a pilot out that has none, a share of it
  // each tick (MAP_SHARE), so thirty pilots coming out together hold up no frame; each looked at again
  // twice a second (solid.js refreshSolid). One no longer listed is let go. The next made is the
  // owner's nearest ship that has none.
  function solidsFor(want, hulls, seconds) {
    const used = new Set();
    let next = null;                                // the ship whose solid is made next: the owner's nearest that has none
    for (const { ship, berth } of want) {
      const hull = hulls.get(ship);
      if (!hull || used.has(hull)) continue;
      used.add(hull);
      const solid = solids.get(hull);
      if (!solid) {
        const far = Math.hypot(berth.x - camera.position.x, berth.z - camera.position.z);
        if (!next || far < next.far) next = { hull, ship, berth, far };
      } else if (seconds - solid.looked >= LOOK_AGAIN) {
        const started = clock();
        refreshSolid(solid, berth.y);
        const ms = clock() - started;
        solid.looked = seconds;
        costs.looks += 1;
        costs.looked += ms;
        costs.look = Math.max(costs.look, ms);
      }
    }
    if (making && !used.has(making.hull)) making = null;
    if (!making && next) making = { hull: next.hull, ship: next.ship, job: solidBuilder(next.hull, next.berth.y), ticks: 0 };
    if (making) {
      making.ticks += 1;
      const started = clock();
      const made = making.job.build(budget(MAP_SHARE));
      costs.mapTick = Math.max(costs.mapTick, clock() - started);
      if (made) {
        Object.assign(made, { looked: seconds, ship: making.ship });
        solids.set(making.hull, made);
        costs.maps.push({ ship: making.ship, ms: Number(made.ms.toFixed(1)), ticks: making.ticks });
        making = null;
      }
    }
    for (const hull of [...solids.keys()]) if (!used.has(hull) && ![...hulls.values()].includes(hull)) solids.delete(hull);
  }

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

  // The spots before a berth, from its ship's solid and the pilot's figure standing easy: none
  // while the ship is not listed, its solid not made or the figure's room not worked out, since
  // nothing is taken for clear. Made again, with every answer about a place, when the berth, the
  // floor, the hull itself, its solid's version or where the hull stands changes: the clearance at
  // once, the places a share a tick beside the pilots (placesWork), and the old ones never used
  // again. Meanwhile a pilot already out whose own place still fits the new clearance stands on
  // there (holds); one whose place does not is not shown till its places are made. A pilot on its
  // way stops where it is.
  function spotsFor(pilot, berth, walk, plan, hull) {
    const solid = hull ? solids.get(hull) : null;
    if (!solid || !envelopeOf(pilot.figure, easeOf(pilot.figure), SCALE)) {
      Object.assign(pilot, { spots: [], clear: null, spotKey: '', making: null, holds: false, workAt: undefined });
      return;
    }
    const pose = poseOf(hull);
    const key = [berth.x, berth.z, berth.y, berth.yaw].map((v) => v.toFixed(2)).join() + '|' + hull.uuid + '|' + solid.version + '|' + pose.key;
    const making = pilot.making;
    const same = making ? key === making.key && walk === making.walk : key === pilot.spotKey && walk === pilot.walkSeen;
    // Its walk worked out since: its places are made again, the ring's now where its walk fits
    // (spotsJob), and every way, none of them clear without it, is asked again.
    if (same && (pilot.clear.walks || !envelopeOf(pilot.figure, 'walk', SCALE))) return;
    const started = clock();
    const clear = clearanceOf(solid, pose, pilot.figure);
    pilot.clear = clear;
    Object.assign(pilot, { spots: [], spotKey: '', walkSeen: null, workAt: undefined, job: null, making: { key, walk, job: spotsJob(walk, plan, berth, clear.place, stridesOf(clear)) } });
    if (pilot.state === 'walk') Object.assign(pilot, { state: 'idle', speed: 0, until: 0 });
    if (pilot.before?.state === 'walk') Object.assign(pilot.before, { state: 'idle', until: 0 });
    if (pilot.before) pilot.before.goal = null;
    pilot.goal = null;
    pilot.holds = !!pilot.placed && standable(walk, plan, berth, pilot.x, pilot.z, undefined, pilot.clear.place);
    placesTime += clock() - started;
  }

  // The places being made, PLACES candidates a tick over all pilots (spotsJob), in a steady order:
  // the pilots not yet out first, the owner's nearest before the rest (nearest), then the others in
  // the order they came. Counted in
  // candidates asked, never in time. A pilot has its places from the tick after they are made;
  // where it works among them is found after that (movesWork).
  function placesWork() {
    const started = clock();
    const most = budget(PLACES);
    let left = most;
    const all = [...pilots.values()].filter((pilot) => pilot.making);
    for (const pilot of [...nearest(all.filter((pilot) => !pilot.placed)), ...all.filter((pilot) => pilot.placed)]) {
      if (left <= 0) break;
      const { job, key, walk } = pilot.making;
      left -= job.step(left);
      if (!job.done) break;
      for (const spot of job.value) spot.work = false;
      Object.assign(pilot, { spots: job.value, spotKey: key, walkSeen: walk, making: null, holds: false, workAt: undefined });
      costs.spotsMade += 1;
    }
    if (left < most || placesTime > 0) {
      costs.spotsAsked = Math.max(costs.spotsAsked, most - left);
      costs.spotsMost = Math.max(costs.spotsMost, placesTime + clock() - started);
    }
  }

  // Whether one of the pilot's loops fits at a spot, for a deciding pilot, as far as movesWork has
  // it: a spot not worked out yet counts as one where it can only stand easy, this time.
  function movesKnown(pilot, spot) {
    return spot.moves ?? false;
  }

  // Whether one of the pilot's idles, looks or work clips fits at a spot, at every heading or at the
  // heading it settles to there, worked out MOVES clip fits a tick over all pilots, a fit at a time:
  // first where each pilot works, the pilots not yet out before the others: its spots in their
  // order (the middle of the nose first), till one where a loop fits, the first of all when none
  // does; then, for each pilot out with only strolling to do, the spots nearest it (as nextWay
  // takes them). Each spot's clips at every heading and then at the heading it settles to there,
  // till one fits.
  function movesWork() {
    let left = budget(MOVES);
    const most = left;
    let floor = 0;                                  // what of the budget the pilot being asked about leaves to the others
    const fit = (pilot, spot, names) => {
      while (spot.moves === undefined) {
        const k = spot.tried ?? 0;
        if (k >= 2 * names.length) spot.moves = false;
        else if (left <= floor) break;
        else {
          left -= 1;
          spot.tried = k + 1;
          const name = names[k % names.length];
          const heading = Math.atan2(spot.look.x - spot.x, spot.look.z - spot.z);
          if (k < names.length ? pilot.clear.loops(name, spot.x, spot.z) : pilot.clear.loopsAt(name, spot.x, spot.z, heading)) spot.moves = true;
        }
      }
      return spot.moves;
    };
    const namesOf = (pilot) => ['idle', 'look', 'work'].flatMap((kind) => ofKind(pilot.figure, kind));
    const all = [...pilots.values()];
    // Where a pilot works: its spots in their order till one where a loop fits, the first of all when none
    // does, with at most `share` fits of what is left of this tick's. Gives whether it is settled.
    const settle = (pilot, share) => {
      floor = Math.max(0, left - share);
      const names = namesOf(pilot);
      let busy = null;
      let asked = true;
      for (const spot of pilot.spots) {
        const moves = fit(pilot, spot, names);
        if (moves === undefined) {
          asked = false;
          break;
        }
        if (moves) {
          busy = spot;
          break;
        }
      }
      floor = 0;
      if (!asked) return false;
      pilot.workAt = busy ?? pilot.spots[0];
      for (const spot of pilot.spots) spot.work = spot === pilot.workAt;
      return true;
    };
    const asks = (pilot) => pilot.workAt === undefined && pilot.clear && pilot.spots.length;
    // The pilots not yet out: the owner's nearest with up to half the tick's fits, the rest a fit each in
    // turn, the turn moving on every tick, and what is then left back to the nearest. One with every spot to
    // ask about (the TARDIS's, where no loop fits anywhere) so holds up nobody behind it.
    const waiting = nearest(all.filter((pilot) => !pilot.placed)).filter(asks);
    if (waiting.length) {
      const [lead, ...rest] = waiting;
      const done = settle(lead, rest.length ? Math.ceil(most / 2) : most);
      let served = 0;
      for (; served < rest.length && left > 0; served += 1) settle(rest[(moveTurn + served) % rest.length], 1);
      moveTurn += served;
      if (!done && left > 0) settle(lead, left);
    }
    for (const pilot of all) {
      if (!pilot.placed || !asks(pilot)) continue;
      if (!settle(pilot, left)) return;
    }
    for (const pilot of all) {
      if (!pilot.placed || !pilot.clear || pilot.mood !== 'free' || !pilot.near || pilot.nearOf !== pilot.spots) continue;
      const names = namesOf(pilot);
      for (const spot of pilot.near) if (fit(pilot, spot, names) === undefined) return;
    }
  }

  // Whether the pilot may walk from a to b (wayOf), as far as it is worked out: true, 'tight' or
  // false once it is, undefined while it is not. Nothing here works a way out: waysWork does, a
  // share a tick, so no decision fits a way in the tick it is made.
  function known(pilot, a, b) {
    return pilot.clear?.ways.get(wayKey(a, b));
  }
  const wayKey = (a, b) => [a.x, a.z, b.x, b.z].map((v) => Math.round(v * 100)).join();

  // The ways the pilots will ask about, worked out WAY_WORK units a tick over all of them (wayJob),
  // in a steady order: first the pilots not yet out, the owner's nearest ahead and none waiting on
  // another (below), each till it knows where to start; then the others in turn, a way each, the turn going round them so that none
  // waits on the rest (the first pilots, always with more to ask, once kept the last ten from
  // walking at all); for each the next way it does not know (nextWay). Counted in work for the
  // length of the tick it is given, never in measured time, so the same run of tick lengths gives
  // the same result on any machine.
  function waysWork(source) {
    const most = budget(WAY_WORK);
    let left = most;
    const started = clock();
    const all = [...pilots.values()];
    const out = all.filter((pilot) => pilot.placed);
    const first = turn % Math.max(1, out.length);
    // A pilot's ways, with at most `share` units of what is left of this tick's: whether it got through all
    // it asks about now (one out asks a way a turn).
    const work = (pilot, share) => {
      let mine = Math.min(left, share);
      while (pilot.clear && pilot.spots.length) {
        if (pilot.job && (pilot.job.clear !== pilot.clear || known(pilot, pilot.job.a, pilot.job.b) !== undefined)) pilot.job = null;
        if (!pilot.job) {
          const next = nextWay(pilot);
          if (!next) break;
          pilot.job = { ...next, clear: pilot.clear, fit: wayJob(source.walk, source.plan, pilot.berth, next.a, next.b, pilot.clear) };
        }
        if (mine <= 0) return false;
        const used = pilot.job.fit.step(mine);
        left -= used;
        mine -= used;
        if (pilot.job.fit.done) {
          pilot.clear.ways.set(wayKey(pilot.job.a, pilot.job.b), pilot.job.fit.value);
          costs.ways += 1;
          pilot.job = null;
          if (pilot.placed) break;                  // a way each, then the next pilot's turn
        }
      }
      return true;
    };
    // The pilots not yet out, each till it knows where to start: the owner's nearest with up to half the
    // tick's work, the rest a sixth of it each in turn, the turn moving on every tick, what is then left to
    // the nearest again, and LEAD ticks' work of its own after that. The TARDIS's pilot asks every way it has before it knows it has no
    // stroll (3103 units, 2026-12-31) and Slave I's finds its start at 1938, three and four seconds at a
    // tick's 12, and every pilot after them once waited those out.
    const waiting = nearest(all.filter((pilot) => !pilot.placed));
    if (waiting.length) {
      const [lead, ...rest] = waiting;
      let done = work(lead, rest.length ? Math.ceil(most / 2) : most);
      const each = Math.max(1, Math.floor(most / 6));
      let served = 0;
      for (; served < rest.length && left > 0; served += 1) work(rest[(waitTurn + served) % rest.length], each);
      waitTurn += served;
      if (!done && left > 0) done = work(lead, left);
      if (!done) {
        // and LEAD ticks' work of its own besides, which takes nothing from the others and is not counted in the tick's
        const kept = left;
        left = LEAD * most;
        work(lead, left);
        left = kept;
      }
    }
    for (const pilot of [...out.slice(first), ...out.slice(0, first)]) {
      if (left <= 0) break;
      const through = work(pilot, left);
      turn = out.indexOf(pilot) + (through ? 1 : 0);
    }
    if (left < most) {
      costs.wayTick = Math.max(costs.wayTick, clock() - started);
      costs.wayUnits = Math.max(costs.wayUnits, most - left);
    }
  }

  // The next way a pilot will want and does not know: put out for the first time with only
  // strolling to do, those startOf asks, in its order; else, working or called, the way to the spot
  // it works at; else, free, the ways from where it stands to its spots more than 1.2 m off,
  // nearest first, each followed, once it is open, by the ways on from that spot (wayOut); at most
  // TRIES spots deep. null when it knows all of them.
  function nextWay(pilot) {
    // Nothing more to ask since it last looked, standing where it stands as it is: nothing now.
    const asked = [Math.round(pilot.x * 100), Math.round(pilot.z * 100), pilot.mood, !!pilot.placed, pilot.clear.ways.size, pilot.spotKey, pilot.workAt !== undefined].join();
    if (pilot.placed && pilot.asked === asked) return null;
    const next = nextAsked(pilot);
    if (!next) pilot.asked = asked;
    return next;
  }

  function nextAsked(pilot) {
    const unknown = (a, list) => list.find((b) => known(pilot, a, b) === undefined);
    // Where it is first put, and where it goes to work or to call, wait on where it works (movesWork).
    if ((!pilot.placed || pilot.mood !== 'free') && pilot.workAt === undefined) return null;
    if (!pilot.placed) {
      for (const spot of startOrder(pilot)) {
        const out = strollOut(pilot, spot);
        if (out) return null;
        if (out !== undefined) continue;
        // The first way strollOut needs and does not know: from the spot to one of its onward
        // spots, or, from one it has a way to, on from there.
        for (const other of onwardOf(pilot, spot)) {
          const way = known(pilot, spot, other);
          if (way === undefined) return { a: spot, b: other };
          if (way && wayOut(pilot, other) === undefined) return { a: other, b: unknown(other, onwardOf(pilot, other)) };
        }
      }
      return null;
    }
    const here = { x: pilot.x, z: pilot.z };
    if (pilot.mood !== 'free') {
      const place = pilot.spots.find((spot) => spot.work && !taken(pilot, spot)) ?? pilot.spots.find((spot) => !taken(pilot, spot));
      return place && Math.hypot(place.x - here.x, place.z - here.z) > 0.3 && known(pilot, here, place) === undefined ? { a: here, b: place } : null;
    }
    const at = Math.round(here.x * 100) + ',' + Math.round(here.z * 100);
    if (pilot.nearAt !== at || pilot.nearOf !== pilot.spots) [pilot.nearAt, pilot.nearOf, pilot.near] = [at, pilot.spots, nearestOf(pilot.spots, here)];
    for (const spot of pilot.near) {
      const way = known(pilot, here, spot);
      if (way === undefined) return { a: here, b: spot };
      if (way && wayOut(pilot, spot) === undefined) return { a: spot, b: unknown(spot, onwardOf(pilot, spot)) };
    }
    return null;
  }

  // On its way to goal, to do purpose there: a tight way (wayOf) is kept on the goal's way, so the
  // pilot squares up to it before it steps.
  function send(pilot, goal, purpose, way = true) {
    pilot.goal = goal;
    pilot.purpose = purpose;
    pilot.state = 'walk';
    pilot.held = 0;
    pilot.tight = way === 'tight';
  }

  // The first spot, in their order and the work spot first, that no other pilot of its ship takes
  // and from which the pilot can set off on a stroll (strollOut): of the first STARTS spots. Only
  // answers already worked out count (waysWork): 'wait' while the first spot that may yet have one
  // is not known, null for none. Only for a pilot put out for the first time: one already out is
  // never moved for it.
  function startOf(pilot) {
    for (const spot of startOrder(pilot)) {
      const out = strollOut(pilot, spot);
      if (out === undefined) return 'wait';
      if (out) return spot;
    }
    return null;
  }
  const startOrder = (pilot) => {
    const free = pilot.spots.filter((spot) => !taken(pilot, spot));
    return [...free.filter((spot) => spot.work), ...free.filter((spot) => !spot.work)].slice(0, STARTS);
  };

  // A spot's TRIES nearest spots more than 1.2 m off, worked out once a spot (its spots are made
  // again with every clearance).
  const onwardOf = (pilot, spot) => (spot.onward ??= nearestOf(pilot.spots, spot));
  const nearestOf = (spots, at) => spots.filter((other) => Math.hypot(other.x - at.x, other.z - at.z) > 1.2).sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z)).slice(0, TRIES);

  // Whether the pilot has a way (clear or tight) from a spot to one of onwardOf it, by the ways
  // already worked out: true as soon as one is known clear, false once all are known shut, else
  // undefined.
  function wayOut(pilot, spot) {
    let open = false;
    for (const other of onwardOf(pilot, spot)) {
      const way = known(pilot, spot, other);
      if (way) return true;
      if (way === undefined) open = true;
    }
    return open ? undefined : false;
  }

  // Whether the pilot can set off on a stroll from a spot, by the ways already worked out: whether
  // it has a way (clear or tight) to one of onwardOf it from which it has a way on (wayOut), which
  // is what deciding asks of a spot before it strolls there. A way to a spot only, with no way on
  // from that spot, is no stroll: the stand-in by the TARDIS, put where its two ways led to such
  // spots, never walked; and the pilot of slave1, with every room of its figure kept from an earlier
  // visit, was put at another spot than when they came a few poses a frame, its one way leading to
  // such a spot, and stood there for good (2026-12-12). true as soon as one is known, false once
  // all are known not to be, else undefined.
  function strollOut(pilot, spot) {
    let open = false;
    for (const other of onwardOf(pilot, spot)) {
      const way = known(pilot, spot, other);
      if (way === undefined) open = true;
      else if (way) {
        const on = wayOut(pilot, other);
        if (on) return true;
        if (on === undefined) open = true;
      }
    }
    return open ? undefined : false;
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
    const started = clock();
    try {
      return deciding(pilot, berth, seconds, source);
    } finally {
      costs.decideMost = Math.max(costs.decideMost, clock() - started);
    }
  }

  function deciding(pilot, berth, seconds, source) {
    const lookedOn = pilot.lookedOn;
    pilot.lookedOn = false;
    const spots = pilot.spots;
    if (!spots.length) {
      pilot.state = 'idle';
      pilot.until = seconds + 4;
      return;
    }
    const here = { x: pilot.x, z: pilot.z };
    const reach = (spot) => known(pilot, here, spot);
    // A stroll goes only to a spot it can walk on from (wayOut): a way is not always clear back, the
    // walk reaching further ahead than behind, and the TARDIS's pilot walked into such a spot and
    // stood there for good (2026-12-09).
    const onward = (spot) => wayOut(pilot, spot) && reach(spot);
    if (pilot.mood === 'work' || pilot.mood === 'ask') {
      // Where it works not known yet (movesWork): it stands where it is and decides again later.
      if (pilot.workAt === undefined) {
        pilot.state = pilot.mood;
        pilot.until = seconds + 1;
        return;
      }
      const place = spots.find((spot) => spot.work && !taken(pilot, spot)) ?? spots.find((spot) => !taken(pilot, spot)) ?? spots[0];
      const way = Math.hypot(place.x - pilot.x, place.z - pilot.z) > 0.3 && reach(place);
      if (way) return send(pilot, place, pilot.mood, way);
      pilot.state = pilot.mood;
      pilot.until = seconds + 3;
      return;
    }
    if (pilot.state === 'walk' || pilot.state === 'idle' || lookedOn) {
      // Up to TRIES spots in the pilot's own order, each tried once: a pilot in a corner by its hull
      // reaches few of them straight, and four tries left one there for a minute.
      // A spot where it can do more than stand easy (movesKnown) is tried first; the others after.
      const near = spots.filter((spot) => Math.hypot(spot.x - pilot.x, spot.z - pilot.z) > 1.2 && !taken(pilot, spot));
      const still = [];
      for (let tries = 0, looked = 0; tries < TRIES && near.length && looked < TRIES; looked += 1) {
        const [spot] = near.splice(Math.floor(pilot.chance() * near.length), 1);
        if (!movesKnown(pilot, spot)) {
          still.push(spot);
          continue;
        }
        tries += 1;
        const way = onward(spot);
        if (way) return send(pilot, spot, pilot.chance() < 0.6 ? 'look' : 'idle', way);
      }
      for (let tries = 0; tries < TRIES && still.length; tries += 1) {
        const [spot] = still.splice(Math.floor(pilot.chance() * still.length), 1);
        const way = onward(spot);
        if (way) return send(pilot, spot, pilot.chance() < 0.6 ? 'look' : 'idle', way);
      }
      // None of those: its nearest spots past 1.2 m, nearest first. By a big hull most ways across
      // it are blocked, and twelve tries anywhere found none from a place that has ways near it
      // (Chewbacca by the Falcon, 2026-12-09).
      const close = spots.filter((spot) => Math.hypot(spot.x - pilot.x, spot.z - pilot.z) > 1.2 && !taken(pilot, spot)).sort((a, b) => Math.hypot(a.x - pilot.x, a.z - pilot.z) - Math.hypot(b.x - pilot.x, b.z - pilot.z)).slice(0, TRIES);
      for (const spot of close) {
        const way = onward(spot);
        if (way) return send(pilot, spot, pilot.chance() < 0.6 ? 'look' : 'idle', way);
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
    pilot.starting = false;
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
      pilot.aim = Math.atan2(owner.x - pilot.x, owner.z - pilot.z);
      pilot.heading = turnTo(pilot.heading, pilot.aim, TURN * dt * turns(pilot));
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
      const spot = away.find((item) => Math.hypot(item.x - droid.x, item.z - droid.z) > nearest + 1 && known(pilot, pilot, item));
      if (spot) send(pilot, spot, 'idle', known(pilot, pilot, spot));
    }
    if (pilot.state === 'walk') {
      const dx = pilot.goal.x - pilot.x;
      const dz = pilot.goal.z - pilot.z;
      const far = Math.hypot(dx, dz);
      if (far < 0.04) {
        // On the spot itself, not the last few centimetres short of it: how far its next spots are
        // is reckoned from the spot (a stroll is longer than 1.2 m, and the TARDIS's pilot, 3 cm
        // short of a spot 1.21 m from the only spot it could walk on to, never walked again).
        pilot.x = pilot.goal.x;
        pilot.z = pilot.goal.z;
        pilot.speed = 0;
        pilot.state = pilot.purpose;
        pilot.until = seconds + (pilot.purpose === 'look' ? between(STAY.look, pilot.chance) : pilot.purpose === 'idle' ? between(STAY.idle, pilot.chance) : 3);
      } else {
        const want = Math.atan2(dx, dz);
        pilot.aim = want;
        pilot.heading = turnTo(pilot.heading, want, TURN * dt * turns(pilot));
        const off = Math.abs(Math.atan2(Math.sin(want - pilot.heading), Math.cos(want - pilot.heading)));
        const hold = blockedAhead(pilot, owner, droids);
        pilot.held = hold ? pilot.held + dt : 0;
        // It steps off only when faced along the way, SQUARE_UP nearly on a tight one, and not
        // while a clip that fits at its heading alone fades out (free).
        // A walk already fading in (starting) goes on fading in whatever free says: what it fades
        // from was fitted mixed with it where it stands (crossable).
        let top = hold || !(free(pilot) || pilot.copy.playing() === 'walk') || (off > (pilot.tight ? SQUARE_UP : SQUARE) && pilot.speed < 0.05) ? 0 : pilot.pace * Math.min(1, Math.max(0.3, far / 0.8));
        // Setting off, it steps only once its walk is all it plays: the walk fades in where it
        // stands (starting), as it fades out where it stops, so the poses mixed from it and what it
        // stood in are fitted where they are played (crossable).
        pilot.starting = top > 0 && !walkAlone(pilot.copy);
        if (pilot.starting) top = 0;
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
      pilot.aim = look ? Math.atan2(look.x - pilot.x, look.z - pilot.z) : null;
      if (look) pilot.heading = turnTo(pilot.heading, pilot.aim, TURN * 0.6 * dt * turns(pilot));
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
    // A habit falls due: once the pilot is turned to where it turns to, one that fits at its
    // heading, the one picked or another; none fitting, it idles on and one falls due again later.
    if (!settled(pilot)) return null;
    const named = pick(pilot, 'habit');
    const habit = fitsOnce(pilot, named) ? named : pickClip(ofKind(pilot.figure, 'habit').filter((name) => name !== named && fitsOnce(pilot, name)), null, pilot.chance);
    if (!habit) {
      pilot.idled = 0;
      pilot.habitAfter = between(HABIT_AFTER, pilot.chance);
      return null;
    }
    pilot.habit = habit;
    pilot.last.habit = habit;
    pilot.shot = { heading: pilot.heading, clear: pilot.clear };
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

  // Whether the pilot is turned to where it turns to, SETTLE near, or turns to nothing.
  function settled(pilot) {
    if (pilot.aim === null || pilot.aim === undefined) return true;
    return Math.abs(Math.atan2(Math.sin(pilot.aim - pilot.heading), Math.cos(pilot.aim - pilot.heading))) <= SETTLE;
  }

  // Whether a one-shot fits where the pilot stands, at its heading.
  const fitsOnce = (pilot, name) => !!pilot.clear?.once(name, pilot.x, pilot.z, pilot.heading);

  // A greeting or a call falling due: it starts once the pilot is turned to the owner and, apart
  // from those of its ship's pilots that have started theirs (greetStart), with the one asked for
  // if it fits there at the pilot's heading, else the other of the salute and the figure's greet
  // that does; neither fitting, the pilot stands easy through it, turned to the owner. Till it
  // starts it waits, standing easy. Gives whether it has started.
  function begin(pilot, seconds) {
    const length = pilot.greetUntil - pilot.greetAt;
    const wait = (at) => {
      pilot.greetAt = at;
      pilot.greetUntil = at + length;
      return false;
    };
    if (!settled(pilot)) return wait(seconds);
    const others = [...pilots.values()].filter((other) => other !== pilot && other.ship === pilot.ship && other.greetUntil > seconds && other.begun === other.greetAt && other.greetClip).map((other) => other.greetAt);
    const at = greetStart(seconds, pilot.chance, others, false);
    if (at > seconds + 1e-9) return wait(at);
    const asked = pilot.greetClip;
    const name = [asked, ...['salute', 'greet'].filter((other) => other !== asked && pilot.figure.clips.has(other))].find((other) => other && fitsOnce(pilot, other));
    pilot.begun = pilot.greetAt;
    pilot.greetClip = name ?? null;
    if (!name) return false;
    if (pilot.lastCall === asked) pilot.lastCall = name;
    pilot.greetUntil = pilot.greetAt + (pilot.figure.clips.get(name)?.duration ?? 0);
    pilot.shot = { heading: pilot.heading, clear: pilot.clear };
    return true;
  }

  // The clip as it may be played where the pilot stands: a looping clip that does not fit at every
  // heading there gives way to another of its kind that does (picked as its clips are, and kept),
  // or, none fitting, to standing easy; a one-shot that has come to not fit at the heading it is
  // played at now (the pilot turned on with the owner, or its ship's parts moved) is let go, back
  // to standing easy.
  function fitted(pilot, name, seconds) {
    if (!pilot.clear || name === 'ease') return name;
    const kind = kindOf(name);
    if (!LOOPS.has(kind)) {
      const shot = pilot.shot;
      if (!shot || (shot.clear === pilot.clear && Math.abs(Math.atan2(Math.sin(pilot.heading - shot.heading), Math.cos(pilot.heading - shot.heading))) <= SETTLE)) return name;
      if (fitsOnce(pilot, name)) {
        pilot.shot = { heading: pilot.heading, clear: pilot.clear };
        return name;
      }
      if (pilot.greetAt <= seconds && seconds < pilot.greetUntil) pilot.greetUntil = seconds;
      if (seconds < pilot.habitUntil) pilot.habitUntil = seconds;
      return 'ease';
    }
    if (loopFits(pilot, name)) return name;
    const next = pickClip(ofKind(pilot.figure, kind).filter((other) => other !== name && loopFits(pilot, other)), null, pilot.chance);
    if (!next) return 'ease';
    if (pilot.chosen[kind] === name) pilot.chosen[kind] = next;
    if (pilot.turn === name) pilot.turn = next;
    return next;
  }

  // Whether a looping clip may play where the pilot stands: when it fits at every heading there,
  // or, while the pilot is settled (turned to where it turns to), when it fits at its heading,
  // SETTLE either side; such a clip is marked (headed), and the moment the pilot is no longer
  // settled it is let go to standing easy, the pilot not turning nor stepping till it has faded
  // out (free).
  function loopFits(pilot, name) {
    if (pilot.clear.loops(name, pilot.x, pilot.z)) return true;
    if (!settled(pilot) || !pilot.clear.loopsAt(name, pilot.x, pilot.z, pilot.heading)) return false;
    pilot.headed = name;
    return true;
  }

  // 1 while the pilot may turn and step, 0 while its walk, or a looping clip that fits only at its
  // heading, fades out after it was let go.
  function free(pilot) {
    // Just stopped, its walk still fading out: the stride was fitted along the way only, so it
    // turns no further till the stride has faded (the TARDIS's pilot, turning on arriving, put a
    // foot 5 cm into the plinth, 2026-12-09).
    const walk = pilot.copy.actions.get('walk');
    if (walk && pilot.copy.playing() !== 'walk' && walk.enabled && walk.isRunning() && walk.getEffectiveWeight() > 1e-3) return 0;
    if (!pilot.headed) return 1;
    const action = pilot.copy.actions.get(pilot.headed);
    if (pilot.copy.playing() === pilot.headed && settled(pilot)) return 1;
    if (action && action.enabled && action.isRunning() && action.getEffectiveWeight() > 1e-3) return 0;
    pilot.headed = null;
    return 1;
  }

  // Whether a copy plays one clip alone, at full weight, nothing else fading.
  function alone(copy) {
    const now = copy.actions.get(copy.playing());
    if (!now || now.getEffectiveWeight() < 0.999) return false;
    for (const action of copy.actions.values()) if (action !== now && action.enabled && action.isRunning() && action.getEffectiveWeight() > 1e-3) return false;
    return true;
  }
  const walkAlone = (copy) => !copy.actions.has('walk') || (copy.playing() === 'walk' && alone(copy));

  // How much the pilot may turn: none while a cross-fade plays (its room is fitted at the heading
  // it started at, crossable), else as free says.
  const turns = (pilot) => (alone(pilot.copy) ? free(pilot) : 0);

  // The rate a clip plays at on the pilot's copy: its standing loops at the pilot's own rate, the
  // walk at 1 while it is not stepping (fading in as it sets off, out as it stops), the rest at 1.
  const rateOf = (pilot, name) => (LOOPS.has(kindOf(name)) ? pilot.rate : 1);

  // Whether the pilot may cross from the clip it plays to name over fade seconds, name starting at
  // at of its length: only from one clip played alone, and only where the cross-fade's own poses
  // (figure.js fadeRoomOf) fit at its place and heading, which hold while it plays (turns,
  // starting). A mixed pose is neither clip's, and each fitting is no warrant for the mix. Else
  // the pilot goes to the clip at once, which is fitted where it is played.
  function crossable(pilot, name, fade, at) {
    const copy = pilot.copy;
    const was = copy.playing();
    if (!pilot.clear || !was || !alone(copy)) return false;
    const from = copy.actions.get(was);
    const clip = pilot.figure.clips.get(name);
    if (!clip) return false;
    const room = fadeRoomOf(pilot.figure, SCALE, { name: was, time: from.time, rate: was === 'walk' ? 1 : rateOf(pilot, was) }, { name, time: at * clip.duration, rate: rateOf(pilot, name) }, fade);
    return pilot.clear.fades(room, pilot.x, pilot.z, pilot.heading);
  }

  // The clip for what the pilot is doing; the walk's rate follows the speed, so stride and speed agree.
  function animate(pilot, dt, seconds) {
    const copy = pilot.copy;
    const walking = pilot.speed > 0.02 || !!pilot.starting;
    // Facing the owner (greeting them, called by its ship, or its window open) it salutes, then
    // stands easy: square to them, feet together. The library's idle stands with one foot well
    // ahead of the other and turns the shoulders 30 to 60 degrees each way, so a pilot standing in
    // it looked mid-stride and turned away though it faced the owner.
    // Its greeting starts after its own delay; till then it turns to them standing easy.
    // Called by its ship, between calls it plays a habit now and then (betweenCalls).
    // Every clip it stands in is one that fits where it stands (fitted, begin, habitual).
    const facing = pilot.state === 'greet' || pilot.state === 'ask' || pilot.state === 'attend';
    if (facing && pilot.kind !== 'facing') pilot.habitUntil = -Infinity;
    if (walking || facing) pilot.kind = walking ? 'walk' : 'facing';
    const inCall = pilot.greetAt <= seconds && seconds < pilot.greetUntil;
    const calling = inCall && (pilot.begun === pilot.greetAt ? !!pilot.greetClip : begin(pilot, seconds));
    let clip = walking ? 'walk' : facing ? (calling ? pilot.greetClip : (!inCall && pilot.state === 'ask' && betweenCalls(pilot, dt, seconds)) || 'ease') : standing(pilot, dt, seconds);
    if (!walking) clip = fitted(pilot, clip, seconds);
    const name = copy.actions.has(clip) ? clip : 'idle';
    // Just shown, or put where it stands, it starts the clip there at once: nothing it played
    // elsewhere fades out over the place, since only the clip it plays here was fitted to it.
    if (pilot.fresh) copy.start(name, LOOPS.has(kindOf(name)) ? pilot.chance() : 0);
    else if (name !== copy.playing()) {
      // Crossed to with a fade only where the fade's poses fit (crossable); else at once.
      const fade = walking ? 0.25 : 0.4;
      const at = LOOPS.has(kindOf(name)) ? pilot.chance() : 0;
      if (crossable(pilot, name, fade, at)) copy.play(name, fade, at);
      else copy.start(name, at);
    }
    pilot.fresh = false;
    const walk = copy.actions.get('walk');
    if (walk) walk.timeScale = walking && !pilot.starting ? pilot.speed / pilot.pace : 1;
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
      placesTime = 0;
      share = Math.min(CATCH_UP, Math.max(1, dt * PACE));
      const source = sources();
      const want = wanted(source.spaces, source.berths, source.flight).flatMap((item) => crew(item.key).map((own, i) => ({ ...item, ship: item.key, key: i ? item.key + '#' + (i + 1) : item.key, own })));
      const keys = new Set(want.map((item) => item.key));
      for (const pilot of [...pilots.values()]) if (!keys.has(pilot.key) || !crew(pilot.ship).includes(pilot.figure)) drop(pilot);
      const hulls = new Map((source.ships ?? []).filter((ship) => ship.hull).map((ship) => [ship.key, ship.hull]));
      rooms(want);
      solidsFor(want, hulls, seconds);
      const owner = camera.position;
      for (const { key, ship, own, berth, mood } of want) {
        let pilot = pilots.get(key);
        if (!pilot) {
          pilot = make(key, ship, own);
          pilots.set(key, pilot);
        }
        pilot.berth = berth;
        spotsFor(pilot, berth, source.walk, source.plan, hulls.get(ship) ?? null);
        // Shown again after it was not (put out, or its places made again where its own no longer
        // fitted), it starts its clip there at once, not faded from a pose it had elsewhere.
        if (!pilot.copy.root.visible) pilot.fresh = true;
        if (!pilot.spots.length) {
          // Its places being made again (placesWork): one out whose place still fits the new
          // clearance stands on there, its clips fitted where it stands, with no walk and no
          // decision till they are made; any other is not shown meanwhile.
          pilot.copy.root.visible = !!pilot.making && pilot.holds;
          if (!pilot.copy.root.visible) continue;
          pilot.y = berth.y;
          pilot.mood = mood;
          animate(pilot, dt, seconds);
          continue;
        }
        pilot.copy.root.visible = true;
        // Put out at its first spot the first time it has one, once where it works is known
        // (movesWork): where it works, else the first that no other pilot of its ship takes; with
        // nothing to do but stroll, the first of those it has a way out from (startOf), once its
        // walk is worked out.
        if (!pilot.placed) {
          const strolls = mood === 'free' && pilot.figure.clips.has('walk');
          if (pilot.workAt === undefined || (strolls && !envelopeOf(pilot.figure, 'walk', SCALE))) {
            pilot.copy.root.visible = false;
            continue;
          }
          const chosen = strolls ? startOf(pilot) : null;
          if (chosen === 'wait') {
            pilot.copy.root.visible = false;
            continue;
          }
          const start = chosen || pilot.spots.find((spot) => spot.work && !taken(pilot, spot)) || pilot.spots.find((spot) => !taken(pilot, spot)) || pilot.spots[0];
          Object.assign(pilot, { placed: true, x: start.x, z: start.z, y: berth.y, heading: Math.atan2(start.look.x - start.x, start.look.z - start.z), until: seconds + between(STAY.idle, pilot.chance) });
        }
        pilot.y = berth.y;
        pilot.mood = mood;
        // A place that no longer fits (the floor changed under it, a part of the ship moved onto
        // it, the ship settled otherwise) sends the pilot to the nearest spot, walking when the
        // way there is clear and otherwise put there.
        if (!standable(source.walk, source.plan, berth, pilot.x, pilot.z, undefined, pilot.clear.place) && pilot.state !== 'walk') {
          const nearest = [...pilot.spots].sort((a, b) => Math.hypot(a.x - pilot.x, a.z - pilot.z) - Math.hypot(b.x - pilot.x, b.z - pilot.z));
          // Moved on anyway (its berth laid out again, say), a pilot with only strolling to do is put
          // at the nearest of its TRIES nearest spots it can set off on a stroll from (strollOut), as when first put out.
          const near = (mood === 'free' && pilot.state !== 'walk' && nearest.slice(0, TRIES).find((spot) => !taken(pilot, spot) && strollOut(pilot, spot))) || nearest[0];
          const way = !pilot.engaged && known(pilot, pilot, near);
          if (way) send(pilot, near, 'idle', way);
          else Object.assign(pilot, { x: near.x, z: near.z, state: pilot.engaged ? pilot.state : 'idle', until: seconds + 2, fresh: true });
        }
        step(pilot, berth, dt, seconds, source, owner);
        animate(pilot, dt, seconds);
      }
      placesWork();
      waysWork(source);
      movesWork();
    },
    // The floor each pilot takes, for the walker (walker.js bodies), as the droids' do.
    bodies: () => [...pilots.values()].filter((pilot) => pilot.copy.root.visible).map((pilot) => ({ kind: 'circle', at: [pilot.x, pilot.z], r: RADIUS * 0.8 + BODY, low: pilot.y - 1, high: pilot.y + 3 })),
    // What each is doing, for a check from outside, and how far planted feet have moved on the deck.
    report() {
      return {
        pace: Number(pace.toFixed(3)),
        slide: { steps: slides.steps, mean: slides.steps ? Number((slides.total / slides.steps).toFixed(4)) : null, most: Number(slides.most.toFixed(4)) },
        costs: { maps: costs.maps, mapMost: Math.max(0, ...costs.maps.map((item) => item.ms)), mapTick: Number(costs.mapTick.toFixed(1)), spotsMade: costs.spotsMade, spotsMost: Number(costs.spotsMost.toFixed(1)), spotsAsked: costs.spotsAsked, decideMost: Number(costs.decideMost.toFixed(1)), wayTick: Number(costs.wayTick.toFixed(1)), wayUnits: costs.wayUnits, ways: costs.ways, wayMean: costs.ways ? Number((costs.wayTime / costs.ways).toFixed(2)) : 0, wayMost: Number(costs.wayMost.toFixed(1)), roomsTick: Number(costs.rooms.toFixed(2)), roomTicks: costs.roomTicks, roomMean: costs.roomTicks ? Number((costs.roomTime / costs.roomTicks).toFixed(2)) : 0, roomSlow: costs.roomSlow, versions: Object.fromEntries([...solids.values()].filter((solid) => solid.version > 1).map((solid) => [solid.ship, solid.version])), rooms: Object.fromEntries([...new Set([...pilots.values()].map((pilot) => pilot.figure))].map((figure, i) => [i + ':' + [...pilots.values()].find((pilot) => pilot.figure === figure).ship, Number(figureWork(figure).toFixed(0))])), looks: costs.looks, lookMean: costs.looks ? Number((costs.looked / costs.looks).toFixed(3)) : 0, lookMost: Number(costs.look.toFixed(2)) },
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
    // Starts the costs over (report().costs), to measure a stretch of ticks alone.
    resetCosts() {
      Object.assign(costs, { maps: [], mapTick: 0, rooms: 0, roomTicks: 0, roomTime: 0, roomSlow: 0, looks: 0, looked: 0, look: 0, spotsMade: 0, spotsMost: 0, spotsAsked: 0, decideMost: 0, wayTick: 0, wayUnits: 0, ways: 0, wayTime: 0, wayMost: 0 });
    },
    // The pilot whose session's window is open (null when it closes): it stays turned to the owner.
    attend(key) {
      attended = key;
    },
  };
}
