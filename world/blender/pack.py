"""Packs .glb files in place: every vertex and index stream compressed by meshopt, which the page
decodes as it reads them (world/ships/glb.js). The last step of every Blender export here, done with
the meshoptimizer library Blender carries; alone, by Blender's own Python (numpy is in it):
<Blender>/python/bin/python3.13 world/blender/pack.py [--exact=POSITION,NORMAL] FILE.glb [FILE.glb ...]
world/ships/blender/README.md says what may change, and what --exact is for."""

###############
# Imports
###############

import ctypes
import functools
import json
import os
import pathlib
import shutil
import struct
import sys

import numpy as np

###############
# Constants
###############

PACKED = 'EXT_meshopt_compression'
KINDS = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
STEP = {'POSITION': 2 ** -12, 'NORMAL': 2 ** -11, 'TEXCOORD_0': 2 ** -13, 'TEXCOORD_1': 2 ** -13, 'KEY': 2 ** -15}  # metres and shares: no number is rounded by more than half of its step
LEAST = {'POSITION': 16, 'NORMAL': 12, 'TEXCOORD_0': 14, 'TEXCOORD_1': 14, 'KEY': 16}  # bits, so that a small thing is rounded finer
FAR_STEP = {'POSITION': 2 ** -10, 'NORMAL': 2 ** -6, 'TEXCOORD_0': 2 ** -8, 'TEXCOORD_1': 2 ** -8}  # a far version's: seen from 25 m and more
PER_COMPONENT = 2                                                   # one exponent for all x, one for all y, one for all z
SIZE, POINTER = ctypes.c_size_t, ctypes.c_void_p
CALLS = {
    'encodeVertexVersion': (None, [ctypes.c_int]),
    'encodeIndexVersion': (None, [ctypes.c_int]),
    'encodeFilterExp': (None, [POINTER, SIZE, SIZE, ctypes.c_int, POINTER, ctypes.c_int]),
    'decodeFilterExp': (None, [POINTER, SIZE, SIZE]),
    'optimizeVertexCacheStrip': (None, [POINTER, POINTER, SIZE, SIZE]),
    'optimizeVertexFetchRemap': (SIZE, [POINTER, POINTER, SIZE, SIZE]),
    'encodeVertexBufferBound': (SIZE, [SIZE, SIZE]),
    'encodeVertexBuffer': (SIZE, [POINTER, SIZE, POINTER, SIZE, SIZE]),
    'encodeIndexBufferBound': (SIZE, [SIZE, SIZE]),
    'encodeIndexBuffer': (SIZE, [POINTER, SIZE, POINTER, SIZE]),
}
NAMES = ['libmeshoptimizer.dylib', 'libmeshoptimizer.so', 'meshoptimizer.dll']
GIVEN = sys.argv[1:] if os.path.basename(sys.argv[0]) == 'pack.py' else []
FILES = [each for each in GIVEN if not each.startswith('--')]
EXACT = tuple(name for each in GIVEN if each.startswith('--exact=') for name in each[8:].split(','))

###############
# Functions
###############


@functools.cache
def library() -> ctypes.CDLL | None:
    """Blender's meshoptimizer, or None."""
    starts = [sys.executable, shutil.which('blender') or '', '/Applications/Blender.app/Contents/Resources/lib']
    above = [folder for start in starts if start for folder in [pathlib.Path(start).resolve(), *pathlib.Path(start).resolve().parents]]
    found = [folder / 'lib' / name for folder in above for name in NAMES if (folder / 'lib' / name).is_file()]
    if not found:
        return None
    lib = ctypes.CDLL(str(found[0]))
    for name, (gives, takes) in CALLS.items():
        call = getattr(lib, 'meshopt_' + name)
        call.restype, call.argtypes = gives, takes
    lib.meshopt_encodeVertexVersion(0)                              # EXT_meshopt_compression knows only version 0
    lib.meshopt_encodeIndexVersion(1)
    return lib


def opened(path: str) -> tuple[dict, bytes]:
    """The JSON and the binary chunk of a .glb."""
    data = pathlib.Path(path).read_bytes()
    length = struct.unpack_from('<I', data, 12)[0]
    return json.loads(data[20:20 + length]), data[28 + length:]


