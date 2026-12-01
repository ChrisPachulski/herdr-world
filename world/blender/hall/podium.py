# The ship podium: the stepped round dais in the middle of the plaza and the projector on it, as
# solid hardware. Three tiers, each a dark body under a ring of chamfered tread plates with shadow
# gaps between them, a lit trim line ('trim') set into a channel behind a bright steel nosing, and
# a riser of segmented panels broken by recessed step lights ('lamp'), with access hatches and
# vent grilles on the two lower risers. On the top tier a dark glass emitter race at the page's
# EMITTER_R holds eight projector heads on yokes, aimed up and inward along the page's beams, fed
# by cable trunking covers from the column. The emitter column: a bolted base flange, a ring of
# cooling fins, two rows of panels between ribs with a row of lamp windows between them, a steel
# collar whose rim is the column's top at EMIT, and inside the rim a shallow well holding a lens
# under an iris ring.
#
# Frame: metres, +y up, about the podium's own middle on the plaza floor (y = 0); the driver
# moves it to its spot (measures.SPOTS). Node 'podium', one node, nothing moves.
#
# For the page:
#   - Tiers as deck.js buildPodium has them: tread tops (flat) at y 0.3, 0.6, 0.9; each tier's
#     top edge at radius 10.6, 8.2, 5.6 (the steel nosing reaches 5 mm past it), its foot at
#     10.75, 8.28, 5.68. The bottom tier sinks 4 cm under y = 0 (the page's polish disc is at 0.02).
#   - Flat faces left for what the page draws: each tread's top at its height, between the column
#     and the tier's edge; the emitter race on the top tier, dark glass from r 3.94 to 5.06, its
#     top at y 0.888 (the page's glow ring at 0.912 lies over it, 2.4 cm clear).
#   - The column's top: the collar rim at y = EMIT (1.95) from r 1.95 to 2.15, facing +y; inside
#     it a well whose floor is at 1.86 and a lens (dark glass) whose crown is at 1.915, r 1.3, with
#     steel iris rings at r 1.3 to 1.47 and r 0.66 to 0.74 (tops 1.92). The page's lit lens disc
#     (EMIT + 0.02, r 2.1) and its rings at r 1.4 and 0.7 (EMIT + 0.06) stay clear above it.
#   - The eight projector heads at r 4.5, angles (i + 0.5) / 8 of a turn, as the page's beams:
#     each lens faces up and inward 40.7 degrees from vertical, toward (1.4 m out, EMIT + 2.6); a
#     lens centre is about 0.16 m over y 0.93 along that axis (about y 1.05, r 4.40), lens r 0.23.
#     The beams can start at the lens faces instead of y 0.95.
#   - The lit trim ring of each tier lies in its channel at r (edge - 0.19) to (edge - 0.155), its
#     top 8 mm under the tread: the page's lit rings at r - 0.12, top + 0.01 now sit on the
#     nosing and can go, or move into the channel. The drawn seams across the treads are now real
#     gaps between plates (16, 12 and 8 round, half the page's seams) and can go.
#   - Lamps ('lamp') are the step lights in each riser and the column's lamp windows; 'trim' is
#     the channel lines. The walk plan keeps off the dais (bowl.js KEEP 11.3): nothing here changes it.
import math

import kit

NODE = 'podium'
TAU = math.tau
DEG = math.degrees

# Each tier: top edge radius, foot radius, the y its riser starts at, its tread's height, how many
# riser units and tread plates round, and how many lathe segments round its body.
TIERS = [
    dict(R=10.6, Rb=10.75, yb=0.0, H=0.3, n=24, p=16, seg=64),
    dict(R=8.2, Rb=8.28, yb=0.3, H=0.6, n=18, p=12, seg=48),
    dict(R=5.6, Rb=5.68, yb=0.6, H=0.9, n=12, p=8, seg=40),
]
SINK = 0.04                                                 # how far each tier sinks into what it stands on
EMITTER_R = 4.5                                             # deck.js EMITTER_R: the projector heads' ring
HEADS = 8                                                   # deck.js: eight heads, at (i + 0.5) / 8 of a turn
AIM_R, AIM_DY = 1.4, 2.6                                    # deck.js: each beam aims at 1.4 m out, EMIT + 2.6
COL_R0, COL_R1 = 2.6, 2.15                                  # deck.js: the column's radius at its foot (0.9) and top (EMIT)
FLANGE_R = 2.85                                             # the column's base flange
RACE = (3.94, 5.06)                                         # the emitter race's glass, inner and outer radius


