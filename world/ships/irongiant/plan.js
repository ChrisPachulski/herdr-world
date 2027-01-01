// The Iron Giant's plan: his measurements, read from the studio's model sheets and the film's
// frames (design.md holds the sheet or frame each figure comes from), where the owner stands
// before him, and the two places they stand on him (his open hand and his right shoulder). Every
// file in this folder reads its measurements from here and none changes them; irongiant.js puts
// the plan together.
//
// Nobody goes inside him. He goes down on his knees and lays his right hand open on the deck, the
// owner walks up his fingers into his palm, he lifts them to beside his head and they step back
// onto his right shoulder, which is the seat: the film's ride, on his right shoulder holding the
// side of his head (frame 19). The "areas" of this plan are those two small floors, the palm and
// the shoulder; the climb between them is a control, and the approach is the porch.
//
// The room is in the hull's own coordinates: scale 1, turn 0, so a point of the hull is the same
// point of the room. Metres, +z his front, +y up, +x his left, the deck at y = 0. A facing is a
// yaw: 0 looks toward -z (at his face from in front of him), PI toward +z. His right is -x.

// ---- the sides ----
// The hand that carries the owner and the shoulder they ride are his right; the hand that eats
// from the heap is his left, so his eating arm never sweeps past the rider.
export const RIDE = 'right';
export const EAT = 'left';
export const SIDE = { right: -1, left: 1 };          // the sign of x on each side of him

// ---- the stations, standing, in metres ----
// The studio's front elevation (plans: "GIANT 11 1/3 HOGARTHS HIGH", "GIANT (50 FT)") gives the
// heights and widths, as shares of his 50 ft (15.24 m) to the tip of the crest's fin; the film's
// frames give the look. design.md holds the share each figure was read at.
export const TALL = 15.24;
export const HIP = 8.15;                             // the hip axle, 0.535 of his height
export const WAIST = 1.0;                            // the waist joint over it, under the belly drum: 9.15
export const ARM = [3.0, 3.5];                       // the shoulder joints: out from the middle, up from the waist joint: 12.65
export const NECK = 4.05;                            // the neck joint, up from the waist joint, at the collar's rim: 13.20
export const HEAD = [0.81, 0.2];                     // the head joint (the jaw's hinge at the ear plates), up from the neck and forward: 14.01
export const HEAD_Y = HIP + WAIST + NECK + HEAD[0];  // 14.01
export const SIZE = 1.16;                            // the head's figures below are the first build's, scaled up to the elevation's 11.3 per cent and more
export const CROWN = 0.91 * SIZE;                    // the dome's top over the head joint: 15.07; the crest's fin reaches TALL
export const LEGS_X = 1.6;                           // the hip joints, out from the middle, in the hip drums
export const ANKLE = 1.22;                           // the ankle hubs over the deck, 0.08 of his height
export const THIGH = 2.95;                           // hip to knee: the knee at 5.20, 0.34 of his height
export const SHIN = HIP - THIGH - ANKLE;             // knee to ankle, 3.98: the longest single part
export const UPPER = 2.67;                           // shoulder to elbow: 9.98
export const FORE = 2.74;                            // elbow to wrist: 7.24, 0.475 of his height
export const SCALE = 1;                              // the steel is built in metres

// ---- the hand ----
// Frames 07, 14, 41: a thumb and three thick fingers, each a column of three rounded segments
// with a bolt at each joint; a ring at the wrist (32). Hanging, the fingertips come to 5.47 m,
// 0.36 of his height (the elevation). The hand's own frame hangs along -y from the wrist with the palm
// toward +x * p (p = 1 for his right hand, -1 for his left) and the thumb on the +z edge.
export const KNUCKLES = 0.95;                       // wrist to the knuckle line
// Each finger: where it sits across the knuckle line (z), its first joint's length, the last
// joint's (two segments, drawn with a line and bolts between), and its radius. Index first.
export const FINGERS = [[0.37, 0.33, 0.45, 0.16], [0, 0.35, 0.47, 0.165], [-0.37, 0.33, 0.43, 0.16]];
export const THUMB = [0.3, 0.32, 0.16];             // its two joints' lengths and its radius
export const THUMB_AT = (p) => [p * 0.12, -0.32, 0.52];   // the thumb's base in the wrist's frame
export const PALM = { thick: 0.4, long: 0.95, wide: 1.15, back: 0.04 };  // across its face, wrist to knuckles, side to side; the back plate
// The middle of the palm's face, in the hand's frame.
export const PALM_TOP = (p) => [p * PALM.thick / 2, -0.5, 0];

