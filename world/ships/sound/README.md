# The sound foundry

Every sound of the twelve original ships, made from numbers. Nothing here is a recording or
comes from a sound library or generator: a sound is worked out from the ship's own measures and
a seed, so it is the project's own work, under the MIT licence like the code.

It covers the original designs only (the first twelve of `world/ships/index.js`). It makes
nothing for a guest ship and never touches a guest ship's sounds, and no sound here is modelled
on a film's, a show's or a game's.

## One command

```sh
python3 world/ships/sound/build.py
```

makes 240 takes: four of each of the five sounds (cabin, engine, launch, jump, the way in) of
each of the twelve ships, as `takes/<ship>/<kind>-<take>.mp3`, lists them in `takes.json`, and
screens them into `screen.json`. It needs python3 with numpy, and ffmpeg with libmp3lame;
nothing else, and no network. On the same machine it writes the same bytes every time (each
random number is seeded from the ship, the kind and the take); `build.py --check` makes every
take again and says whether the files on disk are byte for byte what this machine makes. Another
numpy or ffmpeg may round differently and write different bytes of the same sound.

`build.py mule tug` makes those ships only, `--kind engine` that sound only.

**Nothing the foundry makes is in the hangar.** A take is heard there only once the owner keeps it
on the audition page, because only sounds the owner has heard and kept go in (PRODUCT.md, "Ship
sounds"). Start the bridge and open `/audition`:

```sh
node bridge/server.mjs          # then http://127.0.0.1:4180/audition
```

Each take sits beside the sound the ship has now. Keep puts the take in the ship's sound folder
and names it in `SOUNDS` in `world/sound.js`; Bin marks it as not wanted; Put back returns the
sound that was there before (it is put by in `was/`), or silence. The choices are written to
`audition.json` here, so the next batch can be made knowing what was kept:
`python3 world/ships/sound/learn.py` counts which readings were kept and binned, sound by sound,
and names the likeliest take of each slot not chosen in yet. With nothing chosen it says so.

## From a ship's facts to its sounds

`facts.py` reads each ship's engines from its Blender part scripts
(`world/ships/<id>/blender/measures.py`, read, not copied: change a nozzle there and the sound
changes), its size from `world/ships/sizes.json`, and the kind of drive and the way in that the
ship's own files describe. `python3 world/ships/sound/facts.py` prints the table. `sizes.json`
holds no mass, so the volume of the ship's box stands for it.

`voices.py` turns them into sound with the tools in `dsp.py`:

| fact | what it sets |
|---|---|
| an engine's exit | the pitch its roar is centred on: a wide bell roars low, a small nozzle hisses |
| an engine's length | one resonance, the gas standing in it |
| where it sits across the ship | which ear it is in |
| how many engines | that many voices, never quite in step |
| the drive's kind | what else is heard: a fan's blades, a turbine's whine, a ring of thrusters' notes, the shocks in a rocket's exhaust |
| what only this ship has | the Mule's hollow pods, the Tug's furnace tank, the Trident's three prongs, the Spindle's five platters, each at the note of its size |
| the ship's longest measure | the pitch its hull hums at |
| its bulk | how heavy everything struck sounds, and how deep its kick is |
| its way in | which sound boarding is: a canopy, a stair, a ramp, a steel door, a lift, a cage, a hatch |

A sound that runs on (cabin, engine) is made to close on itself exactly: its noise is drawn as
a spectrum of the loop's own length and its tones are moved to the nearest pitch that fits the
loop a whole number of times. There is no crossfade.

The four takes are four readings of the same facts: as measured, heavier, more machine, more
air. No take moves what the ship's measures fix.

## Why nothing here sounds like a car

The first round of ship sounds was thrown out the day it went in because every ship sounded like
a car. A car is a row of evenly spaced harmonics on a low note, pulsing at the firing rate, and
it slides up and down as the engine does. So no voice here has harmonics (a tone stands alone, or
with partners at ratios taken from the ship's measures), every flutter is random and never a
pulse train, and the screening measures it on every engine take.

## The screening

`screen.py` measures each take from its MP3 as decoded, as a browser will play it, and fails
the build's run if any is over a limit; the audition page shows each take's measures and marks
what is over. It does not judge whether a sound is good: **the owner's
ear on the audition page is the only judge of that.** It keeps from his ear what is plainly wrong.

| check | what is measured | limit |
|---|---|---|
| seam | the step and the click where a loop's end meets its start, against the largest inside the sound, at four decoder offsets (`world/sound.js`: cabin 9 s, engine 5.25 s, 0.15 s margin) | 2.5 times |
| even | how far a loop's level swells and sinks over 0.4 s windows | engine 7 dB, cabin 6 dB |
| loudness | ITU-R BS.1770 loudness against the kind's level, which is the median of today's files of that kind | within 0.5 LU, so the fleet is within 1 |
| apart | the distance between any take of one ship's engine and any take of another's (third-octave shape, how tonal, how it moves) | at least 3.1 dB, the distance between the closest two engines kept in the fleet today |
| apart, the other four sounds | the same distance for cabin, launch, jump and way in | at least 2 dB |
| choice | the distance between two takes of one slot, so four takes are four choices | at least 1.5 dB |
| car | the largest share of a low note's harmonics standing clear, the note searched over every speed the hangar plays an engine at; reference cars made for the test score 1.0 | under 0.4 |
| weight | bytes against today's file of the same kind | no heavier |
| ends | the first and last 3 ms of a sound heard once | 40 dB under its peak |

**Over a limit today:** one pair. The Kestrel's and the Lancer's jump, take 4 ("more air"), are
1.82 dB apart where 2 is asked, so `build.py` and `screen.py` end with that failure. All 240 takes
pass their own checks. The audition page marks both takes as too alike; one of them is still to
be retuned.

`python3 world/ships/sound/screen.py --fleet` also prints the same measures for the sounds in the
fleet today. `python3 world/ships/sound/picture.py out.png one.mp3 two.mp3` draws spectrograms,
for looking at what cannot be listened to.

## Tests

```sh
python3 world/ships/sound/test_foundry.py     # the tools and the measures (numpy; ffmpeg for one check)
node --test world/ships/sound/foundry.test.mjs   # the takes on disk against takes.json and screen.json
node --test world/audition.test.mjs           # what the page plays and says of a take
node --test bridge/audition.test.mjs          # keeping, binning and putting back
```

## Files

- `facts.py` what is known of each ship; `dsp.py` the tools; `voices.py` the five sounds;
  `build.py` the one command; `measure.py` loudness and levels; `screen.py` the screening;
  `picture.py` spectrograms; `learn.py` what the choices so far say.
- `takes/`, `takes.json`, `screen.json`: what the last build made and measured.
- `audition.json`, `was/`: the owner's choices and the sounds a kept take replaced; written by the
  bridge, not there until something is kept.
