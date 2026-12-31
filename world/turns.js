// Turns: how a flying ship points. A ship in flight flies nose first: its nose is along the way
// it moves, and when that way changes it turns, banking into the turn, rather than sliding or
// going backwards. sorties.js and voyage.js pose their ships with these.
//
//   facing(dir, upright)      the hull's rotation for a nose along `dir`
//   banked(dir, up, roll)     the same, rolled about the nose
//   follow(course, want, dt)  the nose brought round toward a new way, no faster than a ship turns
//   homeward(start)           the turn round for home out of a path round a planet: hold, bank
//                             round through a half turn about the ship's own size, and away nose first
import { THREE } from '../storyboard/rig.js';

const TIP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
export const smooth = (k) => {
  const x = Math.min(1, Math.max(0, k));
  return x * x * (3 - 2 * x);
};

// The rotation that points a hull's nose along `dir`. An upright ship's nose is its top.
// `top`, if given, is the way its top is kept, in place of the world's up.
export function facing(dir, upright, top = null) {
  if (top) {
    const z = dir.clone().normalize();
    const x = new THREE.Vector3().crossVectors(top, z).normalize();
    const held = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
    return upright ? held.multiply(TIP) : held;
  }
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.asin(Math.min(1, Math.max(-1, dir.y))), Math.atan2(dir.x, dir.z), 0, 'YXZ'));
  return upright ? q.multiply(TIP) : q;
}

// The nose of a hull turned by `q`: +z, or +y for one that stands upright.
export function noseOf(q, upright) {
  return new THREE.Vector3(0, upright ? 1 : 0, upright ? 0 : 1).applyQuaternion(q);
}

// facing(), rolled `roll` radians about the nose: positive rolls the top toward `toward`, the
// middle of the turn. `over` is the way the top is kept, as facing() takes it.
export function banked(dir, upright, roll = 0, toward = null, over = null) {
  const q = facing(dir, upright, over);
  if (!roll || !toward) return q;
  const top = new THREE.Vector3(0, upright ? 0 : 1, upright ? -1 : 0).applyQuaternion(q);
  // In a steady orbit the middle of the turn is straight below, so this is rounding noise about nought:
  // taken by its sign alone the lean flips from side to side every frame, and the ship shakes. It
  // comes on over the first few degrees instead.
  const side = Math.min(1, Math.max(-1, toward.dot(new THREE.Vector3().crossVectors(dir, top)) / 0.05));
  return new THREE.Quaternion().setFromAxisAngle(dir, roll * side).multiply(q);
}

// The nose brought round toward `want` (a unit vector), turning no faster than `rate` radians a
// second, its turn gathering and losing pace no faster than PACE. `course` keeps { nose, spin,
// roll, toward, was } between frames: the nose, its turn (an axis scaled by radians a second),
// the bank that turn gives, the way the middle of the turn lies, and the last `want`. The turn
// carries on the way `want` itself is turning, so a slow, steady change (going round a planet)
// is followed exactly, with no lag.
const RATE = 1.4;                                   // radians a second a ship turns at the most
const PACE = 3;                                     // radians a second, each second, that turn gathers or loses pace
const GAIN = 3;                                     // how hard the nose closes on the way, a second
const BANK = 0.55;                                  // radians of roll at the fastest turn
export function follow(course, want, dt, rate = RATE) {
  if (!course.nose) {
    course.nose = want.clone();
    course.spin = new THREE.Vector3();
    course.roll = 0;
    course.toward = new THREE.Vector3();
    course.was = want.clone();
  }
  if (dt > 0) {
    // The way's own turn since the last frame, and the turn still to make onto it.
    const own = new THREE.Vector3().crossVectors(course.was, want);
    const ownAngle = Math.atan2(own.length(), course.was.dot(want));
    if (own.lengthSq() > 1e-16) own.normalize().multiplyScalar(ownAngle / dt);
    else own.set(0, 0, 0);
    const left = new THREE.Vector3().crossVectors(course.nose, want);
    const angle = Math.atan2(left.length(), course.nose.dot(want));
    if (left.lengthSq() > 1e-16) left.normalize();
    else if (angle > 1) left.set(0, 1, 0).addScaledVector(course.nose, -course.nose.y).normalize();
    else left.set(0, 0, 0);
    // As fast as will still let the turn ease off just as the nose comes onto the way.
    const close = Math.min(GAIN * angle, Math.sqrt(2 * PACE * angle) * 0.9);
    const wanted = own.addScaledVector(left, close);
    if (wanted.length() > rate) wanted.setLength(rate);
    const change = wanted.sub(course.spin);
    if (change.length() > PACE * dt) change.setLength(PACE * dt);
    course.spin.add(change);
    const turn = course.spin.length();
    if (turn > 1e-9) {
      course.toward.crossVectors(course.spin, course.nose).normalize();
      course.nose.applyAxisAngle(course.spin.clone().divideScalar(turn), turn * dt).normalize();
    }
    course.was.copy(want);
    const bank = BANK * Math.min(1, turn / rate);
    course.roll += (bank - course.roll) * (1 - Math.exp(-dt * 6));
  }
  return course;
}