// ---- the head (head.js) ----
// Frames 03, 10, 13, 26, 37, 42: one tall bullet dome, unbroken from the crown down past the eyes
// to the jaw, taller than wide; a raised crest from between the eyes over the crown, hooked into a
// small fin at the top; two round eyes in dark sockets with shutters top and bottom; a deep jaw
// shell wider than the dome, hinged at the ear plates, jutting forward; on each side a small ear
// plate with one bolt and a thin rod; four slots across the back. In the head joint's frame.
export const SKULL = {
  wide: 1.14 * SIZE,                                // the dome's width
  deep: 1.3 * SIZE,                                 // its depth, front to back
  mid: 0.0,                                         // its middle's z
  crown: CROWN,                                     // its top; the dome runs down unbroken to the jaw's top
  eyes: { x: 0.26 * SIZE, y: 0.37 * SIZE, z: 0.56 * SIZE, r: 0.12 * SIZE, socket: 0.17 * SIZE },
  jaw: { wide: 1.32 * SIZE, deep: 1.45 * SIZE, jut: 0.18 * SIZE, top: -0.11 * SIZE, bottom: -0.48 * SIZE, open: 0.32 },   // open: the most it drops, radians; its foot at 13.45, down among the collar's bars
  ears: { x: 0.6 * SIZE, y: 0.0, plate: [0.12 * SIZE, 0.3 * SIZE, 0.3 * SIZE], bolt: 0.06 * SIZE, rod: { long: 0.4 * SIZE, r: 0.03 * SIZE, up: 0.6 } },
  crest: { wide: 0.055 * SIZE, proud: 0.045 * SIZE, from: 0.25 * SIZE, fin: TALL - HEAD_Y - CROWN },   // from: its lower end, between the eyes; fin: 0.17
  slots: { count: 4, low: 0.25 * SIZE, high: 0.75 * SIZE, wide: 0.55 * SIZE, tall: 0.05 * SIZE },
};
// The eyes in the hull, standing.
export const EYES = { y: HEAD_Y + SKULL.eyes.y, x: SKULL.eyes.x };   // 14.44, +-0.30
// The neck: three stacked rings from the collar well's floor (12.70) up into the jaw (07, 31, 42;
// the elevation), and over them a dark core up to the jaw's hinge, so the skull closes on the neck
// however the head turns: [radius, foot over the neck joint, height].
export const NECK_RINGS = [[0.47, -0.5, 0.26], [0.45, -0.24, 0.26], [0.43, 0.02, 0.26]];
export const NECK_CORE = [0.36, 0.2, HEAD[0] - 0.2 + 0.12];   // [radius, foot, height]: from inside the top ring to just past the hinge

