// A ship's five sounds, made from its facts (facts.mjs), its voice and a take (voices.mjs).
//
// An engine's pitches are those a round duct of its nozzle's size rings at. They stand at the zeros
// of a Bessel function's slope, not at whole multiples of one pitch, and that is the reason for them:
// a stack of whole multiples that slides with speed is what a piston engine is, and a ship must not
// be heard as a car. For the same reason nothing here beats or pulses between 14 and 250 times a
// second on purpose, and what changes in a launch or a jump changes by opening, filling or
// spreading and never by a pitch that climbs as revs do.
import { ROUND, MARGIN } from '../../sound.js';
import { RATE, TAU, add, chance, clamp, drift, ease, filtered, noise, place, ratioOf, room, silence, mastered, wave } from './dsp.mjs';
import { factsOf } from './facts.mjs';
import { DRIVES, TAKES, VOICES } from './voices.mjs';

export const SECONDS = { board: 3.48, cabin: ROUND.cabin, engine: ROUND.engine, launch: 6, jump: 5 };   // a loop's, once round
export const LOUD = { cabin: -23, engine: -20, launch: -17, jump: -17, board: -19 };                      // LUFS, a kind's the same on every ship
const RINGS = [1.8412, 3.0542, 3.8317, 4.2012, 5.3314, 6.4156, 7.0156, 8.0152, 9.2824, 9.9695, 11.706].map((z) => z / 1.8412);   // a duct's pitches over its lowest
const AIR = 343;                                    // metres a second
const LIFTS = 4;                                    // seconds into a launch at which the ship leaves the deck (sorties.js WIND)

export const pitchOf = (r) => (1.8412 * AIR) / (TAU * r);   // the lowest pitch a duct of radius r carries, Hz

// Everything the makers below share about one take of one ship.
function shipOf(id, take, facts, again) {
  const style = TAKES[take];
  if (!style) throw Error(`There is no take ${take}: ${Object.keys(TAKES).join(', ')}`);
  const voice = VOICES[id];
  const drive = DRIVES[voice.drive];
  const layer = Object.fromEntries(['roar', 'air', 'field', 'glass', 'sub', 'spit'].map((name) => [name, drive[name] * style[name]]));
  const area = facts.mains.reduce((sum, { r }) => sum + r * r, 0);
  const wide = Math.max(1, ...facts.mains.map(({ x }) => Math.abs(x)));
  const engines = facts.mains.map(({ x, r }) => ({
    pitch: pitchOf(r) * 2 ** style.octave,
    share: Math.sqrt((r * r) / area),
    pan: (-0.75 * x) / Math.max(wide, facts.wide / 4),   // seen from ahead of it as from its seat, port is on the left
  }));
  const bulk = clamp(Math.log(facts.mass / 10) / Math.log(20));   // 0 the smallest craft, 1 the largest
  const pitch = engines.reduce((sum, engine) => sum + engine.pitch * engine.share ** 2, 0);
  const roll = (...words) => (again ? chance(id, take, ...words, 'again', again) : chance(id, take, ...words));
  return { id, again, take, style, voice, drive, layer, engines, bulk, pitch, facts, roll, surge: (1.9 - 1.2 * bulk) * style.calm };
}

// A tone that runs round `length` a whole number of times, drifting a little in pitch and level.
function tone(length, hz, roll, { sway = 0.6, breathe = 0.5, turns = 2 } = {}) {
  const rounds = Math.max(1, Math.round((hz * length) / RATE));
  const at = roll();
  const bend = drift(length, roll, turns);
  const swell = drift(length, roll, turns + 1);
  const out = new Float64Array(length);
  for (let i = 0; i < length; i += 1) out[i] = wave((rounds * i) / length + at + (sway / TAU) * bend[i]) * (1 - breathe * (0.5 + 0.5 * swell[i]));
  return out;
}

