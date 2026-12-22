// The arithmetic the sounds are made with: chance that comes out the same each time, noise,
// filters, a room, a spectrum and a loudness. A sound is a Float64Array of samples a side at RATE.
export const RATE = 44100;
export const TAU = Math.PI * 2;
export const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
export const ease = (from, to, v) => {
  const k = clamp((v - from) / (to - from));
  return k * k * (3 - 2 * k);
};
export const decibels = (ratio) => 20 * Math.log10(Math.max(ratio, 1e-12));
export const ratioOf = (db) => 10 ** (db / 20);
export const silence = (seconds) => new Float64Array(Math.round(seconds * RATE));

// Numbers from 0 to 1 that follow from `words` alone (mulberry32), so a sound is made the same again.
export function chance(...words) {
  let seed = 0x811c9dc5;
  for (const letter of words.join('/')) seed = Math.imul(seed ^ letter.charCodeAt(0), 0x01000193);
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function noise(length, roll) {
  const out = new Float64Array(length);
  for (let i = 0; i < length; i += 1) out[i] = roll() * 2 - 1;
  return out;
}

// A slow curve from -1 to 1 that ends where it began: a few whole turns of `length`, up to `turns`.
export function drift(length, roll, turns = 3) {
  const parts = Array.from({ length: 3 }, () => ({ turn: 1 + Math.floor(roll() * turns), at: roll() * TAU, much: 0.4 + roll() }));
  const whole = parts.reduce((sum, part) => sum + part.much, 0);
  const step = 64;                                  // it is slow: worked out here and there, and straight between
  const points = Array.from({ length: Math.ceil(length / step) + 1 }, (_, n) => parts.reduce((sum, { turn, at, much }) => sum + much * Math.sin((TAU * turn * Math.min(length, n * step)) / length + at), 0) / whole);
  const out = new Float64Array(length);
  for (let i = 0; i < length; i += 1) {
    const n = Math.floor(i / step);
    out[i] = points[n] + ((points[n + 1] - points[n]) * (i - n * step)) / Math.min(step, length - n * step);
  }
  return out;
}

// The sine of `turns` whole turns, from a table: good to a millionth, and much quicker.
const SINES = Float64Array.from({ length: 4098 }, (_, i) => Math.sin((TAU * i) / 4096));
export function wave(turns) {
  const at = (turns - Math.floor(turns)) * 4096;
  const n = at | 0;
  return SINES[n] + (SINES[n + 1] - SINES[n]) * (at - n);
}

// A two-pole filter whose pitch may be a number or a function of the sample. `turns` 2 runs it
// round a loop twice and keeps the second round, so its ringing joins up across the seam.
// kind: 'low', 'band' (as loud at its middle whatever its width) or 'high'.
export function filtered(x, kind, pitch, q = 0.707, turns = 1) {
  const out = new Float64Array(x.length);
  const moving = typeof pitch === 'function';
  const damp = 1 / q;
  let g = 0;
  let a1 = 0;
  const set = (hz) => { g = Math.tan((Math.PI * clamp(hz, 5, RATE * 0.45)) / RATE); a1 = 1 / (1 + g * (g + damp)); };
  if (!moving) set(pitch);
  let one = 0;
  let two = 0;
  for (let turn = 0; turn < turns; turn += 1) {
    for (let i = 0; i < x.length; i += 1) {
      if (moving && i % 16 === 0) set(pitch(i));
      const high = (x[i] - (g + damp) * one - two) * a1;
      const band = g * high + one;
      const low = g * band + two;
      one = g * high + band;
      two = g * band + low;
      out[i] = kind === 'low' ? low : kind === 'high' ? high : band * damp;
    }
  }
  return out;
}

// A room round a sound in stereo: eight lines feeding each other through a Hadamard mix, each
// losing its highs as it goes. `seconds` is how long it takes to die by 60 dB, `size` 1 a hall,
// 0.2 a cockpit. `turns` is as above.
const LINES = [1423, 1777, 1949, 2251, 2503, 2851, 3203, 3557];
export function room([left, right], { seconds = 1.2, size = 1, dark = 5000, wet = 0.3, turns = 1 } = {}) {
  const lengths = LINES.map((n) => Math.max(32, Math.round(n * size)));
  const lines = lengths.map((n) => new Float64Array(n));
  const fades = lengths.map((n) => 10 ** ((-3 * n) / (seconds * RATE)));
  const dull = 1 - Math.exp((-TAU * dark) / RATE);
  const held = new Float64Array(8);
  const heads = new Int32Array(8);
  const v = new Float64Array(8);
  const out = [new Float64Array(left.length), new Float64Array(left.length)];
  for (let turn = 0; turn < turns; turn += 1) {
    for (let i = 0; i < left.length; i += 1) {
      for (let n = 0; n < 8; n += 1) {
        held[n] += dull * (lines[n][heads[n]] - held[n]);
        v[n] = held[n] * fades[n];
      }
      out[0][i] = left[i] + wet * (v[0] - v[2] + v[4] - v[6]);
      out[1][i] = right[i] + wet * (v[1] - v[3] + v[5] - v[7]);
      for (let step = 1; step < 8; step *= 2) {
        for (let n = 0; n < 8; n += 1) if (!(n & step)) { const a = v[n]; const b = v[n + step]; v[n] = a + b; v[n + step] = a - b; }
      }
      for (let n = 0; n < 8; n += 1) {
        lines[n][heads[n]] = (n % 2 ? right[i] : left[i]) + v[n] * 0.35355339;
        heads[n] = (heads[n] + 1) % lengths[n];
      }
    }
  }
  return out;
}

export function add(into, x, { gain = 1, at = 0 } = {}) {
  const from = Math.round(at * RATE);
  for (let i = Math.max(0, -from); i < x.length && from + i < into.length; i += 1) into[from + i] += x[i] * gain;
  return into;
}

// Into both sides, `pan` -1 left to 1 right, as loud wherever it stands.
export function place(sides, x, { gain = 1, pan = 0, at = 0 } = {}) {
  const turn = ((clamp(pan, -1, 1) + 1) * Math.PI) / 4;
  add(sides[0], x, { gain: gain * Math.SQRT2 * Math.cos(turn), at });
  add(sides[1], x, { gain: gain * Math.SQRT2 * Math.sin(turn), at });
}

export const mono = (sides) => sides[0].map((v, i) => (v + (sides[1] ?? sides[0])[i]) / 2);
export const level = (x, from = 0, to = x.length) => {
  let sum = 0;
  for (let i = from; i < to; i += 1) sum += x[i] * x[i];
  return Math.sqrt(sum / Math.max(1, to - from));
};
export const peakOf = (sides) => sides.reduce((top, x) => x.reduce((most, v) => Math.max(most, Math.abs(v)), top), 0);

// The strength of each pitch in x[at .. at + size], size a power of two: size / 2 numbers, the
// n-th at n * RATE / size Hz. Past either end of x is silence.
const TABLES = new Map();
export function spectrum(x, at, size) {
  if (!TABLES.has(size)) {
    TABLES.set(size, {
      window: Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((TAU * i) / size)),
      cos: Float64Array.from({ length: size / 2 }, (_, i) => Math.cos((TAU * i) / size)),
      sin: Float64Array.from({ length: size / 2 }, (_, i) => Math.sin((TAU * i) / size)),
    });
  }
  const { window, cos, sin } = TABLES.get(size);
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  const bits = Math.log2(size);
  for (let i = 0; i < size; i += 1) {
    let swapped = 0;
    for (let bit = 0; bit < bits; bit += 1) if (i & (1 << bit)) swapped |= 1 << (bits - 1 - bit);
    re[swapped] = (x[at + i] ?? 0) * window[i];
  }
  for (let half = 1; half < size; half *= 2) {
    const stride = size / (2 * half);
    for (let start = 0; start < size; start += 2 * half) {
      for (let k = 0; k < half; k += 1) {
        const a = start + k;
        const b = a + half;
        const c = cos[k * stride];
        const s = -sin[k * stride];
        const r = re[b] * c - im[b] * s;
        const m = re[b] * s + im[b] * c;
        re[b] = re[a] - r; im[b] = im[a] - m;
        re[a] += r; im[a] += m;
      }
    }
  }
  const out = new Float64Array(size / 2);
  for (let i = 0; i < size / 2; i += 1) out[i] = Math.hypot(re[i], im[i]) / size;
  return out;
}

