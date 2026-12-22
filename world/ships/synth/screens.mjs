// The checks a sound passes before the owner is asked to hear it. They can only turn away what is
// plainly wrong; whether a sound is any good is for the owner's ear. Each takes a sound as the
// file gives it, [left, right] at RATE, and says what it measured and whether that will do.
import { ROUND, MARGIN, engineOf } from '../../sound.js';
import { RATE, clamp, decibels, filtered, level, loudness, mono, peakOf, spectrum } from './dsp.mjs';
import { LOUD } from './sounds.mjs';

export const LIMITS = {
  step: 3,                                          // a seam's jump, over the largest usual jump nearby
  swell: 1.5,                                       // dB the level may change across a seam
  apart: -10,                                       // dB: how unlike its other end the spare sound may be
  loud: 0.5,                                        // LUFS either side of a kind's loudness, so no two are 1 apart
  alike: 5,                                         // two engines nearer than this are too alike: one engine's two halves are up to 2 apart, today's nearest two ships 5.5
  car: 0.35,                                        // over this a sound is a car
};

// ---- the seam of a sound that runs on ----
// world/sound.js plays from MARGIN to MARGIN + the round and starts again. A decoder may put the
// first sample some way off, so the join is tried at every place it can fall to within the margin.
export function seam(sides, kind) {
  const round = Math.round(ROUND[kind] * RATE);
  const margin = Math.round(MARGIN * RATE);
  const long = sides[0].length;
  if (long < round + 2 * margin - 1) return { ok: false, why: `${(long / RATE).toFixed(2)} s is too short`, step: Infinity, swell: Infinity, apart: 0 };
  let step = 0;
  let swell = 0;
  const reach = Math.round(0.03 * RATE);
  for (const x of sides) {
    for (let start = reach; start + round + reach <= long && start <= 2 * margin - reach; start += Math.round(0.005 * RATE)) {
      const end = start + round;
      // As it is played: ... end - 2, end - 1, start, start + 1 ... and the same for the bend there.
      const jump = Math.abs(x[start] - x[end - 1]);
      const bend = Math.max(Math.abs(x[start] - 2 * x[end - 1] + x[end - 2]), Math.abs(x[start + 1] - 2 * x[start] + x[end - 1]));
      let usual = 1e-5;
      let bent = 1e-5;
      for (let i = 2; i < reach; i += 1) {
        for (const at of [start + i, end - i]) {
          usual = Math.max(usual, Math.abs(x[at] - x[at - 1]));
          bent = Math.max(bent, Math.abs(x[at] - 2 * x[at - 1] + x[at - 2]));
        }
      }
      step = Math.max(step, jump / usual, bend / bent);
    }
    // The level a tenth of a second before the join and after it.
    const near = Math.round(0.1 * RATE);
    swell = Math.max(swell, Math.abs(decibels(level(x, margin, margin + near) + 1e-6) - decibels(level(x, margin + round - near, margin + round) + 1e-6)) - usualSwell(x, near));
  }
  // The spare sound at either end against the stretch a round away that it stands in for.
  let same = 0;
  let off = 0;
  for (const x of sides) {
    for (let i = Math.round(0.02 * RATE); i < Math.min(2 * margin, long - round) - Math.round(0.02 * RATE); i += 1) {
      same += x[i] ** 2 + x[i + round] ** 2;
      off += (x[i] - x[i + round]) ** 2;
    }
  }
  const apart = 10 * Math.log10((off + 1e-12) / (same + 1e-9));
  const ok = step <= LIMITS.step && swell <= LIMITS.swell && apart <= LIMITS.apart;
  return { ok, step, swell: Math.max(0, swell), apart };
}
// How much a sound's level changes anyway from one tenth of a second to the next: all but its largest changes.
function usualSwell(x, near) {
  const steps = [];
  for (let at = near; at + 2 * near <= x.length; at += near) steps.push(Math.abs(decibels(level(x, at, at + near) + 1e-6) - decibels(level(x, at + near, at + 2 * near) + 1e-6)));
  return steps.sort((a, b) => a - b)[Math.floor(steps.length * 0.9)] ?? 0;
}

