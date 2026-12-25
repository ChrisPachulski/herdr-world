// What each ship sounds like. A ship may have up to five sounds of its own, in world/ships/<id>/sound/;
// SOUNDS below names the ones there are, and a ship or kind not named there is silent:
//
//   cabin    heard all round while the owner is aboard; runs on without a seam
//   engine   heard from the ship itself while it flies, and faintly beside it on its berth; runs on too
//   launch   as it winds up and lifts off, or fades from its berth
//   jump     as it leaves for another system, or comes out at the other end
//   board    the way in and out: a ramp, a canopy, a lift, a pair of doors
//
// Nothing here moves or decides anything. Each frame hangar.js hands over what is so now (where
// the eye is, what the ships are doing, which ship the owner is aboard) and this file works out
// what is to be heard (hear, cues: plain functions, tested in sound.test.mjs) and plays it.
//
// A browser keeps a page silent until the owner has clicked or pressed a key, so the sound is
// made at the first of those. Off, nothing is fetched and no sound is made at all. The level is
// kept in this browser; it is picked in Systems (hud.js), and M turns it off and back on. It is off
// until the owner turns it on.

export const LEVELS = ['off', 'quiet', 'full'];
export const DEFAULT = 'off';
export const KINDS = ['cabin', 'engine', 'launch', 'jump', 'board'];

// The sounds there are, ship by ship: each one heard by the owner against its film or show and kept.
// The engines were made with ElevenLabs, each picked against its ship's film or show where the
// library has one, and otherwise against what the ship is; the TARDIS's wheeze is made by
// ~/herdr-ships/ship-sounds-2/tardis-own/wheeze2.py from nothing but numbers. Seventeen are the even take of
// world/ships/synth (make.mjs), made from the ship's own measures: the Tug's cabin, launch and jump, the
// cabin, launch, jump and way in of the Twinhull and of the Wasp, the Mule's and the Trident's launch, the
// Lancer's cabin, the Halo's way in, and the Spindle's cabin and way in. The owner took those as made.
// Filled in as each sound is made and kept; a ship's engine always is (the TARDIS fades instead of flying,
// so its launch is heard both ways and it has no engine).
export const SOUNDS = {
  kestrel: ['cabin', 'engine', 'launch', 'jump', 'board'],
  mule: ['cabin', 'engine', 'launch', 'jump', 'board'],
  lancer: ['cabin', 'engine', 'launch', 'jump', 'board'],
  halo: ['cabin', 'engine', 'launch', 'jump', 'board'],
  twinhull: ['cabin', 'engine', 'launch', 'jump', 'board'],
  anvil: ['cabin', 'engine', 'launch', 'jump', 'board'],
  tug: ['cabin', 'engine', 'launch', 'jump', 'board'],
  manta: ['cabin', 'engine', 'launch', 'jump', 'board'],
  spindle: ['cabin', 'engine', 'launch', 'jump', 'board'],
  heron: ['cabin', 'engine', 'launch', 'jump', 'board'],
  wasp: ['cabin', 'engine', 'launch', 'jump', 'board'],
  trident: ['cabin', 'engine', 'launch', 'jump', 'board'],
  rocinante: ['cabin', 'engine', 'launch', 'jump', 'board'],
  slave1: ['cabin', 'engine', 'jump', 'board'],
  ebonhawk: ['cabin', 'engine', 'launch', 'jump', 'board'],
  falcon: ['engine', 'jump', 'board'],
  enterprise: ['engine', 'launch', 'jump', 'board'],
  arwing: ['engine', 'launch', 'jump', 'board'],
  milano: ['cabin', 'engine', 'launch', 'jump', 'board'],
  naboo: ['cabin', 'engine', 'launch', 'jump', 'board'],
  dodgers: ['engine', 'launch', 'jump', 'board'],
  hailmary: ['engine', 'launch', 'jump', 'board'],
  ranger: ['cabin', 'engine', 'launch', 'jump', 'board'],
  endurance: ['cabin', 'engine', 'launch', 'board'],
  invisiblejet: ['cabin', 'engine', 'launch', 'jump', 'board'],
  tardis: ['launch', 'jump', 'board'],
  irongiant: ['cabin', 'engine', 'launch', 'jump', 'board'],
  serenity: ['engine', 'board'],
  tie: ['cabin', 'engine', 'launch'],
  planetexpress: ['cabin', 'engine', 'launch', 'jump', 'board'],
  razorcrest: ['engine', 'launch', 'jump', 'board'],
  bebop: ['cabin', 'engine', 'launch', 'jump', 'board'],
};
export const has = (id, kind, sounds = SOUNDS) => sounds[id]?.includes(kind) ?? false;
const LOUD = { off: 0, quiet: 0.7, full: 1.6 };
const KEPT = 'herdr-world-sound';

