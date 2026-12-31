// The Planet Express ship's shape, in the hull's metres (three quarters of true size): the body's
// profile and sections, the stripe's line, the two decks, the nose stair and its doors, the window
// strip on top of the nose, the porthole row, the hatch panel and where the ship stands. Every
// other file reads the hull's measurements from here: hull.js builds the outside on them, plan.js
// lines the rooms up with them, and the rooms fit their linings, windows and portholes to them.
//
// Read from the frames of the show (refs/planetexpress/board.md and design.md): frame 05, the ship
// side on landed on a pad, gives the profile (19.6 m from the nose tip to the engine bell's face, a
// body 4.95 m deep at its fattest, a little aft of the middle, four to one with the bell); 02,
// 03 and 08 give the drooping nose with the stripe as its lip; 07 and 45, from astern, the round
// section; 06 and 15 the stance and the nose stair.
//
// The body is a lifting body: a deep belly under the stripe and a flattish top over it, each half a
// superellipse of its own depth round a section that is wider than it is tall, widest at the
// stripe. Ahead of the fattest section the top, the belly and the width close to the nose tip, the
// width slowest, so the nose is a wide flat lip; aft of it they taper short to where the engine's
// bell begins. The stripe runs level aft and falls toward the nose, so the tip droops below the
// line of the hull.
//
// A point of the skin is named by z along the hull and an angle a round the section: 0 toward +x
// (port), PI / 2 up, PI toward -x (starboard), 3 PI / 2 down.
import { THREE } from '../../../storyboard/rig.js';

///////////////
// The profile
///////////////

export const C = 3.9;                               // the stripe's height aft over the deck, and the main deck's
export const ZN = 11.2;                             // the nose's tip
export const ZM = 1.5;                              // the fattest section
export const ZT = -6.0;                             // where the body ends and the engine's bell begins
export const ZB = -8.4;                             // the bell's face
export const TOP = { max: 2.35, end: 1.8, p: 2.0, n: 2.6 };          // the top's depth over the stripe: fattest, at ZT, how it closes forward, its section's fullness
export const BELLY = { max: 2.6, end: 1.66, p: 1.8, k: 1.4, n: 2.2 };  // the belly's depth under the stripe, the same, and how it tapers aft
export const WIDE = { max: 2.75, end: 1.94, p: 2.4 };                 // the half width at the stripe: fattest, at ZT, how it closes forward
export const DROOP = 0.59;                          // how far the stripe falls from ZT to the nose's tip

const clamp = (v) => Math.min(1, Math.max(0, v));
const fwd = (z) => clamp((z - ZM) / (ZN - ZM));     // 0 at the fattest section, 1 at the tip
const aft = (z) => clamp((ZM - z) / (ZM - ZT));     // 0 at the fattest section, 1 at ZT
const close = (t, p) => Math.max(0, 1 - t ** p) ** (1 / p);

// The top's depth over the stripe at z.
export function top(z) {
  if (z >= ZM) return TOP.max * close(fwd(z), TOP.p);
  return TOP.max - (TOP.max - TOP.end) * aft(z) ** 2;
}

// The belly's depth under the stripe at z.
export function belly(z) {
  if (z >= ZM) return BELLY.max * close(fwd(z), BELLY.p);
  return BELLY.max - (BELLY.max - BELLY.end) * aft(z) ** BELLY.k;
}

// The half width at the stripe at z.
export function half(z) {
  if (z >= ZM) return WIDE.max * close(fwd(z), WIDE.p);
  return WIDE.max - (WIDE.max - WIDE.end) * aft(z) ** 2;
}

// The stripe's height at z: level aft, falling toward the tip.
export const stripeY = (z) => C - DROOP * clamp((z - ZT) / (ZN - ZT)) ** 2.2;

// A point of the skin at z and angle a, before any lift.
function point(z, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const up = s >= 0;
  const n = up ? TOP.n : BELLY.n;
  const x = half(z) * Math.sign(c) * Math.abs(c) ** (2 / n);
  const y = stripeY(z) + (up ? top(z) : belly(z)) * Math.sign(s) * Math.abs(s) ** (2 / n);
  return [x, y, z];
}

// The skin's outward normal at z and angle a.
export function normalAt(z, a) {
  const h = 1e-4;
  const da = new THREE.Vector3(...point(z, a + h)).sub(new THREE.Vector3(...point(z, a - h)));
  const zz = Math.min(ZN - 2 * h, z);
  const dz = new THREE.Vector3(...point(zz + h, a)).sub(new THREE.Vector3(...point(zz - h, a)));
  const n = new THREE.Vector3().crossVectors(da, dz).normalize();
  if (!Number.isFinite(n.x)) return new THREE.Vector3(0, 0, 1);
  // outward: away from the section's middle
  const p = point(z, a);
  if (n.x * p[0] + n.y * (p[1] - stripeY(z)) < 0) n.negate();
  return n;
}

