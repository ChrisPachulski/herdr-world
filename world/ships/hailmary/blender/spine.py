# The Hail Mary's crew spine, modelled for her Blender hull: the big crew module over the drive, the
# string of forward modules running on past the tank noses, the docking ring with its two dishes at
# the very top, the flight airlock collar, the two camera housings, the two tether lugs and the four
# Beetle probes stowed in their cradles on the module (frames 01, 05, 10, 11, 13, 15, 16, 17).
#
# Frame: the berth's (measures.py). She stands on her tail: +y is up and her forward, the deck is
# y = 0, +z the aisle side, +x her left, the spine's axis x = 0, z = 0. A bearing is an angle round
# that axis from +z toward +x. Everything but the fittings is a body of revolution about the y axis.
# Nodes: 'crew' for everything fixed, 'beetle_<name>' for each probe (pivot M.at(bearing, 1.171, y)).
# The node is closed at both ends: its aft face at y 3.9 is a grey annulus over a dark disc, so the
# page can pull it out of the tanks and turn it.
#
# For the page:
# - the crew module's open skin is a cylinder of radius 0.88 (M.MODULE) from y 3.98 to 7.56, its seams
#   2.5 mm proud, rings every 0.5 m (so its baked shade can vary along it): the ribbing is the page's.
# - the twin tracks M.MODULE_TRACKS: flat 'plate' bands 0.12 wide, 0.009 proud, 24 'module' rungs each.
# - the docking ring's bore is a dark 'gasket' liner down to a dark floor at y 19.53; its hatch frame
#   (a square turned 45 degrees, one X brace, a round boss) stands at y 19.57.
# - the agency mark's box M.LOGO (bearings 1.74 to 3.10, y 6.60 to 7.20, facing out) is smooth skin
#   with no seams and no fittings; john's cradle overlaps its top edge, as in frame 10.
# - the red triangles M.MODULE_MARKS: no fitting within 0.1 m of any.
# - the white modules (node, hab, lock, dock) keep open skin between their shoulders and flanges.
# - the hab's foil patch M.HAB_FOIL: a 'foil' shell 12 mm proud, bearing 180, y 11.4 to 12.2.
# - the Beetles' fin lugs: four per probe, 0.06 aft of the body's middle, at 20, 110, 200, 290
#   degrees round its own axis (0 toward +y where the body is radial), 0.114 off its axis.
# - tether lugs at (0, 12.96, 0.71) and (0, 10.64, 0.51); the flight collar's hatch face at z 0.78,
#   y 15.11; the cameras' eyes at M.SIDECAM (lens facing out from tank 0) and M.AFTCAM (lens down).
import math

import bmesh
import kit
import shipkit
import measures as M

TAU = math.tau
SEG = 32                                                    # sides of every big body of revolution
SMALL = 24                                                  # sides of every small round thing
FWD = 24                                                    # sides of the forward modules (r 0.66 and under)
PROBE = 12                                                  # sides of a Beetle (0.1 m round; the budget's 300 a probe)


def tris(bm):
    return sum(len(f.verts) - 2 for f in bm.faces)


def solid(profile, segments=SEG):
    """A body of revolution closed at both poles: profile (radius, y) from the aft pole round the
    outside to the forward pole."""
    return kit.lathe(profile, segments=segments)


def ring(r0, r1, y0, y1, chamfer=0.0, segments=SEG):
    """A ring of rectangular section, its outer corners chamfered (a trapezoid when chamfer is large)."""
    if chamfer:
        pts = [(r0, y0), (r1 - chamfer, y0), (r1, y0 + chamfer), (r1, y1 - chamfer), (r1 - chamfer, y1), (r0, y1)]
    else:
        pts = [(r0, y0), (r1, y0), (r1, y1), (r0, y1)]
    return kit.lathe(pts, segments=segments, closed=True)


def trap(r0, r1, y0, y1, slope, segments=SEG):
    """A ring whose outer face is narrower than its root: a band with sloped sides, 4 points (a
    narrow one, under 0.07 wide, is a 3-point ridge: the same read for three quarters the faces)."""
    if y1 - y0 < 0.07:
        return kit.lathe([(r0, y0), (r1, (y0 + y1) / 2), (r0, y1)], segments=segments, closed=True)
    return kit.lathe([(r0, y0), (r1, y0 + slope), (r1, y1 - slope), (r0, y1)], segments=segments, closed=True)


