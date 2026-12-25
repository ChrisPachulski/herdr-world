// When the statue may stand otherwise than it did: only once no part of it has been drawn for a while.
const { abs, atan2, hypot, PI } = Math;
export const UNSEEN = 0.7;
export const CLOSE = 5.5;                             // nearer than this its hands come down
export const REACH = 2.4;                             // nearer than this they are held out
export const BOLD = 3;                                // so many looks away while one is close, and they are held out all the same
const apart = (a, b) => { const d = a - b; return abs(d - PI * 2 * Math.round(d / (PI * 2))); };
// Touched: she keeps as still as stone, and the next look away finds her hands out.
export const touched = (her) => { her.looks = BOLD; };
// The lamps have failed: in the dark she has turned to whoever is there, hands out, seen or not.
export function lunge(her, dx, dz) {
  her.looks = BOLD;
  her.turned = { way: atan2(dx, dz), pose: 'reaching' };
  return her.turned;
}
export const stance = () => ({ gone: 0, last: 0, seenAt: 0, turned: null, looks: 0, away: false });
// One picture later: t the time, drawn whether any of it was in the last one, (dx, dz) the way to who is there.
// Returns the bearing it now faces and its pose (weeping, watching or reaching), or null while it stands as it did.
export function restand(her, t, drawn, dx, dz, ready = true) {
  const step = Math.min(0.2, Math.max(0, t - her.last));
  her.last = t;
  if (drawn) { her.seenAt = t; her.away = false; }
  her.gone = t - her.seenAt < 0.25 ? 0 : her.gone + step;
  if (her.gone < UNSEEN || !ready) return null;
  const far = hypot(dx, dz);
  if (far >= CLOSE) her.looks = 0;
  else if (!her.away) her.looks += 1;
  her.away = true;
  const pose = far >= CLOSE ? 'weeping' : far < REACH || her.looks >= BOLD ? 'reaching' : 'watching';
  const way = atan2(dx, dz);
  if (her.turned && apart(her.turned.way, way) < 0.06 && her.turned.pose === pose) return null;
  her.turned = { way, pose };
  return her.turned;
}
