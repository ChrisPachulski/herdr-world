# Slave I's wings part: everything that swings or folds at its sides. The two wing blades (nodes
# wing_port and wing_starboard, each turning about x on M.WING['pivot']), the machinery in each
# round arch (node body, fixed: the hub the blade's pin turns in, the white ribbed piston with its
# glands, bright rod, clevises and pins, the bent strut, the upright brace and the hydraulic lines)
# and the four landing legs (each alone on its node, pivoting at its hip M.LEGS[name]['root']).
# Frame: the ship lies on its back; +y up, deck y = 0, +x port, the broad end toward +z. All
# geometry is built in the ship's coordinates at rest, the port side first and mirrored on x.
#
# For the page:
# - The blade's plain top faces between and beside the louvred bays are left clean for the page's
#   rust-streaked picture: middle (s*8.2, 2.245, 4.5), 4.1 m along x by 2.5 m along z, facing +y,
#   with the two bays (0.7 m wide, centred z 3.88 and 5.12, x s*6.38 to s*10.0) set into it.
# - The blade's tip vent: middle (s*10.5, 1.97, 4.5), 1.66 x 0.36 m, facing s*+x.
# - The piston's head (s*4.85, 3.66, 5.62) and shoe (s*5.56, 1.91, 6.01); the hub's face
#   (s*4.95, 2.60, 4.5), facing s*+x.
# - Each foot's middle M.LEGS[name]['foot']; the pale plate's sole lies 1 cm under the deck, the
#   lid's top at y 0.20; the ankle 0.31 m over the foot's middle.
# - In each well: a pale back plate (radius 1.32, its face at x s*3.94) with six ribs, and eight
#   clamp plates round the ring's mouth at x s*4.93, radius 1.6, sunk 1.5 cm into its inner wall.
import math

import bmesh
from mathutils import Matrix, Vector

import kit
import shipkit
import measures as M


def _v(*a):
    return Vector(a[0]) if len(a) == 1 else Vector(a)


def spin(p0, p1, prof, n=24):
    """A turned solid from p0 to p1: prof is (radius, metres from p0; a negative number, -0.0
    included, counts back from p1), poles added at both ends."""
    a, b = _v(p0), _v(p1)
    length = (b - a).length
    pts = [(0.0, 0.0)] + [(r, d if math.copysign(1.0, d) > 0 else length + d) for r, d in prof] + [(0.0, length)]
    bm = kit.lathe(pts, n)
    shipkit.along(bm, b - a)
    return kit.move(bm, *a)


def bar(p0, p1, w, d, bevel=0.015):
    """A bevelled bar w by d in section from p0 to p1."""
    a, b = _v(p0), _v(p1)
    bm = kit.box(w, (b - a).length, d, bevel=bevel)
    shipkit.along(bm, b - a)
    return kit.move(bm, *((a + b) / 2))