def on_disc(y):
    """For kit.shell(): a flat ring at height y, u the angle round +y, v the radius, off up +y."""
    return lambda u, v, off: kit.ring_point(v, u, y + off)


def ring(profile, seg):
    """A closed ring solid: a section listed anticlockwise (radius right, y up) turned round y."""
    return kit.lathe(profile, seg, closed=True)


def col_r(y):
    """The page's column surface: its radius at height y."""
    return COL_R0 + (COL_R1 - COL_R0) * (y - 0.9) / (M.EMIT - 0.9)


def facets(span, r, tol=0.012):
    """How many flat facets an arc of the given angle at radius r needs so none sags tol inside it."""
    return max(1, math.ceil(span / (2 * math.acos(1 - tol / r))))


def placed(bm, r, a, y=0.0):
    """Something built about the origin facing +z, moved out to radius r and turned to angle a."""
    kit.move(bm, 0, y, r)
    return kit.turn(bm, 'y', DEG(a))


def tier(stand, t, top, inner):
    """One tier: body, kick plinth, riser units, nosing, trim channel and tread plates. top says
    whether it is the top tier (its tread is the emitter race's); inner is where its treads start."""
    R, Rb, yb, H, n, p, seg = t['R'], t['Rb'], t['yb'], t['H'], t['n'], t['p'], t['seg']
    ys = yb - SINK
    body_lo, body_hi = Rb - 0.05, R - 0.05                  # the riser's recessed body, foot and top
    # The body: a dark solid, seen in every gap between the parts laid on it.
    # Its foot steps out as the kick plinth, chamfered on top.
    stand.add(NODE, 'dark', kit.lathe([(0, ys), (Rb, ys), (Rb, yb + 0.035), (body_lo, yb + 0.05), (body_hi, H - 0.03), (0, H - 0.03)], seg))
    # The nosing: bright steel, a big chamfer on its outer edge to catch the light.
    stand.add(NODE, 'steel', ring([(R - 0.14, H - 0.085), (R + 0.005, H - 0.085), (R + 0.005, H - 0.035), (R - 0.03, H), (R - 0.14, H)], seg), 20)
    # The lit trim line in its channel behind the nosing.
    stand.add(NODE, 'trim', ring([(R - 0.19, H - 0.06), (R - 0.155, H - 0.06), (R - 0.155, H - 0.008), (R - 0.19, H - 0.008)], seg))
    # The riser: units of a panel and a recessed step light, shadow gaps between.
    cone = kit.on_cone(body_lo, yb, body_hi + (body_hi - body_lo) * 0.0, H)
    w = TAU / n
    v0, v1 = yb + 0.06, H - 0.095                           # the panel band, under the nosing's shadow line
    lv0, lv1 = yb + 0.095, H - 0.125                        # the lamp window, inset in the band
    gap = 0.022 / R                                         # a 2.2 cm shadow gap, as an angle
    for i in range(n):
        a0 = i * w
        split = a0 + w * 0.74
        hatch = n >= 18 and i % 6 == 0
        grille = n >= 18 and i % 6 == 3
        nu = facets(split - a0, R)                          # a panel bent to the round, not a chord sunk into the body
        if grille:
            # A vent grille: a dark recess with horizontal louvre slats across it.
            stand.add(NODE, 'dark', kit.shell(cone, a0 + gap, split - gap, v0, v1, depth=0.012, sink=0.01, chamfer=0.006, nu=nu, nv=1))
            for k in range(2):
                s0 = v0 + 0.03 + k * (v1 - v0 - 0.05) / 2
                stand.add(NODE, 'frame', kit.shell(cone, a0 + gap * 2.5, split - gap * 2.5, s0, s0 + 0.018, depth=0.03, sink=0.01, chamfer=0.004, nu=nu, nv=1))
        else:
            stand.add(NODE, 'plate', kit.shell(cone, a0 + gap, split - gap, v0, v1, depth=0.036, sink=0.01, chamfer=0.01, nu=nu, nv=1))
        if hatch:
            # An access hatch: a raised cover on the panel, two latches at its ends.
            surf = kit.on_cone(body_lo + 0.036, yb, body_hi + 0.036, H)
            h0, h1 = a0 + w * 0.12, a0 + w * 0.62
            stand.add(NODE, 'plate', kit.shell(surf, h0, h1, v0 + 0.03, v1 - 0.03, depth=0.008, sink=0.006, chamfer=0.005, nu=nu, nv=1))
            for a in (h0 + 0.12 / R, h1 - 0.12 / R):
                y = (v0 + v1) / 2
                r = body_lo + (body_hi - body_lo) * (y - yb) / (H - yb) + 0.05
                stand.add(NODE, 'steel', placed(kit.box(0.07, 0.05, 0.03, bevel=0.008), r, a, y))
        stand.add(NODE, 'lamp', kit.shell(cone, split + gap, a0 + w - gap, lv0, lv1, depth=0.014, sink=0.01, chamfer=0.004, nu=facets(a0 + w - split, R), nv=1))
    # The tread: chamfered plates on the body with shadow gaps between, top flat at H.
    plate = on_disc(H - 0.025)
    gap = 0.02
    bands = [(inner, 3.82), (5.18, R - 0.20)] if top else [(inner, R - 0.20)]
    for r0, r1 in bands:
        wp = TAU / p
        nu = facets(wp, r1, 0.02)                           # facets enough that no edge strays 2 cm off the round
        for i in range(p):
            g = gap / r1
            stand.add(NODE, 'plate_light', kit.shell(plate, i * wp + g, (i + 1) * wp - g, r0, r1, depth=0.025, sink=0.012, chamfer=0.008, nu=nu, nv=1), 20)


