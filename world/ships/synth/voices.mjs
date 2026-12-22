// What sets one ship's sounds apart from another's, beside its measures: the kind of drive it has
// and the way in. And what sets the takes of one ship apart: the owner hears four of each.
// These are all original designs; nothing here is tuned to a film, a show or a game.

// How much of each layer a kind of drive has (sounds.mjs says what a layer is):
//   roar   the exhaust, ringing at the nozzle's own pitches    air    the hiss over it
//   field  the drive's steady tones, low and close             glass  thin tones high above them
//   sub    what is felt more than heard                        spit   grains thrown off the flame
// `lift` is how many octaves over the nozzle's pitch the field lies, and `narrow` how sharply the
// exhaust rings.
export const DRIVES = {
  bell: { roar: 1.1, air: 0.45, field: 0.28, glass: 0.05, sub: 0.55, spit: 0.35, lift: 1, narrow: 2.2 },      // a rocket's bell
  furnace: { roar: 1.0, air: 0.25, field: 0.42, glass: 0.03, sub: 0.75, spit: 0.55, lift: 1, narrow: 3 },    // a slow, hot, heavy burn
  column: { roar: 0.55, air: 0.35, field: 0.8, glass: 0.22, sub: 0.3, spit: 0, lift: 1, narrow: 5 },         // a standing column of plasma
  duct: { roar: 0.5, air: 0.8, field: 0.45, glass: 0.3, sub: 0.12, spit: 0, lift: 1, narrow: 7 },            // air drawn through a ring
  ion: { roar: 0.25, air: 0.4, field: 0.6, glass: 0.75, sub: 0.2, spit: 0.05, lift: 1.5, narrow: 9 },        // a cold blue field, hardly a flame
};

// way: what opens, `heavy` 0 a latch to 1 a slab. inside: how large the room the owner sits in
// sounds, 0 a closed canopy to 1 a deck, and what is heard in it: `tick` metal easing, `drip` a
// pump's soft knock, `chime` an instrument, `far` the drive through the wall.
export const VOICES = {
  kestrel: { drive: 'column', way: 'ladder', heavy: 0.3, inside: 0.15, life: { tick: 0.3, chime: 0.5, far: 0.5 } },
  mule: { drive: 'bell', way: 'stair', heavy: 0.6, inside: 0.45, life: { tick: 0.8, drip: 0.5, far: 0.7 } },
  lancer: { drive: 'bell', way: 'ladder', heavy: 0.25, inside: 0.1, life: { tick: 0.2, chime: 0.4, far: 0.9 } },
  halo: { drive: 'ion', way: 'ladder', heavy: 0.2, inside: 0.1, life: { chime: 0.8, far: 0.4 } },
  twinhull: { drive: 'column', way: 'stair', heavy: 0.5, inside: 0.6, life: { tick: 0.4, drip: 0.3, chime: 0.3, far: 0.8 } },
  anvil: { drive: 'duct', way: 'ramp', heavy: 0.9, inside: 0.8, life: { tick: 0.9, drip: 0.4, far: 0.8 } },
  tug: { drive: 'furnace', way: 'door', heavy: 0.85, inside: 0.5, life: { tick: 1, drip: 0.8, far: 1 } },
  manta: { drive: 'duct', way: 'canopy', heavy: 0.35, inside: 0.4, life: { tick: 0.4, chime: 0.3, far: 0.6 } },
  spindle: { drive: 'ion', way: 'lift', heavy: 0.4, inside: 0.9, life: { chime: 0.6, drip: 0.6, far: 0.5 } },
  heron: { drive: 'bell', way: 'lift', heavy: 0.55, inside: 0.5, life: { tick: 0.7, drip: 0.5, far: 0.4 } },
  wasp: { drive: 'duct', way: 'canopy', heavy: 0.12, inside: 0.05, life: { chime: 0.4, tick: 0.2, far: 0.7 } },
  trident: { drive: 'column', way: 'door', heavy: 0.5, inside: 0.6, life: { chime: 0.7, drip: 0.4, far: 0.5 } },
};

// Four takes of every sound, so far apart that keeping one says something about what is liked.
// Each multiplies a drive's layers. `octave` moves the whole ship up or down, `calm` under 1 is
// stiller, over 1 surges more, and `space` is how much room there is round it.
export const TAKES = {
  a: { name: 'even', says: 'the ship as its measures give it', roar: 1, air: 1, field: 1, glass: 1, sub: 1, spit: 1, octave: 0, calm: 1, space: 1 },
  b: { name: 'breath', says: 'mostly moving air, hardly a tone', roar: 1.5, air: 1.9, field: 0.2, glass: 0.25, sub: 0.7, spit: 0.5, octave: 0.25, calm: 1.4, space: 1.1 },
  c: { name: 'choir', says: 'mostly tones, slowly crossing', roar: 0.4, air: 0.4, field: 1.7, glass: 1.8, sub: 0.8, spit: 0, octave: 0, calm: 0.7, space: 1.8 },
  d: { name: 'deep', says: 'lower, darker and heavier', roar: 1.2, air: 0.35, field: 0.8, glass: 0.15, sub: 2, spit: 1.2, octave: -0.75, calm: 1.2, space: 0.8 },
};