// Loudness in LUFS as ITU-R BS.1770 measures it: the ear's weighting, blocks of 0.4 s, and the
// quiet blocks left out.
export function loudness(sides) {
  const weighted = sides.map((x) => biquad(biquad(x, [1.5308412300498355, -2.6509799951536985, 1.1690790799210682], [-1.6636551132560204, 0.7125954280732254]), [1, -2, 1], [-1.9891696736297957, 0.9891990357870394]));
  const size = Math.round(0.4 * RATE);
  const blocks = [];
  for (let at = 0; at === 0 || at + size <= weighted[0].length; at += size / 4) {
    blocks.push(weighted.reduce((sum, x) => sum + level(x, at, Math.min(x.length, at + size)) ** 2, 0));
  }
  const loud = (powers) => -0.691 + 10 * Math.log10(Math.max(1e-12, powers.reduce((sum, p) => sum + p, 0) / Math.max(1, powers.length)));
  const heard = blocks.filter((p) => loud([p]) > -70);
  const gate = loud(heard) - 10;
  return loud(heard.filter((p) => loud([p]) > gate));
}
function biquad(x, [b0, b1, b2], [a1, a2]) {
  const out = new Float64Array(x.length);
  let one = 0;
  let two = 0;
  for (let i = 0; i < x.length; i += 1) {
    out[i] = b0 * x[i] + one;
    one = b1 * x[i] - a1 * out[i] + two;
    two = b2 * x[i] - a2 * out[i];
  }
  return out;
}

// Set to `target` LUFS with no sample over `ceiling`: what stands over three quarters of it is
// bent under it, sample by sample, so a loop stays a loop.
export function mastered(sides, target, ceiling = 0.82) {
  const knee = ceiling * 0.75;
  const bend = (v) => {
    const over = Math.abs(v) - knee;
    return over <= 0 ? v : Math.sign(v) * (knee + (ceiling - knee) * Math.tanh(over / (ceiling - knee)));
  };
  let gain = ratioOf(target - loudness(sides));
  let out = sides;
  for (let i = 0; i < 12; i += 1) {
    out = sides.map((x) => x.map((v) => bend(v * gain)));
    const off = target - loudness(out);
    if (Math.abs(off) < 0.03) break;
    gain *= ratioOf(off);
  }
  return out;
}
