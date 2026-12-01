# The astromech's dome: everything from the top of the body (y = DRUM_Y1) up to the crown, on
# node "dome", which turns about +y on the body. Laid out off the film's dome frames
# (refs/droids/astromech/anh-000248, anh-000310, anh-003133 for the front and the droid's left,
# anh-001754 and anh-012939 for the back and the top, emp-004044 for the side silhouette).
# u is the angle round +y from the front toward the droid's left (+x); t is height measured along
# the dome's skin from the top of the upright band: below 0 it runs down the band, above 0 it
# runs up the hemisphere as arc length.
import math

import bmesh
from mathutils import Vector

import kit
from astromech_parts import measures as M

NODE = 'dome'
SEG = 44                                                    # round the big diameters
RAD = math.radians

GAP_Y1 = 0.794                                              # the dark gap the dome turns on
RING_Y1 = 0.821                                             # the bare metal band
ACCENT_Y1 = 0.829                                           # the thin accent ring; the dome's skin starts here
GAP_R = 0.224                                               # the gap is sunk under the ring
RING_IN = 0.200                                             # inner radius of the ring stack, hidden inside
SKIN_R = M.DOME_R                                           # the band and the hemisphere share this radius

ROW_T0 = -0.027                                             # the panel row: its foot on the band
ROW_T1 = 0.060                                              # and its top, up on the hemisphere
FRAME = 0.0035                                              # the bare metal frame round each panel
EYE_U = -14.0                                               # the main eye, off-centre to the droid's right
EYE_E0, EYE_E1 = 23.0, 49.0                                 # its housing's foot and top, degrees above the band
EYE_W = 0.090                                               # the housing across
EYE_NOTCH = (0.046, 0.060, 0.010, 0.020)                    # the notch in its foot: from, to (along it), the foot's step, the notch's top
BARREL_U, BARREL_T = 9.0, 0.030                             # the radar eye's barrel, beside the indicator
REAR_LENS_U, REAR_LENS_T = 128.0, 0.025                     # the second projector lens, back left
PERISCOPE_U, PERISCOPE_E = 150.0, 58.0                      # the retracted periscope, crown back left
PIE_E0, PIE_E1 = 60.0, 81.0                                 # the pie wedges round the crown
PIES = 6
GRID_PIE = 3                                                # the wedge with the grid on it, counted from the front toward the left
RIB = 0.011                                                 # the raised rib between two wedges


def skin(u, t, off):
    """A point on the dome's skin (band below t = 0, hemisphere above), raised off along its normal."""
    if t <= 0:
        return kit.ring_point(SKIN_R + off, u, M.DOME_BAND_Y1 + t)
    a = t / SKIN_R
    n = Vector((math.sin(u) * math.cos(a), math.sin(a), math.cos(u) * math.cos(a)))
    return Vector((0, M.DOME_BAND_Y1, 0)) + n * (SKIN_R + off)


def t_of(elevation):
    return SKIN_R * RAD(elevation)


def plate(model, material, u0, u1, t0, t1, depth=0.0025, sink=0.002, chamfer=0.001, flat=False, step=11.0):
    """A panel on the skin, u in degrees, t in metres; enough rows to follow the curve, no more
    (flat: a small one, one face across)."""
    nu = 1 if flat else max(1, round(abs(u1 - u0) / step))
    nv = 1 if flat else max(1, round(abs(t1 - t0) / 0.045))
    model.add(NODE, material, kit.shell(skin, RAD(u0), RAD(u1), t0, t1, depth=depth, sink=sink, chamfer=chamfer, nu=nu, nv=nv))


def framed(model, u0, u1, t0, t1, material='accent'):
    """A raised accent panel standing on a thin bare metal frame a little larger than it."""
    du = math.degrees(FRAME / SKIN_R)
    model.add(NODE, 'metal', kit.shell(skin, RAD(u0 - du), RAD(u1 + du), t0 - FRAME, t1 + FRAME, depth=0.0015, chamfer=0.0006,
                                       nu=max(1, round((u1 - u0) / 16.0)), nv=1 if t1 - t0 < 0.05 else 2))
    plate(model, material, u0, u1, t0, t1, depth=0.003, chamfer=0.0008)


