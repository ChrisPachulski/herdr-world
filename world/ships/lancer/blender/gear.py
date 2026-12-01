# The Lancer's landing gear as Blender builds it: the tricycle legs (a short nose leg on twin wheels
# with its taxi lamp, a main leg under each wing root on one wheel outboard of its strut), the four
# gear doors hanging open as they stand on the berth, and the three wells above them, each a closed
# pale tub full of shallow structure. Port side built and mirrored for starboard.
#
# Frame: the contract's (measures.py): metres, +z the nose, +y up, the deck at y 0, +x port.
# Nodes: body (the wells), gear_nose, gear_l, gear_r, door_nose_l, door_nose_r, door_main_l,
# door_main_r; each piece is built where it stands and added to its node (the pivots are measures').
#
# For the page:
# - the wheels stand where today's do: nose pair at x -0.17 / +0.17, z 5.00, r 0.30; main wheels
#   at x +-1.62, z -3.40, r 0.42; tyres touch the deck and never pass under it (sizes.json's below 0).
# - the taxi lamp's lens faces +z at M.TAXI_LAMP (0, 0.95, 5.12), paint lamp_white.
# - no livery faces: the doors' outer faces (hull) are left plain for stencils if wanted; the port
#   main door's outer face hangs from its hinge with its middle about (0.68, 1.02, -3.40), facing -x
#   (inboard), 1.7 by 0.6; shut, every door follows the skin it closes (under() below).
# - lamps in lamp_white: the taxi lamp (above) and a landing lamp on each main leg's outboard front
#   at (+-1.48, 1.22, -3.27) facing +z.
import math

import bmesh
from mathutils import Matrix, Vector

import kit
import shipkit
import measures as M

TYRE_SIDES = 28                               # round things are round
STRUT_SIDES = 16
HUB_SIDES = 24
PIPE_SIDES = 6


def cyl(r, h, at=(0, 0, 0), axis='y', sides=8, chamfer=0.0):
    """A cylinder of few faces: flat ends, or one chamfer ring each end when chamfer is given."""
    if chamfer:
        c = min(chamfer, r * 0.4, h * 0.4)
        bm = kit.lathe([(0, -h / 2), (r - c, -h / 2), (r, -h / 2 + c), (r, h / 2 - c), (r - c, h / 2), (0, h / 2)], sides)
    else:
        bm = kit.lathe([(0, -h / 2), (r, -h / 2), (r, h / 2), (0, h / 2)], sides)
    if axis == 'x':
        kit.turn(bm, 'z', -90)
    elif axis == 'z':
        kit.turn(bm, 'x', 90)
    return kit.move(bm, *at)


def stud(r, top, depth, at, sides=5):
    """A flush head or a sunk hole's floor on a face along +y: a flat top and a point buried depth below (2 * sides triangles)."""
    bm = kit.lathe([(0, -depth), (r, top), (0, top)], sides)
    return kit.move(bm, *at)


def beam(p0, p1, r, sides=8):
    """A rod from p0 to p1, flat ends: 4 * sides triangles."""
    a, b = Vector(p0), Vector(p1)
    bm = cyl(r, (b - a).length, sides=sides)
    shipkit.along(bm, b - a)
    return kit.move(bm, *((a + b) / 2))


def bar(p0, p1, r):
    """A square bar from p0 to p1: 12 triangles."""
    a, b = Vector(p0), Vector(p1)
    bm = kit.box(2 * r, (b - a).length, 2 * r, bevel=0.0)
    shipkit.along(bm, b - a)
    return kit.move(bm, *((a + b) / 2))


def lug(at, axis, r, length):
    """A clevis pin: a short cylinder across a joint, along axis ('x' or 'z')."""
    return cyl(r, length, at=at, axis=axis, sides=6)


def rotated(bm, axis, degrees, about):
    bmesh.ops.rotate(bm, verts=bm.verts, cent=about, matrix=Matrix.Rotation(math.radians(degrees), 3, Vector(axis).normalized()))
    return bm