// The steady tones of a ship: some of the pitches its nozzles ring at, raised by octaves until they
// stand well apart, and a few alone up high (glass). Two tones closer than APART buzz at the
// difference between them, and a row of tones evenly spread buzzes at the space between them, and
// either is a motor's idle. So a tone is taken only if it stands clear of the others and no
// space it makes is near one there is already. The biggest nozzle also sounds its own pitch: ground.
// Four tones or more that all stand near whole multiples of one rate are heard as a comb at it,
// whatever the rate was meant to be. The rates are those a motor fires at, with room for how much
// slower and faster world/sound.js runs an engine.
export function combed(tones) {
  const low = tones.filter((hz) => hz < 2700);
  if (low.length < 4) return false;
  for (let rate = 100; rate < 335; rate *= 1.004) if (low.every((hz) => Math.abs(hz / rate - Math.round(hz / rate)) < 0.17)) return true;
  return false;
}

const APART = 400;                                  // Hz: world/sound.js slows an engine to 0.7, and it must still be over 250 there
export function chord({ engines, drive, roll, again = 0 }) {
  const sizes = [...new Map(engines.map((engine) => [Math.round(engine.pitch), engine])).values()].sort((a, b) => a.pitch - b.pitch);
  const taken = [sizes[0].pitch];
  const gaps = [];
  const take = (hz) => {
    const made = taken.map((other) => Math.abs(other - hz));
    if (made.some((gap) => gap < APART || gaps.some((there) => Math.abs(there / gap - 1) < 0.06)) || combed([...taken, hz])) return false;
    gaps.push(...made);
    taken.push(hz);
    return true;
  };
  const from = again % 4;                           // another try begins at another of the duct's pitches,
  const most = again < 4 ? 4 : 2;                   // and a late one takes fewer of them
  const rings = [...RINGS.slice(from), ...RINGS.slice(0, from)];
  const field = [];
  const glass = [];
  for (const { pitch } of sizes) {
    let base = pitch * 2 ** Math.round(drive.lift);
    while (base * (RINGS[1] - 1) < APART) base *= 2;
    let k = 0;
    for (const ratio of rings) if (k < 5 && field.length < most && base * ratio < 2600 && take(base * ratio)) { field.push({ hz: base * ratio, k, of: Math.round(pitch) }); k += 1; }
  }
  const high = roll('glass');
  for (let tries = 0; tries < 60 && glass.length < 3; tries += 1) {
    const { pitch } = sizes[tries % sizes.length];
    let hz = pitch * RINGS[1 + (tries % 7)] * 2 ** (3 + Math.floor(high() * 3));
    while (hz > 5200) hz /= 2;
    if (hz > 2600 && take(hz)) glass.push({ hz, k: glass.length, of: Math.round(pitch) });
  }
  return { ground: sizes[0].pitch, field, glass };
}

// What air rushing past a hull rings at: the box of the ship's own height, length and width, each
// raised by octaves to where it is heard as a colour and not a note (another try raises one of the
// three an octave more). It is this that tells two
// ships with the same drive apart when all that is heard of them is moving air.
const hullOf = ({ facts, style, again }) => [[facts.tall, 280], [facts.long, 640], [facts.wide, 1500]].map(([metres, floor], k) => {
  let hz = AIR / (2 * metres);
  while (hz < floor) hz *= 2;
  return hz * 2 ** (style.octave / 2 + (again % 4 === k + 1 ? 1 : 0));
});

// A sound with the hull's three pitches standing out of it and the rest drawn back.
function coloured(x, hull) {
  const out = x.map((v) => v * 0.22);
  hull.forEach((hz, k) => add(out, filtered(x, 'band', hz, 5, 2), { gain: 1.5 + 0.7 * k }));
  return out;
}

