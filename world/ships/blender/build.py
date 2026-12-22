# A ship's hull, built in Blender. Run headless, it writes the ship's hull.glb for the page:
#
#   Blender --background --factory-startup --python world/ships/blender/build.py -- ID [--only PART] [--preview DIR] [--no-write] [--pose NAME] [--compare VIEW=FILE ...] [--views V1,V2] [--dir PATH] [--out FILE] [--size PX] [--samples N] [--far [--by METRES]]
#
# ID is a ship's folder under world/ships; its blender/measures.py names the paints, the nodes,
# the parts and optionally SHADE, POSES, VIEWS and BUDGET, and each part is blender/<part>.py with
# a build(stand) that adds its pieces with stand.add(node, material, shape). The shapes come from
# world/droids/kit.py and shipkit.py beside this file. --dir takes the ship's blender folder from
# elsewhere and --out the .glb's path (by default hull.glb in the folder above the blender folder).
# --far builds the version seen from afar into far.glb, by the measures' FAR or METRES (kit.py).
# With --only PART that part alone is built and nothing is written. A part that does not build is
# a FAILED line and nothing is written; with --no-write (or --only) it is a WARNING and the rest
# is still rendered. README.md beside this file says what every printed line means.
import importlib.util
import os
import sys
import time
import traceback

sys.dont_write_bytecode = True                              # no __pycache__ beside the parts
HERE = os.path.dirname(os.path.abspath(__file__))
SHIPS = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(SHIPS, os.pardir, 'droids'))  # kit.py
sys.path.insert(0, HERE)                                      # shipkit.py
import kit
import shipkit

GLB_LIMIT = 2.5 * 1024 * 1024                               # bytes before a .glb is too heavy for the page


def options():
    rest = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    found = {'id': None, 'only': None, 'preview': None, 'pose': None, 'dir': None, 'out': None, 'size': '720', 'samples': '16', 'far': False, 'by': None, 'compare': [], 'write': True, 'views': None}
    i = 0
    while i < len(rest):
        word = rest[i]
        if word == '--no-write':
            found['write'] = False
        elif word == '--far':
            found['far'] = True
        elif word == '--compare' and i + 1 < len(rest):
            found['compare'].append(rest[i + 1])
            i += 1
        elif word.startswith('--') and word[2:] in found and i + 1 < len(rest):
            found[word[2:]] = rest[i + 1]
            i += 1
        elif word.startswith('--'):
            raise SystemExit(f'FAILED: unknown option {word}')
        elif found['id'] is None:
            found['id'] = word
        i += 1
    return found


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


def fail(message):
    print('FAILED:', message)
    sys.stdout.flush()
    os._exit(1)


A = options()
if not A['id']:
    fail('name the ship to build: the folder under world/ships')
ID = A['id']
FOLDER = os.path.abspath(A['dir'] or os.path.join(SHIPS, ID, 'blender'))
if not os.path.exists(os.path.join(FOLDER, 'measures.py')):
    fail(f'no measures.py in {FOLDER}')
OUT = os.path.abspath(A['out'] or os.path.join(FOLDER, os.pardir, 'far.glb' if A['far'] else 'hull.glb'))
sys.path.insert(0, FOLDER)                                  # so a part can "import measures as M"
M = load('measures', os.path.join(FOLDER, 'measures.py'))
if A['far']:
    kit.FAR = float(A['by']) if A['by'] else M.FAR  # the ship as it is seen from afar (README.md, "Far versions")
only = A['only']
writing = A['write'] and not only
if only and only not in M.PARTS:
    fail(f'no part {only} in PARTS {M.PARTS}')
poses = getattr(M, 'POSES', {})
if A['pose'] and A['pose'] not in poses:
    fail(f'no pose {A["pose"]} in POSES {list(poses)}')
compares = []
for item in A['compare']:
    view, _, path = item.partition('=')
    if not path or not os.path.exists(path):
        fail(f'--compare {item}: give VIEW=FILE with a file that exists')
    compares.append((view, os.path.abspath(path)))
if compares and not A['preview']:
    fail('--compare needs --preview DIR')

started = time.time()
kit.reset()
model = shipkit.ShipModel(ID if not only else ID + '-' + only, M.PAINTS, getattr(M, 'SHADE', None))
for name, pivot, parent in M.NODES:
    model.node(name, pivot, parent)


class Stand:
    """What a part builds on. measures is the ship's measures.py. add() takes one bmesh and one
    material, or {role: bmesh} (a shipkit shape of several pieces) with {role: material}."""
    measures = M

    def add(self, node, material, shape, smooth=35.0, near=False):
        if isinstance(shape, dict):
            for role, bm in shape.items():
                paint = material[role] if isinstance(material, dict) else material
                model.add(node, paint, bm, smooth, near)
            return
        model.add(node, material, shape, smooth, near)


stand = Stand()
broken = []
for part in M.PARTS:
    if only and part != only:
        continue
    try:
        module = load(f'{ID}_part_{part}', os.path.join(FOLDER, part + '.py'))
        module.build(stand)
    except Exception as error:
        broken.append(part)
        tag = 'FAILED:' if writing else 'WARNING:'
        print(tag, 'part', part, 'did not build:', repr(error))
        traceback.print_exc(limit=-3)
if writing and broken:
    fail(f'{len(broken)} part(s) did not build ({", ".join(broken)}); nothing written')
tris = model.finish()
total = sum(tris.values())
budget = getattr(M, 'BUDGET', 40000)
print('TRIS', {k: v for k, v in tris.items() if v}, 'total', total)
print('SHADE', {k: round(v, 3) for k, v in getattr(model, 'shade_used', {}).items()})
if total > budget:
    print('WARNING: over budget:', total, 'triangles against', budget)
if writing:
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    shares = model.write(OUT, ('FAR',) if kit.FAR else getattr(M, 'EXACT', ()))
    size = os.path.getsize(OUT)
    print('WROTE', OUT, 'BYTES', size)
    print('BYTES', {k: v for k, v in sorted(shares.items(), key=lambda kv: -kv[1])})
    if size > GLB_LIMIT:
        print('WARNING: the .glb is', size, 'bytes, over', int(GLB_LIMIT))
print('BUILT in', round(time.time() - started, 1), 's')
if A['preview']:
    rendering = time.time()
    if A['pose']:
        model.pose(poses[A['pose']])
    prefix = model.name + ('-' + A['pose'] if A['pose'] else '')
    views = model.views(getattr(M, 'VIEWS', None))
    if A['views']:
        wanted = A['views'].split(',')
        missing = [v for v in wanted if v not in views]
        if missing:
            fail(f'--views {missing}: no such view; there are {list(views)}')
        views = {v: views[v] for v in wanted + [c for c, _ in compares if c not in wanted]}
    for view, _ in compares:
        if view not in views:
            fail(f'--compare {view}: no such view; there are {list(views)}')
    sheet, shots = model.ship_preview(A['preview'], views=views, size=int(A['size']), samples=int(A['samples']), prefix=prefix)
    print('SHEET', sheet)
    for view, ref in compares:
        out = os.path.join(A['preview'], f'{prefix}-compare-{view}.jpg')
        print('COMPARE', shipkit.side_by_side(ref, shots[view], out, height=int(A['size'])))
    print('RENDERED', len(shots), 'views in', round(time.time() - rendering, 1), 's')
sys.stdout.flush()
