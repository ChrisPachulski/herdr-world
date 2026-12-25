// Swimming: what the owner's eye does in a room's water, and their breath. Plain functions on plain
// numbers, worked by cabin.js and tested in swim.test.mjs; nothing here draws, sounds or listens.
//
// The water is an area's `water` in a ship's floor plan: { surface, deck, cells, blocks, ladders, rise }.
// A cell is where the eye may be, seen from above (a shape as floorplan.js within has it, already
// clear of the walls), with its floor(x, z) and either `open` to the air or with a ceil(x, z). The
// cells overlap where one leads into the next. Every step ends inside one of them or is not taken, so
// there is nowhere to be stuck.
import { within } from './floorplan.js';

export const FLOAT = 0.13;                          // metres the eye floats over the surface
export const FEET = 1.7;                            // metres from the eye to the feet
const SOLE = 0.36;                                  // metres the eye keeps over a floor under the water
const CROWN = 0.3;                                  // and under a ceiling
const PACE = 2.7;                                   // metres a second at a swim
const PULL = 3.2;                                   // how quickly a stroke takes hold, a second
const STRIDE = 0.08;                                // metres: the longest move taken in one piece
const STEEP = 0.2;                                  // metres a floor may lift the eye in one such move
const DOWN = 0.35;                                  // radians the look must dip for a stroke forward to dive
const FALL = 14;                                    // metres a second, a second, off the board or the deck
const STROKE = 1.15;                                // seconds from one stroke to the next

///////////////
// Breath
///////////////

// Three minutes before anything at all is felt, then half a minute of its edge. `sign` is when the
// ring of bubbles begins to show and when it is all there; `refill` the seconds in which any breath
// above water makes up for all of it.
export const AIR = { lasts: 210, sign: [60, 80], faint: 180, refill: 4 };

export const createBreath = () => ({ held: 0, spent: false, times: 0 });

// A moment of it. `under` is whether the mouth is under water; `paused` whether the owner is reading
// something else (a window or a page of keys is open), when nobody's breath runs down. Says what
// came of it: 'spent' as the breath gives out, 'gasp' at the first breath after that, 'breath' at the
// first after a good while under, or null.
export function breathe(breath, dt, { under, paused = false }) {
  if (under) {
    if (paused || breath.spent) return null;
    breath.held = Math.min(AIR.lasts, breath.held + dt);
    if (breath.held < AIR.lasts) return null;
    breath.spent = true;
    breath.times += 1;
    return 'spent';
  }
  const long = breath.held > 20 && !breath.up;
  const gasp = breath.spent;
  breath.spent = false;
  breath.up = breath.held > 0;
  breath.held = Math.max(0, breath.held - (dt * AIR.lasts) / AIR.refill);
  return gasp ? 'gasp' : long ? 'breath' : null;
}

const part = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));

// What is shown of it: `left` the share of the breath that is left, `sign` how far the ring has come
// up, `faint` how far into its last half minute it is.
export function airOf(breath, under) {
  return {
    left: 1 - breath.held / AIR.lasts,
    sign: under || breath.held > 0 ? part(breath.held, ...AIR.sign) : 0,
    faint: part(breath.held, AIR.faint, AIR.lasts),
  };
}

///////////////
// The water
///////////////

// The cells over (x, z), each with the heights the eye may be at in it: { cell, lo, hi }.
export function cellsAt(water, x, z) {
  const found = [];
  for (const cell of water.cells) {
    if (!within(cell, x, z)) continue;
    const lo = cell.floor(x, z) + SOLE;
    const hi = cell.open ? Infinity : cell.ceil(x, z) - CROWN;
    if (hi > lo) found.push({ cell, lo, hi });
  }
  return found;
}

const barred = (water, x, y, z) => (water.blocks ?? []).some((block) => y >= (block.low ?? -Infinity) && y <= (block.high ?? Infinity) && within(block, x, z));

