// Serenity's lines: the shape of her hull that the rooms are fitted to, and the few fixed points
// the hull, the boarding and the rooms all share. hull.js builds the hull's plating, fittings and
// lamps over these lofts; plan.js fits the rooms inside them; ramp.js hangs the cargo ramp in the
// door. Nothing here is drawn.
//
// Hull metres, nose toward +z, the hangar deck at y = 0, port toward +x. She is 26.2 m long here, a
// little under a third of the real ship's 82 m, so she fits her berth.
//
// The silhouette, as the footage has it (frames 01 to 08 of the reference board): a long, low,
// faceted wedge of a head, a quarter of her length, its top sloping up from a blunt rounded nose
// to a raised spine; a deep, wide, flat-topped neck that rises from the body's top up to the head;
// a short fat mid-body with the cargo bay in its belly, its front face under the neck's root; and
// a big round rear section, nearly the body's full diameter, closing in a ribbed dome on a small
// hub. Landed she sits low on her belly; the engine pods hang level beside the body on short
// pylons from its widest point, about one pod-length out, their bellies near the deck.

const TAU = Math.PI * 2;

///////////////
// The lofts
///////////////

// Sections of the hull, tail to nose: [z, centre height, half beam, rise above the centre, drop
// below it, squareness, and the squareness below the centre when it differs]. Squareness 2 is an
// ellipse; higher is boxier.

// The head: a wedge, flat-sided, its top rising from the nose to a peaked spine over the bridge's
// back wall (the low squareness aft, drawn in sixteen flat facets, gives the spine its ridge), the
// bridge's sections forward as the rooms are fitted to them; a dropped beak and a deeper chin
// step into the narrower throat.
export const HEAD = [
  [7.4, 6.97, 1.97, 1.75, 1.33, 2.6, 4.0],
  [8.6, 7.10, 2.14, 1.98, 1.37, 2.35, 4.0],
  [10.0, 7.20, 2.09, 1.70, 1.19, 2.7, 3.8],
  [11.4, 7.00, 1.85, 1.57, 0.83, 2.45, 2.35],
  [12.6, 6.74, 1.54, 1.36, 0.71, 2.15, 2.25],
  [13.4, 6.36, 1.16, 0.91, 0.59, 2.0, 2.4],
  [13.85, 6.01, 0.74, 0.51, 0.37, 1.8, 2.5],
  [14.0, 5.91, 0.48, 0.24, 0.20, 2.0, 2.6],
];
// The neck: deep and wide, flat on top and at the sides, rising from where it leaves the body's top
// to the head; the cargo door is in the body's face under its root.
export const NECK = [
  [0.6, 5.85, 2.7, 2.05, 2.05, 4.0],
  [2.2, 5.95, 2.45, 2.05, 2.1, 4.0],
  [3.5, 6.0, 2.3, 2.1, 2.2, 4.0],
  [5.5, 6.3, 2.1, 2.05, 1.98, 3.4, 3.3],
  [6.6, 6.55, 1.84, 1.96, 1.77, 3.0, 3.1],
  [7.8, 6.87, 1.71, 1.82, 2.12, 3.0, 2.5],
  [8.52, 7.0, 1.72, 1.79, 1.80, 3.0, 2.5],
  [8.95, 7.02, 1.77, 1.60, 1.05, 2.8, 2.7],
];
// The mid-body: short and fat, its belly a hand over the deck, its face cut flat at the front under
// the neck for the cargo door; behind, it pinches in to the waist (frames 02, 06).
export const BODY = [
  [-3.2, 3.75, 3.45, 3.45, 3.35, 2.5, 3.6],
  [-2.2, 3.75, 3.8, 3.8, 3.4, 2.8, 4.0],
  [-1.0, 3.75, 3.95, 3.85, 3.4, 2.9, 4.4],
  [1.5, 3.7, 3.85, 3.8, 3.35, 2.9, 4.4],
  [3.0, 3.6, 3.45, 3.5, 3.25, 3.0, 4.2],
  [3.5, 3.5, 3.05, 3.25, 3.15, 3.2, 4.0],
];
// The rear section: a round bulb of its own behind the waist, nearly a third of her length and
// wider than the body at its widest ring, where the pylons leave it (frame 06), closing in the dome
// of radial ribs round the hub at the stern. Its fore end runs on inside the body.
export const REAR = [
  [-12.2, 3.85, 0.7, 0.7, 0.7, 2, 2],
  [-11.95, 3.85, 2.1, 2.1, 2.1, 2, 2],
  [-11.3, 3.85, 3.2, 3.2, 3.1, 2, 2.1],
  [-10.0, 3.88, 3.95, 3.95, 3.55, 2.1, 2.3],
  [-8.0, 3.9, 4.25, 4.1, 3.6, 2.2, 2.5],
  [-6.4, 3.85, 4.05, 3.9, 3.5, 2.3, 2.8],
  [-4.3, 3.8, 3.4, 3.3, 3.35, 2.4, 3.6],
  [-2.6, 3.75, 3.5, 3.45, 3.35, 2.5, 3.6],
];
export const LOFTS = { head: HEAD, neck: NECK, body: BODY, rear: REAR };

