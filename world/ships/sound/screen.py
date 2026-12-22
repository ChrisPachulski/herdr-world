#!/usr/bin/env python3
# The screening: what a machine can say about a take before the owner hears it. It decides
# nothing about whether a sound is good (only the owner's ear does that, on the audition page);
# it keeps from his ear what is plainly wrong. Every number is taken from the MP3 as decoded,
# as a browser will play it.
#
#   python3 world/ships/sound/screen.py            screen every take in takes.json, write screen.json
#   python3 world/ships/sound/screen.py --fleet    also print the same measures for the sounds in the fleet today
#
# What is checked, and against what (LIMITS):
#   seam       a sound that runs on is played from MARGIN for ROUND seconds, round and round
#              (world/sound.js). The step where the end meets the start, and the click in it,
#              must be no more than 2.5 times the largest steps inside the sound itself, wherever
#              one of four MP3 decoders would put the first sample. A ratio: 1 is "as large as the
#              largest inside".
#   even       a sound that runs on must not swell and sink so far that the loop is heard coming
#              round: the range of its loudness over 0.4 s windows, in dB.
#   loudness   within 0.5 LU of its kind's level (build.py TARGET), so the fleet is even within
#              1 LU; no sample over -0.5 dB.
#   apart      every pair of ships must differ: the distance between any take of one ship's
#              engine and any take of another's, in dB (see `distance`), since the owner may
#              keep any of them, must be no less than between the closest two engines kept
#              in the fleet today. The other four sounds are held to a lower mark.
#   car        the first round of sounds was thrown out because "every ship sounded like a
#              car". A car is a firing-order comb: evenly spaced harmonics on a low note, which
#              slides with the engine's speed. The score is the largest share of a low
#              note's harmonics that stand clear of the spectrum round them, the note
#              searched over 18 to 260 Hz at every speed the hangar plays an engine at.
#   weight     no file heavier than today's file of its kind.
#   ends       a sound heard once starts and ends at nothing.
import hashlib
import json
import math
import pathlib
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import measure  # noqa: E402
from dsp import RATE  # noqa: E402

ROUND = {'cabin': 9.0, 'engine': 5.25}              # world/sound.js
MARGIN = 0.15
SPEEDS = (0.7, 1.35)                                # the slowest and fastest world/sound.js plays an engine (hear, engineOf)
# Where an MP3 decoder may put the first sample, in samples late: none, LAME's own delay left in,
# the delay ffmpeg reports for these files, and both.
SHIFTS = (0, 529, 1105, 1634)
LIMITS = {
    'seam': 2.5,          # the join's step and click, against the largest inside the sound; the loops kept in the fleet today reach 4
    'even': {'engine': 7.0, 'cabin': 6.0},   # dB
    'loudness': 0.5,      # LU either side of the kind's level
    'peak': -0.5,         # dB under full scale
    'apart': 3.1,         # dB between any take of one ship's engine and any take of another's: the closest two engines kept in the fleet today are 3.11 apart
    'car': 0.4,           # under two in five of a note's harmonics standing clear
    'ends': -40.0,        # dB under the sound's peak, in its first and last 3 ms
    'choice': 1.5,        # dB between two takes of one slot: four takes must be four choices
    'others': 2.0,        # dB between any two ships' takes of each of the other four sounds
}


# ---- the seam ----

def seam(x, kind):
    """How the loop joins, at the worst of the four decoders: (step, click) as ratios. The step
    is the jump from the last sample played to the first; the click the same in the second
    difference, which is what a tick is. Each is set against the largest of its kind inside the
    sound (the 99.99th percentile: about the twenty largest of a quarter of a million), so 1 is
    a join like any other moment of the sound. A loop made here closes exactly; what is left
    is the MP3's own error, which is not the same at the end as at the start."""
    worst_step = worst_click = 0.0
    count = int(round(ROUND[kind] * RATE))
    start = int(round(MARGIN * RATE))
    for shift in SHIFTS:
        loop = x[start + shift: start + shift + count]
        if len(loop) < count:
            return math.inf, math.inf
        for c in range(loop.shape[1]):
            a = loop[:, c]
            steps = np.abs(np.diff(a))
            bends = np.abs(np.diff(a, 2))
            join = np.concatenate([a[-3:], a[:3]])
            worst_step = max(worst_step, abs(a[0] - a[-1]) / max(np.percentile(steps, 99.99), 1e-9))
            worst_click = max(worst_click, np.max(np.abs(np.diff(join, 2))) / max(np.percentile(bends, 99.99), 1e-9))
    return float(worst_step), float(worst_click)


