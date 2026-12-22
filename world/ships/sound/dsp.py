# The foundry's tools: everything a sound here is made of, from numbers alone (numpy, no sample,
# no outside generator). Two rules run through it.
#
# A sound that runs on is made to close on itself. Its noise is drawn as a spectrum of exactly
# the loop's length, its tones are moved to the nearest pitch that fits the loop a whole number
# of times (snap), and it is only ever shaped by things that keep that (a filter applied round
# the loop, a product of two things that close, a curve applied sample by sample). So the last
# sample runs into the first with no join to hide: there is no crossfade anywhere.
#
# Every random number comes from a seed made of words (the ship, the kind, the take), so the
# same command makes the same sounds.
import hashlib
import math

import numpy as np

RATE = 44100


def seeded(*words):
    """A generator that depends on these words and nothing else."""
    digest = hashlib.sha256('/'.join(str(word) for word in words).encode()).digest()
    return np.random.Generator(np.random.PCG64(int.from_bytes(digest[:8], 'big')))


def samples(seconds):
    return int(round(seconds * RATE))


def rms(x):
    return float(np.sqrt(np.mean(np.square(x)))) or 1.0


def db(level):
    """A level in dB as a factor."""
    return 10 ** (level / 20)


def freqs(n):
    return np.fft.rfftfreq(n, 1 / RATE)


# ---- shapes: how much of each pitch, as a function of frequency ----

def hump(peak, rise=2.0, fall=1.0):
    """The spectrum of a jet's roar: rising to `peak` Hz at `rise` (a power of frequency), falling
    away above it at `fall`."""
    def shape(f):
        r = np.maximum(f, 1e-6) / peak
        return r ** rise / (1 + r ** (rise + fall))
    return shape


def band(lo, hi, order=3):
    """Flat between lo and hi Hz, falling away outside."""
    def shape(f):
        f = np.maximum(f, 1e-6)
        return 1 / np.sqrt(1 + (lo / f) ** (2 * order)) / np.sqrt(1 + (f / hi) ** (2 * order))
    return shape


def ring(f0, q):
    """One resonance: 1 at f0, `q` sharp."""
    def shape(f):
        f = np.maximum(f, 1e-6)
        return 1 / np.sqrt(1 + q * q * (f / f0 - f0 / f) ** 2)
    return shape


def tilt(power, pivot=1000.0):
    """A slope of `power` (a power of frequency) through 1 at the pivot: -0.5 is pink."""
    def shape(f):
        return (np.maximum(f, 20.0) / pivot) ** power
    return shape


def both(*shapes):
    def shape(f):
        out = np.ones_like(f)
        for one in shapes:
            out = out * one(f)
        return out
    return shape


def plus(*weighted):
    """A sum of shapes, each (factor, shape)."""
    def shape(f):
        return sum(factor * one(f) for factor, one in weighted)
    return shape


# ---- sources ----

def noise(n, rng, shape):
    """Noise of n samples with this spectrum, closing on itself, at unit level."""
    f = freqs(n)
    spectrum = (rng.standard_normal(len(f)) + 1j * rng.standard_normal(len(f))) * shape(f)
    spectrum[0] = 0
    x = np.fft.irfft(spectrum, n)
    return x / rms(x)


def slow(n, rng, lo, hi):
    """A slow wander between lo and hi Hz, closing on itself, at unit level: what a level or a
    pitch is moved by so that nothing in a loop stands still or repeats within it."""
    f = freqs(n)
    spectrum = (rng.standard_normal(len(f)) + 1j * rng.standard_normal(len(f))) * ((f >= lo) & (f <= hi))
    if not np.any(np.abs(spectrum) > 0):                        # a loop too short to hold it: its slowest turn
        spectrum[1] = 1
    x = np.fft.irfft(spectrum, n)
    return x / rms(x)


def snap(f, n):
    """The pitch nearest f that fits n samples a whole number of times."""
    return max(1, round(f * n / RATE)) * RATE / n


def tone(n, f, phase=0.0, wander=None, depth=0.0):
    """A sine at f Hz; `wander` (a slow signal) moves its phase by up to about `depth` radians."""
    t = np.arange(n) / RATE
    return np.sin(2 * np.pi * f * t + phase + (depth * wander if wander is not None else 0.0))


def filtered(x, shape):
    """x through a filter of this shape with no delay. Round the loop for a loop; a sound heard
    once should end in silence long enough that what comes round is nothing."""
    return np.fft.irfft(np.fft.rfft(x) * shape(freqs(len(x))), len(x))


def clicks(n, rng, rate, shape, spread=0.6, loop=True):
    """Shocks: about `rate` of them a second at random moments, each a spike through `shape`, their
    sizes spread log-normally. Dense enough, they are the tearing in a rocket's roar."""
    count = max(1, rng.poisson(rate * n / RATE))
    spikes = np.zeros(n)
    at = rng.integers(0, n, count) if loop else rng.integers(0, max(1, n - samples(0.05)), count)
    np.add.at(spikes, at, rng.choice([-1.0, 1.0], count) * np.exp(spread * rng.standard_normal(count)))
    x = filtered(spikes, shape)
    return x / rms(x)


# ---- sounds heard once: curves over time ----