// Where the eye comes to rest at (x, z) from height `y`: a floor may lift it a little and a ceiling
// press it down a little. Null where there is no water to be in.
function rest(water, x, y, z, give) {
  if (barred(water, x, y, z)) return null;
  let best = null;
  for (const { cell, lo, hi } of cellsAt(water, x, z)) {
    const at = Math.min(hi, Math.max(lo, y));
    const off = Math.abs(at - y);
    if (off <= give && (!best || off < best.off)) best = { x, y: at, z, off, cell };
  }
  return best;
}

// The nearest place in the water to a point outside it, for a swimmer put down somewhere by hand.
export function nearest(water, x, y, z) {
  const here = rest(water, x, y, z, Infinity);
  if (here) return here;
  for (let r = 0.1; r < 12; r += 0.1) {
    let best = null;
    for (let k = 0; k < 24; k += 1) {
      const a = (k / 24) * Math.PI * 2;
      const spot = rest(water, x + Math.sin(a) * r, y, z + Math.cos(a) * r, Infinity);
      if (spot && (!best || spot.off < best.off)) best = spot;
    }
    if (best) return best;
  }
  return null;
}

const TURNS = [0, 20, -20, 40, -40, 60, -60, 78, -78].map((degrees) => (degrees * Math.PI) / 180);

// One piece of a move: straight on, or else slid along whatever is met; and up or down by itself.
function nudge(water, s, dx, dy, dz) {
  for (const a of TURNS) {
    const c = Math.cos(a);
    const n = Math.sin(a);
    const to = rest(water, s.x + (dx * c - dz * n) * c, s.y + dy, s.z + (dz * c + dx * n) * c, STEEP + Math.abs(dy));
    if (to) return to;
  }
  return rest(water, s.x, s.y + dy, s.z, STEEP + Math.abs(dy));
}

export function move(water, s, dx, dy, dz) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) / STRIDE));
  for (let i = 0; i < n; i += 1) {
    const to = nudge(water, s, dx / n, dy / n, dz / n);
    if (!to) return false;
    s.x = to.x;
    s.y = to.y;
    s.z = to.z;
    s.open = !!to.cell.open;
  }
  return true;
}

// Whether the open water lies under (x, z), and whether that spot is one the eye can come up in.
export const over = (water, x, z) => Math.abs(x - water.basin.at[0]) < water.basin.half[0] && Math.abs(z - water.basin.at[1]) < water.basin.half[1];
const clear = (water, x, z) => water.cells.some((cell) => cell.open && within(cell, x, z));

// How deep the water stands over feet at (x, y, z): 0 out of it.
export const depthAt = (water, x, y, z) => (over(water, x, z) ? Math.max(0, water.surface - y) : 0);

// Whether feet on a floor at `y` can stand with the eye over the water, by a little more than it floats.
export const stands = (water, y, by = 0) => y + FEET >= water.surface + FLOAT + by;

///////////////
// The swimmer
///////////////

// In the water with the eye at (x, y, z), going at (vx, vy, vz); `falling` from the board or the
// deck, before the water is met. `lift` is seconds the water still bears one up after a plunge.
export function createSwimmer({ x, y, z, vx = 0, vy = 0, vz = 0, falling = false }) {
  return { x, y, z, vx, vy, vz, falling, lift: 0, open: true, under: false, stroke: 0, still: 0, wet: false };
}