// The layers of a drive at full burn, `length` samples that run on into themselves, each layer a
// pair of sides. A loop plays them as they are; a launch and a jump open them a layer at a time.
function layers(ship, length) {
  const { engines, drive, layer, surge, bulk } = ship;
  const made = Object.fromEntries(Object.keys(layer).map((name) => [name, [new Float64Array(length), new Float64Array(length)]]));
  const seconds = length / RATE;
  const hull = hullOf(ship);
  engines.forEach((engine, n) => {
    const roll = ship.roll('engine', n);
    // The exhaust: noise ringing in the nozzle, surging as a slow burn does, no two nozzles together.
    const raw = noise(length, roll);
    const body = new Float64Array(length);
    RINGS.slice(0, 5).forEach((ring, k) => {
      const wander = drift(length, roll, 3);
      const middle = engine.pitch * ring;
      add(body, filtered(raw, 'band', (i) => middle * (1 + 0.05 * wander[i]), drive.narrow * (1 + 0.3 * k), 2), { gain: (Math.sqrt(drive.narrow) * 1.3) / (1 + 0.55 * k) });
    });
    const swell = drift(length, roll, Math.max(2, Math.round(surge * seconds)));
    for (let i = 0; i < length; i += 1) body[i] *= 1 + 0.35 * clamp(ship.style.calm, 0.5, 1.5) * swell[i];
    place(made.roar, coloured(body, hull), { gain: engine.share, pan: engine.pan });
  });

  // The field and the glass: each tone from every nozzle of its size, two voices to a nozzle and
  // all of them a hair apart, so they cross slowly, about once in a second or slower.
  const { ground, field, glass } = chord(ship);
  const from = (of) => engines.filter((engine) => Math.round(engine.pitch) === of);
  const sing = (into, { hz, k, of }, name, how, gain) => {
    const roll = ship.roll(name, k, of);
    for (const engine of from(of)) {
      for (const side of [-1, 1]) {
        const x = tone(length, hz + side * (0.1 + 0.3 * roll()) + 0.4 * (roll() - 0.5), roll, how);
        place(into, x, { gain: gain * engine.share, pan: clamp(engine.pan + side * (0.3 + 0.3 * roll()), -1, 1) });
      }
    }
  };
  for (const one of field) sing(made.field, one, 'field', { sway: 1.2, breathe: 0.7, turns: 3 }, 0.34 / (1 + 0.55 * one.k) * Math.min(1, (500 / one.hz) ** 0.5));
  for (const one of glass) sing(made.glass, one, 'glass', { sway: 2.5, breathe: 0.95, turns: 4 }, 0.12 / (1 + 0.2 * one.k));
  const deep = tone(length, ground, ship.roll('ground'), { sway: 1, breathe: 0.5, turns: 3 });
  for (const side of made.field) add(side, deep, { gain: 0.42 });

  // The air over it all, one side unlike the other, its pitch set by the smallest nozzle.
  const bright = clamp(engines.reduce((top, { pitch }) => Math.max(top, pitch), 0) * 9, 900, 4200);
  made.air.forEach((side, n) => {
    const roll = ship.roll('air', n);
    const wander = drift(length, roll, 4);
    const open = filtered(noise(length, roll), 'band', (i) => bright * 2 ** (0.35 * wander[i]), 0.8, 2);
    add(side, coloured(filtered(open, 'low', bright * 2.2, 0.6, 2), hull), { gain: 0.5 });
  });

  // What is felt: one tone under 60 Hz, lower the heavier the ship, swelling with the burn.
  const low = tone(length, 54 - 18 * bulk, ship.roll('sub'), { sway: 0.8, breathe: 0.6, turns: Math.max(2, Math.round((surge * seconds) / 2)) });
  for (const side of made.sub) add(side, low, { gain: 0.55 });

  // Grains thrown off the flame: soft, far apart, never in time.
  if (layer.spit > 0) {
    const roll = ship.roll('spit');
    const grains = [new Float64Array(length), new Float64Array(length)];
    for (let at = 0; at < seconds; at += 0.05 + 0.35 * roll() ** 2) {
      const long = 0.012 + 0.03 * roll();
      const much = 0.3 + roll();
      const side = roll();
      const grit = Math.round(long * RATE);
      for (let i = 0; i < grit; i += 1) {
        const v = (roll() * 2 - 1) * much * Math.sin((Math.PI * i) / grit) ** 2;
        const i0 = (Math.round(at * RATE) + i) % length;
        grains[0][i0] += v * (1 - side * 0.8);
        grains[1][i0] += v * (0.2 + side * 0.8);
      }
    }
    made.spit.forEach((side, n) => add(side, filtered(filtered(grains[n], 'band', 380 + 500 * (1 - bulk), 1.1, 2), 'low', 1800, 0.7, 2), { gain: 1.6 }));
  }
  for (const [name, sides] of Object.entries(made)) for (const side of sides) for (let i = 0; i < length; i += 1) side[i] *= layer[name];
  return made;
}