def rim(model, u0, u1, t0, t1, width, depth, material):
    """A raised frame round a window: four strips, open in the middle so the window sinks in it."""
    dw = math.degrees(width / SKIN_R)
    plate(model, material, u0, u1, t0, t0 + width, depth=depth, chamfer=0.0006)
    plate(model, material, u0, u1, t1 - width, t1, depth=depth, chamfer=0.0006)
    plate(model, material, u0, u0 + dw, t0 + width, t1 - width, depth=depth, chamfer=0.0006, flat=True)
    plate(model, material, u1 - dw, u1, t0 + width, t1 - width, depth=depth, chamfer=0.0006, flat=True)


def stand(bm, u, t, tilt=0.0):
    """Something built along +z with its foot on z = 0, stood on the skin at (u degrees, t), its +z
    along the skin's normal (tilted up by tilt degrees more)."""
    kit.move(bm, z=SKIN_R)
    if t > 0:
        kit.turn(bm, 'x', -tilt, about=(0, 0, SKIN_R))      # lean it about its own foot first
        kit.turn(bm, 'x', -math.degrees(t / SKIN_R))
        kit.move(bm, y=M.DOME_BAND_Y1)
    else:
        kit.turn(bm, 'x', -tilt, about=(0, 0, SKIN_R))
        kit.move(bm, y=M.DOME_BAND_Y1 + t)
    return kit.turn(bm, 'y', u)


def along_z(bm):
    """Something turned round y (a lathe) laid along +z instead, to stand it on the skin."""
    return kit.turn(bm, 'x', 90)


def disc(r, z0, z1, segments=20, bevel=0.0008):
    """A short cylinder along +z from z0 to z1."""
    return kit.cylinder(r, z1 - z0, at=(0, 0, (z0 + z1) / 2), axis='z', segments=segments, bevel=bevel)


def ring_stack(model):
    """The base: the dark gap the dome turns on, the bare metal band, the thin accent ring."""
    b = 0.0012
    model.add(NODE, 'dark', kit.lathe([(RING_IN, M.DRUM_Y1), (GAP_R, M.DRUM_Y1), (GAP_R, GAP_Y1), (RING_IN, GAP_Y1)], 32, closed=True))
    model.add(NODE, 'metal', kit.lathe([(RING_IN, GAP_Y1), (M.R - b, GAP_Y1), (M.R, GAP_Y1 + b), (M.R, RING_Y1 - b),
                                        (M.R - b, RING_Y1), (RING_IN, RING_Y1)], SEG, closed=True))
    model.add(NODE, 'accent', kit.lathe([(RING_IN, RING_Y1), (M.R - 0.0015, RING_Y1), (M.R - 0.0015 - b * 0.6, ACCENT_Y1),
                                         (RING_IN, ACCENT_Y1)], 48, closed=True))


def shell_of_dome(model):
    """The upright band and the hemisphere over it, one closed skin of bare brushed metal."""
    b = 0.0015
    profile = [(0, ACCENT_Y1), (SKIN_R - b, ACCENT_Y1), (SKIN_R, ACCENT_Y1 + b), (SKIN_R, M.DOME_BAND_Y1)]
    steps = 9
    for i in range(1, steps):
        a = (math.pi / 2) * i / steps
        profile.append((SKIN_R * math.cos(a), M.DOME_BAND_Y1 + SKIN_R * math.sin(a)))
    profile.append((0, M.DOME_BAND_Y1 + SKIN_R))
    model.add(NODE, 'dome', kit.lathe(profile, SEG))