def radial(bearing):
    return (math.sin(bearing), 0.0, math.cos(bearing))


def on_skin(bm, bearing, r, y):
    """Places a shape built in the local frame (x across, y up, z out, z = 0 on the surface) on the
    cylinder of radius r at bearing and height y."""
    return shipkit.place(bm, M.at(bearing, r, y), radial(bearing), (0, 1, 0))


def rod(p0, p1, r, segments=6):
    """A plain n-sided rod from p0 to p1, capped: 4 * segments - 4 triangles (6 sides: 20)."""
    from mathutils import Vector
    a, b = Vector(p0), Vector(p1)
    d = (b - a).normalized()
    side = d.cross(Vector((0, 1, 0)) if abs(d.y) < 0.9 else Vector((1, 0, 0))).normalized()
    up = d.cross(side)
    bm = bmesh.new()
    ring0, ring1 = [], []
    for i in range(segments):
        t = TAU * i / segments
        o = (side * math.cos(t) + up * math.sin(t)) * r
        ring0.append(bm.verts.new(a + o))
        ring1.append(bm.verts.new(b + o))
    for i in range(segments):
        j = (i + 1) % segments
        bm.faces.new((ring0[i], ring0[j], ring1[j], ring1[i]))
    bm.faces.new(ring0[::-1])
    bm.faces.new(ring1)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def disc_z(r, z0, z1, segments=SMALL):
    """A short solid cylinder along local z from z0 to z1 (local frame), its face chamfered."""
    c = min(0.004, (z1 - z0) * 0.3)
    bm = solid([(0, z0), (r, z0), (r, z1 - c), (r - c, z1), (0, z1)], segments)
    return shipkit.aim(bm, '+z')


# ---------------------------------------------------------------------------------------------
# The crew module (10): one smooth cylinder, seamed, ring joints, the twin toothed tracks.

def module(stand):
    y0, y1 = M.MODULE['y']
    R = M.MODULE['r']
    a0, a1 = y0 + 0.08, y1 - 0.04
    vs = [a0] + [y for y in (4.5, 5.0, 5.5, 6.0, 6.5, 7.0) if a0 < y < a1] + [a1]   # a ring every 0.5 m so shade can vary along it
    stand.add('crew', 'module', solid([(0, a0 - 0.02), (R - 0.02, a0 - 0.02)] + [(R, v) for v in vs] + [(R - 0.02, a1 + 0.02), (0, a1 + 0.02)]))
    us = [TAU * j / SEG for j in range(SEG)]
    sk = kit.on_cylinder(R)
    lo, hi = M.LOGO['bearings']
    stand.add('crew', {'seams': 'seam', 'tones': 'plate', 'rivets': 'joint'},
              shipkit.seamed(sk, hi, lo + TAU, a0, a1, grid=(us, vs), panel_size=(1.4, 1.2), seed=4, tones=0.0))
    stand.add('crew', {'seams': 'seam', 'tones': 'plate', 'rivets': 'joint'},
              shipkit.seamed(sk, lo, hi, a0, 6.5, grid=(us, [v for v in vs if v <= 6.5]), panel_size=(1.4, 1.2), seed=4, tones=0.0))
    # the aft face: a grey annulus down to r 0.76 over a closed dark disc (seen when she parts)
    stand.add('crew', 'joint', kit.lathe([(0.74, y0), (R + 0.022, y0 + 0.008), (R + 0.022, y0 + 0.092), (0.74, y0 + 0.1)], segments=SEG, closed=True))
    stand.add('crew', 'dark', solid([(0, y0 + 0.012), (0.75, y0 + 0.012), (0.75, y0 + 0.07), (0, y0 + 0.07)], SMALL))
    # the raised ring joints, 0.022 proud
    for y, w in M.MODULE_RINGS[1:]:
        if any(abs(y - t) < 0.04 for t in M.MODULE_TRACKS):
            continue                                        # the toothed tracks stand on these two
        stand.add('crew', 'joint', trap(R - 0.02, R + 0.022, y - w / 2, y + w / 2, min(0.008, w * 0.25)))
    # the twin toothed tracks (10): flat ladder racks 0.12 wide, barely proud, square rungs across them
    for y in M.MODULE_TRACKS:
        stand.add('crew', 'plate', kit.lathe([(R - 0.006, y - 0.06), (R + 0.009, y - 0.06), (R + 0.009, y + 0.06), (R - 0.006, y + 0.06)], segments=SMALL, closed=True))
        stand.add('crew', 'module', rungs(R + 0.007, y, 24))
    module_fittings(stand)


