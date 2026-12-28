// Duck Dodgers' ship's floor plan: the hull's measurements, the transporter pads that take the
// owner aboard and back, how the rooms line up with the hull, and every area and doorway of the
// inside. Every file in this folder reads its measurements from here and none changes them; each
// part file exports the areas it builds (AREAS) and the doorways it owns (DOORWAYS), taken from
// here, and dodgers.js puts the plan together. The ship's design file (design.md, kept with the
// reference frames) is the record these numbers were read from, frame by frame.
//
// The ship is the Protectorate starship Dodgers captains in the series Duck Dodgers (2003-2005):
// a long silver-grey cigar about 6 to 1, trimmed in teal, a swept dorsal tail fin raked back past
// the tail, two white nacelles on flat teal pylons low at the rear, a ball turret under the belly.
// It is only ever seen level, nose forward (frames 02, 12, 40); it is berthed the same way, belly
// down, on three short folding legs. No frame shows it landed: the legs are invention.
//
// The hull's coordinates: metres, +z the nose, +y up, +x port (the pilot's left), the deck y = 0.
// The rooms' coordinates: metres at true size, the bridge's floor at y = 0 and its middle at
// x = 0, z = 0, the window toward +z, +x port, as the hull has them. A point of the hull is the
// point `HULL.room + GROW * (p - HULL.ship)` of the rooms (hullMap in world/floorplan.js), so the
// bridge sits under the forward dorsal canopy. Only the bridge is placed in the hull: the rooms
// behind it lie on one inferred deck with their own floor plan. The footage establishes the rear
// bridge arch into the vestibule. The following joins connect the rooms for walking.
//
// A facing is a yaw: 0 looks toward -z (aft), PI looks toward +z (forward), PI / 2 toward -x
// (starboard), -PI / 2 toward +x (port). A bearing about a point is atan2(x, z): 0 forward.
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.
import { hullMap } from '../../floorplan.js';

///////////////
// The hull
///////////////

// The body: where its nose and its tail end, the height of its axis over the deck and its
// radius at the fullest. 22.4 m long and 3.7 m across: 6 to 1, as 02 and 12 draw it.
export const BODY = { nose: 13.8, tail: -8.6, axis: 3.6, r: 1.85 };
export const LENGTH = BODY.nose - BODY.tail;
// A point along the body as a share of its length from the tail (0) to the nose (1).
export const atT = (t) => BODY.tail + t * LENGTH;

// The body's outline from the side, read off 02 and 12 at equal scale, as separate top and belly
// lines (shares of the full radius over and under BODY.axis) from the tail (t 0) to the nose (1):
// a full bow tapering to a soft point over the first 22% of the length back from its tip; a
// straight, flat top line from there to the tail; a flat belly forward; and aft of 65% of the
// length back from the nose the belly sweeping up to a high, rounded tail. Each end is closed by a
// round cap, so the outline has no knots and no flats: the bow a super-ellipse fuller than a cone
// and leaner than an ellipse, the tail a short half round.
export const PROFILE = {
  bow: 0.22,                                        // the bow's length, the share of the body forward of full depth
  blunt: 1.7,                                       // the bow's roundness: 2 an ellipse, higher blunter, lower nearer a point
  sweep: 0.35,                                      // where the belly starts to sweep up toward the tail
  tailBelly: -0.12,                                 // the belly's height at the tail, under the axis (negative: over it)
  cap: 0.045,                                       // the tail's rounded cap, the share of the length it closes over
};
const easeUp = (t) => {                             // the belly line aft: flat at the sweep, rising toward the tail
  const w = Math.min(1, Math.max(0, (PROFILE.sweep - t) / PROFILE.sweep));
  return 1 - (1 - PROFILE.tailBelly) * w * w;
};
// How much of its depth the body keeps at t: the bow's and the tail's round caps.
function closing(t) {
  const fore = 1 - PROFILE.bow;
  if (t > fore) {
    const u = Math.min(1, (t - fore) / PROFILE.bow);
    return Math.pow(1 - Math.pow(u, PROFILE.blunt), 1 / PROFILE.blunt);
  }
  if (t < PROFILE.cap) return Math.sqrt(Math.max(0, 1 - ((PROFILE.cap - t) / PROFILE.cap) ** 2));
  return 1;
}
// The top line and the belly line at t, as heights over BODY.axis in metres (the belly negative).
export function linesAt(t) {
  if (t <= 0 || t >= 1) {
    const c = BODY.axis + (BODY.r * (1 - easeUp(Math.min(Math.max(t, 0), 1)))) / 2;
    return [c - BODY.axis, c - BODY.axis];
  }
  const up = 1;
  const down = easeUp(t);
  const mid = (up - down) / 2;
  const half = ((up + down) / 2) * closing(t);
  return [BODY.r * (mid + half), BODY.r * (mid - half)];
}
// The body's half depth at t: its section is a circle of this radius about axisAt(t).
export function radiusAt(t) {
  if (t <= 0 || t >= 1) return 0;
  const [up, down] = linesAt(t);
  return (up - down) / 2;
}
// The height of the section's middle at t: the axis forward, rising aft as the belly sweeps up.
export function axisAt(t) {
  const [up, down] = linesAt(t);
  return BODY.axis + (up + down) / 2;
}
// The same at a z of the hull.
export const radiusAtZ = (z) => radiusAt((z - BODY.tail) / LENGTH);

