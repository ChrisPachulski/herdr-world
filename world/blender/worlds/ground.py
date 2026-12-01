# The ground of a solid world or a moon, baked as structure for world/heavens.js groundMaterial and
# rockMaterial to colour and light. Run headless:
#   Blender --background --factory-startup --python world/blender/worlds/ground.py
# Writes world/blender/ground-height.webp (R = G = B the height) and ground-marks.webp (R the
# albedo, G the lines), equirectangular maps laid out as three's SphereGeometry lays
# its uv (u round from -x toward +z, v from the south pole up), which hold:
#   height (ground-height): 0.5 the datum, HEIGHT_SPAN radians of the unit sphere from black to white: impact
#      basins and their rings, highlands, crater bowls, rims, terraces and central peaks, scarps
#   albedo (ground-marks R): 0.5 plain ground, darker for the maria that flooded the basins, brighter for fresh
#      rims, ejecta blankets and rays
#   lines (ground-marks G): long lineae with their branches, chaos terrain's broken blocks, rilles; ice worlds
#      draw them as cracks, lava worlds as glowing fissures, cratered moons hardly at all
# Craters come in every size from a power law, in order of age: the oldest are worn soft and are
# buried by the basins' lava, the youngest are sharp and throw rays across what lies under them.
# Everything is worked out in 3D on the sphere's own points, so the map has no seam in longitude
# and does not pinch at the poles. Fixed seeds: the same picture on every run.
# Environment: GROUND_WIDE (default 4096) sets the width, the height is half of it;
# GROUND_QUALITY (default 80) the marks' WebP quality, GROUND_HEIGHT_QUALITY (default 95) the height's.
import os
import numpy as np
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
WIDE = int(os.environ.get('GROUND_WIDE', '4096'))
HIGH = WIDE // 2
RAYED = 0.006                                                          # the youngest craters by age, the few that still throw rays
HEIGHT_SPAN = 0.04                                                     # radians of height from R = 0 to R = 1; heavens.js reads the same
RNG = np.random.default_rng(4242)
TABLE = RNG.random(65536).astype(np.float32)                           # the lattice's values, fixed


def lattice(ix, iy, iz):
    """A value in [0, 1) for each integer lattice point, the same every run."""
    h = (ix * 73856093) ^ (iy * 19349663) ^ (iz * 83492791)
    h = h ^ (h >> 13)
    return TABLE[h & 65535]


def noise(p):
    """Smooth value noise in [0, 1] at points p (... x 3)."""
    i = np.floor(p)
    f = p - i
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0)
    i = i.astype(np.int64)
    x, y, z = i[..., 0], i[..., 1], i[..., 2]
    u, v, w = f[..., 0], f[..., 1], f[..., 2]
    def at(dx, dy, dz):
        return lattice(x + dx, y + dy, z + dz)
    a = at(0, 0, 0) + (at(1, 0, 0) - at(0, 0, 0)) * u
    b = at(0, 1, 0) + (at(1, 1, 0) - at(0, 1, 0)) * u
    c = at(0, 0, 1) + (at(1, 0, 1) - at(0, 0, 1)) * u
    d = at(0, 1, 1) + (at(1, 1, 1) - at(0, 1, 1)) * u
    return (a + (b - a) * v) + ((c + (d - c) * v) - (a + (b - a) * v)) * w


def fbm(p, octaves, gain=0.5):
    s = np.zeros(p.shape[:-1], np.float32)
    a, total = 1.0, 0.0
    for k in range(octaves):
        s += a * noise(p * (2.03 ** k) + 17.1 * k)
        total += a
        a *= gain
    return s / total


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def random_unit(n=None):
    v = RNG.standard_normal((n or 1, 3))
    v /= np.linalg.norm(v, axis=1, keepdims=True)
    return v if n else v[0]


def frame(c):
    """Two unit vectors at right angles to c and to each other: c's own tangent plane."""
    a = np.array([0.0, 1.0, 0.0]) if abs(c[1]) < 0.9 else np.array([1.0, 0.0, 0.0])
    e1 = np.cross(a, c)
    e1 /= np.linalg.norm(e1)
    return e1, np.cross(c, e1)


LAT = (np.arange(HIGH, dtype=np.float32) + 0.5) / HIGH * np.pi - np.pi / 2  # row 0 is the south
LON = (np.arange(WIDE, dtype=np.float32) + 0.5) / WIDE * 2 * np.pi
_LO, _LA = np.meshgrid(LON, LAT)
P = np.stack([-np.cos(_LO) * np.cos(_LA), np.sin(_LA), np.sin(_LO) * np.cos(_LA)], -1).astype(np.float32)
del _LO, _LA
PIXEL = 2 * np.pi / WIDE                                               # one texel's angle along the equator


