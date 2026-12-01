# The TIE Fighter's cockpit pod, the ball: a hollow plated shell, the round forward viewport with
# its stepped collar, octagon and struts, the two laser muzzles, the crown (louvred slot ring,
# hatch coaming, hinged lid), the rib panels, the after boss with its six-sided well and two red
# lamps, and the underside fuel cap. Modelled on the TIE fighter (Star Wars); no markings.
#
# Frame (measures.py): metres, +z the nose, +y up, +x port; the ball's centre (0, M.CY, 0), outer
# radius M.R. Nothing of this part comes inside M.SHELL_IN of the centre, except the stern well's
# dark back (see below). Nodes: 'body' (all of it but the lid) and 'lid' (pivot M.LID_PIVOT).
#
# For the page:
# - No face is left free for a marking: the reference has none (hairline seams on a smooth skin).
# - Viewport: open path of radius M.WINDOW_R along +z; the glass is nine flat panes 6 mm thick:
#   the octagon's front at z 0.930, the eight outer panes raked back to z 0.900 at radius 0.862;
#   the struts (BAR wide, pale) stand 4.5 cm proud of it. Nothing behind the glass: a page that
#   wants the cockpit seen through it paints 'glass' see-through.
# - Hatch: open path of radius M.HATCH_HOLE about the ball's vertical axis from M.LIP down.
# - Stern well: six-sided, corner radius M.STERN_BORE, from the boss face (z -1.35) to its dark
#   back at z -1.08 (0.27 deep): that back stands about 12 cm inside the lining's radius on the
#   after pole.
# - Lamps: lens centres on M.STERN_LAMPS (paint 'lamp_stern'), each lens 3 cm proud of the skin.
# - Muzzles: dark bores on the lines through M.MUZZLES along +z, lips at z 0.90 (13 cm ahead of the
#   bolts' start points, which lie inside the bores).
import math
import random

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

C = Vector((0.0, M.CY, 0.0))
RO = M.R                                                     # the shell's outer face: one smooth skin, the seams laid on it
TOP_PLATE = M.R + 0.001                                      # the crown annulus's outer face
SLOT_W = 0.11                                                # a crown slot's width: as wide as the ribs between (frame 14), not M.CROWN_SLOT_W
BAR = 0.068                                                  # the viewport's struts and octagon bars: broad pale spokes (frames 02, 04), not M.STRUT


def sph(a, b, r):
    """The point at polar angle a from straight up, bearing b round +y from the nose, radius r."""
    return C + Vector((math.sin(a) * math.sin(b), math.cos(a), math.sin(a) * math.cos(b))) * r


def bmesh_flip(bm):
    """Turns faces right way out after a mirroring scale."""
    bmesh.ops.reverse_faces(bm, faces=bm.faces)


def to_nose(bm):
    """A lathe built about +y turned onto +z about the ball's centre."""
    kit.turn(bm, 'x', 90)
    return kit.move(bm, 0.0, M.CY, 0.0)


def to_stern(bm):
    kit.turn(bm, 'x', -90)
    return kit.move(bm, 0.0, M.CY, 0.0)


def bolt(r, h, at, axis='y'):
    """A hex bolt head h tall standing on at along axis ('y' or 'z'), sunk a third into what it sits on."""
    bm = kit.lathe([(0.0, -h / 3), (r, -h / 3), (r, h), (0.0, h)], segments=6)
    if axis == 'z':
        kit.turn(bm, 'x', 90)
    return kit.move(bm, *at)


def arc(r0, r1, steps, rho):
    """Points (r, h) on a sphere of radius rho from radius r0 to r1 (h >= 0)."""
    out = []
    for i in range(steps + 1):
        r = r0 + (r1 - r0) * i / steps
        out.append((r, math.sqrt(max(0.0, rho * rho - r * r))))
    return out


