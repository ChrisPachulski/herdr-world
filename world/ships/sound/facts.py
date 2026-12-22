# What the foundry knows of each original ship before it makes a sound: its engines as its
# Blender part scripts measure them (world/ships/<id>/blender/measures.py, read here, not
# copied), its size from world/ships/sizes.json, the kind of drive its own files describe, and
# its way in. Nothing else goes into a sound but a seed.
#
#   python3 world/ships/sound/facts.py        prints the table
#
# sizes.json holds no mass, so `bulk` stands for it: the volume of the ship's box in cubic
# metres. It overstates a ship of wings or rings (the Manta, the Halo), which is said where it
# is used. The twelve here are the original designs, the first twelve of world/ships/index.js;
# a guest ship has no entry and the foundry makes nothing for it.
import importlib.util
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
SHIPS = HERE.parent
ORIGINALS = ['kestrel', 'mule', 'lancer', 'halo', 'twinhull', 'anvil', 'tug', 'manta', 'spindle', 'heron', 'wasp', 'trident']


def measures(ship):
    """The ship's measures.py as a module. Each is written to be read outside Blender."""
    name = f'herdr_measures_{ship}'
    spec = importlib.util.spec_from_file_location(name, SHIPS / ship / 'blender' / 'measures.py')
    module = importlib.util.module_from_spec(spec)
    wrote, sys.dont_write_bytecode = sys.dont_write_bytecode, True   # leave no cache beside the part scripts
    try:
        spec.loader.exec_module(module)
    finally:
        sys.dont_write_bytecode = wrote
    return module


def engine(x, r, long=None, throat=None, **more):
    """One engine: where it sits across the ship (metres, + to port), its exit's radius, and where
    the scripts give them its length and its throat's radius."""
    return {'x': float(x), 'r': float(r), 'long': None if long is None else float(long), 'throat': None if throat is None else float(throat), **more}


# Each ship: its drive in a word, the engines it flies on (`mains`), the ones it lifts on
# (`lifts`), anything else of its drive that is heard, and its way in. The comment on each line
# names the measure it is read from, so a part script that changes changes the sound.
def _kestrel(m):
    return {
        'drive': 'jet',        # burn.js: "its lift jets and main engines", petalled nozzles on two nacelles
        'mains': [engine(side * m.NACELLE['x'], m.NOZZLE['r'], m.NOZZLE['long'], m.NOZZLE['throat']) for side in (1, -1)],
        'lifts': [engine(x, 0.2) for x, _ in m.LIFTS],                    # the belly lift ports; the scripts give no radius
        'petals': m.NOZZLE['petals'],
        'way_in': 'canopy',    # kestrel.js: the ladder slides out, the canopy swings over and comes down
    }


def _mule(m):
    mains = [engine(row[1], row[4], row[5], kind='main' if row[0] != 'centre' else 'centre') for row in m.MAINS]
    return {
        'drive': 'bell',       # flight.js: "a hauler's long burn", two big engines and the centre one last
        'mains': mains,
        'lifts': [engine(x, m.LIFT['r'], m.LIFT['bell']) for x, _, _ in m.LIFTS],
        'pods': {'count': len(m.PODS), 'box': (m.POD['l'], m.POD['w'], m.POD['h'])},   # six hollow boxes hung under the spine
        'way_in': 'stair',     # mule.js: the crew stair swings down from the cab's belly
    }


def _lancer(m):
    return {
        'drive': 'burner',     # burn.js: one big engine, "the burner lighting", shock diamonds
        'mains': [engine(0.0, m.NOZZLE['wet'], abs(m.NOZZLE['z1'] - m.NOZZLE['z0']), m.NOZZLE['dry'])],
        'lifts': [],
        'petals': m.NOZZLE['petals'],
        'spool': abs(m.NOZZLE['z0'] - m.NOZZLE['turbine']),                # nozzle lip to the turbine's face
        'way_in': 'canopy',    # lancer.js: a flank door, the ladder telescopes down, the canopy swings over
    }


def _halo(m):
    import math
    ring = m.RING_ENGINES
    return {
        'drive': 'hall',       # engines.js: "Hall thrusters at the size of a crewed craft", a cyan band
        'mains': [engine(ring['at'] * math.sin(a), ring['r'], abs(ring['face'] - ring['z0']), kind='ring',
                         channel=tuple(m.ENGINE_FACE['channel'])) for a in ring['angles']]
        + [engine(0.0, m.MAIN['exit'], abs(m.MAIN['end'] - m.MAIN['mount']), m.MAIN['throat'], kind='bell')],
        'lifts': [engine(0.0, m.LIFT['r']) for _ in range(2 * len(m.PODS['lift']))],
        'ring': m.RING['r'],
        'way_in': 'canopy',    # halo.js: a ladder slides out in six sections, the canopy lifts on its stay
    }


def _twinhull(m):
    hull, bridge = m.DRIVE_HULL, m.DRIVE_BRIDGE
    return {
        'drive': 'glow',       # burn.js: "each a short soft yellow-white glow", four drives lighting together
        'mains': [engine(side * hull['at'][0], hull['r'], hull['long'], kind='hull') for side in (1, -1)]
        + [engine(side * bridge['at'][0], bridge['r'], bridge['long'], kind='bridge') for side in (1, -1)],
        'lifts': [engine(side * m.LIFT['x'], m.LIFT['r']) for side in (1, -1) for _ in m.LIFT['z']],
        'way_in': 'stair',     # twinhull.js: the airstair swings down from the bridge's belly
    }