// One point of a section, at angle a round it (0 the port side's middle, PI / 2 the top), `inset`
// metres inside its skin.
export function rim(ring, a, inset = 0) {
  const [z, cy, hw, top, bottom, above, below = above] = ring;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const n = s >= 0 ? above : below;
  const x = (hw - inset) * Math.sign(c) * Math.abs(c) ** (2 / n);
  const y = cy + (s >= 0 ? top - inset : inset - bottom) * Math.abs(s) ** (2 / n);
  return [x, y, z];
}

// The section of a loft at any z, read off its listed sections.
export function ringAt(rings, z) {
  let i = 0;
  while (i < rings.length - 2 && z > rings[i + 1][0]) i += 1;
  const [a, b] = [rings[i], rings[i + 1]];
  const k = Math.min(1, Math.max(0, (z - a[0]) / (b[0] - a[0])));
  return [...a.slice(0, 6), a[6] ?? a[5]].map((v, j) => {
    if (j === 0) return z;
    const end = b[j] ?? b[5];
    return v + (end - v) * k;
  });
}

// How far a section reaches either side of the middle at height y, `inset` inside its skin.
export function halfAt(ring, y, inset = 0) {
  const [, cy, hw, top, bottom, above, below = above] = ring;
  const n = y >= cy ? above : below;
  const r = y >= cy ? (y - cy) / (top - inset) : (cy - y) / (bottom - inset);
  if (r >= 1) return 0;
  const s = r ** (n / 2);
  return (hw - inset) * Math.sqrt(1 - s * s) ** (2 / n);
}

// The height of a loft's upper skin at x, z.
export function topAt(rings, x, z) {
  const [, cy, hw, top, , n] = ringAt(rings, z);
  const c = Math.min(1, Math.abs(x) / hw) ** (n / 2);
  return cy + top * Math.sqrt(1 - c * c) ** (2 / n);
}

// The lofts that cover z.
export const loftsAt = (z) => [BODY, NECK, HEAD, REAR].filter((rings) => z >= rings[0][0] && z <= rings[rings.length - 1][0]);

// How far the hull reaches either side of the middle at height y and z, `inset` inside its skin:
// whichever of the lofts is widest there. 0 outside them all.
export function hullHalf(z, y, inset = 0) {
  let most = 0;
  for (const rings of loftsAt(z)) most = Math.max(most, halfAt(ringAt(rings, z), y, inset));
  return most;
}

// The lowest and highest the hull's skin reaches at z, `inset` inside it.
export function hullSpan(z, inset = 0) {
  let [low, high] = [Infinity, -Infinity];
  for (const rings of loftsAt(z)) {
    const [, cy, , top, bottom] = ringAt(rings, z);
    low = Math.min(low, cy - bottom + inset);
    high = Math.max(high, cy + top - inset);
  }
  return [low, high];
}

// A point on a loft's skin at angle a round it and z, `out` metres beyond the skin (less than 0:
// inside it). For the panes and struts of the bridge's glass, from outside and in.
export const onSkin = (rings, a, z, out = 0) => rim(ringAt(rings, z), a, -out);

///////////////
// The cargo door and its ramp
///////////////