// Heading home from a path round a planet: the ship holds its line a moment, easing to a
// turning pace; banks round through a half turn toward the planet about its own size across;
// and flies away nose first back the way it came in, faster and faster until it jumps.
// `start` is { at, heading, inward, speed, span }: where it is, the way it is going, the way
// to the planet (square to heading), how fast it is going, and its size. Gives { seconds,
// pose(t) }; pose gives { at, nose, toward, roll, speed, late } at `t` seconds, where `late` is
// how far through the run away it is, 0 to 1.
export const HOME = { hold: 1.1, turn: 3, away: 2.9 };
export function homeward({ at, heading, inward, speed, span }) {
  const across = 2 * Math.max(7, span * 0.9);       // the turn's width, side to side: about the ship's own size each way
  // The curve of the turn, gathering and easing off: curvature 1 - cos over its length, which
  // turns it through half a turn. Laid out once at unit length, then scaled to its width.
  const N = 480;
  const unit = [{ x: 0, y: 0, a: 0 }];
  for (let i = 1; i <= N; i += 1) {
    const u0 = (i - 1) / N;
    const u1 = i / N;
    const um = (u0 + u1) / 2;
    const am = Math.PI * (um - Math.sin(2 * Math.PI * um) / (2 * Math.PI));
    const last = unit[i - 1];
    unit.push({ x: last.x + Math.cos(am) / N, y: last.y + Math.sin(am) / N, a: Math.PI * (u1 - Math.sin(2 * Math.PI * u1) / (2 * Math.PI)) });
  }
  const length = across / unit[N].y;
  const pace = length / HOME.turn;                  // the pace through the turn
  const v0 = Math.max(pace, speed);
  const held = HOME.hold * (v0 + pace) / 2;         // the way covered while easing to that pace
  const reach = 900;                                // metres it runs away before it jumps
  const run = (s) => {
    if (s <= held) return { x: s, y: 0, a: 0 };
    if (s <= held + length) {
      const f = ((s - held) / length) * N;
      const i = Math.min(N - 1, Math.floor(f));
      const k = f - i;
      const p = unit[i];
      const q = unit[i + 1];
      return { x: held + length * (p.x + (q.x - p.x) * k), y: length * (p.y + (q.y - p.y) * k), a: p.a + (q.a - p.a) * k };
    }
    const end = unit[N];
    return { x: held + length * end.x - (s - held - length), y: length * end.y, a: Math.PI };
  };
  const along = (t) => {
    if (t <= HOME.hold) {
      // Easing from its own pace to the turn's: the distance is the integral of a smoothstep blend.
      const k = t / HOME.hold;
      return HOME.hold * (v0 * k + (pace - v0) * (k * k * k - (k * k * k * k) / 2));
    }
    if (t <= HOME.hold + HOME.turn) return held + pace * (t - HOME.hold);
    const tau = Math.min(HOME.away, t - HOME.hold - HOME.turn);
    return held + length + pace * tau + reach * (tau / HOME.away) ** 3;
  };
  const curve = (s) => {
    const u = Math.min(1, Math.max(0, (s - held) / length));
    return (1 - Math.cos(2 * Math.PI * u)) / 2;     // 0 on the straights, 1 at the tightest of the turn
  };
  // How far along the first line a camera riding beside it has gone by `t`: with the ship while
  // it holds, so the ship hangs still in view, then slowing to a stop as the ship turns, so the
  // ship comes round and back past it.
  const STOP = 1.6;
  const travel = (t) => {
    if (t <= HOME.hold) return along(t);
    const tau = Math.min(STOP, t - HOME.hold);
    return held + pace * (tau - (tau * tau) / (2 * STOP));
  };
  return {
    seconds: HOME.hold + HOME.turn + HOME.away,
    across,
    travel,
    pose(t) {
      const s = along(t);
      const p = run(s);
      const position = at.clone().addScaledVector(heading, p.x).addScaledVector(inward, p.y);
      const nose = heading.clone().multiplyScalar(Math.cos(p.a)).addScaledVector(inward, Math.sin(p.a)).normalize();
      const toward = heading.clone().multiplyScalar(-Math.sin(p.a)).addScaledVector(inward, Math.cos(p.a)).normalize();
      const late = t > HOME.hold + HOME.turn ? Math.min(1, (t - HOME.hold - HOME.turn) / HOME.away) : 0;
      return { at: position, nose, toward, roll: BANK * curve(s), late };
    },
  };
}