def patch(c, reach):
    """The rows and columns of the map within `reach` radians of the unit point c."""
    la = np.arcsin(np.clip(c[1], -1, 1))
    lo = np.arctan2(c[2], -c[0]) % (2 * np.pi)
    r0 = max(0, int((la - reach + np.pi / 2) / np.pi * HIGH) - 1)
    r1 = min(HIGH, int((la + reach + np.pi / 2) / np.pi * HIGH) + 2)
    worst = max(abs(la) + reach, 0.0)
    if worst >= np.pi / 2 - 0.02 or reach / max(np.cos(worst), 1e-3) >= np.pi:
        cols = np.arange(WIDE)
    else:
        half = reach / np.cos(worst)
        c0 = int((lo - half) / (2 * np.pi) * WIDE) - 1
        cols = np.arange(c0, int((lo + half) / (2 * np.pi) * WIDE) + 2) % WIDE
    return np.arange(r0, r1), cols


def crater_profile(d, r, fresh):
    """Height (radians) of a crater of radius r at distances d (in radii) from its middle: a bowl
    for a small one; for a large one a flat floor, terraced walls and a central peak. `fresh`
    1 for a sharp young crater, toward 0 for an old worn one."""
    depth = 0.38 * r if r < 0.008 else 0.38 * 0.008 * (r / 0.008) ** 0.45
    depth *= 0.35 + 0.65 * fresh
    big = smooth(0.006, 0.02, r)
    bowl = -(1.0 - d * d)
    flat = -(1.0 - smooth(0.4, 1.0, d) ** 1.4)
    inside = (bowl * (1 - big) + flat * big)
    inside += big * fresh * 0.07 * np.sin(d * np.pi * 7.0) * smooth(0.45, 0.6, d) * smooth(1.0, 0.85, d)   # terraces
    inside += big * smooth(0.012, 0.03, r) * 0.55 * np.exp(-(d / 0.16) ** 2)                               # the central peak
    soft = 0.08 + 0.18 * (1 - fresh)
    rim = 0.22 * np.exp(-((d - 1.0) / soft) ** 2)
    out = 0.22 * np.clip(d, 1.0, None) ** -3.0
    h = np.where(d < 1.0, inside + rim, np.maximum(out, rim))
    return h * depth


def crater(H, G, c, r, age):
    """Lay one crater at c over what is there: its bowl replaces the ground under it, its rim
    and blanket are thrown over it; the fresh ones brighten their rim and blanket and the
    youngest throw rays."""
    fresh = 1.0 - age
    rays = age < RAYED and r > 0.006
    reach = r * (9.0 if rays else 2.6)
    rows, cols = patch(c, reach)
    p = P[np.ix_(rows, cols)]
    cosang = np.clip(p @ c.astype(np.float32), -1, 1)
    ang = np.arccos(cosang)
    near = ang < reach
    if not near.any():
        return
    d = ang / r
    wobble = 1.0 + 0.06 * (fbm(p * (3.0 / r) + 3.3, 2) - 0.5) * 2      # rims are never perfect circles
    d = d * wobble
    h = H[np.ix_(rows, cols)]
    g = G[np.ix_(rows, cols)]
    erase = (0.3 + 0.65 * fresh) * smooth(1.05, 0.6, d)
    h = h * (1 - erase) + crater_profile(d, r, fresh) * near
    blanket = smooth(2.4, 1.0, d) * (d > 0.85) * fresh ** 2
    g = g + 0.22 * blanket - 0.06 * (d < 0.85) * fresh * smooth(0.004, 0.02, r)
    if rays:
        e1, e2 = frame(c)
        az = np.arctan2(p @ e2.astype(np.float32), p @ e1.astype(np.float32))
        seed = RNG.random() * 100
        ray = np.zeros_like(d)
        for k, (n, w) in enumerate([(7, 5.0), (13, 9.0)]):
            ray += np.clip(np.sin(az * n + seed * (k + 1) + 2.0 * np.sin(az * 3 + seed)), 0, 1) ** w
        streak = fbm(np.stack([np.cos(az) * 6, np.sin(az) * 6, np.log(np.clip(d, 1, None)) * 3 + seed], -1), 3)
        g = g + 0.22 * np.clip(ray * streak * 1.4, 0, 1) * smooth(9.0, 1.2, d) ** 1.5 * (d > 1.0) * near
    H[np.ix_(rows, cols)] = h
    G[np.ix_(rows, cols)] = g


