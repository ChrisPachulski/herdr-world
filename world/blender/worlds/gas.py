# The cloud tops of a gas giant, baked as structure for world/heavens.js gasMaterial to colour.
# Run headless:
#   Blender --background --factory-startup --python world/blender/worlds/gas.py
# Writes world/blender/gas.webp, an equirectangular map laid out as three's SphereGeometry lays
# its uv (u round from -x toward +z, v from the south pole up), whose channels are:
#   R  the belt and zone value: 0 a dark belt, 1 a pale zone, its edges torn into festoons
#   G  fine cloud detail and filaments drawn out along the flow
#   B  storms and vortices: the great oval, chains of small ovals, the wakes they leave
# Everything is worked out in 3D on the sphere's own points, so the map has no seam in
# longitude and does not pinch at the poles. Fixed seeds: the same picture on every run.
# Environment: GAS_WIDE (default 4096) sets the width; the height is half of it.
import os
import numpy as np
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), 'gas.webp')
WIDE = int(os.environ.get('GAS_WIDE', '4096'))
HIGH = WIDE // 2
RNG = np.random.default_rng(31337)
TABLE = RNG.random(65536).astype(np.float32)                   # the lattice's values, fixed


def lattice(ix, iy, iz):
    """A value in [0, 1) for each integer lattice point, the same every run."""
    h = (ix * 73856093) ^ (iy * 19349663) ^ (iz * 83492791)
    h = h ^ (h >> 13)
    return TABLE[h & 65535]


def noise(p):
    """Smooth value noise in [0, 1] at points p (n x 3)."""
    i = np.floor(p)
    f = p - i
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0)
    i = i.astype(np.int64)
    x, y, z = i[:, 0], i[:, 1], i[:, 2]
    u, v, w = f[:, 0], f[:, 1], f[:, 2]
    def at(dx, dy, dz):
        return lattice(x + dx, y + dy, z + dz)
    a = at(0, 0, 0) + (at(1, 0, 0) - at(0, 0, 0)) * u
    b = at(0, 1, 0) + (at(1, 1, 0) - at(0, 1, 0)) * u
    c = at(0, 0, 1) + (at(1, 0, 1) - at(0, 0, 1)) * u
    d = at(0, 1, 1) + (at(1, 1, 1) - at(0, 1, 1)) * u
    return (a + (b - a) * v) + ((c + (d - c) * v) - (a + (b - a) * v)) * w


def fbm(p, octaves, gain=0.5):
    s = np.zeros(len(p), np.float32)
    a, total = 1.0, 0.0
    for k in range(octaves):
        s += a * noise(p * (2.03 ** k) + 17.1 * k)
        total += a
        a *= gain
    return s / total


def turn(p, axis, angle):
    """p turned about the unit axis (n x 3 or 3) by angle (n) radians, as Rodrigues gives it."""
    axis = np.broadcast_to(axis, p.shape)
    c, s = np.cos(angle)[:, None], np.sin(angle)[:, None]
    return p * c + np.cross(axis, p) * s + axis * (np.sum(axis * p, 1) * (1.0 - c[:, 0]))[:, None]


def unit(p):
    return p / np.linalg.norm(p, axis=1, keepdims=True)


def point(lat, lon):
    """The sphere's point at a latitude and longitude, as SphereGeometry places u = lon / 2 pi."""
    return np.array([-np.cos(lon) * np.cos(lat), np.sin(lat), np.sin(lon) * np.cos(lat)])


def jets(lat):
    """The zonal wind at each latitude: jets alternating east and west, weaker toward the poles."""
    return (np.sin(lat * 9.0) + 0.45 * np.sin(lat * 17.0 + 0.7)) * np.cos(lat) ** 0.6


def vortices():
    """Each storm as (latitude, longitude, radius across, radius along, spin): the great oval,
    a chain of white ovals south of it, small dark spots, and scattered eddies."""
    out = [(-0.38, 2.1, 0.075, 0.16, 5.0)]                                 # the great storm
    for k in range(9):                                                     # a chain of white ovals
        out.append((-0.62 + 0.02 * RNG.standard_normal(), 0.4 + k * 0.71 + 0.12 * RNG.standard_normal(), 0.028, 0.045, -4.0))
    for k in range(14):                                                    # small spots in the belts
        lat = RNG.choice([0.3, 0.52, -0.15, 0.78, -0.88]) + 0.03 * RNG.standard_normal()
        r = 0.012 + 0.016 * RNG.random()
        out.append((lat, RNG.random() * 2 * np.pi, r, r * 1.6, RNG.choice([-1, 1]) * (3.0 + 3.0 * RNG.random())))
    return out