function mixed(length, sets) {
  const out = [new Float64Array(length), new Float64Array(length)];
  for (const sides of sets) sides.forEach((side, n) => add(out[n], side));
  return out;
}
const shaped = (sides, curve) => sides.map((x) => x.map((v, i) => v * curve(i / RATE)));
const plain = (sides) => sides.map((x) => filtered(x, 'high', 24));

function engine(ship) {
  const length = silence(SECONDS.engine).length;
  const dry = mixed(length, Object.values(layers(ship, length)));
  const wet = room(dry, { seconds: 1.1 * ship.style.space, size: 0.7, dark: 4200, wet: 0.22 * ship.style.space, turns: 3 });
  return wet.map((x) => filtered(x, 'high', 24, 0.707, 2));
}

// Struck metal: the pitches of a plate `size` metres across, the higher ones dying first.
const PLATE = [1, 1.59, 2.14, 2.65, 3.16, 3.65, 4.6, 5.4];
function struck(ship, name, { size, ring = 0.25, hard = 0.5, thud = 0 }) {
  const roll = ship.roll('struck', name);
  const long = Math.max(ring * 5, 0.5);
  const out = silence(long);
  const lowest = 210 / size;
  let last = -Infinity;
  PLATE.forEach((ratio, k) => {
    const hz = lowest * ratio * (1 + 0.06 * (roll() - 0.5));
    if (hz > 9000 || hz - last < 280) return;         // two closer than this would rattle against each other
    last = hz;
    const die = (ring * (0.7 + 0.6 * roll())) / ratio ** 0.8;
    const much = hard ** (k * 0.45) / (1 + 0.25 * k);
    const at = roll() * TAU;
    for (let i = 0; i < out.length; i += 1) out[i] += much * Math.sin((TAU * hz * i) / RATE + at) * Math.exp(-i / (die * RATE)) * Math.min(1, i / 40);
  });
  const knock = filtered(noise(Math.round(0.05 * RATE), roll), 'band', clamp(lowest * 5, 200, 5000), 0.8);
  add(out, knock.map((v, i) => v * Math.exp(-i / (0.006 * RATE)) * Math.min(1, i / 12)), { gain: 2.2 * hard });
  if (thud) add(out, sunk(0.5, 105, 46, 0.13), { gain: thud * 2.4 });
  return out.map((v, i) => v * ease(long, long * 0.8, i / RATE));
}
// A weight set down: one low tone falling as it dies.
function sunk(long, from, to, die) {
  const out = silence(long);
  let turn = 0;
  for (let i = 0; i < out.length; i += 1) {
    const t = i / RATE;
    turn += (to + (from - to) * Math.exp(-t / (die * 0.6))) / RATE;
    out[i] = Math.sin(TAU * turn) * Math.exp(-t / die) * Math.min(1, i / 60) * ease(long, long * 0.7, t);
  }
  return out;
}
// Air let go or a surface sliding: noise whose pitch goes `from` one place `to` another.
function rush(ship, name, long, from, to, { q = 1.2, rise = 0.2, fall = 0.5 } = {}) {
  const x = noise(Math.round(long * RATE), ship.roll('rush', name));
  const n = x.length;
  return filtered(x, 'band', (i) => from * (to / from) ** (i / n), q).map((v, i) => v * ease(0, rise, i / n) * ease(1, 1 - fall, i / n));
}
// A soft instrument tone at one of the field's pitches.
function chime(ship, name, step, die = 0.5) {
  const roll = ship.roll('chime', name);
  let hz = ship.pitch * 4 * RINGS[step];
  while (hz > 1900) hz /= 2;
  while (hz < 500) hz *= 2;
  const out = silence(die * 5);
  for (const [ratio, much] of [[1, 1], [RINGS[2], 0.25], [RINGS[4], 0.1]]) {
    const at = roll() * TAU;
    for (let i = 0; i < out.length; i += 1) out[i] += much * Math.sin((TAU * hz * ratio * i) / RATE + at) * Math.exp((-i * ratio) / (die * RATE)) * Math.min(1, i / 500);
  }
  return out.map((v, i) => v * ease(die * 5, die * 4, i / RATE));
}