def curve(n, points, power=1.0):
    """A line through (seconds, value) points, held flat before the first and after the last."""
    t = np.arange(n) / RATE
    times, values = zip(*points)
    out = np.interp(t, times, values)
    return out ** power if power != 1.0 else out


def ease(n, start, end, shape=1.0):
    """0 before `start` seconds, 1 after `end`, a smooth step between."""
    t = np.clip((np.arange(n) / RATE - start) / max(end - start, 1e-6), 0, 1)
    return (0.5 - 0.5 * np.cos(np.pi * t)) ** shape


def swell(n, peak, attack, release, hold=0.0):
    """Up to 1 at `peak` seconds over `attack`, held, and away over `release` (to a thousandth)."""
    t = np.arange(n) / RATE
    up = np.clip((t - (peak - attack)) / max(attack, 1e-6), 0, 1) ** 2
    down = np.exp(-6.9 * np.clip(t - peak - hold, 0, None) / max(release, 1e-6))
    return up * down


def sweep(n, hz):
    """A sine whose pitch follows `hz`, an array of n pitches."""
    return np.sin(2 * np.pi * np.cumsum(hz) / RATE)


def swept_noise(n, rng, hz, width):
    """Noise `width` Hz wide whose middle follows `hz`: a low band of noise carried up on a sweep."""
    low = noise(n, rng, band(0.5, width / 2, 2)) + 1j * noise(n, rng, band(0.5, width / 2, 2))
    x = np.real(low * np.exp(2j * np.pi * np.cumsum(hz) / RATE))
    return x / rms(x)


def struck(n, at, rng, partials, decay, hardness=0.002):
    """Something solid struck at `at` seconds: a short burst into ringing partials [(Hz, level)],
    each dying away over about `decay` seconds, the higher the sooner."""
    out = np.zeros(n)
    start = samples(at)
    if start >= n:
        return out
    t = np.arange(n - start) / RATE
    lowest = min(f for f, _ in partials)
    for f, level in partials:
        out[start:] += level * np.sin(2 * np.pi * f * t + rng.uniform(0, 2 * np.pi)) * np.exp(-6.9 * t / (decay * (lowest / f) ** 0.6))
    knock = rng.standard_normal(n - start) * np.exp(-t / hardness)
    out[start:] += 0.6 * knock / (rms(knock) * 8)
    out[start:] *= np.minimum(1, t / 0.0006)                    # no step at the first sample
    return out


def room(x, rng, seconds, shape=None, wet=0.3):
    """x with the space round it: itself, and itself through `seconds` of dying noise. x must end
    in at least that much silence, or the tail comes round to the start."""
    n = len(x)
    length = samples(seconds)
    tail = rng.standard_normal(length) * np.exp(-6.9 * np.arange(length) / length)
    tail[: samples(0.004)] = 0
    impulse = np.zeros(n)
    impulse[:length] = tail / np.sqrt(np.sum(tail * tail))
    echo = np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(impulse), n)
    if shape is not None:
        echo = filtered(echo, shape)
    return x + wet * echo


def faded(x, into=0.004, out=0.05):
    """A sound heard once begins and ends at nothing."""
    x = np.array(x, dtype=float)
    a, b = samples(into), samples(out)
    x[:a] *= (0.5 - 0.5 * np.cos(np.pi * np.arange(a) / a))[:, None] if x.ndim == 2 else 0.5 - 0.5 * np.cos(np.pi * np.arange(a) / a)
    ramp = 0.5 + 0.5 * np.cos(np.pi * np.arange(b) / b)
    x[len(x) - b:] *= ramp[:, None] if x.ndim == 2 else ramp
    return x


# ---- two ears ----

def placed(mono, pan):
    """One source between the ears: pan -1 (left) to 1 (right), the same loudness anywhere."""
    angle = (np.clip(pan, -1, 1) + 1) * math.pi / 4
    return np.stack([mono * math.cos(angle), mono * math.sin(angle)], axis=1)


def wide(left, right, width):
    """Two takes of one thing, one for each ear, as far apart as `width` (0 one point, 1 two)."""
    mid, side = (left + right) / 2, (left - right) / 2
    return np.stack([mid + width * side, mid - width * side], axis=1)


def around(mono, rng, spread=0.3, loop=True):
    """One thing heard all round: each ear gets it through its own slight colouring, so it is not
    a point in the middle of the head. The colouring is a filter, so a loop still closes."""
    n = len(mono)
    f = freqs(n)
    spectrum = np.fft.rfft(mono)
    out = []
    for _ in range(2):
        ripple = np.zeros_like(f)
        for _ in range(6):
            ripple += rng.standard_normal() * np.cos(2 * np.pi * np.log2(np.maximum(f, 20.0)) * rng.uniform(0.3, 1.4) + rng.uniform(0, 6.28))
        phase = spread * 2.2 * ripple / math.sqrt(6)
        out.append(np.fft.irfft(spectrum * np.exp(1j * phase), n))
    return np.stack(out, axis=1)


def looped(loop, margin, total):
    """The file of a sound that runs on: the loop once round with `margin` seconds of itself
    before it and the rest of `total` after, so the stretch world/sound.js plays joins up
    wherever an MP3 decoder puts the first sample."""
    n = len(loop)
    before = samples(margin)
    after = samples(total) - n - before
    assert 0 <= before <= n and 0 <= after <= n
    return np.concatenate([loop[n - before:], loop, loop[:after]])