def rungs(r, y, n):
    """n square-topped rungs across a track band at radius r, each a prism 0.10 long along y, 0.024
    across, standing 0.009 proud of r (its base sunk 0.004): 8 triangles a rung."""
    bm = bmesh.new()
    for i in range(n):
        a = TAU * (i + 0.5) / n
        t = (math.cos(a), 0.0, -math.sin(a))                # along the band
        o = radial(a)
        ends = []
        for dy in (-0.05, 0.05):
            ring_ = []
            for s, h in ((-0.012, -0.004), (0.012, -0.004), (0.0, 0.009)):
                ring_.append(bm.verts.new((o[0] * (r + h) + t[0] * s, y + dy, o[2] * (r + h) + t[2] * s)))
            ends.append(ring_)
        e0, e1 = ends
        bm.faces.new(e0)
        bm.faces.new(e1[::-1])
        for k in range(3):
            j = (k + 1) % 3
            bm.faces.new((e0[k], e1[k], e1[j], e0[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def clear_of_marks(bearing, y, r=0.88):
    for b, my in M.MODULE_MARKS:
        d = math.hypot((bearing - b) * r, y - my)
        if d < 0.16:
            return False
    return True


def module_fittings(stand):
    R = M.MODULE['r']
    # round white port covers, each with a small pointer tab
    for b, y in M.MODULE_COVERS:
        stand.add('crew', 'cover', on_skin(shipkit.aim(solid([(0, -0.01), (0.08, 0.004), (0, 0.016)], SMALL), '+z'), b, R, y))
        stand.add('crew', 'joint', on_skin(kit.box(0.014, 0.05, 0.012, at=(0, 0.075, 0.016), bevel=0.0), b, R, y))
    # the dark grille box
    gb, gy = M.MODULE_GRILLE
    stand.add('crew', 'dark', on_skin(kit.box(0.17, 0.24, 0.03, at=(0, 0, 0.004), bevel=0.0), gb, R, gy))
    slats = kit.box(0.14, 0.014, 0.008, at=(0, -0.09, 0.021), bevel=0.0)
    for k in range(1, 7):
        slats = kit.join(slats, kit.box(0.14, 0.014, 0.008, at=(0, -0.09 + 0.036 * k, 0.021), bevel=0.0))
    stand.add('crew', 'grille', on_skin(slats, gb, R, gy))
    # the long handrail on standoffs
    b, ya, yb = M.MODULE_RAIL
    stand.add('crew', 'teeth', rod(M.at(b, R + 0.06, ya), M.at(b, R + 0.06, yb), 0.012, 8))
    n = 5
    for i in range(n):
        y = ya + 0.04 + (yb - ya - 0.08) * i / (n - 1)
        stand.add('crew', 'joint', rod(M.at(b, R - 0.01, y), M.at(b, R + 0.06, y), 0.009, 4))
    # boxed handholds on four feet and square dark fittings on bases
    for b, y in ((-1.05, 4.55), (-0.4, 6.95), (1.2, 6.95)):
        if not clear_of_marks(b, y):
            continue
        bar = kit.box(0.22, 0.03, 0.03, at=(0, 0, 0.055), bevel=0.0)
        for sx in (-0.1, 0.1):
            bar = kit.join(bar, kit.box(0.02, 0.025, 0.06, at=(sx, 0, 0.02), bevel=0.0))
        stand.add('crew', 'cover', on_skin(bar, b, R, y))
    for b, y in ((0.55, 5.6), (-1.3, 7.15), (-2.7, 4.5)):
        if not clear_of_marks(b, y):
            continue
        stand.add('crew', 'joint', on_skin(kit.box(0.14, 0.14, 0.02, at=(0, 0, 0.0), bevel=0.0), b, R, y))
        stand.add('crew', 'dark', on_skin(kit.box(0.09, 0.09, 0.05, at=(0, 0, 0.02), bevel=0.004), b, R, y))


# ---------------------------------------------------------------------------------------------
# The forward modules (13): drums with a short conical shoulder aft and a flanged ring forward.

def drum(stand, y0, y1, r, paint, prev_r):
    """A module's drum: where it is wider than the one aft of it, a short conical shoulder (0.06)
    standing on a square flange ring, never a rounded bottle end."""
    sh = 0.06 if prev_r < r - 0.02 else 0.0
    rs = prev_r - 0.01 if sh else r
    pts = [(0, y0 - 0.01), (rs, y0 - 0.01)] + ([(r, y0 + sh)] if sh else []) + [(r, y1 + 0.01), (0, y1 + 0.01)]
    stand.add('crew', paint, solid(pts, FWD))



def flange(stand, y, r, paint='joint'):
    """A square bolted flange at a module's forward end: a flat band 0.05 deep, 0.03 proud, its
    corners chamfered."""
    stand.add('crew', paint, ring(r - 0.02, r + 0.03, y - 0.05, y + 0.006, 0.0, FWD))


def relief(stand, r, y0, y1, bearings, seed=0):
    """Shallow machinery on a closed wall (13): a cable tray along the module at each bearing, a
    pair of boxes beside it. All under 0.035 proud; nothing open."""
    for k, b in enumerate(bearings):
        L = y1 - y0
        stand.add('crew', 'machine', on_skin(kit.box(0.09, L, 0.022, at=(0, 0, 0.006), bevel=0.0), b, r, (y0 + y1) / 2))
        for j, (dy, w, h) in enumerate(((0.25, 0.16, 0.2), (-0.3, 0.12, 0.26))):
            side = 0.13 if (k + j + seed) % 2 else -0.13
            stand.add('crew', 'dark' if j else 'plate', on_skin(kit.box(w, h, 0.03, at=(0, 0, 0.008), bevel=0.0), b + side / r, r, (y0 + y1) / 2 + dy * L / 1.2))


def forward(stand):
    prev = M.MODULE['r']
    for name, y0, y1, r, paint in M.SPINE:
        if name == 'rings':
            stand.add('crew', 'dark', solid([(0, y0 - 0.01), (r, y0 - 0.01), (r, y1 + 0.01), (0, y1 + 0.01)], 16))   # mostly hidden under the drums
        elif name == 'dock':
            drum(stand, y0, M.DOCK['y'][0] + 0.02, r, paint, prev)
        else:
            drum(stand, y0, y1, r, paint, prev)
        if name in ('node', 'hab', 'lock'):
            flange(stand, y1, r)
        prev = r
    node_detail(stand)
    boxes_detail(stand)
    hab_detail(stand)
    neck_detail(stand)
    lock_detail(stand)
    rings_detail(stand)


def handrail(stand, b, r, ya, yb, n=4):
    stand.add('crew', 'teeth', rod(M.at(b, r + 0.06, ya), M.at(b, r + 0.06, yb), 0.011, 6))
    for i in range(n):
        y = ya + 0.03 + (yb - ya - 0.06) * i / (n - 1)
        stand.add('crew', 'joint', rod(M.at(b, r - 0.01, y), M.at(b, r + 0.06, y), 0.008, 4))


def node_detail(stand):
    r = 0.55
    stand.add('crew', 'joint', trap(r - 0.02, r + 0.02, 8.12, 8.185, 0.01, FWD))   # its aft collar against the hub
    handrail(stand, math.radians(120), r, 8.35, 9.5)
    relief(stand, r, 8.3, 9.55, (math.radians(200), math.radians(250)))
    for b in (math.radians(300), math.radians(60)):
        stand.add('crew', 'machine', on_skin(kit.box(0.2, 0.26, 0.06, at=(0, 0, 0.02), bevel=0.0), b, r, 9.2))


def boxes_detail(stand):
    """The 'boxes' module: ring frames with tie rods between them over a closed grey wall, clustered
    boxes and bottles in shallow relief between the frames."""
    r = 0.46
    frames = (9.76, 11.04)
    for y in frames:
        stand.add('crew', 'frame', trap(r - 0.02, r + 0.06, y - 0.025, y + 0.025, 0.008, FWD))
    for ya, yb in zip(frames, frames[1:]):
        for i in range(6):
            b = TAU * (i + 0.5) / 6
            stand.add('crew', 'frame', rod(M.at(b, r + 0.045, ya + 0.02), M.at(b, r + 0.045, yb - 0.02), 0.009, 4))
    # boxes and bottles between the frames, never past the frames' rim
    boxes = ((0.3, 10.1, 0.22, 0.4, 0.05), (1.1, 10.05, 0.18, 0.3, 0.04), (2.0, 10.15, 0.26, 0.36, 0.045), (3.3, 10.12, 0.2, 0.42, 0.05),
             (4.4, 10.7, 0.24, 0.42, 0.045), (5.3, 10.72, 0.2, 0.36, 0.05), (0.9, 10.75, 0.22, 0.38, 0.04), (2.7, 10.7, 0.18, 0.4, 0.05))
    for b, y, w, h, d in boxes:
        stand.add('crew', 'machine' if int(b * 10) % 2 else 'dark', on_skin(kit.box(w, h, d, at=(0, 0, d / 2 - 0.01), bevel=0.0), b, r, y))
    for b, y in ((4.0, 10.05), (1.6, 10.72)):
        p = M.at(b, r + 0.035, y)
        bm = solid([(0, -0.15), (0.035, -0.14), (0.035, 0.12), (0.015, 0.16), (0, 0.16)], 8)
        kit.move(bm, p[0], p[1], p[2])
        stand.add('crew', 'cover', bm)
    # tether anchor on the +z side
    stand.add('crew', 'joint', on_skin(kit.box(0.08, 0.1, 0.07, at=(0, 0, 0.025), bevel=0.0), 0.0, r, 10.64))


def hab_detail(stand):
    r = 0.66
    y0, y1, mid, arc = M.HAB_FOIL
    stand.add('crew', 'foil', kit.shell(kit.on_cylinder(r), mid - arc / 2, mid + arc / 2, y0, y1, depth=0.012, sink=0.01, chamfer=0.006, nu=10, nv=2))
    for y in (12.45,):                                                    # a grey band round its middle
        stand.add('crew', 'plate', trap(r - 0.01, r + 0.006, y - 0.03, y + 0.03, 0.01, FWD))
    handrail(stand, math.radians(120), r, 11.4, 13.3, 5)
    relief(stand, r, 11.3, 13.5, (math.radians(245), math.radians(300), math.radians(60)), 1)

    stand.add('crew', 'joint', on_skin(kit.box(0.08, 0.1, 0.07, at=(0, 0, 0.025), bevel=0.0), 0.0, r, 12.96))
    for b, y in ((math.radians(300), 12.9), (math.radians(60), 12.0)):
        stand.add('crew', 'machine', on_skin(kit.box(0.26, 0.3, 0.05, at=(0, 0, 0.015), bevel=0.0), b, r, y))
        stand.add('crew', 'dark', on_skin(kit.box(0.16, 0.08, 0.04, at=(0, 0.05, 0.045), bevel=0.0), b, r, y))


def neck_detail(stand):
    r = 0.44
    for y in (13.98,):
        stand.add('crew', 'frame', trap(r - 0.01, r + 0.03, y - 0.02, y + 0.02, 0.006, FWD))


def lock_detail(stand):
    r = 0.62
    handrail(stand, math.radians(150), r, 14.5, 15.8)
    relief(stand, r, 14.4, 15.85, (math.radians(210), math.radians(270)))

    collar(stand)


def collar(stand):
    """The flight airlock collar on the lock module's +z face (16, 17): a quilted conical skirt
    widening back to r 0.60, a grey ring, a dished white door with a port and a handle."""
    y = M.AIRLOCK['y']
    zf = M.AIRLOCK['z']
    rr = M.AIRLOCK['r']
    def along_z(bm):
        shipkit.aim(bm, '+z')
        return kit.move(bm, 0, y, 0)
    skirt = [(0, 0.05), (0.60, 0.05), (0.60, 0.3), (0.545, zf - 0.05), (0, zf - 0.05)]
    stand.add('crew', 'quilt', along_z(solid(skirt, SMALL)))
    stand.add('crew', 'joint', along_z(trap(rr - 0.1, rr, zf - 0.07, zf, 0.012, SMALL)))
    door = [(0, zf - 0.06), (rr - 0.09, zf - 0.06), (rr - 0.12, zf - 0.01), (0, zf - 0.024)]          # a shallow dish: rim to the dished middle
    stand.add('crew', 'hatch', along_z(solid(door, SMALL)))
    port = (-0.2, y + 0.18)
    rim = kit.lathe([(0.05, zf - 0.04), (0.08, zf - 0.04), (0.065, zf + 0.004)], segments=16, closed=True)
    shipkit.aim(rim, '+z')
    stand.add('crew', 'joint', kit.move(rim, port[0], port[1], 0))
    glass = solid([(0, zf - 0.04), (0.055, zf - 0.04), (0.055, zf - 0.012), (0, zf - 0.012)], 16)
    shipkit.aim(glass, '+z')
    stand.add('crew', 'lens', kit.move(glass, port[0], port[1], 0))
    stand.add('crew', 'joint', rod((0.1, y - 0.12, zf + 0.012), (0.28, y - 0.12, zf + 0.012), 0.012, 8))
    for x in (0.1, 0.28):
        stand.add('crew', 'joint', rod((x, y - 0.12, zf - 0.03), (x, y - 0.12, zf + 0.018), 0.01, 6))


def rings_detail(stand):
    """The ring-framed drums on the 'rings' module (13): each a drum with frame rings at both ends,
    tie rods across the gaps between them."""
    ends = []
    for yc, r, length, paint in M.SPINE_RINGS:
        y0, y1 = yc - length / 2, yc + length / 2
        if paint == 'joint':                                # a drum with two square flanges, a recessed band between
            stand.add('crew', paint, solid([(0, y0), (r, y0), (r, y0 + 0.05), (r - 0.035, y0 + 0.06),
                                            (r - 0.035, y1 - 0.06), (r, y1 - 0.05), (r, y1), (0, y1)], FWD))
        else:
            stand.add('crew', paint, solid([(0, y0), (r, y0), (r, y1), (0, y1)], FWD))
        ends.append((y0, y1, r))
    for (a0, a1, ra), (b0, b1, rb) in zip(ends, ends[1:]):
        rr = min(ra, rb) - 0.04
        for i in range(3):
            bb = TAU * i / 3 + 0.26
            stand.add('crew', 'frame', rod(M.at(bb, rr, a1 - 0.01), M.at(bb, rr, b0 + 0.01), 0.01, 4))


# ---------------------------------------------------------------------------------------------
# The docking ring and its dishes (13), the aft camera on its boom.

def dock(stand):
    y0, y1 = M.DOCK['y']
    ro, bore = M.DOCK['r'], M.DOCK['bore']
    lip = y1 - 0.075
    # the deep hollow ring: a white outer wall closed under its floor, its inner face hidden by the liner
    stand.add('crew', 'hull', kit.lathe([(0.55, y0), (ro - 0.008, y0 + 0.015), (ro - 0.008, lip), (bore + 0.02, lip),
                                          (0.55, 19.5)], segments=SEG, closed=True))
    # the thick grey rim on top
    stand.add('crew', 'joint', kit.lathe([(bore - 0.004, lip - 0.01), (ro, lip - 0.002), (ro, y1 - 0.014), (ro - 0.02, y1)], segments=SEG, closed=True))
    # the dark rubber liner: the whole bore down to the floor
    stand.add('crew', 'gasket', kit.lathe([(bore - 0.012, 19.49), (bore + 0.03, 19.49), (bore + 0.03, lip - 0.004), (bore - 0.012, lip - 0.02)], segments=SMALL, closed=True))
    stand.add('crew', 'dark', solid([(0, 19.48), (bore + 0.0, 19.48), (bore + 0.0, 19.53), (0, 19.53)], SMALL))
    # far inside, 0.24 under the lip: one square frame turned 45 degrees, a single X brace, a round boss
    yh = y1 - 0.24
    h = bore - 0.06
    c = [(0, yh, -h), (h, yh, 0), (0, yh, h), (-h, yh, 0)]
    for i in range(4):
        stand.add('crew', 'frame', bar(c[i], c[(i + 1) % 4], 0.05, 0.04))
        stand.add('crew', 'frame', bar((c[i][0] * 0.98, 19.52, c[i][2] * 0.98), (c[i][0] * 0.98, yh - 0.02, c[i][2] * 0.98), 0.04, 0.04))
    stand.add('crew', 'frame', bar(c[0], c[2], 0.035, 0.03))
    stand.add('crew', 'frame', bar(c[1], c[3], 0.035, 0.03))
    stand.add('crew', 'joint', solid([(0, yh - 0.03), (0.085, yh - 0.03), (0.085, yh + 0.025), (0.06, yh + 0.04), (0, yh + 0.04)], 16))
    # eight lugs standing on the outer wall
    for i in range(M.DOCK['lugs']):
        b = TAU * (i + 0.5) / M.DOCK['lugs']
        stand.add('crew', 'joint', on_skin(kit.box(0.08, 0.36, 0.05, at=(0, 0, 0.015), bevel=0.0), b, ro - 0.008, 19.5))
    # the two dishes on short two-rod arms
    for b in M.DISHES['bearings']:
        dish(stand, b)
    aft_camera(stand)


def bar(p0, p1, w, d):
    """A square-section bar from p0 to p1, w across and d deep: 12 triangles."""
    from mathutils import Vector
    a, b = Vector(p0), Vector(p1)
    L = (b - a).length
    bm = kit.box(w, L, d, at=(0, 0, 0), bevel=0.0)
    shipkit.along(bm, tuple((b - a).normalized()))
    m = (a + b) / 2
    return kit.move(bm, m.x, m.y, m.z)


def dish(stand, b):
    R = M.DISHES['r']
    bowl = solid([(0, -0.03), (R, 0.05), (R - 0.018, 0.062), (0.08, 0.02), (0, 0.008)], SMALL)
    stalk = shipkit.beam((0, 0.0, 0), (0, 0.13, 0), 0.008, segments=6)
    feed = solid([(0, 0.12), (0.022, 0.12), (0.022, 0.155), (0, 0.16)], 12)
    out = radial(b)
    tilt = (out[0] * 0.5, 0.85, out[2] * 0.5)
    centre = M.at(b, M.DISHES['at'], M.DISHES['y'])
    for bm, paint in ((bowl, 'dish'), (stalk, 'joint'), (feed, 'joint')):
        shipkit.along(bm, tilt)
        kit.move(bm, *centre)
        stand.add('crew', paint, bm)
    back = [centre[0] - tilt[0] * 0.03, centre[1] - tilt[1] * 0.03, centre[2] - tilt[2] * 0.03]
    for dy in (-0.05, 0.06):
        stand.add('crew', 'frame', rod(M.at(b, M.DOCK['r'] - 0.02, M.DISHES['y'] + dy), back, 0.011, 6))


def aft_camera(stand):
    """The aft camera (13): a root bracket on the ring's wall, a laced two-chord truss out to a
    hooded head just above the eye, its lens facing down the spine."""
    ex, ey, ez = M.AFTCAM
    b = math.atan2(ex, ez)
    stand.add('crew', 'machine', on_skin(kit.box(0.16, 0.42, 0.06, at=(0, 0, 0.02), bevel=0.0), b, M.DOCK['r'] - 0.008, 19.52))
    tip_hi, tip_lo = (ex, ey + 0.14, ez), (ex, ey + 0.08, ez)
    hi = M.at(b, M.DOCK['r'] + 0.03, 19.68)
    lo = M.at(b, M.DOCK['r'] + 0.03, 19.36)
    stand.add('crew', 'frame', rod(hi, tip_hi, 0.018, 6))
    stand.add('crew', 'frame', rod(lo, tip_lo, 0.018, 6))
    n = 5
    for i in range(n):
        t0, t1 = i / n, (i + 1) / n
        p = [hi[k] + (tip_hi[k] - hi[k]) * t0 for k in range(3)]
        q = [lo[k] + (tip_lo[k] - lo[k]) * t1 for k in range(3)]
        stand.add('crew', 'frame', rod(p, q, 0.008, 4))
    head = kit.box(0.16, 0.12, 0.14, at=(ex, ey + 0.12, ez), bevel=0.0)
    stand.add('crew', 'machine', head)
    hood = kit.lathe([(0.042, ey + 0.065), (0.042, ey + 0.005), (0.054, ey + 0.065)], segments=16, closed=True)
    kit.move(hood, ex, 0, ez)
    stand.add('crew', 'dark', hood)
    lens = solid([(0, ey + 0.03), (0.036, ey + 0.03), (0.04, ey + 0.065), (0, ey + 0.065)], 16)
    kit.move(lens, ex, 0, ez)
    stand.add('crew', 'lens', lens)


def side_camera(stand):
    """The flank camera: a small housing just behind and below its eye on a short strut off tank 0's
    skin, its lens facing out from the tank."""
    ex, ey, ez = M.SIDECAM
    tb = M.TANK_BEARINGS[0]
    off, tr = M.tank_at(ey)
    cx, _, cz = M.at(tb, off)
    dx, dz = ex - cx, ez - cz
    d = math.hypot(dx, dz)
    nx, nz = dx / d, dz / d
    hx, hy, hz = ex - nx * 0.08, ey - 0.07, ez - nz * 0.08
    box = kit.box(0.11, 0.11, 0.14, bevel=0.0)
    shipkit.place(box, (hx, hy, hz), (nx, 0, nz), (0, 1, 0))
    stand.add('crew', 'machine', box)
    lens = solid([(0, -0.03), (0.032, -0.03), (0.036, 0.0), (0.03, 0.012), (0, 0.012)], 16)
    shipkit.along(lens, (nx, 0, nz))
    kit.move(lens, ex - nx * 0.012, ey - 0.04, ez - nz * 0.012)
    stand.add('crew', 'lens', lens)
    skin = M.on_tank(tb, hx, hz, hy - 0.04, proud=-0.01)
    stand.add('crew', 'frame', rod(skin, (hx, hy - 0.04, hz), 0.02, 8))
    stand.add('crew', 'joint', shipkit.place(disc_z(0.045, -0.01, 0.012, 12), M.on_tank(tb, hx, hz, hy - 0.04, proud=0.0), (nx, 0, nz), (0, 1, 0)))


# ---------------------------------------------------------------------------------------------
# The Beetles (10, 11, 15): small ribbed probes nose out in U cradles on the module.

def beetle(stand, name, b, y):
    node = 'beetle_' + name
    L, rb = M.BEETLE['long'], M.BEETLE['r']
    h = L / 2
    parts = [
        ('cover', solid([(0, -h + 0.012), (rb, -h + 0.012), (rb, -0.03), (0, -0.03)], PROBE)),             # the pale body aft of the band (10, 11)
        ('dark', solid([(0, -0.036), (rb + 0.005, -0.036), (rb + 0.005, 0.036), (0, 0.036)], PROBE)),     # the dark band round its middle
        ('belt', solid([(0, 0.03), (rb, 0.03), (rb, h - 0.118), (0, h - 0.118)], PROBE)),                 # the pale body forward of it
        ('dark', solid([(0, h - 0.122), (rb - 0.003, h - 0.122), (0.042, h - 0.008), (0, h)], PROBE)),    # the dark nose cone
        ('machine', solid([(0, -h), (rb + 0.006, -h), (rb + 0.006, -h + 0.016), (0, -h + 0.016)], PROBE)),
    ]
    win = kit.box(0.034, 0.03, 0.02, bevel=0.0)
    shipkit.place(win, (0, h - 0.07, 0.074), (0, 0.5, 0.87), (0, 1, 0))
    parts.append(('lens', win))
    for deg in (20, 110, 200, 290):
        a = math.radians(deg)
        lug = kit.box(0.02, 0.04, 0.03, at=(0, 0, 0), bevel=0.0)
        shipkit.place(lug, (math.sin(a) * (rb + 0.005), -0.06, math.cos(a) * (rb + 0.005)), (math.sin(a), 0, math.cos(a)), (0, 1, 0))
        parts.append(('joint', lug))
    out = radial(b)
    pivot = M.at(b, M.BEETLE['at'], y)
    for paint, bm in parts:
        shipkit.along(bm, out)
        kit.move(bm, *pivot)
        stand.add(node, paint, bm)
    # the cradle on node 'crew': a 'joint' plate 0.30 by 0.23 standing off the module, two 'cover' clamps
    R = M.MODULE['r']
    tail = M.BEETLE['at'] - h
    stand.add('crew', 'joint', on_skin(kit.box(0.23, 0.30, 0.025, at=(0, 0, 0.005), bevel=0.0), b, R, y))
    for sx in (-1, 1):
        u = kit.box(0.035, 0.05, tail - R + 0.08, at=(sx * (rb + 0.03), 0, (tail - R + 0.08) / 2), bevel=0.0)
        u = kit.join(u, kit.box(0.05, 0.05, 0.03, at=(sx * (rb + 0.005), 0, tail - R + 0.065), bevel=0.0))
        stand.add('crew', 'cover', on_skin(u, b, R, y))
    stand.add('crew', 'cover', on_skin(kit.box(2 * rb + 0.08, 0.05, 0.025, at=(0, 0, tail - R - 0.012), bevel=0.0), b, R, y))


def build(stand):
    module(stand)
    forward(stand)
    dock(stand)
    side_camera(stand)
    for name, b, y in M.BEETLES:
        beetle(stand, name, b, y)