// The two sounds that run on. The file holds the sound once round, with MARGIN more of it before
// and after, so wherever an mp3 decoder puts the first sample, the stretch played joins up.
export const ROUND = { cabin: 9, engine: 5.25 };
export const MARGIN = 0.15;

export const NEAR = 16;                             // metres from a docked ship's hull at which its engine is first heard
const FULL = 14;                                    // metres within which a flying ship is at its loudest
const clamp = (v) => Math.min(1, Math.max(0, v));

export function levelFrom(saved, search) {
  const asked = new URLSearchParams(search ?? '').get('sound');
  if (LEVELS.includes(asked)) return asked;
  return LEVELS.includes(saved) ? saved : DEFAULT;
}

// How loud a ship at `at` is from `eye`, and on which side: -1 left to 1 right. `right` is the
// way the eye's right hand points.
export function placed(at, eye, right) {
  const d = [at.x - eye.x, at.y - eye.y, at.z - eye.z];
  const far = Math.hypot(...d);
  const side = far > 0.01 ? (d[0] * right.x + d[1] * right.y + d[2] * right.z) / far : 0;
  return { gain: (FULL / Math.max(FULL, far)) ** 0.6, pan: 0.8 * Math.min(1, Math.max(-1, side)) };
}

// A ship's engine in each part of a flight: how loud, and how fast it runs, at `t` seconds in.
export function engineOf(state, t = 0) {
  if (state === 'winding') return { gain: 0.6 * clamp(t / 4), rate: 0.75 + 0.2 * clamp(t / 4) };
  if (state === 'lifting') return { gain: 0.6 + 0.3 * clamp(t / 1.5), rate: 0.95 + 0.1 * clamp(t / 1.5) };
  if (state === 'outbound') return { gain: 0.9, rate: 1.05 };
  if (state === 'charging') return { gain: 0.9, rate: 1.05 + 0.3 * clamp(t / 2.4) };
  if (state === 'inbound') return { gain: 0.8, rate: 1 };
  if (state === 'landing') return { gain: 0.7 * (1 - 0.7 * clamp(t / 6)), rate: 1 - 0.25 * clamp(t / 6) };
  return { gain: 0, rate: 1 };
}

// What runs on now: { cabin, engine }, each null or { id, gain, rate, pan, muffled }.
//   now.aboard   { id, key, outside } the ship the owner is in, `outside` while it is watched from without
//   now.orbit    true while that ship is out in another system
//   now.flights  ships off their berths: [{ key, id, state, t, at, fades }]
//   now.beside   { id, at, off } the docked ship nearest the owner on the deck, `off` metres from its hull
//   now.reading  true while a session window is open: everything drops back so it can be read
export function hear(now, sounds = SOUNDS) {
  const back = now.reading ? 0.35 : 1;
  const aboard = now.aboard;
  const cabin = aboard && !aboard.outside && has(aboard.id, 'cabin', sounds) ? { id: aboard.id, gain: 0.35 * back, rate: 1, pan: 0, muffled: false } : null;
  let engine = null;
  for (const ship of now.flights ?? []) {
    if (ship.fades) continue;                       // a ship that fades away has no engine to hear: its launch is the whole of it
    if (!has(ship.id, 'engine', sounds)) continue;
    const { gain, rate } = engineOf(ship.state, ship.t);
    if (!gain) continue;
    const own = aboard?.key === ship.key && !aboard.outside;   // felt through the hull, not heard from across the hall
    const from = own ? { gain: 0.6, pan: 0 } : placed(ship.at, now.eye, now.right);
    const heard = { id: ship.id, gain: gain * from.gain * back, rate, pan: from.pan, muffled: own };
    if (!engine || heard.gain > engine.gain) engine = heard;
  }
  if (!engine && now.orbit && aboard && has(aboard.id, 'engine', sounds)) engine = { id: aboard.id, gain: (aboard.outside ? 0.35 : 0.16) * back, rate: 0.9, pan: 0, muffled: !aboard.outside };
  if (!engine && !aboard && now.beside && now.beside.off < NEAR && has(now.beside.id, 'engine', sounds)) {
    const k = 1 - now.beside.off / NEAR;
    engine = { id: now.beside.id, gain: 0.2 * k * k * back, rate: 0.7, pan: placed(now.beside.at, now.eye, now.right).pan, muffled: true };
  }
  return { cabin, engine };
}