// ---- the body (torso.js) ----
// Frames 01, 03, 21, 25, 30, 35, 38: a wide flat-fronted chest of angular riveted plates, the
// collar's grille of upright bars sunk in its top and cut down in a V through its front under the
// jaw; on each shoulder a layered shell over a rounded cap, its upper outer corner flaring up, and
// a big disc standing up at its inner edge, its rim half a head over the shoulder line; upright
// plates along each shoulder's top; vent slats low on each flank; a short neck of three bands; the
// deep riveted belly pot with its bowl bottom; the narrow waist column with its row of rivets; the
// hip axle with a finned drum at each end. All heights are in the hull, standing.
export const CHEST = {
  top: 13.2,                                        // the shoulder tops and the collar's rim, 0.866 of his height
  break: [11.9, 11.75],                             // the pectoral break between the upper and lower plates, a flat chevron: at the flanks, and at the front middle
  bottom: [10.2, 11.1],                             // the lower plates' lower edge: at the flanks, and over the bands at the front middle
  half: [2.6, 2.62, 2.15],                          // its half width at the top, at the break and at the bottom: 0.34 of his height across, the film's 36
  front: [1.1, 1.25, 0.95],                         // its front face's z at the top, the break and the bottom
  back: -1.3,                                       // its back face
  chamfer: 0.35,                                    // the cut across each front and back corner
  vents: { count: 3, low: 10.45, high: 11.2, z: [-0.3, 0.55] },   // slats across each flank, under the shoulder's shell
};
// The collar: its opening's half width (also the notch's half width at the top of the front, 0.4
// of the chest's width), its back wall, how deep the notch cuts down at the front (its floor is
// there) and the half width of its flat bottom, the raised border round the notch [wide, proud],
// the bars across its front and the teeth round its rim: [along the rim, up, across it], and
// their pitch (03, 04, 21, 25, 43: a flat-bottomed notch with a lip, a wide dark grille in it).
export const COLLAR = { half: 1.05, back: -0.6, notch: 0.35, flat: 0.62, lip: [0.11, 0.05], bars: 7, tooth: [0.11, 0.17, 0.07], pitch: 0.25 };
// Each shoulder's shell, its outline across the shoulder [x, y] from the disc out to the flared
// upper corner, down the outer side and back under (03, 04, 21, 25, 44): a metre wide and shallower
// than the disc front to back, so the disc's round edge shows round it from the side (37, 15); the
// layer over its top and outer corner, standing a few centimetres off it; front to back, each; and
// the rounded cap under its outer side, showing below and outboard of the shell: [x, y] of its
// axis, which runs front to back, and its radius.
export const PAULDRON = {
  shell: [[2.75, 13.25], [3.2, 13.42], [3.55, 13.8], [3.75, 13.25], [3.75, 12.2], [3.5, 11.95], [2.75, 11.95]],
  layer: [[2.9, 13.35], [3.21, 13.5], [3.6, 13.9], [3.83, 13.28], [3.83, 12.5], [3.68, 12.5], [3.68, 13.2], [3.2, 13.33]],
  z: [-0.75, 0.7],
  layerZ: [-0.62, 0.58],
  cap: { at: [3.3, 11.95], r: 0.55 },
};
export const DISC = { x: 2.68, y: 12.8, z: -0.05, r: 1.35, thick: 0.2 };   // standing up at the shell's inner edge, its face to the side, its rim 0.95 over the shoulder
export const BALL = 0.4;                             // the ball the upper arm hangs from, at the shoulder joint inside the shell
// The upright plates along the top of each shoulder, across it at these distances from the middle,
// from the collar out (the rider stands in the clear stretch between the third of them and the
// fourth, by the disc), and the size of each.
export const PLATES = { at: [1.26, 1.41, 1.56, 2.4], thick: 0.08, long: 0.95, tall: 0.55, z: 0.05 };
export const BANDS = { count: 3, low: 10.48, high: 11.13, r: [1.32, 1.26] };   // a short straight neck: r at the lowest band and the highest
// The belly pot: its foot, where its bowl rounds up into the straight wall, its top, the wall's
// radius and the bowl's at the foot (25, 30, 05, 36).
export const BELLY = { low: 9.1, bowl: 9.7, high: 10.45, r: 1.55, foot: 1.1, rivets: 22 };
export const COLUMN = { low: 7.45, high: 9.1, r: 0.62, rivets: 5 };
export const AXLE = { y: HIP, r: 0.2 };
export const HIP_DRUM = { x: 1.66, r: 0.72, wide: 0.57, fins: 8 };   // at each hip, its axis across
// The S he fixes to his chest after reading Superman with Hogarth: a dark brick-red S inside a grey
// ring, in the middle of the upper plate between the break and the collar's V (30; the 3D sign
// sheet), lying on the plate, whose face is one flat plane across the front. Its middle (on that face), the ring's outer radius and band,
// the S's height and its strip's width, and how far it stands proud of the plate.
export const S_MARK = { at: [0, 12.27, 1.207], ring: 0.44, band: 0.07, tall: 0.56, strip: 0.1, proud: 0.025 };