def evenness(x, kind):
    """The range, in dB, of the loop's level over 0.4 s windows a tenth of a second apart, taken
    round the loop."""
    count = int(round(ROUND[kind] * RATE))
    start = int(round(MARGIN * RATE))
    loop = measure.weighted(x[start: start + count])
    power = np.sum(loop * loop, axis=1)
    twice = np.concatenate([power, power])
    block, hop = int(0.4 * RATE), int(0.1 * RATE)
    sums = np.concatenate([[0], np.cumsum(twice)])
    starts = np.arange(0, count, hop)
    level = 10 * np.log10(np.maximum((sums[starts + block] - sums[starts]) / block, 1e-12))
    return float(level.max() - level.min())


def ends(x):
    """The level of the first and the last 3 ms against the sound's peak, in dB: the louder."""
    edge = int(0.003 * RATE)
    peak = max(float(np.max(np.abs(x))), 1e-9)
    return 20 * math.log10(max(float(np.max(np.abs(x[:edge]))), float(np.max(np.abs(x[-edge:]))), 1e-9) / peak)


# ---- how two sounds differ ----

def spectrum(x, seconds=1.0):
    """The long-term power spectrum of both channels together, one bin every 1 / seconds Hz."""
    mono = x.mean(axis=1)
    size = int(seconds * RATE)
    if len(mono) < 2 * size:
        mono = np.concatenate([mono, np.zeros(2 * size - len(mono))])
    hop = size // 4
    window = np.hanning(size)
    frames = np.stack([mono[i: i + size] * window for i in range(0, len(mono) - size + 1, hop)])
    return (np.abs(np.fft.rfft(frames, axis=1)) ** 2).mean(axis=0), np.fft.rfftfreq(size, 1 / RATE)


def features(x):
    """What a sound is like, for telling two apart: its level in each third-octave band from
    30 Hz to 16 kHz against its whole (dB, nothing counted under -45), how much each band is a
    tone and not a rush (the tallest line in it over its mean, dB), and how its level moves
    (the strength of its swelling in five octaves of rate from 0.5 to 16 Hz, in three bands)."""
    power, freqs = spectrum(x)
    edges = measure.bands()
    index = np.searchsorted(freqs, edges)
    total = power[index[0]: index[-1]].sum() or 1e-20
    shape, tonal = [], []
    for a, b in zip(index[:-1], index[1:]):
        b = max(b, a + 1)
        level = 10 * math.log10(max(power[a:b].sum() / total, 1e-20))
        shape.append(max(level, -45.0))
        crest = 10 * math.log10(max(power[a:b].max() / max(power[a:b].mean(), 1e-30), 1.0)) if b - a >= 4 else 0.0
        tonal.append(min(crest, 25.0) if level > -35 else 0.0)
    moves = []
    mono = x.mean(axis=1)
    spec = np.fft.rfft(mono)
    f = np.fft.rfftfreq(len(mono), 1 / RATE)
    for lo, hi in ((30, 250), (250, 2000), (2000, 12000)):
        part = np.fft.irfft(spec * ((f >= lo) & (f < hi)), len(mono))
        step = RATE // 100
        frames = len(part) // step
        env = np.sqrt((part[: frames * step] ** 2).reshape(frames, step).mean(axis=1) + 1e-12)
        env = env / env.mean() - 1
        mod = np.abs(np.fft.rfft(env * np.hanning(len(env)))) ** 2
        mf = np.fft.rfftfreq(len(env), 0.01)
        for k in range(5):
            sel = (mf >= 0.5 * 2 ** k) & (mf < 2 ** k)
            moves.append(10 * math.log10(max(mod[sel].mean() if sel.any() else 0, 1e-6)))
    return {'shape': shape, 'tonal': tonal, 'moves': moves}