def shell():
    """The pressure shell about the z axis, one smooth skin: open at the viewport (r 0.90) and aft
    (r 0.42), the hatch hole and the crown's slots carved through it."""
    front, back = 0.90, 0.42
    outer = []
    a0 = math.pi - math.asin(back / RO)
    a1 = math.asin(front / RO)
    for i in range(15):
        a = a0 + (a1 - a0) * i / 14
        outer.append((RO * math.sin(a), RO * math.cos(a)))
    inner = []
    b0 = math.asin(front / M.SHELL_IN)
    b1 = math.pi - math.asin(back / M.SHELL_IN)
    for i in range(3):
        a = b0 + (b1 - b0) * i / 2
        inner.append((M.SHELL_IN * math.sin(a), M.SHELL_IN * math.cos(a)))
    bm = to_nose(kit.lathe(outer + inner, segments=32, closed=True))
    hole = kit.cylinder(M.HATCH_HOLE + 0.02, 0.8, at=(0.0, M.LIP + 0.1, 0.0), segments=32, bevel=0.0)
    bm = kit.carve(bm, hole)
    return kit.carve(bm, kit.join(*[slot_cutter(k) for k in range(M.CROWN_SLOTS)]))


def seams():
    """Hairline seams laid on the smooth shell (frame 14: plates about 0.6 m, staggered rows), a
    few panels toned, all kept off the openings, the fittings and the pylons' roots."""
    surf = kit.on_sphere(RO, tuple(C))
    v0 = -math.pi / 2 + math.asin((M.FUEL_CAP['r'] - 0.04) / M.R)
    v1 = math.pi / 2 - M.CROWN_TO - 0.012
    got = shipkit.seamed(surf, 0.0, 2 * math.pi, v0, v1, panel_size=(0.70, 0.56), width=0.008, seed=14, tones=0.08)
    out = {}
    for key in ('seams', 'tones'):
        bm = got[key]
        drop = [f for f in bm.faces if blocked((f.calc_center_median() - C).normalized())]
        bmesh.ops.delete(bm, geom=drop, context='FACES')
        out[key] = bm
    return out['seams'], out['tones']


def slot_dir(k):
    b = (k + 0.5) * 2 * math.pi / M.CROWN_SLOTS
    a = 0.5 * (M.CROWN_FROM + M.CROWN_TO)
    d = (sph(a, b, 1.0) - C).normalized()
    return d


def slot_cutter(k, grow=0.0):
    d = slot_dir(k)
    long = M.R * (M.CROWN_TO - M.CROWN_FROM - 0.035)
    bm = kit.box(SLOT_W + grow, long + grow, 0.14, at=(0.0, 0.0, 0.07), bevel=0.0)
    return shipkit.place(bm, C + d * 1.222, d)


def crown():
    """The louvred slot band, the annular plate inside it and the hatch coaming."""
    a0, a1 = M.CROWN_FROM + 0.005, M.CROWN_TO - 0.005
    lo, hi = 1.255, M.R + 0.014
    pts = []
    n = 5
    for i in range(n + 1):
        a = a1 + (a0 - a1) * i / n
        rho = hi - (0.006 if i in (0, n) else 0.0)
        pts.append((rho * math.sin(a), M.CY + rho * math.cos(a)))
    for i in range(2):
        a = a0 + (a1 - a0) * i
        pts.append((lo * math.sin(a), M.CY + lo * math.cos(a)))
    band = kit.lathe(pts, segments=24, closed=True)
    band = kit.carve(band, kit.join(*[slot_cutter(k, 0.006) for k in range(M.CROWN_SLOTS)]))
    floors = []
    for k in range(M.CROWN_SLOTS):
        d = slot_dir(k)
        long = M.R * (M.CROWN_TO - M.CROWN_FROM - 0.035)
        f = kit.box(SLOT_W - 0.008, long - 0.008, 0.008, at=(0.0, 0.0, 0.001), bevel=0.0)
        floors.append(shipkit.place(f, C + d * 1.222, d))
    # the annular plate between the coaming and the band
    b0, b1 = math.asin(0.525 / M.R), M.CROWN_FROM - 0.012
    ring = []
    for i in range(3):
        a = b1 + (b0 - b1) * i / 2
        rho = TOP_PLATE - (0.004 if i in (0, 2) else 0.0)
        ring.append((rho * math.sin(a), M.CY + rho * math.cos(a)))
    for a in (b0, b1):
        ring.append((1.258 * math.sin(a), M.CY + 1.258 * math.cos(a)))
    annulus = kit.lathe(ring, segments=24, closed=True)
    # the coaming: a rim round the hole, its top at LIP, no wider than HATCH_COAMING
    h, w = M.HATCH_HOLE, M.HATCH_COAMING
    coaming = kit.lathe([(h, M.LIP - 0.035), (w, M.LIP - 0.047), (w, M.LIP - 0.012), (w - 0.008, M.LIP - 0.004),
                         (w - 0.02, M.LIP), (h + 0.008, M.LIP), (h, M.LIP - 0.008)], segments=24, closed=True)
    return band, kit.join(*floors), annulus, coaming


