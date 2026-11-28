// Pressure side 0 is the berth, side 1 is the suit deck.
import { LAYOUT, THRESHOLD } from './plan.js';

const INNER = LAYOUT.inner.x;
const OUTER = THRESHOLD.room[0];
const SLIDE = 0.55;
const EQUALIZE = 1.15;
const approach = (value, target, step) => value + Math.sign(target - value) * Math.min(Math.abs(target - value), step);

export function interlock() {
  return { inner: 0, outer: 0, pressure: 1, want: null, automatic: null, requested: false, equalizing: false, counts: {} };
}

export function command(lock, side, open = true) {
  if (open) lock.want = side;
  else if (lock.want === side) lock.want = null;
}

export function advance(lock, dt, { feet, where, still, requested }) {
  const inside = where === 'room' && Math.abs(feet.y) < 0.1;
  const heading = -Math.sin(feet.yaw);
  let automatic = null;
  if (where === 'porch' && requested) automatic = 'outer';
  if (inside && Math.abs(feet.z) < 0.54) {
    if ((feet.x >= INNER && feet.x < INNER + 1.05 && heading < -0.45) ||
        (feet.x < INNER && heading > 0.45)) automatic = 'inner';
    if (feet.x < INNER - 0.24 && heading < -0.45) automatic = 'outer';
  }
  if (!still) {
    lock.want = null;
  } else if (automatic !== lock.automatic && automatic) {
    command(lock, automatic);
  } else if (where === 'porch' && requested !== lock.requested) {
    command(lock, 'outer', requested);
  }
  if (inside && feet.x > INNER + 1.7 && lock.want === 'inner') lock.want = null;
  lock.automatic = still ? automatic : null;
  lock.requested = still && requested;

  const guarded = (side) => inside && Math.abs(feet.z) < 0.77 &&
    Math.abs(feet.x - (side === 'inner' ? INNER + 0.08 : OUTER)) < 0.20;
  lock.equalizing = false;
  for (const side of ['inner', 'outer']) {
    if (lock.want !== side && !(still && guarded(side))) lock[side] = approach(lock[side], 0, dt / SLIDE);
  }
  if (!lock.want) return;
  const side = lock.want;
  const other = side === 'inner' ? 'outer' : 'inner';
  if (lock[other] > 0) return;
  const target = side === 'inner' ? 1 : 0;
  if (lock.pressure !== target) {
    lock.equalizing = true;
    lock.pressure = approach(lock.pressure, target, dt / EQUALIZE);
    return;
  }
  lock[side] = approach(lock[side], 1, dt / SLIDE);
}

export function allows(lock, x, y, z) {
  return Math.abs(y) >= 0.1 || Math.abs(z) >= 0.76 || Math.abs(x - INNER - 0.08) >= 0.16 || lock.inner >= 0.99;
}
