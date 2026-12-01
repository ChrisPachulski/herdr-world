# The Millennium Falcon's cockpit, built by Blender: the tube that leaves the saucer's starboard
# forward quarter, one smooth skin with hairline seams, ring joints every 1.5 m, a smooth fairing
# along its back and clamped conduits on its flank; the pod on its end: a domed shoulder with small
# units on it, a band of fine ribbing where the tube meets it, a smooth drum with hairline seams,
# three small machine units under the panes and one
# raked row of framed side panes each side, and the cone of glazing: a ring frame at its base, a
# thin flat ring round the end pane, radial bars and a ring between them, all in the hull's grey,
# with dark glass set inside them, and the opaque chin under the panes. And the round sensor dish on
# its yoke on the port side of the upper face. All on node 'hull'.
#
# Frame (measures.py): metres, +z the nose, +y up, deck y = 0, +x port. The pod's axis is
# x = AX, y = AY along +z; the tube's axis is M.along(s). Round the pod (and the tube) an angle u
# is measured from its top toward +x (port).
#
# For the page:
# - SEAT_EYE looks +z through the cone: nothing solid crosses the pod's inside ahead of the band
#   (the drum is an open shell; ahead of the eye only the cone's frames, its glass and the chin).
# - Three small machine units on the pod's starboard beam under the panes, z 6.5 to 7.2 (no hatch).
# - No flat face is left free for a marking: the drum and the tube are round.
# - The dish's rim tops out at TALL (7.79) less 3 mm; its pivots are at DISH_PIVOT +- 0.42 m
#   across (cos 2.4, 0, -sin 2.4).
import math
import random

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M
import trim

TAU = math.tau
RND = random.Random(1305)

# The pod
DOME_BACK = 4.45                                                            # the back of the domed shoulder (z)
BAND = (5.55, 6.0)                                                          # the band of fine ribbing between the shoulder and the drum
RIBS = 8                                                                    # ribs in that band
WALL = 0.05                                                                 # the drum's shell
RING_Z = M.CONE - 0.04                                                      # the cone's base ring frame (its back face)
CONE_Z0, CONE_Z1 = RING_Z + 0.1, M.TIP - 0.1                                # the glazed cone between the two ring frames
CONE_R0 = M.POD_R - 0.07                                                    # the cone's surface at its base
CONE_R1 = M.NOSE + 0.035                                                    # and at the tip ring
GLAZED = 2.36                                                               # half the glazed sector round the top: the lower quarter is the chin
BAYS = 8                                                                    # bays of panes across the glazed sector
FRAME_W = 0.025                                                             # half a frame's width (m): slender, 5 cm
PANE_Z = (6.55, RING_Z - 0.02)                                              # the side panes' run along the drum


def drum(u, v, off, r=M.POD_R):
    """The drum's skin as a surface: u round from the top toward +x, v along z."""
    return Vector((M.AX + (r + off) * math.sin(u), M.AY + (r + off) * math.cos(u), v))


def cone_r(v):
    """The cone's radius at z v: convex, so it stays full and then rounds in to the tip ring."""
    t = min(max((v - CONE_Z0) / (CONE_Z1 - CONE_Z0), 0.0), 1.0)
    return CONE_R0 - (CONE_R0 - CONE_R1) * t ** 1.4


def cone(u, v, off):
    """The cone's surface, raised off from it."""
    r = cone_r(v) + off
    return Vector((M.AX + r * math.sin(u), M.AY + r * math.cos(u), v))


TUBE_D = (Vector(M.along(M.TUBE_FROM)) - Vector(M.along(M.TUBE_TO))).normalized()  # from the pod toward the saucer
TUBE_SIDE = Vector((TUBE_D.z, 0.0, -TUBE_D.x))                                     # across the tube, level, toward port
TUBE_R = M.POD_R - 0.01                                                            # the tube's skin


def tube_at(u, s, off):
    """The tube's skin: u round from its top toward port, s along it as in M.along."""
    r = TUBE_R + off
    return Vector(M.along(s)) + TUBE_SIDE * (r * math.sin(u)) + Vector((0, r * math.cos(u), 0))