// The dorsal tail fin, the only fin on the top line: its outline from the side as [t, metres over
// the flat top line], from the root's front up the swept leading edge, along the nearly flat top
// edge to the tip raked back past the tail, and down the trailing edge to the root's rear at the
// tail's cap (02, 12, 40). Measured at equal scale in 02: the leading edge a concave sweep up to a
// nearly flat top edge, the tip a long sharp point about 0.125 L over the top line and 0.17 L past
// the tail, its underside running forward to the straight trailing edge, which falls to the root by
// the tail's cap; a chord of about 0.16 L at half its height. `lead` is how many points after the
// first the leading edge's curve runs through; the rest are joined straight. Its thickness at the
// root; the one deep-teal panel along the trailing edge, its foot, top and width, and the three
// short spikes lying across it, pointing aft (02, 03, 12).
export const FIN = {
  outline: [[0.215, 0], [0.16, 0.9], [0.115, 1.63], [0.073, 2.2], [0.036, 2.58], [-0.018, 2.8], [-0.097, 2.83],
    [-0.168, 2.78], [-0.085, 2.55], [0.012, 0.3], [0.045, 0]],
  lead: 5,
  thick: 0.24,
  panel: { foot: 0.4, top: 2.42, wide: 0.8 },
  spikes: 3,
};
// The two small steel-blue swept fins on the aft flanks above the pylons (02, 12; 11 is one seen
// close): the span of each root along the body, its bearing round the body (0 the top line), and
// how far it reaches out and rakes back. Their place is read off 02 and 12, where one shows over
// the nacelle on the near flank; 11 alone does not place it.
export const WINGLETS = { t: [0.02, 0.11], bearing: 1.05, reach: 1.0, rake: 0.9 };

// The two raised dorsal canopies on the top line, each teal-trimmed with three oval windows: the
// long low forward ridge (01, 12; its ovals unlit in 01), which the bridge lies under, and the
// taller aft housing just ahead of the fin (02, 06, 07, 12, 40; its ovals lit pale yellow).
export const CANOPY = {
  fore: { t: [0.47, 0.68], wide: 0.9, high: 0.3, ovals: [0.615, 0.635, 0.655] },
  aft: { t: [0.16, 0.3], wide: 1.1, high: 0.48, ovals: [0.255, 0.272, 0.289] },
};

