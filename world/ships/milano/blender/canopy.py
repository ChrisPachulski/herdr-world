# The Milano's canopy, modelled for Blender: the one tall clear bubble of the first film's ship
# (frames 02, 20, 21, 28), its cast slate frames on a dark seal with a light bead along each crest,
# the heavy front hoop sweeping aft to the crown, bosses where the side rails cross the hoops,
# fastener heads along the hoop and the forward sills, the slate end caps, and what is seen through
# the glass: the cockpit tub, five seats with orange leather rolls, the console, four side consoles
# with their lamp rows and three crown lamps.
#
# Frame: the contract's (metres, +z the nose, +y up, deck y = 0, +x port). Everything is on node
# 'canopy', which the page hides while the ship is flown from inside, so nothing of the fixed hull
# is here. Box: x +-1.82, y 4.81 to 7.12, z 3.68 to 10.84.
#
# For the page:
# - the glass is one thin smooth sheet, paint 'glass', through M.CANOPY (smoothly resampled), its
#   edges under the sill rails and end caps: draw it see-through, double-sided, with the rim sheen
#   (one sheet, so the tint is not doubled); no livery on it.
# - lit: 'lamp' only, on the side consoles' rows (three each, tops at COCKPIT + 0.622) and the three
#   crown lamps 0.10 under the crown at z M.CROWN_LAMPS.
# - no face is left free for livery.
import math

import bmesh
from mathutils import Matrix, Vector

import kit
import shipkit
import measures as M

PI = math.pi
UP = Vector((0, 1, 0))
ACROSS = 23                                                  # segments across each arch of the glass: 24 points
RING = 0.45                                                  # metres between the glass's rings
FRAME_SMOOTH = 70.0                                          # the frames' rounded sections shade as one casting


###############
# The bubble, smoothly
###############

def _monotone(xs, ys):
    """A monotone cubic through (xs, ys): smooth, never overshooting the table."""
    n = len(xs)
    d = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(n - 1)]
    m = [d[0]] + [0.0 if d[i - 1] * d[i] <= 0 else (d[i - 1] + d[i]) / 2 for i in range(1, n - 1)] + [d[-1]]
    for i in range(n - 1):
        if d[i] == 0:
            m[i] = m[i + 1] = 0.0
        else:
            a, b = m[i] / d[i], m[i + 1] / d[i]
            s = a * a + b * b
            if s > 9:
                t = 3 / math.sqrt(s)
                m[i], m[i + 1] = t * a * d[i], t * b * d[i]

    def at(x):
        x = min(max(x, xs[0]), xs[-1])
        i = max(0, min(n - 2, next((k for k in range(n - 1) if x <= xs[k + 1]), n - 2)))
        h = xs[i + 1] - xs[i]
        t = (x - xs[i]) / h
        h00, h10, h01, h11 = 2 * t ** 3 - 3 * t * t + 1, t ** 3 - 2 * t * t + t, -2 * t ** 3 + 3 * t * t, t ** 3 - t * t
        return h00 * ys[i] + h10 * h * m[i] + h01 * ys[i + 1] + h11 * h * m[i + 1]
    return at

_ZS = [r[0] for r in M.CANOPY]
_W, _SILL, _CROWN = (_monotone(_ZS, [r[k] for r in M.CANOPY]) for k in (1, 2, 3))


def cp(z, angle, grow=0.0):
    """M.canopy_point on the smooth bubble: angle 0 the starboard sill, pi/2 the crown, pi port."""
    w, sill, crown = _W(z), _SILL(z), _CROWN(z)
    return Vector((-(w + grow) * math.cos(angle), sill + (crown - sill + grow) * math.sin(angle), z))


def normal_at(z, angle):
    e = 1e-3
    dz = cp(z + e, angle) - cp(z - e, angle)
    da = cp(z, angle + e) - cp(z, angle - e)
    n = da.cross(dz).normalized()
    centre = Vector((0, _SILL(z), z))
    return n if n.dot(cp(z, angle) - centre) > 0 else -n


