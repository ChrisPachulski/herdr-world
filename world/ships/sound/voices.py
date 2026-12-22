# The five sounds of a ship, each worked out from the ship's own facts (facts.py) with the tools
# in dsp.py. Nothing here is a recording, and nothing is modelled on a film's, a show's or a
# game's sound: every number below is either a measure of the ship or a constant of this file
# with its reason beside it.
#
# How a fact becomes a sound:
#   an engine's exit      the pitch its roar is centred on: a jet's noise peaks where its exit's
#                         width and its exhaust's speed put it (a Strouhal number), so a wide bell
#                         roars low and a small nozzle hisses high;
#   an engine's length    one broad resonance, the quarter wave of the gas standing in it;
#   where it sits         which ear it is in: port engines to the left, as seen from astern;
#   how many there are    that many separate voices, never quite in step, so they beat slowly;
#   the drive's kind      what else is heard: a fan's blades, a turbine's whine, a Hall thruster's
#                         ring of tones, the shocks in a rocket's exhaust;
#   the ship's length     the pitch its hull hums at, and how heavy everything struck sounds;
#   its bulk              how low and how long its thuds and its kick are.
#
# Why no ship here sounds like a car (the first round of sounds was thrown out for that): a car
# is a row of evenly spaced harmonics on a low note, pulsing at the firing rate, and it slides
# up and down as the engine does. So nothing here has harmonics: a tone stands alone or with
# partners at ratios taken from the ship's measures, never at 2, 3, 4 times; every flutter is
# random, never a pulse train; and screen.py measures both on every take.
#
# Each sound is made in four takes, four readings of the same facts (READINGS), for the owner
# to choose between.
import math

import numpy as np

from dsp import (RATE, seeded, samples, rms, db, hump, band, ring, tilt, both, plus, noise, slow, snap, tone, filtered,
                 clicks, curve, ease, swell, sweep, swept_noise, struck, room, faded, placed, wide, around)

ROUND = {'cabin': 9.0, 'engine': 5.25}              # world/sound.js ROUND: the two that run on
MARGIN = 0.15                                       # world/sound.js MARGIN
LONG = {'cabin': 9.30, 'engine': 5.55, 'board': 3.48, 'launch': 6.0, 'jump': 5.0}   # seconds: no longer than the files there today
KINDS = ['cabin', 'engine', 'launch', 'jump', 'board']

# The four takes. `pitch` moves the roar's centre, the others are dB on a layer, `stir` scales
# how much the level wanders and `fall` tips the roar's top down (+) or up (-). No take moves
# what the ship's measures fix: an engine's resonance and its machinery's pitches stay put, so
# every take of a ship is that ship.
READINGS = [
    {'name': 'as measured', 'pitch': 1.0, 'roar': 0, 'body': 0, 'tones': 0, 'crackle': 0, 'air': 0, 'stir': 1.0, 'fall': 0.0},
    {'name': 'heavier', 'pitch': 0.88, 'roar': 1, 'body': 4, 'tones': -4, 'crackle': -3, 'air': -5, 'stir': 0.7, 'fall': 0.3},
    {'name': 'more machine', 'pitch': 1.0, 'roar': -6, 'body': 2, 'tones': 7, 'crackle': -6, 'air': -2, 'stir': 0.8, 'fall': 0.1},
    {'name': 'more air', 'pitch': 1.06, 'roar': 0, 'body': -2, 'tones': -2, 'crackle': 9, 'air': 10, 'stir': 1.2, 'fall': -0.7},
]

# Each kind of drive. `sv` is the Strouhal number times the exhaust's speed in m/s: a roar peaks
# at sv / (the exit's width). A rocket's exhaust is far faster than a jet's but its roar peaks at
# a far lower Strouhal number (about 0.025 against 0.2), which is why a big bell is so deep.
# `gas` is the speed of sound in what fills the engine, for its resonance. `rise` and `fall` are
# the roar's slopes below and above its peak. `crackle` is the level of the shocks in the
# exhaust under the roar (None: it has none), `stir` how many dB its level wanders by, `air`
# the level of the thin top of the exhaust: a small jet is mostly that, a soft glow has none.
DRIVE = {
    'bell': {'sv': 70, 'gas': 1100, 'rise': 2.0, 'fall': 2.0, 'crackle': -22, 'stir': 1.6, 'air': -34},
    'burner': {'sv': 160, 'gas': 800, 'rise': 2.0, 'fall': 1.5, 'crackle': -22, 'stir': 1.8, 'air': -24},
    'jet': {'sv': 100, 'gas': 600, 'rise': 2.0, 'fall': 1.5, 'crackle': None, 'stir': 1.2, 'air': -20},
    'pipe': {'sv': 80, 'gas': 500, 'rise': 2.0, 'fall': 2.0, 'crackle': None, 'stir': 1.0, 'air': -34},
    'fan': {'sv': 55, 'gas': 340, 'rise': 1.5, 'fall': 1.7, 'crackle': None, 'stir': 1.0, 'air': -28},
    'hall': {'sv': 70, 'gas': 1100, 'rise': 2.0, 'fall': 1.9, 'crackle': None, 'stir': 0.8, 'air': -20},
    'glow': {'sv': 90, 'gas': 500, 'rise': 2.0, 'fall': 2.1, 'crackle': None, 'stir': 0.8, 'air': -31},
    'core': {'sv': 70, 'gas': 1100, 'rise': 2.0, 'fall': 1.9, 'crackle': -28, 'stir': 1.2, 'air': -34},
}
NEAR = -0.6       # how far a roar's top is tipped up when the ship is close by, lifting off the deck or leaving: the engine heard in flight is far off and dull
HULL = 1100.0     # a hull's hum is this over its longest measure, in Hz: 42 Hz for the Mule, 117 for the Wasp
TIP = 240.0       # m/s a fan's blade tips move at, for its blade-pass tone
WHINE = 950.0     # a turbine's whine is this over its exit's radius, in Hz: the smaller the engine the higher