// The two nacelles, one each side low at the rear, each on a long flat teal pylon (04, 05, 06,
// 07, 12): the span of each drum along the body, its radius, how far out from the middle and how
// high its axis stands. The front of each drum is a pink rim round a glowing yellow-orange bowl
// (07, and lit yellow at the front in 03, 12, 40); its rear streams the violet-white flame (03, 05).
// Measured in 02 and 12: about half the body's depth across, high on the rear flank under the fin,
// ending a little ahead of the tail, whose teal cap shows beyond it.
export const NACELLE = { t: [0.05, 0.29], r: 0.9, x: 4.3, y: BODY.axis + 0.55 };
// The pylon from the body's lower flank to each drum: where its root runs along the body and its
// tip along the drum, how thick it is, and the bearing round the body its root leaves from.
export const PYLON = { root: [0.08, 0.28], tip: [0.08, 0.27], thick: 0.3, bearing: 1.45 };

// The flank, per side, read off 01, 02 and 12. Bearings round the body: 0 the top line, PI / 2
// the side, PI the keel.
export const FLANK = {
  slot: { t: [0.25, 0.55], bearing: 1.72, high: 0.34 },                             // the long black slot holding the grey tube
  square: { t: 0.585, bearing: 1.68, size: 0.36, long: 1.5 },                       // the small outlined panel just forward of the slot: its height, and 1.5 times that along the body (01)
  dots: { t: 0.565, bearing: 1.95 },                                                // the two tiny dots under the slot's forward end (01)
  lamps: { t: [0.29, 0.38], bearing: 2.15, high: 1.2 },                             // the teal panel with two big round cream lamps, low under the slot's aft half
  ports: { t: [[0.696, 0.726], [0.742, 0.772]], bearing: [1.51, 1.69], r: 0.085 },  // two staggered triplets, from aft to fore
  green: { t: 0.793, bearing: 1.70, r: 0.08 },                                      // red-orange to port (02, 03), green to starboard (01, 12)
  oval: { t: 0.955, bearing: 2.1 },                                                 // the small teal oval flush near the nose
};
// The teal on the body: the thin stripe along the whole top line, the wider band high on each
// flank (01) between the canopies, the panels along the back near the fin (04), and those along
// the belly (08).
export const TEAL = {
  stripe: { t: [0.03, 0.97], half: 0.12 },
  band: { t: [0.24, 0.9], bearing: [0.55, 0.95] },
  back: { t: [0.05, 0.16] },
  belly: { t: [0.2, 0.7] },
};

// The ball turret under the belly, forward of midships (04 fires from the forward underside): the
// recessed square hatch and the silver ball (09, 10). The orbit view can show it deployed;
// docked and through lift and landing the hatch is closed (02, 03, 12).
export const TURRET = { t: 0.62, hatch: 0.9, ball: 0.42, drop: 0.14 };

// The three short folding legs the ship is berthed on: invention, since no frame shows it landed.
// A nose leg and two under the aft body, each folding up into the belly as the ship lifts.
export const LEGS = [{ t: 0.8, x: 0 }, { t: 0.2, x: 1.15 }, { t: 0.2, x: -1.15 }];

///////////////
// Boarding: the pad on the deck
///////////////

// The pad on the hangar deck beside the ship's starboard bow, ground equipment that stays on the
// berth (invention: the series beams its crew from the transporter room, 36, and shows no pad
// outside). Its top is one low step off the deck.
export const DECK_PAD = { at: [-6.2, 0, 7.4], r: 0.95, top: 0.05 };

///////////////
// How the rooms line up with the hull
///////////////

export const GROW = 4;                              // room metres to one hull metre
// The bridge's floor at its middle, in the hull: under the forward canopy, just under the top line.
export const BRIDGE_IN_HULL = [0, BODY.axis + 0.85, atT(0.575)];
export const HULL = { ship: BRIDGE_IN_HULL, room: [0, 0, 0], turn: 0, scale: GROW };
export const MAP = hullMap({ hull: HULL });
export const toRoom = MAP.toRoom;
export const toShip = MAP.toShip;

///////////////
// The bridge (cockpit.js builds the room, panel.js the console ring)
///////////////