def upright(bm):
    """create_cone builds along +z; the kit's along() turns shapes built along +y."""
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(-PI / 2, 3, 'X'))
    return bm


def finish(bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def glass():
    """The bubble as one smooth thin sheet, 24 points across a ring every 0.4 m; its edges are
    tucked under the sill rails and the end caps. One sheet: two would double the tint."""
    bm = bmesh.new()
    rings = max(2, round((M.GLASS_FORE - M.GLASS_AFT) / RING))

    def grid(nz, na, grow):
        zs = [M.GLASS_AFT + (M.GLASS_FORE - M.GLASS_AFT) * i / nz for i in range(nz + 1)]
        g = [[bm.verts.new(cp(z, PI * j / na, grow)) for j in range(na + 1)] for z in zs]
        for i in range(nz):
            for j in range(na):
                bm.faces.new((g[i][j], g[i][j + 1], g[i + 1][j + 1], g[i + 1][j]))
        return g

    grid(rings, ACROSS, 0.0)
    bm.normal_update()
    for f in bm.faces:
        if f.normal.dot(f.calc_center_median() - Vector((0, _SILL(f.calc_center_median().z), f.calc_center_median().z))) < 0:
            f.normal_flip()
    return bm


###############
# Frames: a section swept along a path on the glass
###############

def sweep(path, normals, profile):
    """A closed bar: profile [(s across, h out)] carried along path, h along the glass's normal."""
    bm = bmesh.new()
    rings = []
    n = len(path)
    for i, (p, nrm) in enumerate(zip(path, normals)):
        t = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
        side = t.cross(nrm).normalized()
        out = side.cross(t).normalized()
        if out.dot(nrm) < 0:
            out = -out
        rings.append([bm.verts.new(p + side * s + out * h) for s, h in profile])
    k = len(profile)
    for a, b in zip(rings, rings[1:]):
        for j in range(k):
            bm.faces.new((a[j], a[(j + 1) % k], b[(j + 1) % k], b[j]))
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    return finish(bm)


def bar(width, height):
    """A cast frame's section: sunk 1.2 cm, short walls, broad rounded shoulders, a low crown;
    shaded smooth across the shoulders it reads as a rounded casting, not a folded strip."""
    w = width / 2
    return [(-w, -0.012), (-w, height * 0.45), (-w * 0.62, height * 0.94), (w * 0.62, height * 0.94),
            (w, height * 0.45), (w, -0.012)]


def seal(width):
    """The dark rubber seal under a frame: 1 cm proud of the frame each side, 3 mm off the glass."""
    w = width / 2 + 0.01
    return [(-w, 0.003), (w, 0.003), (0.0, -0.02)]


def bead(height):
    return [(-0.011, height * 0.94 - 0.004), (0.011, height * 0.94 - 0.004), (0.0, height * 0.94 + 0.005)]


def frame(stand, samples, width, height=0.04, crest=True):
    """samples: [(z, angle)] along the frame. Seal, slate bar and (crest) the light bead."""
    path = [cp(z, a, 0.0) for z, a in samples]
    nrm = [normal_at(z, a) for z, a in samples]
    stand.add('canopy', 'seal', sweep(path, nrm, seal(width)))
    stand.add('canopy', 'slate', sweep(path, nrm, bar(width, height)), FRAME_SMOOTH)
    if crest:
        stand.add('canopy', 'blue_light', sweep(path, nrm, bead(height)))


def along_z(angle, z0, z1, n):
    return [(z0 + (z1 - z0) * i / n, angle) for i in range(n + 1)]


def across(zf, n, a0=0.0, a1=PI):
    return [(zf(a0 + (a1 - a0) * i / n), a0 + (a1 - a0) * i / n) for i in range(n + 1)]


def boss(z, angle, r, top):
    """A low round cast boss where a rail crosses a hoop: 16 sides, rising 3 cm over the casting
    whose crest is top above the glass, a 3 cm bolt head in its middle. (slate pad, rib bolt)"""
    n = normal_at(z, angle)
    bm = bmesh.new()
    depth = top + 0.03 + 0.012
    bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=r, radius2=r * 0.9, depth=depth)
    upright(bm)
    kit.move(bm, 0, depth / 2 - 0.012, 0)
    shipkit.along(bm, n)
    kit.move(bm, *cp(z, angle))
    bolt = bmesh.new()
    bmesh.ops.create_cone(bolt, cap_ends=True, segments=6, radius1=0.015, radius2=0.012, depth=0.02)
    upright(bolt)
    kit.move(bolt, 0, top + 0.03 + 0.006, 0)
    shipkit.along(bolt, n)
    kit.move(bolt, *cp(z, angle))
    return finish(bm), finish(bolt)