// A point of the skin at z and angle a, moved `lift` out along the skin's normal.
export function onSkin(z, a, lift = 0) {
  const p = point(z, a);
  if (!lift) return p;
  const n = normalAt(z, a);
  return [p[0] + n.x * lift, p[1] + n.y * lift, p[2] + n.z * lift];
}

// The skin's lowest and highest points at x across and z along: the belly under and the roof over.
export function bellyAt(x, z) {
  const w = half(z);
  if (Math.abs(x) >= w) return stripeY(z);
  return stripeY(z) - belly(z) * (1 - Math.abs(x / w) ** BELLY.n) ** (1 / BELLY.n);
}
export function roofAt(x, z) {
  const w = half(z);
  if (Math.abs(x) >= w) return stripeY(z);
  return stripeY(z) + top(z) * (1 - Math.abs(x / w) ** TOP.n) ** (1 / TOP.n);
}

// Whether [x, y, z] lies inside the body, `margin` in from its skin.
export function within([x, y, z], margin = 0) {
  if (z < ZT || z > ZN) return false;
  const w = half(z) - margin;
  const dy = y - stripeY(z);
  const d = (dy >= 0 ? top(z) : belly(z)) - margin;
  if (w <= 0 || d <= 0) return false;
  const n = dy >= 0 ? TOP.n : BELLY.n;
  return Math.abs(x / w) ** n + Math.abs(dy / d) ** n <= 1;
}

// The angle round the section at z where the skin stands at height y, on the side of `side`
// (1 port, -1 starboard), on the upper half.
export function angleAt(z, y, side = 1) {
  const s = clamp((y - stripeY(z)) / top(z));
  const a = Math.asin(s ** (TOP.n / 2));
  return side > 0 ? a : Math.PI - a;
}

///////////////
// The decks and the way in
///////////////

export const MAIN = C;                              // the main deck: the bridge, the corridors, the rooms
export const LOW = MAIN - 2.1375;                   // the cargo hold's floor and the stair's head: 2.85 m under the main deck at true size
// The nose stair: it climbs aft from its foot on the deck to its head, level with the hold's
// floor, in `risers` even steps between rails `half` either side of the middle: broad, as in 15.
export const STAIR = { head: 5.3, risers: 7, tread: 0.3, half: 0.55 };
STAIR.foot = STAIR.head + STAIR.risers * STAIR.tread;     // 7.4
STAIR.rise = LOW / STAIR.risers;                          // 0.252
// The tread's height at z along the stair.
export const stairY = (z) => STAIR.rise * Math.min(STAIR.risers, Math.max(0, Math.ceil((STAIR.foot - z) / STAIR.tread - 1e-9)));
// The slot in the belly the stair comes down out of, under its grey hood, from the doors forward
// far enough that the eye stays under the hull all the way up.
export const OPENING = { half: 0.66, z0: STAIR.head, z1: 8.35 };
// The slot as the model has it (blender/sections.py), at stations `z` along it: how high the `lip` round it
// hangs at its edge, and the belly's `skin` just outside. The file's lip follows an older belly, which came lower
// toward the nose: `lift` is how far it is raised to this one's (hull.js liftLips), `lip` where it hangs then.
export const SLOT = {
  z: [5.3, 5.5, 5.8, 6.1, 6.5, 6.9, 7.3, 7.7, 8.0, 8.2, 8.35],
  lift: [0, 0, 0, 0, 0, 0.064, 0.203, 0.293, 0.328, 0.334, 0.341],
  lip: [1.34, 1.384, 1.481, 1.599, 1.767, 1.983, 2.286, 2.583, 2.812, 2.938, 3.076],
  skin: [1.45, 1.494, 1.568, 1.59, 1.772, 2.055, 2.347, 2.584, 2.729, 2.815, 2.877],
};
function along(heights, z) {
  const k = Math.min(SLOT.z.length - 2, Math.max(0, SLOT.z.findIndex((station) => station > z) - 1));
  const t = clamp((z - SLOT.z[k]) / (SLOT.z[k + 1] - SLOT.z[k]));
  return heights[k] + (heights[k + 1] - heights[k]) * t;
}
export const liftAt = (z) => (z >= SLOT.z.at(-1) ? SLOT.lift.at(-1) : along(SLOT.lift, z));
export const lipAt = (z) => along(z >= SLOT.z.at(-1) ? [SLOT.lip.at(-1), SLOT.lip.at(-1)] : SLOT.lip, z);
export const skinAt = (z) => along(z >= SLOT.z.at(-1) ? [SLOT.skin.at(-1), SLOT.skin.at(-1)] : SLOT.skin, z);
// the lit shaft over it, up to just under the main deck
export const SHAFT = { half: 0.66, top: LOW + 2.02 };
// the doors at the stair's head, into the hold
export const DOOR = { z: STAIR.head, half: 0.6, high: 1.95 };

///////////////
// Windows and marks
///////////////

