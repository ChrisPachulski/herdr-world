# What a sound file measures, as a browser will play it: decoded from the MP3 by ffmpeg, never
# from the samples the foundry wrote, so the encoder's own doing is in every number. Used by the
# screening (screen.py) and by the build to bring every take to the same loudness.
#
# Loudness is ITU-R BS.1770 programme loudness (LUFS), gated, worked out here from the standard's
# own filter prototypes at this file's sample rate; test_foundry.py checks it against the
# standard's reference tone and against ffmpeg's own meter.
import math
import subprocess

import numpy as np

RATE = 44100
FFMPEG = 'ffmpeg'


def decode(path):
    """The file's samples as a browser decodes them: float, shape (n, 2), at 44.1 kHz."""
    raw = subprocess.run([FFMPEG, '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '2', '-ar', str(RATE), '-'],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype='<f4').reshape(-1, 2).astype(np.float64)


def _biquad_response(b, a, n):
    w = np.exp(-2j * np.pi * np.fft.rfftfreq(n))
    return (b[0] + b[1] * w + b[2] * w * w) / (a[0] + a[1] * w + a[2] * w * w)


def k_weighting(n, rate=RATE):
    """The K-weighting curve of BS.1770 on the bins of a real FFT of n samples: the high shelf that
    stands for the head, then the high-pass, each rebuilt from its analogue prototype at this rate."""
    f0, gain, q = 1681.974450955533, 3.999843853973347, 0.7071752369554196
    k = math.tan(math.pi * f0 / rate)
    vh, vb = 10 ** (gain / 20), 10 ** (gain / 20) ** 0.4996667741545416
    vb = (10 ** (gain / 20)) ** 0.4996667741545416
    a0 = 1 + k / q + k * k
    shelf = _biquad_response([(vh + vb * k / q + k * k) / a0, 2 * (k * k - vh) / a0, (vh - vb * k / q + k * k) / a0],
                             [1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0], n)
    f0, q = 38.13547087602444, 0.5003270373238773
    k = math.tan(math.pi * f0 / rate)
    a0 = 1 + k / q + k * k
    high = _biquad_response([1, -2, 1], [1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0], n)
    return shelf * high


def weighted(x, rate=RATE):
    """x through the K-weighting, channel by channel."""
    curve = k_weighting(len(x), rate)
    return np.stack([np.fft.irfft(np.fft.rfft(x[:, c]) * curve, len(x)) for c in range(x.shape[1])], axis=1)


def loudness(x, rate=RATE):
    """Programme loudness in LUFS: 400 ms blocks every 100 ms, the absolute gate at -70 and the
    relative gate 10 below what passes it. A sound shorter than one block is measured whole."""
    y = weighted(x, rate)
    block, hop = int(0.4 * rate), int(0.1 * rate)
    if len(y) < block:
        power = np.array([np.sum(np.mean(y * y, axis=0))])
    else:
        sums = np.concatenate([[0], np.cumsum(np.sum(y * y, axis=1))])
        starts = np.arange(0, len(y) - block + 1, hop)
        power = (sums[starts + block] - sums[starts]) / block
    lufs = -0.691 + 10 * np.log10(np.maximum(power, 1e-12))
    kept = power[lufs > -70]
    if not len(kept):
        return -math.inf
    gate = -0.691 + 10 * math.log10(np.mean(kept)) - 10
    kept = kept[-0.691 + 10 * np.log10(kept) > gate]
    return -0.691 + 10 * math.log10(np.mean(kept))


def peak_db(x):
    """The highest sample, in dB under full scale."""
    return 20 * math.log10(max(float(np.max(np.abs(x))), 1e-9))


def bands(lo=30.0, hi=16000.0, per_octave=3):
    """Band edges a third of an octave apart."""
    count = int(round(math.log2(hi / lo) * per_octave))
    return lo * 2 ** (np.arange(count + 1) / per_octave)


def band_levels(x, rate=RATE, edges=None):
    """The long-term level in each third-octave band, in dB, of the two channels together."""
    edges = bands() if edges is None else edges
    mono = x.mean(axis=1) if x.ndim == 2 else x
    spectrum = np.abs(np.fft.rfft(mono * np.hanning(len(mono)))) ** 2
    freqs = np.fft.rfftfreq(len(mono), 1 / rate)
    index = np.searchsorted(freqs, edges)
    sums = np.add.reduceat(spectrum, index[:-1])[: len(edges) - 1]
    sums[index[1:] <= index[:-1]] = 0
    return 10 * np.log10(np.maximum(sums / len(mono) ** 2, 1e-16))


def envelope(x, rate=RATE, every=0.01):
    """How loud it is every `every` seconds: the RMS of both channels, linear."""
    step = int(every * rate)
    mono = (x * x).sum(axis=1) if x.ndim == 2 else x * x
    count = len(mono) // step
    return np.sqrt(mono[: count * step].reshape(count, step).mean(axis=1))
