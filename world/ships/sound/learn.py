#!/usr/bin/env python3
# What the owner's choices say so far, for making the next batch: which reading of a ship's
# facts he keeps and which he bins, sound by sound, and on that showing which take of each slot
# he has not chosen in yet is the likeliest to be kept.
#
#   python3 world/ships/sound/learn.py
#
# It reads audition.json (written by the audition page as takes are kept and binned) and
# takes.json, and changes nothing. With no choices made it says so: it never guesses a taste.
# A reading's score for a kind of sound is (kept + 1) / (kept + binned + 2), so one choice does
# not settle it; a take the owner neither kept nor binned counts for nothing either way.
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent


def tally(choices, readings):
    """{kind: {reading: [kept, binned]}} from the choices."""
    counts = {}
    for slot, choice in choices.items():
        kind = slot.split('/')[1]
        row = counts.setdefault(kind, {reading: [0, 0] for reading in readings})
        if choice.get('kept'):
            row[readings[choice['kept'] - 1]][0] += 1
        for take in choice.get('binned', []):
            row[readings[take - 1]][1] += 1
    return counts


def score(kept, binned):
    return (kept + 1) / (kept + binned + 2)


def main():
    manifest = json.loads((HERE / 'takes.json').read_text())
    readings = manifest['readings']
    path = HERE / 'audition.json'
    choices = json.loads(path.read_text())['choices'] if path.exists() else {}
    chosen = {slot: c for slot, c in choices.items() if c.get('kept') or c.get('binned')}
    if not chosen:
        print('Nothing has been kept or binned yet, so there is nothing to learn from: open /audition and choose.')
        return 0
    counts = tally(chosen, readings)
    print(f'{len(chosen)} slots chosen in: {sum(1 for c in chosen.values() if c.get("kept"))} with a take kept.')
    for kind, row in counts.items():
        print(f'  {kind}: ' + ', '.join(f'{reading} {kept} kept {binned} binned' for reading, (kept, binned) in row.items()))
    slots = sorted({(take['ship'], take['kind']) for take in manifest['takes']})
    print('Likeliest take of each slot not chosen in yet, on this showing:')
    for ship, kind in slots:
        if f'{ship}/{kind}' in chosen or kind not in counts:
            continue
        best = max(range(len(readings)), key=lambda i: score(*counts[kind][readings[i]]))
        kept, binned = counts[kind][readings[best]]
        print(f'  {ship}/{kind}: take {best + 1} ({readings[best]}), score {score(kept, binned):.2f}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