// ---- the limbs (limbs.js) ----
// Frames 08, 19, 21, 23, 24, 25, 37: thin rod upper arms and thighs in the body's steel with segmented collars;
// long faceted forearm and shin prisms tapering at both ends like coffins, much bulkier than the
// rods; a pointed fin on each knee and a raised rib down each shin; long low box feet with a
// rounded toe, a thick sole and a round hub at the ankle; soles of round tread pads (01, 22).
// Each prism in its joint's frame: from and to along -y, its widest across and front to back,
// its ends' share of that, its sides.
export const ROD = { upper: 0.21, thigh: 0.28, collars: 3 };
export const FOREARM = { from: -0.15, to: -2.55, wide: 1.3, deep: 1.1, ends: 0.72, sides: 8, wrist: 0.42 };
export const SHIN_PRISM = { from: -0.2, to: -3.6, wide: 1.52, deep: 1.3, ends: 0.72, sides: 8, fin: 0.6, rib: 0.12 };
// The foot, in the ankle's frame: heel and toe along z, its width, the box's top, its sole's
// underside (the deck, standing), the sole's thickness and the ankle hub's radius each side.
export const FOOT = { heel: -1.0, toe: 2.0, wide: 1.7, top: -0.46, low: -ANKLE, sole: 0.24, hub: 0.5 };
// The tread under the sole, in the ankle's frame: [x, z, r] of each round pad, two big (heel and
// ball) and smaller ones between; and the rocket in the middle of it, its flame as wide as the foot.
export const TREAD = [[0, -0.45, 0.55], [0, 1.4, 0.58], [-0.45, 0.5, 0.22], [0.45, 0.5, 0.22], [-0.45, 0.95, 0.18], [0.45, 0.95, 0.18]];
export const ROCKET = { at: [0, FOOT.low, 0.5], r: 0.7 };

// ---- the figures the pose files share ----
export const SHOULDER = [SIDE[RIDE] * ARM[0], HIP + WAIST + ARM[1], 0];   // the riding shoulder's joint standing: -3.00, 12.65, 0
export const SH_Y = CHEST.top;                       // the shoulder's top, where the owner stands: 13.20
export const KNEEL = [1.6, -1.1];                    // the hips' height and setback down on his knees, leaning on his forearm
export const LEAN = 1.1;                             // how far his body bows forward from the waist as he kneels, in radians
export const TOE = 2.6;                              // the feet's pitch kneeling, toes pointed back and the tops of the feet on the deck, in radians

// ---- the hand on the deck ----
// He lays his right hand palm up with the back of it on the deck, fingers toward the owner, their
// ends drooping onto the deck. PALM_Y is the palm's face: the hand's thickness and its back plate.
export const PALM_Y = PALM.thick + PALM.back + 0.004;   // 0.444
export const PAD = [-2.3, PALM_Y, 3.9];             // the middle of the palm's face
export const KNUCKLE_Z = PAD[2] + KNUCKLES + PALM_TOP(1)[1];   // the knuckle line, 4.35
export const HEEL_Z = PAD[2] - 0.15;                // where the palm's face is flat, past the wrist's cuff and the heel of the hand: 3.75
export const TIP = { z: 5.05, y: 0.285 };           // the fingertips' tops where they droop onto the deck, as the fingers are drawn
// The fingers as a ramp up into the palm: from the tips' tops up to the palm's face at the knuckles.
export function ramp(x, z) {
  const k = Math.min(1, Math.max(0, (z - KNUCKLE_Z) / (TIP.z - KNUCKLE_Z)));
  return PALM_Y + (TIP.y - PALM_Y) * k;
}
const PALM_RECT = { at: [PAD[0], (HEEL_Z + KNUCKLE_Z) / 2], half: [0.38, (KNUCKLE_Z - HEEL_Z) / 2] };
// Each finger's top is the owner's floor: a strip down its middle, as wide as the finger's top lies
// within 5 cm of level, and none between the fingers, which are three round columns with a gap.
const RAMP_RECTS = FINGERS.map(([z]) => ({ at: [PAD[0] - z, (KNUCKLE_Z + TIP.z) / 2], half: [0.09, (TIP.z - KNUCKLE_Z) / 2] }));
const onRect = (rect, x, z) => Math.abs(x - rect.at[0]) <= rect.half[0] && Math.abs(z - rect.at[1]) <= rect.half[1];