// A round room 10 m across (14, 15, 16), its middle at the origin. The console runs round the
// front arc, two thirds of the wall, under the wraparound window; the window bays with their
// console wings close the arc at either end; the rear wall holds the arched door with a green
// ringed cone either side of it (17 to 20). Bearings are about the room's middle.
export const BRIDGE = {
  wall: 5.0,                                        // the wall's inner face from the middle
  oval: [4.8, 5.4],                                 // shell half-width and half-length when the bridge and floor are rebuilt together
  walk: 4.0,                                        // the floor in front of the console
  ceiling: 4.6,                                     // dark ribbed ceiling panels, the window's frame rising into them
  console: { r0: 4.1, r1: 4.95, arc: 1.92, top: 1.02 },  // the console ring: its front face, its back, half its arc (110 degrees), its desk's height
  bays: { from: 1.92, to: 2.44, sill: 1.02, top: 3.2 },  // the arched window bays either side, holding the console wings
  window: { sill: 1.02, head: 3.55, lean: 0.4, struts: [0.31, -0.31] },  // the wraparound window: sill, where its frame meets the ceiling, how far it leans in at the head, its two slender splayed struts' bearings (24, 43)
  rear: { from: 2.44 },                             // the rear wall, from these bearings round the back
  door: { wide: 1.5, high: 2.7, disc: 0.55 },       // the tall round-topped door, split down the middle, the dark disc across the split (19, 20)
  cones: { bearing: 2.74, r: 4.55, top: 0.72, tip: 1.45, rings: 3 },  // the green cones either side of the door: fat at the ceiling, narrowing to a rounded tip at mid-wall (18, 20, 41), three teal rings each
  grille: { wide: 1.4, y0: 2.95, y1: 3.9 },         // the slatted panel over the door (41)
};
// Plan positions of the hanging cones, starboard then port.
export const CONES = [-1, 1].map((s) => [BRIDGE.cones.r * Math.sin(s * BRIDGE.cones.bearing), BRIDGE.cones.r * Math.cos(s * BRIDGE.cones.bearing)]);

// The captain's chair alone in the middle on its dark stepped plinth, facing the window (14, 15,
// 17, 41): the plinth's middle and half its size, the plinth's height, the seat's height, the
// high back's top and the clearance envelope round the chair.
export const CHAIR = { at: [0, -0.2], step: 0.2, seat: 0.62, back: 1.78, clearance: { half: 0.83, aft: 0.90, fore: 0.71 } };
// The seat at the helm: the captain's eye once seated, and what it faces, the window and the
// viewscreen hung over its middle (24).
export const HELM = { eye: [0, CHAIR.step + 1.18, -0.2], look: [0, 3.5, 20] };
// Where standing up from the chair leaves the owner: beside it, to its left.
export const RISE = [1.05, 0, -0.2];

// The two stands either side of the chair and a little forward, each an angled green screen on an
// L-shaped post with a teal mushroom-cap lamp on a short post beside it, turned to the chair (15, 16).
export const STANDS = [
  { at: [1.6, 0.4], cadet: false },
  { at: [-1.6, 0.4], cadet: false },
];
// The Cadet's station, a third stand apart from them: the squared-spiral relief on its own post,
// with his stool beside it, about a metre off the console at its left-centre, its panel turned
// back toward the room where he stands at it (14, 21, 28, 29, 43, 44).
export const CADET = { at: [2.05, 2.2], cadet: true };

// The viewscreen hung over the middle of the window from the ceiling on two dark arms, each with a
// coil spring and a ball knob, tilted down (24, 25, 26): its middle, its size, its tilt, and how
// far either side of the middle its arms come down. It is the room's monitor.
export const VIEWSCREEN = { at: [0, 2.59, 3.25], wide: 2.5, high: 1.35, tilt: 0.32, arms: 1.48 };

// The floor's inlaid outline and the line from the rear door to the chair (14, 15, 18): the inner
// oval's half sizes across and along, and the stepped border's radius. cockpit.js draws them.
export const INLAY = { oval: [2.3, 3.1], border: 3.75 };