// ---- how loud ----
export function loud(sides, kind) {
  const lufs = loudness(sides);
  const peak = peakOf(sides);
  return { ok: Math.abs(lufs - HEARD[kind]) <= LIMITS.loud && peak <= 1, lufs, peak };
}
// What a file made for LOUD measures once it is an mp3: the encoder turns every sound down by this much.
const ENCODED = -0.43;
export const HEARD = Object.fromEntries(Object.entries(LOUD).map(([kind, lufs]) => [kind, lufs + ENCODED]));
// The bytes a sound of each kind takes on the original ships today; a new one may take no more.
export const WEIGHT = { board: 56841, cabin: 150046, engine: 89860, launch: 96965, jump: 81083 };
// Across many: the most any two of one kind differ by.
export const spread = (many) => (many.length ? Math.max(...many) - Math.min(...many) : 0);

// ---- how unlike two engines are ----
// Two things are kept of an engine: how strong each of 48 bands of pitch is, averaged over it, and
// how much each of ten broad bands comes and goes. How loud it is does not count.
const BANDS = Array.from({ length: 49 }, (_, i) => 40 * 2 ** (i / 6));
export function likeness(sides) {
  const x = mono(sides);
  const size = 8192;
  const sum = new Float64Array(48);
  const frames = [];
  for (let at = 0; at + size <= x.length; at += size / 2) {
    const s = spectrum(x, at, size);
    const bands = BANDS.slice(0, 48).map((low, n) => {
      const from = (low * size) / RATE;
      const to = (BANDS[n + 1] * size) / RATE;
      let power = 0;
      for (let i = Math.floor(from); i <= Math.floor(to); i += 1) power += (s[i] ?? 0) ** 2 * Math.max(0, Math.min(i + 1, to) - Math.max(i, from));
      return power;
    });
    bands.forEach((power, n) => { sum[n] += power; });
    frames.push(bands);
  }
  const whole = sum.reduce((total, power) => total + power, 0) + 1e-20;
  const tone = Array.from(sum, (power) => 10 * Math.log10(power / whole + 1e-6));   // nothing under -60 dB counts
  const sway = [];
  for (let n = 0; n < 48; n += 5) {
    const row = frames.map((bands) => 10 * Math.log10(bands.slice(n, n + 5).reduce((total, power) => total + power, 0) / whole + 1e-6));
    const middle = row.reduce((total, v) => total + v, 0) / row.length;
    sway.push(Math.sqrt(row.reduce((total, v) => total + (v - middle) ** 2, 0) / row.length));
  }
  return { tone, sway };
}
const apartOf = (a, b) => Math.sqrt(a.reduce((sum, v, i) => sum + (v - b[i]) ** 2, 0) / a.length);
// In dB: 0 for one sound twice, under 1 for one encoded twice, 5 and up for two ships.
export function unlike(a, b) {
  return Math.hypot(apartOf(a.tone, b.tone), apartOf(a.sway, b.sway));
}
// Every pair of { name: likeness }, the nearest first.
export function pairs(engines) {
  const names = Object.keys(engines);
  const out = [];
  names.forEach((one, n) => { for (const other of names.slice(n + 1)) out.push({ one, other, unlike: unlike(engines[one], engines[other]) }); });
  return out.sort((a, b) => a.unlike - b.unlike);
}

// ---- is it a car ----
// A piston engine fires so many times a second. Each firing is a thump, so its sound is a comb,
// tones at every whole multiple of the firing rate, or noise let out in puffs at that rate; and
// the whole comb slides as it speeds up. Both are looked for, at every rate from 16 to 250 a second,
// a tenth of a second at a time; what counts is one rate that holds or slides smoothly from each
// moment to the next. 0 is nothing of the kind, 1 a car.
const RATES = Array.from({ length: 96 }, (_, i) => 16 * 2 ** (i / 24));   // 16 to 249 a second
const HOP = Math.round(0.05 * RATE);