// What is heard once, on going from `was` to `now`: [{ id, kind, gain, at }]. `at` is where it
// comes from, or null for all round. `now.leaving` is the jump or the vortex the owner is in.
export function cues(was, now, sounds = SOUNDS) {
  const out = [];
  const before = was?.aboard ?? null;
  const after = now.aboard ?? null;
  if (after && before?.key !== after.key) out.push({ id: after.id, kind: 'board', gain: 0.7, at: null });
  if (before && !after) out.push({ id: before.id, kind: 'board', gain: 0.5, at: null });
  const knew = new Map((was?.flights ?? []).map((ship) => [ship.key, ship.state]));
  for (const ship of now.flights ?? []) {
    const state = knew.get(ship.key);
    if (state === ship.state) continue;
    if (ship.state === 'winding') out.push({ id: ship.id, kind: 'launch', gain: 0.9, at: ship.at });
    else if (ship.state === 'arriving') out.push({ id: ship.id, kind: ship.fades ? 'launch' : 'jump', gain: 0.6, at: ship.fades ? ship.at : null });
    else if (ship.state === 'jumping') out.push({ id: ship.id, kind: 'jump', gain: 0.9, at: null });
  }
  // In a flight seen from aboard the jump is the voyage's own; the ship's, in the hall, was the same one.
  if (now.leaving && !was?.leaving && after && !out.some((cue) => cue.kind === 'jump')) out.push({ id: after.id, kind: 'jump', gain: 0.8, at: null });
  return out.filter((cue) => has(cue.id, cue.kind, sounds));
}

// The owner in a room's water, as cabin.js tells it each frame: `now` is its drive.water, or null out of
// any ship, and `tick` goes up with each telling, so nothing told once is heard twice.
export const wet = { now: null, tick: 0 };

// What the water does to the ear: `shut` the highest pitch, in Hz, that comes through it, `lap` how
// loud it laps beside one, `hum` the deep under it and `wash` one's own way through it.
export function soaked(told) {
  if (!told) return { shut: 20000, lap: 0, hum: 0, wash: 0 };
  const pace = Math.hypot(told.vx, told.vy, told.vz);
  const within = told.how === 'wade' || told.how === 'swim';
  return {
    shut: told.under ? 420 : 20000,
    lap: told.under ? 0 : 0.10 * (told.near ?? 0) ** 1.5,
    hum: told.under ? 0.30 : 0,
    wash: within ? (told.under ? 0.26 : 0.10) * Math.min(1, pace / 2.7) : 0,
  };
}

