// Where each find of the main rooms lies. This is the one file to change when a room under them has moved:
//   name      what the journal writes under its drawing
//   words     where it lies, in words: put it back there by them if the room is not as it was
//   room      the area of plan.js it lies in
//   place     { at: [x, height over the area's floor, z], turn, ... } as finds.js has it: it is let fall from
//             there onto what is drawn below, so the height need only be over that and under what is above
//             afloat: true (with free) rides the water's own waves there, and rings it;
//             keep: [[x, z], [x, z]] is the water it may swim about in
//   hold      how it is held up to the eye ({ size, at, face }), or left out for one worked where it lies
//   grow      how many times its made size it is, for one seen only from far off
//   stations  the places, each a room, words and place, of one that goes about the ship by itself
import { AREAS, BATH, BEDROOM, BENCH, FAR, HALLS, HEARTH, LIBRARY, POOL, TABLE, UPPER, WARDROBE, ZERO } from '../../plan.js';

const polar = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)];
const robes = (a, r, y) => [WARDROBE.at[0] + r * Math.sin(a), y, WARDROBE.at[1] + r * Math.cos(a)];
const books = (x, y, z) => [LIBRARY.at[0] + x, y, LIBRARY.at[1] + z];
const table = (u, v, y = 1.15) => [TABLE.at[0] + u * Math.cos(TABLE.turn) + v * Math.sin(TABLE.turn), y, TABLE.at[1] - u * Math.sin(TABLE.turn) + v * Math.cos(TABLE.turn)];
const pool = (x, y, z) => [POOL.at[0] + x, y, POOL.at[1] + z];
const bed = (x, y, z) => [ZERO.at[0] + x, y, ZERO.at[1] + z];
const round = (x, z) => [LIBRARY.at[0] + LIBRARY.half[0] + FAR.long + FAR.round.past + x, 0.5, FAR.z + z];
// By a corridor's wall: `u` of the way along stretch k of its line, `side` out from the middle. Along the wall
// itself runs a grating with a light under it, so a thing lies on the plates beside that, a wide one a little
// further out. (The gratings are widened as they are drawn: look at a picture, not only at what a ray meets.)
const WALLFOOT = 0.94;
const WIDE = 0.84;
const hall = (id, k, u, side, out = WALLFOOT) => {
  const [a, b] = [HALLS[id][k], HALLS[id][k + 1]];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  return { at: [a[0] + d[0] * l * u - d[1] * side * out, 0.55, a[1] + d[1] * l * u + d[0] * side * out], turn: Math.atan2(d[1] * side, -d[0] * side) };
};
const GALLERY = AREAS.find((area) => area.id === 'wardrobe').anchors.gallery.at[1] - AREAS.find((area) => area.id === 'wardrobe').origin[1];
// Off the side of the pool one comes in by, on the water.
const WET = [POOL.water.at[0] - 1.5, POOL.water.at[1] + POOL.water.half[1] - 1.55];
const BATHS = AREAS.find((area) => area.id === 'pool');
const SURFACE = BATHS.water.surface - BATHS.origin[1];
// Where its middle may go there, [least, most] in x and z: its whole length clear of the handrail's foot by
// the steps, of the ladders and of the sides.
const OPEN_WATER = [[BATH.steps.x[1] + 0.675, POOL.water.at[1] - POOL.water.half[1] + 0.6], [POOL.water.at[0] + POOL.water.half[0] - 0.6, POOL.water.at[1] + POOL.water.half[1] - 0.8]];
// Held as on a tray: seen from a little above, near enough to fill the view.
const tray = (size, up = 0, face = 0.52) => ({ size, at: [0, up, 0], face: [face, 0, 0] });

