# The astromech's body: the white drum, the tapered skirt under it, and every panel, vent, bar and
# port on its front, sides and back, as the R2 unit shows them in A New Hope (refs/droids/astromech/
# anh-001848.jpg and anh-001910.jpg for the front, the five-view drawing and
# the elevation drawing for the back, the sides and the skirt). All of it hangs
# on node "body", which turns about the shoulder axis. Places on the drum are given as u, the angle
# round +y from the front toward the droid's left (+x), and y, the height.
import math

import bmesh

import kit
from astromech_parts import measures as M

R = M.R
TOP = M.DRUM_Y1
BASE = M.DRUM_Y0
BACK = math.pi                                              # u of the middle of the back
SKIRT_FACETS = 16                                           # flat facets round the skirt, as the drawing shows
LINE = 0.0015                                               # width of a painted-on panel line
LINE_PROUD = 0.0004                                         # how far a panel line stands off the hull
PLATE = 0.002                                               # how far a door or panel plate stands off the drum
BOSS_R = 0.07                                               # the round shoulder bosses the legs sit against
BOSS_FACE_X = R + 0.004                                     # their outer face, 4 mm proud of the drum
STRIP_U = (1.08, 1.15)                                      # the accent strip ahead of each shoulder, round the drum
STRIP_Y = (0.590, 0.745)                                    # and its foot and top


# ---------------------------------------------------------------------------------------------
# Helpers for things laid on the drum.

def steps(u0, u1, per=0.2):
    """How many strips a plate from u0 to u1 needs to follow the drum's curve."""
    return max(1, int(math.ceil(abs(u1 - u0) / per)))


def plate(model, mat, u0, u1, y0, y1, depth=PLATE, sink=0.002, chamfer=0.001):
    """A flat-faced plate on the drum: a door, a panel, a strip."""
    model.add('body', mat, kit.shell(kit.on_cylinder(R), u0, u1, y0, y1, depth=depth, sink=sink,
                                     chamfer=min(chamfer, depth * 0.8), nu=steps(u0, u1), nv=1))