def prism(sections):
    """A solid along x through sections (x, half chord along z, half thickness along y, chamfer, y
    middle, z middle): an eight-sided chamfered section, capped at both ends."""
    import bmesh
    bm = bmesh.new()
    rings = []
    for x, c, t, k, y, z in sections:
        pts = [(c, t - k), (c - k, t), (-c + k, t), (-c, t - k), (-c, -t + k), (-c + k, -t), (c - k, -t), (c, -t + k)]
        rings.append([bm.verts.new((x, y + py, z + pz)) for pz, py in pts])
    for lo, hi in zip(rings, rings[1:]):
        for j in range(8):
            k = (j + 1) % 8
            bm.faces.new((lo[j], lo[k], hi[k], hi[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def louvre(x, floor, z, sy, pitch=0.36, rise=0.1, w=0.68):
    """One saw-tooth louvre across a bay: a wedge standing off the bay's floor (sy +1 on the top
    face, -1 under), its sloped face toward +x and its upright back toward -x; a closed solid."""
    import bmesh
    bm = bmesh.new()
    sec = [(x - pitch * 0.1, floor), (x + pitch * 0.4, floor), (x - pitch * 0.1, floor + sy * rise)]
    a = [bm.verts.new((px, py, z - w / 2)) for px, py in sec]
    b = [bm.verts.new((px, py, z + w / 2)) for px, py in sec]
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    for j in range(3):
        k = (j + 1) % 3
        bm.faces.new((a[j], b[j], b[k], a[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


class Pile:
    """Pieces gathered per node and paint, joined and handed to the stand at the end."""

    def __init__(self):
        self.parts = {}

    def add(self, node, paint, bm):
        self.parts.setdefault((node, paint), []).append(bm)

    def give(self, stand, mirror_to=None):
        for (node, paint), bms in self.parts.items():
            one = kit.join(*bms)
            if mirror_to and node in mirror_to:
                twin = kit.mirror(kit.copy(one))
                stand.add(mirror_to[node], paint, twin)
            stand.add(node, paint, one)


###############
# The blade
###############

def blade(pile, node):
    px, py, pz = M.WING['pivot']
    y = py - M.WING['drop']                                     # the blade's middle: 1.97
    z = pz
    c, t = M.WING['chord'] / 2, M.WING['thick'] / 2             # 1.3, 0.275
    tip = M.BOUNDS['half']                                      # 10.5
    top = y + t
    mids = [6.3 + (10.0 - 6.3) * k / 4 for k in range(5)]         # stations every 0.93 m, so the baked shade has points all along
    slab = prism([(5.86, c - 0.1, t - 0.025, 0.08, y, z)] + [(sx, c, t, 0.1, y, z) for sx in mids]
                 + [(10.07, c - 0.06, t - 0.02, 0.09, y, z)])
    bays = [z - 0.62, z + 0.62]
    x0, x1 = 5.48 + 0.9, tip - 0.5                              # the bays run from 6.38 to 10.0
    for bz in bays:
        for sy in (1, -1):
            cut = kit.box(x1 - x0, 0.3, 0.7, at=((x0 + x1) / 2, y + sy * (t - 0.09 + 0.15), bz), bevel=0.0)
            slab = kit.carve(slab, cut)
    kit.bevel(slab, 0.012, sharper_than=40)
    pile.add(node, 'wing', slab)
    cap = prism([(10.02, 0.98, 0.235, 0.06, y, z), (tip, 0.98, 0.235, 0.06, y, z)])
    cap = kit.carve(cap, kit.box(0.3, 0.36, 1.66, at=(tip - 0.12 + 0.15, y, z), bevel=0.0))
    kit.bevel(cap, 0.01, sharper_than=40)
    pile.add(node, 'wing', cap)
    pile.add(node, 'grille', kit.box(0.06, 0.4, 1.7, at=(tip - 0.12 - 0.01, y, z), bevel=0.0))
    for k in range(5):                                          # the end vent's louvres, set back inside the cap
        slat = kit.box(0.08, 0.02, 1.64, bevel=0.0)
        kit.turn(slat, 'z', -35)
        pile.add(node, 'wing', kit.move(slat, tip - 0.085, y - 0.144 + k * 0.072, z))
    pile.add(node, 'wing', kit.box(0.42, 0.6, 2.3, at=(5.48 + 0.21, y, z), bevel=0.02))   # the root block
    for bz in bays:
        for sy in (1, -1):
            floor = y + sy * (t - 0.09)                         # the bay's floor
            pile.add(node, 'grille', kit.box(x1 - x0 - 0.02, 0.06, 0.68, at=((x0 + x1) / 2, floor - sy * 0.02, bz), bevel=0.0))
            step = 0.4
            n = int((x1 - x0 - 0.1) / step)                    # louvres in every bay, top and bottom
            for k in range(n):
                sx = x0 + 0.1 + step * (k + 0.5) + ((x1 - x0 - 0.1) - n * step) / 2
                pile.add(node, 'wing', louvre(sx, floor - sy * 0.01, bz, sy))
            for e in (-1, 1):                                   # the raised rails along each bay's edges
                rz = bz + e * 0.385
                pile.add(node, 'edge', kit.box(x1 - x0 + 0.08, 0.05, 0.06, at=((x0 + x1) / 2, y + sy * (t + 0.015), rz), bevel=0.0))
    pile.add(node, 'steel', spin((4.88, py, pz), (5.62, y + 0.05, pz), [(0.33, 0.0), (0.33, 0.12), (0.29, 0.16), (0.29, -0.0)], 24))


###############
# The machinery in the arch
###############

def socket(pile):
    p = _v(M.WING['pivot'])
    wall = p.x - 0.73 - 0.03                                    # 3 cm into the well's back wall
    hub_end = p.x + 0.31
    pile.add('body', 'edge', spin((wall, p.y, p.z), (hub_end, p.y, p.z),
                                  [(0.72, 0.0), (0.72, 0.12), (0.56, 0.22), (0.56, -0.1), (0.51, -0.0)], 16))
    head = p + _v(0.21, 1.06, 1.12)
    end = p + _v(0.72, -0.36, 1.46)
    shoe = p + _v(0.92, -0.69, 1.51)
    elbow = p + _v(0.91, -0.70, 0.96)
    knee = p + _v(0.41, -0.37, 0.43)
    d = (end - head).normalized()
    length = (end - head).length
    prof = [(0.22, 0.0), (0.22, 0.13), (0.17, 0.16)]
    for k in range(3):                                          # three raised bands down the sleeve
        a = 0.4 + k * 0.3
        prof += [(0.17, a), (0.195, a + 0.025), (0.17, a + 0.05)]
    prof += [(0.17, length - 0.16), (0.22, length - 0.13), (0.22, length)]
    pile.add('body', 'strut', spin(head, end, prof, 16))
    pile.add('body', 'bright', spin(end - d * 0.05, shoe, [(0.085, 0.0), (0.085, -0.03), (0.07, -0.0)], 12))
    side = d.cross(_v(1, 0, 0)).normalized()
    for at, dd in ((head, -d), (shoe, (shoe - end).normalized())):
        pile.add('body', 'edge', bar(at - dd * 0.05, at + dd * 0.22, 0.2, 0.32, bevel=0.02))   # the clevis
        pile.add('body', 'steel', spin(at - side * 0.23, at + side * 0.23, [(0.06, 0.0), (0.06, -0.0)], 12))
    pile.add('body', 'edge', bar(shoe, elbow, 0.3, 0.25, bevel=0.02))
    pile.add('body', 'edge', bar(elbow, knee, 0.3, 0.25, bevel=0.02))
    pile.add('body', 'steel', spin(elbow - _v(0.2, 0, 0), elbow + _v(0.2, 0, 0), [(0.07, 0.0), (0.07, -0.0)], 12))
    fl = M.SOCKET['floor_x']
    back = spin((fl - 0.03, p.y + 0.17, p.z), (fl + 0.03, p.y + 0.17, p.z), [(1.32, 0.0), (1.32, -0.0)], 24)
    pile.add('body', 'wing', back)                              # a lit back plate over the well's dark wall, 3 cm into it
    for k in range(6):                                          # radial ribs from the hub out over the back plate
        a = math.tau * (k + 0.5) / 6
        dr = _v(0, math.cos(a), math.sin(a))
        c0 = _v(fl + 0.08, p.y + 0.17, p.z)
        pile.add('body', 'edge', bar(c0 + dr * 0.7, c0 + dr * 1.28, 0.09, 0.14, bevel=0.0))
    for k in range(8):                                          # clamp plates round the inside of the ring's mouth
        a = math.tau * (k + 0.5) / 8
        dr = _v(0, math.cos(a), math.sin(a))
        at = _v(4.93, p.y + 0.17, p.z) + dr * 1.6               # sunk 1.5 cm into the ring's inner wall
        plate = kit.box(0.36, 0.07, 0.34, bevel=0.0)            # thin along y, then turned so it lies on the ring's wall
        bmesh.ops.rotate(plate, verts=plate.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(a, 3, 'X'))
        pile.add('body', 'wing', kit.move(plate, *at))
    bx, bz = p.x - 0.67, p.z - 1.04
    pile.add('body', 'edge', kit.box(0.18, 1.77, 0.18, at=(bx + 0.06, p.y + 0.015, bz), bevel=0.015))   # the upright brace
    for k, off in enumerate((0.0, 0.12)):                       # two hydraulic lines from the head into the wall
        pts = [head + _v(-0.12, 0.05, off), _v(wall + 0.5, head.y - 0.05 + off, head.z - 0.3), _v(wall - 0.02, head.y - 0.2 + off, head.z - 0.55)]
        pile.add('body', 'steel', kit.tube(pts, 0.03, segments=6, steps=2))


###############
# The legs
###############

def leg(pile, name):
    L = M.LEGS[name]
    root, foot = _v(L['root']), _v(L['foot'])
    ankle = foot + _v(0, 0.31, 0)
    d = (ankle - root).normalized()
    run = (ankle - root).length
    side = d.cross(_v(0, 1, 0)).normalized()                    # across the leg, level
    up = side.cross(d).normalized()                             # across the leg, upward
    ls = run * 0.55
    sleeve_end = root + d * ls
    pile.add(name, 'edge', spin(root - d * 0.12, sleeve_end,
                                [(0.31, 0.0), (0.31, 0.14), (0.25, 0.19), (0.25, -0.19), (0.31, -0.14), (0.31, -0.0)], 16))
    pile.add(name, 'bright', spin(sleeve_end - d * 0.1, ankle, [(0.145, 0.0), (0.145, -0.0)], 24))
    pile.add(name, 'edge', bar(root - d * 0.3, root + d * 0.02, 0.36, 0.3, bevel=0.02))    # the hip clevis
    pile.add(name, 'steel', spin(root - side * 0.26, root + side * 0.26, [(0.08, 0.0), (0.08, -0.0)], 12))
    pile.add(name, 'edge', bar(ankle - d * 0.2, ankle + _v(0, -0.05, 0), 0.3, 0.22, bevel=0.02))   # the ankle clevis
    pile.add(name, 'steel', spin(ankle - side * 0.2, ankle + side * 0.2, [(0.06, 0.0), (0.06, -0.0)], 12))
    a = sleeve_end - d * 0.08 - up * 0.27                       # torque links under the sleeve's lower end
    b = ankle - d * 0.35 - up * 0.15
    k = (a + b) / 2 - up * 0.32
    pile.add(name, 'edge', bar(a, k, 0.07, 0.1, bevel=0.0))
    pile.add(name, 'edge', bar(k, b, 0.07, 0.1, bevel=0.0))
    pile.add(name, 'steel', spin(k - side * 0.08, k + side * 0.08, [(0.035, 0.0), (0.035, -0.0)], 8))
    aft = root.z < 0
    anchor = root + _v(-0.46 * math.copysign(1, root.x), -0.26, -0.58 if aft else 0.66)
    mid = root + d * run * 0.5
    pile.add(name, 'gunmetal', spin(anchor, mid, [(0.11, 0.0), (0.075, -0.0)], 12))   # the drag strut
    pts = [root + d * 0.15 + up * 0.3, root + d * (ls * 0.5) + up * 0.29, sleeve_end - d * 0.1 + up * 0.29]
    pile.add(name, 'steel', kit.tube(pts, 0.03, segments=6, steps=2))
    fx, fz = foot.x, foot.z
    pile.add(name, 'steel', kit.box(1.42, 0.17, 1.12, at=(fx, 0.075, fz), bevel=0.05))   # the plate: sole 1 cm under the deck, chamfered
    pile.add(name, 'gunmetal', kit.box(0.9, 0.06, 0.7, at=(fx, 0.17, fz), bevel=0.02))     # the lid
    pile.add(name, 'gunmetal', spin((fx, 0.18, fz), ankle, [(0.2, 0.0), (0.2, 0.06), (0.12, -0.0)], 12))   # the raised ankle boss


def build(stand):
    ports = Pile()
    blade(ports, 'wing_port')
    socket(ports)
    for name in ('leg_fore_port', 'leg_aft_port'):
        leg(ports, name)
    ports.give(stand, {'wing_port': 'wing_starboard', 'body': 'body',
                       'leg_fore_port': 'leg_fore_starboard', 'leg_aft_port': 'leg_aft_starboard'})
