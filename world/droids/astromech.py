# The crew's astromech droid, modelled in Blender. Run headless, it writes astromech.glb beside it:
#
#   Blender --background --factory-startup --python world/droids/astromech.py
#
# The parts are in astromech_parts/ (dome.py, body.py, legs.py), each with a build(model) that adds its
# pieces to the nodes declared here; the measures they share are in astromech_parts/measures.py and
# the shapes they build with in kit.py. With "-- --only PART --preview DIR" one part alone is built
# and rendered into DIR (nothing is written here); "-- --preview DIR" renders the whole droid too
# ("--no-write" with it leaves the .glb alone),
# and "--stance three" poses it as it rolls.
import importlib
import math
import os
import sys

sys.dont_write_bytecode = True                              # no __pycache__ beside the parts
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kit
from astromech_parts import measures as M

PARTS = ['dome','body','legs']

kit.reset()
args = kit.arguments()
model = kit.Model('astromech' if not args['only'] else 'astromech-' + args['only'], M.PAINTS)
model.node('body', (0, M.SHOULDER_Y, 0))                     # the drum and its skirt; leans about the shoulders
model.node('dome', (0, M.DRUM_Y1, 0), 'body')               # turns on the body's top
model.node('leg_centre', (0, M.SKIRT_Y0, 0), 'body')        # slides out of the skirt along the body's axis
model.node('foot_centre', (0, M.CENTRE_ANKLE_Y, 0), 'leg_centre')
for side, x in (('left', M.LEG_X), ('right', -M.LEG_X)):
    model.node('leg_' + side, (x, M.SHOULDER_Y, 0))         # an outer leg; swings about the shoulder
    model.node('foot_' + side, (x, M.ANKLE_Y, 0), 'leg_' + side)
for part in PARTS:
    if args['only'] and part != args['only']:
        continue
    try:
        module = importlib.import_module('astromech_parts.' + part)
    except ModuleNotFoundError:
        print('WARNING: no part', part)
        continue
    if '--no-write' in sys.argv and not args['only']:          # a look at the whole droid while its parts are being worked on
        try:
            module.build(model)
        except Exception as error:
            print('WARNING: part', part, 'did not build:', repr(error))
        continue
    module.build(model)
tris = model.finish()
print('TRIS', tris, 'total', sum(tris.values()))
if not args['only'] and '--no-write' not in sys.argv:
    model.write(os.path.join(HERE, 'astromech.glb'))
    print('WROTE', os.path.join(HERE, 'astromech.glb'))
if args['preview']:
    pose = None
    if '--stance' in sys.argv and sys.argv[sys.argv.index('--stance') + 1] == 'three':
        lean = math.degrees(M.LEAN)
        drop = (0, -(M.SHOULDER_Y - M.ANKLE_Y) * (1 - math.cos(M.LEAN)), 0)
        pose = {'body': ('x', -lean, drop), 'leg_left': ('x', lean, drop), 'leg_right': ('x', lean, drop),
                'foot_left': ('x', -lean), 'foot_right': ('x', -lean), 'foot_centre': ('x', lean)}
    print('SHEET', model.preview(args['preview'], pose=pose))