def values(doc: dict, blob: bytes, index: int) -> np.ndarray:
    """An accessor's numbers, a row for each."""
    accessor = doc['accessors'][index]
    view = doc['bufferViews'][accessor['bufferView']]
    kind, width = KINDS[accessor['componentType']], WIDTH[accessor['type']]
    row = width * np.dtype(kind).itemsize
    if 'sparse' in accessor or view.get('byteStride', row) != row:
        raise ValueError(f'accessor {index} is not packed plainly')
    start = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
    return np.frombuffer(blob, kind, accessor['count'] * width, start).reshape(-1, width)


def rows(data: np.ndarray) -> np.ndarray:
    """The same numbers as bytes, a row for each."""
    whole = np.ascontiguousarray(data)
    return whole.view(np.uint8).reshape(len(whole), -1)


def rounded(lib: ctypes.CDLL, data: np.ndarray, name: str, exact: tuple[str, ...]) -> np.ndarray:
    """Floats in meshopt's exponential form, or as they are if their name is in exact, as bytes;
    in a far version's coarser steps if FAR is in exact."""
    whole = np.ascontiguousarray(data, np.float32)
    if name in exact:
        return rows(whole)
    most = float(np.abs(whole).max())
    step, least = (FAR_STEP[name], 1) if 'FAR' in exact else (STEP[name], LEAST[name])
    bits = min(24, max(least, np.frexp(most / step)[1] + 1))
    out = np.empty((len(whole), whole.shape[1] * 4), np.uint8)
    lib.meshopt_encodeFilterExp(out.ctypes.data, len(whole), out.shape[1], bits, whole.ctypes.data, PER_COMPONENT)
    return out


def floats(lib: ctypes.CDLL, stream: np.ndarray, how: str) -> np.ndarray:
    """What the page will read from rounded()'s bytes."""
    out = stream.copy()
    if how != 'NONE':
        lib.meshopt_decodeFilterExp(out.ctypes.data, len(out), out.shape[1])
    return out.view(np.float32)


def shares(data: np.ndarray, most: int, kind: type) -> np.ndarray:
    """Numbers from 0 to 1 as whole parts of most."""
    whole = data / np.iinfo(data.dtype).max if data.dtype != np.float32 else data
    return np.round(np.clip(whole, 0, 1) * most).astype(kind)


def stream(lib: ctypes.CDLL, name: str, data: np.ndarray, exact: tuple[str, ...]) -> tuple[np.ndarray, dict]:
    """An attribute as the bytes to compress, and how its accessor describes them."""
    if name in STEP:
        return rounded(lib, data, name, exact), {'componentType': 5126, 'type': f'VEC{data.shape[1]}'}
    if name == 'COLOR_0':
        solid = data if data.shape[1] == 4 else np.hstack([data, np.full((len(data), 1), 1 if data.dtype == np.float32 else np.iinfo(data.dtype).max, data.dtype)])
        return rows(shares(solid, 255, np.uint8)), {'componentType': 5121, 'type': 'VEC4', 'normalized': True}
    if name == 'WEIGHTS_0' and name in exact:
        return rows(data), {'componentType': 5126, 'type': 'VEC4'}
    if name == 'WEIGHTS_0':
        parts = shares(data / np.maximum(data.sum(1, keepdims=True), 1e-9), 65535, np.int64)
        parts[np.arange(len(parts)), parts.argmax(1)] += 65535 - parts.sum(1)
        return rows(parts.astype(np.uint16)), {'componentType': 5123, 'type': 'VEC4', 'normalized': True}
    if name == 'JOINTS_0' and data.dtype == np.uint8:
        return rows(data), {'componentType': 5121, 'type': 'VEC4'}
    raise ValueError(f'no packing for {name} {data.dtype}')


