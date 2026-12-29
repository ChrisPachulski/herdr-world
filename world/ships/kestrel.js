// Kestrel: light courier. An original design: no film's craft or logo, its own operator and
// registration (KS-07). The contract every ship module keeps is written out in contract.md beside
// this file.
//
// A two-seat courier with a small hold behind the cockpit. Straight wings, not a delta: a
// thick-rooted, gently tapered straight wing with a little dihedral, set low on an oval body, the
// engines in nacelles at the tail and two canted fins over them; it stands nose-down on a short
// nose leg. The owner walks up on the +x side (the pilot's left), the boarding ladder swings down
// out of its bay under the wing's leading edge and slides out to the deck, the canopy swings over
// on its hinge along the far (-x) rail; they climb the ladder onto the walkway on the wing root, up
// two kick steps to the sill, over the rail into the left-hand of the two seats, and the canopy
// comes down over them. Behind the seats a hatch in the bulkhead leads down into the hold.
//
// This file puts together the hull, the markings, the way aboard, the cockpit and the hold from
// the files in kestrel/ beside it; plan.js there is the floor plan every part is placed by, in the
// hull's own coordinates, and design.md the design they are built to. It is flown from the seat:
// the climb out through the sky into space is seen round the canopy (interior.flight).
import { build as hull, canopy, cargo, gear, tiling } from './kestrel/hull.js';
import { read, hull as model } from './hullglb.js';
import { build as markings, idle as lamps } from './kestrel/markings.js';
import { outside, ladder } from './kestrel/boarding.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET, STATUS } from './kestrel/plan.js';
import { PAL, PAINT, track, motion } from './kestrel/kit.js';
import * as boarding from './kestrel/boarding.js';
import * as cockpit from './kestrel/cockpit.js';
import * as hold from './kestrel/hold.js';
import { create as burn, engines } from './kestrel/burn.js';

// The hull as Blender models it (kestrel/blender/, world/ships/blender/README.md), read once.
const BYTES = await read(new URL('./kestrel/hull.glb', import.meta.url));

// How each of the model's material names is drawn: the ship's own materials and today's colours
// (kestrel/kit.js PAL); the heat shield in today's lit tile grid, the canopy see-through.
function paints(m) {
  // The painted skin is clean enamel on riveted sheets (hullglb.js, "Plating"); the legs stay plain.
  const enamel = (plain, more = {}) => ({ plain, plated: { finish: 'painted', sheet: 0.7, metal: 0.2, bumps: 1.2, ...more } });
  return {
    hull: enamel(m.hull, { color: '#D9DBD9' }),    // a shade under the plain white, which hides its joints in the hall's light
    plate: enamel(m.plate, { nodes: ['body'] }),
    accent: enamel(m.accent),
    shield: tiling(1 / 0.6),
    grout: { color: PAL.tile, kind: 'dark' },
    seam: { color: '#2A2F35', kind: 'paint' },
    glare: { color: PAL.glare, kind: 'paint', rough: 0.8 },
    dark: { color: PAL.dark, kind: 'dark' },
    tyre: { color: '#1A1C1E', kind: 'dark' },
    glass: { kind: 'glass', clear: true, color: PAL.glass, opacity: 0.2 },
    metal: { color: PAL.metal, kind: 'metal', rough: 0.38 },
    bright: { color: '#E2E6EA', kind: 'metal', rough: 0.25 },
    heat: { color: '#7A6F66', kind: 'metal', rough: 0.45 },
    soot: { color: '#0E0D0C', kind: 'dark' },
    structure: { color: PAL.structure, kind: 'paint', rough: 0.7 },
    yellow: { color: PAL.ladder, kind: 'paint', rough: 0.5 },
  };
}

// Every part of the inside, built in this order.
const inside = rooms([
  ['boarding', boarding],
  ['cockpit', cockpit],
  ['hold', hold],
], { climb: 0.45, eye: 1.7, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

// The hull from outside: the airframe, its markings and lamps, and the way aboard.
function build(g, m) {
  const made = model(g, BYTES, paints(m));
  const { ladder: way, ladder_bay: bay, kick_0: k0, kick_1: k1, grip } = made.nodes;
  const parts = hull(g, m, made);
  parts.swung = [way, bay, k0, k1, grip];          // moving, so no decal is cast on them
  parts.marks = markings(g, m, parts);
  parts.boarding = outside(g, m, made);
  return parts;
}

// The canopy and the ladder with the engine's "doors": both open as the owner walks up.
function doors(ajar, parts) {
  motion.ajar = ajar;
  canopy(parts);
  ladder(parts?.boarding);
}

export default {
  id: 'kestrel',
  name: 'Kestrel',
  role: 'Light courier',
  after: '',
  accent: PAL.accent,
  paint: PAINT,
  build,
  seat: { eye: HELM.eye, look: HELM.look, keepHull: true, light: { color: '#FFD9B0', intensity: 0.9 } },
  cockpit: inside.cockpit,
  interior: {
    build: inside.inside,
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    doors,
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    keepHull: true,
    hullInView: true,
    glass: true,
    reveal: false,
    flight: { view: 'windows', create: burn },
    monitor: { at: STATUS, reach: 3 },
  },
  // What the canopy and the ladder are doing; both at their pose; the engines, the gear doors,
  // the cargo door and the lamps with what the ship is doing; then the inside.
  idle(t, parts, fittings, inner, drive = {}) {
    track(t, drive);
    canopy(parts);
    ladder(parts?.boarding);
    engines(parts, { ...drive, t });
    gear(parts, drive);
    cargo(parts, inner?.hold?.cargo ?? 0);
    lamps(t, parts?.marks, drive);
    inside.idle(t, inner, drive);
  },
};