def weight(f):
    """How heavy the ship is against a middling one: 0.5 for the Wasp, 1.3 for the Tug."""
    return (f['bulk'] / 2000.0) ** (1 / 3)


def hull_hz(f):
    return HULL / max(f['long'], f['wide'], f['tall'])


def roaring(f):
    """The engines that roar. A Hall thruster's plume makes no roar: it hisses and sings."""
    return [e for e in f['mains'] if e.get('kind') != 'ring']


def roar_shape(f, e, look, pitch=1.0, close=0.0):
    """The spectrum of one engine's roar. `close` tips its top down, for an engine going away."""
    d = DRIVE[f['drive']]
    peak = d['sv'] / (2 * e['r']) * look['pitch'] * pitch
    open_ = (e['r'] / e['throat']) ** 2 if e.get('throat') and f['drive'] in ('bell', 'core') else 4.0
    shape = hump(peak, d['rise'], d['fall'] - 0.08 * (open_ - 4.0) + look['fall'] + close)   # a bell that opens wide throws faster gas: a brighter roar
    if e.get('long'):
        shape = both(shape, plus((1.0, tilt(0.0)), (6.0, ring(resonance(f, e) * pitch, min(8.0, 2 + 3 * e['long'])))))
    return shape


def resonance(f, e):
    """The note of an engine's length: the gas in it standing as a quarter wave, or the first of
    its odd modes that is high enough to hear (70 Hz). The longer the engine the sharper."""
    quarter = DRIVE[f['drive']]['gas'] / (4 * e['long'])
    mode = 1
    while quarter * mode < 70:
        mode += 2
    return quarter * mode


def thrust(f, e):
    """How much of the sound is the engine's roar, in dB: an exit under 0.6 m across the radius
    moves too little gas to roar, and what is heard of a small engine is its machinery."""
    return max(-10.0, min(0.0, 20 * math.log10(e['r'] / 0.6)))


def fine(e):
    """How fine an engine's exhaust is against a middling one's: the smaller the exit, the higher
    its shocks and its hiss sit."""
    return min(1.6, 0.75 / e['r'])


def torn_shape(e):
    return both(band(250 * fine(e), 3000 * fine(e), 2), tilt(-0.4))


def crackle(f, e):
    """The level of the shocks in a rocket's exhaust: the wider its bell opens from its throat,
    the faster the gas and the more it tears. Where the scripts measure no throat, a middling one."""
    base = DRIVE[f['drive']]['crackle']
    if e.get('throat') and f['drive'] in ('bell', 'core'):                 # a burner's nozzle is no bell: it tears as it is
        return base - 6 + 1.4 * (e['r'] / e['throat']) ** 2
    return base


