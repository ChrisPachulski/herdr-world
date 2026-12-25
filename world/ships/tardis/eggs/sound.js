// What the finds sound like, made as it is heard and played through the page's own sound at the level
// the owner has picked there (off until they turn it on). A find's sounds are functions of a voice:
//
//   sound: { open: (s) => { s.tick(); s.ring(880, { for: 1.4 }); } }
//
// Every length and at (when it begins) is in seconds, loud from 0 to 1.
import { hash } from './kit.js';

let hiss = null;

// The voice, or null where nothing is to be heard.
export function voice() {
  const sound = globalThis.window?.herdrWorld?.sound;
  if (!sound || sound.level?.() === 'off') return null;
  const tap = sound.tap?.();
  if (!tap || tap.context.state !== 'running') return null;
  return speak(tap.context, tap.master);
}

const FULL = 0.22;                                  // how loud a loud of 1 is

export function speak(context, master) {
  const now = context.currentTime + 0.005;
  // Out through an envelope: up over rise, held, and away by the end.
  const out = ({ at = 0, for: long = 0.3, loud = 0.5, rise = 0.004, fall = null, pan = 0 }) => {
    const gain = context.createGain();
    const [from, end] = [now + at, now + at + long];
    gain.gain.setValueAtTime(0.0001, from);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, loud * FULL), from + Math.min(rise, long * 0.9));
    if (fall === 'held') gain.gain.setValueAtTime(loud * FULL, Math.max(from + rise, end - Math.min(0.12, long * 0.4)));
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    if (pan && context.createStereoPanner) {
      const side = context.createStereoPanner();
      side.pan.value = pan;
      gain.connect(side).connect(master);
    } else gain.connect(master);
    return { gain, from, end };
  };
  const s = {
    // One note: its wave, pitch in Hz sliding to to, trembled by [times a second, Hz], through a band.
    tone({ wave = 'sine', pitch = 440, to = null, warble = null, band = null, q = 2, ...o } = {}) {
      const { gain, from, end } = out(o);
      const osc = context.createOscillator();
      osc.type = wave;
      osc.frequency.setValueAtTime(pitch, from);
      if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), end);
      let into = gain;
      if (band) {
        const filter = context.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = band;
        filter.Q.value = q;
        filter.connect(gain);
        into = filter;
      }
      if (warble) {
        const lfo = context.createOscillator();
        const deep = context.createGain();
        lfo.frequency.value = warble[0];
        deep.gain.value = warble[1];
        lfo.connect(deep).connect(osc.frequency);
        lfo.start(from);
        lfo.stop(end + 0.02);
      }
      osc.connect(into);
      osc.start(from);
      osc.stop(end + 0.02);
      return s;
    },
    // Air, paper, cloth, sand: noise about the pitch band, sliding to to.
    noise({ band = 1200, to = null, q = 1, type = 'bandpass', ...o } = {}) {
      if (!hiss || hiss.sampleRate !== context.sampleRate) {
        hiss = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
        const data = hiss.getChannelData(0);
        for (let i = 0; i < data.length; i += 1) data[i] = hash(i * 0.731 + (i % 977)) * 2 - 1;
      }
      const { gain, from, end } = out(o);
      const from2 = context.createBufferSource();
      from2.buffer = hiss;
      from2.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = type;
      filter.frequency.setValueAtTime(band, from);
      if (to) filter.frequency.exponentialRampToValueAtTime(Math.max(20, to), end);
      filter.Q.value = q;
      from2.connect(filter).connect(gain);
      from2.start(from, hash(from));
      from2.stop(end + 0.02);
      return s;
    },
    // Struck metal or glass: a note with the overtones of a small bell.
    ring(pitch = 880, { for: long = 1.2, loud = 0.4, at = 0, pan = 0, parts = [[1, 1], [2.01, 0.5], [2.99, 0.28], [4.2, 0.16], [5.4, 0.08]] } = {}) {
      for (const [k, share] of parts) s.tone({ pitch: pitch * k, for: long / Math.sqrt(k), loud: loud * share, at, pan, rise: 0.002 });
      return s;
    },
    // A small hard click: a latch, a key, a ratchet's tooth.
    tick({ at = 0, loud = 0.4, pitch = 2600 } = {}) {
      s.noise({ band: pitch, q: 3, for: 0.022, loud, at, rise: 0.001 });
      return s.tone({ wave: 'triangle', pitch: pitch * 0.42, to: pitch * 0.2, for: 0.03, loud: loud * 0.5, at, rise: 0.001 });
    },
    // Something set down or knocked: wood, leather, a book.
    thud({ at = 0, loud = 0.5, pitch = 120 } = {}) {
      s.tone({ pitch, to: pitch * 0.55, for: 0.14, loud, at, rise: 0.002 });
      return s.noise({ band: pitch * 6, q: 0.8, for: 0.05, loud: loud * 0.5, at, rise: 0.001 });
    },
    // Stone moved over stone, slow and low: a shudder in the floor, grit catching, and the weight coming to rest.
    stone({ at = 0, for: long = 1.6, loud = 0.5, pitch = 44, pan = 0 } = {}) {
      s.tone({ wave: 'triangle', pitch: pitch * 1.12, to: pitch, warble: [9, pitch * 0.12], for: long, loud: loud * 0.8, at, pan, rise: long * 0.18, fall: 'held' });
      s.noise({ type: 'lowpass', band: 170, to: 120, q: 0.9, for: long, loud: loud * 0.9, at, pan, rise: long * 0.2, fall: 'held' });
      for (let k = 0, t = 0.04; t < long - 0.1; k += 1) {
        const hard = 0.35 + 0.65 * hash(k * 5.3 + pitch);
        s.noise({ band: 150 + 330 * hash(k * 3.1), to: 120 + 160 * hash(k * 7.7), q: 3.5, for: 0.07 + 0.08 * hash(k), loud: loud * hard, at: at + t, pan, rise: 0.012 });
        if (hard > 0.75) s.noise({ band: 1500 + 900 * hash(k * 2.3), q: 1.4, for: 0.035, loud: loud * 0.14, at: at + t + 0.01, pan, rise: 0.004 });
        t += 0.05 + 0.09 * hash(k * 9.1);
      }
      return s.thud({ at: at + long - 0.05, loud: loud * 0.9, pitch: pitch * 1.4 });
    },
    // A page turned.
    page({ at = 0, loud = 0.35 } = {}) {
      s.noise({ band: 2400, to: 5200, q: 0.7, for: 0.22, loud, at, rise: 0.08 });
      return s.noise({ band: 1300, to: 700, q: 0.9, for: 0.1, loud: loud * 0.7, at: at + 0.2, rise: 0.005 });
    },
    // Voices murmuring, nothing that can be made out.
    murmur({ at = 0, for: long = 2.4, loud = 0.3, pitch = 170, count = 4 } = {}) {
      for (let k = 0; k < count; k += 1) {
        const p = pitch * [1, 1.26, 0.79, 1.5][k % 4] * (1 + 0.02 * k);
        for (let w = 0; w * 0.31 < long - 0.3; w += 1) {
          const vowel = [420, 660, 880, 1180, 560][(w * 3 + k * 2) % 5];
          s.tone({ wave: 'sawtooth', pitch: p * (1 + 0.06 * Math.sin(w * 2.1 + k)), band: vowel, q: 7, at: at + k * 0.09 + w * 0.31, for: 0.26, rise: 0.08, loud: loud * 0.6, pan: (k - 1.5) * 0.4 });
          s.noise({ band: vowel * 2.4, q: 4, at: at + k * 0.09 + w * 0.31 + 0.2, for: 0.08, rise: 0.02, loud: loud * 0.3, pan: (k - 1.5) * 0.4 });
        }
      }
      return s;
    },
    // Notes one after another: [pitch, start, length] and what else tone takes.
    tune(notes, o = {}) {
      for (const [pitch, at, long] of notes) s.tone({ pitch, at, for: long, ...o });
      return s;
    },
  };
  return s;
}