// The cargo door is in the mid-body's flat face under the neck's root; its sill is the ramp's hinge
// line, and the middle of that sill is where the hull and the rooms meet (plan.js). The rooms are
// built GROW times the hull.
export const GROW = 1.5;
export const SILL = [0, 0.9, 3.5];
export const DOOR = { half: 1.4, high: 2.6 };

// The ramp is a leaf as tall as the door, which swings down on its foot until it slopes at `tilt`,
// then runs its tread a little out of the leaf to the deck: `leaf` and `reach` are the two lengths,
// `foot` where its lip then rests.
const LEAF = 2.6;
const REACH = 0.35;
const TILT = Math.asin((SILL[1] - 0.1) / (LEAF + REACH));
export const RAMP = {
  hinge: SILL,
  half: 1.25,                                       // half the width walked on, inside its kerbs
  leaf: LEAF,
  reach: REACH,
  tilt: TILT,
  open: Math.PI / 2 + TILT,                         // how far the leaf swings down from shut
  slope: Math.tan(TILT),                            // its fall for each metre out from the hinge
  foot: SILL[2] + (LEAF + REACH) * Math.cos(TILT),  // where its lip rests on the deck
};
// The tread's height at z once the ramp is down, from the sill to its foot.
export const rampY = (z) => SILL[1] - Math.max(0, z - SILL[2]) * RAMP.slope;

// How far the leaf has swung, and how far the tread has run out, with the doors `ajar` open: the leaf
// comes down over the first 0.7, the tread runs out over the rest.
const smooth = (p) => p * p * (3 - 2 * p);
const clamp = (v) => Math.min(1, Math.max(0, v));
export const swingOf = (ajar) => RAMP.open * smooth(clamp(ajar / 0.7));
export const runOf = (ajar) => REACH * smooth(clamp((ajar - 0.7) / 0.3));

///////////////
// The bridge's glass
///////////////

// The bridge looks out through the head's upper front: panes set into the slope of its top and
// shoulders between struts, meeting in a peak over the centre post (frames 01, 04, 40, 41). Each pane
// is a patch of the head's skin, `a` the angles round the section it spans (PI / 2 is the top's
// middle; greater toward starboard) and `z` its run along the head; the struts are the patches'
// edges. The centre post runs up the middle between the two halves.
const MID = Math.PI / 2;
const panes = [];
for (const side of [1, -1]) {
  const a = (from, to) => (side > 0 ? [MID - to, MID - from] : [MID + from, MID + to]);
  panes.push({ a: a(0.045, 0.63), z: [12.51, 13.82], side });  // the low front panes, over the consoles
  panes.push({ a: a(0.63, 1.66), z: [12.51, 13.82], side });   // into the slope of the cheek
  panes.push({ a: a(0.045, 0.63), z: [11.8, 12.51], side });   // the upper panes, over the seats
  panes.push({ a: a(0.63, 1.66), z: [11.8, 12.51], side });
}
export const GLASS = { panes, post: { a: [MID - 0.045, MID + 0.045], z: [11.8, 13.82] } };

// Warp the head's surface stations around a single peaked windscreen. Both skins and their
// glazing use these stations so no sliver of armor crosses an opening from the inside.
const windscreenSweep = [[10.15, 0], [11.8, 0.67], [12.51, 0.43], [13.82, 0.31], [14, 0]];
export function windscreenAt(a, station, out = 0) {
  let z = station;
  for (let i = 1; i < windscreenSweep.length; i += 1) {
    const [z1, d1] = windscreenSweep[i];
    if (station > z1) continue;
    const [z0, d0] = windscreenSweep[i - 1];
    if (station <= z0) break;
    const k = (station - z0) / (z1 - z0);
    z -= Math.abs(Math.cos(a)) ** 1.25 * (d0 + (d1 - d0) * k);
    break;
  }
  const at = onSkin(HEAD, a, z, out);
  const ridge = clamp((station - 12.4) / 1.42) * clamp((14 - station) / 0.18);
  at[1] += 0.19 * ridge * Math.max(0, Math.sin(a)) ** 2;
  return at;
}

