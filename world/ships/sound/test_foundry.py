#!/usr/bin/env python3
# The foundry's own checks: that its tools do what the sounds rest on, and that its measures
# measure. They make sounds in memory and write nothing to the repository.
#
#   python3 world/ships/sound/test_foundry.py
#
# What the takes on disk measure is screen.py's business, and what the page may do with them is
# bridge/audition.test.mjs's; foundry.test.mjs beside this file checks the files themselves.
import math
import pathlib
import shutil
import subprocess
import sys
import tempfile
import unittest

import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import build  # noqa: E402
import dsp  # noqa: E402
import facts  # noqa: E402
import measure  # noqa: E402
import screen  # noqa: E402
import voices  # noqa: E402

RATE = dsp.RATE


def sine(hz, amplitude, seconds=4.0):
    x = amplitude * np.sin(2 * np.pi * hz * np.arange(int(seconds * RATE)) / RATE)
    return np.stack([x, x], axis=1)


class Facts(unittest.TestCase):
    def test_the_twelve_originals_and_no_guest(self):
        catalog = (HERE.parent / 'catalog.js').read_text()
        first = [line.split('id: "')[1].split('"')[0] for line in catalog.splitlines() if 'after: ""' in line]
        self.assertEqual(facts.ORIGINALS, first)
        for guest in ('falcon', 'tardis', 'enterprise', 'serenity'):
            with self.assertRaises(KeyError):
                facts.facts(guest)

    def test_every_ship_has_engines_measured_from_its_own_scripts(self):
        for ship in facts.ORIGINALS:
            f = facts.facts(ship)
            self.assertIn(f['drive'], voices.DRIVE, ship)
            self.assertTrue(f['mains'], ship)
            for e in f['mains']:
                self.assertTrue(0.1 < e['r'] < 2.0, (ship, e))
                self.assertLessEqual(abs(e['x']), f['wide'] / 2 + 0.01, (ship, e))
            self.assertGreater(f['bulk'], 100, ship)
        # A measure read, not copied: these are the scripts' own numbers.
        self.assertEqual([e['r'] for e in facts.facts('mule')['mains']], [1.14, 1.14, 0.665])
        self.assertEqual(facts.facts('anvil')['fan'], {'tip': 0.77, 'blades': 12})
        self.assertEqual(len(facts.facts('manta')['mains']), 4)

    def test_no_two_ships_share_a_voice(self):
        seen = {}
        for ship in facts.ORIGINALS:
            f = facts.facts(ship)
            key = (f['drive'], tuple(sorted(round(e['r'], 3) for e in f['mains'])), round(voices.hull_hz(f), 1))
            self.assertNotIn(key, seen, f'{ship} and {seen.get(key)}')
            seen[key] = ship


class Tools(unittest.TestCase):
    def test_noise_and_tones_close_on_themselves(self):
        n = dsp.samples(1.5)
        rng = dsp.seeded('test')
        x = dsp.noise(n, rng, dsp.hump(120)) + dsp.tone(n, dsp.snap(441.3, n)) * np.exp(0.2 * dsp.slow(n, rng, 0.5, 3))
        steps = np.abs(np.diff(x))
        self.assertLess(abs(x[0] - x[-1]), np.percentile(steps, 99.99), 'the wrap is a step like any other')
        twice = np.concatenate([x, x])
        spectrum = np.abs(np.fft.rfft(twice))
        self.assertLess(spectrum[1::2].max(), 1e-6 * spectrum.max(), 'played twice over it has no pitch but the loop\'s own')
        self.assertNotEqual(dsp.snap(441.3, n), 441.3)
        self.assertAlmostEqual(dsp.snap(441.3, n) * n / RATE, round(441.3 * n / RATE), 9)

    def test_the_file_of_a_loop_holds_it_with_its_margins(self):
        loop = np.arange(1000.0)
        file = dsp.looped(loop, 100 / RATE, 1300 / RATE)
        self.assertEqual(len(file), 1300)
        self.assertTrue(np.array_equal(file[100:1100], loop))
        self.assertTrue(np.array_equal(file[:100], loop[-100:]) and np.array_equal(file[1100:], loop[:200]))

    def test_the_same_words_make_the_same_numbers(self):
        self.assertTrue(np.array_equal(dsp.seeded('mule', 'engine', 0).standard_normal(8), dsp.seeded('mule', 'engine', 0).standard_normal(8)))
        self.assertFalse(np.array_equal(dsp.seeded('mule', 'engine', 0).standard_normal(8), dsp.seeded('mule', 'engine', 1).standard_normal(8)))

    def test_a_ship_too_small_to_roar(self):
        wasp, mule = facts.facts('wasp'), facts.facts('mule')
        self.assertLess(voices.thrust(wasp, wasp['mains'][0]), -5)
        self.assertEqual(voices.thrust(mule, mule['mains'][0]), 0)
        self.assertLess(voices.DRIVE['bell']['sv'] / (2 * 1.14), voices.DRIVE['jet']['sv'] / (2 * 0.27), 'a wide bell roars lower than a small jet')