// Through the air to the water: thrown on over the coping if need be, so nobody lands on its lip.
function fall(water, s, dt, events) {
  const [cx, cz] = water.basin.at;
  if (!clear(water, s.x, s.z)) {
    const far = Math.hypot(s.vx, s.vz);
    if (far < 2.4) {
      const [dx, dz] = far > 0.3 ? [s.vx / far, s.vz / far] : [cx - s.x, cz - s.z].map((v) => v / (Math.hypot(cx - s.x, cz - s.z) || 1));
      s.vx = dx * 2.4;
      s.vz = dz * 2.4;
    }
  }
  s.vy -= FALL * dt;
  const [x, z] = [s.x + s.vx * dt, s.z + s.vz * dt];
  if (clear(water, x, z) || !clear(water, s.x, s.z)) {
    s.x = x;
    s.z = z;
  }
  s.y += s.vy * dt;
  if (!clear(water, s.x, s.z)) {
    // Still over the edge: the feet do not go below the deck until it is behind them.
    if (s.y < water.deck + FEET) {
      s.y = water.deck + FEET;
      s.vy = Math.max(s.vy, 0);
      const d = Math.hypot(cx - s.x, cz - s.z) || 1;
      s.vx = ((cx - s.x) / d) * 2.4;
      s.vz = ((cz - s.z) / d) * 2.4;
    }
    return;
  }
  if (!s.wet && s.y - (s.dive ? 0.5 : FEET) < water.surface) {
    s.wet = true;
    events.push({ kind: 'splash', x: s.x, z: s.z, speed: Math.hypot(s.vy, s.vx * 0.5, s.vz * 0.5), dive: !!s.dive });
  }
  const lo = Math.min(...cellsAt(water, s.x, s.z).filter(({ cell }) => cell.open).map((cell) => cell.lo));
  if (s.y < water.surface || s.y <= lo) {
    s.falling = false;
    s.y = Math.max(s.y, lo);
    s.lift = 3;
    s.vy = Math.max(s.vy, s.dive ? -5 : -6.5);
  }
}

// A frame of swimming. `input` is { ahead, across, rise, yaw, pitch }: ahead, across and rise from -1
// to 1. `lap` is how far the surface stands over its level where the swimmer is, `spent` whether the
// breath has given out and the water carries them up. Returns what happened, for the ear and the
// eye: splash, in, out, stroke.
export function swim(water, s, dt, input, { lap = 0, spent = false } = {}) {
  const events = [];
  if (s.falling) {
    s.dive = s.dive || input.pitch < -0.5;
    fall(water, s, dt, events);
  } else {
    const ahead = spent ? 0 : input.ahead;
    const across = spent ? 0 : input.across;
    const rise = spent ? 0 : input.rise;
    const top = water.surface + FLOAT + lap;
    const diving = rise < 0 || (ahead > 0 && input.pitch < -DOWN);
    const afloat = s.open && s.y > water.surface - 0.06 && !diving && s.vy > -1.2;
    const level = afloat ? 1 : Math.cos(input.pitch);
    const f = Math.hypot(ahead, across) || 1;
    let wx = ((-Math.sin(input.yaw) * ahead * level + Math.cos(input.yaw) * across) / f) * PACE;
    let wz = ((-Math.cos(input.yaw) * ahead * level - Math.sin(input.yaw) * across) / f) * PACE;
    let wy = (afloat ? 0 : (Math.sin(input.pitch) * ahead) / f) * PACE + rise * PACE * 0.8;
    s.lift = Math.max(0, s.lift - dt);
    if (spent) {
      // Carried gently: out from under a ceiling first, then up.
      if (!s.open || cellsAt(water, s.x, s.z).some(({ cell }) => !cell.open)) {
        const [dx, dz] = [water.rise[0] - s.x, water.rise[1] - s.z];
        const d = Math.hypot(dx, dz) || 1;
        wx = (dx / d) * 1.1;
        wz = (dz / d) * 1.1;
        // Down to where the passage's head clears the eye.
        const pass = Math.min(...water.cells.filter((cell) => !cell.open).map((cell) => cell.ceil(...cell.at) - CROWN - 0.15));
        wy = Math.max(-0.8, Math.min(0.8, (Math.min(s.y, pass) - s.y) * 2));
      } else {
        wx = wz = 0;
        wy = 0.95;
      }
    } else if (s.lift > 0 && !diving && !afloat) wy += 1.5;
    const k = 1 - Math.exp(-PULL * dt);
    s.vx += (wx - s.vx) * k;
    s.vz += (wz - s.vz) * k;
    if (afloat && rise >= 0) {
      // Borne up: the eye rides a little over the surface, and bobs back to it.
      s.vy += ((top + (rise > 0 ? 0.12 : 0) - s.y) * 26 - s.vy * 6.5) * Math.min(dt, 0.05);
      s.lift = 0;
    } else s.vy += (wy - s.vy) * k;
    const was = [s.x, s.y, s.z];
    if (!move(water, s, s.vx * dt, s.vy * dt, s.vz * dt)) {
      const back = nearest(water, s.x, s.y, s.z);   // put down where there is no water: into it
      if (back) Object.assign(s, { x: back.x, y: back.y, z: back.z, open: !!back.cell.open });
    }
    if (s.open && s.y > top + 0.4) s.y = top + 0.4;
    if (dt > 0) {
      // What met a wall is no longer going at it.
      s.vx += ((s.x - was[0]) / dt - s.vx) * 0.5;
      s.vz += ((s.z - was[2]) / dt - s.vz) * 0.5;
      if (Math.abs(s.y - was[1]) < 1e-6) s.vy *= 0.5;
    }
    const pace = Math.hypot(s.vx, s.vy, s.vz);
    if (ahead || across || rise) {
      s.still = 0;
      s.stroke += dt;
      if (s.stroke > STROKE && pace > 0.8) {
        s.stroke = 0;
        events.push({ kind: 'stroke', x: s.x, y: s.y, z: s.z });
      }
    } else {
      s.still += dt;
      s.stroke = STROKE * 0.7;
    }
  }
  const under = !s.falling && s.y < water.surface + lap;
  if (under !== s.under) {
    s.under = under;
    events.push({ kind: under ? 'in' : 'out', x: s.x, z: s.z, speed: Math.abs(s.vy) });
  }
  return events;
}