def basin(H, G, c, r, level):
    """An old impact basin: a broad bowl ringed by scarps, its floor flooded flat by dark lava up
    to `level` of its depth, the lava wrinkled by ridges."""
    rows, cols = patch(c, r * 2.2)
    p = P[np.ix_(rows, cols)]
    ang = np.arccos(np.clip(p @ c.astype(np.float32), -1, 1))
    edge = 1.0 + 0.12 * (fbm(p * 5.0 + r * 9, 3) - 0.5) * 2
    d = ang / (r * edge)
    depth = 0.012
    h = H[np.ix_(rows, cols)]
    g = G[np.ix_(rows, cols)]
    bowl = -depth * smooth(1.05, 0.2, d) + 0.25 * depth * np.exp(-((d - 1.05) / 0.08) ** 2) + 0.12 * depth * np.exp(-((d - 1.5) / 0.05) ** 2)
    h = h * (1 - 0.6 * smooth(1.0, 0.5, d)) + bowl
    sea = smooth(level + 0.02, level - 0.03, d) * np.clip(0.6 + 0.8 * (fbm(p * 7.0 + 2.0, 3) - 0.3), 0, 1)
    sea = np.clip(sea * 1.4, 0, 1)
    floor = -depth * 0.85
    wrinkle = (1.0 - np.abs(2 * fbm(p * 26.0 + 5.0, 3) - 1)) ** 8 * 0.0012
    h = h * (1 - sea) + (floor + 0.08 * (h - floor) + wrinkle) * sea
    g = g - 0.26 * sea
    H[np.ix_(rows, cols)] = h
    G[np.ix_(rows, cols)] = g
    return sea


def arc(B, H, axis, theta, start, span, width, strength, trough):
    """A line along the small circle at angle theta round `axis`, from `start` for `span`
    radians round it, `width` radians across, fading at its ends."""
    e1, e2 = frame(axis)
    t = (P @ axis.astype(np.float32))
    dist = np.abs(np.arccos(np.clip(t, -1, 1)) - theta)
    near = dist < width * 4
    if not near.any():
        return []
    idx = np.nonzero(near)
    p = P[idx]
    phi = (np.arctan2(p @ e2.astype(np.float32), p @ e1.astype(np.float32)) - start) % (2 * np.pi)
    along = phi / span
    inside = (along < 1.0)
    ends = smooth(0.0, 0.06, along) * smooth(1.0, 0.94, along) * inside
    line = np.exp(-(dist[idx] / width) ** 2) * ends * strength
    B[idx] = np.maximum(B[idx], line)
    H[idx] -= trough * line
    return [(start + span * f) for f in RNG.random(3)]


def worley_edges(p, scale):
    """How near each point is to the edge of the 3D Voronoi cell it lies in: 1 on an edge."""
    q = p * scale
    i = np.floor(q)
    f1 = np.full(q.shape[:-1], 9.0, np.float32)
    f2 = np.full(q.shape[:-1], 9.0, np.float32)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                g = i + np.array([dx, dy, dz], np.float32)
                gi = g.astype(np.int64)
                jitter = np.stack([lattice(gi[..., 0], gi[..., 1], gi[..., 2]), lattice(gi[..., 0] + 7, gi[..., 1], gi[..., 2]), lattice(gi[..., 0], gi[..., 1] + 11, gi[..., 2])], -1)
                dist = np.linalg.norm(g + jitter - q, axis=-1)
                f2 = np.where(dist < f1, f1, np.minimum(f2, dist))
                f1 = np.minimum(f1, dist)
    return np.exp(-((f2 - f1) / 0.08) ** 2)