def rivet(p, n):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=0.008, radius2=0.0, depth=0.014)
    shipkit.along(upright(bm), n)
    return kit.move(bm, *(p + n * 0.002))


###############
# What is seen through the glass
###############

def prism(p0, p1, r, n=6):
    a, b = Vector(p0), Vector(p1)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r, depth=(b - a).length)
    shipkit.along(upright(bm), b - a)
    return finish(kit.move(bm, *((a + b) / 2)))


def block(w, h, d, at, bevel=0.0, tilt=0.0):
    bm = kit.box(w, h, d, bevel=bevel)
    if tilt:
        kit.turn(bm, 'x', tilt)
    return kit.move(bm, *at)


def seat(stand, x, y, z, head, rich):
    """A seat facing +z: pedestal, seat pan and cushion, a back shell with two uprights and a top
    bow in grey, five leather rolls leaning back and a head roll set into it, two straps lying on
    the cushion, a control arm each side (twin grips on the front seats)."""
    lean = -0.184                                            # the back's z per metre up
    stand.add('canopy', 'floor', block(0.28, 0.42, 0.34, (x, y + 0.2, z - 0.1)))
    stand.add('canopy', 'plant', block(0.52, 0.05, 0.58, (x, y + 0.385, z)))
    stand.add('canopy', 'leather', block(0.47, 0.13, 0.55, (x, y + 0.46, z), 0.02 if rich else 0.0))
    rolls = [prism((x - 0.22, y + 0.58 + j * 0.125, z - 0.255 - j * 0.023),
                   (x + 0.22, y + 0.58 + j * 0.125, z - 0.255 - j * 0.023), 0.073, 6 if rich else 5) for j in range(5)]
    rolls.append(prism((x - 0.15, y + head, z - 0.39), (x + 0.15, y + head, z - 0.39), 0.071, 6))
    stand.add('canopy', 'leather', kit.join(*rolls), 65.0)
    top = head + 0.09
    back_z = lambda h: z - 0.33 + lean * (h - 0.58)
    shell = block(0.5, top - 0.5, 0.035, (x, y + (top + 0.5) / 2, back_z((top + 0.5) / 2)), 0.0, -10.4)
    posts = [prism((x + sd * 0.26, y + 0.40, back_z(0.40) + 0.02), (x + sd * 0.26, y + top, back_z(top) + 0.02), 0.028, 4)
             for sd in (-1, 1)]
    posts.append(prism((x - 0.28, y + top, back_z(top) + 0.02), (x + 0.28, y + top, back_z(top) + 0.02), 0.028, 4))
    stand.add('canopy', 'plant', kit.join(shell, *posts))
    straps = [block(0.05, 0.014, 0.44, (x + sd * 0.1, y + 0.529, z - 0.03)) for sd in (-1, 1)]
    stand.add('canopy', 'harness', kit.join(*straps))
    grips = []
    for sd in (-1, 1):
        px = x + sd * 0.30
        grips.append(prism((px, y + 0.5, z + 0.05), (px, y + 0.69, z + 0.28), 0.025, 3))
        for o in ((-0.04, 0.04) if rich else (0.0,)):
            grips.append(prism((px + o, y + 0.68, z + 0.28), (px + o, y + 0.88, z + 0.40), 0.018, 3))
    stand.add('canopy', 'chrome', kit.join(*grips))