def panel_row(model):
    """The accent panels round the band, each on its frame: front, the droid's left, the back, its right."""
    t0, t1 = ROW_T0, ROW_T1
    row = [
        (-82.0, -45.0, t0, t1),                             # the long one on the droid's right
        (-26.0, -21.5, t0, t1),                             # the narrow upright strip between the displays and the indicator
        (16.5, 31.0, t0, t1),                               # the four big ones on the droid's left
        (33.5, 48.0, t0, t1),
        (50.5, 65.0, t0, t1),
        (67.5, 86.0, t0, t1),
        (89.0, 95.0, t0 + 0.030, t1),                       # the small high one behind them
        (89.0, 95.0, t0, t0 + 0.026),                       # and the one under it
        (99.0, 119.0, t0, t1),                              # back left, before the second lens
        (138.0, 155.0, t0, t1),                             # the long upright one beside the wide one
        (158.0, 212.0, t0, t1),                             # the wide one at the back, carrying the rear display
        (216.0, 252.0, t0, t1),                             # back right
        (256.0, 274.0, t0 + 0.012, t1),                     # right, behind the long one
    ]
    for u0, u1, a, b in row:
        framed(model, u0, u1, a, b)
    framed(model, -19.5, -3.0, t0, t1 - 0.014)             # the indicator's square panel under the eye
    # the rear logic display: a long window sunk in the wide back panel, lit
    rim(model, 170.0, 200.0, 0.006, 0.030, 0.0025, 0.0058, 'metal')
    plate(model, 'dark', 170.5, 199.5, 0.0085, 0.0275, depth=0.0034, chamfer=0.0004)
    plate(model, 'lamp', 172.0, 198.0, 0.011, 0.025, depth=0.0052, chamfer=0.0004, step=4.0)


def logic_displays(model):
    """The two small logic windows stacked under the eye: a metal frame, a dark well, a lit face."""
    u0, u1 = -41.0, -29.0
    for a, b in ((0.018, ROW_T1 - 0.002), (ROW_T0 + 0.006, 0.012)):
        rim(model, u0, u1, a, b, 0.003, 0.0035, 'metal')
        plate(model, 'dark', u0 + 0.6, u1 - 0.6, a + 0.002, b - 0.002, depth=0.0008, chamfer=0.0003, flat=True)
        plate(model, 'lamp', u0 + 1.6, u1 - 1.6, a + 0.0045, b - 0.0045, depth=0.0012, chamfer=0.0003, flat=True)
    framed(model, u0 - 1.0, u1 + 1.0, ROW_T0, ROW_T0 + 0.004)   # the accent sill under them


def indicator(model):
    """The small round indicator in its square panel: a dark bezel and a cold white lamp."""
    u, t = -11.25, 0.010
    model.add(NODE, 'dark', stand(disc(0.017, 0.0, 0.0055, 20), u, t))
    model.add(NODE, 'lamp', stand(kit.move(kit.ball(0.0125, segments=16, rings=6, squash=(1, 1, 0.45)), z=0.0045), u, t))


def eye(model):
    """The main eye: a block housing with its face leaning back and its top cut on a slant, the black
    glass lens in a dark bezel, and the narrow accent strip at its side."""
    yb = M.DOME_BAND_Y1 + SKIN_R * math.sin(RAD(EYE_E0))
    yt = M.DOME_BAND_Y1 + SKIN_R * math.cos(RAD(90 - EYE_E1))
    across = lambda y: math.sqrt(max(SKIN_R ** 2 - (y - M.DOME_BAND_Y1) ** 2, 0.0))   # the skin's distance out at y
    front_b, front_t = across(yb) + 0.016, across(yt) + 0.026   # the face: proud at the foot, leaning back to the top
    h = yt - yb
    w = EYE_W / 2
    def housing(outline, proud=0.0):
        """An outline across the face (x, height over the foot), its face leaning back with the dome."""
        bm = kit.extrude(outline, 0.2, bevel=0.0025, plane='xy')
        for v in bm.verts:
            y = yb + v.co.y
            k = (y - yb) / h
            if v.co.z > 0:
                v.co.z = front_b + (front_t - front_b) * k - (0.1 - v.co.z) + proud
            else:
                v.co.z = across(y) - 0.035 + (v.co.z + 0.1)
            v.co.y = y
        return kit.turn(bm, 'y', EYE_U)
    # the housing, its foot stepped: higher toward the droid's right, a square notch, lower beyond
    n0, n1 = -w + EYE_NOTCH[0], -w + EYE_NOTCH[1]
    outline = [(-w, EYE_NOTCH[2]), (n0, EYE_NOTCH[2]), (n0, EYE_NOTCH[3]), (n1, EYE_NOTCH[3]), (n1, 0.0), (w, 0.0),
               (w, h * 0.84), (w - 0.012, h * 0.86), (-w + 0.010, h), (-w, h * 0.985)]
    model.add(NODE, 'accent', housing(outline))
    # the cap over its slanted top: a band standing a little proud and wider, its own face
    c = 0.003
    cap = [(-w - c, h * 0.86), (w + c, h * 0.72), (w + c, h * 0.84 + c), (w - 0.012, h * 0.86 + c), (-w + 0.010, h + c), (-w - c, h * 0.985 + c)]
    model.add(NODE, 'accent', housing(cap, proud=0.004))
    # the lens sits in the middle of the face, its axis square to it
    tilt = math.degrees(math.atan2(front_b - front_t, h))
    cy = yb + h * 0.46
    cz = front_b + (front_t - front_b) * 0.46
    def on_face(piece):
        kit.turn(piece, 'x', -tilt)
        kit.move(piece, y=cy, z=cz)
        return kit.turn(piece, 'y', EYE_U - 1.5)
    model.add(NODE, 'dark', on_face(along_z(kit.lathe([(0.0225, -0.004), (0.033, -0.004), (0.033, 0.002), (0.031, 0.0035),
                                               (0.0225, 0.0035), (0.0215, -0.004)], 24, closed=True))))
    model.add(NODE, 'lens', on_face(kit.move(kit.ball(0.026, segments=20, rings=8, squash=(1, 1, 0.75)), z=-0.006)))
    # the narrow strip at the housing's side toward the droid's left, two short steps
    du = math.degrees((w + 0.006) / across(yb))
    plate(model, 'accent', EYE_U + du, EYE_U + du + 3.0, t_of(EYE_E0 + 5), t_of(EYE_E1 - 6), depth=0.004)
    plate(model, 'accent', EYE_U + du + 0.4, EYE_U + du + 2.6, t_of(EYE_E0 - 1), t_of(EYE_E0 + 3.5), depth=0.004)


