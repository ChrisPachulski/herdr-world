# The police box's roof (part roof of the Blender box's hull.glb): everything above the cornice's head
# (M.CORNICE, y = 4.80), all on node 'body'. The two stepped tiers, each a boarded step with a
# slight fall outward, an overhanging drip lip with a rounded arris and a riser below it; the
# shallow four-sided pyramid, one lead sheet over boards dressed down over a fascia at its foot,
# each slope one plain surface and the hips crisp arrises; the square lamp block with a lead
# flashing collar; and the lantern: a cast base with a stepped foot, three hoops (the top and
# bottom bands and a thin middle ring), eight slim round uprights with feet, the glass, a
# straight conical cap whose rim sits on the top hoop, a vent neck under a vent hat and a small
# knob whose tip is the hull's top (M.TOP).
#
# Frame: ship metres, +y up, the deck at y = 0, the front toward +z, centred on x = z = 0; the
# roof is square and the same from all four sides. Every measure is measures.py's.
#
# For the page:
# - The lamp's glass: one closed cylinder in paint 'lamp', radius M.LAMP_GLASS[0] = 0.15,
#   y 5.426 to 5.726, its middle at (0, M.LENS = 5.576, 0), 24 sides; nothing in front of it
#   but the eight uprights (radius 6 mm, 0.16 out, at 45 degree steps from the diagonals), the
#   two bands and the thin middle hoop at M.LENS (8 mm high, 2 mm clear of the glass). Lay the
#   ribbed glass (drawRibs) round it; hang the halo and the star at its middle.
# - Free for the roof's chalky weathered paint (paint 'roof'): the four slopes of the pyramid
#   (from half 1.12 at y 5.10 to half 0.40 at y 5.28, each facing out and 14 degrees up, plain
#   from foot to top), the flat top (half 0.40, y 5.28, facing up), each tier's top (half 1.32
#   and 1.16, facing up, a 1 % fall outward) and riser (16 and 14 cm high, facing out), and the
#   lamp block (half 0.22, y 5.28 to 5.35).
# - The top of the hull: the knob's tip at (0, M.TOP = 5.836, 0).
import math

import bmesh
import kit
import measures as M

ROUND = 3        # segments in each rounded corner of a square ring: 30 degrees each, under smooth
LATHE = 32       # segments round the lantern's turned parts
GLASS = 24       # sides of the glass
SINK = 0.01      # how far each piece sinks into what it sits on
HIP = 0.008      # the radius of the pyramid's hips: crisp arrises, one slope lit, the next in shade
BAR = 0.006      # the radius of the cage's uprights
BARS = 8         # uprights round the glass


def square_ring(bm, half, y, corner):
    """A ring of a square of half side half at height y, its corners rounded to radius corner,
    going round +y from the front (+z) toward +x as kit.lathe does."""
    if half < 1e-9:
        return None
    c = max(min(corner, half * 0.9), 0.0005)
    ring = []
    for i in range(4):
        mid = math.pi / 4 + i * math.pi / 2
        cx = (half - c) * math.copysign(1.0, math.sin(mid))
        cz = (half - c) * math.copysign(1.0, math.cos(mid))
        for j in range(ROUND + 1):
            a = mid - math.pi / 4 + (math.pi / 2) * j / ROUND
            ring.append(bm.verts.new((cx + c * math.sin(a), y, cz + c * math.cos(a))))
    return ring