def line(model, u0, u1, y0, y1):
    """A thin dark panel line, the film's outline of a door that is not raised: a strip of square
    section laid along the drum (u0 to u1 round it, y0 to y1 up it)."""
    bm = bmesh.new()
    n = steps(u0, u1, per=0.12)
    sag = R * (1 - math.cos((u1 - u0) / n / 2))            # how far a straight run dips under the curve between its ends
    rows = []
    for i in range(n + 1):
        u = u0 + (u1 - u0) * i / n
        rows.append([bm.verts.new(kit.ring_point(R + off, u, y)) for off, y in
                     ((-0.001, y0), (LINE_PROUD + sag, y0), (LINE_PROUD + sag, y1), (-0.001, y1))])
    for a, b in zip(rows, rows[1:]):
        for k in range(4):
            bm.faces.new((a[k], b[k], b[(k + 1) % 4], a[(k + 1) % 4]))
    bm.faces.new(rows[0])
    bm.faces.new(list(reversed(rows[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    model.add('body', 'dark', bm)


def outline(model, u0, u1, y0, y1):
    """The four dark lines round a door drawn only as an outline."""
    du = LINE / R
    line(model, u0, u1, y1 - LINE, y1)
    line(model, u0, u1, y0, y0 + LINE)
    line(model, u0, u0 + du, y0 + LINE, y1 - LINE)
    line(model, u1 - du, u1, y0 + LINE, y1 - LINE)


def ring_line(model, y, mat='dark', proud=LINE_PROUD, height=LINE):
    """A line all the way round the drum (a seam between rows of doors)."""
    model.add('body', mat, kit.lathe([(R - 0.001, y - height / 2), (R + proud, y),
                                      (R - 0.001, y + height / 2)], 48, closed=True))


def rounded(w, h, r, k=4):
    """A rounded rectangle w across and h high about the origin, anticlockwise, k points a corner."""
    r = min(r, w / 2 - 1e-4, h / 2 - 1e-4)
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0.0), (-w / 2 + r, h / 2 - r, 90.0),
                       (-w / 2 + r, -h / 2 + r, 180.0), (w / 2 - r, -h / 2 + r, 270.0)):
        for i in range(k + 1):
            a = math.radians(a0 + 90.0 * i / k)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def flat(outline_pts, z0, z1, x=0.0, y=0.0, bevel=0.0006):
    """An outline (x across, y up) pushed out from z0 to z1 off the surface, built flat for wrap()."""
    bm = kit.extrude(outline_pts, z1 - z0, bevel=bevel, plane='xy')
    return kit.move(bm, x, y, (z0 + z1) / 2)


def frame(outer, inner, z0, z1, x=0.0, y=0.0):
    """A rim between two outlines of the same point count (a bezel round a vent), z0 to z1 off the
    surface, built flat for wrap()."""
    bm = bmesh.new()
    n = len(outer)
    of = [bm.verts.new((x + p[0], y + p[1], z1)) for p in outer]
    ob = [bm.verts.new((x + p[0], y + p[1], z0)) for p in outer]
    inf = [bm.verts.new((x + p[0], y + p[1], z1)) for p in inner]
    inb = [bm.verts.new((x + p[0], y + p[1], z0)) for p in inner]
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((of[i], of[j], inf[j], inf[i]))         # the face
        bm.faces.new((ob[j], ob[i], inb[i], inb[j]))         # the back
        bm.faces.new((ob[i], ob[j], of[j], of[i]))           # the outer wall
        bm.faces.new((inb[j], inb[i], inf[i], inf[j]))       # the inner wall
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return kit.bevel(bm, 0.0005, sharper_than=50.0)


def onto(model, mat, bm, u):
    """Something built flat, bent onto the drum centred at angle u."""
    model.add('body', mat, kit.wrap(bm, R, angle=u, step=0.025))


def stud(model, mat, u, y, r, z0, z1, segments=16, bevel=0.001):
    """A round thing standing out of the drum along its normal at (u, y): a knob, a collar, a port."""
    bm = kit.cylinder(r, z1 - z0, at=(0, 0, R + (z0 + z1) / 2), axis='z', segments=segments, bevel=bevel)
    kit.turn(bm, 'y', math.degrees(u))
    model.add('body', mat, kit.move(bm, 0, y, 0))


def ring(model, mat, u, y, r0, r1, z0, z1, segments=24):
    """A flat ring standing out of the drum at (u, y), inner radius r0, outer r1."""
    b = min(0.0006, (r1 - r0) * 0.3, (z1 - z0) * 0.3)
    bm = kit.lathe([(r0, z0), (r1, z0), (r1, z1 - b), (r1 - b, z1), (r0 + b, z1), (r0, z1 - b)], segments, closed=True)
    kit.turn(bm, 'x', 90)                                   # its axis from y onto z, standing at R
    kit.turn(bm, 'y', math.degrees(u))
    model.add('body', mat, kit.move(bm, 0, y, 0))


def arc(u_metres):
    """An arc length on the drum as an angle."""
    return u_metres / R


# ---------------------------------------------------------------------------------------------
# The drum and the skirt.

def drum(model):
    c = 0.003                                               # the chamfer round the drum's top and bottom edges
    model.add('body', 'hull', kit.lathe([(0, BASE), (R - c, BASE), (R, BASE + c), (R, TOP - c),
                                         (R - c, TOP), (0, TOP)], 64))


def skirt(model):
    """The faceted cone under the drum, closed flat underneath, with a rib on every facet edge."""
    r_top = R - 0.004
    c = 0.003
    model.add('body', 'hull', kit.lathe([(0, M.SKIRT_Y0), (M.SKIRT_R0 - c, M.SKIRT_Y0), (M.SKIRT_R0, M.SKIRT_Y0 + c),
                                         (r_top, BASE - 0.001), (0, BASE - 0.001)], SKIRT_FACETS,
                                        start=math.pi / SKIRT_FACETS), smooth=10.0)
    slope = math.atan2(r_top - M.SKIRT_R0, BASE - M.SKIRT_Y0)
    length = (BASE - M.SKIRT_Y0) / math.cos(slope) - 0.010
    mid_r = (r_top + M.SKIRT_R0) / 2
    edge_r = mid_r                                          # the facet edges stand at the lathe's own radius
    for i in range(SKIRT_FACETS):
        a = TAU_STEP * i
        rib = kit.box(0.007, length, 0.006, bevel=0.0)
        kit.turn(rib, 'x', math.degrees(slope))             # lean it out to the skirt's slope
        kit.move(rib, 0, (BASE + M.SKIRT_Y0) / 2, edge_r + 0.0005)
        kit.turn(rib, 'y', math.degrees(a))
        model.add('body', 'hull', rib)
    # the seam between the drum and the skirt
    model.add('body', 'metal', kit.lathe([(R - 0.010, BASE - 0.006), (R - 0.003, BASE - 0.006),
                                          (R - 0.002, BASE + 0.002), (R - 0.010, BASE + 0.002)], 40, closed=True))


TAU_STEP = math.tau / SKIRT_FACETS


# ---------------------------------------------------------------------------------------------
# The front (u = 0), counted off anh-001848.jpg and anh-001910.jpg.

BARS = [                                                    # the three accent slot-bars: (x0, x1, y0, y1) sections, metres of arc
    [(-0.136, 0.147, 0.743, 0.767)],                        # top: one long bar
    [(-0.136, -0.024, 0.693, 0.718), (-0.024, 0.140, 0.686, 0.723)],   # middle: a thin left end, a thick right
    [(-0.137, 0.040, 0.621, 0.659), (0.040, 0.133, 0.630, 0.652)],     # bottom: a thick left, a thin right end
]
BAR_CHAMFER = 0.007                                         # the cut corners at a bar's two ends


def bar_outline(sections, pad=0.0):
    """A bar's outline: its sections side by side, the outer two ends chamfered."""
    first, last = sections[0], sections[-1]
    ch = BAR_CHAMFER + pad * 0.4
    top = []
    bottom = []
    for x0, x1, y0, y1 in sections:
        top += [(x0 - pad, y1 + pad), (x1 + pad, y1 + pad)]
        bottom += [(x0 - pad, y0 - pad), (x1 + pad, y0 - pad)]
    x0, y0, y1 = first[0] - pad, first[2] - pad, first[3] + pad
    X1, Y0, Y1 = last[1] + pad, last[2] - pad, last[3] + pad
    pts = [(x0, y0 + ch), (x0 + ch, y0)]
    pts += [p for p in bottom[1:-1]]
    pts += [(X1 - ch, Y0), (X1, Y0 + ch), (X1, Y1 - ch), (X1 - ch, Y1)]
    pts += [p for p in reversed(top[1:-1])]
    pts += [(x0 + ch, y1), (x0, y1 - ch)]
    clean = []
    for p in pts:                                           # drop repeated points where two sections meet flush
        if not clean or (abs(p[0] - clean[-1][0]) > 1e-6 or abs(p[1] - clean[-1][1]) > 1e-6):
            clean.append(p)
    return clean


def slot_bars(model):
    """The three stacked accent bars across the top front, each in a bare-metal bezel, in a framed zone."""
    for sections in BARS:
        onto(model, 'metal', flat(bar_outline(sections, pad=0.004), -0.002, 0.0025, bevel=0.0), 0.0)
        onto(model, 'accent', flat(bar_outline(sections), -0.001, 0.0055), 0.0)
    outline(model, arc(-0.152), arc(0.160), 0.606, 0.781)  # the zone the bars sit in
    line(model, arc(-0.152), arc(0.160), 0.676, 0.676 + LINE)   # the seams between the bars' rows
    line(model, arc(-0.152), arc(0.160), 0.734, 0.734 + LINE)


VENT_W = 0.082                                              # each of the two louvered vents, across
VENT_H = 0.084                                              # and high
VENT_UPPER_Y = 0.545
VENT_LOWER_Y = 0.452


def vents(model):
    """The tall pair of rounded louvered vents in one accent surround: a metal rim, dark behind, louvers."""
    plate(model, 'accent', arc(-0.051), arc(0.051), 0.403, 0.597, depth=0.0025)
    for y, upright in ((VENT_UPPER_Y, False), (VENT_LOWER_Y, True)):
        outer = rounded(VENT_W, VENT_H, 0.020)
        inner = rounded(VENT_W - 0.011, VENT_H - 0.011, 0.015)
        onto(model, 'metal', frame(outer, inner, 0.0015, 0.0095, y=y), 0.0)
        onto(model, 'dark', flat(rounded(VENT_W - 0.008, VENT_H - 0.008, 0.016), 0.0015, 0.003, y=y, bevel=0.0), 0.0)
        if not upright:                                     # the upper vent: horizontal louvers tipped down
            for i in range(5):
                slat = kit.box(VENT_W - 0.013, 0.010, 0.0016, bevel=0.0)
                kit.turn(slat, 'x', 40)
                onto(model, 'metal', kit.move(slat, 0, y - 0.028 + 0.014 * i, 0.0062), 0.0)
        else:                                               # the lower vent: an inner box of upright fins
            onto(model, 'metal', frame(rounded(0.052, 0.056, 0.008), rounded(0.046, 0.050, 0.006), 0.003, 0.0075, y=y), 0.0)
            for i in range(6):
                fin = kit.box(0.0016, 0.048, 0.0045, bevel=0.0)
                onto(model, 'metal', kit.move(fin, -0.019 + 0.0076 * i, y, 0.0052), 0.0)


def front_panels(model):
    """The doors and panels round the vents, the slits, the knob, the utility-arm doors."""
    # the utility-arm doors, tall either side
    for s in (-1, 1):
        u0, u1 = sorted((s * 0.72, s * 0.98))
        plate(model, 'hull', u0, u1, 0.43, 0.772)
        outline(model, u0 + 0.025, u1 - 0.025, 0.445, 0.757)
        line(model, u0 + 0.025, u1 - 0.025, 0.600, 0.600 + LINE)
    # the droid's right of the vents: a wide panel, the short stack of slits, a tall narrow door
    plate(model, 'hull', -0.69, -0.26, 0.535, 0.600)
    plate(model, 'hull', -0.50, -0.27, 0.406, 0.522)
    plate(model, 'dark', -0.76, -0.56, 0.408, 0.530, depth=0.0006)
    for i in range(6):                                      # six accent slits, top to bottom
        yy = 0.518 - 0.0205 * i
        plate(model, 'accent', -0.74, -0.58, yy - 0.0045, yy + 0.0045, depth=0.0028, chamfer=0.0008)
    # the droid's left of the vents: the panel the knob sits in, the knob in its collar
    plate(model, 'hull', 0.26, 0.66, 0.406, 0.600)
    outline(model, 0.29, 0.63, 0.425, 0.582)
    ring(model, 'metal', 0.46, 0.500, 0.0105, 0.020, R + 0.001, R + 0.0055, 24)
    stud(model, 'metal', 0.46, 0.500, 0.0110, 0.0, 0.0035, 20)
    stud(model, 'metal', 0.46, 0.500, 0.0075, 0.0030, 0.0110, 16)


def lower_row(model):
    """Under the vents: the strip of narrow panels, the accent strip, the round port and its small
    panels, the tall grille at the droid's right and the round port low on its left."""
    # the strip of narrow panels
    for u0, u1, mat in ((-0.66, -0.37, 'hull'), (-0.30, 0.22, 'accent'), (0.28, 0.60, 'hull'), (0.66, 0.84, 'hull')):
        plate(model, mat, u0, u1, 0.364, 0.394, depth=PLATE if mat == 'hull' else 0.0025)
    ring_line(model, 0.399)
    # the round accent-ringed port at bottom centre
    plate(model, 'accent', -0.17, 0.17, 0.292, 0.354, depth=0.0025)
    ring(model, 'metal', 0.0, 0.323, 0.021, 0.028, R + 0.001, R + 0.007, 20)
    stud(model, 'dark', 0.0, 0.323, 0.0215, 0.0, 0.0035, 20)
    stud(model, 'metal', 0.0, 0.323, 0.0065, 0.0, 0.009, 16)
    for a in range(2):                                      # the two bars of the port's cross
        spoke = kit.box(0.030, 0.004, 0.003, bevel=0.0)
        kit.turn(spoke, 'z', 45 + 90 * a)
        onto(model, 'metal', kit.move(spoke, 0, 0.323, 0.005), 0.0)
    # its small panels: the square one with a raised inset at the droid's right, three tall ones at its left
    plate(model, 'hull', -0.62, -0.26, 0.294, 0.352)
    plate(model, 'hull', -0.52, -0.36, 0.304, 0.342, depth=0.0045)
    for u0 in (0.22, 0.38, 0.54):
        plate(model, 'hull', u0, u0 + 0.13, 0.294, 0.352)
    # the tall grille at the far left of the front (the droid's right): dark behind, accent bars
    plate(model, 'dark', -1.24, -0.84, 0.296, 0.440, depth=0.0008)
    onto(model, 'metal', frame(rounded(0.094, 0.150, 0.003, 1), rounded(0.086, 0.142, 0.002, 1), 0.0, 0.004, y=0.368), -1.04)
    for i in range(5):
        u = -1.20 + 0.08 * i
        plate(model, 'accent', u, u + 0.035, 0.302, 0.434, depth=0.0035, chamfer=0.0008)
    # the round dark port low on the droid's left, in an eight-sided collar
    ring(model, 'metal', 0.90, 0.340, 0.020, 0.029, R + 0.0005, R + 0.005, 8)
    stud(model, 'dark', 0.90, 0.340, 0.0205, 0.0, 0.002, 16)


# ---------------------------------------------------------------------------------------------
# The sides and the back (the five-view drawing, the side elevation).

def shoulders(model):
    """The round boss on each side the outer legs' shoulders sit against."""
    inner = R - 0.022
    for s in (-1, 1):
        bm = kit.cylinder(BOSS_R, BOSS_FACE_X - inner, at=(s * (inner + BOSS_FACE_X) / 2, M.SHOULDER_Y, 0),
                          axis='x', segments=20, bevel=0.0015)
        model.add('body', 'hull', bm)
        # the accent strip on the drum just ahead of the shoulder, a bolt at each end of it
        a, b = sorted((s * STRIP_U[0], s * STRIP_U[1]))
        plate(model, 'accent', a, b, STRIP_Y[0], STRIP_Y[1], depth=0.0025)
        for y in (STRIP_Y[0] - 0.012, STRIP_Y[1] + 0.010):
            stud(model, 'metal', s * (STRIP_U[0] + STRIP_U[1]) / 2, y, 0.0045, 0.0, 0.004, 6, 0.0008)


def sides(model):
    """The big side panels below and behind the shoulders."""
    for s in (-1, 1):
        for u0, u1, y0, y1 in ((1.06, 1.42, 0.300, 0.560), (1.52, 2.18, 0.300, 0.590)):
            a, b = sorted((s * u0, s * u1))
            plate(model, 'hull', a, b, y0, y1)
    # the side grille of three bars, low on the droid's right toward the back
    plate(model, 'dark', -2.40, -2.12, 0.300, 0.420, depth=0.0008)
    for i in range(3):
        u = -2.37 + 0.085 * i
        plate(model, 'metal', u, u + 0.045, 0.306, 0.414, depth=0.0035, chamfer=0.0008)


def back(model):
    """The back: five tall doors under a wide one, a row of small panels, the round port, a grille."""
    plate(model, 'hull', BACK - 0.78, BACK + 0.78, 0.732, 0.772)
    for i in range(5):
        c = BACK + (i - 2) * 0.31
        plate(model, 'hull', c - 0.13, c + 0.13, 0.452, 0.718)
    for i in range(6):
        c = BACK + (i - 2.5) * 0.25
        if abs(c - BACK) < 0.2:
            continue
        plate(model, 'hull', c - 0.10, c + 0.10, 0.366, 0.428)
    plate(model, 'accent', BACK - 0.17, BACK + 0.17, 0.362, 0.432, depth=0.0025)
    ring(model, 'metal', BACK, 0.397, 0.017, 0.025, R + 0.001, R + 0.006, 20)
    stud(model, 'dark', BACK, 0.397, 0.0175, 0.0, 0.003, 20)
    stud(model, 'metal', BACK, 0.397, 0.006, 0.0, 0.007, 12)
    plate(model, 'hull', BACK - 0.60, BACK + 0.60, 0.296, 0.350)
    # the vent grille low on the back, the droid's left
    plate(model, 'dark', BACK - 1.05, BACK - 0.70, 0.452, 0.620, depth=0.0008)
    for i in range(5):
        yy = 0.467 + 0.030 * i
        plate(model, 'metal', BACK - 1.03, BACK - 0.72, yy, yy + 0.0135, depth=0.0035, chamfer=0.0008)


def build(model):
    for step in (drum, skirt, slot_bars, vents, front_panels, lower_row, shoulders, sides, back):
        step(model)