def barrel(model, u, t, length=0.040, r=0.022, tilt=0.0, segments=16):
    """A projector barrel standing out of the skin: a metal body, a knurled dark collar, a glass lens
    sunk in its mouth."""
    base = kit.lathe([(0, -0.006), (r + 0.006, -0.006), (r + 0.006, 0.002), (r + 0.004, 0.004), (r, 0.006),
                      (r, length - 0.004), (r - 0.0015, length), (r * 0.62, length), (r * 0.62, length - 0.010), (0, length - 0.010)], segments)
    model.add(NODE, 'metal', stand(along_z(base), u, t, tilt))
    collar = kit.lathe([(r * 0.70, length - 0.018), (r + 0.003, length - 0.018), (r + 0.004, length - 0.016),
                        (r + 0.004, length - 0.003), (r + 0.003, length - 0.002), (r * 0.70, length - 0.002)], segments + 4, closed=True)
    for v in collar.verts:                                  # every other ridge stands out, like the knurl
        a = math.atan2(v.co.x, v.co.z)
        rr = math.hypot(v.co.x, v.co.z)
        if rr > r + 0.002 and round(a / (math.tau / (segments + 4))) % 2:
            s = (rr - 0.0012) / rr
            v.co.x *= s
            v.co.z *= s
    model.add(NODE, 'dark', stand(along_z(collar), u, t, tilt))
    model.add(NODE, 'lens', stand(kit.move(kit.ball(r * 0.6, segments=12, rings=6, squash=(1, 1, 0.5)), z=length - 0.009), u, t, tilt))


def back_details(model):
    """The second projector lens at the back left and the two small holes over it."""
    barrel(model, REAR_LENS_U, REAR_LENS_T, length=0.026, r=0.016, segments=14)
    for du, dt in ((0.0, 0.0), (5.0, 0.004)):
        hole = disc(0.0075, -0.002, 0.0015, 12, 0.0005)
        model.add(NODE, 'metal', stand(hole, REAR_LENS_U - 4.0 + du, t_of(26.0) + dt))
        model.add(NODE, 'dark', stand(disc(0.0048, -0.001, 0.0019, 10, 0.0003), REAR_LENS_U - 4.0 + du, t_of(26.0) + dt))