def bake():
    lat = (np.arange(HIGH, dtype=np.float32) + 0.5) / HIGH * np.pi - np.pi / 2   # row 0 is the south
    lon = (np.arange(WIDE, dtype=np.float32) + 0.5) / WIDE * 2 * np.pi
    LON, LAT = np.meshgrid(lon, lat)
    p = np.stack([-np.cos(LON) * np.cos(LAT), np.sin(LAT), np.sin(LON) * np.cos(LAT)], -1).reshape(-1, 3).astype(np.float32)
    lat0 = np.arcsin(np.clip(p[:, 1], -1, 1))
    lon0 = np.arctan2(p[:, 2], -p[:, 0])

    # The storms first: each winds the flow round its centre, tight in its eye and loose at its edge.
    q = p.copy()
    storms = np.zeros(len(p), np.float32)
    up = np.array([0.0, 1.0, 0.0], np.float32)
    for (la, lo, across, along, spin) in vortices():
        c = point(la, lo).astype(np.float32)
        dlon = (lon0 - lo + np.pi) % (2 * np.pi) - np.pi
        dx = dlon * np.cos(lat0) / along
        dy = (lat0 - la) / across
        r2 = dx * dx + dy * dy
        near = r2 < 9.0
        if not near.any():
            continue
        fall = np.exp(-r2[near])
        q[near] = turn(q[near], c, spin * fall)
        ring = np.exp(-((np.sqrt(r2[near]) - 1.0) / 0.35) ** 2)            # a bright collar round the eye
        wake = np.exp(-r2[near] * 0.5) * (dlon[near] * np.sign(spin) > 0) * np.exp(-(dy[near] / 1.2) ** 2)
        storms[near] = np.maximum(storms[near], np.clip(0.75 * fall + 0.45 * ring + 0.3 * wake, 0, 1) * min(1.0, abs(spin) / 4.0))

    # The flow: nudge every point by noise, then shear it along the jets, again and again, so the
    # nudges are drawn out into festoons and chevrons where belt meets zone.
    for k, (freq, push, shear) in enumerate([(2.5, 0.06, 0.14), (4.5, 0.045, 0.12), (8.0, 0.03, 0.10), (14.0, 0.016, 0.08), (26.0, 0.009, 0.06), (48.0, 0.005, 0.04)]):
        s = q * freq + 5.3 * k
        n = np.stack([fbm(s, 2), fbm(s + 31.7, 2), fbm(s + 63.1, 2)], -1) - 0.5
        n -= q * np.sum(n * q, 1, keepdims=True)                          # along the surface only
        q = unit(q + push * n * np.array([1.0, 0.55, 1.0], np.float32))
        la = np.arcsin(np.clip(q[:, 1], -1, 1))
        q = turn(q, up, shear * jets(la))

    # Belts and zones from the latitude the flow carried each point from, sharpened so their
    # edges tear rather than blur.
    la = np.arcsin(np.clip(q[:, 1], -1, 1))
    broad = 0.5 + 0.5 * np.sin(la * 11.0 + 0.7 * np.sin(la * 4.3))
    fine = 0.5 + 0.5 * np.sin(la * 33.0 + 1.4 * np.sin(la * 7.5))
    belts = 0.6 * broad + 0.4 * fine
    belts = 1.0 / (1.0 + np.exp(-(belts - 0.5) * 6.0))
    poles = np.clip((np.abs(lat0) - 1.05) / 0.3, 0, 1)                    # past ~60 degrees the belts give way to mottle
    mottle = fbm(p * 9.0 + 4.0, 5)
    belts = belts * (1 - poles) + (0.25 + 0.6 * mottle) * poles

    # Fine detail: ridged noise on the carried points, so it lies in threads along the flow.
    ridge = 1.0 - np.abs(2.0 * fbm(q * np.array([14.0, 40.0, 14.0], np.float32) + 9.0, 4) - 1.0)
    detail = 0.7 * ridge ** 2 + 0.3 * fbm(q * np.array([20.0, 60.0, 20.0], np.float32) + 2.0, 4)

    img = np.ones((HIGH * WIDE, 4), np.float32)
    img[:, 0] = np.clip(belts, 0, 1)
    img[:, 1] = np.clip(detail, 0, 1)
    img[:, 2] = np.clip(storms, 0, 1)
    return img


def save(pixels):
    image = bpy.data.images.new('gas', WIDE, HIGH, alpha=False)
    image.colorspace_settings.name = 'Non-Color'                           # data, not colour: no transform on save
    image.pixels.foreach_set(pixels.ravel())
    scene = bpy.context.scene
    scene.view_settings.view_transform = 'Standard'
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.quality = int(os.environ.get('GAS_QUALITY', '88'))
    image.save_render(OUT, scene=scene)


pixels = bake()
save(pixels)
print('gas map', OUT, os.path.getsize(OUT), 'bytes', 'R', float(pixels[:, 0].mean()), 'G', float(pixels[:, 1].mean()), 'B', float(pixels[:, 2].mean()))