// The cabin: the room's own air, the drive through the wall, and now and then something in it.
function cabin(ship) {
  const { voice, style, bulk } = ship;
  const length = silence(SECONDS.cabin).length;
  const out = [new Float64Array(length), new Float64Array(length)];
  // Air moving through the ducts, ringing a little at what a room this long and wide rings at.
  const span = 1.3 + 5.5 * voice.inside;
  const modes = [AIR / (2 * span), AIR / (1.24 * span), AIR / (2 * (1.1 + 1.6 * voice.inside))];
  out.forEach((side, n) => {
    const roll = ship.roll('duct', n);
    const raw = noise(length, roll);
    const wander = drift(length, roll, 3);
    add(side, filtered(filtered(raw, 'low', (i) => (420 + 700 * (1 - voice.inside)) * 2 ** (0.3 * wander[i]) * 2 ** style.octave, 0.6, 2), 'high', 60, 0.7, 2), { gain: 0.55 * (0.5 + 0.5 * style.air) });
    modes.forEach((hz, k) => add(side, filtered(raw, 'band', hz * 2 ** (style.octave / 2), 9, 2), { gain: 0.9 / (1 + k) }));
    add(side, filtered(raw, 'band', 3200 - 1400 * voice.inside, 0.7, 2), { gain: 0.05 * style.air });
  });
  // The drive, idling behind the wall.
  const drive = layers(ship, length);
  const near = mixed(length, [drive.roar, drive.field, drive.sub]);
  near.forEach((side, n) => add(out[n], filtered(filtered(side, 'low', 260 + 120 * (1 - bulk), 0.6, 2), 'low', 420, 0.6, 2), { gain: 0.8 * voice.life.far * (0.4 + 0.6 * style.field) }));
  // The hum of what is switched on: three quiet tones out of the drive's own.
  const roll = ship.roll('hum');
  const { ground, field } = chord(ship);
  [ground, ...field.slice(0, 2).map(({ hz }) => hz)].forEach((hz, k) => {
    place(out, tone(length, hz, roll, { sway: 0.8, breathe: 0.8, turns: 2 }), { gain: (0.05 * style.field * (1 + style.glass)) / (1 + 0.6 * k), pan: (k - 1) * 0.6 });
  });
  // What happens in it, at no set time. An event near the end goes on into the start.
  const wrap = (x, gain, pan, at) => {
    const from = Math.round(at * RATE);
    const turn = ((pan + 1) * Math.PI) / 4;
    for (let i = 0; i < x.length; i += 1) {
      out[0][(from + i) % length] += x[i] * gain * Math.cos(turn);
      out[1][(from + i) % length] += x[i] * gain * Math.sin(turn);
    }
  };
  const often = (name, much, gap, make) => {
    if (!much) return;
    const when = ship.roll('when', name);
    for (let at = gap * when(), n = 0; at < SECONDS.cabin; at += gap * (0.6 + 1.1 * when()), n += 1) wrap(make(n, when), much * (0.5 + 0.5 * when()), when() * 1.6 - 0.8, at);
  };
  often('tick', 0.05 * (voice.life.tick ?? 0), 2.3, (n, when) => filtered(struck(ship, `tick${n}`, { size: 0.16 + 0.3 * bulk, ring: 0.05, hard: 0.35 }), 'low', 1300 + 900 * when()));
  often('drip', 0.16 * (voice.life.drip ?? 0), 2.9, () => sunk(0.4, 150, 92 - 30 * bulk, 0.06));
  often('chime', 0.022 * (voice.life.chime ?? 0) * (0.4 + 0.6 * style.glass), 4.2, (n, when) => chime(ship, n, Math.floor(when() * 4), 0.45));
  const wet = room(out, { seconds: 0.35 + 1.1 * voice.inside * style.space, size: 0.18 + 0.5 * voice.inside, dark: 2600, wet: 0.16 + 0.12 * style.space, turns: 3 });
  return wet.map((x) => filtered(x, 'high', 28, 0.707, 2));
}