// A turn through `theta` radians whose curvature gathers and eases off (1 - cos over its
// length), laid out at unit length: [{ x, y, a }] at n even steps, x along the way in, y toward
// the side it turns to, a how far round it has come.
function arcOf(theta, n = 240) {
  const turned = (u) => theta * (u - Math.sin(2 * Math.PI * u) / (2 * Math.PI));
  const table = [{ x: 0, y: 0, a: 0 }];
  for (let i = 1; i <= n; i += 1) {
    const am = turned((i - 0.5) / n);
    const last = table[i - 1];
    table.push({ x: last.x + Math.cos(am) / n, y: last.y + Math.sin(am) / n, a: turned(i / n) });
  }
  return table;
}
function onArc(table, u) {
  const n = table.length - 1;
  const f = Math.min(1, Math.max(0, u)) * n;
  const i = Math.min(n - 1, Math.floor(f));
  const k = f - i;
  const p = table[i];
  const q = table[i + 1];
  return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, a: p.a + (q.a - p.a) * k };
}

// A swing across from one body's path to another's (1 to 9 in orbit), worked out as it starts:
// first, if the way onto the new path lies off to one side or behind, a banked turn round toward
// it at the pace it goes round, as wide as that pace makes it; then straight across along the
// line that meets the new path square to its radius, going the way the ship goes round there.
// So the ship never stops, slides or goes backwards.
const SWING = { pace: 20, least: 0.05 };            // the least pace across, and the least turn worth making
function swingOf(o, body, now) {
  const { path, shift } = o;
  const from = path.at.clone();
  // Worked out in the plane of the path through the ship; how far the new body stands above
  // that plane is climbed (or dropped) smoothly over the whole swing.
  const rise = body.clone().sub(from).dot(path.n);
  const target = body.clone().addScaledVector(path.n, -rise);
  const heading = path.nose ? path.nose.clone() : path.heading.clone();
  const pace = Math.max(SWING.pace, shift.rate * shift.far);
  const flat = (v) => v.addScaledVector(path.n, -v.dot(path.n));
  const outAt = (angle) => path.u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(path.v, Math.sin(angle));
  const headingAt = (angle) => path.u.clone().multiplyScalar(-Math.sin(angle)).addScaledVector(path.v, Math.cos(angle));
  // Where a line from `end` meets the new path going round it: the tangent from `end` to the
  // circle of the path, on the side that is the way round.
  const meet = (end) => {
    const w = flat(target.clone().sub(end));
    const d = w.length();
    const base = Math.atan2(w.dot(path.v), w.dot(path.u));
    const phi = Math.acos(Math.max(-1, Math.min(1, -now.far / Math.max(d, now.far + 1e-3))));
    for (const angle of [base + phi, base - phi]) if (headingAt(angle).dot(w) > 0) return angle;
    return base + phi;
  };
  // The turn that comes out of it on the line to the new path: the side it turns to is the side
  // the new path lies on, and the half turn or less whose way out runs straight onto it.
  const first = flat(target.clone().addScaledVector(outAt(meet(from)), now.far).sub(from)).normalize();
  let side = first.clone().addScaledVector(heading, -first.dot(heading));
  side = side.lengthSq() > 1e-6 ? side.normalize() : path.out.clone().negate();
  const shape = (theta, n) => {
    // Long enough that the turn never asks more of the nose than follow() gives it: its fastest
    // turn, and how fast that turn gathers.
    const seconds = Math.max((2 * theta) / (0.85 * RATE), Math.sqrt((2 * Math.PI * theta) / (0.8 * PACE)));
    const length = seconds * pace;
    const table = arcOf(theta, n);
    const last = table[table.length - 1];
    const end = from.clone().addScaledVector(heading, last.x * length).addScaledVector(side, last.y * length);
    const leave = heading.clone().multiplyScalar(Math.cos(theta)).addScaledVector(side, Math.sin(theta)).normalize();
    return { table, length, seconds, end, leave };
  };
  const miss = (theta) => {
    const { end, leave } = shape(theta, 48);
    const way = flat(target.clone().addScaledVector(outAt(meet(end)), now.far).sub(end)).normalize();
    const further = heading.clone().multiplyScalar(-Math.sin(theta)).addScaledVector(side, Math.cos(theta));
    return Math.atan2(way.dot(further), way.dot(leave));
  };
  let theta = 0;
  let best = Math.abs(miss(0));
  for (let k = 1; k <= 400 && best > 1e-4; k += 1) {
    const at = (Math.PI * k) / 400;
    const m = Math.abs(miss(at));
    if (m < best) {
      best = m;
      theta = at;
    }
  }
  // Narrowed down about the best found.
  for (let step = Math.PI / 800; step > 1e-5; step /= 2) {
    for (const at of [theta - step, theta + step]) {
      const m = at >= 0 && at <= Math.PI ? Math.abs(miss(at)) : Infinity;
      if (m < best) {
        best = m;
        theta = at;
      }
    }
  }
  let turn = null;
  let end = from.clone();
  let leave = heading.clone();
  if (theta > SWING.least) {
    const made = shape(theta, 240);
    turn = { table: made.table, length: made.length, side, seconds: made.seconds };
    end = made.end;
    leave = made.leave;
  }
  const angle = meet(end);
  const out = outAt(angle);
  const arrive = headingAt(angle);
  const reach = target.clone().addScaledVector(out, now.far).distanceTo(end);
  const speed = now.rate * now.far;
  // At an even pace across where it can be, from the pace it leaves at to the pace of the new
  // path; quicker in the middle when the way is long. Never so slow that it would double back.
  const seconds = Math.max(0.5, Math.min(shift.seconds, (2 * reach) / Math.max(pace + speed, 1e-6)));
  return { from, heading, pace, turn, end, leave, angle, out, arrive, speed, seconds, total: (turn?.seconds ?? 0) + seconds, start: o.angle, rise, reach };
}

