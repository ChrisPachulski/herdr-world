# The crew's protocol droid, modelled in Blender. Run headless, it writes protocol.glb beside it:
#
#   Blender --background --factory-startup --python world/droids/protocol.py
#
# The parts are in protocol_parts/ (head.py, torso.py, arms.py, legs.py), each with a build(model) that adds its
# pieces to the nodes declared here; the measures they share are in protocol_parts/measures.py and
# the shapes they build with in kit.py. With "-- --only PART --preview DIR" one part alone is built
# and rendered into DIR (nothing is written here); "-- --preview DIR" renders the whole droid too
# ("--no-write" with it leaves the .glb alone),
# and "--stance walk" poses it in mid stride.
import importlib
import math
import os
import sys

sys.dont_write_bytecode = True                              # no __pycache__ beside the parts
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kit
from protocol_parts import measures as M

PARTS = ['head','torso','arms','legs']

kit.reset()
args = kit.arguments()
model = kit.Model('protocol' if not args['only'] else 'protocol-' + args['only'], M.PAINTS)
model.node('torso', (0, M.HIP_Y, 0))                         # pelvis, wiring, chest, back and collar
model.node('head', (0, M.NECK_Y, 0), 'torso')               # turns and nods on the collar
for side, s in (('left', 1), ('right', -1)):
    model.node('arm_' + side, (s * M.SHOULDER_X, M.SHOULDER_Y, 0), 'torso')         # shoulder cap and upper arm
    model.node('forearm_' + side, (s * M.SHOULDER_X, M.ELBOW_Y, 0), 'arm_' + side)  # forearm, cuff and hand
    model.node('leg_' + side, (s * M.HIP_X, M.HIP_Y, 0))                            # thigh and knee
    model.node('shin_' + side, (s * M.HIP_X, M.KNEE_Y, 0), 'leg_' + side)           # shin, ankle and foot
for part in PARTS:
    if args['only'] and part != args['only']:
        continue
    try:
        module = importlib.import_module('protocol_parts.' + part)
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
    model.write(os.path.join(HERE, 'protocol.glb'))
    print('WROTE', os.path.join(HERE, 'protocol.glb'))
if args['preview']:
    pose = None
    if '--stance' in sys.argv and sys.argv[sys.argv.index('--stance') + 1] == 'walk':
        pose = {'head': ('y', 25), 'arm_left': ('x', -12), 'arm_right': ('x', 12), 'forearm_left': ('x', -66), 'forearm_right': ('x', -66),
                'leg_left': ('x', -17), 'leg_right': ('x', 17), 'shin_left': ('x', 0), 'shin_right': ('x', 28)}
    print('SHEET', model.preview(args['preview'], pose=pose))