const paneSteps = (from, to) => [from, (from + to) / 2, to];
export const GLASS_ANGLES = panes.flatMap(({ a }) => paneSteps(...a));
export const GLASS_STATIONS = panes.flatMap(({ z }) => paneSteps(...z));

// The long canopy window along the top of the neck (frame 01): seen from outside only, over the
// foredeck hall's ceiling.
export const CANOPY = { a: [MID - 0.42, MID + 0.42], z: [3.4, 6.9] };

// The old band of windows round the head, kept for the bridge as first built: a line through the
// head (z = `from`), the bearings of the posts and the heights of the band and of the small
// windows over it.
export const WINDOWS = {
  from: 11.4,
  sill: 7.45,
  head: 7.95,
  posts: [-60, -40, -20, 0, 20, 40, 60].map((d) => (d * Math.PI) / 180),
  upper: { low: 8.05, high: 8.2, panes: [[-30, -12], [12, 30]].map((pair) => pair.map((d) => (d * Math.PI) / 180)) },
};
// The point on the head's skin at a bearing from that line (0 straight ahead, toward port positive)
// and height y, `out` beyond it.
export function onHead(bearing, y, out = 0) {
  const s = Math.abs(Math.sin(bearing));
  const c = Math.cos(bearing);
  const tip = HEAD[HEAD.length - 1][0];
  const inside = (r) => {
    const z = WINDOWS.from + r * c;
    if (z > tip) return false;
    return halfAt(ringAt(HEAD, z), y) > r * s;
  };
  let [low, high] = [0, 4.5];
  for (let i = 0; i < 32; i += 1) {
    const mid = (low + high) / 2;
    if (inside(mid)) low = mid;
    else high = mid;
  }
  const r = low + out;
  return [r * Math.sin(bearing), y, WINDOWS.from + r * c];
}

///////////////
// The seat
///////////////

// The pilot's seat on the bridge, the right-hand (starboard) one of the two, in the hull: for the
// view from the bridge before anyone is inside. plan.js has it in the room as HELM.
const hullOf = ([x, y, z]) => [x / GROW + SILL[0], y / GROW + SILL[1], z / GROW + SILL[2]];
export const SEAT = { eye: hullOf([-0.95, 9.65, 12.9]), look: hullOf([-0.95, 9.3, 32.9]), light: { color: '#D8E2E8', intensity: 1.0 } };

///////////////
// The engine pods and the drive
///////////////

// The engine pods: fat ribbed drums, their intakes forward, hung level beside the body on short
// deep pylons from the rear bulb's widest ring, their roots on it. `pivot` is where each turns,
// at the pylon's tip in the drum's middle; x is the port one's. REST is level (frame 02), STAND
// thrust down for lift and landing.
export const POD = { pivot: [7.4, 1.95, -7.6], r: 1.45, long: 5.2, pylon: { y: 2.3, z: [-6.6, -8.6], root: 3.9 } };
export const REST = 0;
export const STAND = -Math.PI / 2;

// The drive at the stern: the dome of radial ribs and slots round the hub, its rim where the ring of
// pale-yellow panels in the shell lights on a burn: `rim.z` the band of the shell they fill, just
// short of the dome on the bulb's wide ring, `lamps` how many round it (frame 44).
export const DRIVE = { y: 3.85, hub: { z: -12.2, r: 0.7 }, rim: { z: [-10.55, -9.75], lamps: 16 }, dome: [-12.2, -10.0] };

// The skid that runs back under the stern (frame 02): a curved fin from under the waist to past the
// dome, its lowest point on the deck.
export const SKID = { points: [[-5.2, 0.55], [-7.5, 0.12], [-10.0, 0.05], [-11.6, 0.2], [-12.4, 0.55]], deep: 0.45, thick: 0.22 };

// Points of a circle, for anything round the hull's axis.
export const around = (n, r, y, z) => Array.from({ length: n }, (_, i) => [Math.cos((TAU * i) / n) * r, y + Math.sin((TAU * i) / n) * r, z]);

// How many steps a stair rising dy has at the given riser: the treads sit at heights k / steps of
// the rise, kit.js builds them and plan.js's floors step with them.
export const stairSteps = (dy, rise = 0.21) => Math.max(2, Math.ceil(Math.abs(dy) / rise - 1e-9));