// The water's own sounds, made from noise and a few falling and rising tones: nothing is fetched. What
// one hears of the ship goes through `sea`, which closes over it; one's own splash, bubbles, breath and
// heart do not.
function createWaterSound(context, { sea, master }, dry) {
  const long = context.sampleRate * 3;
  const noise = context.createBuffer(1, long, context.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < long; i += 1) data[i] = Math.random() * 2 - 1;
  const running = (type, pitch, q, to) => {
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const shape = context.createBiquadFilter();
    shape.type = type;
    shape.frequency.value = pitch;
    shape.Q.value = q;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(shape).connect(gain).connect(to);
    source.start(0, Math.random() * 2);
    return { gain, shape };
  };
  const lap = running('bandpass', 520, 0.8, master);
  const slow = context.createOscillator();
  const sways = context.createGain();
  slow.frequency.value = 0.31;
  sways.gain.value = 220;
  slow.connect(sways).connect(lap.shape.frequency);
  slow.start();
  const hum = running('lowpass', 150, 0.6, dry);
  const wash = running('bandpass', 380, 0.7, dry);
  function burst({ type = 'bandpass', from, to = from, q = 0.8, gain, rise = 0.006, fall, wait = 0 }) {
    const at = context.currentTime + wait;
    const source = context.createBufferSource();
    source.buffer = noise;
    const shape = context.createBiquadFilter();
    shape.type = type;
    shape.Q.value = q;
    shape.frequency.setValueAtTime(from, at);
    shape.frequency.exponentialRampToValueAtTime(to, at + rise + fall);
    const loud = context.createGain();
    loud.gain.setValueAtTime(0.0001, at);
    loud.gain.exponentialRampToValueAtTime(gain, at + rise);
    loud.gain.exponentialRampToValueAtTime(0.0001, at + rise + fall);
    source.connect(shape).connect(loud).connect(dry);
    source.start(at, Math.random() * 1.5, rise + fall + 0.05);
    source.onended = () => loud.disconnect();
  }
  function tone({ from, to = from, gain, rise = 0.004, fall, wait = 0 }) {
    const at = context.currentTime + wait;
    const source = context.createOscillator();
    source.frequency.setValueAtTime(from, at);
    source.frequency.exponentialRampToValueAtTime(to, at + rise + fall);
    const loud = context.createGain();
    loud.gain.setValueAtTime(0.0001, at);
    loud.gain.exponentialRampToValueAtTime(gain, at + rise);
    loud.gain.exponentialRampToValueAtTime(0.0001, at + rise + fall);
    source.connect(loud).connect(dry);
    source.start(at);
    source.stop(at + rise + fall + 0.03);
    source.onended = () => loud.disconnect();
  }
  const bubbles = (count, over, gain = 0.05) => {
    for (let k = 0; k < count; k += 1) {
      const pitch = 260 + 620 * Math.random() ** 1.6;
      tone({ from: pitch, to: pitch * (1.5 + 0.6 * Math.random()), gain: gain * (0.4 + 0.6 * Math.random()), fall: 0.05 + 0.07 * Math.random(), wait: over * Math.random() ** 1.5 });
    }
  };
  const drips = (count, over) => {
    for (let k = 0; k < count; k += 1) tone({ from: 900 + 900 * Math.random(), to: 1500 + 1200 * Math.random(), gain: 0.035, fall: 0.05, wait: 0.1 + over * Math.random() });
  };
  const PLAY = {
    splash({ speed = 3, dive }) {
      const v = Math.min(1, speed / 8) * (dive ? 0.7 : 1);
      burst({ type: 'lowpass', from: 1500, to: 240, gain: 0.20 + 0.75 * v, fall: 0.55 });
      burst({ from: 3600, to: 1500, q: 0.5, gain: 0.08 + 0.38 * v, rise: 0.02, fall: 1.0 });
      tone({ from: 110, to: 46, gain: 0.5 * v + 0.01, fall: 0.3 });
      bubbles(Math.round(8 + 22 * v), 1.1);
      drips(Math.round(4 + 8 * v), 1.4);
    },
    in() { burst({ from: 900, to: 180, gain: 0.32, rise: 0.03, fall: 0.5 }); bubbles(10, 0.7); },
    out() { burst({ from: 1300, to: 3200, q: 0.6, gain: 0.24, rise: 0.03, fall: 0.5 }); drips(9, 1.5); },
    stroke(event, told) {
      if (told.under) { burst({ type: 'lowpass', from: 260, to: 480, gain: 0.26, rise: 0.16, fall: 0.5 }); bubbles(3, 0.4, 0.03); }
      else { burst({ from: 700, to: 1500, gain: 0.16, rise: 0.08, fall: 0.4 }); drips(3, 0.5); }
    },
    puff() { bubbles(9, 0.55, 0.07); },
    wade() { burst({ from: 800, to: 420, gain: 0.14, rise: 0.03, fall: 0.35 }); },
    climb() { burst({ from: 1500, to: 700, q: 0.6, gain: 0.24, rise: 0.05, fall: 0.8 }); drips(16, 2.4); },
    breath() { burst({ from: 900, to: 1700, q: 1.6, gain: 0.16, rise: 0.22, fall: 0.22, wait: 0.12 }); },
    gasp() {
      burst({ from: 760, to: 1900, q: 1.5, gain: 0.46, rise: 0.34, fall: 0.16, wait: 0.06 });
      burst({ from: 1100, to: 520, q: 1.1, gain: 0.18, rise: 0.10, fall: 0.6, wait: 0.75 });
      burst({ from: 820, to: 1700, q: 1.5, gain: 0.26, rise: 0.36, fall: 0.18, wait: 1.55 });
    },
    beat({ loud = 0.5 }) {
      tone({ from: 62, to: 40, gain: 0.30 + 0.45 * loud, rise: 0.012, fall: 0.16 });
      tone({ from: 54, to: 36, gain: 0.20 + 0.30 * loud, rise: 0.012, fall: 0.15, wait: 0.24 });
    },
  };
  let heard = -1;
  return () => {
    const { shut, ...levels } = soaked(wet.now);
    const at = context.currentTime;
    sea.frequency.setTargetAtTime(shut, at, shut < 1000 ? 0.045 : 0.09);
    for (const [voice, level] of [[lap, levels.lap], [hum, levels.hum], [wash, levels.wash]]) voice.gain.gain.setTargetAtTime(level, at, 0.12);
    if (!wet.now || wet.tick === heard) return;
    heard = wet.tick;
    for (const event of wet.now.events) PLAY[event.kind]?.(event, wet.now);
  };
}