def surface(lib: ctypes.CDLL, streams: dict[str, np.ndarray], corners: np.ndarray) -> tuple[dict[str, np.ndarray], np.ndarray]:
    """A surface with equal vertices shared, triangles that have two corners in one place dropped,
    and both put in the order that compresses best."""
    whole = np.hstack(list(streams.values()))
    _, first, same = np.unique(whole.view(f'V{whole.shape[1]}').ravel(), return_index=True, return_inverse=True)
    _, place = np.unique(streams['POSITION'][first].copy().view('V12').ravel(), return_inverse=True)
    faces = same.ravel()[corners].reshape(-1, 3)
    at = place.ravel()[faces]
    kept = faces[(at[:, 0] != at[:, 1]) & (at[:, 1] != at[:, 2]) & (at[:, 2] != at[:, 0])].astype(np.uint32).ravel()
    order = np.empty_like(kept)
    lib.meshopt_optimizeVertexCacheStrip(order.ctypes.data, kept.ctypes.data, len(kept), len(first))
    remap = np.empty(len(first), np.uint32)
    count = lib.meshopt_optimizeVertexFetchRemap(remap.ctypes.data, order.ctypes.data, len(order), len(first))
    used = remap != 0xFFFFFFFF
    source = np.empty(count, np.int64)
    source[remap[used]] = first[used]
    return {name: data[source] for name, data in streams.items()}, remap[order]


def squeezed(lib: ctypes.CDLL, data: np.ndarray, triangles: bool) -> bytes:
    """A stream compressed: vertices (a row for each) or triangles' indices."""
    if triangles:
        wide = np.ascontiguousarray(data, np.uint32)
        room = lib.meshopt_encodeIndexBufferBound(len(wide), int(wide.max()) + 1)
        out = np.empty(room, np.uint8)
        written = lib.meshopt_encodeIndexBuffer(out.ctypes.data, room, wide.ctypes.data, len(wide))
    else:
        whole = np.ascontiguousarray(data)
        room = lib.meshopt_encodeVertexBufferBound(*whole.shape)
        out = np.empty(room, np.uint8)
        written = lib.meshopt_encodeVertexBuffer(out.ctypes.data, room, whole.ctypes.data, *whole.shape)
    if not written:
        raise ValueError('meshopt wrote nothing')
    return out[:written].tobytes()


