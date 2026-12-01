# Serenity's moving parts and her pylons, for the Blender hull (world/ships/blender/build.py).
# Builds: the two engine pods (nodes pod_l at +x, pod_r mirrored), their pylons with the trunnion's
# bearing housing (node body), the four trailing-link landing legs (gear_fl, gear_fr, gear_rl,
# gear_rr), the cargo ramp's leaf (ramp) and its sliding tread (tread).
# Frame: measures.py's, ship metres, +z the nose, +y up, the deck at y 0, +x her port side. Every
# piece is placed in ship coordinates at rest; a node's pivot is only what it turns about.
#
# For the page:
# - Each pod's exhaust bell is open from its lip (z pivot - 2.66) to z pivot - 2.17, where the page
#   hangs its exhaust disc (r 0.49): nothing stands aft of the dark liner inside r 0.49.
# - The ramp's walked face is the one plane z 3.5 at rest (local z 0), clear for |x| < 0.9 where
#   the page lays its grating runners; the rams' lugs stand at M.RAM_LUG on each edge (x +-1.45).
# - The tread lies wholly inside the leaf at rest (z 3.513 to 3.579), its lip at the free end.
# - The pylon ends in its bearing housing (x 5.03 to 5.34) and a bolted flange (to x 5.42), not at
#   5.68: the pod's drum is r 1.42 (bands 1.45, so x 5.41 at the closest), its trunnion boss starts
#   at x 5.43, and the pod turns clear of the flange in every pose.
# - The pods' lamps are at M.POD_LAMPS in paint lamp_orange; the ramp's six in paint lamp.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
PX, PY, PZ = M.POD_PIVOT
AY = PY + M.POD_AXIS_Y                                      # the drum's own axis height (2.30)
SIDES = 32                                                  # round things the eye dwells on


