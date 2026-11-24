// Duck Dodgers' ship: the Protectorate starship Dodgers captains in the series Duck Dodgers
// (2003-2005). A long silver-grey cigar trimmed in teal, one swept dorsal tail fin raked back past
// the tail, two white nacelles on flat teal pylons low at the rear, a ball turret under the belly,
// seen only level and nose forward. The series names the ship nowhere in the frames kept for it,
// so no name is printed on it. The contract every ship module keeps is written out in contract.md
// beside this file.
//
// Nobody walks aboard: the series shows no way in from outside, only its transporter room. The
// owner steps onto the pad on the deck beside the ship's starboard bow and is beamed onto the pad
// under the transporter room's glass bell (beam.js; the pad outside and the beam's look are
// invention). From there the owner walks out through the cross passage and the short teal
// vestibule to the bridge's arched rear door, and in past the two green ringed cones to the
// captain's chair alone in the middle of the round bridge, under the viewscreen hung over the
// wraparound window. This file puts together the hull and the inside from the files in dodgers/
// beside it, each of which builds one part; plan.js there is the floor plan every part is placed by
// and how the rooms, built at true size, line up with the hull, built at a quarter of it. It is
// flown from the captain's chair: the ship lifts away level on its two nacelle flames and cruises
// in the series' deep blue space, seen through the bridge's window (interior.flight).
import { build as hull, engines } from './dodgers/hull.js';
import { rooms } from './stock.js';
import { HULL, PADS, PORCH, HELM, BUDGET, VIEWSCREEN } from './dodgers/plan.js';
import { PAL, PAINT } from './dodgers/kit.js';
import * as transporter from './dodgers/beam.js';
import * as bridge from './dodgers/cockpit.js';
import * as consoles from './dodgers/panel.js';
import * as decks from './dodgers/decks.js';
import * as chambers from './dodgers/chambers.js';
import { create as cruise } from './dodgers/flight.js';

// Every part of the inside, built in this order: the console builds into the bridge's zone.
const inside = rooms([
  ['bridge', bridge],
  ['console', consoles],
  ['decks', decks],
  ['chambers', chambers],
], { climb: 0.45, eye: 1.7, hull: HULL, pads: PADS, porch: PORCH, budget: BUDGET });

export default {
  id: 'dodgers',
  name: "Duck Dodgers' Ship",
  role: 'Protectorate starship of the 24th and a half century',
  after: "Duck Dodgers' ship (Duck Dodgers, 2003-2005)",
  accent: PAL.teal,
  paint: PAINT,
  // The hull, and the transporter pad on the deck beside it, which stays on the berth.
  build(g, m) {
    const parts = hull(g, m) ?? {};
    return { ...parts, ...transporter.pad(g, m) };
  },
  seat: { eye: HELM.eye, look: HELM.look, light: { color: '#DFF8FF', intensity: 1.0 } },
  cockpit: transporter.cockpit,
  interior: {
    build: inside.inside,
    entry: 'beam',
    plan: inside.plan,
    controls: inside.controls,
    beam: transporter.beam,
    helm: { at: HELM.eye },
    door: { at: PADS.room.at },
    reveal: false,
    flight: { view: 'windows', create: cruise, dip: 0.1 },
    monitor: { at: VIEWSCREEN.at, reach: 6 },
  },
  // The nacelles burn with what the ship is doing; then the inside.
  idle(t, parts, fittings, inner, drive = {}) {
    engines(parts, drive, t);
    inside.idle(t, inner, drive);
  },
};