// The way in. Each is a few things that happen: a latch lets go, something heavy or light travels,
// and it seats. The heavier it is, the slower, lower and longer.
function board(ship) {
  const { voice, style, bulk } = ship;
  const { heavy, way } = voice;
  const out = [silence(SECONDS.board), silence(SECONDS.board)];
  const size = (0.25 + 0.75 * heavy) * 2 ** (-0.4 * style.octave);
  const slide = 0.55 + 1.1 * heavy;                 // seconds the way takes to travel
  const seat = 0.32 + slide;
  const metal = 0.6 + 0.4 * style.glass;
  const hush = 0.55 + 0.45 * style.air;
  const hit = (name, at, gain, pan, how) => place(out, struck(ship, name, how), { gain, pan, at });
  hit('latch', 0.04, 0.32 * metal, -0.3, { size: 0.12 + 0.2 * heavy, ring: 0.05 + 0.05 * heavy, hard: 0.6 });
  hit('latch2', 0.15 + 0.1 * heavy, 0.24 * metal, 0.35, { size: 0.15 + 0.24 * heavy, ring: 0.05 + 0.06 * heavy, hard: 0.55 });
  // The travel: a breath of air with it, and for metal on metal a low drag under that.
  const canopy = way === 'canopy';
  place(out, rush(ship, 'travel', slide + 0.35, canopy ? 900 : 520 - 220 * heavy, canopy ? 2100 : 300 - 80 * heavy, { q: 0.9, rise: 0.35, fall: 0.45 }), { gain: 0.55 * hush, pan: -0.25, at: 0.2 });
  place(out, rush(ship, 'travel2', slide + 0.35, canopy ? 1300 : 700 - 250 * heavy, canopy ? 2600 : 420 - 120 * heavy, { q: 1.1, rise: 0.4, fall: 0.4 }), { gain: 0.4 * hush, pan: 0.35, at: 0.24 });
  if (way === 'door' || way === 'ramp' || way === 'stair') {
    const roll = ship.roll('drag');
    const drag = filtered(noise(Math.round(slide * RATE), roll), 'band', 95 - 30 * bulk, 3);
    const swell = drift(drag.length, roll, 5);
    place(out, drag.map((v, i) => v * (1 + 0.6 * swell[i]) * Math.sin((Math.PI * i) / drag.length)), { gain: 1.6 * heavy * (0.6 + 0.4 * style.sub), at: 0.28 });
  }
  if (way === 'lift') place(out, layerTone(ship, slide + 0.4), { gain: 0.2, at: 0.2 });
  if (way === 'ladder' || way === 'stair') {        // its sections, each home after the last, closing up
    const steps = way === 'ladder' ? 4 : 3;
    for (let n = 0; n < steps; n += 1) hit(`step${n}`, 0.32 + slide * (0.3 + 0.6 * (n / steps) ** 0.8), 0.16 * metal, n % 2 ? 0.3 : -0.2, { size: 0.2 + 0.25 * heavy + 0.04 * n, ring: 0.06, hard: 0.45 });
  }
  // Home.
  hit('seat', seat, 0.5 + 0.3 * heavy, 0, { size, ring: 0.09 + 0.24 * heavy, hard: 0.42, thud: (0.25 + 0.9 * heavy) * (0.5 + 0.5 * style.sub) });
  hit('after', seat + 0.13 + 0.08 * heavy, 0.14 * metal, 0.25, { size: size * 0.45, ring: 0.06 + 0.05 * heavy, hard: 0.5 });
  if (canopy || way === 'door') place(out, rush(ship, 'seal', 0.9, 2600 - 1500 * heavy, 700 - 300 * heavy, { q: 0.7, rise: 0.06, fall: 0.85 }), { gain: 0.42 * hush, at: seat + 0.1 });
  if (style.glass >= 1) {                           // the ship knows who it is
    place(out, chime(ship, 'one', 0, 0.3), { gain: 0.045 * style.glass, pan: -0.3, at: seat + 0.42 });
    place(out, chime(ship, 'two', 2, 0.36), { gain: 0.04 * style.glass, pan: 0.3, at: seat + 0.6 });
  }
  const wet = room(out, { seconds: 0.5 + 0.8 * heavy * style.space, size: 0.3 + 0.5 * heavy, dark: 3400, wet: 0.2 + 0.12 * style.space });
  return plain(shaped(wet, (t) => ease(SECONDS.board, SECONDS.board - 0.6, t)));
}
// A lift pad's thread of light: two of the field's tones, swelling as it moves.
function layerTone(ship, long) {
  const roll = ship.roll('thread');
  const out = silence(long);
  for (const step of [0, 2]) add(out, tone(out.length, ship.pitch * 2 * RINGS[step], roll, { sway: 1, breathe: 0.3 }));
  return out.map((v, i) => v * Math.sin((Math.PI * i) / out.length) ** 1.5);
}