def normals(bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def pod_lathe(profile, segments=SIDES, closed=False):
    """A lathe of (r, z from the pivot) about the drum's axis, placed in ship coordinates."""
    bm = kit.lathe([(r, z) for r, z in profile], segments, closed=closed)
    kit.turn(bm, 'x', 90)                                   # y (the profile's z) onto +z
    return normals(kit.move(bm, PX, AY, PZ))


def rod(p0, p1, r, sides=8):
    """A plain round bar between two points, no bevel: 4 * sides triangles."""
    a, b = Vector(p0), Vector(p1)
    h = (b - a).length
    bm = kit.lathe([(0, -h / 2), (r, -h / 2), (r, h / 2), (0, h / 2)], sides)
    shipkit.along(bm, b - a)
    return normals(kit.move(bm, *((a + b) / 2)))


HULL = [                                                    # (r, z): the drum, pole to pole; the two raised band flanges; the taper to the intake seat
    (0.0, -0.98), (1.42, -0.98), (1.42, -0.43), (1.45, -0.43), (1.45, -0.27), (1.42, -0.27),
    (1.42, 0.88), (1.45, 0.88), (1.45, 1.04), (1.42, 1.04), (1.31, 2.25), (1.00, 3.00),
    (0.78, 2.92), (0.0, 2.92),
]
HULL_SIDES = 40                                             # the roundest, most looked-at thing on her


def hull_r(z):
    """The drum's radius at z from the pivot, between the hull's own profile points (for the seams)."""
    pts = [(z0, r) for r, z0 in HULL[1:-2]]
    for (za, ra), (zb, rb) in zip(pts, pts[1:]):
        if za <= z <= zb and zb > za:
            return ra + (rb - ra) * (z - za) / (zb - za)
    return pts[-1][1]


def on_drum(u, v, off):
    """The drum's surface: u round the axis (0 straight down, as kit.lathe lays its points), v z from the pivot."""
    r = hull_r(v) + off
    return Vector((PX + r * math.sin(u), AY - r * math.cos(u), PZ + v))


def skin_seams():
    """Hairline seams and a few toned panels on the drum's three smooth stretches, on its own facets."""
    us = [TAU * j / HULL_SIDES for j in range(HULL_SIDES + 1)]
    seams, tones = [], []
    for v0, v1, seed in ((-0.98, -0.43, 3), (-0.27, 0.88, 5), (1.04, 3.00, 7)):
        vs = [z for _, z in HULL[1:-2] if v0 <= z <= v1]
        got = shipkit.seamed(on_drum, 0.0, TAU, v0 + 0.02, v1 - 0.02, grid=(us, vs), panel_size=(1.2, 1.0),
                             width=M.SEAM_WIDTH, tones=0.15 if seed == 5 else 0.0, seed=seed)
        for key, into in (('seams', seams), ('tones', tones)):
            got_k = got.get(key)
            if got_k is None:
                continue
            into.extend(got_k if isinstance(got_k, (list, tuple)) else [got_k])
    return seams, tones


def pod():
    """The port pod: {paint: bmesh} in ship coordinates at rest."""
    hull = pod_lathe(HULL, segments=HULL_SIDES)
    core = pod_lathe([(0.0, -2.20), (1.12, -2.20), (1.14, -0.95), (0.0, -0.95)], segments=12)
    lip = pod_lathe([(1.00, 2.98), (0.90, 3.36), (0.80, 3.46), (0.70, 3.42), (0.67, 3.10)], segments=HULL_SIDES, closed=True)
    back = pod_lathe([(0.0, 2.90), (0.75, 2.90), (0.75, 2.945), (0.0, 2.945)], segments=12)
    bell = pod_lathe([(1.13, -2.12), (1.02, -2.22), (1.02, -2.36), (0.88, -2.44), (0.80, -2.66),
                      (0.64, -2.64), (0.49, -2.17)], segments=24, closed=True)
    liner = pod_lathe([(0.0, -2.20), (0.56, -2.20), (0.56, -2.15), (0.0, -2.15)], segments=12)
    gz = PZ + M.POD_INTAKE['z']
    bars = []
    for k in range(6):                                      # the guard grid, six each way, bars seated in the lip's wall
        o = (k - 2.5) * 0.19
        h = math.sqrt(max(0.0, 0.69 ** 2 - o * o))
        bars.append(rod((PX + o, AY - h, gz), (PX + o, AY + h, gz), 0.018, sides=3))
        bars.append(rod((PX - h, AY + o, gz - 0.03), (PX + h, AY + o, gz - 0.03), 0.018, sides=3))
    vanes = []
    for k in range(8):                                      # eight swept stator vanes from the hub to the throat's wall
        v = kit.box(0.04, 0.52, 0.14, at=(0, 0.42, 0), bevel=0.0)
        kit.turn(v, 'y', 28)
        kit.turn(v, 'z', 360 * k / 8)
        vanes.append(kit.move(v, PX, AY, PZ + 3.02))
    hub = pod_lathe([(0.0, 2.92), (0.21, 2.92), (0.20, 3.05), (0.12, 3.14), (0.0, 3.17)], segments=6)
    struts = []
    for k in range(4):                                      # four struts inside the bell
        a = TAU * k / 4
        d = Vector((math.cos(a), math.sin(a), 0))
        c = Vector((PX, AY, PZ - 2.32))
        struts.append(rod(c + d * 0.30, c + d * 0.66, 0.025, sides=3))
    blocks = []
    for k in range(10):                                     # the segmented rear: ten raised blocks with gaps
        b = kit.extrude([(-2.16, 1.06), (-2.16, 1.22), (-2.04, 1.31), (-1.04, 1.33), (-1.04, 1.06)], 0.56, bevel=0.0)
        kit.turn(b, 'z', 360 * (k + 0.5) / 10)
        blocks.append(kit.move(b, PX, AY, PZ))
    joints = []
    for z in (-0.35, 0.96):                                 # a bolted joint plate on each band, underneath
        joints.append(kit.box(0.20, 0.06, 0.24, at=(PX, AY - 1.465, PZ + z), bevel=0.0))
    spine = kit.box(0.5, 0.30, 1.7, at=(PX, AY + 1.30, PZ + 0.53), bevel=0.0)
    boss = rod((PX - 1.43, PY, PZ), (PX - 0.42, PY, PZ), 0.38, sides=16)
    lamps, lamp_rims = [], []
    for at, face in M.POD_LAMPS:
        p = Vector((PX + at[0], PY + at[1], PZ + at[2]))
        rim = rod((0, 0, -0.04), (0, 0, 0.04), 0.085, sides=6)
        lamp_rims.append(shipkit.place(rim, p, face))
        lens = kit.ball(0.06, segments=6, rings=3, squash=(1, 1, 0.6))
        lamps.append(shipkit.place(kit.move(lens, 0, 0, 0.045), p, face))
    seams, tones = skin_seams()
    out = {
        'hull': hull,
        'plate': kit.join(lip, hub, *joints, spine, *blocks, *tones),
        'dark': kit.join(back, liner, core),
        'iron': kit.join(*bars, boss, *lamp_rims, bell),
        'duct': kit.join(*vanes, *struts),
        'lamp_orange': kit.join(*lamps),
    }
    if seams:
        out['seam'] = kit.join(*seams)
    return out


def pylon():
    """The port pylon: a deep box-section fairing tapering to the bearing housing, flange facing the pod."""
    root, tip = M.PYLON['root_x'] - 0.2, 5.12
    y0, y1 = M.PYLON['y']
    rz0, rz1 = M.PYLON['z'], (-0.40, 0.98)
    cy = (y0 + y1) / 2
    def sec(x, t, grow=0.0):
        za = rz0[0] + (rz1[0] - rz0[0]) * t
        zb = rz0[1] + (rz1[1] - rz0[1]) * t
        th = (y1 - y0) * (1.0 + 0.15 * t)
        return {'y': x, 'rx': (zb - za) / 2 + grow, 'rz': th / 2 + grow, 'cx': (za + zb) / 2, 'cz': cy, 'n': 3.2}
    def lay(bm):
        for v in bm.verts:                                  # loft along y, (x, z) section: lay it along x, section in (z, y)
            x, y, z = v.co
            v.co = Vector((y, z, x))
        return normals(bm)
    arm = lay(kit.loft([sec(root, 0.0), sec(3.6, 0.2), sec(4.5, 0.6), sec(tip, 1.0)], segments=12))
    collar = lay(kit.loft([sec(2.95, 0.0, 0.05), sec(3.30, 0.03, 0.05)], segments=12))
    belly = kit.box(1.5, 0.04, 1.6, at=(4.15, y0 - 0.005 + 0.06, 0.32), bevel=0.0)
    vents = [kit.box(0.26, 0.04, 0.09, at=(3.75 + 0.34 * (k % 2), y1 + 0.03, 0.15 + 0.24 * (k // 2)), bevel=0.0) for k in range(4)]
    hexplate = kit.extrude([(0.2 * math.cos(TAU * k / 6), 0.2 * math.sin(TAU * k / 6)) for k in range(6)], 0.04, bevel=0.0, plane='xz', at=(4.75, y1 + 0.075, 0.45))
    housing = rod((5.03, PY, PZ), (5.34, PY, PZ), 0.50, sides=20)
    ring = kit.lathe([(0.36, 0.0), (0.58, 0.0), (0.58, 0.06), (0.36, 0.06)], 20, closed=True)
    kit.turn(ring, 'z', -90)                                # its axis from y onto +x
    kit.move(ring, 5.33, PY, PZ)
    bolts = [kit.box(0.05, 0.05, 0.03, at=(5.405, PY + 0.47 * math.cos(TAU * k / 6), PZ + 0.47 * math.sin(TAU * k / 6)), bevel=0.0) for k in range(6)]
    flange = normals(kit.join(ring, *bolts))
    return {'plate': arm, 'iron': kit.join(collar, belly, housing, hexplate), 'silver': flange, 'duct': kit.join(*vents)}


def leg(which):
    """One port leg (front or rear), a trailing link stout enough for a 26 m freighter: {paint: bmesh}."""
    g = M.GEAR[which]
    top, knee, foot = Vector(g['top']), Vector(g['knee']), Vector(g['foot'])
    housing = kit.box(0.62, 0.36, 0.92, at=(top.x, top.y + 0.10, top.z), bevel=0.04)
    collar = kit.lathe([(0.0, -0.12), (0.34, -0.12), (0.27, 0.12), (0.0, 0.12)], 8)
    shipkit.along(collar, knee - top)
    kit.move(collar, *(top + (knee - top).normalized() * 0.05))
    upper = rod(top, knee, 0.24, sides=12)
    drum = rod(knee - Vector((0.26, 0, 0)), knee + Vector((0.26, 0, 0)), 0.30, sides=16)
    lower = rod(knee, knee.lerp(foot, 0.8), 0.19, sides=12)
    ankle = rod(foot - Vector((0.20, 0, 0)), foot + Vector((0.20, 0, 0)), 0.17, sides=8)
    lo = knee.lerp(foot, 0.45) + Vector((0.20, 0, 0))
    hi = Vector((top.x + 0.22, top.y - 0.08, top.z + (0.30 if which == 'front' else -0.30)))
    mid = hi.lerp(lo, 0.5)
    sleeve = rod(hi, mid + (lo - hi).normalized() * 0.05, 0.12, sides=8)
    piston = rod(mid, lo, 0.075, sides=8)
    line = kit.tube([top + Vector((-0.26, -0.12, 0)), knee + Vector((-0.27, 0.05, 0)), foot + Vector((-0.2, 0.12, 0))], 0.025, segments=4, steps=2)
    toes = []
    for k in range(3):                                      # three tapered toes 8 cm thick, chamfered in plan, reaching PAD_R
        a = math.radians(90 + 120 * k + 30)
        out = [(-0.22, -0.05), (0.22, -0.05), (0.20, 0.40), (0.12, 0.56), (-0.12, 0.56), (-0.20, 0.40)]
        t = kit.extrude(out, 0.08, bevel=0.0, plane='xz')
        kit.move(t, 0, 0.04, 0)
        kit.turn(t, 'y', math.degrees(a))
        toes.append(kit.move(t, foot.x, 0.0, foot.z))
    socket = kit.move(kit.lathe([(0.0, 0.06), (0.26, 0.06), (0.19, 0.17), (0.0, 0.17)], 10), foot.x, 0.0, foot.z)
    return {'iron': kit.join(housing, upper, lower, sleeve), 'duct': kit.join(drum, ankle, line, collar, socket),
            'silver': piston, 'plate': kit.join(*toes)}


def ramp():
    """The leaf and its tread: ({paint: bmesh} for ramp, {paint: bmesh} for tread)."""
    w, h, y0, z0 = M.RAMP_WIDE, M.RAMP_LEAF, M.SILL[1], M.SILL[2]
    y1, ym = y0 + h, y0 + h / 2
    core = kit.box(w, h, 0.09, at=(0, ym, z0 + 0.045), bevel=0.0)
    f = 0.14
    frame = [kit.box(w, f, 0.06, at=(0, y0 + f / 2, z0 + 0.09), bevel=0.0),
             kit.box(w, f, 0.06, at=(0, y1 - f / 2, z0 + 0.09), bevel=0.0),
             kit.box(w - 0.02, 0.10, 0.055, at=(0, ym, z0 + 0.0925), bevel=0.0),
             kit.box(f, h - 2 * f + 0.02, 0.06, at=(w / 2 - f / 2, ym, z0 + 0.09), bevel=0.0),
             kit.box(f, h - 2 * f + 0.02, 0.06, at=(-w / 2 + f / 2, ym, z0 + 0.09), bevel=0.0)]
    pw, ph = w - 2 * f, (h - 2 * f - 0.10) / 2
    xs = []
    for cy in (y0 + f + ph / 2, y1 - f - ph / 2):           # the X of stiffeners in each recessed panel
        ang = math.degrees(math.atan2(ph, pw))
        ln = math.hypot(pw, ph) - 0.06
        for s in (1, -1):
            b = kit.box(ln, 0.08, 0.04, at=(0, 0, 0), bevel=0.0)
            kit.turn(b, 'z', s * ang)
            xs.append(kit.move(b, 0, cy, z0 + 0.095))
    knuckles = [rod((x - 0.15, y0 + 0.03, z0 + 0.06), (x + 0.15, y0 + 0.03, z0 + 0.06), 0.065, sides=6) for x in (-1.1, -0.55, 0.0, 0.55, 1.1)]
    pin = rod((-(w - 0.1) / 2, y0 + 0.03, z0 + 0.06), ((w - 0.1) / 2, y0 + 0.03, z0 + 0.06), 0.025, sides=6)
    lugs = [kit.box(0.14, 0.16, 0.10, at=(s * 1.40, y0 + M.RAM_LUG[0], z0 + M.RAM_LUG[1]), bevel=0.0) for s in (1, -1)]
    kerbs = [kit.box(0.16, h, 0.06, at=(s * (w / 2 - 0.08), ym, z0 - 0.04), bevel=0.0) for s in (1, -1)]
    cleats = []
    for s in (1, -1):
        for k in range(8):
            cleats.append(kit.box(0.24, 0.04, 0.03, at=(s * 1.045, y0 + 0.2 + k * 0.31, z0 - 0.01), bevel=0.0))
    lamps = [rod((s * (w / 2 - 0.08), y0 + d, z0 - 0.085), (s * (w / 2 - 0.08), y0 + d, z0 - 0.065), 0.03, sides=4)
             for s in (1, -1) for d in (0.38, 1.34, 2.29)]
    leaf = {'plate': core, 'iron': kit.join(*frame, *xs, *knuckles, *lugs, *kerbs), 'silver': pin,
            'duct': kit.join(*cleats), 'lamp': kit.join(*lamps)}
    plate = kit.box(2.5, 2.55, 0.066, at=(0, y0 + 0.02 + 2.55 / 2, 3.546), bevel=0.006)
    lip = kit.box(2.48, 0.05, 0.06, at=(0, y1 - 0.06, 3.546), bevel=0.008)
    return leaf, {'plate': plate, 'iron': lip}


def mirrored(shapes):
    return {k: kit.mirror(kit.copy(v)) for k, v in shapes.items()}


def add(stand, node, shapes):
    for paint, bm in shapes.items():
        if len(bm.faces):
            stand.add(node, paint, bm)


def build(stand):
    p = pod()
    add(stand, 'pod_r', mirrored(p))
    add(stand, 'pod_l', p)
    y = pylon()
    add(stand, 'body', mirrored(y))
    add(stand, 'body', y)
    for which, l, r in (('front', 'gear_fl', 'gear_fr'), ('rear', 'gear_rl', 'gear_rr')):
        g = leg(which)
        add(stand, r, mirrored(g))
        add(stand, l, g)
    leaf, tread = ramp()
    add(stand, 'ramp', leaf)
    add(stand, 'tread', tread)