def square_lathe(profile, closed=False):
    """kit.lathe for a square plan: profile is (half, y, corner) points, listed as kit.lathe wants
    them (up the outside, back down the inside; half 0 is a pole, closed joins the last point to
    the first). A closed solid with outward faces."""
    bm = bmesh.new()
    count = 4 * (ROUND + 1)
    rings = []
    for half, y, corner in profile:
        ring = square_ring(bm, half, y, corner)
        rings.append(ring if ring else [bm.verts.new((0.0, y, 0.0))] * count)
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
    for low, high in pairs:
        for j in range(count):
            k = (j + 1) % count
            corners = []
            for v in (low[j], low[k], high[k], high[j]):
                if v not in corners:
                    corners.append(v)
            if len(corners) >= 3:
                bm.faces.new(corners)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def step(half, foot, head, inner):
    """One tier: a riser 2 cm inside half, a top board 3 cm thick at its edge that overhangs the
    riser as a drip lip with a rounded arris, its top falling 1 % outward to head at the edge;
    inner is the half of what stands on it (its top is level from there in)."""
    riser = half - 0.022
    lip = head - 0.032
    fall = head + 0.01 * (half - inner)
    return square_lathe([
        (0.0, foot - SINK, 0.0),
        (riser, foot - SINK, 0.004),
        (riser, lip - 0.004, 0.004),                 # the riser, up to the drip's shadow
        (riser + 0.004, lip, 0.006),
        (half - 0.004, lip, 0.008),                  # the lip's underside
        (half, lip + 0.006, 0.010),                  # the drip's nose
        (half, head - 0.010, 0.012),
        (half - 0.003, head - 0.003, 0.012),         # the rounded arris
        (half - 0.010, head, 0.010),
        (inner - 0.02, fall, 0.008),                 # the top board, falling outward
        (0.0, fall, 0.0),
    ])


def pyramid():
    """The shallow pyramid: one lead sheet over boards, dressed down over a fascia at its foot,
    each slope one plain surface from foot to flat top, the hips crisp arrises; the flat top level
    at M.ROOF_PYRAMID's top."""
    foot_half, foot, top_half, top = M.ROOF_PYRAMID
    return square_lathe([
        (0.0, foot - SINK, 0.0),
        (foot_half - 0.012, foot - SINK, HIP),
        (foot_half - 0.012, foot - 0.002, HIP),
        (foot_half, foot + 0.002, HIP),              # the sheet's edge, dressed down over the fascia
        (foot_half + 0.002, foot + 0.008, HIP),
        (foot_half, foot + 0.012, HIP),              # the foot of the slope
        (top_half, top, HIP),                        # the head of the slope
        (top_half - 0.006, top + 0.002, HIP),
        (0.0, top + 0.002, 0.0),
    ])


def lamp_block():
    """The square block the lantern stands on, its top edge chamfered, and the lead flashing
    dressed round its foot onto the flat top."""
    half, foot, head = M.LAMP_BASE
    block = square_lathe([
        (0.0, foot - SINK, 0.0),
        (half, foot - SINK, 0.01),
        (half, head - 0.008, 0.01),
        (half - 0.008, head, 0.008),
        (0.0, head, 0.0),
    ])
    flashing = square_lathe([
        (half - 0.004, foot - 0.006, 0.012),
        (half + 0.045, foot - 0.006, 0.03),
        (half + 0.045, foot + 0.003, 0.03),          # its outer edge, just proud of the flat top
        (half + 0.006, foot + 0.022, 0.014),
        (half - 0.004, foot + 0.022, 0.012),
    ], closed=True)
    return block, flashing