def bake():
    H = np.zeros((HIGH, WIDE), np.float32)
    G = np.full((HIGH, WIDE), 0.5, np.float32)
    B = np.zeros((HIGH, WIDE), np.float32)
    # Highlands and lowlands: the crust's broad swell, then rough ground on it.
    H += 0.006 * (fbm(P * 1.6 + 1.0, 4) - 0.5) * 2 + 0.0015 * (fbm(P * 9.0 + 3.0, 4) - 0.5) * 2
    G += 0.08 * (fbm(P * 3.0 + 8.0, 4) - 0.5) * 2

    # The craters, oldest first, from a power law of sizes; the basins land among the oldest.
    rmin = max(0.0032, 2.2 * PIXEL)
    count = int(14000 * (0.0032 / rmin) ** 1.6)
    radii = np.clip(rmin * RNG.random(count) ** (-1.0 / 1.75), rmin, 0.16)
    ages = RNG.random(count)
    centres = random_unit(count)
    chains = []                                                        # crater chains: secondaries strung along great circles
    for k in range(10):
        c0, ax = random_unit(), random_unit()
        ax = np.cross(c0, ax)
        ax /= np.linalg.norm(ax)
        r = rmin * (1.0 + 1.5 * RNG.random())
        age = 0.4 + 0.5 * RNG.random()
        for j in range(int(6 + 10 * RNG.random())):
            ang = j * r * 2.1
            c = c0 * np.cos(ang) + np.cross(ax, c0) * np.sin(ang)
            chains.append((c, r * (0.8 + 0.4 * RNG.random()), age + 0.02 * j))
    items = [(centres[i], radii[i], ages[i]) for i in range(count)] + chains
    items.sort(key=lambda it: -it[2])
    basins = [(random_unit(), 0.22 + 0.32 * RNG.random(), 0.6 + 0.25 * RNG.random()) for _ in range(8)]
    laid = False
    for c, r, age in items:
        if not laid and age < 0.72:
            for bc, br, lvl in basins:
                basin(H, G, bc, br, lvl)
            laid = True
        crater(H, G, c, r, age)
    print('craters', len(items))

    # Lines: long lineae in families of gently curved arcs, each sprouting branches; rilles and
    # scarps among them. Ice worlds show them most, lava worlds glow along them.
    for k in range(110):
        axis = random_unit()
        theta = np.pi / 2 - (0.05 + 0.5 * RNG.random() ** 2) * RNG.choice([-1, 1])
        width = PIXEL * (1.1 + 3.0 * RNG.random() ** 2)
        span = 0.25 + 1.3 * RNG.random()
        starts = arc(B, H, axis, theta, RNG.random() * 2 * np.pi, span, width, 0.55 + 0.45 * RNG.random(), 0.00005)
        for s in starts[:2] if RNG.random() < 0.7 else []:
            tilt = random_unit()
            arc(B, H, unit_mix(axis, tilt, 0.35), theta, s, 0.2 + 0.6 * RNG.random(), width * 0.7, 0.5, 0.00003)
    # Chaos terrain: patches where the crust broke into rafted blocks, drawn as lines only, so a
    # cratered moon that wears the height and albedo does not show them.
    for k in range(4):
        c = random_unit()
        r = 0.12 + 0.12 * RNG.random()
        rows, cols = patch(c, r * 1.3)
        p = P[np.ix_(rows, cols)]
        ang = np.arccos(np.clip(p @ c.astype(np.float32), -1, 1))
        inside = smooth(r * 1.1, r * 0.7, ang * (1 + 0.2 * (fbm(p * 8.0, 2) - 0.5)))
        edges = worley_edges(p, 70.0)
        b = B[np.ix_(rows, cols)]
        B[np.ix_(rows, cols)] = np.maximum(b, 0.7 * edges * inside)
    return H, np.clip(G, 0, 1), np.clip(B, 0, 1)


def unit_mix(a, b, t):
    v = a * (1 - t) + b * t
    return v / np.linalg.norm(v)


def write(name, rgb, quality):
    """One map as WebP: data, not colour, so no transform on save."""
    high, wide = rgb.shape[:2]
    img = np.ones((high, wide, 4), np.float32)
    img[..., :3] = rgb
    image = bpy.data.images.new(name, wide, high, alpha=False)
    image.colorspace_settings.name = 'Non-Color'
    image.pixels.foreach_set(img.ravel())
    scene = bpy.context.scene
    scene.view_settings.view_transform = 'Standard'
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.quality = quality
    out = os.path.join(os.path.dirname(HERE), name + '.webp')
    image.save_render(out, scene=scene)
    return out


def save(H, G, B):
    """Two maps, because lossy WebP keeps brightness sharp and colour only at half size: lines
    packed beside the height in one picture leaked into it, and the slope the page takes from
    the height drew every line and chaos block as relief. The height goes alone, grey in all
    three channels, so nothing rides with it; albedo and lines share the other."""
    quality = int(os.environ.get('GROUND_QUALITY', '80'))
    height = np.clip(0.5 + H / HEIGHT_SPAN, 0, 1)
    a = write('ground-height', np.repeat(height[..., None], 3, -1), int(os.environ.get('GROUND_HEIGHT_QUALITY', '95')))   # the slope is taken from it: kept finer
    b = write('ground-marks', np.stack([G, B, np.zeros_like(G)], -1), quality)
    return height, a, b


H, G, B = bake()
height, a, b = save(H, G, B)
print('ground maps', a, os.path.getsize(a), 'bytes;', b, os.path.getsize(b), 'bytes; height', float(height.mean()), 'albedo', float(G.mean()), 'lines', float(B.mean()))
if os.environ.get('GROUND_CHECK'):                                    # keep the true height and lines, to measure what the WebP coding does to them
    np.save(os.path.join(os.environ['GROUND_CHECK'], 'height.npy'), height.astype(np.float32))
    np.save(os.path.join(os.environ['GROUND_CHECK'], 'lines.npy'), B.astype(np.float32))