// The window strip on the nose (13, 46, 50, 51), measured on the model (blender/windscreen.py): six
// panes flush with the skin, three a side of the bar in the middle, from their head (aft) to their sill
// (forward). `mid` is how far the foremost pane reaches from the middle and `half` the strip; the panes'
// corners are given to port, from the middle out, and the two sides are alike. y, a and b are the strip seen from dead ahead, as an ellipse round it: its middle
// over the stripe aft, its half width and its half height.
export const WIN = { head: 7.75, sill: 9.154, half: 1.826, mid: 0.835, y: 0.71, a: 1.826, b: 0.43 };
const HEAD = [[0, 5.046, 7.751], [0.835, 4.95, 7.751], [1.434, 4.949, 7.256], [1.826, 4.832, 6.98]];
const SILL = [[0, 4.296, 9.154], [0.835, 4.18, 9.154], [1.416, 4.398, 8.382], [1.806, 4.453, 7.792]];
// A point of the strip: x across, t from 0 at its head to 1 at its sill.
export function winAt(x, t) {
  const from = Math.max(0, HEAD.findLastIndex(([corner], i) => i < HEAD.length - 1 && Math.abs(x) >= corner));
  const along = clamp((Math.abs(x) - HEAD[from][0]) / (HEAD[from + 1][0] - HEAD[from][0]));
  const [head, sill] = [HEAD, SILL].map((edge) => edge[from].map((v, k) => v + (edge[from + 1][k] - v) * along));
  return [x, head[1] + (sill[1] - head[1]) * t, head[2] + (sill[2] - head[2]) * t];
}

// The portholes: one row a side, four, evenly spaced, high on the shoulder (05, 01): the middles of their
// glass as the model has them, to port and from the nose aft. portAt(i, side) is the middle of one.
export const PORTS = {
  z: [4.303, 3.202, 2.101, 1.0], y: C + 1.15, rim: 0.36, glass: 0.25,
  at: [[2.178, 5.105, 4.303], [2.264, 5.056, 3.202], [2.308, 5.052, 2.101], [2.310, 5.051, 1.0]],
};
export const portAt = (i, side = 1) => [side * PORTS.at[i][0], ...PORTS.at[i].slice(1)];

// The cream hatch panel on each flank amidships, just aft of the portholes and in line with them
// (01, 06, 11), with black rung marks over and under the stripe; inside, the round airlock door.
export const AIRLOCK = { z: -0.2, a: angleAt(-0.2, C + 0.95), wide: 0.75, tall: 1.5 };

///////////////
// The stance
///////////////

// Where the ship touches the deck, landed (05, 06, 12): the red tips of its two lower fins at the
// back, and the dish feet of the two cream struts under the belly, forward of them. The nose stair
// is its third leg. [x, z] each.
export const TIPS = [[-3.45, -7.7], [3.45, -7.7]];
export const STRUTS = [[-1.25, -2.75], [1.25, 0.2]];
export const FEET = [...STRUTS, ...TIPS];
// The lower fins are fixed to the hull and fold nowhere: landed, each lies along the deck on its
// lower edge, from its red tip forward (05: the edge level on the pad; 06, 12: the red tip on the
// floor). Where the hull itself is on the deck, then, for the contract's check: a strip a fin.
export const RESTS = TIPS.map(([x, z]) => ({ kind: 'rect', at: [x + Math.sign(x) * 0.165, z + 1.535], half: [0.345, 1.595] }));

// Where the hull pivots as it tips nose up to take off (42): under the engine, at the fins' tips.
export const PIVOT = [0, 0, -7.7];

///////////////
// Older names
///////////////

// The names the hull and rooms were first built with, for the files not yet rebuilt on the shape
// above: the hull's mean radius at z, its fattest, where the nose begins and how long it is, its
// fullness, its radius at the engine; the window strip as a visor seen from ahead (pane, onNose).
export const R = (TOP.max + BELLY.max) / 2;
export const Z0 = ZM;
export const NOSE = ZN - ZM;
export const P = TOP.p;
export const RT = (TOP.end + BELLY.end) / 2;
export const BOW = 0.12;
export const radius = (z) => (top(z) + belly(z)) / 2;
export function pane(rho, th) {
  return [WIN.a * rho * Math.cos(th), WIN.y + WIN.b * rho * Math.sin(th)];
}
// A point of the skin ahead of the fattest section seen from dead ahead at (x, y), y from the
// stripe aft, moved `lift` out along the skin's normal.
export function onNose(x, y, lift = 0) {
  let lo = ZM;
  let hi = ZN;
  for (let k = 0; k < 40; k += 1) {
    const z = (lo + hi) / 2;
    if (within([x, C + y, z])) lo = z;
    else hi = z;
  }
  const z = lo;
  const w = half(z);
  const dy = C + y - stripeY(z);
  const up = dy >= 0;
  const n = up ? TOP.n : BELLY.n;
  const d = up ? top(z) : belly(z);
  const cx = Math.sign(x) * Math.abs(Math.min(1, Math.abs(x) / Math.max(w, 1e-6))) ** (n / 2);
  const cy = Math.sign(dy) * Math.abs(Math.min(1, Math.abs(dy) / Math.max(d, 1e-6))) ** (n / 2);
  const a = Math.atan2(cy, cx);
  return onSkin(z, a, lift);
}