def lid_parts():
    """The lid, shut on the coaming: a low stepped dome, hinge barrel forward, latch aft, bolts."""
    L = M.LIP
    r = M.HATCH_LID
    dome = kit.lathe([(0.0, L + 0.004), (r - 0.004, L + 0.004), (r, L + 0.010), (r, L + 0.026), (r - 0.012, L + 0.034),
                      (0.40, L + 0.036), (0.385, L + 0.048), (0.24, L + 0.062), (0.0, L + 0.070)], segments=20)
    bolts = []
    for k in range(4):
        b = (k + 0.5) * 2 * math.pi / 4
        bolts.append(bolt(0.012, 0.012, (0.42 * math.sin(b), L + 0.036, 0.42 * math.cos(b))))
    x0, hz = 0.0, M.HATCH_HINGE
    barrel = kit.cylinder(0.022, 0.34, at=(0.0, L + 0.022, hz - 0.012), axis='x', segments=12, bevel=0.004)
    latch = kit.box(0.12, 0.03, 0.05, at=(0.0, L + 0.03, -r + 0.015), bevel=0.006)
    grip = shipkit.beam((-0.05, L + 0.075, -0.30), (0.05, L + 0.075, -0.30), 0.012)
    posts = [shipkit.beam((s * 0.05, L + 0.05, -0.30), (s * 0.05, L + 0.082, -0.30), 0.010) for s in (-1, 1)]
    return dome, kit.join(*bolts), kit.join(barrel, latch, grip, *posts)


def hinge_body():
    """The two hinge knuckles on the coaming either side of the lid's barrel, and the latch keeper."""
    L, hz = M.LIP, M.HATCH_HINGE
    parts = [kit.box(0.06, 0.05, 0.07, at=(s * 0.21, L, hz - 0.005), bevel=0.006) for s in (-1, 1)]
    parts.append(kit.box(0.10, 0.04, 0.04, at=(0.0, L - 0.025, -M.HATCH_HOLE - 0.03), bevel=0.005))
    return kit.join(*parts)


