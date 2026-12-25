# The corridors' surfaces made in Blender (46 to 52): each is first a relief in metres, worked out on
# a tile, then its colour, laid by what the relief is there (paint worn pale at an edge, grime where
# it is shut in), its slopes as a normal map, and its hollows' shade, which Cycles bakes from the
# relief as real geometry with its own copies round it, so every tile wraps.
#
#   Blender --background --factory-startup --python world/ships/tardis/blender/hall/hall.py [-- board frame bone floor door copper]
#
# Writes <tile>-color.jpg, <tile>-normal.jpg and <tile>-shade.jpg beside this file, and
# <tile>-height.jpg for the tiles relief.js follows the eye into. relief.js holds the same sizes. The ship
# reads the door, the copper and the floor's colour and slopes; the walls, frames and coral are areas/halls' own now.
import math, os, sys
import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'METAL'
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type != 'CPU'
sc.cycles.device = 'GPU'
sc.world = bpy.data.worlds.new('w')

def lin(s):
    c = np.array([int(s[k:k + 2], 16) / 255 for k in (1, 3, 5)], np.float32)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

def grid(w, h, wide, tall):
    """Each pixel's place in metres: x along the tile, y up it."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    return (xx + 0.5) / w * wide, (yy + 0.5) / h * tall

def noise(shape, size, short, long, seed, slope=1.0):
    """Tiling noise of deviation 1 whose features run from short to long metres across."""
    h, w = shape
    fy = np.fft.fftfreq(h, size[1] / h)[:, None]
    fx = np.fft.rfftfreq(w, size[0] / w)[None, :]
    f = np.hypot(fx, fy)
    band = np.exp(-(f * short) ** 2) * (1 - np.exp(-(f * long) ** 2)) / np.maximum(f, 1e-3) ** slope
    out = np.fft.irfft2(np.fft.rfft2(np.random.default_rng(seed).standard_normal(shape)) * band, s=shape)
    return (out / out.std()).astype(np.float32)

def near(shape, size, cx, cy, reach):
    """The pixels within reach metres of a point, wrapped round the tile, and how far each lies from it."""
    axes = []
    for count, wide, c in ((shape[0], size[1], cy), (shape[1], size[0], cx)):
        px = wide / count
        k = np.arange(int((c - reach) / px) - 1, int((c + reach) / px) + 2)
        axes.append((k % count, (k + 0.5) * px - c))
    dy, dx = np.meshgrid(axes[0][1], axes[1][1], indexing='ij')
    return np.ix_(axes[0][0], axes[1][0]), dx.astype(np.float32), dy.astype(np.float32)

def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def over(under, ink, k):
    return under + (np.asarray(ink, np.float32) - under) * np.clip(k, 0, 1)[..., None]

def slopes(h, size, wrap=(True, True)):
    dy, dx = size[1] / h.shape[0], size[0] / h.shape[1]
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * dx) if wrap[0] else np.gradient(h, dx, axis=1)
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * dy) if wrap[1] else np.gradient(h, dy, axis=0)
    n = np.stack([-gx, -gy, np.ones_like(h)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)

def shade(h, size, reach, out, samples=96):
    """The relief's own shade: its height as a mesh with eight copies round it, baked onto a card."""
    fine = max(1, h.shape[1] // 1024)
    low = h[::fine, ::fine]
    rows, cols = low.shape
    x, y = np.meshgrid(np.arange(cols + 1) / cols * size[0], np.arange(rows + 1) / rows * size[1])
    z = np.pad(low, ((0, 1), (0, 1)), mode='wrap')
    verts = np.stack([x, y, z], -1).reshape(-1, 3).astype(np.float32)
    a = (np.arange(rows)[:, None] * (cols + 1) + np.arange(cols)[None]).ravel()
    faces = np.stack([a, a + 1, a + cols + 2, a + cols + 1], -1).astype(np.int32)
    mesh = bpy.data.meshes.new('relief')
    mesh.vertices.add(len(verts))
    mesh.vertices.foreach_set('co', verts.ravel())
    mesh.loops.add(faces.size)
    mesh.loops.foreach_set('vertex_index', faces.ravel())
    mesh.polygons.add(len(faces))
    mesh.polygons.foreach_set('loop_start', np.arange(len(faces), dtype=np.int32) * 4)
    mesh.update(calc_edges=True)
    mesh.materials.append(bpy.data.materials.new('relief'))
    made = []
    for i in (0, -1, 1):
        for j in (0, -1, 1):
            o = bpy.data.objects.new('relief', mesh)
            o.location = (i * size[0], j * size[1], 0)
            sc.collection.objects.link(o)
            made.append(o)
    card = bpy.data.meshes.new('card')
    top = float(h.max()) + 0.01
    card.from_pydata([(0, 0, top), (size[0], 0, top), (size[0], size[1], top), (0, size[1], top)], [], [(0, 1, 2, 3)])
    uv = card.uv_layers.new()
    for k, at in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
        uv.data[k].uv = at
    m = bpy.data.materials.new('card')
    m.use_nodes = True
    slot = m.node_tree.nodes.new('ShaderNodeTexImage')
    m.node_tree.nodes.active = slot
    card.materials.append(m)
    flat = bpy.data.objects.new('card', card)
    sc.collection.objects.link(flat)
    img = bpy.data.images.new('shade', out[0], out[1], float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'
    slot.image = img
    bpy.ops.object.select_all(action='DESELECT')
    made[0].select_set(True)
    flat.select_set(True)
    bpy.context.view_layer.objects.active = flat
    sc.cycles.samples = samples
    sc.world.light_settings.distance = reach
    bpy.ops.object.bake(type='AO', use_selected_to_active=True, cage_extrusion=0.0, max_ray_distance=0.5, margin=0, use_clear=True)
    ao = np.array(img.pixels[:], np.float32).reshape(out[1], out[0], 4)[:, :, 0]
    for o in made + [flat]:
        bpy.data.objects.remove(o)
    return ao

def save(name, pixels, srgb=False, quality=90):
    if pixels.ndim == 2:
        pixels = np.repeat(pixels[..., None], 3, axis=2)
    p = np.clip(pixels, 0, 1).astype(np.float32)
    if srgb:
        p = np.where(p <= 0.0031308, p * 12.92, 1.055 * p ** (1 / 2.4) - 0.055)
    h, w = p.shape[:2]
    img = bpy.data.images.new(name, w, h)
    img.pixels[:] = np.concatenate([p, np.ones((h, w, 1), np.float32)], 2).ravel()
    img.filepath_raw = os.path.join(HERE, name + '.jpg')
    img.file_format = 'JPEG'
    img.save(quality=quality)
    bpy.data.images.remove(img)
    print('WROTE', name, w, h, os.path.getsize(os.path.join(HERE, name + '.jpg')))

def half(p):
    return p.reshape(p.shape[0] // 2, 2, p.shape[1] // 2, 2, -1).mean((1, 3))

def write(name, h, size, color, out, reach, floor=None, top=None, extra=None, wrap=(True, True), halved=()):
    """A tile's maps; those named in halved are kept at half their size, where no eye comes near enough to tell."""
    small = {kind: half if kind in halved else (lambda p: p) for kind in ('color', 'normal')}
    save(name + '-color', small['color'](color()), srgb=True, quality=78)
    save(name + '-normal', small['normal'](slopes(h + (extra if extra is not None else 0), size, wrap) * 0.5 + 0.5), quality=76)
    if 'KEEP' not in os.environ:                                        # KEEP=1: a new colour over the same relief, the slow bake left as it is
        save(name + '-shade', np.clip(shade(h, size, reach, out), 0, 1), quality=80)
    if floor is not None:
        fine = h.shape[1] // out[0]
        low = h.reshape(out[1], fine, out[0], fine).mean((1, 3))
        save(name + '-height', (low - floor) / (top - floor), quality=95)

###############
# The walls' board: TILE square, u round the corridor, v along it. Its dishes, its small plates and
# its seams stand where corridors.js hallTile() paints them at the lowest graphics level.
###############

TILE = 2.4
DISCS = [(0.55, 0.62, 0.27), (1.75, 1.78, 0.25), (1.95, 0.48, 0.17)]    # x, y down from the top, radius
PLATES = [(1.35, 1.0), (0.42, 1.8), (1.05, 2.22)]
FLOOR, TOP = -0.100, 0.017                                              # relief.js BOARD: the relief's lowest and highest, in metres

def board():
    n = 2048
    size = (TILE, TILE)
    x, up = grid(n, n, TILE, TILE)
    y = TILE - up
    mm = lambda short, long, seed, slope=1.0: noise((n, n), size, short, long, seed, slope)
    ragged = mm(0.006, 0.09, 1, 1.2)
    patchy = mm(0.12, 0.9, 2, 1.2)
    broad = mm(0.25, 2.0, 3, 1.0)
    h = 0.0006 * mm(0.10, 0.6, 4)
    inside = np.zeros((n, n), np.float32)                               # how far into a dish, 0 to 1
    edge = np.full((n, n), 9.0, np.float32)                             # metres to the nearest worn edge
    for cx, cy, r in DISCS:
        d = np.hypot(x - cx, y - cy)
        deep = 0.36 * r
        t = np.clip((r - d) / (0.26 * r), 0, 1)
        bowl = np.clip(1 - (d / (0.76 * r)) ** 2, 0, 1)
        sunk = deep * (0.76 * np.sin(t * math.pi / 2) ** 0.9 + 0.24 * bowl)
        rim = np.exp(-((d - r - 0.009) / 0.007) ** 2)
        h = np.where(d < r, -sunk, h) + 0.0032 * rim
        inside = np.maximum(inside, step(0.0, 0.5, t))
        edge = np.minimum(edge, np.abs(d - r - 0.002))
    plate = np.zeros((n, n), np.float32)
    foot = np.full((n, n), 9.0, np.float32)
    for px, py in PLATES:
        q = np.stack([np.abs(x - px) - 0.12 + 0.01, np.abs(y - py) - 0.07 + 0.01])
        sd = np.hypot(np.maximum(q[0], 0), np.maximum(q[1], 0)) + np.minimum(np.maximum(q[0], q[1]), 0) - 0.01
        stand = 0.0145 * step(0, 0.008, -sd)
        line = np.exp(-((sd + 0.02) / 0.0022) ** 2)
        h = h + stand - 0.003 * line
        for sx in (-1, 1):
            bolt = np.hypot(x - px - sx * 0.092, y - py)
            h = h + 0.0022 * step(0.008, 0.006, bolt) - 0.0014 * step(0.0016, 0.0008, np.abs(y - py - (x - px - sx * 0.092) * 0.7)) * (bolt < 0.006)
        plate = np.maximum(plate, step(0.001, -0.001, sd))
        foot = np.minimum(foot, np.where(sd > 0, sd, 9))
        edge = np.minimum(edge, np.abs(sd + 0.004) + 0.004)
    along = np.minimum.reduce([np.abs(x), np.abs(x - TILE), np.abs(x - TILE / 2)])
    across = np.minimum(np.abs(y), np.abs(y - TILE))
    seam = np.minimum(along, across) + 0.0007 * ragged
    h = h - 0.013 * step(0.0085, 0.0045, seam) - 0.0025 * np.exp(-np.clip(seam - 0.006, 0, 9) / 0.006)
    # Paint gone from the edges, in runs: here and there a good way in, elsewhere not at all.
    seamed = np.where(inside > 0, 9, np.abs(seam - 0.009))
    near = np.minimum(edge, seamed)
    bite = 0.0022 + 0.0062 * np.clip(0.5 * ragged + 0.55 * patchy, 0, 2.2)
    chip = step(0.35, 0.75, np.clip(bite * (1 - 0.6 * plate) / np.maximum(near, 1e-4), 0, 3) * step(-0.75, 0.6, 0.6 * ragged + 0.9 * patchy) * 0.55) * (seam > 0.0065) * (inside <= 0)
    lone = step(3.15, 3.35, ragged + 0.5 * patchy) * (inside < 0.1)
    chip = np.maximum(chip, lone)
    h = h - 0.0009 * chip

    fine = mm(0.0025, 0.02, 5, 0.6)
    brushed = noise((n, n), (TILE, TILE), 0.004, 0.05, 6, 0.8)
    extra = 0.00007 * fine + 0.00028 * mm(0.03, 0.12, 7)
    def color():
        c = np.ones((n, n, 3), np.float32) * lin('#8A9382')
        c = c * (1 + 0.06 * broad + 0.05 * patchy + 0.05 * brushed + 0.05 * fine)[..., None]
        c = over(c, lin('#5E6350'), 0.2 * step(0.2, 2.2, mm(0.03, 0.6, 8, 1.6)))
        c = over(c, lin('#A7AB96'), 0.16 * step(0.4, 2.4, mm(0.01, 0.4, 9, 1.5)))
        c = c * (1 - inside[..., None] * (1 - np.array([0.56, 0.49, 0.38], np.float32)))
        c = over(c, lin('#6A5C42') * (1 + 0.12 * fine + 0.10 * patchy)[..., None], 0.92 * plate)
        dirt = np.exp(-np.clip(seam - 0.006, 0, 9) / 0.022) * 0.55 + np.exp(-foot / 0.016) * 0.55
        for cx, cy, r in DISCS:
            d = np.hypot(x - cx, y - cy)
            dirt = dirt + 0.5 * np.exp(-np.abs(d - r) / 0.03) * (0.6 + 0.4 * np.clip(ragged, -1, 1))
        c = over(c, lin('#2A2417'), np.clip(dirt * (0.62 + 0.3 * patchy), 0, 0.8))
        c = over(c, lin('#D2C7A4') * (1 + 0.08 * fine)[..., None], 0.86 * chip)
        c = over(c, lin('#0E0C08'), step(0.0075, 0.005, seam) * 0.85)
        return c
    write('board', h, size, color, (1024, 1024), 0.16, FLOOR, TOP, extra)

###############
# The frames' cast band, unrolled: u from the crown's middle down to one foot, v across it from the
# wall on one face, over the inside, to the wall on the other (corridors.js band()).
###############

LONG = 4.61                                                                     # corridors.js: half round the hexagon
ACROSS = 0.5236                                                                 # its face, bevel, inside, bevel and face
JOINTS = (1.35, 1.35 + 2.072)                                                   # the ceiling corner and the waist
OCHRE = (0.675, 1.35 + 0.3 * 2.072, 1.35 + 0.7 * 2.072, 1.35 + 2.072 + 0.594)   # its ochre plates' middles

def frame():
    w, hh = 4096, 512
    size = (LONG, ACROSS)
    x, y = grid(w, hh, LONG, ACROSS)
    mm = lambda short, long, seed, slope=1.0: noise((hh, w), size, short, long, seed, slope)
    ragged, patchy = mm(0.005, 0.08, 11, 1.2), mm(0.08, 0.5, 12, 1.2)
    fine = mm(0.0025, 0.018, 13, 0.6)
    side = np.minimum(y, ACROSS - y)                                    # metres in from the wall on either face
    bevel = np.abs(side - 0.0859)                                       # from the middle of a bevel
    h = 0.0011 * mm(0.04, 0.25, 14) + 0.0004 * mm(0.012, 0.05, 15)
    ochre = np.zeros((hh, w), np.float32)
    rim = np.full((hh, w), 9.0, np.float32)
    for at in OCHRE:
        q = np.stack([np.abs(x - at) - 0.112, np.abs(side - 0.0455) - 0.0405])
        sd = np.hypot(np.maximum(q[0], 0), np.maximum(q[1], 0)) + np.minimum(np.maximum(q[0], q[1]), 0) - 0.004
        ochre = np.maximum(ochre, step(0.0006, -0.0008, sd))
        rim = np.minimum(rim, np.abs(sd))
        h = h - 0.005 * np.exp(-(sd / 0.0028) ** 2) + 0.0022 * step(0, -0.006, sd)
    mitre = np.minimum.reduce([np.abs(x - j) for j in JOINTS])
    h = h - 0.003 * np.exp(-(mitre / 0.0025) ** 2)
    bite = 0.0024 + 0.0062 * np.clip(0.75 * ragged + 0.6 * patchy, -0.4, 2.2)
    chip = step(0.8, 1.15, bite / np.maximum(bevel, 1e-4))
    chip = np.maximum(chip, step(3.2, 3.4, ragged + 0.45 * patchy))
    worn = step(0.5, 1.0, (0.0035 + 0.003 * ragged) / np.maximum(rim, 1e-4)) * step(-0.2, 0.9, patchy)
    h = h - 0.0012 * chip
    def color():
        c = np.ones((hh, w, 3), np.float32) * lin('#9A9F8A')
        c = c * (1 + 0.06 * patchy + 0.05 * fine + 0.04 * mm(0.02, 0.2, 16))[..., None]
        c = over(c, lin('#666A56'), 0.2 * step(0.2, 2.2, mm(0.02, 0.5, 17, 1.6)))
        c = over(c, lin('#A67C2C') * (1 + 0.10 * patchy + 0.10 * fine)[..., None], 0.95 * ochre)
        dirt = 0.6 * np.exp(-side / 0.014) + 0.5 * np.exp(-np.clip(LONG - x, 0, 9) / 0.12) + 0.5 * np.exp(-rim / 0.007) + 0.4 * np.exp(-mitre / 0.01)
        c = over(c, lin('#2C2618'), np.clip(dirt * (0.7 + 0.35 * patchy), 0, 0.85))
        return over(c, lin('#DCD2B2') * (1 + 0.08 * fine)[..., None], 0.72 * np.maximum(chip * (1 - 0.35 * ochre), 0.7 * worn))
    write('frame', h, size, color, (2048, 256), 0.05, extra=0.00008 * fine, wrap=(False, False), halved=('normal',))

###############
# The coral's bone: u round a limb, v along it.
###############

BONE = (0.5, 1.0)

def bone():
    w, hh = 1024, 2048
    x, y = grid(w, hh, *BONE)
    mm = lambda short, long, seed, slope=1.0: noise((hh, w), BONE, short, long, seed, slope)
    drawn = lambda short, long, seed, k: noise((hh, w), (BONE[0], BONE[1] / k), short, long, seed, 1.2)
    fine = mm(0.0018, 0.012, 21, 0.6)
    sway = 0.016 * np.sin(2 * math.pi * y + 0.7) + 0.007 * np.sin(4 * math.pi * y + 2.1)
    t = 2 * math.pi * (x + sway) / BONE[0]
    ridge = 0.5 * np.cos(3 * t) + 0.35 * np.cos(5 * t + 1.3) + 0.25 * np.cos(8 * t + 0.4)
    ridge = ridge * np.clip(0.75 + 0.45 * drawn(0.05, 0.4, 28, 2), 0, 1.8)
    h = 0.0052 * ridge + 0.0006 * drawn(0.03, 0.16, 22, 3) + 0.0012 * mm(0.06, 0.25, 23)
    rng = np.random.default_rng(24)
    pit = np.zeros((hh, w), np.float32)
    for k in range(300):
        cx, cy = rng.random() * BONE[0], rng.random() * BONE[1]
        r = 0.0009 + 0.0070 * rng.random() ** 6
        a, long = rng.normal(math.pi / 2, 0.5), 1 + 0.9 * rng.random()
        at, dx, dy = near((hh, w), BONE, cx, cy, 2.6 * r)
        u, v = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a)
        d = np.hypot(u / long, v) / r
        pit[at] = np.maximum(pit[at], step(1.25, 0.3, d) * min(1, r / 0.0030) * (0.45 + 0.55 * rng.random()))
    h = h - 0.0045 * pit
    def color():
        c = np.ones((hh, w, 3), np.float32) * lin('#BA9C6E')
        c = over(c, lin('#DCC698'), 0.42 * step(-0.1, 1.3, ridge + 0.4 * drawn(0.02, 0.12, 25, 4)))
        c = over(c, lin('#8A6A46'), 0.32 * step(0.2, 2.2, mm(0.04, 0.3, 26, 1.2) - 0.5 * ridge))
        c = c * (1 + 0.07 * fine + 0.08 * mm(0.01, 0.06, 27))[..., None]
        return over(c, lin('#382413'), 0.8 * pit)
    write('bone', h, BONE, color, (512, 1024), 0.03, extra=0.00006 * fine)

###############
# The floor: sealed concrete, scuffed pale and stained, SPREAD square.
###############

SPREAD = 4.0

def ground():
    n = 2048
    size = (SPREAD, SPREAD)
    x, y = grid(n, n, *size)
    mm = lambda short, long, seed, slope=1.0: noise((n, n), size, short, long, seed, slope)
    fine, blotch, broad = mm(0.004, 0.03, 31, 0.7), mm(0.02, 0.35, 32, 1.2), mm(0.25, 2.0, 33, 1.0)
    flake = step(1.5, 2.3, 0.95 * mm(0.005, 0.05, 34, 0.9) + 0.45 * blotch + 0.35 * broad)
    scratch = np.zeros((n, n), np.float32)
    rng = np.random.default_rng(35)
    for k in range(420):
        cx, cy, a = rng.random() * SPREAD, rng.random() * SPREAD, rng.random() * math.pi
        long = 0.04 + 0.30 * rng.random() ** 2.5
        at, dx, dy = near((n, n), size, cx, cy, long * 1.1)
        u, v = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a)
        v = v - 0.22 * (rng.random() - 0.5) * u * u / long
        scratch[at] = np.maximum(scratch[at], step(0.0026, 0.0008, np.abs(v)) * step(long, long * 0.5, np.abs(u)) * (0.25 + 0.5 * rng.random()))
    h = 0.0002 * blotch + 0.0003 * mm(0.08, 0.4, 36) - 0.0003 * flake - 0.0004 * scratch
    def color():
        c = np.ones((n, n, 3), np.float32) * lin('#7C8177')
        c = c * (1 + 0.07 * broad + 0.04 * blotch + 0.05 * fine)[..., None]
        c = over(c, lin('#5A5B52'), 0.25 * step(0.2, 2.4, mm(0.06, 0.7, 37, 1.3)))
        c = over(c, lin('#C2B898'), 0.3 * flake)
        return over(c, lin('#C8C0A4'), 0.5 * scratch)
    write('floor', h, size, color, (1024, 1024), 0.03, extra=0.00004 * fine)

###############
# The doors' dark boards, PLANKS square: four upright planks, their grain and their worn edges.
###############

PLANKS = (0.8, 1.6)

def door():
    w, hh = 1024, 2048
    x, y = grid(w, hh, *PLANKS)
    mm = lambda short, long, seed, slope=1.0: noise((hh, w), PLANKS, short, long, seed, slope)
    drawn = lambda short, long, seed, k: noise((hh, w), (PLANKS[0], PLANKS[1] / k), short, long, seed, 1.0)
    grain, coarse, patchy = drawn(0.002, 0.02, 41, 14), drawn(0.008, 0.08, 42, 9), mm(0.06, 0.5, 43, 1.2)
    ragged = mm(0.005, 0.06, 44, 1.2)
    wide = PLANKS[0] / 4
    seam = np.abs((x + wide / 2) % wide - wide / 2)
    plank = np.floor(x / wide)
    h = 0.0006 * coarse + 0.00025 * grain - 0.006 * step(0.0065, 0.002, seam) - 0.0016 * np.exp(-seam / 0.006)
    chip = step(0.8, 1.2, (0.004 + 0.006 * np.clip(0.6 * ragged + 0.7 * patchy, -0.6, 2)) / np.maximum(np.abs(seam - 0.007), 1e-4))
    def color():
        c = np.ones((hh, w, 3), np.float32) * lin('#463C32')
        c = c * (1 + 0.16 * coarse + 0.13 * grain + 0.10 * patchy + 0.10 * np.sin(plank * 2.3 + 1))[..., None]
        c = over(c, lin('#8C6C48'), 0.45 * chip + 0.25 * step(1.5, 2.4, ragged + 0.4 * patchy))
        return over(c, lin('#0A0705'), 0.85 * step(0.006, 0.003, seam))
    write('door', h, PLANKS, color, (512, 1024), 0.03, halved=('color', 'normal'))

###############
# The zero room's copper sheet, PRESSED square: a dish at each corner and one in the middle, each
# with its rolled rim.
###############

PRESSED = 0.8
SUNK, PROUD = -0.040, 0.006                                             # relief.js COPPER

def copper():
    n = 1024
    size = (PRESSED, PRESSED)
    x, y = grid(n, n, *size)
    mm = lambda short, long, seed, slope=1.0: noise((n, n), size, short, long, seed, slope)
    fine, patchy, ragged = mm(0.002, 0.014, 51, 0.7), mm(0.05, 0.4, 52, 1.2), mm(0.005, 0.05, 53, 1.2)
    r = 0.15
    d = np.minimum.reduce([np.hypot(x - a * PRESSED, y - b * PRESSED) for a, b in ((0, 0), (1, 0), (0, 1), (1, 1), (0.5, 0.5))])
    t = np.clip((r - d) / (0.42 * r), 0, 1)
    h = 0.0005 * mm(0.05, 0.3, 54) - 0.038 * (0.72 * np.sin(t * math.pi / 2) + 0.28 * np.clip(1 - (d / (0.6 * r)) ** 2, 0, 1)) * (d < r) + 0.0045 * np.exp(-((d - r - 0.006) / 0.0055) ** 2)
    inside = step(0, 0.5, t)
    rubbed = step(0.75, 1.2, (0.005 + 0.004 * ragged) / np.maximum(np.abs(d - r - 0.005), 1e-4))
    def color():
        c = np.ones((n, n, 3), np.float32) * lin('#A67242')
        c = c * (1 + 0.05 * patchy + 0.04 * fine + 0.03 * mm(0.015, 0.1, 55))[..., None]
        c = over(c, lin('#6E3A16'), 0.16 * step(0.2, 2.2, mm(0.02, 0.4, 56, 1.6)) + 0.3 * inside)
        c = over(c, lin('#3A1C0A'), 0.55 * np.exp(-np.clip(d - r - 0.014, 0, 9) / 0.008) * (d > r + 0.012) + 0.3 * np.exp(-np.abs(d - r + 0.012) / 0.01) * (d < r))
        return over(c, lin('#DCA468'), 0.4 * rubbed)
    write('copper', h, size, color, (512, 512), 0.08, SUNK, PROUD, 0.00006 * fine, halved=('normal',))

TILES = {'board': board, 'frame': frame, 'bone': bone, 'floor': ground, 'door': door, 'copper': copper}
asked = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else list(TILES)
for name in asked:
    TILES[name]()