///////////////
// The aft passage, the port bay passage and the cargo hold (decks.js)
///////////////

// Behind the bridge's door a short teal vestibule meets a cross passage running port and
// starboard (18 shows the passage's far wall close behind the door). Its starboard end opens on
// the transporter room, its port end turns aft into the port bay passage. All of this layout but
// the door onto the teal passage is invention: the frames join no room to another (board.md).
export const PASSAGE = {
  vestibule: { at: [0, -5.7], half: [0.75, 1.15] },
  cross: { at: [-0.1, -7.95], half: [7.7, 1.1] },
  ceiling: 2.9,
};
// The port bay passage: blue, a row of arched window bays along its outboard (port) wall, a
// slatted floor, and the sign over its first bay, of which 38 shows only "PORT BA".
export const PORTBAY = { at: [8.5, -15.45], half: [1.2, 8.6], ceiling: 3.4, bays: 6 };
// The cargo hold: the yellow-lit riveted hall before the tall oval door, its glass showing the
// crates stacked in the hold behind it, the CARGO HOLD sign with its red light, pipes and fittings
// (39). The hold behind the glass is seen, not walked.
export const CARGO = { at: [2.7, -27.0], half: [2.9, 1.9], ceiling: 3.6, door: { wide: 1.5, high: 2.6 } };
const CARGO_MACHINE = { kind: 'rect', at: [4, -25.24], half: [0.58, 0.51] };

///////////////
// The transporter room, the energy core and the briefing room (chambers.js)
///////////////

// The transporter room, green-lit (36): round, the tall glass bell over its lit pad on a stepped
// plinth at the back, a capsule column of glass bulbs either side, pipes overhead with two levers
// hanging from them, small posts round the floor. The owner is beamed in onto the pad, under the
// bell, which rises clear once they are aboard; they face the door.
export const TRANSPORTER = {
  at: [-11.0, -7.95],
  r: 3.6,
  ceiling: 4.0,
  pad: [-13.0, -7.95],                              // the pad's middle, under the bell
  disc: 0.75,                                       // the pad's lit disc
  step: 1.15,                                       // the plinth's lower step, round it
  rise: [0.18, 0.36],                               // the step's and the pad's tops
  columns: [[-13.0, -5.65], [-13.0, -10.25]],       // the two capsule columns
  pipes: [[-12.25, -6.65], [-12.25, -9.25]],        // the bell frame's two front pipes, floor to ceiling
  posts: [[-12.0, -5.05], [-12.0, -10.85]],         // the small posts in front of the columns
};
const [padX, padZ] = TRANSPORTER.pad;
export const TRANSPORTER_TREAD = [[padX + 0.78, padZ - 0.41], [padX + 1.38, padZ - 0.59],
  [padX + 1.38, padZ + 0.59], [padX + 0.78, padZ + 0.41]];
const wedgeFront = padX + 1.72;
export const TRANSPORTER_WEDGE = {
  kind: 'poly',
  points: [TRANSPORTER_TREAD[1], [wedgeFront, padZ - 0.67], [wedgeFront, padZ + 0.67], TRANSPORTER_TREAD[2]],
  floor: (x) => TRANSPORTER.rise[0] * (wedgeFront - x) / (wedgeFront - TRANSPORTER_TREAD[1][0]),
};
// The energy core (37): the glowing yellow-green crystal capsule held between two dark green
// column ends, floor and ceiling, in a green wash, circuit lines on the wall; a rail round it.
export const CORE = { at: [8.5, -27.0], r: 3.3, ceiling: 4.0, rail: 1.1, capsule: [1.0, 2.6] };
// The briefing room (34, 35): green and round, deep arched recesses lined with slats all round
// its wall, the double door with its curved relief and the grille over it, small grilles low on
// the wall, the lectern in the middle.
export const BRIEFING = { at: [3.0, -16.5], r: 4.1, ceiling: 3.6, recesses: 8, lectern: [3.0, -16.5] };
// The briefing room's door: how far its flat wall stands out from the room's middle (no further
// than the port bay passage's eye can bear), and its frame's outer half width and head, which the
// port bay passage's side of the doorway is cut to (chambers.js frames it, decks.js fills round it).
export const BRIEF_DOOR = { out: 4.146, frame: [1.09, 2.5] };