class Voices(unittest.TestCase):
    def test_an_engine_take_is_a_loop_of_the_length_the_world_plays_and_is_made_the_same_twice(self):
        f = facts.facts('wasp')
        a, b = voices.make(f, 'engine', 0), voices.make(f, 'engine', 0)
        self.assertEqual(a.shape, (dsp.samples(5.25), 2))
        self.assertTrue(np.array_equal(a, b))
        for c in range(2):
            self.assertLess(abs(a[0, c] - a[-1, c]), np.percentile(np.abs(np.diff(a[:, c])), 99.99))
        self.assertFalse(np.array_equal(a, voices.make(f, 'engine', 1)))

    def test_no_machine_tone_is_a_harmonic_of_another_of_its_ship(self):
        # A car is a row of harmonics. No two tones of one ship stand at 2, 3 or 4 times each other
        # unless they are the same engine's blade tone and its one overtone.
        for ship in facts.ORIGINALS:
            pitches = sorted({round(part['hz'], 1) for part in voices.machine(facts.facts(ship)) if part['q'] is None or part['q'] > 20})
            for i, low in enumerate(pitches):
                rows = [high for high in pitches[i + 1:] if min(abs(high / low - k) for k in (2, 3, 4)) < 0.004]
                self.assertLessEqual(len({round(high / low) for high in rows}), 1, (ship, low, rows))   # a pair of engines shares the one overtone

    def test_finished_is_at_its_loudness_and_under_the_ceiling(self):
        x = voices.make(facts.facts('wasp'), 'board', 0)
        y = build.finished(x, 'board')
        self.assertAlmostEqual(measure.loudness(y), build.TARGET['board'], delta=0.15)
        self.assertLessEqual(measure.peak_db(y), build.CEILING + 0.01)