// The launch: four seconds in which the drive fills up layer by layer, each opening on its own,
// then it takes the ship's weight and goes. The pitch of a tone never moves.
function launch(ship) {
  const { bulk, style } = ship;
  const length = silence(SECONDS.launch).length;
  const drive = layers(ship, length);
  const slow = 0.5 * bulk;
  const go = (t) => ease(LIFTS - 0.25, LIFTS + 0.2, t);
  const away = (t) => ease(SECONDS.launch, LIFTS + 0.7, t);
  const open = (from, long) => (t) => ease(from, from + long, t);
  const curves = {
    glass: (t) => 1.1 * open(0.05, 1.6)(t) * (1 - 0.5 * go(t)),
    field: (t) => 0.85 * open(0.5 + slow, 2.6)(t) * (1 + 0.5 * go(t)),
    air: (t) => 0.5 * open(0.9 + slow, 2.8)(t) ** 1.5 * (1 + 1.4 * go(t)),
    roar: (t) => 0.55 * open(1.5 + slow, 2.6)(t) ** 1.6 * (1 + 1.7 * go(t)),
    sub: (t) => 0.7 * open(2 + slow, 2)(t) * (1 + go(t)),
    spit: (t) => 0.5 * open(1.2, 2.4)(t) * (1 + 1.5 * go(t)),
  };
  const out = mixed(length, Object.entries(drive).map(([name, sides]) => shaped(sides, (t) => curves[name](t) * away(t))));
  // A muffle that lifts off the whole of it as it fills.
  const opened = out.map((x) => filtered(x, 'low', (i) => 500 * 2 ** (5 * ease(0, LIFTS + 0.2, i / RATE)), 0.6));
  // It leaves the deck: a weight let go, and the air it pushes aside.
  place(opened, sunk(1.6, 78 - 14 * bulk, 34, 0.42), { gain: (0.7 + 0.7 * bulk) * (0.6 + 0.4 * style.sub), at: LIFTS - 0.05 });
  [-0.6, 0.6].forEach((pan, n) => place(opened, rush(ship, `wash${n}`, 2, 380 * 2 ** style.octave, 1100 - 500 * bulk, { q: 0.7, rise: 0.12, fall: 0.8 }), { gain: 0.6 * (0.5 + 0.5 * style.air), pan, at: LIFTS - 0.12 }));
  const wet = room(opened, { seconds: 1.5 * style.space, size: 1, dark: 3800, wet: 0.26 * style.space });
  return plain(shaped(wet, (t) => ease(0, 0.08, t) * ease(SECONDS.launch, SECONDS.launch - 1.2, t)));
}