def crown(model):
    """The pie wedges round the small centre cap, the raised ribs between them, the cap itself."""
    span = 360.0 / PIES
    t0, t1 = t_of(PIE_E0), t_of(PIE_E1)
    for i in range(PIES):
        mid = i * span
        gap = math.degrees(RIB / (SKIN_R * math.cos(RAD(PIE_E0))))
        plate(model, 'accent', mid - span / 2 + gap / 2, mid + span / 2 - gap / 2, t0, t1, depth=0.002, chamfer=0.0008, step=15.0)
        # the rib on the wedge's edge, from the ring under the wedges up to the cap
        rib = math.degrees(RIB * 0.55 / (SKIN_R * math.cos(RAD(PIE_E0))))
        plate(model, 'dome', mid + span / 2 - rib / 2, mid + span / 2 + rib / 2, t0 - 0.004, t1 + 0.002, depth=0.0032, chamfer=0.001, flat=True)
    # the grid on the wedge at the back left, by the periscope: rows of small raised bare tiles
    mid = GRID_PIE * span
    for row in range(3):
        e0 = PIE_E0 + 3.0 + row * 5.5
        tiles = 4 - row // 2
        half = (span - 14.0) / 2 * (1 - row * 0.12)
        for k in range(tiles):
            u0 = mid - half + 2 * half * k / tiles
            plate(model, 'metal', u0 + 0.8, u0 + 2 * half / tiles - 0.8, t_of(e0), t_of(e0 + 4.0), depth=0.0028, chamfer=0.0005, flat=True)
    # the ring under the wedges: a thin raised lip all round
    yr = lambda e: M.DOME_BAND_Y1 + (SKIN_R) * math.sin(RAD(e))
    rr = lambda e, off=0.0: (SKIN_R + off) * math.cos(RAD(e))
    e = PIE_E0 - 1.6
    model.add(NODE, 'metal', kit.lathe([(rr(e - 0.9, -0.002), yr(e - 0.9)), (rr(e - 0.9, 0.0025), yr(e - 0.9) + 0.0004),
                                        (rr(e + 0.9, 0.0025), yr(e + 0.9) + 0.0004), (rr(e + 0.9, -0.002), yr(e + 0.9))], 32, closed=True))
    # the centre cap: a metal boss with an accent disc on it
    cap = []
    for k in range(5):
        ek = 90.0 - (90.0 - PIE_E1 + 1.0) * (1 - k / 4)
        cap.append((rr(ek, 0.003), M.DOME_BAND_Y1 + (SKIN_R + 0.003) * math.sin(RAD(ek))))
    lo = M.DOME_BAND_Y1 + SKIN_R * math.sin(RAD(PIE_E1 - 1.0)) - 0.004
    model.add(NODE, 'metal', kit.lathe([(0, lo), (cap[0][0], lo)] + cap[:-1] + [(0, cap[-1][1])], 20))
    model.add(NODE, 'accent', kit.lathe([(0, 1.0915), (0.016, 1.0915), (0.017, 1.0925), (0, 1.0935)], 20))


def periscope(model):
    """The periscope housing, retracted: a squat boss with a knurled cap on the crown's back left."""
    t = t_of(PERISCOPE_E)
    boss = kit.lathe([(0, -0.022), (0.026, -0.022), (0.026, 0.010), (0.024, 0.013), (0.021, 0.013), (0.021, 0.016), (0, 0.016)], 20)
    model.add(NODE, 'metal', stand(along_z(boss), PERISCOPE_U, t, 90.0 - PERISCOPE_E))
    cap = kit.lathe([(0, 0.015), (0.020, 0.015), (0.020, 0.030), (0.018, 0.033), (0, 0.033)], 24)
    for v in cap.verts:
        a = math.atan2(v.co.x, v.co.z)
        rr = math.hypot(v.co.x, v.co.z)
        if rr > 0.0195 and v.co.y < 0.031 and round(a / (math.tau / 24)) % 2:
            s = (rr - 0.0013) / rr
            v.co.x *= s
            v.co.z *= s
    model.add(NODE, 'dark', stand(along_z(cap), PERISCOPE_U, t, 90.0 - PERISCOPE_E))


def build(model):
    ring_stack(model)
    shell_of_dome(model)
    panel_row(model)
    logic_displays(model)
    indicator(model)
    eye(model)
    barrel(model, BARREL_U, BARREL_T, tilt=4.0)
    back_details(model)
    crown(model)
    periscope(model)
