"""The cockpit's wear maps: one metre of worn paint on metal, tiling, 1024 pixels a side.

wear.webp: red the grime (multiplies the paint, 1 clean), green the roughness about 0.5, and in
its alpha how worn each point is, its top 15 percent only (0.85 to 1 drawn as 0 to 1): a material
shows as bare the share of its area above 1 less that share (scratches near the top). The alpha
is kept losslessly, so the scratches stay sharp, and one read of the map gives all three.
wear-normal.webp: the same metre's relief as a tangent-space normal map.
"""

###############
# Setup
###############

import os

import numpy as np
from PIL import Image, ImageDraw

N = 1024                                             # pixels a side, one metre
HERE = os.path.dirname(os.path.abspath(__file__))
FX = np.fft.fftfreq(N)[None, :] * N                  # cycles across the tile
FY = np.fft.fftfreq(N)[:, None] * N
MM = 1000 / N                                        # millimetres a pixel
WORN_FROM = 0.85                                     # the alpha keeps only the wear above this


###############
# Fields
###############

def rank(a: np.ndarray) -> np.ndarray:
    """The field's values replaced by their rank, 0 to 1."""
    order = a.ravel().argsort(kind="stable")
    out = np.empty(a.size)
    out[order] = np.arange(a.size) / (a.size - 1)
    return out.reshape(a.shape)


def spectral(beta: float, seed: int, lo: float = 1.0, hi: float = N / 2, stretch: float = 1.0) -> np.ndarray:
    """Tiling noise with power 1/k^beta from lo to hi cycles a tile; stretch draws it out down the tile."""
    white = np.random.default_rng(seed).standard_normal((N, N))
    k = np.sqrt(FX ** 2 + (FY * stretch) ** 2)
    k[0, 0] = 1
    amp = np.where((k < lo) | (k > hi), 0.0, k ** (-beta / 2))
    return rank(np.real(np.fft.ifft2(np.fft.fft2(white) * amp)))


def smooth(a: float, b: float, x: np.ndarray) -> np.ndarray:
    """Hermite step from a to b."""
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def scratches(seed: int, count: int) -> np.ndarray:
    """Short fine strokes, most along one of two ways, drawn wrapping round the tile, 0 to 1."""
    r = np.random.default_rng(seed)
    image = Image.new("L", (N, N), 0)
    pen = ImageDraw.Draw(image)
    for _ in range(count):
        way = r.choice([0.08, 1.62, r.uniform(0, np.pi)], p=[0.45, 0.3, 0.25]) + r.normal(0, 0.12)
        long = r.uniform(14, 150) * (1 if r.random() < 0.85 else 2.2)
        x, y = r.uniform(0, N, 2)
        shade = int(r.uniform(90, 255))
        width = 1 if r.random() < 0.8 else 2
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                pen.line([(x + ox, y + oy), (x + np.cos(way) * long + ox, y + np.sin(way) * long + oy)], fill=shade, width=width)
    return np.asarray(image, dtype=np.float64) / 255


def normals(height: np.ndarray) -> np.ndarray:
    """Tangent-space normals, 0 to 1, of a relief in millimetres."""
    gx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2
    gy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / 2
    n = np.stack([-gx / MM, gy / MM, np.ones_like(height)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True) * 0.5 + 0.5


def save(field: np.ndarray, name: str, quality: int) -> int:
    """Writes a field, 0 to 1, grey, RGB or RGBA, as WebP beside this file (an alpha losslessly); returns its bytes."""
    path = os.path.join(HERE, name)
    mode = "L" if field.ndim == 2 else {3: "RGB", 4: "RGBA"}[field.shape[-1]]
    Image.fromarray(np.clip(field * 255 + 0.5, 0, 255).astype(np.uint8), mode).save(path, "WEBP", quality=quality, method=6, alpha_quality=100, exact=True)
    return os.path.getsize(path)


###############
# Maps
###############

blot = spectral(2.6, 1, hi=48)                       # stains 10 to 40 cm
mid = spectral(1.7, 2, lo=3, hi=200)
runs = spectral(1.6, 3, lo=2, hi=300, stretch=9)     # grime run down from seams
fine = spectral(0.5, 4, lo=80)
speck = spectral(0.0, 5, lo=200)
smear = spectral(2.2, 6, lo=2, hi=60)
patches = rank(0.5 * spectral(1.9, 7, lo=14, hi=320) + 0.34 * blot + 0.16 * spectral(1.0, 8, lo=90))
strokes = scratches(9, 170)

dirt = 0.42 * smooth(0.35, 1.0, blot) + 0.22 * smooth(0.5, 1.0, runs) + 0.12 * mid + 0.10 * fine + 0.25 * (speck > 0.985)
grime = np.clip(1.0 - 0.62 * dirt, 0.3, 1.0)
rough = np.clip(0.5 + 0.22 * (blot - 0.5) + 0.12 * (fine - 0.5) - 0.16 * smooth(0.72, 1.0, smear) + 0.1 * smooth(0.5, 1.0, runs), 0, 1)
worn = np.maximum(patches, np.where(strokes > 0.2, 0.93 + 0.05 * strokes, 0.0))
height = 0.04 * fine + 2.0 * spectral(2.4, 10, lo=1, hi=14) - 0.05 * (speck > 0.993) - 0.2 * smooth(0.955, 0.962, patches) - 0.12 * strokes

print("wear.webp", save(np.stack([grime, rough, np.zeros_like(grime), np.clip((worn - WORN_FROM) / (1 - WORN_FROM), 0, 1)], -1), "wear.webp", 85))
print("wear-normal.webp", save(normals(height), "wear-normal.webp", 90))