// ---- the lift and the shoulder ----
// RAISED is where the palm's face comes to rest beside his head, level with the shoulder's top,
// just in front of his chest on his right: the climb goes by way of it, and the owner steps back
// from it onto the shoulder. Once they are off it the hand drops to hang at his side.
export const RAISED = [-1.85, SH_Y, 1.75];
// The spot on top of the right shoulder the owner stands on: in the clear stretch between the last
// of its upright plates and the disc, beside his head (the revised size comparison sheet).
export const SPOT = [-1.85, SH_Y, -0.05];
// The spot in the frame of the shoulder (the `cap` joint, which does not turn with the arm) of the
// side `key`; on the other side, its mirror.
export const ON_CAP = (key) => [SIDE[key] * SIDE[RIDE] * (SPOT[0] - SHOULDER[0]), SH_Y - SHOULDER[1], SPOT[2] - SHOULDER[2]];
// The hand-hold to sit by: the upper rim of the shoulder's disc, front and back of its top, on the
// owner's right as they sit, in the frame of the riding shoulder's cap: [x, y, z] of each grip's
// middle, and the size of each [across, up, along]. The side of his head, where the boy holds on in
// frame 19, is his ear plate, which is the control to fly home; and everything else pointed at
// from the seat lies toward his head, past the upright plates.
export const HOLD = [-0.45, 0.45].map((z) => [SIDE[RIDE] * DISC.x - SHOULDER[0], DISC.y + DISC.r * 0.8 - SHOULDER[1], DISC.z + z]);
export const HOLD_SIZE = [DISC.thick + 0.1, 0.5, 0.6];

// ---- the seat ----
// Sitting on the shoulder's top, his head at the left hand, the bay ahead and the deck far below
// on the right. The look is 20 m ahead, turned a little toward his head and a little down.
const SEAT_EYE = [SPOT[0], SH_Y + 0.8, SPOT[2]];
const GAZE = [0.42, -0.3];                          // toward his head (+x) and down over the bay below, in radians
export const SEAT = {
  eye: SEAT_EYE,
  look: [SEAT_EYE[0] + 20 * Math.sin(GAZE[0]) * Math.cos(GAZE[1]), SEAT_EYE[1] + 20 * Math.sin(GAZE[1]), SEAT_EYE[2] + 20 * Math.cos(GAZE[0]) * Math.cos(GAZE[1])],
  stand: SPOT,
};
export const STATUS = SEAT_EYE;                     // the room's monitor is the seat
// In flight his body swings about the top of his right shoulder, so the shoulder under the owner
// stays where it is while he goes over into the film's flight: horizontal and head first, his left
// fist straight out ahead, his body and legs trailing straight behind (38, 45).
export const PIVOT = SPOT;
export const FLY = { lean: 1.5 };

// ---- the room's window ----
// One sphere round everything the owner can stand on: the hangar, the Giant and space are all
// seen through it (interior.flight 'windows', hullInView).
export const SKY = { at: [-1.5, 7.0, 2.5], r: 30, detail: 2 };

// ---- the two areas ----
export const HAND = {
  id: 'hand',
  name: 'His hand',
  zone: 'hand',
  budget: 2500,
  lights: 0,
  spawn: { at: PAD, facing: 0 },
  shapes: [
    { kind: 'rect', at: PALM_RECT.at, half: PALM_RECT.half, y: PALM_Y },
    ...RAMP_RECTS.map((rect) => ({ kind: 'rect', at: rect.at, half: rect.half, floor: ramp })),
  ],
  blocks: [{ kind: 'rect', at: [PAD[0], HEEL_Z - 0.25], half: [0.6, 0.23] }],  // the heel of the hand and the wrist
  anchors: {
    pad: { at: PAD, facing: 0 },
    tips: { at: [PAD[0], ramp(PAD[0], TIP.z - 0.15), TIP.z - 0.15], facing: Math.PI },
  },
};
export const SHOULDER_AREA = {
  id: 'shoulder',
  name: 'His shoulder',
  zone: 'shoulder',
  budget: 4500,
  lights: 0,
  spawn: { at: SPOT, facing: Math.PI },
  shapes: [{ kind: 'rect', at: [SPOT[0], SPOT[2]], half: [0.24, 0.36], y: SH_Y }],
  blocks: [{ at: [0, HEAD[1]], r: 0.8 }],           // his neck and head
  anchors: {
    seat: { at: SPOT, facing: Math.PI },
    ear: { at: [SIDE[RIDE] * (SKULL.ears.x + 0.6), EYES.y, 0], facing: -SIDE[RIDE] * Math.PI / 2 },
  },
};

