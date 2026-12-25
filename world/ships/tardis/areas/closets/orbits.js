// The clock that the skies outside the ship's own windows go by, and the ways things go round in
// them: the time of day as the ship is told it (drive.clock, voyage.js), so that every machine shows
// the same sky, and each thing's time round as its distance gives it (Kepler: the square of the time as the cube of the distance).
import { THREE } from './kit.js';

export const TAU = Math.PI * 2;
export const DAY = 86400;                             // seconds; every time round below goes into it a whole number of times, so nothing jumps at midnight
export const clock = (t, drive) => (drive?.clock ?? t) % DAY;
export const round = (seconds, period) => TAU * ((seconds % period) / period);

// Something that stands high and never sets: it goes round `pole`, by way of `at`, once in `period`.
export function circling(pole, at, period) {
  const axis = new THREE.Vector3(...pole).normalize(), start = new THREE.Vector3(...at).normalize();
  return (seconds, out) => out.copy(start).applyAxisAngle(axis, round(seconds, period));
}

// The sky the observatory and the bedroom look out on. The ship keeps its windows on two worlds, a
// ringed one and a blue one, as heavy as each other, that go round the middle between them; the blue
// one has a moon. The stars turn slowly past behind them about `pole`. In metres and seconds, the
// eye near the origin and looking along -z.
export const PAIR = {
  middle: [-1, 0.6, -52], pole: [0, 0.5736, -0.8192], stars: 1080,
  square: [0, 0.9962, 0.0872],                         // square to the plane they go round in
  apart: 24, period: 288, ringed: 5.2, blue: 3.4,
  moon: { far: 7.56, r: 0.72, period: 72 },           // round the blue world, which is half of what holds the pair
  sun: [-0.7717, 0.4502, 0.4502], axis: [0.3589, 0.8574, 0.3689],
};
const pole = new THREE.Vector3(...PAIR.pole).normalize();
const square = new THREE.Vector3(...PAIR.square).normalize();
const wide = new THREE.Vector3(1, 0, 0), deep = new THREE.Vector3().crossVectors(square, wide);
const about = (angle, turn) => wide.clone().multiplyScalar(Math.cos(angle)).addScaledVector(deep, Math.sin(angle)).applyAxisAngle(pole, turn);

// Where they are at a time of the clock, as the shader (starry.js) has them.
export function worldsAt(seconds) {
  const turn = round(seconds, PAIR.stars), across = about(round(seconds, PAIR.period), turn), middle = new THREE.Vector3(...PAIR.middle);
  const blue = middle.clone().addScaledVector(across, -PAIR.apart / 2);
  return { ringed: middle.clone().addScaledVector(across, PAIR.apart / 2), blue, moon: blue.clone().addScaledVector(about(round(seconds, PAIR.moon.period), turn), PAIR.moon.far), turn };
}

// The glass way's sky, about its middle: the way goes round a great ringed world as the hangar does
// round its own, turning slower than it goes, so the world passes window after window one way and the
// sun and the stars the other. The world's moon goes round inside the way's own path.
export const GREAT = { centre: [0, 1, -12], far: 55.2, orbit: 800, stars: 1800, r: 24, moon: { far: 34.77, r: 3.4, period: 400 }, axis: [-0.30151, 0.90453, 0.30151] };
const UP = new THREE.Vector3(0, 1, 0);
export function greatAt(seconds, { world, moon, sun, axis, side }) {
  const stars = -round(seconds, GREAT.stars);
  // Each path a circle among the stars, leaning a little off the level, and seen past the way as it turns.
  const along = (angle, far, lean, out) => out.set(Math.cos(angle), Math.sin(angle) * Math.sin(lean), -Math.sin(angle) * Math.cos(lean)).multiplyScalar(far).applyAxisAngle(UP, stars);
  along(round(seconds, GREAT.orbit), GREAT.far, 0.09, world).add(moon.set(...GREAT.centre));
  along(round(seconds, GREAT.moon.period), GREAT.moon.far, 0.46, moon).add(world);
  sun.set(-0.78, 0.5, -0.37).normalize().applyAxisAngle(UP, stars);
  axis.set(...GREAT.axis).applyAxisAngle(UP, stars);
  side.set(...GREAT.axis).cross(new THREE.Vector3(0, 0, 1)).normalize().applyAxisAngle(UP, stars);
  return stars;
}

// The laundry's window looks out on a world that keeps one face to its two suns, so they stay low in its
// sky and are seen to go round the middle between them, the gold one three times as heavy as the other.
// Measured on the window's picture in heights of its scene, across and down; `lean` tips their way to it.
export const DAWN = { middle: [0.62, 0.43], far: [0.11, 0.33], r: [0.052, 0.026], period: 240, flat: 0.2, lean: 0.16 };
export function dawnAt(seconds, suns) {
  const a = round(seconds, DAWN.period), c = Math.cos(DAWN.lean), s = Math.sin(DAWN.lean);
  suns.forEach((sun, k) => {
    const far = DAWN.far[k] * (k ? 1 : -1), x = far * Math.cos(a), y = far * DAWN.flat * Math.sin(a);
    sun.set(DAWN.middle[0] + x * c - y * s, DAWN.middle[1] + x * s + y * c, far * Math.sin(a));   // z: toward the window
  });
  return suns;
}

// The banded world in the greenhouse's day: round and round over the great window, above the trees and
// never near the sun, which stands at (0.40, 0.70, -0.59). `spin` is its own day.
export const BANDED = { pole: [-0.4, 0.62, -0.68], at: [-0.16, 0.62, -0.77], period: 240, spin: 180 };
export const bandedAt = circling(BANDED.pole, BANDED.at, BANDED.period);