def solid_sheet(point, nu, nv, thick, lift=(0, 1, 0)):
    """A closed slab over point(i, j) on an nu by nv grid, thick along lift: a door's skin."""
    bm = bmesh.new()
    off = Vector(lift) * thick
    lo = [[bm.verts.new(point(i / nu, j / nv)) for j in range(nv + 1)] for i in range(nu + 1)]
    hi = [[bm.verts.new(Vector(point(i / nu, j / nv)) + off) for j in range(nv + 1)] for i in range(nu + 1)]
    for i in range(nu):
        for j in range(nv):
            bm.faces.new((lo[i][j], lo[i][j + 1], lo[i + 1][j + 1], lo[i + 1][j]))
            bm.faces.new((hi[i][j], hi[i + 1][j], hi[i + 1][j + 1], hi[i][j + 1]))
    for i in range(nu):
        bm.faces.new((lo[i][0], lo[i + 1][0], hi[i + 1][0], hi[i][0]))
        bm.faces.new((lo[i][nv], hi[i][nv], hi[i + 1][nv], lo[i + 1][nv]))
    for j in range(nv):
        bm.faces.new((lo[0][j], hi[0][j], hi[0][j + 1], lo[0][j + 1]))
        bm.faces.new((lo[nu][j], lo[nu][j + 1], hi[nu][j + 1], hi[nu][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def under(z, x):
    """The skin's underside at (z, x) on the port side: the belly to x 0.88, the wing root's
    underside beyond it, blended over 0.88..0.98 (the fillet where the wing meets the body)."""
    W = M.WING
    def wing(xx):
        u = (xx - W['root']) / (W['tip'] - W['root'])
        le = W['rootLE'] + (W['tipLE'] - W['rootLE']) * u
        te = W['rootTE'] + (W['tipTE'] - W['rootTE']) * u
        return M.wing_at(u, min(max((z - le) / (te - le), 0.0), 1.0), -1)[1]
    if x <= 0.88:
        return M.belly_at(z, x)
    if x >= 0.98:
        return wing(x)
    t = (x - 0.88) / 0.10
    t = t * t * (3 - 2 * t)
    return M.belly_at(z, 0.88) * (1 - t) + wing(0.98) * t


# ---------------------------------------------------------------------------------------------
# Wheels

def tyre(R, w, grooves):
    """A tyre round the y axis: bead, sidewall out to a rounded shoulder, flat ribs on the tread cut
    by grooves narrow V rings 7 mm deep that shade. closed: a ring's section."""
    ri, hw = R * 0.56, w / 2
    g, gw = 0.007, 0.006                                    # groove depth, half width
    span = hw * 0.62
    tread = []
    if not grooves:
        tread = [(R, 0.0)]
    for k in range(grooves):
        y = -span * 0.8 + 1.6 * span * k / (grooves - 1) if grooves > 1 else 0.0
        tread += [(R, y - gw), (R - g, y), (R, y + gw)]
    return kit.lathe([(ri, -hw * 0.86), (R - 0.02, -hw * 0.94)] + tread +
                     [(R - 0.02, hw * 0.94), (ri, hw * 0.86)], TYRE_SIDES, closed=True)


def wheel(centre, R, w, outboard, grooves, holes, bolts=5, sides=HUB_SIDES):
    """A wheel on an axle along x at centre: {paint: [bmesh]}. outboard is +1 or -1 (the face shown)."""
    ri, hw = R * 0.56, w / 2
    rim, dish = ri + 0.012, hw * 0.35
    hub = kit.lathe([(0, -hw * 0.80), (ri + 0.014, -hw * 0.92), (ri + 0.014, hw * 0.92),
                     (ri * 0.80, hw * 0.62), (0, dish)], sides)            # dished outboard to a rim lip; the back, behind the brake, flat
    parts = {'tyre': [tyre(R, w, grooves)], 'gear': [hub], 'metal': [], 'dark': []}
    parts['metal'].append(cyl(ri * 0.24, dish * 2 + 0.03, sides=10))
    face = dish + 0.0015
    for k in range(bolts):
        a = math.tau * k / bolts
        parts['metal'].append(stud(0.010, 0.006, 0.01, sides=4, at=(ri * 0.36 * math.sin(a), face, ri * 0.36 * math.cos(a))))
    for k in range(holes):
        a = math.tau * (k + 0.5) / holes
        r = ri * 0.58
        t = dish + (hw * 0.62 - dish) * (r / (ri * 0.80)) + 0.0005   # on the dished cone
        parts['dark'].append(stud(ri * 0.10, 0.001, 0.01, (r * math.sin(a), t, r * math.cos(a)), sides=6))
    out = {}
    for paint, bms in parts.items():
        for bm in bms:
            kit.turn(bm, 'z', -90 * outboard)               # the y axis onto outboard x
            kit.move(bm, *centre)
            out.setdefault(paint, []).append(bm)
    return out


# ---------------------------------------------------------------------------------------------
# Legs

def nose_leg():
    px, py, pz = M.GEAR_NOSE['pivot']
    R, ay = M.GEAR_NOSE['r'], M.GEAR_NOSE['r']
    p = {'gear': [], 'bright': [], 'metal': [], 'dark': [], 'lamp_white': []}
    r = 0.075
    p['gear'].append(cyl(r, py - 0.78, at=(px, (py + 0.78) / 2, pz), sides=STRUT_SIDES))
    p['gear'].append(cyl(r * 1.35, 0.06, at=(px, 0.81, pz), sides=12))           # the gland nut
    p['gear'].append(cyl(r * 1.45, 0.09, at=(px, 1.08, pz), sides=12))           # the steering collar
    p['gear'].append(cyl(0.05, 0.30, at=(px, py - 0.04, pz), axis='x', sides=8))         # the trunnion across the pivot
    p['bright'].append(cyl(0.05, 0.80 - 0.33, at=(px, (0.80 + 0.33) / 2, pz), sides=STRUT_SIDES))
    # the axle housing and the forged fork over the twin wheels
    p['gear'].append(cyl(0.055, 0.17, at=(px, ay, pz), axis='x', sides=12))
    fork = kit.extrude([(-0.07, ay - 0.05), (0.07, ay - 0.05), (0.06, ay + 0.06), (0.03, ay + 0.12), (-0.03, ay + 0.12), (-0.06, ay + 0.06)], 0.13, bevel=0.0, plane='zy', at=(px, 0, pz))
    p['gear'].append(fork)
    p['metal'].append(cyl(0.024, 0.50, at=(px, ay, pz), axis='x', sides=6))             # the axle
    # the torque links in front
    up, lo = Vector((px, 0.86, pz + r)), Vector((px, ay + 0.12, pz + 0.05))
    knee = (up + lo) / 2 + Vector((0, 0, 0.12))
    for a, b in ((up, knee), (knee, lo)):
        p['gear'].append(bar(a, b, 0.016))
    for c in (up, knee, lo):
        p['metal'].append(lug(c, 'x', 0.018, 0.07))
    # the drag brace and the retraction jack raking up and aft into the well, ending in lugs
    for a, b, rr, paint in (((px + 0.04, 1.00, pz - 0.06), (px + 0.10, 1.66, 4.42), 0.028, 'gear'),
                            ((px - 0.05, 1.20, pz - 0.06), (px - 0.10, 1.66, 4.62), 0.034, 'metal')):
        p[paint].append(beam(a, b, rr, 6))
        p['metal'].append(lug(a, 'x', rr * 1.3, 0.08))
    p['bright'].append(beam((px - 0.10, 1.66, 4.62), (px - 0.075, 1.43, 4.76), 0.018, 6))                        # the jack's rod
    # the brake line clipped down the sleeve
    p['dark'].append(kit.tube([(0.07, 1.35, pz - 0.035), (0.08, 1.05, pz - 0.04), (0.075, 0.70, pz - 0.05), (0.09, 0.45, pz - 0.05)], 0.006, segments=PIPE_SIDES, steps=1))
    # the taxi lamp on its bracket, facing ahead
    lx, ly, lz = M.TAXI_LAMP
    p['gear'].append(kit.box(0.05, 0.04, lz - pz - 0.02, at=(lx, ly, (pz + lz) / 2 - 0.02), bevel=0.0))
    housing = kit.lathe([(0, -0.035), (0.050, -0.035), (0.056, 0.042), (0.042, 0.042), (0, 0.032)], 10)
    kit.turn(housing, 'x', 90)
    p['metal'].append(kit.move(housing, lx, ly, lz + 0.005))       # the housing, its rim proud of the lens
    lens = kit.lathe([(0, 0.0), (0.040, 0.0), (0, 0.008)], 12)
    kit.turn(lens, 'x', 90)
    p['lamp_white'].append(kit.move(lens, lx, ly, lz + 0.036))
    for x in M.GEAR_NOSE['wheels']:
        for paint, bms in wheel((x, ay, pz), R, M.GEAR_NOSE['w'], 1 if x > 0 else -1, 0, 0, bolts=0, sides=20).items():
            p[paint] = p.get(paint, []) + bms
    return p


def main_leg():
    """The port main leg: {paint: [bmesh]}."""
    px, py, pz = M.GEAR_MAIN['pivot']
    wx, wz = M.GEAR_MAIN['wheel']
    R = M.GEAR_MAIN['r']
    ay = R
    r = 0.095
    p = {'gear': [], 'bright': [], 'metal': [], 'dark': []}
    p['gear'].append(cyl(r, py - 0.95, at=(px, (py + 0.95) / 2, pz), sides=STRUT_SIDES))
    p['gear'].append(cyl(r * 1.35, 0.10, at=(px, 1.30, pz), sides=12))           # the brace collar
    p['gear'].append(cyl(0.06, 0.34, at=(px, py - 0.05, pz), axis='z', sides=8))          # the trunnion, fore and aft
    p['bright'].append(cyl(0.065, 0.97 - (ay + 0.08), at=(px, (0.97 + ay + 0.08) / 2, pz), sides=STRUT_SIDES))
    # the axle knuckle and the stub axle out to the wheel
    p['gear'].append(kit.extrude([(-0.11, ay - 0.06), (0.11, ay - 0.06), (0.09, ay + 0.10), (-0.09, ay + 0.10)], 0.16, bevel=0.0, plane='zy', at=(px, 0, pz)))
    p['gear'].append(cyl(0.07, wx - px + 0.02, at=((px + wx) / 2 - 0.03, ay, pz), axis='x', sides=12))
    # the brake pack inboard of the hub: a disc stack and a calliper
    bx = wx - M.GEAR_MAIN['w'] / 2 - 0.02
    for k in range(1):
        p['metal'].append(cyl(0.20 - 0.012 * k, 0.05, at=(bx + 0.02 * k, ay, pz), axis='x', sides=20))
    p['dark'].append(kit.box(0.08, 0.10, 0.12, at=(bx + 0.02, ay + 0.17, pz - 0.05), bevel=0.0))
    p['metal'].append(cyl(0.02, 0.07, at=(bx + 0.02, ay + 0.21, pz - 0.05), axis='x', sides=6))
    # the torque links behind
    up, lo = Vector((px, 1.02, pz - r)), Vector((px, ay + 0.10, pz - 0.10))
    knee = (up + lo) / 2 + Vector((0, 0, -0.15))
    for a, b in ((up, knee), (knee, lo)):
        p['gear'].append(bar(a, b, 0.024))
    for c in (up, knee, lo):
        p['metal'].append(lug(c, 'x', 0.028, 0.08))
    # the drag brace forward into the well, the side stay inboard, the retraction jack
    brace = ((px, 1.32, pz + 0.10), (1.10, 1.80, -2.66))
    stay_knee = (1.02, 1.46, -3.52)
    for a, b, rr, ax, paint in ((brace[0], brace[1], 0.04, 'x', 'gear'),
                                ((px - 0.11, 1.30, pz - 0.02), stay_knee, 0.032, 'z', 'gear'),
                                (stay_knee, (0.76, 1.80, -3.62), 0.032, 'z', 'gear'),
                                ((px - 0.10, 1.55, pz + 0.06), (0.86, 1.80, -3.00), 0.045, 'z', 'metal')):
        p[paint].append(beam(a, b, rr, 6))
        p['metal'].append(lug(a, ax, rr * 1.3, 0.10))
    p['bright'].append(beam((px - 0.10, 1.55, pz + 0.06), (1.09, 1.66, -3.25), 0.022, 6))
    # the brake hose clipped down the leg's outboard face, then in to the calliper
    hose = [(px + 0.105, 1.62, pz - 0.03), (px + 0.105, 1.20, pz - 0.03), (px + 0.075, 0.80, pz - 0.03), (bx + 0.02, ay + 0.26, pz - 0.06)]
    p['dark'].append(kit.tube(hose, 0.009, segments=PIPE_SIDES, steps=1))
    for y in (1.45, 1.12):                                  # the clips holding it to the sleeve
        p['metal'].append(kit.box(0.03, 0.022, 0.04, at=(px + 0.098, y, pz - 0.03), bevel=0.0))
    # the landing lamp on a bracket on the leg's outboard front, facing ahead
    lx, ly, lz = px + 0.12, 1.22, pz + 0.10
    p['gear'].append(kit.box(0.05, 0.05, 0.10, at=(px + 0.08, ly, pz + 0.06), bevel=0.0))
    p['dark'].append(kit.lathe([(0, -0.045), (0.050, -0.045), (0.056, 0.035), (0.042, 0.035), (0, 0.022)], 10))
    kit.turn(p['dark'][-1], 'x', 90)
    kit.move(p['dark'][-1], lx, ly, lz)
    lens = kit.lathe([(0, 0.0), (0.040, 0.0), (0, 0.008)], 12)                 # the lens, domed a little
    kit.turn(lens, 'x', 90)
    p['lamp_white'] = [kit.move(lens, lx, ly, lz + 0.030)]
    for paint, bms in wheel((wx, ay, wz), R, M.GEAR_MAIN['w'], 1, 2, 8).items():
        p[paint] = p.get(paint, []) + bms
    return p


# ---------------------------------------------------------------------------------------------
# Doors (built shut, then turned open about the hinge line)

def stiffened(point, nu, nv, ribs, holes, h=0.045):
    """The inner face's pressed stiffener on a door whose shut skin is point(u, v) (u across from the
    hinge, v along): a deep perimeter frame and ribs across it, following the skin's curve, and a
    lightening hole sunk in each bay. {paint: [bmesh]}."""
    t = 0.012
    def at(u, v, up=0.0):
        return Vector(point(u, v)) + Vector((0, t + up, 0))
    out = {'well': [], 'dark': []}
    for v0, v1 in ((0.0, 0.035), (0.965, 1.0)):              # the end frames, curved with the skin
        out['well'].append(solid_sheet(lambda a, b: at(a, v0 + (v1 - v0) * b, -0.004), min(nu, 3), 1, h))
    for u0, u1 in ((0.0, 0.07), (0.93, 1.0)):               # the side frames along the edges
        out['well'].append(solid_sheet(lambda a, b: at(u0 + (u1 - u0) * a, b, -0.004), 1, 1, h))
    for k in range(ribs):
        v = (k + 1) / (ribs + 1)
        out['well'].append(solid_sheet(lambda a, b: at(0.07 + 0.86 * a, v - 0.011 + 0.022 * b, -0.004), min(nu, 3), 1, h * 0.8))
    if holes:
        for k in range(ribs + 1):                           # a lightening hole's dark floor in each bay
            v = (k + 0.5) / (ribs + 1)
            hole = kit.lathe([(0, -0.006), (holes, 0.001), (0, 0.001)], 6)
            out['dark'].append(kit.move(hole, *at(0.5, v, 0.0)))
    return out


def door(point, hinge0, hinge1, open_deg, nu, nv, ribs, holes, arms_at, ring=False):
    """A door: skin (hull), seam edge, stiffener (well), goose-neck arms (metal), link rod. Built shut
    over point(u, v), then turned open_deg about the hinge line. {paint: [bmesh]}."""
    t = 0.012
    p = {'hull': [solid_sheet(point, nu, nv, t)], 'seam': [], 'well': [], 'metal': [], 'dark': []}
    for paint, bms in stiffened(point, nu, nv, ribs, holes).items():
        p[paint] += bms
    h0, h1 = Vector(hinge0), Vector(hinge1)
    up = Vector((0, 1, 0))
    for v in arms_at:
        root = h0 + (h1 - h0) * v + up * 0.07
        foot = Vector(point(0.45, v)) + up * (t + 0.01)
        mid = Vector(point(0.12, v)) + up * 0.10
        p['metal'].append(kit.tube([root, mid, foot], 0.014, segments=6, steps=1))
        p['metal'].append(cyl(0.022, 0.06, at=tuple(root), axis='z', sides=6))
    mid = Vector(point(0.5, 0.5)) + up * (t + 0.02)
    end = h0 + (h1 - h0) * 0.5 + up * 0.12 + (Vector(point(0.25, 0.5)) - h0 - (h1 - h0) * 0.5) * 0.4
    p['metal'].append(beam(mid, end, 0.012, 6))
    if ring:
        a = Vector(point(0.75, 0.5)) - up * 0.004
        tor = kit.lathe([(0.03, -0.006), (0.036, 0.004), (0.024, 0.004)], 8, closed=True)
        kit.turn(tor, 'z', 90)
        p['metal'].append(kit.move(tor, *a))
    for bm in [b for bms in p.values() for b in bms]:
        rotated(bm, h1 - h0, open_deg, (h0 + h1) / 2)
    return p


def nose_door():
    (hx, hy0, hz0), (_, hy1, hz1) = M.DOOR_NOSE_HINGE
    z0, z1 = M.WELL_NOSE['z0'] + 0.01, M.WELL_NOSE['z1'] - 0.01
    def point(u, v):
        x, z = hx - 0.27 * u, z0 + (z1 - z0) * v
        return (x, M.belly_at(z, x) - 0.002, z)
    return door(point, M.DOOR_NOSE_HINGE[0], M.DOOR_NOSE_HINGE[1], M.DOOR_NOSE_OPEN, 2, 1, 2, 0, (0.22, 0.78))


def main_door():
    """Shut, the port main door is a curved piece of the skin: the belly's section from the hinge out
    to x 0.88, the fillet up to the wing root's underside, and that out to x 1.35."""
    h0, h1 = M.DOOR_MAIN_HINGE
    rise = math.tan(math.radians(27.0))
    z0, z1 = M.WELL_MAIN['z0'] + 0.02, M.WELL_MAIN['z1'] - 0.02
    def point(u, v):
        z = z0 + (z1 - z0) * v
        hy = h0[1] + (h1[1] - h0[1]) * (z - h0[2]) / (h1[2] - h0[2])
        x = h0[0] + 0.65 * u
        return (x, under(z, x) - M.belly_at(z, h0[0]) + hy - 0.003, z)
    return door(point, h0, h1, -M.DOOR_MAIN_OPEN, 6, 2, 3, 0.07, (0.2, 0.8), ring=True)


# ---------------------------------------------------------------------------------------------
# Wells (node body): closed pale tubs, walls a centimetre outside the opening

def slab_xy(pts, z0, z1):
    return kit.extrude(pts, z1 - z0, bevel=0.0, plane='xy', at=(0, 0, (z0 + z1) / 2))


def nose_well():
    w = M.WELL_NOSE
    X, z0, z1, top = w['x'] + 0.01, w['z0'] - 0.01, w['z1'] + 0.01, w['ceil']
    p = {'well': [], 'metal': [], 'dark': []}
    T = 0.012
    foot = lambda z: M.belly_at(z, X) - 0.008
    for s in (-1, 1):
        p['well'].append(kit.extrude([(z0, foot(z0)), (z1, foot(z1)), (z1, top), (z0, top)], T, bevel=0.0, plane='zy', at=(s * (X + T / 2), 0, 0)))
    for z, d in ((z0, -1), (z1, 1)):
        pts = [(-X - T, M.belly_at(z, X) - 0.008), (0, M.belly_at(z, 0) - 0.008), (X + T, M.belly_at(z, X) - 0.008), (X + T, top), (-X - T, top)]
        p['well'].append(slab_xy(pts, z + (0 if d > 0 else -T), z + (T if d > 0 else 0)))
    p['well'].append(kit.box(2 * X + 2 * T, T, z1 - z0 + 2 * T, at=(0, top + T / 2, (z0 + z1) / 2), bevel=0.0))
    for k in range(4):                                       # frames every 0.3 m across the roof and down the walls
        z = z0 + 0.25 + 0.3 * k
        p['well'].append(kit.box(2 * X, 0.025, 0.02, at=(0, top - 0.0125, z), bevel=0.0))
    for x in (-0.13, 0.12):                                  # pipes along the roof
        p['metal'].append(beam((x, top - 0.045, z0 + 0.02), (x, top - 0.045, z1 - 0.02), 0.011, PIPE_SIDES))
    p['metal'].append(kit.box(0.10, 0.05, 0.22, at=(0.0, top - 0.04, 4.56), bevel=0.0))                         # the jack's anchor
    p['metal'].append(kit.extrude([(-0.04, 0), (0.04, 0), (0.04, -0.06), (0.0, -0.10), (-0.03, -0.08), (-0.01, -0.06), (-0.01, -0.03), (-0.04, -0.03)], 0.03, bevel=0.0, plane='zy', at=(0.0, top - 0.02, 5.55)))  # the uplock hook
    p['dark'].append(kit.box(0.10, 0.08, 0.12, at=(0.20, top - 0.06, 5.30), bevel=0.0))                           # the junction box
    p['dark'].append(kit.tube([(0.20, top - 0.08, 5.24), (0.24, top - 0.10, 5.00), (0.24, top - 0.08, 4.60), (0.18, top - 0.04, 4.40)], 0.014, segments=PIPE_SIDES, steps=1))
    return p


def main_well():
    """The port main well: {paint: [bmesh]}."""
    w = M.WELL_MAIN
    x0, x1, z0, z1, top = w['x0'] - 0.01, w['x1'] + 0.01, w['z0'] - 0.01, w['z1'] + 0.01, w['ceil']
    T = 0.012
    zm = (z0 + z1) / 2
    foot = lambda x: under(zm, min(x, 1.35)) - 0.01
    p = {'well': [], 'metal': [], 'dark': []}
    p['well'].append(kit.extrude([(z0, foot(x0)), (z1, foot(x0)), (z1, top), (z0, top)], T, bevel=0.0, plane='zy', at=(x0 - T / 2, 0, 0)))
    p['well'].append(kit.extrude([(z0, foot(x1) - 0.02), (z1, foot(x1) - 0.02), (z1, top), (z0, top)], T, bevel=0.0, plane='zy', at=(x1 + T / 2, 0, 0)))
    for z, d in ((z0, -1), (z1, 1)):
        pts = [(xx, under(z, min(xx, 1.35)) - 0.01) for xx in (x0 - T, 0.88, 0.98, x1 + T)] + [(x1 + T, top), (x0 - T, top)]
        p['well'].append(slab_xy(pts, z + (0 if d > 0 else -T), z + (T if d > 0 else 0)))
    p['well'].append(kit.box(x1 - x0 + 2 * T, T, z1 - z0 + 2 * T, at=((x0 + x1) / 2, top + T / 2, (z0 + z1) / 2), bevel=0.0))
    for k in range(6):                                       # frames every 0.3 m
        z = z0 + 0.15 + 0.3 * k
        p['well'].append(kit.box(x1 - x0, 0.025, 0.02, at=((x0 + x1) / 2, top - 0.0125, z), bevel=0.0))
    for k in range(1):                                       # a stringer along the roof
        p['well'].append(kit.box(0.02, 0.03, z1 - z0, at=(x0 + 0.22 + 0.22 * k, top - 0.015, (z0 + z1) / 2), bevel=0.0))
    for x in (0.80, 1.25):                                   # pipes along the roof
        p['metal'].append(beam((x, top - 0.05, z0 + 0.02), (x, top - 0.05, z1 - 0.02), 0.012, PIPE_SIDES))
    p['metal'].append(kit.box(0.14, 0.06, 0.30, at=(0.90, top - 0.045, -3.00), bevel=0.0))                        # the jack's housing
    p['metal'].append(kit.box(0.12, 0.05, 0.12, at=(1.10, top - 0.04, -2.66), bevel=0.0))                         # the drag brace's anchor
    p['metal'].append(kit.box(0.12, 0.05, 0.12, at=(0.78, top - 0.04, -3.62), bevel=0.0))                         # the side stay's anchor
    p['metal'].append(kit.extrude([(-0.04, 0), (0.04, 0), (0.04, -0.07), (0.0, -0.11), (-0.03, -0.09), (-0.01, -0.07), (-0.01, -0.03), (-0.04, -0.03)], 0.03, bevel=0.0, plane='xy', at=(1.12, top - 0.02, -3.95)))  # the uplock hook
    p['dark'].append(kit.box(0.12, 0.08, 0.16, at=(1.05, top - 0.06, -4.05), bevel=0.0))                          # the junction box
    p['dark'].append(kit.tube([(1.05, top - 0.09, -3.97), (1.00, top - 0.10, -3.70), (1.02, top - 0.07, -3.20), (0.95, top - 0.05, -2.70)], 0.016, segments=PIPE_SIDES, steps=1))
    return p


# ---------------------------------------------------------------------------------------------

def mirrored(parts):
    return {paint: [kit.mirror(kit.copy(bm)) for bm in bms] for paint, bms in parts.items()}


def put(stand, node, parts):
    for paint, bms in parts.items():
        for bm in bms:
            stand.add(node, paint, bm)


def build(stand):
    put(stand, 'gear_nose', nose_leg())
    leg = main_leg()
    put(stand, 'gear_r', mirrored(leg))
    put(stand, 'gear_l', leg)
    nd = nose_door()
    put(stand, 'door_nose_r', mirrored(nd))
    put(stand, 'door_nose_l', nd)
    md = main_door()
    put(stand, 'door_main_r', mirrored(md))
    put(stand, 'door_main_l', md)
    put(stand, 'body', nose_well())
    mw = main_well()
    put(stand, 'body', mirrored(mw))
    put(stand, 'body', mw)