///////////////
// The pads, the porch and the hull from outside
///////////////

// The transporter pads: the one on the hangar deck, in the hull's coordinates, and the one in the
// transporter room, in the rooms'. Standing still on one beams the owner to the other. Beamed down,
// the owner faces the ship's flank; beamed up, they face the transporter room's door.
const STAND_LOOK = [0, BODY.axis, atT(0.55)];
export const PADS = {
  hangar: { at: [DECK_PAD.at[0], DECK_PAD.top, DECK_PAD.at[2]], r: 0.7, facing: Math.atan2(DECK_PAD.at[0] - STAND_LOOK[0], DECK_PAD.at[2] - STAND_LOOK[2]) },
  room: { at: [TRANSPORTER.pad[0], TRANSPORTER.rise[1], TRANSPORTER.pad[1]], r: 0.6, facing: -Math.PI / 2 },
};

// Outside, in the hull's coordinates: the deck and the pad's top; the body, the nacelles and the
// legs, which the feet go round (the belly is lower than the eye everywhere over the body's
// footprint); where boarding brings the owner, on the pad facing the ship; and how far away
// walking gets them out.
const legAt = ({ t, x }) => [x, atT(t)];
export const PORCH = {
  stand: [DECK_PAD.at[0], DECK_PAD.top + 1.7, DECK_PAD.at[2]],
  look: STAND_LOOK,
  floor: (x, z) => (Math.hypot(x - DECK_PAD.at[0], z - DECK_PAD.at[2]) < DECK_PAD.r ? DECK_PAD.top : 0),
  blocks: [
    { at: [0, (BODY.nose + BODY.tail) / 2], half: [BODY.r + 0.15, LENGTH / 2 + 0.2] },  // under the body
    ...[-1, 1].map((s) => ({ at: [s * NACELLE.x, atT((NACELLE.t[0] + NACELLE.t[1]) / 2)], half: [NACELLE.r + 0.15, ((NACELLE.t[1] - NACELLE.t[0]) * LENGTH) / 2 + 0.2] })),
    ...LEGS.map((leg) => ({ at: legAt(leg), r: 0.45 })),
  ],
  via: [],
  away: 22,
  hint: 'Step onto the pad and stand still, or press F, to beam aboard',
};

///////////////
// The areas and doorways
///////////////

// The clearance follows the armrests and the swept back, with a pocket for the seated eye.
const seatBlocks = () => {
  const [x, z] = CHAIR.at;
  const { half, aft, fore } = CHAIR.clearance;
  return [
    { kind: 'rect', at: [x, z - aft + 0.15], half: [half, 0.15] },
    { kind: 'rect', at: [x, z + fore - 0.09], half: [half, 0.09] },
    ...[-1, 1].map((s) => ({ kind: 'rect', at: [x + s * (half - 0.18), z + (fore - aft) / 2],
      half: [0.18, (aft + fore) / 2 - 0.09] })),
  ];
};

