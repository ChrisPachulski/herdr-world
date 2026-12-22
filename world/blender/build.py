# The hangar's and the station's models, built in Blender. Run headless, it writes <set>.glb beside
# this file for the page to read (models.js):
#
#   Blender --background --factory-startup --python world/blender/build.py -- SET [--only PART] [--preview DIR] [--no-write]
#
# SET is one of the folders here (bay, hall, station, craft). Its measures.py names the paints,
# the nodes and the parts; each part is a module with a build(stand) that adds its pieces to its
# nodes with stand.add(node, material, shape), built with the shapes in world/droids/kit.py.
# A set whose things are props (the bay's bench, a crate) gives each a SPOT: every prop is built
# in its own frame, standing on y = 0 about its own origin, and is moved to its spot as it is
# added, so that no prop shades another; the page takes each one back to its own origin
# (models.js piece). With "--only PART" that part alone is built and rendered into DIR and
# nothing is written; "--preview DIR" alone renders the whole set as well as writing it.
import importlib
import os
import sys

sys.dont_write_bytecode = True                              # no __pycache__ beside the parts
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, os.pardir, 'droids'))  # kit.py
sys.path.insert(0, HERE)
import kit
from mathutils import Vector

rest = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if not rest or rest[0].startswith('--'):
    raise SystemExit('FAILED: name the set to build: bay, hall, station or craft')
NAME = rest[0]
M = importlib.import_module(NAME + '.measures')
args = kit.arguments()
only = args['only']
whole = not only and '--no-write' not in sys.argv

kit.reset()
model = kit.Model(NAME if not only else NAME + '-' + only, M.PAINTS, getattr(M, 'SHADE', None))
SPOTS = getattr(M, 'SPOTS', {})
ROOT = {}
for name, pivot, parent in M.NODES:
    ROOT[name] = ROOT[parent] if parent else name
    model.node(name, tuple(Vector(pivot) + Vector(SPOTS.get(ROOT[name], (0, 0, 0)))), parent)


class Stand:
    """What a part builds on: add() takes a shape in its prop's own frame and stands it on the
    prop's spot. measures is the set's measures.py."""
    measures = M

    def add(self, node, material, shape, smooth=35.0):
        if node not in ROOT:
            raise KeyError(f'no node {node}')
        kit.move(shape, *SPOTS.get(ROOT[node], (0, 0, 0)))
        model.add(node, material, shape, smooth)


stand = Stand()
for part in M.PARTS:
    if only and part != only:
        continue
    try:
        module = importlib.import_module(NAME + '.' + part)
    except ModuleNotFoundError as error:
        if error.name != NAME + '.' + part:
            raise
        print('WARNING: no part', part)
        continue
    if whole or only:
        module.build(stand)
        continue
    try:                                                    # a look at the whole set while its parts are being worked on
        module.build(stand)
    except Exception as error:
        print('WARNING: part', part, 'did not build:', repr(error))
tris = model.finish()
print('TRIS', {k: v for k, v in tris.items() if v}, 'total', sum(tris.values()))
if whole:
    path = os.path.join(HERE, NAME + '.glb')
    model.write(path)                                       # and packs it for the page (kit.Model.write)
    print('WROTE', path, os.path.getsize(path), 'bytes')
if args['preview']:
    views = getattr(M, 'VIEWS', None)
    print('SHEET', model.preview(args['preview'], views=views))