const SINCE = 3;                                    // seconds in which a ship's jump is not played twice: the hall's, then the voyage's

export function createSound() {
  let kept = null;
  try { kept = localStorage.getItem(KEPT); } catch { /* This visit only. */ }
  let level = levelFrom(kept, globalThis.location?.search);
  let lastOn = level === 'off' ? 'quiet' : level;   // what M turns back on to
  let context = null;
  let master = null;
  let dry = null;                                   // what is heard inside one's own head, past the water
  let bathe = null;                                 // the water's own sounds, made the first time there is any about
  let was = null;
  const files = new Map();                          // 'falcon/engine' -> a promise of its samples, or of null
  const running = { cabin: null, engine: null };
  const jumped = new Map();                         // ship -> when its jump was last played

  function wake() {
    if (level === 'off') return;
    if (!context) {
      const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!Context) return;
      context = new Context({ latencyHint: 'playback' });
      master = context.createGain();
      master.gain.value = LOUD[level];
      const limit = context.createDynamicsCompressor();   // a launch over an engine over a cabin never clips
      limit.threshold.value = -8;
      limit.ratio.value = 12;
      const sea = context.createBiquadFilter();      // closes over the ship's sounds under the water
      sea.type = 'lowpass';
      sea.frequency.value = 20000;
      master.connect(sea).connect(limit).connect(context.destination);
      dry = context.createGain();
      dry.gain.value = LOUD[level] * 0.7;
      dry.connect(limit);
      bathe = { sea, master, step: null };
    }
    if (context.state === 'suspended' && !document.hidden) context.resume().catch(() => {});
  }
  for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, wake, { capture: true, passive: true });
  // A page out of sight draws no frames, so nothing would follow what its ships do: it is silent.
  document.addEventListener('visibilitychange', () => {
    if (!context) return;
    if (document.hidden) context.suspend().catch(() => {});
    else if (level !== 'off') context.resume().catch(() => {});
  });

  function samples(id, kind) {
    const name = `${id}/${kind}`;
    if (!has(id, kind)) return Promise.resolve(null);
    if (!files.has(name)) {
      files.set(name, fetch(new URL(`./ships/${id}/sound/${kind}.mp3`, import.meta.url))
        .then((answer) => (answer.ok ? answer.arrayBuffer() : Promise.reject(Error(String(answer.status)))))
        .then((bytes) => context.decodeAudioData(bytes))
        .catch((error) => {
          console.warn(`The sound ${name} could not be played.`, error);
          return null;
        }));
    }
    return files.get(name);
  }

  // A voice: its samples, through its own muffling, side and loudness.
  function voice(buffer, { loop = null } = {}) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    if (loop) {
      source.loop = true;
      source.loopStart = MARGIN;
      source.loopEnd = MARGIN + loop;
    }
    const muffle = context.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = 18000;
    const pan = context.createStereoPanner();
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(muffle).connect(pan).connect(gain).connect(master);
    source.onended = () => gain.disconnect();
    return { source, muffle, pan, gain };
  }

  function play({ id, kind, gain, at }, now) {
    if (kind === 'jump') {
      if (context.currentTime - (jumped.get(id) ?? -Infinity) < SINCE) return;
      jumped.set(id, context.currentTime);
    }
    const asked = context.currentTime;
    samples(id, kind).then((buffer) => {
      if (!buffer || level === 'off' || context.currentTime - asked > 1) return;   // too late to belong to what is seen
      const from = at ? placed(at, now.eye, now.right) : { gain: 1, pan: 0 };
      const made = voice(buffer);
      made.pan.pan.value = from.pan;
      made.gain.gain.value = gain * from.gain;
      made.source.start();
    });
  }

  function stop(slot, seconds) {
    const made = running[slot];
    running[slot] = null;
    if (!made?.gain) return;
    made.gain.gain.setTargetAtTime(0, context.currentTime, seconds / 3);
    made.source.stop(context.currentTime + seconds * 2);
  }

  function run(slot, wanted) {
    const current = running[slot];
    if (current && current.id !== wanted?.id) stop(slot, 0.6);
    if (!wanted) return;
    if (!running[slot]) {
      const mine = { id: wanted.id };
      running[slot] = mine;
      samples(wanted.id, slot).then((buffer) => {
        if (!buffer || running[slot] !== mine) return;
        Object.assign(mine, voice(buffer, { loop: ROUND[slot] }));
        mine.source.start(0, MARGIN);
      });
      return;
    }
    if (!running[slot].gain) return;
    const { source, muffle, pan, gain } = running[slot];
    const at = context.currentTime;
    gain.gain.setTargetAtTime(wanted.gain, at, 0.25);
    pan.pan.setTargetAtTime(wanted.pan, at, 0.1);
    source.playbackRate.setTargetAtTime(wanted.rate, at, 0.2);
    muffle.frequency.setTargetAtTime(wanted.muffled ? 420 : 18000, at, 0.15);
  }

  return {
    level: () => level,
    // Pick a level: it is heard at once and kept in this browser.
    choose(next) {
      if (!LEVELS.includes(next)) return;
      level = next;
      if (next !== 'off') lastOn = next;
      try { localStorage.setItem(KEPT, next); } catch { /* This visit only. */ }
      if (next === 'off') {
        for (const slot of Object.keys(running)) if (context) stop(slot, 0.2);
        context?.suspend().catch(() => {});
        return;
      }
      wake();
      context?.resume().catch(() => {});
      master?.gain.setTargetAtTime(LOUD[next], context.currentTime, 0.05);
      dry?.gain.setTargetAtTime(LOUD[next] * 0.7, context.currentTime, 0.05);
    },
    // M: off, or back to the level it was last on (quiet the first time).
    toggle() {
      this.choose(level === 'off' ? lastOn : 'off');
      return level;
    },
    // Each frame: what is so now (see hear and cues).
    tick(now) {
      if (level === 'off' || !context || context.state !== 'running') {
        was = now;                                  // what happened in silence is not played afterwards
        return;
      }
      for (const cue of cues(was, now)) play(cue, now);
      if (now.aboard && was?.aboard?.key !== now.aboard.key) for (const kind of KINDS) if (has(now.aboard.id, kind)) samples(now.aboard.id, kind);   // ready before they are wanted
      const { cabin, engine } = hear(now);
      run('cabin', cabin);
      run('engine', engine);
      if (wet.now || bathe.step) {
        bathe.step ??= createWaterSound(context, bathe, dry);
        bathe.step();
      }
      was = now;
    },
    // For the checks: what is playing, and the point everything passes through.
    playing: () => ({ level, state: context?.state ?? 'none', cabin: running.cabin?.id ?? null, engine: running.engine?.id ?? null, files: [...files.keys()] }),
    tap: () => (context ? { context, master } : null),
  };
}
