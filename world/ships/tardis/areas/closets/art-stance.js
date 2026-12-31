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
// Whether any of her is in the picture. three.js draws whatever a ball round her touches, and the ball is a metre
// wider than she is: turned from, she was still drawn, and so still stone, for ten degrees after the last of her
// had left. m: the picture's matrix times her own, sixteen numbers; ends: her box, low corner then high; place: her
// corners, three numbers each. The box is asked first, then the corners, which are a centimetre apart.
export function sighted(m, ends, place) {
  const at = (x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[3] * x + m[7] * y + m[11] * z + m[15]];
  const past = [0, 0, 0, 0, 0];                       // how many of the box's corners lie left, right, below, above, behind
  for (let k = 0; k < 8; k += 1) {
    const [x, y, w] = at(ends[k & 1 ? 3 : 0], ends[k & 2 ? 4 : 1], ends[k & 4 ? 5 : 2]);
    [x < -w, x > w, y < -w, y > w, w <= 0].forEach((out, side) => { if (out) past[side] += 1; });
  }
  if (past.includes(8)) return false;
  for (let i = 0; i < place.length; i += 3) {
    const [x, y, z] = [place[i], place[i + 1], place[i + 2]];
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (w > 0 && abs(m[0] * x + m[4] * y + m[8] * z + m[12]) <= w && abs(m[1] * x + m[5] * y + m[9] * z + m[13]) <= w) return true;
  }
  return false;
}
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