export const AREAS = {
  bridge: {
    id: 'bridge',
    name: 'Bridge',
    zone: 'bridge',
    budget: 123500,
    lights: 3,
    spawn: { at: [0, 0, -3.4], facing: Math.PI },
    shapes: [
      { kind: 'circle', at: [0, 0], r: BRIDGE.walk, y: 0 },
      { kind: 'ring', at: [0, 0], r0: BRIDGE.walk - 0.05, r1: 4.6, a0: BRIDGE.rear.from, a1: 2 * Math.PI - BRIDGE.rear.from, y: 0 },
    ],
    blocks: [
      ...seatBlocks(),
      ...STANDS.map(({ at: [x, z] }) => ({ kind: 'rect', at: [x + Math.sign(x) * 0.1, z], half: [0.5, 0.4] })),
      { at: CADET.at, r: 0.6 },
      ...CONES.map((at) => ({ at, r: 0.5 })),
    ],
    anchors: {
      helm: { at: RISE, facing: Math.PI },
      door: { at: [0, 0, -4.3], facing: 0 },
      viewscreen: { at: [VIEWSCREEN.at[0], 0, VIEWSCREEN.at[2] - 1.35], facing: Math.PI },
    },
  },
  passage: {
    id: 'passage',
    name: 'Aft passage',
    zone: 'passage',
    budget: 7200,
    lights: 1,
    spawn: { at: [0, 0, -7.9], facing: Math.PI },
    shapes: [
      { kind: 'rect', at: PASSAGE.vestibule.at, half: PASSAGE.vestibule.half, y: 0 },
      { kind: 'rect', at: PASSAGE.cross.at, half: PASSAGE.cross.half, y: 0 },
    ],
    anchors: {
      starboard: { at: [-6.6, 0, -7.95], facing: Math.PI / 2 },
      port: { at: [6.6, 0, -7.95], facing: -Math.PI / 2 },
    },
  },
  portbay: {
    id: 'portbay',
    name: 'Port bay passage',
    zone: 'portbay',
    budget: 9000,
    lights: 1,
    spawn: { at: [8.5, 0, -10.0], facing: 0 },
    shapes: [{ kind: 'rect', at: PORTBAY.at, half: PORTBAY.half, y: 0 }],
    anchors: { sign: { at: [8.3, 0, -8.6], facing: -Math.PI / 2 } },
  },
  cargo: {
    id: 'cargo',
    name: 'Cargo hold',
    zone: 'cargo',
    budget: 24000,
    lights: 1,
    spawn: { at: [4.6, 0, -27.0], facing: Math.PI / 2 },
    shapes: [{ kind: 'rect', at: CARGO.at, half: CARGO.half, y: 0 }],
    blocks: [CARGO_MACHINE],
    anchors: { door: { at: [1.2, 0, -27.0], facing: Math.PI / 2 } },
  },
  transporter: {
    id: 'transporter',
    name: 'Transporter room',
    zone: 'transporter',
    budget: 52000,
    lights: 2,
    spawn: { at: PADS.room.at, facing: PADS.room.facing },
    shapes: [
      { kind: 'circle', at: TRANSPORTER.at, r: TRANSPORTER.r, y: 0, holes: [
        { kind: 'circle', at: TRANSPORTER.pad, r: TRANSPORTER.step },
        { kind: 'poly', points: TRANSPORTER_TREAD },
        { kind: 'poly', points: TRANSPORTER_WEDGE.points },
      ] },
      { kind: 'ring', at: TRANSPORTER.pad, r0: TRANSPORTER.disc, r1: TRANSPORTER.step, y: TRANSPORTER.rise[0] },
      { kind: 'poly', points: TRANSPORTER_TREAD, y: TRANSPORTER.rise[0] },
      TRANSPORTER_WEDGE,
      { kind: 'circle', at: TRANSPORTER.pad, r: TRANSPORTER.disc, y: TRANSPORTER.rise[1] },
    ],
    blocks: [
      ...TRANSPORTER.columns.map((at) => ({ at, r: 0.55 })),
      ...TRANSPORTER.pipes.map((at) => ({ at, r: 0.22 })),
      ...TRANSPORTER.posts.map((at) => ({ at, r: 0.15 })),
    ],
    anchors: { door: { at: [-8.2, 0, -7.95], facing: Math.PI / 2 } },
  },
  core: {
    id: 'core',
    name: 'Energy core',
    zone: 'core',
    budget: 21000,
    lights: 2,
    spawn: { at: [8.5, 0, -24.4], facing: 0 },
    shapes: [{ kind: 'circle', at: CORE.at, r: CORE.r, y: 0 }],
    blocks: [{ at: CORE.at, r: CORE.rail + 0.08 }],
    anchors: { rail: { at: [8.5, 0, -25.4], facing: 0 } },
  },
  briefing: {
    id: 'briefing',
    name: 'Briefing room',
    zone: 'briefing',
    budget: 20000,
    lights: 1,
    spawn: { at: [5.9, 0, -16.5], facing: Math.PI / 2 },
    shapes: [
      { kind: 'circle', at: BRIEFING.at, r: BRIEFING.r, y: 0 },
      { kind: 'rect', at: [7.2, BRIEFING.at[1]], half: [0.35, 0.8], y: 0 },
    ],
    blocks: [{ at: BRIEFING.lectern, r: 0.45 }],
    anchors: { lectern: { at: [4.0, 0, -16.5], facing: Math.PI / 2 } },
  },
};