def _anvil(m):
    return {
        'drive': 'fan',        # drive.js: two engine pods, "a black spinner and fan in the duct"
        'mains': [engine(side * m.POD['x'], m.POD_NOZZLE[-1][0], abs(m.POD_NOZZLE[-1][1] - m.POD_LIP[-1][1]), kind='pod') for side in (1, -1)],
        'lifts': [],           # the same two pods, stood on end
        'fan': {'tip': m.POD_FAN['tip'], 'blades': m.POD_FAN['blades']},
        'way_in': 'ramp',      # anvil.js: the upper door lifts and the ramp drops from the tail
    }


def _tug(m):
    return {
        'drive': 'bell',       # engines.js: three main engines across the stern, each a bell with depth
        'mains': [engine(x, m.BELL_R, m.BELL_LONG) for x, _, _ in m.BELLS],
        'lifts': [engine(x, m.LIFT_R, m.DUCT[1] - m.DUCT[0], kind='rotor') for x, _ in m.LIFT],
        'rotor': {'tip': m.LIFT_R - m.DUCT[2], 'blades': 4},              # engines.js: "a four-bladed rotor on a stalk"
        'tank': {'r': m.TANK['r'], 'long': m.TANK['z1'] - m.TANK['z0']},   # the furnace tank along the port side
        'pump': m.POWERHEAD[1],                                           # the powerhead's radius, aft of the thrust frame's face
        'way_in': 'door',      # tug.js: the cab door swings open on its aft edge
    }


def _manta(m):
    return {
        'drive': 'pipe',       # flight.js: four engines, "a white-hot core in each jet pipe"
        'mains': [engine(side * x, m.BORE, abs(m.PIPE_MOUTH - m.FAIR)) for x in m.ENGINE_X for side in (1, -1)],
        'lifts': [],
        'way_in': 'canopy',    # manta.js: a ladder slides out of the leading edge, the canopy tips up
    }


def _spindle(m):
    return {
        'drive': 'core',       # flight.js: three engines at the tail, the platters spinning up on the lit core
        'mains': [engine(x, m.BELL_EXIT_R, abs(m.BELL_Z1 - m.BELL_Z0), m.BELL_THROAT_R) for x, _ in m.ENGINES],
        'lifts': [engine(0.0, m.LIFTER_BELL[1], m.LIFTER_BELL[2], m.LIFTER_BELL[0]) for _ in m.LIFTERS],
        'platters': [radius for _, _, radius in m.PLATTERS],
        'way_in': 'lift',      # spindle.js: a lift pad drops from the belly on three lit threads
    }


def _heron(m):
    return {
        'drive': 'bell',       # engine.js: the main bell on its gimbal ring, three verniers, vapour before ignition
        'mains': [engine(0.0, m.BELL['r'][1], abs(m.BELL['throat'] - m.BELL['exit']), m.BELL['r'][0])],
        'lifts': [],           # it lifts on the same bell: a tail-sitter
        'verniers': {'count': len(m.VERNIERS['bearings']), 'r': m.VERNIERS['size'] / 2},
        'tank_tall': m.SECTIONS['tank'][1] - m.SECTIONS['tank'][0],             # the bare-metal tank section's height
        'way_in': 'cage',      # heron.js: a lift cage let down on four falls, then the hatch door as a gangway
    }


def _wasp(m):
    return {
        'drive': 'jet',        # burn.js: two engines, a petalled nozzle each, a row of shock diamonds
        'mains': [engine(side * m.POD['x'], m.POD['lip'], abs(m.POD['z1'] - m.POD['z0']), m.POD['throat']) for side in (1, -1)],
        'lifts': [],
        'petals': m.POD['petals'],
        'way_in': 'canopy',    # wasp.js: a one-piece canopy hinged along its back edge
    }


def _trident(m):
    return {
        'drive': 'bell',       # flight.js: four lift jets in the belly, then the two main engines spool up
        'mains': [engine(side * m.ENGINE['x'], m.ENGINE['r'], abs(m.ENGINE['lip'] - m.ENGINE['mount']), m.ENGINE['throat']) for side in (1, -1)],
        'lifts': [engine(x, 0.32, throat=0.24) for x, _ in m.JETS],       # measures.py: "throat radius 0.24, ring 0.32"
        'prongs': [z1 - z0 for _, _, _, z0, z1 in m.PRONGS],              # the fork: three prongs out of the front bulkhead
        'way_in': 'hatch',     # trident.js: a hatch swings open, a porch slides out, a ladder runs down
    }


_READ = {'kestrel': _kestrel, 'mule': _mule, 'lancer': _lancer, 'halo': _halo, 'twinhull': _twinhull, 'anvil': _anvil,
         'tug': _tug, 'manta': _manta, 'spindle': _spindle, 'heron': _heron, 'wasp': _wasp, 'trident': _trident}


def facts(ship):
    """Everything the foundry knows of one ship."""
    if ship not in _READ:
        raise KeyError(f'{ship} is not one of the twelve original designs: the foundry makes nothing for it')
    size = json.loads((SHIPS / 'sizes.json').read_text())[ship]
    out = {'id': ship, **_READ[ship](measures(ship))}
    out['long'] = size['fore'] + size['aft']
    out['wide'] = 2 * size['half']
    out['tall'] = size['tall']
    out['bulk'] = out['long'] * out['wide'] * out['tall']
    return out


def all_facts():
    return {ship: facts(ship) for ship in ORIGINALS}


if __name__ == '__main__':
    for ship, f in all_facts().items():
        mains = ', '.join(f"{e.get('kind', 'main')} r {e['r']:.2f} at x {e['x']:+.2f}" for e in f['mains'])
        print(f"{ship:9} {f['drive']:7} {f['long']:5.1f} x {f['wide']:5.1f} x {f['tall']:5.1f} m, bulk {f['bulk']:6.0f} m3, in by {f['way_in']:7} | {mains} | lifts {len(f['lifts'])}")