// One step along the path round a body: `o` is { path, angle, focus, shift, steer }, `bodies`
// { at(i), ring(i) }: where body i is, and how far out and how fast a ship goes round it. The
// ship goes round anticlockwise seen from above, so the body is on its left; a swing across to
// another body (`shift`, from focusOn in voyage.js: the old path's middle, size and pace, and
// how long it means to take) goes as swingOf() lays it out. Sets path.at, path.out (from the
// body), path.heading (along the path round it), and path.nose, path.roll and path.toward:
// where the nose points, kept to the way the ship is really going by follow().
export function orbitStep(o, bodies, dt) {
  const { path } = o;
  const now = bodies.ring(o.focus);
  const target = bodies.at(o.focus);
  let centre = target;
  let { far, rate, radius } = now;
  let at = null;
  if (o.shift) {
    const shift = o.shift;
    shift.plan ??= swingOf(o, target, now);
    const plan = shift.plan;
    shift.t += dt;
    const t = Math.min(shift.t, plan.total);
    const k = ease(t / plan.total);
    centre = shift.centre.clone().lerp(target, k);
    far = shift.far + (now.far - shift.far) * k;
    rate = shift.rate + (now.rate - shift.rate) * k;
    radius = shift.radius + (now.radius - shift.radius) * k;
    const turned = plan.turn?.seconds ?? 0;
    if (t < turned) {
      const p = onArc(plan.turn.table, t / turned);
      at = plan.from.clone().addScaledVector(plan.heading, p.x * plan.turn.length).addScaledVector(plan.turn.side, p.y * plan.turn.length);
    } else {
      // Hermite: from the end of the turn at its pace, onto the new path at its own.
      const u = (t - turned) / plan.seconds;
      const u2 = u * u;
      const u3 = u2 * u;
      const onto = target.clone().addScaledVector(path.n, -plan.rise).addScaledVector(plan.out, now.far);
      at = plan.end.clone().multiplyScalar(2 * u3 - 3 * u2 + 1)
        .addScaledVector(plan.leave, (u3 - 2 * u2 + u) * plan.seconds * plan.pace)
        .addScaledVector(onto, -2 * u3 + 3 * u2)
        .addScaledVector(plan.arrive, (u3 - u2) * plan.seconds * plan.speed);
    }
    // Climbing (or dropping) to the new path in step with how far along the swing it is, easing
    // in and out, so the way it goes bends smoothly and comes level onto the new path.
    const length = plan.turn?.length ?? 0;
    const along = t < turned ? (t / turned) * length : length + at.clone().sub(plan.end).dot(plan.leave);
    at.addScaledVector(path.n, plan.rise * smooth(along / (length + plan.reach)));
    // How far round it is, for where the camera looks: from where it was to where it comes onto
    // the new path, the short way.
    const swing = Math.atan2(Math.sin(plan.angle - plan.start), Math.cos(plan.angle - plan.start));
    o.angle = plan.start + swing * k;
    if (shift.t >= plan.total) {
      o.angle = plan.angle + now.rate * (shift.t - plan.total);
      o.shift = null;
      at = null;
    }
  } else {
    o.angle += rate * dt;
  }
  const was = o.last ?? null;
  path.out.copy(path.u).multiplyScalar(Math.cos(o.angle)).addScaledVector(path.v, Math.sin(o.angle));
  path.heading.copy(path.u).multiplyScalar(-Math.sin(o.angle)).addScaledVector(path.v, Math.cos(o.angle));
  path.centre.copy(centre);
  path.far = far;
  path.rate = rate;
  path.radius = radius;
  if (at) path.at.copy(at);
  else path.at.copy(centre).addScaledVector(path.out, far);
  o.last = path.at.clone();
  // Round a body the ship goes the way it heads; in a swing, the way it is carried.
  const moved = was && dt > 0 ? path.at.clone().sub(was) : null;
  const want = o.shift && moved && moved.lengthSq() > 1e-8 ? moved.normalize() : path.heading;
  follow(o.steer, want, dt);
  path.nose = o.steer.nose;
  path.roll = o.steer.roll;
  path.toward = o.steer.toward;
  return o;
}

const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