// Every doorway, by the part that builds it: the bridge's rear door (cockpit.js), the openings of
// the passages (decks.js), the doors of the rooms off them (chambers.js). `facing` looks from the
// first area into the second.
export const DOORWAYS = {
  bridgeDoor: { id: 'bridge-door', between: ['bridge', 'passage'], at: [0, 0, -BRIDGE.wall], span: [BRIDGE.door.wide, BRIDGE.door.high], facing: 0 },
  portbayArch: { id: 'portbay-arch', between: ['passage', 'portbay'], at: [7.45, 0, PASSAGE.cross.at[1]], span: [2.2, 2.6], facing: -Math.PI / 2 },
  cargoDoor: { id: 'cargo-door', between: ['core', 'cargo'], at: [5.3, 0, CARGO.at[1]], span: [1.6, 2.3], facing: Math.PI / 2 },
  transporterDoor: { id: 'transporter-door', between: ['passage', 'transporter'], at: [-7.45, 0, PASSAGE.cross.at[1]], span: [1.6, 2.4], facing: Math.PI / 2 },
  briefingDoors: { id: 'briefing-doors', between: ['portbay', 'briefing'], at: [7.25, 0, BRIEFING.at[1]], span: [1.6, 2.4], facing: Math.PI / 2 },
  coreDoor: { id: 'core-door', between: ['portbay', 'core'], at: [CORE.at[0], 0, -24.05], span: [1.6, 2.4], facing: 0 },
};

// The ids of the controls the core relies on, and the parts that give them: the helm seat and the
// viewscreen (cockpit.js), take-off and home (panel.js), the beam (chambers.js).
export const CONTROL = { helm: 'helm', screen: 'viewscreen', depart: 'take-off', home: 'home', beam: 'beam' };

// Each part and the most triangles it may add, all zones together; and the most any zone with the
// zones through its doorways may hold.
export const BUDGET = {
  bridge: 71000,                                    // cockpit.js: the bridge's shell, window, ceiling, door, cones, chair, stands, viewscreen
  console: 54000,                                   // panel.js: the console ring and everything on it, and the wings in the bays
  decks: 38400,                                     // decks.js: the aft passage, the port bay passage, the cargo hold
  chambers: 92000,                                  // chambers.js: the transporter room, the energy core, the briefing room
  entry: 2000,                                      // what is built round the hull outside while boarding: the beam at the deck pad
  seen: 191000,
};

export const INTERIOR = { climb: 0.45, eye: 1.7, hull: HULL, pads: PADS, porch: PORCH, budget: BUDGET };

// Each part's floor plan. Console fittings are built into the existing bridge zone.
export const PIECES = {
  bridge: { AREAS: [AREAS.bridge], DOORWAYS: [DOORWAYS.bridgeDoor] },
  console: { AREAS: [], DOORWAYS: [] },
  decks: { AREAS: [AREAS.passage, AREAS.portbay, AREAS.cargo], DOORWAYS: [DOORWAYS.portbayArch, DOORWAYS.cargoDoor] },
  chambers: { AREAS: [AREAS.transporter, AREAS.core, AREAS.briefing], DOORWAYS: [DOORWAYS.transporterDoor, DOORWAYS.briefingDoors, DOORWAYS.coreDoor] },
};
