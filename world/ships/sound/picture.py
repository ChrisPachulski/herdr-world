#!/usr/bin/env python3
# A picture of a sound, for looking at what cannot be listened to: time left to right, pitch
# upward on an even scale of octaves from 30 Hz to 16 kHz, brightness the level over 70 dB.
# A faint line crosses at 100 Hz, 1 kHz and 10 kHz. Several files are stacked top to bottom
# in the order given, so a ship's present sound can sit over its four takes.
#
#   python3 world/ships/sound/picture.py out.png one.mp3 [two.mp3 ...]
#
# numpy and ffmpeg only: the PNG is written here.
import struct
import sys
import zlib

import numpy as np

import measure

LOW, HIGH, ROWS, COLS, RANGE = 30.0, 16000.0, 200, 640, 70.0


def spectrogram(x, rows=ROWS, cols=COLS):
    """Levels in dB, rows by cols, the top row the highest pitch."""
    mono = x.mean(axis=1)
    size = 8192
    hop = max(1, (len(mono) - size) // (cols - 1)) if len(mono) > size else 1
    mono = np.concatenate([mono, np.zeros(max(0, size + hop * (cols - 1) - len(mono)))])
    window = np.hanning(size)
    frames = np.stack([mono[i * hop: i * hop + size] * window for i in range(cols)])
    power = np.abs(np.fft.rfft(frames, axis=1)) ** 2
    freqs = np.fft.rfftfreq(size, 1 / measure.RATE)
    edges = LOW * (HIGH / LOW) ** (np.arange(rows + 1) / rows)
    index = np.searchsorted(freqs, edges)
    out = np.zeros((rows, cols))
    for r in range(rows):
        a, b = index[r], max(index[r] + 1, index[r + 1])
        out[r] = power[:, a:b].mean(axis=1)                    # the mean, so a band of noise is as bright low as high
    return 10 * np.log10(np.maximum(out[::-1], 1e-12))


def painted(levels, top=None):
    """Levels as colours: black through violet and orange to white over RANGE dB under the top."""
    top = np.max(levels) if top is None else top
    v = np.clip((levels - (top - RANGE)) / RANGE, 0, 1)
    rgb = np.stack([np.clip(1.6 * v, 0, 1), np.clip(2.2 * v - 0.9, 0, 1), np.clip(np.where(v < 0.45, 1.5 * v, 2.4 * v - 1.4), 0, 1)], axis=2)
    for mark in (100.0, 1000.0, 10000.0):
        row = int(round((1 - np.log(mark / LOW) / np.log(HIGH / LOW)) * levels.shape[0]))
        rgb[row, ::4] = np.maximum(rgb[row, ::4], 0.45)
    return (rgb * 255).astype(np.uint8)


def write_png(path, pixels):
    height, width, _ = pixels.shape
    raw = b''.join(b'\x00' + pixels[row].tobytes() for row in range(height))

    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data) & 0xffffffff)
    with open(path, 'wb') as out:
        out.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 6)) + chunk(b'IEND', b''))


def main(argv):
    if len(argv) < 2:
        print(__doc__ or 'picture.py out.png one.mp3 [two.mp3 ...]')
        return 2
    panels = []
    for path in argv[1:]:
        panels.append(painted(spectrogram(measure.decode(path))))
        panels.append(np.full((6, COLS, 3), 90, dtype=np.uint8))
    write_png(argv[0], np.concatenate(panels[:-1]))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