// ---- outside ----
// The hull lines up with the room point for point.
export const HULL = { ship: [0, 0, 0], room: [0, 0, 0] };
// Beamed in, as a carry rather than a transporter: both pads are one spot of his palm, so the
// beam moves the owner nowhere and only changes which scene is drawn, under his fingers closing.
// The spot sits a little inboard of the palm's middle and toward his fingers, so the strip of
// palm by his thumb, where the owner stands to point at it, lies clear of the pad's ring (0.48 m
// off where it was 0.39) and standing there is not taken for wanting off.
export const PAD_SPOT = [PAD[0] + 0.1, PALM_Y, PAD[2] + 0.05];
export const PADS = {
  hangar: { at: PAD_SPOT, r: 0.4, facing: Math.PI },                  // set down facing out over the bay, not into his chest
  room: { at: PAD_SPOT, r: 0.4, facing: -1.52, pitch: 0.8 },        // set in his palm looking up into his face, which kneeling is over the palm's thumb side (2.8 m off, 0.8 rad up)
};

// The scrap heap on his left, a corner of Dean's scrapyard (20, 21, 22, 29): a sprawling mound of
// tangled dark rust that rises beside his left side to his hips, as he stands waist deep in it in
// frame 21, outboard of his hanging left arm, and falls away outward and back. Its middle on the
// deck and its radius there, its crest (where it stands highest, beside him) and that height, and
// the scrap-art mobile on its pole at the far side (22). The six pieces on the crest he eats in
// turn: a whole car first, then the bent rooftop TV aerial (the antenna he bites off Hogarth's
// house), the length of rail and the car door. Each is { id, at, turn } in the hull, within his left arm's
// reach as he stands.
export const HEAP = { at: [7.0, -0.4], r: 4.4, crest: [5.6, 0.3], high: 7.1, mobile: { at: [9.9, 2.6], high: 7.2 } };
export const PIECES = [
  { id: 'car', at: [5.1, 8.8, 0.35], turn: [0.05, 0.12, 0.06] },
  { id: 'aerial', at: [4.9, 8.05, 0.5], turn: [0.3, 0.6, 0.2] },
  { id: 'rail', at: [5.4, 7.85, -0.3], turn: [0.0, 1.2, 0.15] },
  { id: 'door', at: [4.8, 7.7, 1.3], turn: [-0.4, 0.9, 0.3] },
  { id: 'hubcap', at: [5.15, 7.95, 1.05], turn: [1.1, 0.4, 0.0] },
  { id: 'drum', at: [5.0, 7.65, -0.7], turn: [1.4, 0.2, 0.0] },
];

// Outside, in the hull's coordinates. F glides the owner to stand 4.4 m off his fingertips, a
// little to his right, where the whole kneeling Giant is in view with his face lowered to them and
// the open hand on the deck between. The floor is the deck, his palm and the ramp of his fingers;
// his wrist and forearm, his thumb, his body down on its knees, his other forearm on the deck, his
// standing feet and the heap with its mobile are blocks, each grown 0.2 m round his steel in every
// pose from standing to kneeling. A beamed ship has no doors, so `open` changes nothing.
export const PORCH = {
  stand: [-3.6, 1.7, 9.6],
  look: [-0.8, 4.6, 2.2],
  floor(x, z) {
    if (onRect(PALM_RECT, x, z)) return PALM_Y;
    if (RAMP_RECTS.some((rect) => onRect(rect, x, z))) return ramp(x, z);
    return 0;
  },
  blocks: [
    { kind: 'rect', at: [PAD[0], (HEEL_Z - 0.02 + 1.5) / 2], half: [0.85, (HEEL_Z - 0.02 - 1.5) / 2] },  // the heel of the hand, the wrist and the forearm up to him
    { kind: 'rect', at: [PAD[0] - 0.8, (HEEL_Z + TIP.z) / 2], half: [0.3, (TIP.z - HEEL_Z) / 2 + 0.2] }, // his thumb, outboard of the palm
    { kind: 'rect', at: [0, -1.25], half: [2.5, 3.45] },                                                // his knees, shins and feet and his hips over them; his feet when he stands
    { kind: 'rect', at: [2.5, 2.6], half: [0.95, 1.5] },                                                // his left forearm on the deck as he kneels
    { at: HEAP.at, r: HEAP.r + 0.5 },                                                                   // the heap
    { at: HEAP.mobile.at, r: 0.8 },                                                                     // the mobile's pole and what hangs from it
  ],
  via: [[-8.5, 1.7, 13.5], [-6.0, 1.7, 11.5]],
  away: 24,
  hint: 'Walk up his fingers into his hand and stand still, or press F',
};