// The jump: the field draws in to one close chord, there is a moment of nothing, and it comes
// apart: each tone goes its own way to where it belongs, in a very large room.
function jump(ship) {
  const { style, bulk } = ship;
  const out = [silence(SECONDS.jump), silence(SECONDS.jump)];
  const roll = ship.roll('jump');
  const GO = 1.55 + 0.25 * bulk;
  const length = out[0].length;
  const { ground, field, glass } = chord(ship);
  const homes = [ground, ...field.map(({ hz }) => hz), ...glass.map(({ hz }) => hz)].slice(0, 9);
  const heart = field[1]?.hz ?? ground * 4;
  homes.forEach((home, k) => {
    for (const side of [-1, 1]) {
      const close = heart * (1 + 0.0006 * (k - 4) + 0.0004 * side);
      const quick = 0.18 + 0.5 * roll();
      const die = (0.55 + 0.9 * roll()) * (k > 3 ? 0.7 : 1);
      const x = silence(SECONDS.jump);
      let turn = roll();
      for (let i = 0; i < length; i += 1) {
        const t = i / RATE;
        const far = t < GO ? 0 : 1 - Math.exp(-(t - GO) / quick);
        turn += (close * (home / close) ** far) / RATE;
        const draw = 0.55 * ease(0.1 + 0.05 * k, GO - 0.1, t) ** 2 * ease(GO, GO - 0.07, t);
        const burst = t < GO + 0.05 ? 0 : Math.exp(-(t - GO - 0.05) / die) * ease(GO + 0.05, GO + 0.08, t);
        x[i] = wave(turn) * (draw + burst);
      }
      place(out, x, { gain: (0.3 * (0.35 + 0.65 * style.field) * (k > 3 ? 0.4 + 0.6 * style.glass : 1)) / (1 + 0.45 * k), pan: side * (0.2 + 0.1 * k) });
    }
  });
  // The air: drawn in from both sides, then flung out.
  [-0.7, 0.7].forEach((pan, n) => {
    place(out, rush(ship, `in${n}`, GO, 260 * 2 ** style.octave, 2400 * 2 ** style.octave, { q: 0.8, rise: 0.95, fall: 0.04 }), { gain: 0.62 * (0.4 + 0.6 * style.air), pan, at: 0 });
    place(out, rush(ship, `out${n}`, SECONDS.jump - GO - 0.1, 3000 * 2 ** style.octave, 240, { q: 0.6, rise: 0.015, fall: 0.97 }), { gain: 0.95 * (0.4 + 0.6 * style.air), pan: -pan, at: GO + 0.05 });
  });
  place(out, sunk(2.2, 92 - 20 * bulk, 30, 0.55), { gain: (0.8 + 0.6 * bulk) * (0.6 + 0.4 * style.sub), at: GO + 0.05 });
  const wet = room(out, { seconds: 2.4 * Math.min(1.5, style.space), size: 1.4, dark: 4600, wet: 0.34 });
  return plain(shaped(wet, (t) => ease(0, 0.05, t) * ease(SECONDS.jump, SECONDS.jump - 1.3, t)));
}

const MAKERS = { board, cabin, engine, launch, jump };

// One take of one of a ship's sounds, as the file is to hold it: [left, right] at RATE. A sound
// that runs on has MARGIN of itself before and after, as world/sound.js plays it. `again` counts
// the tries: the same take with its chances thrown anew (make.mjs, when a screen turns one away).
export function makeSound(id, kind, take = 'a', { facts = factsOf(id), again = 0 } = {}) {
  if (!MAKERS[kind]) throw Error(`There is no kind of sound ${kind}: ${Object.keys(MAKERS).join(', ')}`);
  const made = mastered(MAKERS[kind](shipOf(id, take, facts, again)), LOUD[kind]);
  if (!ROUND[kind]) return made;
  const spare = Math.round(MARGIN * RATE);
  return made.map((x) => Float64Array.from({ length: x.length + 2 * spare }, (_, i) => x[(i - spare + x.length) % x.length]));
}
