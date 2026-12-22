#!/usr/bin/env python3
# The sound foundry: every sound of the twelve original ships, made from numbers.
#
#   python3 world/ships/sound/build.py                 all 240 takes: four of each of the five sounds of each ship
#   python3 world/ships/sound/build.py mule tug        those ships only
#   python3 world/ships/sound/build.py --kind engine   that sound only
#   python3 world/ships/sound/build.py --check         make nothing: say whether the takes on disk are what this would make
#
# It needs python3 with numpy, and ffmpeg (with libmp3lame) on the path; nothing else, and no
# network. It reads each ship's facts (facts.py), makes each take (voices.py), brings it to its
# kind's loudness, and writes it as takes/<ship>/<kind>-<take>.mp3 beside this file with a line
# in takes.json. Then it screens what it wrote (screen.py). The same command on the same machine
# writes the same bytes: every random number is seeded from the ship, the kind and the take.
#
# It writes nothing into a ship's own sound folder and never touches world/sound.js: a take is
# heard only once the owner keeps it on the audition page (bridge/audition.mjs), because only
# sounds the owner has heard and kept go in (PRODUCT.md, "Ship sounds").
import argparse
import hashlib
import json
import math
import pathlib
import subprocess
import sys
import time
from concurrent.futures import ProcessPoolExecutor

import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import measure  # noqa: E402
import voices  # noqa: E402
from dsp import RATE, band, filtered, looped  # noqa: E402
from facts import ORIGINALS, facts  # noqa: E402

TAKES = HERE / 'takes'
MANIFEST = HERE / 'takes.json'
# What each kind is brought to, in LUFS: the level the sounds already in the fleet were found at
# (the median of today's files of that kind, as measure.py reads them), so a kept take is as loud
# as its neighbours. CEILING is the highest sample let through, in dB under full scale.
TARGET = {'engine': -20.4, 'cabin': -23.4, 'board': -19.5, 'launch': -17.45, 'jump': -17.45}
CEILING = -1.5
GIVEN_BACK = 0.44  # LU: what this encoder at this rate was found to take from every take, given back before the first try
LEAVE = -0.8      # the highest sample a decoded file may show: an MP3 overshoots what went into it, so a take that does is made again lower
# The most a file of each kind may weigh, in bytes: what today's files of that kind weigh.
HEAVIEST = {'engine': 89860, 'cabin': 150046, 'board': 56841, 'launch': 96965, 'jump': 81083}
BITRATE = 128


def rounded(x, limit, knee=0.6):
    """x with nothing over `limit`: untouched under `knee` of it, bent over smoothly above. A curve
    applied sample by sample, so a loop still closes."""
    low = knee * limit
    over = np.abs(x) > low
    out = x.copy()
    out[over] = np.sign(x[over]) * (low + (limit - low) * np.tanh((np.abs(x[over]) - low) / (limit - low)))
    return out