class Measures(unittest.TestCase):
    def test_loudness_reads_the_standards_tone(self):
        # ITU-R BS.1770: a 997 Hz sine at full scale in one channel reads -3.01 LKFS; here it is in both
        # channels 20 dB down, which reads -20.0.
        self.assertAlmostEqual(measure.loudness(sine(997, 0.1)), -20.0, delta=0.1)
        self.assertAlmostEqual(measure.loudness(sine(997, 0.01)), -40.0, delta=0.1)
        self.assertLess(measure.loudness(sine(40, 0.1)), measure.loudness(sine(997, 0.1)) - 5, 'low notes weigh less')

    @unittest.skipUnless(shutil.which('ffmpeg'), 'ffmpeg is not on the path')
    def test_loudness_agrees_with_ffmpegs_meter(self):
        x = build.finished(voices.make(facts.facts('kestrel'), 'engine', 0), 'engine')
        with tempfile.TemporaryDirectory() as folder:
            path = pathlib.Path(folder) / 'tone.wav'
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', str(path)], input=x.astype('<f4').tobytes(), check=True)
            said = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(path), '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
        theirs = float(said.split('I:')[-1].split('LUFS')[0])
        self.assertAlmostEqual(measure.loudness(x), theirs, delta=0.3)

    def test_a_car_is_found_and_what_is_not_a_car_is_not(self):
        for rpm in (900, 1800, 3200):
            for cylinders in (4, 6, 8):
                self.assertGreaterEqual(screen.car(screen.reference_car(rpm, cylinders))[0], 0.75, (rpm, cylinders))
        rng = np.random.Generator(np.random.PCG64(5))
        n = dsp.samples(5.25)
        pink = dsp.noise(n, rng, dsp.tilt(-0.5))
        self.assertLessEqual(screen.car(np.stack([pink, pink], axis=1) * 0.1)[0], 0.17)
        chord = sum(dsp.tone(n, dsp.snap(hz, n)) for hz in (153.0, 262.0, 231.0, 375.0, 50.3)) + 0.5 * pink
        self.assertLessEqual(screen.car(np.stack([chord, chord], axis=1) * 0.05)[0], screen.LIMITS['car'], 'five tones that are no harmonics of one note')
        self.assertGreater(screen.car(screen.reference_car(1500, 4))[0], screen.LIMITS['car'])

    def test_a_car_is_found_at_any_speed_the_hangar_plays(self):
        # The same car played at the hangar's slowest and fastest: the comb slides, and is still found.
        x = screen.reference_car(2000, 4, seconds=8.0)[:, 0]
        for speed in screen.SPEEDS:
            t = np.arange(0, len(x) - 1, speed)
            slid = np.interp(t, np.arange(len(x)), x)[: dsp.samples(5.25)]
            self.assertGreaterEqual(screen.car(np.stack([slid, slid], axis=1))[0], 0.75, speed)

    def test_a_bad_join_is_found_and_a_true_loop_is_not(self):
        n = dsp.samples(5.25)
        rng = dsp.seeded('seam')
        loop = 0.1 * dsp.noise(n, rng, dsp.hump(90, 2, 1.8))
        good = np.stack([dsp.looped(loop, 0.15, 5.55)] * 2, axis=1)
        step, click = screen.seam(good, 'engine')
        self.assertLess(max(step, click), screen.LIMITS['seam'])
        cut = np.concatenate([loop[: n - 2000], loop[: 2000]])           # a loop that does not come round to where it began
        bad = np.stack([dsp.looped(cut, 0.15, 5.55)] * 2, axis=1)
        self.assertGreater(max(screen.seam(bad, 'engine')), screen.LIMITS['seam'])
        self.assertEqual(screen.seam(good[: n], 'engine'), (math.inf, math.inf), 'a file too short to run on')

    def test_two_takes_of_one_recipe_are_close_and_two_ships_are_not(self):
        n = dsp.samples(5.25)
        def feat(shape, seed):
            x = dsp.noise(n, dsp.seeded(seed), shape)
            return screen.features(np.stack([x, x], axis=1) * 0.1)
        low, high = dsp.hump(60, 2, 1.8), dsp.hump(240, 2, 1.8)
        self.assertLess(screen.distance(feat(low, 'a'), feat(low, 'b')), 1.5)
        self.assertGreater(screen.distance(feat(low, 'a'), feat(high, 'a')), screen.LIMITS['apart'] * 2)

    def test_a_sound_that_swells_is_found(self):
        n = dsp.samples(5.25)
        x = 0.1 * dsp.noise(n, dsp.seeded('even'), dsp.hump(200))
        steady = np.stack([dsp.looped(x, 0.15, 5.55)] * 2, axis=1)
        self.assertLess(screen.evenness(steady, 'engine'), 3.0)
        surge = np.stack([dsp.looped(x * (1 + 3 * (np.arange(n) < n // 5)), 0.15, 5.55)] * 2, axis=1)
        self.assertGreater(screen.evenness(surge, 'engine'), screen.LIMITS['even']['engine'])


if __name__ == '__main__':
    unittest.main(verbosity=1)