// Where the owner may get out from here: the ladder they are up against, or with `haul` the edge of
// the deck they face, within arm's reach. { via, to, facing } or null. `firm(x, z)` says whether the deck
// there can be stood on.
export function wayOut(water, s, yaw, haul, firm) {
  if (s.falling || !s.open || s.y < water.surface - 0.25) return null;
  const look = [-Math.sin(yaw), -Math.cos(yaw)];
  const [cx, cz] = water.basin.at;
  const [hx, hz] = water.basin.half;
  const out = (n, x, z) => {
    for (const side of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.8, -1.8]) {
      for (const back of [0.75, 1.0, 1.3]) {
        const to = [x + n[0] * back + n[1] * side, z + n[1] * back + n[0] * side];
        if (firm(...to)) return { via: [x - n[0] * 0.3, water.deck + 0.05, z - n[1] * 0.3], to: [to[0], water.deck, to[1]], facing: Math.atan2(-n[0], -n[1]) };
      }
    }
    return null;
  };
  for (const { at, out: n } of water.ladders) {
    const along = (s.x - at[0]) * n[1] + (s.z - at[1]) * n[0];
    const off = (at[0] - s.x) * n[0] + (at[1] - s.z) * n[1];
    if (Math.abs(along) < 0.55 && off < 0.62 && look[0] * n[0] + look[1] * n[1] > 0.5) return out(n, at[0], at[1]);
  }
  if (!haul) return null;
  let best = null;
  for (const [n, off, x, z] of [[[1, 0], cx + hx - s.x, cx + hx, s.z], [[-1, 0], s.x - cx + hx, cx - hx, s.z], [[0, 1], cz + hz - s.z, s.x, cz + hz], [[0, -1], s.z - cz + hz, s.x, cz - hz]]) {
    if (off > 0.95 || look[0] * n[0] + look[1] * n[1] < 0.3) continue;
    if (!best || off < best.off) best = { off, n, x, z };
  }
  return best && out(best.n, best.x, best.z);
}
