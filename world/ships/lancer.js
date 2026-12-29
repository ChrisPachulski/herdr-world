// Lancer: interceptor. An original design.
// The contract every ship module keeps is written out in contract.md beside this file.
//
// A single-seat space interceptor: a needle nose, canards over two side intakes, forward-swept
// wings with a cannon at each tip, one fin in the Lancer's red and one big engine. It is walked
// into from beside it and climbed into, as a fighter is: a door in the port flank swings open on its
// aft edge, the boarding ladder slides out of its well, hooks its step plate over the sill and
// telescopes down to the deck, and the canopy swings up and over on its starboard hinge. The owner
// climbs the ladder, crosses the open side of the canopy onto the port sill, takes the grab handle
// on the windscreen arch and climbs down into the one seat; the canopy comes down over them. F, a
// click or B on it from the deck is a short dip to dark and the owner sits in the seat with the
// canopy shut over them (interior.boardingArea): standing on the sill, just inside the doorway,
// would put the head through the shut canopy.
//
// This file puts together the hull and the cockpit from the files in lancer/ beside it, each of
// which builds one part; plan.js there is the floor plan and the measurements every part is placed
// by, in the hull's own coordinates, and kit.js the materials and fittings they share. It is flown
// from the seat: the burner lights as it lifts off the berth, the hangar goes past the canopy bow,
// and the climb out to the planet is seen through the glass, the Lancer's own nose and wings in view
// all the way (interior.flight).
import { rooms } from './stock.js';
import { read, hull as model } from './hullglb.js';
import { THREE, std } from '../../storyboard/rig.js';
import { THRESHOLD, PORCH, HELM, BUDGET, STATUS, SCREEN, LAMP } from './lancer/plan.js';
import { PAL, PAINT, fill, mats, lit } from './lancer/kit.js';
import * as hull from './lancer/hull.js';
import * as bays from './lancer/bays.js';
import * as berth from './lancer/berth.js';
import * as boarding from './lancer/boarding.js';
import * as burn from './lancer/burn.js';
import * as cockpit from './lancer/cockpit.js';
import * as seat from './lancer/seat.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['cockpit', cockpit],
  ['seat', seat],
], { climb: 0.45, eye: 1.7, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

// The hull as Blender models it, read once as the module loads.
const BYTES = await read(new URL('./lancer/hull.glb', import.meta.url));

// Every paint name of the model as the ship's own palette paints it (kit.js PAL and mats()).
let OWN = null;
function own() {
  if (OWN) return OWN;
  const M = mats();
  const toned = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
  // The painted skin is clean enamel on riveted sheets (hullglb.js, "Plating"); the radome is one
  // moulded piece, with the paint and the shine but no sheets.
  const enamel = (plain, more = {}) => ({ plain, plated: { finish: 'painted', sheet: 0.75, ...more } });
  OWN = {
    hull: enamel(M.skin), plate: enamel(M.plate), radome: enamel(M.radome, { layout: false }), accent: enamel(M.accent), metal: M.metal,
    seam: std(toned(PAL.hull, 0.6), { rough: 0.7, metal: 0.05, flat: false }),
    accent_seam: std(toned(PAL.accent, 0.6), { rough: 0.6, flat: false }),
    dark: M.dark, gear: M.gear, tyre: M.tyre, frame: M.frame, seal: M.seal, glass: M.glass,
    // The nozzle's petals and the tail shroud: bare metal heat-stained by the burner, the hangar in
    // its shine and the droids' grime and chips on it; drawn by hullglb.js, which hands it the hall's
    // reflection (a plain metal of the ship's has none, and showed near black).
    burnt: { color: '#857868', kind: 'metal', rough: 0.42, metal: 0.8, mirror: 0.9, wear: 'worn', tile: 0.6 },
    // The intake ducts and the nozzle's inside: darker than the skin and grimed, so the mouths read deep.
    duct: { color: '#474C52', kind: 'paint', rough: 0.85, mirror: 0.25, wear: 'worn', tile: 0.7 },
    well: std(PAL.well, { rough: 0.85, emissive: '#3C4146', ei: 1 }),
    bright: std('#E0E3E6', { rough: 0.12, metal: 1, flat: false }),
    liner: std(PAL.soot, { rough: 0.8, metal: 0.3, flat: false }),
    gun: std('#A2A8AE', { rough: 0.35, metal: 0.25, flat: false }),
    store: std(PAL.white, { rough: 0.45, metal: 0.05, flat: false }),
    walk: std('#666D74', { rough: 0.95, metal: 0.05, flat: false }),
    hazard: std(PAL.hazard, { rough: 0.6, flat: false }),
    lamp_red: lit(PAL.red), lamp_green: lit(PAL.green), lamp_white: lit('#FFF6E8'),
  };
  return OWN;
}

// The model in g, each mesh in its own paint; the glass drawn after what is seen through it.
// hullglb.js redraws a plain material of the ship's in its own way, which would lose kit.js's belly
// bounce (fill()) and the clear glass, so the names it asks for, one per mesh in the order it walks
// the model, are kept, and each mesh is handed back the ship's own material by its name after.
function hullOf(g) {
  const paints = own();
  const names = [];
  const asked = new Proxy({ ...paints, other: paints.hull }, {
    get(held, name) {
      if (name !== 'other') names.push(name);
      return held[name];
    },
  });
  const made = model(g, BYTES, asked);
  let i = 0;
  made.root.traverse((child) => {
    if (!child.isMesh) return;
    const name = names[i++];
    const paint = paints[name]?.plain ?? paints[name];
    if (!paint || child.material.userData.plated) return;   // what is plated is hullglb.js's own
    if (!paint.isMaterial) {                       // a short description: hullglb.js's own material, seen from inside as out
      child.material.side = THREE.DoubleSide;
      return;
    }
    child.material = paint;
    const clear = name === 'glass' || name.startsWith('lamp_');
    child.castShadow = !clear;
    child.receiveShadow = !clear;
    if (name === 'glass') child.renderOrder = 2;
  });
  return made;
}

// The hull: each file's share of it, kept under the file's own name so no two parts' names meet.
// What is seen of the cockpit through the shut glass from outside is the cockpit's and the seat's.
function build(g, m) {
  const made = hullOf(g);
  return {
    hull: hull.outside(g, m, made),
    bays: bays.outside(g, m, made),
    berth: berth.outside(g, m),
    boarding: boarding.outside(g, m, made),
    flight: burn.outside(g, m, made),
    cockpit: cockpit.outside?.(g, m) ?? {},
    seat: seat.outside?.(g, m) ?? {},
  };
}

export default {
  id: 'lancer',
  name: 'Lancer',
  role: 'Interceptor',
  after: '',
  accent: PAL.accent,
  paint: PAINT,
  build,
  seat: { eye: HELM.eye, look: HELM.look, keepHull: true, light: { color: LAMP.color, intensity: 0.8 } },
  cockpit: inside.cockpit,
  interior: {
    build: inside.inside,
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The door, the ladder and the canopy on the hull, and the room's canopy with them.
    doors: (ajar, parts, room) => {
      boarding.doors(ajar, parts?.boarding);
      cockpit.doors?.(ajar, room?.cockpit, parts);
    },
    // Boarded straight into the seat, the canopy shut: standing on the sill would put the head through it.
    boardingArea: () => 'helm',
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    hullInView: true,
    glass: true,                           // the doorway shows the room's window live, so the hangar and the raised canopy show over the open cockpit
    reveal: false,
    flight: { view: 'windows', create: burn.create, hull: true, screen: SCREEN, dip: 0.1 },
    monitor: { at: STATUS, reach: 3 },
  },
  // The engine with what the ship is doing; each part of the hull that moves (the canards and
  // elevons, the gear doors, the lamps); then each part of the inside.
  idle(t, parts, fittings, inner, drive = {}) {
    fill(drive.outside === 'orbit' ? 0 : 1);
    burn.engine(parts?.flight, drive);
    hull.idle?.(t, parts?.hull, drive);
    bays.idle?.(t, parts?.bays, drive);
    berth.idle?.(t, parts?.berth, drive);
    inside.idle(t, inner, drive);
  },
};