def distance(a, b):
    """How far apart two sounds are, in dB: the root mean square over the bands of the difference
    of their shapes, with half weight for how tonal each band is and a quarter for how they move.
    Two takes of one recipe with different seeds come out near 1; the engines kept in the fleet
    today are 5 to 30 apart."""
    shape = np.sqrt(np.mean((np.array(a['shape']) - np.array(b['shape'])) ** 2))
    tonal = np.sqrt(np.mean((np.array(a['tonal']) - np.array(b['tonal'])) ** 2))
    moves = np.sqrt(np.mean((np.array(a['moves']) - np.array(b['moves'])) ** 2))
    return float(math.sqrt(shape ** 2 + (0.5 * tonal) ** 2 + (0.25 * moves) ** 2))


# ---- the car ----

def car(x):
    """(score, note): the largest share of a low note's harmonics that stand clear, and that note
    in Hz as it is in the file. The harmonics counted are the note's first six, and on up to
    1600 Hz or the twelfth, whichever comes first. One stands clear when it is 9 dB or more over
    the middle of the spectrum 6 Hz either side of it and within 36 dB of the strongest line (a
    comb too faint to hear is no comb). The note is searched from 18 Hz at the hangar's fastest
    playing speed to 260 Hz at its slowest, so a comb is found wherever the speed would slide it.
    A car scores 0.6 to 1 (reference_car); noise scores 0; a few tones that are no harmonics of
    each other score 0.1 to 0.3."""
    power, freqs = spectrum(x)
    top = int(12 * 260 / SPEEDS[0]) + 50
    level = 10 * np.log10(np.maximum(power[:top], 1e-30))
    padded = np.pad(level, 6, mode='edge')
    floor = np.median(np.lib.stride_tricks.sliding_window_view(padded, 13), axis=1)
    stands = (level - floor >= 9.0) & (level >= level[14:].max() - 36.0)
    stands[:14] = False
    reach = np.concatenate([[0], np.cumsum(stands)])            # reach[b + 1] - reach[a]: how many stand in bins a..b
    best, note = 0.0, 0.0
    for f0 in np.arange(18 / SPEEDS[1], 260 / SPEEDS[0], 0.125):
        count = int(min(12, max(6, 1600 // f0)))
        hits = 0
        for k in range(1, count + 1):
            lo, hi = int(math.floor(k * f0 * 0.994)), int(math.ceil(k * f0 * 1.006))
            hits += reach[hi + 1] > reach[lo]
        if hits / count > best:
            best, note = hits / count, float(f0)
    return best, note


def reference_car(rpm=1800, cylinders=4, seconds=5.25, seed=1):
    """A car, for proving the detector and for nothing else: never written to a file. Each
    cylinder fires once every two turns, no two quite alike, into a pipe with two resonances,
    under some wind."""
    rng = np.random.Generator(np.random.PCG64(seed))
    n = int(seconds * RATE)
    firing = rpm / 60 / 2 * cylinders
    pulses = np.zeros(n)
    strength = 1 + 0.25 * rng.standard_normal(cylinders)
    t, i = 0.0, 0
    while t < seconds - 0.01:
        at = int((t + 0.0001 * rng.standard_normal()) * RATE) % n          # a degree or so of crank: no two firings quite on time
        pulses[at] += strength[i % cylinders]
        t += 1 / firing
        i += 1
    f = np.fft.rfftfreq(n, 1 / RATE)
    pipe = 1 / np.sqrt(1 + 9 * (f / 110 - 110 / np.maximum(f, 1)) ** 2) + 0.6 / np.sqrt(1 + 16 * (f / 420 - 420 / np.maximum(f, 1)) ** 2) + 0.05
    body = np.fft.irfft(np.fft.rfft(pulses) * pipe / (1 + (f / 1800) ** 2), n)
    wind = np.fft.irfft(np.fft.rfft(rng.standard_normal(n)) / (1 + (f / 900) ** 2), n)
    x = body / np.std(body) + 0.18 * wind / np.std(wind)
    return np.stack([x, x], axis=1) * 0.1


# ---- one take ----

def screen_one(entry):
    path = HERE / entry['file']
    data = path.read_bytes()
    x = measure.decode(path)
    kind = entry['kind']
    out = {'ship': entry['ship'], 'kind': kind, 'take': entry['take'], 'reading': entry['reading'], 'file': entry['file'],
           'sha256': hashlib.sha256(data).hexdigest(), 'bytes': len(data), 'seconds': round(len(x) / RATE, 3),
           'lufs': round(measure.loudness(x), 2), 'peak_db': round(measure.peak_db(x), 2)}
    if kind in ROUND:
        step, click = seam(x, kind)
        out.update(seam_step=round(step, 3), seam_click=round(click, 3), even_db=round(evenness(x, kind), 2))
        loop = x[int(MARGIN * RATE): int((MARGIN + ROUND[kind]) * RATE)]
    else:
        out.update(ends_db=round(ends(x), 1))
        loop = x
    if kind == 'engine':
        score, note = car(loop)
        out.update(car=round(score, 3), car_note_hz=round(note, 1))
    return out, features(loop)


def failures(take, targets, heaviest):
    """What is wrong with one take, in words; nothing if it passes."""
    kind, wrong = take['kind'], []
    if take['bytes'] > heaviest[kind]:
        wrong.append(f"weighs {take['bytes']} bytes, over today's {heaviest[kind]}")
    if abs(take['lufs'] - targets[kind]) > LIMITS['loudness']:
        wrong.append(f"is at {take['lufs']} LUFS, not within {LIMITS['loudness']} of {targets[kind]}")
    if take['peak_db'] > LIMITS['peak']:
        wrong.append(f"peaks at {take['peak_db']} dB")
    if kind in ROUND:
        if max(take['seam_step'], take['seam_click']) > LIMITS['seam']:
            wrong.append(f"joins with a step of {take['seam_step']} and a click of {take['seam_click']} (1 is the largest inside the sound)")
        if take['even_db'] > LIMITS['even'][kind]:
            wrong.append(f"swells and sinks by {take['even_db']} dB")
        if take['seconds'] < ROUND[kind] + 2 * MARGIN:
            wrong.append(f"is {take['seconds']} s, too short to run on")
    else:
        if take['ends_db'] > LIMITS['ends']:
            wrong.append(f"starts or ends at {take['ends_db']} dB under its peak, not at nothing")
        if not 0.4 < take['seconds'] < 10:
            wrong.append(f"is {take['seconds']} s")
    if kind == 'engine' and take['car'] > LIMITS['car']:
        wrong.append(f"has {round(take['car'] * 100)}% of the harmonics of {take['car_note_hz']} Hz standing clear: a car's comb")
    return wrong


def apart(takes, feats):
    """For each kind: the closest two takes of different ships, and for each slot the closest two
    of its own takes."""
    closest, choice = {}, {}
    by_kind = {}
    for take, feat in zip(takes, feats):
        by_kind.setdefault(take['kind'], []).append((take, feat))
    for kind, rows in by_kind.items():
        best = (math.inf, None, None)
        for i, (a, fa) in enumerate(rows):
            for b, fb in rows[i + 1:]:
                d = distance(fa, fb)
                if a['ship'] != b['ship']:
                    if d < best[0]:
                        best = (d, f"{a['ship']}/{kind}-{a['take']}", f"{b['ship']}/{kind}-{b['take']}")
                    for one, other in ((a, b), (b, a)):
                        if d < one.get('nearest_db', math.inf):
                            one['nearest_db'], one['nearest'] = round(d, 2), f"{other['ship']}/{kind}-{other['take']}"
                else:
                    slot = f"{a['ship']}/{kind}"
                    if d < choice.get(slot, (math.inf,))[0]:
                        choice[slot] = (d, a['take'], b['take'])
        closest[kind] = {'db': round(best[0], 2), 'between': [best[1], best[2]]}
    return closest, {slot: {'db': round(d, 2), 'takes': [a, b]} for slot, (d, a, b) in choice.items()}


def fleet_today():
    """The sounds in the fleet today, measured the same way, for comparison: [(take, features)]."""
    rows = []
    for path in sorted(HERE.parent.glob('*/sound/*.mp3')):
        kind = path.stem
        x = measure.decode(path)
        loop = x[int(MARGIN * RATE): int((MARGIN + ROUND[kind]) * RATE)] if kind in ROUND else x
        row = {'ship': path.parent.parent.name, 'kind': kind, 'take': 0, 'lufs': round(measure.loudness(x), 2), 'bytes': path.stat().st_size}
        if kind == 'engine':
            row['car'] = round(car(loop)[0], 3)
        if kind in ROUND:
            step, click = seam(x, kind)
            row.update(seam_step=round(step, 3), seam_click=round(click, 3), even_db=round(evenness(x, kind), 2))
        rows.append((row, features(loop)))
    return rows


def main(argv):
    manifest = json.loads((HERE / 'takes.json').read_text())
    with ProcessPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(screen_one, manifest['takes']))
    takes, feats = [r[0] for r in results], [r[1] for r in results]
    closest, choice = apart(takes, feats)
    failed = {}
    for take in takes:
        wrong = failures(take, manifest['target_lufs'], manifest['heaviest_bytes'])
        take['passes'] = not wrong
        if wrong:
            failed[take['file']] = wrong
    kinds = sorted({take['kind'] for take in takes})
    spread = {kind: round(max(t['lufs'] for t in takes if t['kind'] == kind) - min(t['lufs'] for t in takes if t['kind'] == kind), 2) for kind in kinds}
    summary = {'takes': len(takes), 'passing': sum(take['passes'] for take in takes), 'loudness_spread_lu': spread, 'closest_ships_db': closest,
               'closest_takes_in_a_slot_db': min((c['db'] for c in choice.values()), default=None)}
    for kind, c in closest.items():
        least = LIMITS['apart'] if kind == 'engine' else LIMITS['others']
        if c['db'] < least:
            failed[f'{kind} apart'] = [f"{c['between'][0]} and {c['between'][1]} are {c['db']} dB apart, under {least}"]
    for slot, c in choice.items():
        if c['db'] < LIMITS['choice']:
            failed[f'{slot} choice'] = [f"takes {c['takes'][0]} and {c['takes'][1]} are {c['db']} dB apart: not two choices"]
    for kind, lu in spread.items():
        if lu > 2 * LIMITS['loudness']:
            failed[f'{kind} loudness'] = [f'the takes are {lu} LU apart']
    engines = [t for t in takes if t['kind'] == 'engine']
    if engines:
        summary['car_highest'] = max(t['car'] for t in engines)
        summary['car_reference'] = round(min(car(reference_car(rpm, cyl))[0] for rpm in (900, 1800, 3200) for cyl in (4, 6, 8)), 3)
    loops = [t for t in takes if t['kind'] in ROUND]
    if loops:
        summary['seam_worst'] = max(max(t['seam_step'], t['seam_click']) for t in loops)
    summary['heaviest_over_today'] = max(t['bytes'] - manifest['heaviest_bytes'][t['kind']] for t in takes)
    (HERE / 'screen.json').write_text(json.dumps({'made_by': 'world/ships/sound/screen.py', 'limits': LIMITS, 'summary': summary, 'failed': failed,
                                                  'slots': choice, 'takes': takes}, indent=1) + '\n')
    print(f"screened {len(takes)} takes: {summary['passing']} pass each of their own checks")
    print('  loudness spread by kind (LU):', spread)
    for kind, c in closest.items():
        print(f"  closest two ships, {kind}: {c['db']} dB ({c['between'][0]}, {c['between'][1]})")
    if engines:
        print(f"  car score: highest take {summary['car_highest']}, lowest of nine reference cars {summary['car_reference']}, limit {LIMITS['car']}")
    if loops:
        print(f"  worst seam: {summary['seam_worst']} (1 is the largest step inside the sound)")
    print(f"  heaviest file against today's of its kind: {summary['heaviest_over_today']:+d} bytes")
    if '--fleet' in argv:
        rows = fleet_today()
        for kind in ('engine', 'cabin'):
            mine = [(r, f) for r, f in rows if r['kind'] == kind]
            if not mine:
                continue
            pairs = [distance(fa, fb) for i, (_, fa) in enumerate(mine) for _, fb in mine[i + 1:]]
            print(f"  the fleet's {len(mine)} {kind} sounds today: closest pair {min(pairs):.2f} dB, median {np.median(pairs):.2f}; worst seam {max(max(r['seam_step'], r['seam_click']) for r, _ in mine):.2f}; "
                  f"swell up to {max(r['even_db'] for r, _ in mine):.1f} dB" + (f"; car score up to {max(r['car'] for r, _ in mine):.2f}" if kind == 'engine' else ''))
    for name, wrong in failed.items():
        for line in wrong:
            print(f'FAIL {name}: {line}')
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