export const PLACES = {
  // The console room.
  jellybabies: { name: 'Jelly babies', words: 'on the platform, against the rail behind the seat', room: 'console', place: { at: polar(1.98, 3.12, 0.5), turn: -1.2 }, hold: tray(0.17, 0.035) },
  superphone: { name: 'A telephone', words: 'left on the jump seat', room: 'console', place: { at: [BENCH[0] - 0.29, 0.95, BENCH[1] - 0.09], turn: -0.9 }, hold: tray(0.165, 0.03, 0.75) },
  biscuit: { name: 'A biscuit', words: 'on the platform, by the rail at the head of the back steps', room: 'console', place: { at: polar(2.55, 3.1, 0.5), turn: 0.4 }, hold: tray(0.17, 0.03) },
  doorkey: { name: 'The spare key', words: 'on the landing just inside the doors, at the foot of the right hand frame', room: 'console', place: { at: [1.12, 0.8, 5.75], turn: 2.6 }, hold: tray(0.15, 0.03) },
  hypercube: { name: 'A letter, folded', words: 'up on the iron gallery over the doors, by its rail', room: 'console', place: { at: polar(-0.5, 4.8, 3.1), turn: 2.4 }, hold: tray(0.25, 0.04) },
  // Under it.
  pandorica: { name: 'The box', words: 'on the floor before the stacked crates', room: 'under', place: { at: polar(1.14, 5.8, 0.5), turn: 1.14 + Math.PI }, hold: tray(0.36, 0.09, 0.3) },
  cybermat: { name: 'A cybermat', words: 'half under the end of the workbench', room: 'under', place: { at: polar(2.13, 5.1, 0.4), turn: 2.13 + Math.PI } },
  rexegg: { name: 'A second chance', words: 'in the warm, between two of the roots', room: 'under', place: { at: polar(1.62, 2.02, 0.7), turn: 1.62 }, hold: tray(0.27, 0.075, 0.35) },
  squaregun: { name: 'A sonic blaster', words: 'on the lowest of the stacked crates', room: 'under', place: { at: polar(1.285, 6.4, 1.1), turn: 4.0 }, hold: tray(0.3, 0.05, 0.5) },
  tellybox: { name: 'A television', words: 'among the spares, on the middle shelf', room: 'under', place: { at: polar(3.35, 6.02, 1.14), turn: 3.35 + Math.PI }, hold: tray(0.32, 0.12, 0.12) },
  detector: { name: 'The stuff detector', words: 'on the workbench, at its right end', room: 'under', place: { at: polar(2.46, 5.75, 1.4), turn: 2.45 + Math.PI }, hold: tray(0.32, 0.07, 0.4) },
  // The corridors.
  telephone: { name: 'A telephone, not connected', words: 'on the floor by the wall, a third of the way along', room: 'hall', place: { at: [-WIDE, 0.55, HALLS.hall[0][1] + (HALLS.hall[1][1] - HALLS.hall[0][1]) * 0.35], turn: Math.PI / 2 }, hold: tray(0.36, 0.08, 0.42) },
  strapjump: { name: 'A wrist strap', words: 'by the wall, on the way to the wardrobe', room: 'west', place: hall('west', 1, 0.2, 1), hold: tray(0.3, 0.05) },
  bauble: { name: 'A Christmas bauble', words: 'alone, by the wall, on the way to the library', room: 'east', place: hall('east', 1, 0.22, -1) },
  yoyo: { name: 'A yo-yo', words: 'by the wall, short of the iron stair at the end of its spur', room: 'loopWest', place: hall('westSpur', 1, 0.86, -1), hold: tray(0.5, 0.2, 0.2) },
  gravityglobe: { name: 'A gravity globe', words: 'on the upper landing at the head of the iron stair, against the wall', room: 'loopWest', place: { at: [UPPER.end[0] - UPPER.on[0] * 1.3 + UPPER.u[0] * 1.38, UPPER.rise + 0.55, UPPER.end[1] - UPPER.on[1] * 1.3 + UPPER.u[1] * 1.38], turn: 0 }, far: 16, settles: 60 },
  umbrella: { name: 'An umbrella', words: 'lying along the wall, a little past the greenhouse and across from it', room: 'loopEast', place: hall('loopEast', 0, 0.78, -1, WIDE), reach: [1.1, 0.5, 0.8], settles: 24 },   // across the corridor from the greenhouse's door and further on, so that neither is in the other's way
  oodsphere: { name: 'A translator', words: 'by the wall, short of the bedroom', room: 'south', place: hall('south', 0, 0.4, 1, WIDE), hold: tray(0.2, 0.03) },
  angel: {
    name: 'A garden angel', stations: [
      { room: 'hall', words: 'somewhere along the wall, unless you blinked', place: { at: [WALLFOOT, 0.55, HALLS.hall[0][1] + (HALLS.hall[1][1] - HALLS.hall[0][1]) * 0.7], turn: -Math.PI / 2 } },
      { room: 'loopWest', words: 'at the foot of the wall, unless you blinked', place: hall('loopWest', 0, 0.6, -1) },
      { room: 'east', words: 'by the wall, unless you blinked', place: hall('east', 1, 0.5, 1) },
      { room: 'south', words: 'by the wall, and nearer the bedroom', place: hall('south', 0, 0.7, -1) },
      { room: 'zero', words: 'on the floor by the bookcase, watching over somebody', place: { at: bed(3.05, 0.5, -0.35), turn: -1.7 } },
      { room: 'library', words: 'among the stacks, reading, unless you look', place: { at: books(7.1, 0.5, -3.74), turn: -Math.PI / 2 } },
    ],
  },
  // The wardrobe.
  boots: { name: 'Baseball boots', words: 'on the floor before the chaise', room: 'wardrobe', place: { at: robes(-0.45, 4.2, 0.35), turn: 2.5 } },
  bowtie: { name: 'A bow tie', words: 'on the two trunks by the dressing screen', room: 'wardrobe', place: { at: robes(Math.PI + 0.3, 5.92, 1.2), turn: 0.3 }, hold: tray(0.21, 0.02, 0.6) },
  celery: { name: 'Celery', words: 'on the gallery\'s floor at its inner rail, across from the door', room: 'wardrobe', place: { at: robes(Math.PI + 0.25, 4.68, GALLERY + 0.6), turn: 0.7 }, hold: tray(0.2, 0.01, 0.85) },
  signet: { name: 'A signet ring', words: 'on the gallery\'s floor, under the hem of a coat', room: 'wardrobe', place: { at: robes(Math.PI + 0.92, 6.2, GALLERY + 0.4), turn: 0.92 }, hold: tray(0.062, 0.015) },
  fatling: { name: 'A little fat', words: 'sitting on the chaise', room: 'wardrobe', place: { at: robes(-0.42, 4.95, 0.95), turn: 2.7, upright: true }, hold: tray(0.27, 0.05, 0.3) },
  // The library.
  snowglobe: { name: 'A snow globe', words: 'on the reading table, at the end away from the globe', room: 'library', place: { at: table(1.55, 0.5), turn: -0.6 }, hold: tray(0.135, 0.05, 0.22) },
  matches: { name: 'Matches', words: 'on the edge of the reading table, by a chair', room: 'library', place: { at: table(0.92, 0.62), turn: 0.5 }, hold: tray(0.15, 0.025) },
  chess: { name: 'A game with nobody', words: 'on the floor between the third armchair and its stool', room: 'library', place: { at: books(4.78, 0.5, 1.36), turn: 0.25 }, hold: tray(0.42, 0.05, 0.62), settles: 24 },
  mendcup: { name: 'A cup, in five pieces', words: 'on the floor before the fender, at the end by the fire irons', room: 'library', place: { at: [HEARTH.x - 1.08, 0.4, LIBRARY.at[1] + LIBRARY.half[1] - HEARTH.out - 0.16], turn: Math.PI - 0.5 }, hold: tray(0.21, 0.04, 0.55) },
  torch: { name: 'A torch', words: 'on the floor of the further aisle, by the shelves', room: 'library', place: { at: [LIBRARY.at[0] + LIBRARY.half[0] + 9, 0.5, FAR.z + 1.08], turn: Math.PI - 1.15 } },
  witchball: { name: 'A crystal globe', words: 'on the upper gallery, east side, at the foot of the rail', room: 'library', place: { at: [LIBRARY.at[0] + 5.86, LIBRARY.upper - LEVEL_OF('library') + 0.5, LIBRARY.at[1] - 1.5], turn: Math.PI / 2 }, hold: tray(0.14, 0.06, 0.2) },
  moment: { name: 'The box with a conscience', words: 'the round room past the further aisle, left of the lectern', room: 'library', place: { at: round(-0.1, -0.72), turn: -Math.PI / 2 }, hold: tray(0.38, 0.13, 0.42), settles: 24 },
  keytotime: { name: 'The Key to Time', words: 'the round room past the further aisle, right of the lectern', room: 'library', place: { at: round(-0.1, 0.72), turn: -Math.PI / 2 }, hold: tray(0.3, 0.1, 0.35), settles: 24 },
  // The pool.
  nessie: { name: 'Two humps', words: 'on the water, off the side one comes in by', room: 'pool', place: { at: [WET[0], SURFACE, WET[1]], free: true, afloat: true, turn: 0.2, keep: OPEN_WATER }, reach: [0.8, 0.4, 0.5], grow: 1.8, settles: 26 },
  poolradio: { name: 'A wireless', words: 'on the bench under the mosaic', room: 'pool', place: { at: pool(0.42, 0.95, -POOL.half[1] + 0.43), turn: -0.2 }, hold: tray(0.3, 0.085, 0.14), parts: { dial: 'Its dial. Six stations, none of them local', body: 'A wireless. It responds to a good thump' } },
  atomiser: { name: 'A scent spray', words: 'on the bench under the mosaic, at its left', room: 'pool', place: { at: pool(-0.5, 0.95, -POOL.half[1] + 0.45), turn: 0.35 }, hold: tray(0.23, 0.08, 0.2) },
  daffodil: { name: 'A plastic daffodil', words: 'on the tiles beside the palm at the right, by the way in', room: 'pool', place: { at: pool(9.02, 0.5, 8.72), turn: -2.4 }, hold: tray(0.36, 0.14, 0.16) },
  // The bedroom.
  isolus: { name: 'A seed, far from home', words: 'on the round table by the bed, beside the watch', room: 'zero', place: { at: bed(-1.8, 1.1, -2.47), turn: 0.3 }, hold: tray(0.42, 0.14, 0.24) },
  blueletter: { name: 'A blue letter', words: 'on the bed, at the edge by the little table', room: 'zero', place: { at: bed(-1.72, 1.2, -1.02), turn: 1.2 }, hold: tray(0.27, 0.02, 0.8) },
  gallifreybox: { name: 'A musical box', words: 'on the trunk at the bed\'s foot, at its free end', room: 'zero', place: { at: [BEDROOM.trunk.at[0] + Math.sin(BEDROOM.trunk.turn) * -0.3, 1.0, BEDROOM.trunk.at[1] + Math.cos(BEDROOM.trunk.turn) * -0.3], turn: 0.4 }, hold: tray(0.17, 0.045, 0.45) },
  tinpot: { name: 'A tin tyrant', words: 'on the writing desk, at its right hand front corner', room: 'zero', place: { at: [BEDROOM.desk.at[0] + 0.78, 1.3, BEDROOM.desk.at[1] + 0.17], turn: 0.35 }, hold: tray(0.34, 0.05, 0.4) },
  spoons: { name: 'Two spoons', words: 'on the letters, by the tea on the little table at the wingback\'s side', room: 'zero', place: { at: bed(3.4 * Math.sin(1.93) + 0.15, 0.95, 3.4 * Math.cos(1.93) + 0.09), turn: 0.45 }, hold: tray(0.27, 0.07, 0.5) },
  // One that goes about: a letter in each of seven rooms.
  blocks: {
    name: 'Seven letters', hold: tray(0.21, 0.05, 0.4), stations: [
      { room: 'console', words: 'on the platform, at the rail across from the seat', place: { at: polar(5.0, 3.12, 0.5), turn: 2.4 } },
      { room: 'under', words: 'on the floor, under the hammock', place: { at: polar(0.6, 5.3, 0.3), turn: 0.9 } },
      { room: 'west', words: 'at the foot of the wall, past its first bend', place: hall('west', 1, 0.5, -1) },
      { room: 'library', words: 'on the first gallery, by the rail', place: { at: books(-5.86, LIBRARY.deck - LEVEL_OF('library') + 0.5, 1.0), turn: -Math.PI / 2 } },
      { room: 'pool', words: 'on the edge of the pool', place: { at: [POOL.at[0] - 2.4, 0.5, POOL.water.at[1] + POOL.water.half[1] + 0.15], turn: 0.3 } },
      { room: 'wardrobe', words: 'on the floor, under the coats', place: { at: robes(2.4, 6.2, 0.4), turn: 2.4 + Math.PI } },
      { room: 'zero', words: 'on the rug, by the trunk', place: { at: bed(-0.55, 0.3, -1.25), turn: 0.6 } },
    ],
  },
};
function LEVEL_OF(id) { return AREAS.find((area) => area.id === id).origin[1]; }