// How far the teeth of a comb at each rate stand over the gaps between them, in dB.
function comb(x, at, size) {
  const s = spectrum(x, at, size);
  const step = RATE / size;
  const from = Math.round(35 / step);
  const to = Math.round(2600 / step);
  const db = Array.from({ length: to + 1 }, (_, i) => 20 * Math.log10(s[i] + 1e-7));
  // Flattened, so a sound's own colour is no comb: each pitch against the middle of its surroundings.
  const wide = Math.round(170 / step);
  const flat = new Float64Array(to + 1);
  let sum = 0;
  let count = 0;
  for (let i = from; i < Math.min(from + wide, to); i += 1) { sum += db[i]; count += 1; }
  for (let i = from; i <= to; i += 1) {
    if (i + wide <= to) { sum += db[i + wide]; count += 1; }
    if (i - wide - 1 >= from) { sum -= db[i - wide - 1]; count -= 1; }
    flat[i] = clamp(db[i] - sum / count, -12, 18);
  }
  const read = (hz) => { const v = hz / step; const i = Math.floor(v); return i >= to ? 0 : flat[i] + (flat[i + 1] - flat[i]) * (v - i); };
  return RATES.map((rate) => {
    if (rate < 2.6 * step) return 0;                // too close together for this window to tell apart
    let teeth = 0;
    let gaps = 0;
    let n = 0;
    let stood = 0;
    for (let k = Math.max(1, Math.ceil(40 / rate)); k <= 24 && (k + 0.5) * rate < 2600; k += 1) {
      const tooth = read(k * rate);
      const gap = (read((k - 0.5) * rate) + read((k + 0.5) * rate)) / 2;
      teeth += tooth; gaps += gap; n += 1;
      if (tooth > gap + 3) stood += 1;
    }
    if (n < 5) return 0;
    // A few tones that chance to fit are no comb: most of the teeth have to be there.
    return Math.max(0, (teeth - gaps) / n) * clamp((stood / n - 0.35) / 0.35);
  });
}

// How steadily the sound comes in puffs at each rate, 0 to 1.
const SLOW = 40;                                    // samples to one of the envelope's
function puffs(envelope, at) {
  const size = Math.round((0.42 * RATE) / SLOW);
  const from = Math.max(0, Math.round((at / SLOW) - size / 2));
  const cut = envelope.subarray(from, Math.min(envelope.length, from + size));
  const n = cut.length;
  if (n < size / 2) return RATES.map(() => 0);
  // Its slow rise and fall is not a puff: a straight line and the mean are taken off.
  let mean = 0;
  let lean = 0;
  for (let i = 0; i < n; i += 1) mean += cut[i] / n;
  for (let i = 0; i < n; i += 1) lean += (cut[i] - mean) * (i - (n - 1) / 2);
  lean /= (n * (n * n - 1)) / 12;
  const v = cut.map((e, i) => e - mean - lean * (i - (n - 1) / 2));
  const fit = (lag) => {
    let both = 0;
    let one = 1e-12;
    let two = 1e-12;
    for (let i = 0; i + lag < n; i += 1) { both += v[i] * v[i + lag]; one += v[i] ** 2; two += v[i + lag] ** 2; }
    return both / Math.sqrt(one * two);
  };
  const deep = clamp(level(v) / (mean + 1e-9) / 0.25);   // a ripple no one hears is not a puff
  return RATES.map((rate) => {
    const lag = RATE / SLOW / rate;
    const low = Math.floor(lag);
    const here = fit(low) + (fit(low + 1) - fit(low)) * (lag - low);
    const between = fit(Math.max(1, Math.round(lag / 2)));
    return deep * clamp(Math.min(here, (here - between) * 0.8));
  });
}

// The best way through a row of moments, sliding no faster than an engine can.
function ridge(rows) {
  if (!rows.length) return { mean: 0, path: [] };
  const back = [];
  let best = Float64Array.from(rows[0]);
  for (let t = 1; t < rows.length; t += 1) {
    const now = new Float64Array(RATES.length);
    const from = new Int32Array(RATES.length);
    for (let n = 0; n < RATES.length; n += 1) {
      let top = -Infinity;
      for (let m = Math.max(0, n - 3); m <= Math.min(RATES.length - 1, n + 3); m += 1) {
        const v = best[m] - 0.02 * Math.abs(m - n);
        if (v > top) { top = v; from[n] = m; }
      }
      now[n] = top + rows[t][n];
    }
    best = now;
    back.push(from);
  }
  let n = best.indexOf(Math.max(...best));
  const path = [n];
  for (let t = back.length - 1; t >= 0; t -= 1) { n = back[t][n]; path.unshift(n); }
  return { path, held: path.map((at, t) => rows[t][at]) };
}

