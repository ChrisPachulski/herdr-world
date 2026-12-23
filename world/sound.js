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

const SINCE = 3;                                    // seconds in which a ship's jump is not played twice: the hall's, then the voyage's

export function createSound() {
  let kept = null;
  try { kept = localStorage.getItem(KEPT); } catch { /* This visit only. */ }
  let level = levelFrom(kept, globalThis.location?.search);
  let lastOn = level === 'off' ? 'quiet' : level;   // what M turns back on to
  let context = null;
  let master = null;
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
      master.connect(limit).connect(context.destination);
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
      was = now;
    },
    // For the checks: what is playing, and the point everything passes through.
    playing: () => ({ level, state: context?.state ?? 'none', cabin: running.cabin?.id ?? null, engine: running.engine?.id ?? null, files: [...files.keys()] }),
    tap: () => (context ? { context, master } : null),
  };
}
