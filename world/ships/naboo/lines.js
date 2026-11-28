// The Naboo royal starship's lines: the hull's long section and planform as the film shows them, and
// where its feet stand on the deck. hull.js builds the hull from these and plan.js stands the owner
// round them, so both read one record and neither imports the other.
//
// Read from frame 03 of the reference board (the near profile on Tatooine, refs/naboo/frames), nose
// tip to the end of the pods' spikes taken as the hull's 26.3 m, heights over the deck measured on
// the same scale and the whole profile lifted 0.35 m on its legs: at the film's own proportion the
// keel stands 1.45 m over the deck, under the owner's eye, and the walk from the porch to the ramp
// needs 1.72 m (check.mjs, "the way up to the doorway keeps the eye under the hull"). The planform
// is read from frames 01, 02 and 05, which show it only in perspective; the hull part may refine it
// against the pairs, but the keel between z = 0.5 and z = 10 is the walk's and stays as it is here.
//
// Each list is [z, value] from the nose aft. Metres, hull coordinates (contract.md): +z the nose,
// +y up, the deck at y = 0.

export const LIFT = 0.35;                           // how far the film's profile is lifted on its legs

// The keel: the underside along the middle line, lowest under the dome.
export const KEEL = [[13.9, 2.28], [13.4, 2.2], [12.0, 2.14], [9.0, 2.0], [6.3, 1.88], [3.8, 1.83], [1.4, 1.75], [-0.7, 1.72], [-3.5, 1.75], [-5.8, 1.86], [-7.6, 2.08], [-8.4, 2.26]];

// The spine: the top along the middle line, the dome left off (DOME below).
export const SPINE = [[13.9, 2.32], [13.4, 2.5], [12.0, 2.7], [9.0, 2.95], [6.3, 3.12], [3.8, 3.25], [1.4, 3.33], [-0.7, 3.36], [-3.5, 3.26], [-5.8, 3.02], [-7.6, 2.62], [-8.4, 2.3]];

// The chine: the sharp edge all round the lens, nearly level from the nose tip aft.
export const CHINE = [[13.9, 2.28], [9.0, 2.25], [3.8, 2.24], [-3.5, 2.27], [-8.4, 2.28]];

// Half the body's width at its chine: a broad, rounded spatula at the nose, blunt in plan, widening
// steadily aft to its widest behind the dome, where the wings sweep on out of it to the pods; the
// body closes between the wings' trailing edges with no lobe of its own (frames 02, 05).
export const HALF = [[13.9, 0], [13.86, 0.36], [13.72, 0.62], [13.45, 0.86], [12.9, 1.08], [12.0, 1.27], [10.0, 1.55], [8.0, 1.82], [6.0, 2.07], [4.0, 2.32], [2.0, 2.56], [0.0, 2.8], [-2.0, 2.9], [-4.0, 2.62], [-5.8, 2.0], [-7.4, 1.1], [-8.4, 0]];

// The wings: from the body's flank, the leading edge sweeping out and back from z = 1.0 to the neck,
// the trailing edge from the body at z = -8.0 forward to the neck; each thins and curls up into a
// swan neck that meets the pod's inboard flank from behind the bulb (frames 02, 09).
export const WING = { lead: [[2.8, 0.2], [4.0, -2.7]], trail: [[0.9, -8.1], [4.0, -6.3]], root: 0.3, tip: 0.1 };

// The bridge dome: a big smooth hump faired into the spine, half the ship's length back from the
// nose, a fifth of the body long and rising well clear of it; five dark panes across its forward
// face (frames 01, 02, 03).
export const DOME = { from: 3.0, crest: -0.58, to: -3.8, half: 2.3, rise: 0.66, panes: { count: 5, z: 0.9, y: 3.78, wide: 0.42, tall: 0.34 } };

// The engine pods: front-heavy mirror bulbs on the wing ends, about as deep as the body at the dome
// and in line with it, their undersides near the belly line, each closing at the front to a
// central cone, pinching behind the bulb into a long fairing that ends in the glowing stern point,
// with a thin spike behind (frames 02, 03, 06). Measured as [z, radius] about its own axis.
export const POD = { x: 4.9, y: 2.5, spike: [-10.7, -12.2] };
export const POD_PROFILE = [[0.0, 0], [-0.15, 0.1], [-0.45, 0.38], [-0.9, 0.64], [-1.5, 0.79], [-2.3, 0.81], [-3.2, 0.74], [-4.2, 0.6], [-5.5, 0.48], [-7.0, 0.43], [-8.5, 0.38], [-9.6, 0.31], [-10.25, 0.24], [-10.7, 0]];

// Where the landing legs' feet stand on the deck, [x, z]: one under the forward body just ahead of
// the ramp's foot, to starboard of the way up it, and one under each pod (frames 02, 03, 16, 17).
export const FEET = [[-1.45, 7.9], [POD.x, -3.9], [-POD.x, -3.9]];
export const FOOT_R = 0.55;                         // how far round each foot the owner keeps clear

export const ROOM_SCALE = 1.5;
export const SERVICE_LIFT = { x: -3.88, z: -8.83 / ROOM_SCALE, radius: 0.39, deck: 2.21 };