def packed(lib: ctypes.CDLL, doc: dict, blob: bytes, exact: tuple[str, ...]) -> tuple[dict, bytes]:
    """The document and binary chunk of the same model, compressed."""
    views: dict[tuple, list[np.ndarray]] = {}                       # streams of one kind lie end to end in one view
    accessors: list[dict] = []
    filters = {name: 'NONE' if name in exact else 'EXPONENTIAL' for name in STEP}

    def add(key: tuple, data: np.ndarray, said: dict) -> int:
        held = views.setdefault(key, [])
        accessors.append({'bufferView': list(views).index(key), 'byteOffset': sum(each.nbytes for each in held), 'count': len(data), **said})
        held.append(data)
        return len(accessors) - 1

    meshes = []
    for mesh in doc['meshes']:
        raw = [{name: values(doc, blob, index) for name, index in p['attributes'].items()} for p in mesh['primitives']]
        cuts = np.cumsum([len(each['POSITION']) for each in raw])[:-1]
        places = np.split(rounded(lib, np.vstack([each['POSITION'] for each in raw]), 'POSITION', exact), cuts)
        made = []
        for primitive, each, place in zip(mesh['primitives'], raw, places):
            if primitive.get('mode', 4) != 4 or 'targets' in primitive:
                raise ValueError('only plain triangles are packed')
            told = {name: stream(lib, name, data, exact) for name, data in each.items() if name != 'POSITION'}
            corners = values(doc, blob, primitive['indices']).ravel() if 'indices' in primitive else np.arange(len(place))
            whole = {'POSITION': place, **{name: data for name, (data, _) in told.items()}}
            streams, order = (whole, corners) if 'ORDER' in exact else surface(lib, whole, corners)
            xyz = floats(lib, streams['POSITION'], filters['POSITION'])
            said = {'POSITION': {'componentType': 5126, 'type': 'VEC3', 'min': xyz.min(0).tolist(), 'max': xyz.max(0).tolist()}, **{name: how for name, (_, how) in told.items()}}
            attributes = {name: add((name, data.shape[1], filters.get(name, 'NONE')), data, said[name]) for name, data in streams.items()}
            short = len(streams['POSITION']) < 65535
            indices = add(('indices', 2 if short else 4, 'NONE'), order.astype(np.uint16 if short else np.uint32), {'componentType': 5123 if short else 5125, 'type': 'SCALAR'})
            made.append({**primitive, 'attributes': attributes, 'indices': indices})
        meshes.append({**mesh, 'primitives': made})

    moved: dict[int, int] = {}                                      # a figure's clips; their times and its bones bit for bit
    keys = {s['output'] for a in doc.get('animations', []) for s in a['samplers']}
    for index in [i for a in doc.get('animations', []) for s in a['samplers'] for i in (s['input'], s['output'])] + [s['inverseBindMatrices'] for s in doc.get('skins', []) if 'inverseBindMatrices' in s]:
        if index not in moved:
            raw, was = values(doc, blob, index), doc['accessors'][index]
            fine = index in keys and raw.dtype == np.float32 and 'KEY' not in exact
            data = rounded(lib, raw, 'KEY', ()) if fine else rows(raw)
            said = {k: v for k, v in was.items() if k not in ('bufferView', 'byteOffset', 'count', *(('min', 'max') if fine else ()))}
            moved[index] = add(('kept', data.shape[1], 'EXPONENTIAL' if fine else 'NONE'), data, said)

    out, listed, unpacked = bytearray(), [], 0
    for (name, stride, how), held in views.items():
        data = np.concatenate(held)
        body = squeezed(lib, data, name == 'indices')
        told = {'buffer': 0, 'byteOffset': len(out), 'byteLength': len(body), 'byteStride': stride, 'count': len(data), 'mode': 'TRIANGLES' if name == 'indices' else 'ATTRIBUTES', **({'filter': how} if how != 'NONE' else {})}
        plain = name in ('indices', 'kept')
        listed.append({'buffer': 1, 'byteOffset': unpacked, 'byteLength': data.nbytes, **({} if plain else {'byteStride': stride}), 'extensions': {PACKED: told}})
        unpacked += -(-data.nbytes // 4) * 4
        out += body + bytes(-len(body) % 4)
    images = []
    for image in doc.get('images', []):
        view = doc['bufferViews'][image['bufferView']]
        body = blob[view.get('byteOffset', 0):view.get('byteOffset', 0) + view['byteLength']]
        listed.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(body)})
        images.append({**image, 'bufferView': len(listed) - 1})
        out += body + bytes(-len(body) % 4)

    clips = [{**a, 'samplers': [{**s, 'input': moved[s['input']], 'output': moved[s['output']]} for s in a['samplers']]} for a in doc.get('animations', [])]
    skins = [{**s, **({'inverseBindMatrices': moved[s['inverseBindMatrices']]} if 'inverseBindMatrices' in s else {})} for s in doc.get('skins', [])]
    new = {
        **doc,
        'extensionsUsed': [*doc.get('extensionsUsed', []), PACKED],
        'extensionsRequired': [*doc.get('extensionsRequired', []), PACKED],
        'meshes': meshes, 'accessors': accessors, 'bufferViews': listed,
        'buffers': [{'byteLength': len(out)}, {'byteLength': unpacked, 'extensions': {PACKED: {'fallback': True}}}],
        **({'images': images} if images else {}), **({'animations': clips} if clips else {}), **({'skins': skins} if skins else {}),
    }
    return new, bytes(out)


def pack(path: str, exact: tuple[str, ...] = ()) -> str:
    """Compresses the .glb at path in place, the attributes in exact without rounding them (KEY: a
    clip's; ORDER: no vertex shared, dropped or moved up or down the list; FAR: all rounded as
    a far version may be); says what was done."""
    doc, blob = opened(path)
    if PACKED in doc.get('extensionsUsed', []):
        return f'LEFT {path}: packed already'
    lib = library()
    if not lib:
        return f'WARNING: no meshoptimizer beside Blender, so {path} is left uncompressed (world/ships/blender/README.md)'
    new, body = packed(lib, doc, blob, tuple(exact))
    text = json.dumps(new, separators=(',', ':'), ensure_ascii=False).encode()
    text += b' ' * (-len(text) % 4)
    whole = struct.pack('<III', 0x46546C67, 2, 28 + len(text) + len(body)) + struct.pack('<II', len(text), 0x4E4F534A) + text + struct.pack('<II', len(body), 0x004E4942) + body
    before = os.path.getsize(path)
    beside = path + '.packing'
    pathlib.Path(beside).write_bytes(whole)
    os.replace(beside, path)                                        # whole or not at all
    return f'PACKED {path} BYTES {before} to {len(whole)}'


###############
# Run
###############

for each in FILES:
    print(pack(each, EXACT))