def lantern():
    """The lantern's metal: the cast base, three hoops, eight slim uprights with their feet, the
    conical cap with its vent and knob. Gives the black bmesh."""
    base_r, head_r, foot, head = M.LAMP_RING
    blk_head = M.LAMP_BASE[2]
    base = kit.lathe([
        (0.0, blk_head - SINK),
        (base_r + 0.008, blk_head - SINK),
        (base_r + 0.008, blk_head + 0.004),          # the cast foot, a stepped plinth
        (base_r + 0.004, blk_head + 0.009),
        (base_r - 0.002, blk_head + 0.010),
        (base_r - 0.002, blk_head + 0.016),          # the second step
        (base_r - 0.006, blk_head + 0.020),
        (base_r - 0.010, foot + 0.034),              # an ogee rising to the gallery
        (head_r + 0.004, foot + 0.046),
        (head_r + 0.004, head - 0.006),
        (head_r, head),
        (0.0, head),
    ], segments=LATHE)
    band_r, band_h, band0, band1 = M.LAMP_BANDS
    glass_r = M.LAMP_GLASS[0]
    out_r = M.LAMP_BARS[0]
    hoops = []
    for mid, h, r in ((band0, band_h, band_r), (M.LENS, 0.008, out_r + BAR + 0.002), (band1, band_h, band_r)):
        lo, hi = mid - h / 2, mid + h / 2
        inner = glass_r - 0.005 if h == band_h else glass_r + 0.002   # the middle hoop clears the glass
        e = min(0.003, h / 3)
        hoops.append(kit.lathe([
            (inner, lo),
            (r - e, lo),
            (r, lo + e),
            (r, hi - e),
            (r - e, hi),
            (inner, hi),
        ], segments=LATHE, closed=True))
    lo, hi = band0 + band_h / 2 - 0.004, band1 - band_h / 2 + 0.004
    cage = []
    for i in range(BARS):
        a = math.pi / 4 + i * 2 * math.pi / BARS
        x, z = out_r * math.sin(a), out_r * math.cos(a)
        cage.append(kit.lathe([
            (0.0, lo),
            (BAR + 0.004, lo),
            (BAR + 0.004, lo + 0.006),               # the foot, a small collar on the hoop
            (BAR, lo + 0.012),
            (BAR, hi - 0.012),
            (BAR + 0.004, hi - 0.006),
            (BAR + 0.004, hi),
            (0.0, hi),
        ], segments=8))
        kit.move(cage[-1], x, 0.0, z)
    cap_r, cap_top_r, cap_foot, cap_head = M.LAMP_CAP
    rim = band_r + 0.002                             # the rim pulled in to the top hoop
    prof = [
        (0.0, cap_foot - 0.004),
        (glass_r - 0.004, cap_foot - 0.004),
        (rim - 0.003, cap_foot),                     # the rim's underside, on the hoop
        (rim, cap_foot + 0.003),
        (rim, cap_foot + 0.009),
        (rim - 0.006, cap_foot + 0.011),             # the rim's top, stepping in to the cone
        (0.036, cap_head - 0.004),                   # the cap, a straight cone up to the vent
        (0.030, cap_head - 0.002),
        (0.030, M.TOP - 0.030),                      # the vent neck, its slot under the hat
        (0.046, M.TOP - 0.029),
        (0.047, M.TOP - 0.025),                      # the vent hat, overhanging the neck
        (0.036, M.TOP - 0.021),
        (0.010, M.TOP - 0.019),
        (0.008, M.TOP - 0.016),                      # the knob's stem
        (0.013, M.TOP - 0.012),
        (0.014, M.TOP - 0.008),                      # the knob
        (0.010, M.TOP - 0.003),
        (0.0, M.TOP),
    ]
    cap = kit.lathe(prof, segments=LATHE)
    return kit.join(base, *hoops, *cage, cap)


def glass():
    r, h = M.LAMP_GLASS
    return kit.lathe([(0.0, M.LENS - h / 2), (r, M.LENS - h / 2), (r, M.LENS + h / 2), (0.0, M.LENS + h / 2)], segments=GLASS)


def build(stand):
    (h1, f1, t1), (h2, f2, t2) = M.ROOF_STEPS
    stand.add('body', 'roof', step(h1, f1, t1, h2))
    stand.add('body', 'roof', step(h2, f2, t2, M.ROOF_PYRAMID[0]))
    stand.add('body', 'roof', pyramid(), smooth=5)     # the hips' 20 degree arris stays crisp
    block, flashing = lamp_block()
    stand.add('body', 'roof', block)
    stand.add('body', 'roof', flashing)
    stand.add('body', 'black', lantern())
    stand.add('body', 'lamp', glass(), smooth=60)