def tub(stand):
    """The cockpit's floor and its dark side walls up to the sill, just inside the glass."""
    zs = [M.GLASS_AFT + 0.05 + (M.GLASS_FORE - 0.15 - M.GLASS_AFT) * i / 4 for i in range(5)]
    floor_y = M.COCKPIT - 0.04
    path = [Vector((0, floor_y, z)) for z in zs]
    bm = bmesh.new()
    rings = []
    for z in zs:
        w = _W(z) - 0.06
        rings.append([bm.verts.new(v) for v in ((-w, floor_y - 0.0, z), (w, floor_y, z), (w, floor_y + 0.03, z), (-w, floor_y + 0.03, z))])
    for a, b in zip(rings, rings[1:]):
        for j in range(4):
            bm.faces.new((a[j], a[(j + 1) % 4], b[(j + 1) % 4], b[j]))
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    stand.add('canopy', 'floor', finish(bm))
    for z, k in ((zs[0], 1), (zs[-1], -1)):                  # the tub's end bulkheads, floor to sill
        w = _W(z) - 0.05
        stand.add('canopy', 'dark', block(2 * w, _SILL(z) - 0.01 - floor_y, 0.03, (0, (_SILL(z) - 0.01 + floor_y) / 2, z + k * 0.015)))
    for side in (-1, 1):
        bm = bmesh.new()
        rings = []
        for z in zs:
            w = _W(z) - 0.04
            top = _SILL(z) - 0.01
            rings.append([bm.verts.new(v) for v in ((side * (w - 0.03), floor_y, z), (side * w, floor_y, z),
                                                    (side * w, top, z), (side * (w - 0.03), top, z))])
        for a, b in zip(rings, rings[1:]):
            for j in range(4):
                bm.faces.new((a[j], a[(j + 1) % 4], b[(j + 1) % 4], b[j]))
        bm.faces.new(rings[0])
        bm.faces.new(list(reversed(rings[-1])))
        stand.add('canopy', 'dark', finish(bm))


def consoles(stand):
    """The console between the front seats: a grey body, a bevelled top, two rows of three tall
    gauge cylinders and the two throttle levers; four dark side consoles each with three lamp
    strips along its top; the three crown lamps."""
    z0, z1 = M.CONSOLE['z']
    cz = (z0 + z1) / 2
    c = M.COCKPIT
    stand.add('canopy', 'floor', block(0.57, 0.66, 0.86, (0, c + 0.31, cz)))
    stand.add('canopy', 'plant', block(0.62, 0.05, 0.9, (0, c + 0.655, cz), 0.015))
    gauges = [prism((gx, c + 0.67, gz), (gx, c + 0.67 + gh, gz), 0.045, 12)
              for gz, gh in ((cz + 0.08, 0.17), (cz + 0.3, 0.24)) for gx in (-0.17, 0.0, 0.17)]
    stand.add('canopy', 'rib', kit.join(*gauges), 40.0)
    levers = []
    for sd in (-1, 1):
        levers.append(prism((sd * 0.07, c + 0.66, cz - 0.2), (sd * 0.07, c + 0.92, cz - 0.3), 0.02, 5))
        levers.append(prism((sd * 0.07 - 0.03, c + 0.92, cz - 0.3), (sd * 0.07 + 0.03, c + 0.92, cz - 0.3), 0.03, 5))
    stand.add('canopy', 'chrome', kit.join(*levers), 75.0)
    lamps = []
    for x in M.SIDE_CONSOLES:
        z = 9.13 + 0.31 * abs(x)
        stand.add('canopy', 'dark', block(0.39, 0.64, 0.28, (x, c + 0.30, z)))
        for d in (-0.12, 0.0, 0.12):
            lamps.append(block(0.06, 0.02, 0.24, (x + d, c + 0.62 + 0.004, z)))
    for z in M.CROWN_LAMPS:
        lamps.append(block(0.16, 0.04, 0.22, (0, _CROWN(z) - 0.10, z)))
    stand.add('canopy', 'lamp', kit.join(*lamps))