// A meal: when his hand closes on the piece, when it is up at his mouth, the bites and when he is
// done. The car is bitten off in lengths, nose first: CAR.ends are where each bite starts, along it.
export const CAR = { ends: [1.45, 0.5, -0.5, -1.45], grip: [0, 0.3, -1.15], into: 0.38 };
export const GRAB = 1.7;
export const mealOf = (n) => (PIECES[n].id === 'car'
  ? { up: 3.0, bites: [3.6, 5.1, 6.5], done: 9.4 }
  : { up: 2.9, bites: [3.5], done: 6.4 });

// How long each thing he does takes, in seconds. The blinks come on a fixed table of gaps, cycled.
export const TIMING = {
  kneel: 2.6,
  stand: 3.0,
  carry: 8.5,
  beam: 1.6,
  eat: 9.4,                                         // the car, in three bites; a small piece is done sooner (mealOf)
  chest: 4.6,
  nod: 0.9,
  drop: 1.6,                                        // the hand drops from beside his head to hang at his side
  near: 6,                                          // he kneels while the owner's feet are this near his fingertips
  wait: 1.5,                                        // and stands once they have been further for this long
  blinks: [4.1, 6.3, 3.2, 7.4, 5.0, 2.6, 6.8],
  blink: 0.18,
  glance: [11, 2.2],                                // every 11 s for 2.2 s, on the shoulder
  breathe: 5.2,
};

// The way the seat looks, as a facing: a carry that ends at the seat ends facing it, so sitting
// does not swing the view; and one that starts facing him (0) turns the short way, which is past
// his chest and face (+x), not out over the bay.
export const SEAT_YAW = Math.atan2(-(SEAT.look[0] - SEAT.eye[0]), -(SEAT.look[2] - SEAT.eye[2]));

// Boarded by the beam, the owner is set in his palm and he carries them up at once: his fingers
// close as they look up into his face, the hand rises beside his head while they turn to the bay,
// and they are set sitting on his shoulder, the seat, looking down over the hangar. One
// press of F plays all of it; the cabin runs `then` as the beam ends (cabin.js, beaming).
PADS.room.then = { at: SPOT, from: RAISED, facing: SEAT_YAW, turn: true, pitch: -0.3, tilt: 0.35, seconds: 4.5, how: 'climb', sit: { eye: SEAT.eye, look: SEAT.look, helm: true, stand: SEAT.stand, hold: 3 } };

// The hull's triangles, part by part (hull.js counts what each part's build adds): the contract
// allows 12,000 in all.
export const HULL_BUDGET = {
  model: 36000,                                     // his steel as Blender models it (hull.glb): head, body, arms, legs, the S, the eyes and shutters
  effects: 340,                                     // the rockets' plumes, their light on the deck, the steam
  scrap: 3660,                                      // the heap, its pieces and the mobile
};

// Each room file and the most triangles it may add, all zones together; and the most any zone with
// the zones through its doorways may hold.
export const BUDGET = {
  giant: 6500,                                      // both zones: the window skies and the undrawn targets on him
  scrap: 100,                                       // the heap's pick target
  entry: 1300,                                      // what cockpit() adds round him from the deck: nothing, all of him is the hull
  seen: 5000,
};