def emitter_race(stand):
    """The top tier's emitter race: dark glass between two steel bezels."""
    H = TIERS[2]['H']
    stand.add(NODE, 'glass', ring([(RACE[0] - 0.02, H - 0.05), (RACE[1] + 0.02, H - 0.05), (RACE[1] + 0.02, H - 0.012), (RACE[0] - 0.02, H - 0.012)], 40))
    for r0, r1 in ((3.84, 3.96), (5.04, 5.16)):
        stand.add(NODE, 'steel', ring([(r0, H - 0.04), (r1, H - 0.04), (r1, H - 0.008), (r1 - 0.008, H), (r0 + 0.008, H), (r0, H - 0.008)], 40))


def projector_head(stand, a):
    """One projector head on the race: a pedestal, a yoke, a finned barrel tilted up and inward
    along the page's beam, its lens in a steel bezel."""
    H = TIERS[2]['H']
    tilt = math.degrees(math.atan2(EMITTER_R - AIM_R, M.EMIT + AIM_DY - 0.95))
    cy = 0.93                                               # the barrel's middle, over the race
    stand.add(NODE, 'frame', placed(kit.cylinder(0.42, 0.11, at=(0, H - 0.005, 0), segments=12, bevel=0.025), EMITTER_R, a))
    # The yoke: two cheek plates and a trunnion through the barrel.
    for side in (-1, 1):
        stand.add(NODE, 'frame', placed(kit.box(0.06, 0.26, 0.34, at=(side * 0.34, H + 0.12, 0), bevel=0.015), EMITTER_R, a))
        stand.add(NODE, 'steel', placed(kit.cylinder(0.07, 0.05, at=(side * 0.385, cy, 0), axis='x', segments=8, bevel=0.01), EMITTER_R, a))
    # The barrel, built along +y, then tipped toward the middle (-z) and out to its place.
    parts = []
    barrel = kit.cylinder(0.28, 0.30, segments=12, bevel=0.03)
    parts.append(('frame', barrel))
    parts.append(('steel', kit.cylinder(0.32, 0.03, at=(0, -0.04, 0), segments=12, bevel=0.008)))  # a cooling fin round the barrel
    parts.append(('steel', ring([(0.2, 0.13), (0.3, 0.13), (0.3, 0.175), (0.27, 0.19), (0.2, 0.19)], 12)))
    parts.append(('glass', kit.cylinder(0.23, 0.04, at=(0, 0.165, 0), segments=12, bevel=0.01)))
    for material, bm in parts:
        kit.turn(bm, 'x', -tilt)
        stand.add(NODE, material, placed(bm, EMITTER_R, a, cy))


def trunking(stand, a):
    """A cable trunking cover from the column's flange out to a projector head."""
    H = TIERS[2]['H']
    r0, r1 = FLANGE_R - 0.05, EMITTER_R - 0.38
    stand.add(NODE, 'frame', placed(kit.box(0.30, 0.07, r1 - r0, at=(0, H + 0.02, (r0 + r1) / 2 - EMITTER_R), bevel=0.02), EMITTER_R, a))