def fair_h(u, s):
    """The fairing's height over the tube: none at its forward end, rising aft, round across."""
    t = min(max((s - 1.9) / 1.8, 0.0), 1.0)
    across = max(0.0, 1.0 - (u / 0.75) ** 2) ** 2
    return (0.3 * (t * t * (3 - 2 * t)) + 0.012) * across + 0.006


def fairing(u, s, off):
    """The fairing as a solid: its top off the tube by fair_h, its bottom (off under 0) sunk into the tube."""
    return tube_at(u, s, fair_h(u, s) if off >= 0.0 else off)


def patch(surface, corners, top, bottom, nu=1, nv=1):
    """A curved block on a surface over the four (u, v) corners (bilinear between them), from bottom
    to top off it: a closed solid."""
    (a0, b0), (a1, b1), (a2, b2), (a3, b3) = corners

    def at(s, t, off):
        u = a0 * (1 - s) * (1 - t) + a1 * s * (1 - t) + a2 * s * t + a3 * (1 - s) * t
        v = b0 * (1 - s) * (1 - t) + b1 * s * (1 - t) + b2 * s * t + b3 * (1 - s) * t
        return surface(u, v, off)
    bm = bmesh.new()
    grid = {}
    for side, off in ((0, top), (1, bottom)):
        for i in range(nu + 1):
            for j in range(nv + 1):
                grid[side, i, j] = bm.verts.new(at(i / nu, j / nv, off))
    for i in range(nu):
        for j in range(nv):
            bm.faces.new((grid[0, i, j], grid[0, i + 1, j], grid[0, i + 1, j + 1], grid[0, i, j + 1]))
            bm.faces.new((grid[1, i, j + 1], grid[1, i + 1, j + 1], grid[1, i + 1, j], grid[1, i, j]))
    rim = [(i, 0) for i in range(nu)] + [(nu, j) for j in range(nv)] + [(i, nv) for i in range(nu, 0, -1)] + [(0, j) for j in range(nv, 0, -1)]
    for (i, j), (k, l) in zip(rim, rim[1:] + rim[:1]):
        bm.faces.new((grid[0, k, l], grid[0, i, j], grid[1, i, j], grid[1, k, l]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def slab(surface, u0, u1, v0, v1, top, bottom, nu=1, nv=1):
    """A curved block on a surface between u0..u1 and v0..v1, from bottom to top off it."""
    return patch(surface, ((u0, v0), (u1, v0), (u1, v1), (u0, v1)), top, bottom, nu, nv)


def add(stand, paint, bm, smooth=35.0):
    """stand.add on node 'hull', every face turned outward first (a closed solid)."""
    for b in (bm.values() if isinstance(bm, dict) else [bm]):
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
    stand.add('hull', paint, bm, smooth)


def ring(profile, segments, axis, at):
    """A closed ring of the (radius, y) profile turned round y, set on axis at at."""
    bm = kit.lathe(profile, segments, closed=True)
    shipkit.along(bm, Vector(axis))
    return kit.move(bm, *at)


def lathe_z(profile, segments, closed=False):
    """A solid of the (radius, z) profile turned round the pod's axis (closed: a ring's section)."""
    bm = kit.lathe([(r, z) for r, z in profile], segments, closed=closed)
    shipkit.aim(bm, '+z')
    return kit.move(bm, M.AX, M.AY, 0.0)


def dome_r(z):
    """The shoulder's radius at z."""
    c = BAND[0] + 0.02
    t = min(max((c - z) / (c - DOME_BACK), 0.0), 1.0)
    return M.POD_R * 0.985 * math.sqrt(max(0.0, 1.0 - t * t))


def shoulder(u, v, off):
    return Vector((M.AX + (dome_r(v) + off) * math.sin(u), M.AY + (dome_r(v) + off) * math.cos(u), v))


def pod(stand):
    # The domed shoulder: one smooth skin, its pole aft, closed on its front face inside the band
    dome = [(0.0, DOME_BACK)]
    for k in range(1, 8):
        a = (math.pi / 2) * k / 7
        dome.append((M.POD_R * 0.985 * math.sin(a), BAND[0] + 0.02 - (BAND[0] + 0.02 - DOME_BACK) * math.cos(a)))
    dome.append((0.0, BAND[0] + 0.02))
    add(stand, 'hull', lathe_z(dome, 28), smooth=60)
    # The band of fine close ribbing: a dark ring sunk into the shoulder and the drum, its ribs as
    # thin raised bands on it (each one sheet facing out, 2.5 mm proud: nothing sees their backs)
    add(stand, 'machine', lathe_z([(M.POD_R - 0.09, BAND[0] - 0.01), (M.POD_R - 0.004, BAND[0]), (M.POD_R - 0.004, BAND[1]), (M.POD_R - 0.09, BAND[1] + 0.01)], 24, closed=True), smooth=50)
    pitch = (BAND[1] - BAND[0]) / (RIBS + 1)
    ribs = [lathe_z([(M.POD_R - 0.0015, BAND[0] + pitch * (k + 1) - 0.007), (M.POD_R - 0.0015, BAND[0] + pitch * (k + 1) + 0.007)], 24) for k in range(RIBS)]
    stand.add('hull', 'seam', kit.join(*ribs), 50)
    # The drum: one smooth shell, open ahead so the seat sees out, its front lip under the base ring
    z0, z1 = BAND[1] - 0.02, RING_Z + 0.02
    add(stand, 'hull', lathe_z([(M.POD_R - WALL, z0), (M.POD_R, z0), (M.POD_R, z1), (M.POD_R - WALL, z1)], 40, closed=True), smooth=50)
    # Hairline seams on it: rings and lengthwise joints, a few toned panels, fasteners low on the flank
    stand.add('hull', {'seams': 'plate', 'tones': 'plate', 'rivets': 'metal'},
              shipkit.seamed(drum, 0.0, TAU, BAND[1] + 0.03, RING_Z - 0.05, panel_size=(1.3, 0.9), seed=31, tones=0.12), 30)
    # The side panes: one raked row each side, its top edge rising from aft to the cone ring
    lo, hi = M.PANE_ANGLES[0], M.PANE_ANGLES[2]
    zs = [PANE_Z[0], 7.08, 7.62, PANE_Z[1]]
    top_at = lambda z: lo + 0.2 + (hi - lo - 0.2) * (z - PANE_Z[0]) / (PANE_Z[1] - PANE_Z[0])
    glass, frames = [], []
    for side in (-1, 1):
        def u_of(a):
            return side * (math.pi / 2 - a)
        w = FRAME_W / M.POD_R                                               # a frame's half width as an angle
        for i in range(3):                                                  # the panes, set inside their frames
            za, zb = zs[i] + FRAME_W, zs[i + 1] - FRAME_W
            glass.append(patch(drum, ((u_of(lo + w), za), (u_of(lo + w), zb), (u_of(top_at(zb) - w), zb), (u_of(top_at(za) - w), za)), 0.012, -0.03, 1, 2))
        for z in zs:                                                        # the uprights
            frames.append(patch(drum, ((u_of(lo - w), z - FRAME_W), (u_of(lo - w), z + FRAME_W), (u_of(top_at(z) + w), z + FRAME_W), (u_of(top_at(z) + w), z - FRAME_W)), 0.026, -0.02, 1, 2))
        for e in (lo, None):                                                # the sill and the raked head, one piece each
            if e is None:
                corners = ((u_of(top_at(zs[0]) - w), zs[0] - FRAME_W), (u_of(top_at(zs[-1]) - w), zs[-1] + FRAME_W), (u_of(top_at(zs[-1]) + w), zs[-1] + FRAME_W), (u_of(top_at(zs[0]) + w), zs[0] - FRAME_W))
            else:
                corners = ((u_of(e - w), zs[0] - FRAME_W), (u_of(e - w), zs[-1] + FRAME_W), (u_of(e + w), zs[-1] + FRAME_W), (u_of(e + w), zs[0] - FRAME_W))
            frames.append(patch(drum, corners, 0.026, -0.02, 1, 4))
    add(stand, 'glass', kit.join(*glass), smooth=30)
    add(stand, 'hull', kit.join(*frames), smooth=20)
    # Under the side panes on the starboard beam: three small crisp units, each a body on a thin
    # footing plate and a lid a little smaller on top, so their edges step and catch the light
    units = []
    for c, z, du, dz, h in ((0.04, 6.62, 0.07, 0.11, 0.06), (-0.05, 6.9, 0.05, 0.07, 0.05), (0.06, 7.12, 0.06, 0.06, 0.045)):
        u = -math.pi / 2 + c
        units.append(slab(drum, u - du - 0.012, u + du + 0.012, z - dz - 0.012, z + dz + 0.012, 0.012, -0.02))
        units.append(slab(drum, u - du, u + du, z - dz, z + dz, h, 0.0))
        units.append(slab(drum, u - du + 0.012, u + du - 0.012, z - dz + 0.012, z + dz - 0.012, h + 0.012, h - 0.01))
    add(stand, 'machine', kit.join(*units), smooth=20)
    # Small units on the shoulder: a vent box and two blisters
    for u, z, w, h in ((0.5, 5.15, 0.16, 0.22), (-0.35, 5.2, 0.12, 0.16), (0.0, 5.32, 0.1, 0.3), (-0.9, 5.25, 0.09, 0.14)):
        add(stand, 'machine', slab(shoulder, u - w, u + w, z - h / 2, z + h / 2, 0.05, -0.05, nu=2, nv=2), smooth=20)


def canopy(stand):
    # The ring frame at the cone's base, the hull's grey, a rounded lip over the drum's edge
    add(stand, 'hull', lathe_z([(M.POD_R - WALL - 0.01, RING_Z - 0.04), (M.POD_R + 0.015, RING_Z - 0.03), (M.POD_R + 0.015, RING_Z + 0.07), (CONE_R0 - 0.06, RING_Z + 0.12)], 36, closed=True), smooth=40)
    # The thin flat ring round the end pane
    add(stand, 'hull', lathe_z([(M.NOSE - 0.012, CONE_Z1 - 0.03), (CONE_R1 + 0.025, CONE_Z1 - 0.03), (CONE_R1 + 0.025, M.TIP - 0.005), (M.NOSE - 0.012, M.TIP - 0.005)], 32, closed=True), smooth=20)
    add(stand, 'glass', lathe_z([(0.0, M.TIP - 0.06), (M.NOSE + 0.005, M.TIP - 0.06), (M.NOSE + 0.005, M.TIP - 0.035), (0.0, M.TIP - 0.035)], 32), smooth=20)
    # The chin under the windows: opaque plating over the lower quarter
    add(stand, 'hull', slab(cone, GLAZED - 0.03, TAU - GLAZED + 0.03, CONE_Z0 - 0.05, CONE_Z1 + 0.01, 0.025, -0.025, nu=8, nv=1), smooth=40)
    # Radial bars from the base ring to the tip ring, one ring between them, glass set inside
    edges = [-GLAZED + 2 * GLAZED * k / BAYS for k in range(BAYS + 1)]
    mid = CONE_Z0 + (CONE_Z1 - CONE_Z0) * 0.58
    frames, panes = [], []
    for u in edges:
        r = (cone_r(CONE_Z0) + cone_r(CONE_Z1)) / 2
        fw = FRAME_W / r
        frames.append(slab(cone, u - fw, u + fw, CONE_Z0 - 0.05, CONE_Z1 + 0.01, 0.03, -0.02, nv=3))
    frames.append(slab(cone, -GLAZED, GLAZED, mid - FRAME_W * 0.8, mid + FRAME_W * 0.8, 0.028, -0.02, nu=BAYS * 3))
    panes.append(slab(cone, -GLAZED - 0.01, GLAZED + 0.01, CONE_Z0 - 0.04, CONE_Z1, 0.012, -0.008, nu=BAYS * 2, nv=1))    # one shell of glass under the bars
    add(stand, 'hull', kit.join(*frames), smooth=30)
    add(stand, 'glass', kit.join(*panes), smooth=40)


def tube(stand):
    a, b = Vector(M.along(M.TUBE_FROM)), Vector(M.along(M.TUBE_TO))
    add(stand, 'hull', shipkit.beam(a, b, TUBE_R, segments=32, bevel=0.03), smooth=50)
    # Hairline seams over its upper part outside the saucer (u turned round so that s, running aft, keeps them facing out)
    stand.add('hull', {'seams': 'plate', 'tones': 'plate', 'rivets': 'metal'},
              shipkit.seamed(lambda u, v, off: tube_at(-u, v, off), -2.2, 2.2, M.TUBE_TO + 0.35, 3.4, panel_size=(1.2, 1.3), seed=37, tones=0.12), 30)
    # Ring joints every 1.5 m: a hairline band 3 cm wide, 6 mm proud, darker than the paint
    for s in (1.65, 3.15):
        add(stand, 'seam', ring([(TUBE_R - 0.02, -0.015), (TUBE_R + 0.006, 0.0), (TUBE_R - 0.02, 0.015)], 40, TUBE_D, M.along(s)), smooth=50)
    # The fairing along its back: one smooth loft that grows out of the skin and rises aft into the upper face
    add(stand, 'hull', slab(fairing, -0.75, 0.75, 1.75, 5.5, 0.0, -0.06, nu=8, nv=6), smooth=60)
    # Conduits along both flanks to where it goes into the rim, clamped
    for u, r in ((-1.35, 0.06),):                                           # on the starboard flank, the side that is seen
        pts = [tube_at(u, s, r + 0.04) for s in (M.TUBE_TO + 0.45, 2.0, 3.6)]
        add(stand, {'pipe': 'metal', 'clamps': 'machine'}, shipkit.pipe_run(pts, r, clamp_every=0.8, segments=6, steps=1))


def prism(p0, p1, w, h, up):
    """A plain bar from p0 to p1, w wide, h deep toward -up: 12 triangles."""
    p0, p1, up = Vector(p0), Vector(p1), Vector(up)
    d = (p1 - p0).normalized()
    x = d.cross(up).normalized() * (w / 2)
    y = x.cross(d).normalized() * h
    bm = bmesh.new()
    vs = [bm.verts.new(p + sx * x + sy * y) for p in (p0, p1) for sx, sy in ((-1, 0), (1, 0), (1, -1), (-1, -1))]
    for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
        bm.faces.new([vs[i] for i in f])
    return bm


def dish(stand):
    foot = Vector(M.on_face(*M.DISH_AT))
    pivot = Vector(M.DISH_PIVOT)
    face = 2.40
    tilt = 0.23
    axis = Vector((math.sin(face) * math.cos(tilt), math.sin(tilt), math.cos(face) * math.cos(tilt)))
    across = Vector((math.cos(face), 0.0, -math.sin(face)))                                 # the pivots' line
    R, depth, t = M.DISH_R, 0.42, 0.03
    k = depth / (R * R)
    hub_len = 0.32                                                                          # the bowl's vertex is this far along the axis from the pivots
    rs = [0.0, 0.7, 1.2, R - 0.03]
    prof = [(r, k * r * r - t) for r in rs]
    prof += [(R + 0.03, k * R * R - 0.005), (R + 0.005, k * R * R + 0.03)]
    prof += [(r, k * r * r) for r in reversed(rs)]
    bowl = kit.lathe(prof, 32)
    ribs = []
    for j in range(10):
        a = TAU * j / 10
        p0 = kit.ring_point(0.28, a, k * 0.28 ** 2 - t + 0.01)
        p1 = kit.ring_point(R - 0.05, a, k * (R - 0.05) ** 2 - t + 0.01)
        ribs.append(prism(p0, p1, 0.045, 0.1 if j % 2 else 0.07, (0, 1, 0)))
    rr = 0.6 * R                                                                            # the concentric ring on the bowl's back
    y = k * rr * rr - t
    ribs.append(kit.lathe([(rr - 0.05, y + 0.02), (rr + 0.05, y + 0.02), (rr + 0.04, y - 0.1), (rr - 0.04, y - 0.1)], 28, closed=True))
    hub = kit.cylinder(0.28, 0.16, at=(0, -0.08 - t + 0.02, 0), segments=12, bevel=0.02)
    boss = kit.cylinder(0.15, hub_len, at=(0, -hub_len / 2 - 0.05, 0), segments=10, bevel=0.015)
    front = kit.cylinder(0.24, 0.16, at=(0, 0.06 - t, 0), segments=14, bevel=0.02, r2=0.17)        # the prominent boss in the bowl's middle
    hz = 0.95                                                                               # the feed horn on three struts in front of the bowl
    horn = kit.cylinder(0.09, 0.22, at=(0, hz, 0), segments=10, bevel=0.01, r2=0.06)
    struts = []
    for j in range(3):
        a = TAU * j / 3 + 0.3
        r1 = 1.18
        struts.append(prism(kit.ring_point(r1, a, k * r1 * r1 - 0.01), kit.ring_point(0.07, a, hz), 0.025, 0.025, (0, 1, 0)))
    pieces = {'bowl': (bowl, 'plate'), 'ribs': (kit.join(*ribs), 'machine'), 'hub': (kit.join(hub, front), 'metal'), 'horn': (kit.join(horn, *struts), 'metal')}
    for name, (bm, paint) in pieces.items():
        shipkit.along(bm, axis)
        kit.move(bm, *(pivot + axis * hub_len))
    top = max(v.co.y for v in pieces['bowl'][0].verts)                                      # the rim's top to TALL less 3 mm, sliding along the axis
    slide = (M.TALL - 0.003 - top) / axis.y
    for name, (bm, paint) in pieces.items():
        kit.move(bm, *(axis * slide))
        add(stand, paint, bm, smooth=40)
    # The turntable, its collar and the U of the yoke
    face_y = foot.y
    heading = math.degrees(math.atan2(across.x, across.z))
    block = kit.box(1.25, 0.42, 0.95, bevel=0.03)                                           # the block base, sunk 4 cm into the face
    kit.turn(block, 'y', heading)
    add(stand, 'plate', kit.move(block, foot.x, face_y + 0.17, foot.z))
    table = ring([(0.0, 0.0), (0.42, 0.0), (0.44, 0.05), (0.4, 0.09), (0.0, 0.09)], 28, (0, 1, 0), (foot.x, face_y + 0.37, foot.z))
    add(stand, 'metal', table)
    w = 0.42
    base_y = face_y + 0.44
    flat = Vector((math.sin(face), 0.0, math.cos(face)))                                     # the bowl's facing, level
    yoke = [shipkit.beam(Vector((foot.x, base_y, foot.z)) - across * (w + 0.08), Vector((foot.x, base_y, foot.z)) + across * (w + 0.08), 0.07, square=True, bevel=0.012)]
    for sgn in (-1, 1):                                                                     # an A-frame each side: two legs up to the pivot
        p = pivot + across * (sgn * w)
        root = Vector((foot.x, base_y, foot.z)) + across * (sgn * w)
        for f in (-1, 1):
            yoke.append(shipkit.beam(root + flat * (f * 0.42), p + Vector((0, 0.05, 0)), 0.06, square=True, bevel=0.012))
        yoke.append(shipkit.beam(root + (p - root) * 0.45 + flat * (0.42 * 0.55), root + (p - root) * 0.45 - flat * (0.42 * 0.55), 0.035, square=True, bevel=0.008))
    add(stand, 'metal', kit.join(*yoke))
    add(stand, 'brass', kit.join(*[shipkit.beam(pivot + across * (sgn * (w + 0.08)), pivot + across * (sgn * 0.12), 0.075, segments=10, bevel=0.012) for sgn in (-1, 1)]))
    for sgn in (-1, 1):                                                                     # cables from the hub down the arms
        p = pivot + across * (sgn * (w - 0.1))
        pts = [pivot - axis * 0.05 + across * (sgn * 0.1), p - axis * 0.12 + Vector((0, -0.25, 0)), Vector((foot.x, base_y + 0.08, foot.z)) + across * (sgn * 0.3)]
        add(stand, 'hose', kit.tube(pts, 0.025, segments=5, steps=2))


def build(stand):
    pod(stand)
    canopy(stand)
    tube(stand)
    dish(stand)


build = trim.lean('cockpit', build, 1.0)