def pane(poly, thick):
    """A closed flat pane: poly its front outline (Vectors, counter-clockwise seen from the
    front), the back thick behind along -z."""
    bm = bmesh.new()
    f = [bm.verts.new(p) for p in poly]
    b = [bm.verts.new(p - Vector((0.0, 0.0, thick))) for p in poly]
    bm.faces.new(f)
    bm.faces.new(list(reversed(b)))
    n = len(poly)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((f[j], f[i], b[i], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


GLASS_OCT_Z = 0.930                                          # the central pane's front face, flat
GLASS_RIM_Z = 0.900                                          # the outer panes' front at the frame: raked back 3 cm, a shallow faceted cone
GLASS_RIM_R = 0.862                                          # where the outer panes run into the collar's inner wall


def viewport():
    """A double-stepped collar bevelled into the sphere; nine panes set back, the octagon flat and
    the eight outer panes raked back to the frame so each mirrors its own piece of the hall; the
    octagon and struts as broad bevelled bars standing 4.5 cm proud of the glass and running into
    the collar; bolt heads at the sixteen joints."""
    face = M.WINDOW_Z + M.WINDOW_PROUD
    o = M.WINDOW_COLLAR - 0.005
    collar = to_nose(kit.lathe([(0.85, 0.875), (o, 0.795), (o, 0.828), (o - 0.022, 0.868), (0.932, 0.902),
                                (0.928, 0.934), (0.902, 0.946), (0.886, face), (0.864, face),
                                (0.85, 0.955)], segments=36, closed=True))
    corners = []
    for k in range(8):
        t = M.OCTAGON_TURN + k * math.pi / 4
        corners.append(t)
    oct_pts = [Vector((M.OCTAGON * math.sin(t), M.CY + M.OCTAGON * math.cos(t), GLASS_OCT_Z)) for t in corners]
    panes = [pane(list(reversed(oct_pts)), 0.006)]
    din = M.OCTAGON * math.cos(math.pi / 8)
    dout = GLASS_RIM_R * math.cos(math.pi / 8)
    for k in range(8):
        t0, t1 = corners[k], corners[k] + math.pi / 4
        mid = t0 + math.pi / 8
        pts = [oct_pts[k]]
        for i in range(7):
            s = t0 + (t1 - t0) * i / 6
            d = GLASS_RIM_R * math.cos(s - mid)
            z = GLASS_OCT_Z + (GLASS_RIM_Z - GLASS_OCT_Z) * (d - din) / (dout - din)
            pts.append(Vector((GLASS_RIM_R * math.sin(s), M.CY + GLASS_RIM_R * math.cos(s), z)))
        pts.append(oct_pts[(k + 1) % 8])
        panes.append(pane(pts, 0.006))
    up, down = 0.045, 0.010                                  # a bar's top over the glass, and how far it sinks behind it

    def bar(p, q, stretch):
        dx, dy, dz = q.x - p.x, q.y - p.y, q.z - p.z
        ln = math.hypot(dx, dy)
        bm = kit.box(ln + stretch, BAR, up + down, at=(0.0, 0.0, 0.5 * (up - down)), bevel=0.014)
        kit.turn(bm, 'y', math.degrees(math.atan2(-dz, ln)))
        kit.turn(bm, 'z', math.degrees(math.atan2(dy, dx)))
        return kit.move(bm, 0.5 * (p.x + q.x), 0.5 * (p.y + q.y), 0.5 * (p.z + q.z))

    bars = []
    for k in range(8):
        t = corners[k]
        rim = Vector((0.876 * math.sin(t), M.CY + 0.876 * math.cos(t), GLASS_RIM_Z + 0.004))
        bars.append(bar(oct_pts[k], oct_pts[(k + 1) % 8], BAR * 0.42))
        bars.append(bar(oct_pts[k], rim, 0.0))
    bolts = []
    for k, t in enumerate(corners):
        p = oct_pts[k]
        bolts.append(bolt(0.016, 0.012, (p.x, p.y, p.z + up), 'z'))
        bolts.append(bolt(0.014, 0.011, (0.875 * math.sin(t), M.CY + 0.875 * math.cos(t), face), 'z'))
    return collar, kit.join(*panes), kit.join(*bars), kit.join(*bolts)


def inner_cut():
    return kit.ball(M.SHELL_IN + 0.012, at=tuple(C), segments=48, rings=24)


def muzzles():
    """The two laser muzzles under the window: pale collars faired into the chin, a groove ring,
    a bevelled 24-sided lip and a recessed dark bore."""
    mc, mr = M.MUZZLE_COLLAR, M.MUZZLE_R
    pale, dark = [], []
    for mx, my, mz in M.MUZZLES:
        bm = kit.lathe([(0.0, 0.62), (mc + 0.03, 0.62), (mc + 0.03, 0.735), (mc, 0.80), (mc, 0.891), (mc - 0.009, 0.90),
                        (mr + 0.018, 0.90), (mr + 0.010, 0.893), (mr + 0.010, 0.82), (0.0, 0.82)], segments=24)
        kit.turn(bm, 'x', 90)
        kit.move(bm, mx, my, 0.0)
        pale.append(kit.carve(bm, kit.ball(M.SHELL_IN + 0.022, at=tuple(C), segments=24, rings=12)))
        bore = kit.lathe([(0.0, 0.815), (mr + 0.013, 0.815), (mr + 0.013, 0.884), (mr, 0.884), (mr, 0.835),
                          (0.0, 0.835)], segments=16)
        kit.turn(bore, 'x', 90)
        dark.append(kit.move(bore, mx, my, 0.0))
    return kit.join(*pale), kit.join(*dark)


def stern():
    """The after boss (frame 14): a stepped ring where it meets the ball, a short straight-walled
    drum, a crisp 2 cm chamfer, a broad flat face, a ring of bolts and the
    deep six-sided well with its dark liner."""
    face = M.R + M.STERN_RISE
    pts = [(0.0, 1.222)]
    for r in (0.30, 0.46):
        pts.append((r, math.sqrt(1.222 ** 2 - r * r)))
    pts += [(0.655, math.sqrt(M.R ** 2 - 0.655 ** 2) - 0.012), (0.655, 1.112), (0.645, 1.124), (0.570, 1.124),
            (0.560, 1.132), (0.540, 1.330),
            (0.520, face), (0.275, face), (0.262, face - 0.010), (0.0, face - 0.010)]
    boss = to_stern(kit.lathe(pts, segments=32))
    bore = kit.cylinder(M.STERN_BORE + 0.02, 0.6, at=(0.0, 0.0, 0.0), axis='y', segments=6, bevel=0.0)
    kit.turn(bore, 'y', 30)
    kit.turn(bore, 'x', -90)
    kit.move(bore, 0.0, M.CY, -face)
    boss = kit.carve(boss, bore)
    depth = 0.27                                             # the well's dark liner, a six-sided cup sunk into the bore's walls
    top = face - 0.014                                       # just under the face's recess, so the hole's edge reads dark
    cup = kit.lathe([(0.0, face - depth - 0.012), (M.STERN_BORE + 0.03, face - depth - 0.012), (M.STERN_BORE + 0.03, top),
                     (M.STERN_BORE, top), (M.STERN_BORE, face - depth), (0.0, face - depth)], segments=6, start=math.radians(30))
    cup = to_stern(cup)
    bolts = []
    for k in range(8):
        b = (k + 0.5) * 2 * math.pi / 8
        bolts.append(bolt(0.016, 0.012, (0.43 * math.sin(b), M.CY + 0.43 * math.cos(b), face), 'z'))   # mirrored aft below
    nuts = kit.join(*bolts)
    kit.scale(nuts, z=-1.0)
    bmesh_flip(nuts)
    return boss, cup, nuts


def lamps():
    bez, lens = [], []
    for p in M.STERN_LAMPS:
        at = Vector(p)
        n = (at - C).normalized()
        b = kit.lathe([(0.0, -0.03), (0.075, -0.03), (0.075, 0.016), (0.066, 0.030), (M.STERN_LAMP_R + 0.010, 0.032),
                       (M.STERN_LAMP_R + 0.004, 0.022), (0.0, 0.022)], segments=12)
        kit.turn(b, 'x', 90)
        bez.append(shipkit.place(b, at, n))
        g = kit.lathe([(0.0, 0.012), (M.STERN_LAMP_R + 0.002, 0.012), (M.STERN_LAMP_R + 0.002, 0.028), (M.STERN_LAMP_R - 0.01, 0.036),
                       (0.0, 0.038)], segments=10)
        kit.turn(g, 'x', 90)
        lens.append(shipkit.place(g, at, n))
    return kit.join(*bez), kit.join(*lens)


def fuel_cap():
    y = M.CY
    r = M.FUEL_CAP['r']
    cap = kit.lathe([(0.0, y - 1.290), (0.25, y - 1.286), (0.33, y - 1.278), (r, y - 1.255), (r + 0.002, y - 1.200),
                     (0.0, y - 1.222)], segments=16)
    plug = kit.lathe([(0.0, y - 1.302), (0.11, y - 1.302), (0.125, y - 1.292), (0.125, y - 1.28), (0.0, y - 1.28)], segments=12)
    bolts = []
    for k in range(6):
        b = (k + 0.5) * 2 * math.pi / 6
        bm = bolt(0.014, 0.012, (0.0, 0.0, 0.0))
        kit.scale(bm, y=-1.0)
        bmesh_flip(bm)
        bolts.append(kit.move(bm, 0.30 * math.sin(b), y - 1.282, 0.30 * math.cos(b)))
    return cap, kit.join(plug, *bolts)


def rib_panels():
    """On each upper after flank a pale raised plate with parallel ribs across it (frame 14):
    a chamfered base plate sunk into the skin and M.RIBS['count'] ribs standing on it."""
    plates, ribs = [], []
    a, b0, w, h = M.RIBS['a'], M.RIBS['b'], M.RIBS['w'], M.RIBS['h']
    for s in (-1, 1):
        nose = Vector((math.sin(a) * math.sin(b0) * s, math.sin(a) * math.cos(b0), math.cos(a)))
        at = C + nose * M.R
        plates.append(shipkit.place(kit.box(w, h, 0.05, at=(0.0, 0.0, 0.0), bevel=0.008), at, nose))
        rs = []
        for i in range(M.RIBS['count']):
            yy = -h / 2 + 0.03 + (h - 0.06) * i / (M.RIBS['count'] - 1)
            rs.append(kit.box(w - 0.04, 0.018, 0.05, at=(0.0, yy, 0.025), bevel=0.0))
        ribs.append(shipkit.place(kit.join(*rs), at, nose))
    return kit.join(*plates), kit.join(*ribs)


def blocked(d):
    """Whether a unit direction from the centre falls on a fitting the plates must keep off."""
    x, y, z = d.x * M.R, d.y * M.R, d.z * M.R
    if d.z > math.cos(math.asin((M.WINDOW_COLLAR - 0.04) / M.R)):
        return True
    if -d.z > math.cos(math.asin((M.STERN_BOSS - 0.04) / M.R)):
        return True
    if d.y > math.cos(M.CROWN_TO + 0.01) or -d.y > math.cos(math.asin((M.FUEL_CAP['r'] - 0.04) / M.R)):
        return True
    if abs(x) > M.SIDE_CLEAR['x'] - 0.02 and abs(y) < M.SIDE_CLEAR['y'] + 0.02 and abs(z) < M.SIDE_CLEAR['z'] + 0.02:
        return True
    for p in M.MUZZLES:
        if (d - (Vector(p) - C).normalized()).length < (M.MUZZLE_COLLAR + 0.03) / M.R:
            return True
    for p in M.STERN_LAMPS:
        if (d - (Vector(p) - C).normalized()).length < 0.085 / M.R:
            return True
    a, b0 = M.RIBS['a'], M.RIBS['b']
    for s in (-1, 1):
        q = Vector((math.sin(a) * math.sin(b0) * s, math.sin(a) * math.cos(b0), math.cos(a)))
        if (d - q).length < 0.24 / M.R:
            return True
    return False


def hatches():
    """Two small flush access hatches low on the after quarters, either side of the boss (frame
    14's fittings there): a thin raised frame, the door inside it, a hinge and two latches."""
    frames, doors, hw = [], [], []
    for s in (-1, 1):
        u, v = math.pi + s * 0.66, -0.16
        d = Vector((math.sin(u) * math.cos(v), math.sin(v), math.cos(u) * math.cos(v)))
        h = shipkit.hatch(0.22, 0.17, rim=0.016, depth=0.008, latches=1)
        at = C + d * (M.R - 0.003)
        frames.append(shipkit.place(h['frame'], at, d))
        doors.append(shipkit.place(h['door'], at, d))
        hw.append(shipkit.place(h['hardware'], at, d))
    return kit.join(*frames), kit.join(*doors), kit.join(*hw)


def build(stand):
    body = 'body'
    stand.add(body, 'hull', shell())
    sm, tn = seams()
    stand.add(body, 'seam', sm)
    stand.add(body, 'plate', tn)
    band, floors, annulus, coaming = crown()
    stand.add(body, 'plate', band)
    stand.add(body, 'dark', floors)
    stand.add(body, 'hull', annulus)
    stand.add(body, 'plate', coaming)
    stand.add(body, 'metal', hinge_body())
    collar, glass, bars, bolts = viewport()
    stand.add(body, 'hull', collar)
    stand.add(body, 'glass', glass)
    stand.add(body, 'hull', bars)
    stand.add(body, 'bright', bolts)
    pale, bores = muzzles()
    stand.add(body, 'hull', pale)
    stand.add(body, 'dark', bores)
    boss, cup, nuts = stern()
    stand.add(body, 'hull', boss)
    stand.add(body, 'dark', cup)
    stand.add(body, 'metal', nuts)
    bez, lens = lamps()
    stand.add(body, 'plate', bez)
    stand.add(body, 'lamp_stern', lens)
    cap, fit = fuel_cap()
    stand.add(body, 'plate', cap)
    stand.add(body, 'metal', fit)
    rplates, ribs = rib_panels()
    stand.add(body, 'plate', rplates)
    stand.add(body, 'hull', ribs)
    hf, hd, hh = hatches()
    stand.add(body, 'plate', hf)
    stand.add(body, 'hull', hd)
    stand.add(body, 'metal', hh)
    dome, lbolts, hw = lid_parts()
    stand.add('lid', 'plate', dome)
    stand.add('lid', 'metal', lbolts)
    stand.add('lid', 'metal', hw)