def column(stand):
    """The emitter column: flange, fins, panels and ribs, lamp windows, collar, the well and lens."""
    y0, y1 = 0.9, M.EMIT
    # The base flange, bolted round.
    stand.add(NODE, 'frame', ring([(2.2, y0 - 0.04), (FLANGE_R, y0 - 0.04), (FLANGE_R, y0 + 0.05), (FLANGE_R - 0.04, y0 + 0.09), (2.2, y0 + 0.09)], 56))
    for i in range(8):
        stand.add(NODE, 'steel', placed(kit.cylinder(0.03, 0.03, at=(0, y0 + 0.095, 0), segments=6, bevel=0.006), FLANGE_R - 0.12, (i + 0.25) / 8 * TAU))
    # The body: dark, recessed behind everything laid on it.
    stand.add(NODE, 'dark', kit.lathe([(0, y0), (col_r(y0) - 0.06, y0), (col_r(1.8) - 0.06, 1.8), (0, 1.8)], 48))
    # The cooling fins round its foot.
    for i in range(12):
        y = y0 + 0.18
        stand.add(NODE, 'frame', placed(kit.box(0.025, 0.17, 0.12, bevel=0.006), col_r(y) - 0.08, (i + 0.5) / 12 * TAU, y))
    # Two rows of panels with a row of lamp windows between, ribs between the units.
    cone = kit.on_cone(col_r(y0) - 0.06, y0, col_r(y1) - 0.06, y1)
    n = 12
    w = TAU / n
    gap = 0.018 / 2.4
    for i in range(n):
        a0 = i * w
        for v0, v1 in ((1.28, 1.47), (1.56, 1.76)):
            stand.add(NODE, 'plate', kit.shell(cone, a0 + 0.05, a0 + w - 0.05, v0, v1, depth=0.05, sink=0.01, chamfer=0.01, nu=1, nv=1))
        stand.add(NODE, 'lamp', kit.shell(cone, a0 + 0.1, a0 + w - 0.1, 1.49, 1.54, depth=0.025, sink=0.01, chamfer=0.006, nu=1, nv=1))
        # The rib: a tapered fin standing out between two units.
        y = 1.52
        rib = kit.box(0.05, 0.52, 0.09, bevel=0.012)
        kit.turn(rib, 'x', -math.degrees(math.atan2(COL_R0 - COL_R1, y1 - y0)))
        stand.add(NODE, 'frame', placed(rib, col_r(y) - 0.02, a0, y))
    # The collar: bright steel, its rim the column's top at EMIT.
    stand.add(NODE, 'steel', ring([(1.95, 1.76), (col_r(1.76) - 0.005, 1.76), (col_r(1.76) - 0.005, 1.83), (col_r(1.85) - 0.03, 1.85), (col_r(1.87) - 0.02, 1.87), (COL_R1 - 0.0, y1 - 0.035), (COL_R1 - 0.035, y1), (1.95, y1)], 56), 20)
    stand.add(NODE, 'trim', ring([(col_r(1.84) - 0.06, 1.835), (col_r(1.84) - 0.012, 1.835), (col_r(1.84) - 0.012, 1.858), (col_r(1.84) - 0.06, 1.858)], 56))
    # The well inside the rim, its lens and iris rings.
    stand.add(NODE, 'frame', kit.lathe([(0, 1.78), (1.97, 1.78), (1.97, 1.86), (0, 1.86)], 48))
    stand.add(NODE, 'glass', kit.lathe([(0, 1.84), (1.32, 1.84), (1.32, 1.885), (1.0, 1.902), (0.5, 1.912), (0, 1.915)], 48), 40)
    stand.add(NODE, 'steel', ring([(1.28, 1.84), (1.47, 1.84), (1.47, 1.90), (1.45, 1.92), (1.30, 1.92), (1.28, 1.90)], 48), 20)
    stand.add(NODE, 'steel', ring([(0.66, 1.89), (0.74, 1.89), (0.74, 1.918), (0.66, 1.918)], 32), 20)


def build(stand):
    global M
    M = stand.measures
    inners = [TIERS[1]['Rb'] - 0.1, TIERS[2]['Rb'] - 0.1, FLANGE_R - 0.08]
    for k, t in enumerate(TIERS):
        tier(stand, t, k == 2, inners[k])
    emitter_race(stand)
    for i in range(HEADS):
        a = (i + 0.5) / HEADS * TAU
        projector_head(stand, a)
        trunking(stand, a)
    column(stand)