def end_cap(z, toward):
    """A slate plate closing the bubble's end: the arch grown 3 cm, down to just under the sill."""
    pts = [cp(z, PI * i / 8, 0.03) for i in range(9)]
    pts = [pts[0] - Vector((0, 0.06, 0))] + pts + [pts[-1] - Vector((0, 0.06, 0))]
    bm = bmesh.new()
    a = [bm.verts.new(p + Vector((0, 0, toward * 0.02))) for p in pts]
    b = [bm.verts.new(p - Vector((0, 0, toward * 0.05))) for p in pts]
    for i in range(len(pts) - 1):
        bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    bm.faces.new((a[-1], a[0], b[0], b[-1]))
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    return finish(bm)


###############
# The whole
###############

def build(stand):
    F = M.FRAMES
    stand.add('canopy', 'glass', glass())
    aft, fore = M.GLASS_AFT, M.GLASS_FORE
    crown_hoop = M.hoop_z(PI / 2)
    frame(stand, along_z(PI / 2, aft, crown_hoop, 4), F['spine'], 0.045)
    for a in (0.03, PI - 0.03):
        frame(stand, along_z(a, aft, fore, 5), F['sill'], 0.04, crest=False)
    for a in (M.RAIL, PI - M.RAIL):
        frame(stand, along_z(a, aft, M.hoop_z(a), 5), F['rail'], 0.045)
    frame(stand, across(lambda a: aft + 0.02, 8), F['aft'], 0.045, crest=False)
    frame(stand, across(lambda a: M.JUNCTION, 11), F['junction'], 0.05)
    frame(stand, across(M.hoop_z, 20), F['hoop'], M.HOOP['deep'], crest=False)
    frame(stand, across(lambda a: fore - 0.04, 8, 0.0, PI), F['fore'], 0.035, crest=False)
    pads, bolts = [], []
    for a in (M.RAIL, PI - M.RAIL):
        for z, r, top in ((M.JUNCTION, 0.13, 0.05), (M.hoop_z(a), 0.13, M.HOOP['deep'])):
            p, b = boss(z, a, r, top)
            pads.append(p)
            bolts.append(b)
    for a in (0.07, PI - 0.07):                              # the hoop's round pivot boss at each foot
        p, b = boss(M.hoop_z(a), a, 0.14, M.HOOP['deep'])
        pads.append(p)
        bolts.append(b)
    stand.add('canopy', 'slate', kit.join(*pads))
    heads = list(bolts)
    for i in range(3, 18):                                   # along the front hoop's aft edge, about every 0.3 m
        a = PI * i / 20
        z = M.hoop_z(a) - F['hoop'] * 0.38
        n = normal_at(z, a)
        heads.append(rivet(cp(z, a) + n * (M.HOOP['deep'] * 0.5), n))
    for side in (0.03, PI - 0.03):                           # along the forward sills
        for k in range(3):
            z = 9.45 + 0.25 * k
            n = normal_at(z, side)
            p = cp(z, side) + n * 0.035
            heads.append(rivet(p + (cp(z, side + 0.04) - cp(z, side)).normalized() * 0.07, n))
    stand.add('canopy', 'rib', kit.join(*heads))
    stand.add('canopy', 'slate', end_cap(aft, -1))
    stand.add('canopy', 'slate', end_cap(fore, 1))
    tub(stand)
    for key in ('pilot', 'copilot', 'centre'):
        x, y, z = M.SEATS[key]
        if key == 'centre':
            stand.add('canopy', 'floor', block(0.6, 0.3, 0.7, (x, M.COCKPIT + 0.13, z)))
        seat(stand, x, y, z, 1.27 if key == 'centre' else 1.35, key != 'centre')
    for x, y, z in M.SEATS['rear']:
        seat(stand, x, y, z, 1.35, False)
    consoles(stand)