def squeezed(x, over):
    """x with its loudest moments brought down by up to `over` dB, the rest left alone: a sound of
    knocks and thuds is otherwise all peak and no loudness. The level is followed over 10 ms, so
    a knock keeps its shape; only how far it stands over the rest changes."""
    level = np.max(np.abs(x), axis=1)
    hold = int(0.005 * RATE)
    padded = np.pad(level, hold, mode='edge')
    held = np.lib.stride_tricks.sliding_window_view(padded, 2 * hold + 1)[::hold // 4].max(axis=1)
    follow = np.interp(np.arange(len(level)), np.arange(len(held)) * (hold // 4), held)
    knee = follow.max() * 10 ** (-(over + 3) / 20)
    gain = np.minimum(1.0, (knee / np.maximum(follow, 1e-9)) ** (over / (over + 3)))
    return x * gain[:, None]


def finished(x, kind, ceiling=CEILING, lift=0.0):
    """The take at its kind's loudness (and `lift` LU over it) with no sample over the ceiling."""
    x = x - x.mean(axis=0)
    limit = 10 ** (ceiling / 20)
    target = TARGET[kind] + lift
    for _ in range(3):                                          # a sound heard once may be far too peaky to be that loud
        gain = 10 ** ((target - measure.loudness(x)) / 20)
        over = 20 * math.log10(max(np.max(np.abs(gain * x)) / limit, 1e-9))
        if kind in voices.ROUND or over <= 2.0:
            break
        x = squeezed(x, over)
    if np.max(np.abs(gain * x)) <= 0.6 * limit:
        return gain * x
    low, high = gain, gain * 6                                  # the bend takes a little loudness away: find the gain that gives it back
    for _ in range(11):
        mid = math.sqrt(low * high)
        if measure.loudness(rounded(mid * x, limit)) < target:
            low = mid
        else:
            high = mid
    return rounded(math.sqrt(low * high) * x, limit)


def encode(x, path):
    """Stereo samples to a constant-rate MP3 at 44.1 kHz, as world/sound.test.mjs wants them, with
    nothing in the file that depends on when or where it was made."""
    path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-',
                    '-c:a', 'libmp3lame', '-b:a', f'{BITRATE}k', '-ar', str(RATE), '-map_metadata', '-1',
                    '-fflags', '+bitexact', '-flags:a', '+bitexact', '-id3v2_version', '0', str(path)],
                   input=x.astype('<f4').tobytes(), check=True)


def trimmed(x, floor=-66.0, keep=0.06):
    """A sound heard once, without the silence after it: the file is no longer than its sound."""
    loud = np.max(np.abs(x), axis=1) > 10 ** (floor / 20) * np.max(np.abs(x))
    last = len(x) - int(np.argmax(loud[::-1]))
    return x[: min(len(x), last + int(keep * RATE))]


def rendered(ship, kind, take):
    """One take as it goes into its file, at no particular loudness yet: a loop with its margins
    round it, a sound heard once without the silence after it."""
    x = voices.make(facts(ship), kind, take)
    if kind in voices.ROUND:
        x = np.stack([looped(x[:, c], voices.MARGIN, voices.LONG[kind]) for c in range(2)], axis=1)
    else:
        x = np.stack([filtered(x[:, c], band(18, 20000, 2)) for c in range(2)], axis=1)
        x = trimmed(x)
        fade = int(0.03 * RATE)
        x[-fade:] *= (0.5 + 0.5 * np.cos(np.pi * np.arange(fade) / fade))[:, None]
    return x


def written(ship, kind, take, path):
    """The take in its file, at its kind's loudness and under the ceiling as decoded."""
    x = rendered(ship, kind, take)
    lower, lift = 0.0, GIVEN_BACK
    for _ in range(5):
        encode(finished(x, kind, CEILING - lower, lift), path)
        heard = measure.decode(path)
        short = TARGET[kind] - measure.loudness(heard)          # the encoder gives back a little less than it is given
        high = measure.peak_db(heard) > LEAVE
        if abs(short) <= 0.1 and not high:
            break
        lift += short
        lower += 1.0 if high else 0.0


def build_one(job):
    ship, kind, take = job
    began = time.time()
    path = TAKES / ship / f'{kind}-{take + 1}.mp3'
    written(ship, kind, take, path)
    data = path.read_bytes()
    return {'ship': ship, 'kind': kind, 'take': take + 1, 'reading': voices.READINGS[take]['name'], 'file': f'takes/{ship}/{kind}-{take + 1}.mp3',
            'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(), 'took': round(time.time() - began, 2)}


def jobs_for(ships, kinds):
    return [(ship, kind, take) for ship in ships for kind in kinds for take in range(len(voices.READINGS))]


def read_manifest():
    return json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {'takes': []}


def write_manifest(entries):
    order = {(ship, kind): (i, j) for i, ship in enumerate(ORIGINALS) for j, kind in enumerate(voices.KINDS)}
    entries = sorted(entries, key=lambda e: (*order[(e['ship'], e['kind'])], e['take']))
    for e in entries:
        e.pop('took', None)
    MANIFEST.write_text(json.dumps({
        'made_by': 'world/ships/sound/build.py',
        'readings': [reading['name'] for reading in voices.READINGS],
        'target_lufs': TARGET, 'ceiling_db': CEILING, 'heaviest_bytes': HEAVIEST,
        'ships': {ship: {'drive': f['drive'], 'engines': [round(e['r'], 3) for e in f['mains']], 'lifts': len(f['lifts']),
                         'long': round(f['long'], 2), 'bulk': round(f['bulk']), 'way_in': f['way_in']} for ship, f in ((ship, facts(ship)) for ship in ORIGINALS)},
        'takes': entries,
    }, indent=1) + '\n')


def main():
    parser = argparse.ArgumentParser(description='Make the original ships\' sounds from numbers.')
    parser.add_argument('ships', nargs='*', help='ships to make (default: all twelve originals)')
    parser.add_argument('--kind', action='append', choices=voices.KINDS, help='only this sound (may be given more than once)')
    parser.add_argument('--jobs', type=int, default=2, help='how many takes to make at once (default 2)')
    parser.add_argument('--check', action='store_true', help='make each take again in memory and compare it with the file on disk')
    parser.add_argument('--no-screen', action='store_true', help='do not screen the takes afterwards')
    args = parser.parse_args()
    ships = args.ships or ORIGINALS
    for ship in ships:
        if ship not in ORIGINALS:
            parser.error(f'{ship} is not one of the twelve original designs; the foundry makes nothing for a guest ship')
    jobs = jobs_for(ships, args.kind or voices.KINDS)
    if args.check:
        return check(jobs, args.jobs)
    made = []
    with ProcessPoolExecutor(max_workers=max(1, args.jobs)) as pool:
        for entry in pool.map(build_one, jobs):
            made.append(entry)
            print(f"{entry['file']:34} {entry['bytes']:7} bytes  {entry['reading']:13} {entry['took']:5.1f} s", flush=True)
    done = {(e['ship'], e['kind'], e['take']) for e in made}
    kept = [e for e in read_manifest()['takes'] if (e['ship'], e['kind'], e['take']) not in done]
    write_manifest(kept + made)
    print(f'{len(made)} takes written under {TAKES}')
    if args.no_screen:
        return 0
    import screen
    return screen.main([])


def check_one(job):
    ship, kind, take = job
    scratch = TAKES / '.check' / ship / f'{kind}-{take + 1}.mp3'
    written(ship, kind, take, scratch)
    again = hashlib.sha256(scratch.read_bytes()).hexdigest()
    scratch.unlink()
    path = TAKES / ship / f'{kind}-{take + 1}.mp3'
    return job, path.exists() and hashlib.sha256(path.read_bytes()).hexdigest() == again


def check(jobs, workers):
    """Whether the takes on disk are what this machine makes now. A different numpy or ffmpeg may
    round differently and so write different bytes of the same sound: then this says so."""
    different = []
    with ProcessPoolExecutor(max_workers=max(1, workers)) as pool:
        for (ship, kind, take), same in pool.map(check_one, jobs):
            if not same:
                different.append(f'{ship}/{kind}-{take + 1}')
    for folder in sorted((TAKES / '.check').glob('*')) if (TAKES / '.check').exists() else []:
        folder.rmdir()
    if (TAKES / '.check').exists():
        (TAKES / '.check').rmdir()
    if different:
        print(f'{len(different)} of {len(jobs)} takes differ from what this machine makes: ' + ', '.join(different[:12]) + (' ...' if len(different) > 12 else ''))
        return 1
    print(f'all {len(jobs)} takes are byte for byte what this machine makes')
    return 0


if __name__ == '__main__':
    sys.exit(main())