export function car(sides) {
  const x = mono(sides);
  const top = level(x);
  if (!(top > 1e-6)) return { ok: true, score: 0, comb: 0, puff: 0, slide: 0, rate: 0 };
  // Cut off sharply below, too: one low tone alone is not puffs at twice its pitch.
  const band = filtered([0.51, 0.6, 0.9, 2.56].reduce((v, q) => filtered(v, 'high', 250, q), x), 'low', 7000);
  const share = clamp(level(band) / top / 0.05);   // under a twentieth of the whole it is not heard
  const envelope = new Float64Array(Math.floor(x.length / SLOW));
  // Cut off sharply over the fastest rate looked for: what ripples quicker than that is a tone, not
  // puffs, and would otherwise be taken for some whole fraction of itself.
  const eased = [0.51, 0.6, 0.9, 2.56].reduce((v, q) => filtered(v, 'low', 255, q), band.map(Math.abs));
  for (let i = 0; i < envelope.length; i += 1) envelope[i] = eased[i * SLOW];
  const combs = [];
  const puffed = [];
  for (let at = 0; at + 4096 <= x.length; at += HOP) {
    if (level(x, at, at + 4096) < top * 0.1) continue;   // too quiet to be heard as anything
    const middle = at + 2048;
    const [short, long] = [comb(x, at, 4096), comb(x, Math.max(0, middle - 4096), 8192)];
    combs.push(short.map((v, n) => clamp((Math.max(v, long[n]) - 4) / 7)));
    puffed.push(puffs(envelope, middle).map((v) => share * clamp((v - 0.3) / 0.4)));
  }
  if (combs.length < 4) return { ok: true, score: 0, comb: 0, puff: 0, slide: 0, rate: 0 };
  // A second of it is enough to be heard as a car: the best second counts, not the whole.
  const strongest = (rows) => {
    const { path, held } = ridge(rows);
    const span = Math.min(held.length, 20);
    let most = 0;
    let at = 0;
    for (let i = 0; i + span <= held.length; i += 1) {
      const mean = held.slice(i, i + span).reduce((sum, v) => sum + v, 0) / span;
      if (mean > most) { most = mean; at = i; }
    }
    const strong = path.filter((_, t) => held[t] > 0.3);
    const slide = strong.length ? (Math.max(...strong) - Math.min(...strong)) / 24 : 0;   // octaves
    return { most, slide, rate: RATES[path[Math.min(path.length - 1, at + (span >> 1))]] };
  };
  const [c, p] = [strongest(combs), strongest(puffed)];
  const first = c.most >= p.most ? c : p;
  const score = clamp(first.most * (0.75 + 0.5 * Math.min(1, first.slide / 0.5)));
  return { ok: score <= LIMITS.car, score, comb: c.most, puff: p.most, slide: first.slide, rate: first.rate };
}

// An engine as it is heard over a flight: world/sound.js plays the one loop slower and faster as
// the ship winds up, lifts, flies and charges, so a comb that stands still in the file slides here.
export function flown(sides) {
  const parts = [['winding', 4], ['lifting', 1.5], ['outbound', 0.5], ['charging', 2.4]];
  const round = Math.round(ROUND.engine * RATE);
  const margin = Math.round(MARGIN * RATE);
  const out = sides.map(() => []);
  let at = 0;
  for (const [state, seconds] of parts) {
    for (let i = 0; i < seconds * RATE; i += 1) {
      const { rate } = engineOf(state, i / RATE);
      const from = margin + Math.floor(at);
      sides.forEach((x, n) => out[n].push((x[from] ?? 0) + ((x[from + 1] ?? 0) - (x[from] ?? 0)) * (at % 1)));
      at = (at + rate) % round;
    }
  }
  return out.map((x) => Float64Array.from(x));
}
