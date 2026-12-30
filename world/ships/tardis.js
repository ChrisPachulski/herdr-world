// TARDIS: type 40 time capsule. Modelled on the TARDIS of the tenth Doctor (Doctor Who, 2005
// to 2010). It is bigger on the inside: this file puts together the box and the inside from the
// files in tardis/ beside it, each of which builds one part. plan.js there is the floor plan
// every part is placed by. The contract every ship module keeps is written out in contract.md.
import { build, depart, inside as doors, swing, controls as doorControls } from './tardis/box.js';
import { rooms } from './stock.js';
import * as entry from './tardis/entry.js';
import * as room from './tardis/room.js';
import * as coral from './tardis/coral.js';
import * as deck from './tardis/deck.js';
import * as sills from './tardis/sills.js';
import * as coatstand from './tardis/coatstand.js';
import * as consoleUnit from './tardis/console.js';
import * as eggs from './tardis/eggs.js';
import * as corridors from './tardis/areas/corridors.js';
import * as wardrobe from './tardis/areas/wardrobe.js';
import * as zero from './tardis/areas/zero.js';
import * as library from './tardis/areas/library.js';
import * as pool from './tardis/areas/pool.js';
import * as under from './tardis/areas/under.js';
import { materials } from './tardis/kit.js';
import { shadeRoom } from './tardis/worn.js';
import { grow } from './tardis/blender/index.js';
import { SEAT, AREAS, DOORWAYS, THRESHOLD, PORCH, BUDGET, LINKS, PLAN } from './tardis/plan.js';

// Every part of the inside, built in this order. Each builds into the zones of the plan and
// returns what its idle moves, kept under its own name. The whole floor plan is in plan.js; the
// shell carries it, so rooms() makes a zone for every area.
const inside = rooms([
  ['room', { ...room, AREAS, DOORWAYS }],
  ['coral', coral],
  ['deck', deck],
  ['doors', { build: doors, controls: doorControls }],
  ['sills', sills],
  ['coatstand', coatstand],
  ['console', consoleUnit],
  ['under', under],
  ['corridors', corridors],
  ['wardrobe', wardrobe],
  ['zero', zero],
  ['library', library],
  ['pool', pool],
  ['eggs', eggs],
], { climb: 0.45, eye: 1.7, threshold: THRESHOLD, porch: PORCH, budget: BUDGET, links: LINKS, trueScale: PLAN.trueScale });

export default {
  id: 'tardis',
  name: 'TARDIS',
  role: 'Type 40 time capsule',
  after: 'the TARDIS of the tenth Doctor (Doctor Who)',
  accent: '#F4F1E4',
  paint: { hull: '#173A6C', plate: '#13325F', dark: '#0E2850' },
  build,
  seat: SEAT,
  cockpit: entry.cockpit,
  interior: {
    build(scene) {
      const inner = inside.inside(scene, materials());
      grow(scene);                                  // the coral, the collar and the saucers Blender builds over the first ones
      shadeRoom(scene, scene.getObjectByName('zone:console'), { strength: 1.2, spread: 1, skip: [scene.getObjectByName('tardis-under-stairs')].filter(Boolean) });  // the console room's shade, once all of it is built (the stairs down from its pit are under's)
      shadeRoom(scene, scene.getObjectByName('zone:under'), { strength: 1.2, spread: 1 });    // and the space under its grating
      return inner;
    },
    entry: 'walk',
    slow: true,                                     // seconds to build: at a level without `views`, not until it is boarded
    plan: inside.plan,
    controls: inside.controls,
    doors: (ajar, parts, inner) => swing(ajar, parts, inner?.doors),
    helm: { at: SEAT.eye },
    door: { at: THRESHOLD.room },
  },
  depart,
  gear: 'none',
  idle(t, parts, fittings, inner, drive = {}) {
    entry.idle(t, fittings, drive, inner?.doors);
    inside.idle(t, inner, drive);
  },
};