def machine(f):
    """The tones of the ship's machinery: [{hz, db, pan, q}]. `q` None is a pure tone, a number a
    band of noise that sharp, which is a tone with breath in it. Every pitch is a measure of the
    ship over a constant, and partners are never at whole-number ratios."""
    half = f['wide'] / 2
    drive, out = f['drive'], []
    mains = f['mains']
    if drive == 'jet':
        for i, e in enumerate(mains):
            hz = WHINE / e['r'] * (1 + 0.004 * (i - 0.5))
            out += [{'hz': hz, 'db': -13, 'pan': 0.7 * e['x'] / half, 'q': 90}, {'hz': hz * 0.381, 'db': -20, 'pan': 0.7 * e['x'] / half, 'q': 40}]
    elif drive == 'burner':
        e = mains[0]
        out += [{'hz': WHINE / e['r'], 'db': -13, 'pan': 0.0, 'q': 80},
                {'hz': DRIVE['burner']['gas'] / (4 * f['spool']), 'db': -11, 'pan': 0.0, 'q': 9}]   # the howl of the duct from turbine to lip
    elif drive == 'fan':
        for i, e in enumerate(mains):
            pass_hz = f['fan']['blades'] * TIP / (2 * math.pi * f['fan']['tip']) * (1 + 0.0016 * (i - 0.5))
            out += [{'hz': pass_hz, 'db': -9, 'pan': 0.8 * e['x'] / half, 'q': None}, {'hz': pass_hz, 'db': -12, 'pan': 0.8 * e['x'] / half, 'q': 60},
                    {'hz': pass_hz * 2, 'db': -21, 'pan': 0.8 * e['x'] / half, 'q': 70},
                    {'hz': pass_hz, 'db': -6, 'pan': 0.8 * e['x'] / half, 'q': 1.4}]   # the rush of the blades themselves
    elif drive == 'hall':
        rings = [e for e in mains if e.get('kind') == 'ring']
        base = 230.0 / (sum(rings[0]['channel']) / 2)                      # the channel's middle radius sets the note
        for i, e in enumerate(rings):                                      # upper and lower on each side: two close pairs, the pairs 1.193 apart
            out.append({'hz': base * (1.0, 1.193)[i % 2] * (1 + 0.0035 * (i // 2)), 'db': -11, 'pan': 0.75 * e['x'] / half, 'q': None})
        out.append({'hz': 340.0 * 4 / (2 * math.pi * f['ring']), 'db': -7, 'pan': 0.0, 'q': None})   # the ring on its four spokes
    elif drive == 'glow':
        for i, e in enumerate(mains):
            out.append({'hz': 110.0 / e['r'] * (1 + 0.003 * (i % 2)), 'db': -6 if e.get('kind') == 'hull' else -9, 'pan': 0.75 * e['x'] / half, 'q': None})
    elif drive == 'pipe':
        for i, e in enumerate(mains):
            hz = 3 * DRIVE['pipe']['gas'] / (4 * e['long']) * (0.985, 1.0, 1.013, 1.031)[i % 4]
            out.append({'hz': hz, 'db': -5, 'pan': 0.8 * e['x'] / half, 'q': 30})
    elif drive == 'core':
        for i, radius in enumerate(f['platters']):                         # each platter sings at its own size: a chord of five
            out.append({'hz': 900.0 / radius * (1 + 0.004 * (i // 3)), 'db': -8, 'pan': (i - 2) / 3.0, 'q': None})
    elif drive == 'bell':
        for e in mains:
            if e.get('throat'):                                            # a turbopump heard through the frame, where the throat is measured
                out.append({'hz': 300.0 / e['throat'], 'db': -20, 'pan': 0.6 * e['x'] / half, 'q': 50})
        if f.get('pump'):                                                  # the Tug's powerheads, out in the open on the thrust frame
            out += [{'hz': 300.0 / f['pump'], 'db': -12, 'pan': 0.6 * e['x'] / half, 'q': 40} for e in mains[::2]]
        if f.get('tank'):                                                  # and its furnace tank: the fire in it, at the note of the tank's width
            out.append({'hz': 1.84 * 600.0 / (2 * math.pi * f['tank']['r']), 'db': -1, 'pan': 0.3, 'q': 3})
        if f.get('pods'):                                                  # the Mule's pods are hollow boxes, and drum at their three sizes
            out += [{'hz': 340.0 / (2 * side), 'db': -2, 'pan': (-0.4, 0.0, 0.4)[i], 'q': 10} for i, side in enumerate(f['pods']['box'])]
        if f.get('prongs'):                                                # the Trident's fork sings: a long prong and two shorter, never quite alike
            out += [{'hz': 3300.0 / long * (1 + 0.003 * i), 'db': -6, 'pan': (0.0, 0.5, -0.5)[i], 'q': None} for i, long in enumerate(f['prongs'])]
        if f.get('verniers'):                                              # the Heron's three verniers: small exits, so a roar far up
            out.append({'hz': DRIVE['bell']['sv'] / (2 * f['verniers']['r']), 'db': -8, 'pan': 0.0, 'q': 1.2})
    return out


def voiced(n, rng, part, look, loop=True, glide=None):
    """One of the ship's machine tones as a stereo voice, wandering a little so it never stands
    still. `glide` (an array of n factors) moves its pitch, for a sound heard once."""
    level = db(part['db'] + look['tones'])
    if glide is not None:
        hz = part['hz'] * glide
        mono = sweep(n, hz) if part['q'] is None else swept_noise(n, rng, hz, part['hz'] / part['q'] * 2)
    elif part['q'] is None:
        mono = tone(n, snap(part['hz'], n) if loop else part['hz'], rng.uniform(0, 6.28), slow(n, rng, 0.1, 1.2), 0.9)
        mono = mono * np.exp(0.07 * slow(n, rng, 0.1, 1.5))
    else:
        mono = noise(n, rng, ring(part['hz'], part['q'])) * np.exp(0.1 * slow(n, rng, 0.1, 2.0))
    return level * placed(mono / rms(mono), part['pan'])


# ---- the engine: runs on, heard from the ship itself ----

def engine(f, take):
    n = samples(ROUND['engine'])
    look, d = READINGS[take], DRIVE[f['drive']]
    rng = seeded(f['id'], 'engine', take)
    half, engines = f['wide'] / 2, roaring(f)
    biggest = max(e['r'] for e in engines)
    out = np.zeros((n, 2))
    quiet = {'hall': -9, 'core': -9, 'glow': -6}.get(f['drive'], 0)        # the roar is not the main thing on these
    for e in engines:
        shape = roar_shape(f, e, look)
        stir = np.exp(0.115 * d['stir'] * look['stir'] * slow(n, rng, 0.15, 2.5))
        if f['drive'] == 'burner':                                         # a burner flutters, never evenly
            stir = stir * np.exp(0.14 * slow(n, rng, 5, 22))
        level = db(20 * math.log10(e['r'] / biggest) + thrust(f, e) + look['roar'] + quiet)
        out += level * placed(noise(n, rng, shape) * stir, 0.7 * e['x'] / half)
        out += level * 0.6 * wide(noise(n, rng, shape), noise(n, rng, shape), 0.8) * stir[:, None]
        if d['crackle'] is not None:
            torn = clicks(n, rng, 45, torn_shape(e)) * stir ** 2
            out += level * db(crackle(f, e) + look['crackle']) * placed(torn, 0.7 * e['x'] / half)
    # The hull's own hum, felt more than heard: a narrow band of noise at its pitch and a tone under it.
    hull = hull_hz(f) * (0.9 if look['pitch'] < 1 else 1.0)
    out += db(-4 + look['body']) * wide(noise(n, rng, ring(hull, 30)), noise(n, rng, ring(hull, 30)), 0.6)
    out += db(-8 + look['body']) * placed(tone(n, snap(hull, n), rng.uniform(0, 6.28), slow(n, rng, 0.1, 0.8), 0.6), 0.0)
    for part in machine(f):
        out += voiced(n, rng, part, look)
    # Air: the thin top of any exhaust. A Hall thruster is mostly this.
    thin = both(band(2200 * fine(engines[0]), 9000 * fine(engines[0]), 2), tilt(-0.5))
    hiss = wide(noise(n, rng, thin), noise(n, rng, thin), 0.9)
    out += db(d['air'] + look['air']) * hiss * np.exp(0.12 * look['stir'] * slow(n, rng, 0.15, 3))[:, None]
    return out


# ---- the cabin: runs on, heard all round while aboard ----

def cabin(f, take):
    n = samples(ROUND['cabin'])
    look = READINGS[take]
    rng = seeded(f['id'], 'cabin', take)
    w = weight(f)
    out = np.zeros((n, 2))
    # The air system: a wash, lower and duller in a big ship, and the thin hiss of its outlets.
    # It is the least of what is heard: a cabin is known by its machinery, not by its air.
    top = 520.0 * w ** -1.2 * look['pitch']
    vent = both(band(60, top, 1), tilt(-0.8))
    out += db(-8 + look['roar'] + 0.2 * look['air']) * wide(noise(n, rng, vent), noise(n, rng, vent), 0.9) * np.exp(0.09 * look['stir'] * slow(n, rng, 0.1, 0.6))[:, None]
    outlet = both(band(1400 / w ** 0.5, 6500, 2), tilt(-0.6))
    out += db(-28 + look['air']) * wide(noise(n, rng, outlet), noise(n, rng, outlet), 1.0) * np.exp(0.12 * slow(n, rng, 0.1, 0.8))[:, None]
    # The hull's hum, come through the structure.
    hull = hull_hz(f) * (0.9 if look['pitch'] < 1 else 1.0)
    out += db(-9 + look['body']) * wide(noise(n, rng, ring(hull, 9)), noise(n, rng, ring(hull, 9)), 0.7)   # broad: a narrow band swells and fades by itself
    out += db(-9 + look['body']) * placed(tone(n, snap(hull, n), rng.uniform(0, 6.28), slow(n, rng, 0.1, 0.5), 0.5), 0.0)
    # The ship's machinery at rest, as its engine has it but through the frame: this is the cabin's own note.
    for part in machine(f):
        far = dict(part, db=part['db'] - 5, pan=part['pan'] * 0.5, q=None if part['q'] is None else min(part['q'], 10))
        out += filtered_stereo(voiced(n, rng, far, look), band(20, 2600, 1))
    out += db(6 + look['tones']) * manner(f, n, rng, look)
    # Each reading leans the whole room a little, so four takes are four rooms: the heavier one duller,
    # the machine's and the airy one brighter. A filter round the loop, so it still closes.
    lean = {'heavier': -0.18, 'more machine': 0.12, 'more air': 0.22}.get(look['name'], 0.0)
    if lean:
        out = filtered_stereo(out, tilt(lean, 300.0))
    return np.stack([around(out[:, 0], rng, 0.12)[:, 0], around(out[:, 1], rng, 0.12)[:, 1]], axis=1)


def filtered_stereo(x, shape):
    return np.stack([filtered(x[:, 0], shape), filtered(x[:, 1], shape)], axis=1)


def pings(n, rng, rate, lo, hi, decay, level=1.0, loop=True):
    """Small things ticking and ringing at random: enough of them that the loop has no one
    event to know it by."""
    count = max(3, rng.poisson(rate * n / RATE))
    out = np.zeros((n, 2))
    length = min(n, samples(decay * 3))
    t = np.arange(length) / RATE
    for _ in range(count):
        hz = math.exp(rng.uniform(math.log(lo), math.log(hi)))
        one = np.sin(2 * np.pi * hz * t) * np.exp(-6.9 * t / decay) * np.minimum(1, t / 0.0005) * math.exp(0.5 * rng.standard_normal())
        at = int(rng.integers(0, n))
        index = (at + np.arange(length)) % n if loop else None
        pan = rng.uniform(-0.8, 0.8)
        both_ears = level * placed(one, pan)
        if loop:
            np.add.at(out, index, both_ears)
        else:
            end = min(n, at + length)
            out[at:end] += both_ears[: end - at]
    return out


def manner(f, n, rng, look):
    """What is this ship's alone when it is quiet inside, from what it is and does. All of it is
    under the air system's wash."""
    ship, w = f['id'], weight(f)
    if ship == 'kestrel':      # a courier's two seats under glass: the avionics' fans
        fans = wide(noise(n, rng, ring(1180, 14)), noise(n, rng, ring(1215, 14)), 1.0)
        return db(-23) * fans
    if ship == 'mule':         # six pods on their hangers: the frame taking up, low and slow
        long, across, _ = f['pods']['box']
        groan = noise(n, rng, plus((1, ring(340.0 / long, 8)), (0.7, ring(340.0 / across, 9)))) * np.exp(0.18 * slow(n, rng, 0.1, 0.45))
        return db(-13) * around(groan, rng, 0.3)
    if ship == 'lancer':       # one seat, shut in: the breathing air, coming and going
        air = noise(n, rng, both(band(2600, 7500, 2), tilt(-0.3))) * (0.78 + 0.22 * np.sin(2 * np.pi * 2 * np.arange(n) / n))
        return db(-17) * around(air, rng, 0.2)
    if ship == 'halo':         # the ring standing round the seat: it hums on its spokes
        return db(-12) * placed(tone(n, snap(340.0 * 4 / (2 * math.pi * f['ring']), n), 0.0, slow(n, rng, 0.1, 0.4), 0.4), 0.0)
    if ship == 'twinhull':     # two hulls: each side's air has its own note
        return db(-17) * np.stack([noise(n, rng, ring(310, 8)), noise(n, rng, ring(262, 8))], axis=1)
    if ship == 'anvil':        # a troop bay: harness and racks, never quite still
        return pings(n, rng, 5.0, 1800, 5200, 0.05, db(-25)) + db(-22) * around(noise(n, rng, ring(480, 8)), rng, 0.3)
    if ship == 'tug':          # the engine room under the working deck, and the furnace tank
        throb = tone(n, snap(hull_hz(f) * 1.47, n)) * (1 + 0.25 * np.sin(2 * np.pi * 3 * np.arange(n) / n))
        furnace = noise(n, rng, band(70, 210, 2)) * np.exp(0.12 * slow(n, rng, 0.1, 1.0))
        return db(-13) * placed(throb, -0.2) + db(-11) * around(furnace, rng, 0.3)
    if ship == 'manta':        # the wing all round the seat: a wide, soft hollow
        return db(-14) * wide(noise(n, rng, ring(168, 6)), noise(n, rng, ring(176, 6)), 1.0)
    if ship == 'spindle':      # the core idling with a slow pulse, the platters indexing a notch now and then
        pulse = (0.8 + 0.2 * np.sin(2 * np.pi * 2 * np.arange(n) / n))[:, None]
        chord = sum(placed(tone(n, snap(900.0 / radius / 2, n), rng.uniform(0, 6.28)), (i - 2) / 3.0) for i, radius in enumerate(f['platters']))
        return db(-21) * chord * pulse + pings(n, rng, 1.6, 700, 1500, 0.03, db(-24))
    if ship == 'heron':        # a tail-sitter's tanks under the decks, ticking as they settle
        sings = noise(n, rng, ring(3 * 340.0 / (2 * f['tank_tall']), 10)) * np.exp(0.12 * slow(n, rng, 0.1, 0.5))   # the tank section as a pipe, at its third mode
        return pings(n, rng, 2.2, 1500, 4200, 0.22, db(-26)) + db(-14) * around(sings, rng, 0.3)
    if ship == 'wasp':         # a tub with a lid on: one small fan close by the ear
        return db(-15) * placed(noise(n, rng, ring(2850, 20)), 0.25) + db(-19) * placed(noise(n, rng, ring(1090, 14)), -0.3)
    if ship == 'trident':      # a survey ship's instruments: a scanner's hum and its returns
        return db(-17) * around(noise(n, rng, ring(415, 14)), rng, 0.2) + pings(n, rng, 1.3, 2400, 3900, 0.12, db(-26))
    return np.zeros((n, 2))


# ---- sounds heard once ----

def gate(n, at, long, into=0.05, out=0.15):
    """1 from `at` for `long` seconds, eased in and out."""
    return ease(n, at, at + into) * (1 - ease(n, at + long - out, at + long))


def hiss(n, rng, at, long, lo, hi):
    """Air let go: a burst that dies away."""
    return noise(n, rng, both(band(lo, hi, 2), tilt(-0.3))) * swell(n, at + 0.012, 0.012, long)


def servo(n, rng, at, long, start, end, breath=0.7):
    """A motor driving something: a whirr with its note in it, gliding from `start` to `end` Hz,
    and the gear it turns a little under three times higher (never a whole number of times, so
    it is a machine and not a whistle)."""
    hz = curve(n, [(at, start * 0.6), (at + 0.12 * long, start), (at + 0.85 * long, end), (at + long, end * 0.7)])
    whirr = breath * swept_noise(n, rng, hz, start * 0.3) + (1 - breath) * sweep(n, hz) * np.exp(0.2 * noise(n, rng, band(8, 40, 2)))
    gear = 0.3 * swept_noise(n, rng, hz * 2.76, start * 0.5)
    return (whirr + gear) * gate(n, at, long, 0.06, 0.12)


def groan(n, rng, at, long, start, end):
    """Something heavy moving on oil: low, and never quite smooth."""
    hz = curve(n, [(at, start), (at + long, end)])
    grip = np.exp(0.45 * noise(n, rng, band(6, 28, 2)))
    return swept_noise(n, rng, hz, start * 0.35) * grip * gate(n, at, long, 0.1, 0.2)


def slide(n, rng, at, long, lo, hi):
    """Metal sliding in its guides."""
    return noise(n, rng, band(lo, hi, 2)) * np.exp(0.3 * noise(n, rng, band(10, 60, 2))) * gate(n, at, long, 0.03, 0.06)


def thud(n, rng, at, heavy):
    """Something heavy coming to rest, `heavy` times a middling ship's."""
    base = 62.0 / heavy
    knock = struck(n, at, rng, [(base, 1.0), (base * 1.62, 0.6), (base * 2.47, 0.35), (base * 3.9, 0.15)], 0.28 * heavy, 0.004)
    drop = np.zeros(n)
    start = samples(at)
    t = np.arange(n - start) / RATE
    drop[start:] = np.sin(2 * np.pi * np.cumsum(base * (0.7 + 0.9 * np.exp(-t / 0.05))) / RATE) * np.exp(-6.9 * t / (0.35 * heavy)) * np.minimum(1, t / 0.002)
    return knock + 0.9 * drop


def clack(n, rng, at, size=1.0):
    """A latch going home."""
    base = 520.0 / size
    return struck(n, at, rng, [(base, 1.0), (base * 1.83, 0.7), (base * 2.91, 0.5), (base * 4.37, 0.3)], 0.06 * size, 0.0012)


def clang(n, rng, at, size=1.0):
    """A plate of steel struck: partials no string would have."""
    base = 210.0 / size
    return struck(n, at, rng, [(base, 1.0), (base * 1.59, 0.8), (base * 2.14, 0.7), (base * 2.83, 0.5), (base * 3.41, 0.4), (base * 5.2, 0.25)], 0.7 * size, 0.0015)


def rattle(n, rng, at, long, rate, size=1.0, quicken=0.0):
    """A run of small knocks, unevenly timed, getting faster if `quicken`."""
    out, t = np.zeros(n), at
    while t < at + long:
        out += clack(n, rng, t, size * rng.uniform(0.7, 1.1)) * rng.uniform(0.4, 1.0)
        gap = 1.0 / (rate * (1 + quicken * (t - at) / long))
        t += gap * rng.uniform(0.7, 1.3)
    return out


def board(f, take):
    """The way in and out. Which it is comes from the ship's own file (facts.py `way_in`); how
    heavy it sounds from the ship's bulk."""
    n = samples(LONG['board'])
    look = READINGS[take]
    rng = seeded(f['id'], 'board', take)
    w = weight(f) / look['pitch'] ** 1.5          # the heavier reading is a bigger ship's
    motor, air, heavy = db(look['tones']), db(look['air']), db(look['body'])
    way, ship = f['way_in'], f['id']
    x = np.zeros(n)
    if way == 'canopy' and ship == 'wasp':        # a one-piece lid on a small tub: unlatch, a short lift, and shut
        x += clack(n, rng, 0.06, 0.6) * 0.5 + air * 0.5 * hiss(n, rng, 0.1, 0.35, 3500, 11000)
        x += motor * 0.5 * servo(n, rng, 0.2, 0.75, 620, 880)
        x += heavy * 0.8 * thud(n, rng, 1.08, w) + clack(n, rng, 1.1, 0.55)
    elif way == 'canopy':
        if ship == 'kestrel':                     # the ladder slides out of its bay, the canopy swings over and comes down
            x += 0.5 * slide(n, rng, 0.05, 0.5, 900, 4200) + 0.6 * clack(n, rng, 0.56, 0.9)
            seal, lift, shut, note = 0.7, (0.85, 1.35), 2.4, (340, 470)
        elif ship == 'lancer':                    # a door in the flank, the ladder telescoping down, the canopy up and over
            x += 0.7 * clack(n, rng, 0.05, 0.8) + 0.4 * slide(n, rng, 0.12, 0.3, 1400, 5200) + 0.45 * slide(n, rng, 0.5, 0.25, 1700, 6000) + 0.6 * clack(n, rng, 0.77, 0.7)
            seal, lift, shut, note = 0.9, (1.0, 1.15), 2.35, (430, 640)
        elif ship == 'halo':                      # the ladder comes out in six sections, the canopy lifts onto its stay
            for i in range(6):
                x += 0.5 * clack(n, rng, 0.06 + 0.11 * i, 0.75 + 0.03 * i)
            x += 0.3 * slide(n, rng, 0.05, 0.7, 1100, 4800)
            seal, lift, shut, note = 0.85, (1.0, 1.3), 2.5, (290, 390)
        else:                                     # the Manta: a ladder out of the leading edge, the canopy tipping up on its back hinge
            x += 0.5 * slide(n, rng, 0.05, 0.6, 700, 3600) + 0.6 * clack(n, rng, 0.66, 1.0)
            seal, lift, shut, note = 0.8, (0.95, 1.45), 2.6, (250, 330)
        x += air * 0.8 * hiss(n, rng, seal, 0.4, 2600, 10000)
        x += motor * 0.6 * servo(n, rng, lift[0], lift[1], note[0], note[1])
        x += heavy * 0.9 * thud(n, rng, shut, w) + 0.8 * clack(n, rng, shut + 0.03, 0.8)
        x += air * 0.35 * hiss(n, rng, shut + 0.05, 0.3, 1800, 7000)
    elif way == 'stair':                          # a stair swung down on its rams until its foot is on the deck
        low = (85, 60) if ship == 'mule' else (120, 92)
        x += 0.6 * clack(n, rng, 0.05, 1.1) + air * 0.5 * hiss(n, rng, 0.08, 0.5, 1500, 8000)
        x += motor * 1.0 * groan(n, rng, 0.2, 1.75, low[0], low[1]) + motor * 0.35 * servo(n, rng, 0.2, 1.75, low[0] * 4.3, low[1] * 4.1, 0.8)
        x += heavy * 1.1 * thud(n, rng, 1.98, w) + 0.5 * clang(n, rng, 2.0, 0.8 * w)
        x += 0.5 * clack(n, rng, 2.3, 0.9)
        if ship == 'twinhull':                    # an airstair: its treads settle one after another
            x += 0.25 * rattle(n, rng, 2.05, 0.35, 16, 0.6)
    elif way == 'ramp':                           # the upper door lifts, the ramp comes down on the deck
        x += 0.7 * clack(n, rng, 0.05, 1.3) + motor * 0.5 * servo(n, rng, 0.1, 0.9, 210, 300)
        x += air * 0.6 * hiss(n, rng, 0.9, 0.7, 900, 6000)
        x += motor * 1.1 * groan(n, rng, 0.85, 1.6, 70, 48)
        x += heavy * 1.3 * thud(n, rng, 2.45, w * 1.15) + 0.7 * clang(n, rng, 2.47, 1.2 * w) + 0.3 * rattle(n, rng, 2.5, 0.3, 22, 0.8)
    elif way == 'door':                           # a steel door: the handle, the hinges, and it lies back against the wall
        x += 0.9 * clack(n, rng, 0.05, 1.2) + 0.6 * clack(n, rng, 0.2, 1.0)
        x += motor * 0.7 * groan(n, rng, 0.3, 0.95, 190, 150) + motor * 0.2 * servo(n, rng, 0.35, 0.85, 1250, 1100, 0.2)
        x += heavy * 1.0 * clang(n, rng, 1.32, 1.1 * w) + heavy * 0.7 * thud(n, rng, 1.32, w)
    elif way == 'lift':                           # a pad drawn up on three threads into the hull
        for i, hz in enumerate((262.0, 330.0, 416.0)):   # three threads: three notes rising together, none a multiple of another
            x += motor * 0.33 * sweep(n, curve(n, [(0.1, hz * 0.84), (2.2, hz)]) * (1 + 0.002 * i)) * gate(n, 0.1 + 0.05 * i, 2.4, 0.3, 0.5)
        x += air * 0.5 * swept_noise(n, rng, curve(n, [(0.1, 500), (2.3, 1500)]), 900) * gate(n, 0.1, 2.4, 0.4, 0.4)
        x += heavy * 0.7 * thud(n, rng, 2.5, w * 0.8) + 0.5 * struck(n, 2.52, rng, [(1180, 1.0), (1766, 0.6), (2950, 0.3)], 0.5)
    elif way == 'cage':                           # a cage wound up the side on four falls, then the hatch door drops as a gangway
        x += 0.6 * clack(n, rng, 0.05, 0.9) + motor * 0.8 * servo(n, rng, 0.15, 1.75, 150, 205, 0.6)
        x += 0.22 * rattle(n, rng, 0.2, 1.65, 13, 0.5)
        x += 0.8 * clang(n, rng, 1.95, 0.6 * w) + motor * 0.6 * groan(n, rng, 2.1, 0.55, 140, 100)
        x += heavy * 1.0 * thud(n, rng, 2.68, w * 0.8) + 0.6 * clack(n, rng, 2.7, 1.0)
    elif way == 'hatch':                          # the hatch swings open, a porch slides out under its sill, a ladder runs down
        x += air * 0.7 * hiss(n, rng, 0.05, 0.4, 1200, 9000) + 0.7 * clack(n, rng, 0.07, 1.1)
        x += motor * 0.6 * groan(n, rng, 0.25, 0.7, 170, 130)
        x += 0.6 * slide(n, rng, 1.0, 0.55, 500, 3000) + 0.8 * clack(n, rng, 1.57, 1.1)
        x += 0.35 * rattle(n, rng, 1.75, 0.6, 14, 0.7, quicken=1.5) + heavy * 0.8 * thud(n, rng, 2.42, w * 0.7)
    wet = room(np.concatenate([x, np.zeros(samples(0.6))]), rng, 0.55, band(150, 5000, 1), 0.22)[:n]   # the hall it stands in
    return faded(around(tipped(wet, look), rng, 0.15), 0.003, 0.08)


def tipped(x, look):
    """A sound heard once, tipped darker or brighter as the take reads it: the heavier take falls
    away toward the top, the airy one rises."""
    lean = {'heavier': -0.22, 'more air': 0.2}.get(look['name'], 0.0)
    if not lean:
        return x
    shape = tilt(lean, 400.0)
    return filtered(x, shape) if x.ndim == 1 else filtered_stereo(x, shape)


def launch(f, take):
    """As it winds up and lifts off. world/sound.js brings the engine up under this over four
    seconds and the ship lifts then, so this builds to a kick at four seconds and is gone by six."""
    n = samples(LONG['launch'])
    look, d = READINGS[take], DRIVE[f['drive']]
    rng = seeded(f['id'], 'launch', take)
    half, w, ship = f['wide'] / 2, weight(f) / look['pitch'], f['id']
    engines = roaring(f)
    biggest = max(e['r'] for e in engines)
    out = np.zeros((n, 2))
    lift = 4.0
    # The machinery spooling up: each of its tones climbs to its pitch, one engine after another.
    climb = np.exp(curve(n, [(0.0, math.log(0.32)), (lift - 0.2, 0.0), (LONG['launch'], math.log(1.05))]))
    parts = machine(f)
    for i, part in enumerate(parts):
        late = 0.25 * i / max(1, len(parts) - 1) if len(parts) > 1 else 0.0
        level = curve(n, [(late, 0.0), (late + 0.5, 0.35), (lift, 1.0), (lift + 0.8, 0.8), (LONG['launch'] - 0.1, 0.0)])
        out += voiced(n, rng, dict(part, db=part['db'] + 6), look, loop=False, glide=climb) * level[:, None]
    if not parts or f['drive'] == 'bell':         # a rocket has no fan to spool: its pumps run up
        pump = swept_noise(n, rng, 140 * climb ** 1.6 / w + 60, 90) * curve(n, [(0.1, 0.0), (0.8, 0.5), (lift, 1.0), (lift + 0.5, 0.0)])
        out += db(-8 + look['tones']) * around(pump, rng, 0.2)
    # What it lifts on. Lift engines light first and die away as the mains take over.
    if f['lifts']:
        small = f['lifts'][0]
        shape = hump(d['sv'] / (2 * small['r']) * look['pitch'], 2.0, d['fall'] + look['fall'])
        rise = curve(n, [(0.5, 0.0), (0.7, 0.5), (lift - 0.3, 1.0), (lift + 0.6, 0.5), (LONG['launch'] - 0.3, 0.0)])
        out += db(-7 + look['air']) * wide(noise(n, rng, shape), noise(n, rng, shape), 1.0) * rise[:, None]
        if 'rotor' in f:                          # the Tug's two ducted rotors: their wash, beaten unevenly by the blades
            wash = noise(n, rng, band(60, 900, 2)) * (1 + 0.5 * noise(n, rng, ring(f['rotor']['blades'] * 150.0 / (2 * math.pi * f['rotor']['tip']), 6)))
            out += db(-7) * around(wash, rng, 0.3) * rise[:, None]
    # The mains: dark at first, opening as they come up, then the kick as it leaves the deck.
    build = curve(n, [(0.0, 0.0), (0.9, 0.08), (lift - 0.5, 0.5), (lift + 0.12, 1.0), (lift + 0.7, 0.75), (LONG['launch'] - 0.05, 0.0)])
    opening = ease(n, 1.2, lift)
    quiet = -6 if f['drive'] in ('hall', 'core') else 0
    for e in engines:
        level = db(20 * math.log10(e['r'] / biggest) + thrust(f, e) + look['roar'] + quiet)
        dark, full = noise(n, rng, roar_shape(f, e, look, 0.6, 0.4)), noise(n, rng, roar_shape(f, e, look, 1.0, NEAR))
        roar = (dark * (1 - opening) + full * opening) * build * np.exp(0.115 * d['stir'] * look['stir'] * noise(n, rng, band(0.3, 4, 2)))
        out += level * (placed(roar, 0.7 * e['x'] / half) + 0.5 * around(noise(n, rng, roar_shape(f, e, look, 1.0, NEAR)) * build, rng, 0.3))
        if d['crackle'] is not None:
            torn = clicks(n, rng, 60, torn_shape(e), loop=False) * build ** 2
            out += level * db(crackle(f, e) + 8 + look['crackle']) * placed(torn, 0.7 * e['x'] / half)
    kick = sweep(n, hull_hz(f) * (0.8 + 1.4 * np.exp(-np.clip(np.arange(n) / RATE - lift, 0, None) / 0.12))) * swell(n, lift + 0.03, 0.03, 0.8 * w)
    out += db(-3 + look['body']) * placed(kick, 0.0)
    # The deck under it: the blast washing out across the hangar floor.
    wash = noise(n, rng, both(band(180, 3200, 1), tilt(-0.5))) * swell(n, lift + 0.25, 1.4, 1.5)
    out += db(-7 + 0.5 * look['air']) * around(wash, rng, 0.35)
    if ship == 'heron':                           # vapour pouring off it before it lights
        out += db(-12 + look['air']) * around(hiss(n, rng, 0.06, 2.6, 2200, 10000) * (1 - ease(n, 1.0, 2.2)), rng, 0.3)
    if ship == 'halo':                            # the cathodes strike, one after another
        for i in range(4):
            out += db(-14) * placed(clack(n, rng, 0.15 + 0.13 * i, 0.35), (-0.6, 0.6, -0.4, 0.4)[i])
    return faded(tipped(out, look), 0.01, 0.2)


def jump(f, take):
    """As it leaves for another system. For eleven of the twelve that is a hard burn (their own
    files say so: "no jump drive", "a long burn"): the engines surge, the kick, and the ship is
    gone, its roar closing and falling as it goes. The Spindle's is its own: the platters spin
    up one after another on the core, and the snap."""
    n = samples(LONG['jump'])
    look, d = READINGS[take], DRIVE[f['drive']]
    rng = seeded(f['id'], 'jump', take)
    half, w = f['wide'] / 2, weight(f) / look['pitch']
    t = np.arange(n) / RATE
    out = np.zeros((n, 2))
    if f['drive'] == 'core':
        snap_at = 1.9
        for i, radius in enumerate(f['platters']):
            start = 0.05 + 0.27 * i                # I to V
            hz = 900.0 / radius * np.exp(curve(n, [(start, math.log(0.5)), (snap_at, math.log(1.9))]))
            level = curve(n, [(start, 0.0), (start + 0.25, 0.6), (snap_at - 0.02, 1.0), (snap_at, 0.0)])
            out += db(-10 + look['tones']) * placed(sweep(n, hz) * level, (i - 2) / 3.0)
        white = swept_noise(n, rng, curve(n, [(0.0, 300), (snap_at, 5200)]), 2400) * curve(n, [(0.2, 0.0), (snap_at - 0.03, 1.0), (snap_at, 0.0)], 2.0)
        out += db(-9 + look['air']) * around(white, rng, 0.4)
        crack = struck(n, snap_at, rng, [(95 / w, 1.0), (153 / w, 0.7), (247 / w, 0.4)], 0.9 * w, 0.0015)
        drop = sweep(n, hull_hz(f) * (0.7 + 2.2 * np.exp(-np.clip(t - snap_at, 0, None) / 0.09))) * swell(n, snap_at + 0.01, 0.01, 1.3 * w)
        out += db(0 + look['body']) * placed(crack + drop, 0.0)
        gone = noise(n, rng, both(band(90, 2400, 1), tilt(-0.9))) * swell(n, snap_at + 0.05, 0.05, 2.8)
        out += db(-8 + look['roar']) * around(gone, rng, 0.5)
        tail = room(np.concatenate([out.mean(axis=1), np.zeros(samples(1.0))]), rng, 1.6, band(120, 3000, 1), 0.3)[:n]
        return faded(tipped(0.75 * out + 0.25 * around(tail, rng, 0.4), look), 0.01, 0.3)
    kick_at = 0.55
    engines = roaring(f)
    biggest = max(e['r'] for e in engines)
    # The surge, the kick, and going away: loud at once, then closing and falling.
    level = curve(n, [(0.0, 0.0), (0.12, 0.35), (kick_at, 1.0), (1.4, 0.6), (2.6, 0.22), (4.0, 0.05), (LONG['jump'] - 0.1, 0.0)])
    closing = ease(n, kick_at, 3.6)
    quiet = -6 if f['drive'] == 'hall' else 0
    for e in engines:
        gain = db(20 * math.log10(e['r'] / biggest) + thrust(f, e) + look['roar'] + quiet)
        near, far = noise(n, rng, roar_shape(f, e, look, 1.15, NEAR)), noise(n, rng, roar_shape(f, e, look, 0.7, 0.5))
        roar = (near * (1 - closing) + far * closing) * level * np.exp(0.115 * d['stir'] * look['stir'] * noise(n, rng, band(0.3, 5, 2)))
        pan = 0.7 * e['x'] / half
        out += gain * (placed(roar, pan) * (1 - 0.6 * closing[:, None]) + around(roar, rng, 0.4) * (0.4 + 0.5 * closing[:, None]))
        if d['crackle'] is not None:
            torn = clicks(n, rng, 70, torn_shape(e), loop=False) * level ** 2 * (1 - closing)
            out += gain * db(crackle(f, e) + 8 + look['crackle']) * placed(torn, pan)
    # Its machinery: up with the surge, then falling away with distance.
    glide = np.exp(curve(n, [(0.0, 0.0), (kick_at, math.log(1.3)), (2.0, math.log(1.0)), (LONG['jump'], math.log(0.82))]))
    for part in machine(f):
        out += voiced(n, rng, dict(part, db=part['db'] + 4), look, loop=False, glide=glide) * (level ** 1.3)[:, None]
    thump = sweep(n, hull_hz(f) * (0.75 + 1.6 * np.exp(-np.clip(t - kick_at, 0, None) / 0.1))) * swell(n, kick_at + 0.02, 0.02, 0.9 * w)
    out += db(-2 + look['body']) * placed(thump, 0.0)
    air = noise(n, rng, both(band(1500, 9000, 2), tilt(-0.5))) * swell(n, kick_at + 0.05, 0.4, 1.2)
    out += db(-11 + 0.5 * look['air']) * around(air, rng, 0.5)
    tail = room(np.concatenate([out.mean(axis=1), np.zeros(samples(1.0))]), rng, 1.3, band(100, 2600, 1), 0.25)[:n]
    return faded(tipped(0.8 * out + 0.2 * around(tail, rng, 0.4), look), 0.01, 0.3)


MAKE = {'cabin': cabin, 'engine': engine, 'launch': launch, 'jump': jump, 'board': board}


def make(f, kind, take):
    """One take of one sound, at no particular loudness: stereo samples, the loop alone for the
    two that run on."""
    return MAKE[kind](f, take)
