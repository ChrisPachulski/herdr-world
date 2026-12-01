# The Twinhull's two catamaran hulls, modelled for her Blender hull: the port hull on x = +HULL_X and
# the starboard on x = -HULL_X, each one continuous smooth skin from the transom (STERN) to the
# stem head (STEM) lofted through measures.hull_outline(z), its outboard deck edge rounded, closed
# by a flat deck at ROOF, the transom and a narrow stem face. Openings are sunk into that skin with
# their reveals and back walls (windows, round ports, the side hatch, the louvred vents, the bow's
# oval cut-out and fairleads, the gear wells, the aft lift nozzles' throats); fittings stand on it
# (stripes, strakes, keel and stem bars, stem-head fairings and lamp masts, cleats, rims, hatches,
# grab rails, lamp housings). Everything is on node 'body'.
#
# Frame: the contract's, metres, +z the nose, +y up, the hangar deck at y = 0, +x port.
#
# For the page:
# - Livery faces left clear (middle (x, y, z), long by high, facing): each bow outboard
#   (+-3.8, 4.55, 6.9) 2.0 by 0.67 facing out; each bow inboard (+-3.8, 3.9, 6.05) 1.65 by 0.55
#   facing in; each upper flank outboard (+-3.8, 4.88, -1.0) 4.4 by 0.55; each flank astern
#   outboard (+-3.8, 4.3, -6.95) 0.8 square; the starboard placard (-3.8, 4.1, 3.85) 0.62 by
#   0.31; each transom (+-3.8, 4.77, -8.2) 0.75 by 0.15 facing aft.
# - Paints the page's painted sheets go on by vertex position: 'flank' (outboard skins over BOOT,
#   transoms, stem faces), 'inner' (inboard skins over BOOT), 'boot' (both faces under BOOT, the
#   bilge and keel), 'deck' (the decks). The boot line is a level cut at y = BOOT.
# - The inboard skin is cut away in the bay doors (z BAY_DOOR_Z, y BAY_DOOR_Y) on both hulls.
# - The lift nozzles' glowing faces at y KEEL - 0.01, r LIFT['r'], are left clear; the nav lamps'
#   beads go on the housings at NAV 'port', 'starboard' and 'stern', and on the masts' tops at
#   NAV 'stem' (the mast ends 0.04 under it).
# - The fore lift nozzles (z 4.0) lie inside the fore gear wells (z 3.55 to 5.05) in measures.py:
#   no rim is built there, the well's mouth is the nozzle's opening.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

EDGE_R = 0.055                                  # the outboard deck edge's radius
BILGE = [1, 5, 9, 13, 16, 19, 20, 21]             # hull_outline's points kept (keel edge to deck edge)
SINK = 0.004                                    # how far a fitting's foot goes under the skin


def zs_of(z0, z1, bow=2):
    """Stations from z0 to z1 on the skin's rings (every bow-th ring forward of 5.0, and the
    stations' own z, where the hull's width changes its rate)."""
    grid = [z for i, z in enumerate(RINGS) if z <= 5.0 or (i - RINGS.index(5.0)) % bow == 0] + [s[0] for s in M.STATIONS]
    return sorted(set([z0, z1] + [z for z in grid if z0 + 0.05 < z < z1 - 0.05]))


RINGS = sorted(set([M.STERN, -7.9, -7.6, -7.0, -6.8, -5.3, -2.82, -1.98, 0.7, 3.5, 5.0] +
                   [round(5.0 + 0.25 * i, 3) for i in range(1, 17)] + [s[0] for s in M.STATIONS] + [M.STEM]))


def sx(cx, o, z, y, off=0.0):
    """x of a point off the skin of the hull on cx, o 1 its outboard face, -1 its inboard."""
    return cx + o * (1 if cx > 0 else -1) * (M.half_at(z, y) + off)


def loft(loops, cap=True, cyclic=False):
    """Quads between consecutive closed loops of points (equal counts); cap closes the ends,
    cyclic joins the last loop to the first (a ring's section swept round)."""
    bm = bmesh.new()
    vs = [[bm.verts.new(Vector(p)) for p in loop] for loop in loops]
    n = len(vs[0])
    pairs = list(zip(vs, vs[1:])) + ([(vs[-1], vs[0])] if cyclic else [])
    for a, b in pairs:
        for j in range(n):
            bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
    if cap and not cyclic:
        for loop in (vs[0], vs[-1]):
            bm.faces.new(loop)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def rrect(w, h, r, seg=3):
    """A rounded rectangle w (along z) by h (y), corners r, as (dz, dy) anticlockwise."""
    pts = []
    for cz, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(seg + 1):
            a = math.radians(a0 + 90 * k / seg)
            pts.append((cz + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def oval(a, b, n=24):
    return [(a * math.cos(math.tau * k / n), b * math.sin(math.tau * k / n)) for k in range(n)]


def on_skin(cx, o, z, y, pts, off):
    return [(sx(cx, o, z + dz, y + dy, off), y + dy, z + dz) for dz, dy in pts]


def pocket(cx, o, z, y, pts, depth):
    """A cutter: the outline pushed from depth under the skin to well outside it."""
    return loft([on_skin(cx, o, z, y, pts, -depth), on_skin(cx, o, z, y, pts, 0.3)])


def ring(cx, o, z, y, inner, outer, proud, sink=0.02):
    """A frame on the skin between two matching outlines: its top proud of the skin, its feet
    sunk, its inner wall running down into the reveal."""
    mid = [((a + b) / 2, (c + d) / 2) for (a, c), (b, d) in zip(outer, inner)]
    return loft([on_skin(cx, o, z, y, outer, -sink), on_skin(cx, o, z, y, mid, proud),
                 on_skin(cx, o, z, y, inner, -sink)], cap=False, cyclic=True)


def band(cx, o, ylo, yhi, z0, z1, proud, taper=0.4):
    """A thin band on the skin between section heights ylo and yhi carried with the sheer, its
    ends run out into the skin."""
    zs = zs_of(z0, z1)
    zs = sorted(set(zs + [z0 + taper, z1 - taper]))
    loops = []
    for z in zs:
        t = min(1.0, (z - z0) / taper, (z1 - z) / taper)
        t = 0.08 + 0.92 * math.sin(t * math.pi / 2)
        lo, hi = M.sheer(z, ylo), M.sheer(z, yhi)
        mid, half = (lo + hi) / 2, (hi - lo) / 2 * t
        p = proud * t
        loops.append([(sx(cx, o, z, mid - half, -SINK), mid - half, z), (sx(cx, o, z, mid - half, p), mid - half, z),
                      (sx(cx, o, z, mid + half, p), mid + half, z), (sx(cx, o, z, mid + half, -SINK), mid + half, z)])
    return loft(loops)


def strake(cx, o, ysec, z0, z1, r, sides=8, step=None):
    """A half-round bar along the skin at section height ysec, its ends tapered."""
    zs = zs_of(z0, z1, bow=3)
    loops = []
    for z in zs:
        t = min(1.0, (z - z0) / 0.3, (z1 - z) / 0.3)
        rr = r * (0.25 + 0.75 * max(0.0, t))
        yc = M.sheer(z, ysec)
        loop = []
        for k in range(sides // 2 + 1):
            a = -math.pi / 2 + math.pi * k / (sides // 2)
            dy, dx = rr * math.sin(a), rr * math.cos(a)
            loop.append((sx(cx, o, z, yc + dy, dx - SINK), yc + dy, z))
        loops.append(loop)
    return loft(loops)


def skin(cx):
    """One hull's closed skin."""
    s = 1 if cx > 0 else -1
    loops = []
    for z in RINGS:
        line = M.hull_outline(z)
        half = [line[i] for i in BILGE]
        xe, ye = half[-1]
        r = min(EDGE_R, xe * 0.6)
        arc = [(xe - r + r * math.cos(a), ye - r + r * math.sin(a)) for a in (0.0, math.pi / 4, math.pi / 2)]
        out = [(cx + s * x, y, z) for x, y in half[:-1] + arc]
        inn = [(cx - s * x, y, z) for x, y in half]
        loops.append(list(reversed(out)) + [(cx, line[0][1], z)] + inn)
    return loft(loops)


class Pocket:
    """A sunk opening: where its faces are and what they are painted. test(c) holds for the
    median of a face in the pocket; every vertex of such a face must also lie in the pocket's
    outline (inside), so a big skin facet whose median happens to fall in it stays skin."""
    def __init__(self, test, back, wall, axis, inside=None):
        self.test, self.back, self.wall, self.axis = test, back, wall, axis
        self.inside = inside

    def holds(self, f):
        if not self.test(f.calc_center_median()):
            return False
        return self.inside is None or all(self.inside(v.co) for v in f.verts)


def deeper(cx, o, c, by=0.008):
    """True where the point c lies under the skin of the hull's face o by more than by."""
    return M.half_at(c.z, c.y) - abs(c.x - cx) > by


def build(stand):
    add = stand.add
    for cx in (M.HULL_X, -M.HULL_X):
        port = cx > 0
        s = 1 if port else -1
        body = skin(cx)
        cutters, pockets = [], []

        # Cabin windows (port) or round ports and the side hatch (starboard), outboard.
        if port:
            w, h = 0.4, M.WINDOW_BAND[1] - M.WINDOW_BAND[0]
            wy = sum(M.WINDOW_BAND) / 2
            for z in M.CABIN_WINDOWS:
                cutters.append(pocket(cx, 1, z, wy, rrect(w, h, 0.1, 1), 0.035))
                add('body', 'rim', ring(cx, 1, z, wy, rrect(w - 0.03, h - 0.03, 0.085, 2), rrect(w + 0.12, h + 0.12, 0.16, 2), 0.024))
                inside = lambda c, z=z: abs(c.z - z) < w / 2 + 0.003 and abs(c.y - wy) < h / 2 + 0.003
                pockets.append(Pocket(lambda c, i=inside: i(c) and deeper(cx, 1, c), 'window', 'rim', 'x', inside))
        else:
            for z in M.PORTS:
                cutters.append(pocket(cx, 1, z, M.PORT_Y, oval(0.18, 0.18, 12), 0.035))
                add('body', 'rim', ring(cx, 1, z, M.PORT_Y, oval(0.17, 0.17, 20), oval(0.25, 0.25, 20), 0.024))
                inside = lambda c, z=z: math.hypot(c.z - z, c.y - M.PORT_Y) < 0.183
                pockets.append(Pocket(lambda c, i=inside: i(c) and deeper(cx, 1, c), 'window', 'rim', 'x', inside))
            hz, hy, hr = M.SIDE_HATCH['z'], M.SIDE_HATCH['y'], M.SIDE_HATCH['r']
            cutters.append(pocket(cx, 1, hz, hy, oval(hr - 0.06, hr - 0.06, 24), 0.05))
            inside = lambda c: math.hypot(c.z - hz, c.y - hy) < hr - 0.057
            pockets.append(Pocket(lambda c, i=inside: i(c) and deeper(cx, 1, c), 'door', 'rim', 'x', inside))
            add('body', 'rim', ring(cx, 1, hz, hy, oval(hr - 0.075, hr - 0.075), oval(hr + 0.07, hr + 0.07), 0.05))
            # The door: a dished disc in the reveal, an inner ring on it.
            door = loft([on_skin(cx, 1, hz, hy, oval(hr - 0.07, hr - 0.07, 24), -0.045),
                         on_skin(cx, 1, hz, hy, oval(hr - 0.07, hr - 0.07, 24), -0.018),
                         on_skin(cx, 1, hz, hy, oval(hr - 0.2, hr - 0.2, 24), -0.024)])
            add('body', 'door', door)
            add('body', 'trim', ring(cx, 1, hz, hy, oval(0.28, 0.28, 16), oval(0.32, 0.32, 16), 0.012 - 0.024, sink=0.03))
            # Hinge block forward, chrome handle aft, the step on its struts, grab rail, corner marks.
            xs = sx(cx, 1, hz + hr + 0.08, hy, 0.0)
            hinge = kit.box(0.05, 0.36, 0.12, at=(xs - 0.012, hy, hz + hr + 0.03), bevel=0.008)
            add('body', 'trim', hinge)
            add('body', 'chrome', shipkit.beam((sx(cx, 1, hz - 0.3, hy, 0.0) - 0.035, hy - 0.09, hz - 0.3), (sx(cx, 1, hz - 0.3, hy, 0.0) - 0.035, hy + 0.09, hz - 0.3), 0.012, segments=6))
            for dy in (-0.09, 0.09):
                add('body', 'chrome', shipkit.beam((sx(cx, 1, hz - 0.3, hy, -0.02), hy + dy, hz - 0.3), (sx(cx, 1, hz - 0.3, hy, 0.0) - 0.035, hy + dy, hz - 0.3), 0.009, segments=6))
            sy = hy - hr - 0.25
            x0 = sx(cx, 1, hz, sy, 0.0)
            add('body', 'tread', kit.box(0.3, 0.04, 0.64, at=(x0 - 0.15 + 0.004, sy, hz), bevel=0.008))
            for dz in (-0.22, 0.22):
                add('body', 'trim', shipkit.beam((x0 + 0.01, sy - 0.24, hz + dz), (x0 - 0.26, sy - 0.02, hz + dz), 0.02, segments=6))
            gz = hz - 0.82
            for yy in (hy - 0.42, hy + 0.42):
                add('body', 'yellow', shipkit.beam((sx(cx, 1, gz, yy, -0.01), yy, gz), (sx(cx, 1, gz, yy, 0.07), yy, gz), 0.014, segments=5))
            add('body', 'yellow', shipkit.beam((sx(cx, 1, gz, hy - 0.45, 0.07), hy - 0.45, gz), (sx(cx, 1, gz, hy + 0.45, 0.07), hy + 0.45, gz), 0.016, segments=6))
            for dz, dy in ((0.5, 0.5), (-0.5, 0.5), (0.5, -0.5), (-0.5, -0.5)):
                pts = [(dz - 0.06, dy - 0.06), (dz + 0.06, dy - 0.06), (dz + 0.06, dy + 0.06), (dz - 0.06, dy + 0.06)]
                add('body', 'yellow', loft([on_skin(cx, 1, hz, hy, pts, -SINK), on_skin(cx, 1, hz, hy, pts, 0.013)]))

        # Louvred vents in pairs, both hulls outboard.
        for vz, vy in M.VENTS:
            vw, vh = 0.76, 0.36
            cutters.append(pocket(cx, 1, vz, vy, rrect(vw - 0.04, vh - 0.04, 0.012, 1), 0.04))
            inside = lambda c, vz=vz, vy=vy: abs(c.z - vz) < vw / 2 - 0.017 and abs(c.y - vy) < vh / 2 - 0.017
            pockets.append(Pocket(lambda c, i=inside: i(c) and deeper(cx, 1, c), 'bezel', 'bezel', 'x', inside))
            add('body', 'trim', ring(cx, 1, vz, vy, rrect(vw - 0.039, vh - 0.039, 0.012, 1), rrect(vw + 0.02, vh + 0.02, 0.03, 1), 0.02))
            mul = [(-0.02, -vh / 2 + 0.02), (0.02, -vh / 2 + 0.02), (0.02, vh / 2 - 0.02), (-0.02, vh / 2 - 0.02)]
            add('body', 'trim', loft([on_skin(cx, 1, vz, vy, mul, -0.04), on_skin(cx, 1, vz, vy, mul, 0.012)]))
            for dz in (-0.21, 0.21):
                for k in range(3):
                    ly = -vh / 2 + 0.07 + k * 0.095
                    slat = [(dz - 0.165, ly - 0.004), (dz + 0.165, ly - 0.004), (dz + 0.165, ly + 0.04), (dz - 0.165, ly + 0.04)]
                    lo = on_skin(cx, 1, vz, vy, slat, -0.035)
                    hi = [(x, yy - 0.032, zz) for x, yy, zz in on_skin(cx, 1, vz, vy, slat, -0.004)]
                    add('body', 'rim', loft([lo, hi]))

        # Access panels: hairline outlines with a fastener at each corner.
        for az, ay, along, high in M.ACCESS:
            hw, hh, t = along / 2, high / 2, 0.008
            box4 = lambda a, b: [(a, b), (-a, b), (-a, -b), (a, -b)]
            add('body', 'seam', ring(cx, 1, az, ay, box4(hw - t, hh - t), box4(hw + t, hh + t), 0.0025, sink=SINK))
            for dz in (-along / 2 + 0.04, along / 2 - 0.04):
                for dy in (-high / 2 + 0.04, high / 2 - 0.04):
                    add('body', 'seam', kit.box(0.014, 0.025, 0.025, at=(sx(cx, 1, az + dz, ay + dy, 0.0), ay + dy, az + dz), bevel=0.0))

        # The bow's oval cut-out with its rolled lip, and the two fairleads.
        oz, oy = M.BOW_OVAL['z'], M.BOW_OVAL['y']
        oa, ob = M.BOW_OVAL['half']
        cutters.append(pocket(cx, 1, oz, oy, oval(oa, ob, 16), 0.05))
        inside = lambda c: ((c.z - oz) / (oa + 0.003)) ** 2 + ((c.y - oy) / (ob + 0.003)) ** 2 < 1
        pockets.append(Pocket(lambda c, i=inside: i(c) and deeper(cx, 1, c), 'bezel', 'rim', 'x', inside))
        add('body', 'rim', ring(cx, 1, oz, oy, oval(oa - 0.008, ob - 0.008, 18), oval(oa + 0.05, ob + 0.05, 18), 0.025))
        for fz in M.FAIRLEADS['z']:
            fy, fr = M.FAIRLEADS['y'], M.FAIRLEADS['r']
            cutters.append(pocket(cx, 1, fz, fy, oval(fr, fr, 10), 0.05))
            inside = lambda c, fz=fz: math.hypot(c.z - fz, c.y - fy) < fr + 0.003
            pockets.append(Pocket(lambda c, i=inside: i(c) and deeper(cx, 1, c), 'bezel', 'rim', 'x', inside))
            add('body', 'rim', ring(cx, 1, fz, fy, oval(fr - 0.008, fr - 0.008, 10), oval(fr + 0.06, fr + 0.06, 10), 0.035))

        # Gear wells under the keel.
        wx, wl = M.WELL_GEAR
        for name, (lx, ly, lz) in M.LEGS.items():
            if (lx > 0) != port:
                continue
            low = M.hull_at(lz)[1]
            cutters.append(kit.box(wx, M.GEAR_TOP - low + 0.3, wl, at=(cx, (M.GEAR_TOP + low - 0.3) / 2, lz), bevel=0.0))
            inside = lambda c, lz=lz: abs(c.x - cx) < wx / 2 + 0.003 and abs(c.z - lz) < wl / 2 + 0.003
            pockets.append(Pocket(lambda c, i=inside, low=low: i(c) and low + 0.008 < c.y < M.GEAR_TOP + 0.01, 'lining', 'lining', 'y', inside))
            coam = [(wl / 2 + 0.06, wx / 2 + 0.06), (-wl / 2 - 0.06, wx / 2 + 0.06), (-wl / 2 - 0.06, -wx / 2 - 0.06), (wl / 2 + 0.06, -wx / 2 - 0.06)]
            inner = [(wl / 2 + 0.001, wx / 2 + 0.001), (-wl / 2 - 0.001, wx / 2 + 0.001), (-wl / 2 - 0.001, -wx / 2 - 0.001), (wl / 2 + 0.001, -wx / 2 - 0.001)]
            pt = lambda loop, y: [(cx + b, y, lz + a) for a, b in loop]
            add('body', 'trim', loft([pt(coam, low + 0.02), pt(coam, low - 0.012), pt(inner, low - 0.015), pt(inner, low + 0.03)], cap=False, cyclic=True))
            for dz in (-wl / 2 + 0.14, wl / 2 - 0.14):
                add('body', 'lamp_belly', kit.box(0.2, 0.04, 0.1, at=(cx, M.GEAR_TOP - 0.01, lz + dz), bevel=0.0))

        # The aft lift nozzle: a throat 5 cm up, a thick rim, two vanes.
        lz = M.LIFT['z'][1]
        lr = M.LIFT['r']
        cutters.append(kit.cylinder(lr, 0.35, at=(cx, M.KEEL - 0.125, lz), segments=24, bevel=0.0))
        inside = lambda c: math.hypot(c.x - cx, c.z - lz) < lr + 0.003
        pockets.append(Pocket(lambda c, i=inside: i(c) and M.KEEL + 0.008 < c.y < M.KEEL + 0.1, 'shroud', 'shroud', 'y', inside))
        rim = kit.move(kit.lathe([(lr + 0.06, 0.03), (lr + 0.035, -0.035), (lr + 0.001, 0.03)], 24, closed=True), cx, M.KEEL, lz)
        bmesh.ops.recalc_face_normals(rim, faces=rim.faces)
        add('body', 'rim', rim)
        for ang in (0, 90):
            v = kit.box(2 * lr + 0.01, 0.035, 0.025, at=(0, 0, 0), bevel=0.0)
            kit.turn(v, 'y', ang)
            add('body', 'trim', kit.move(v, cx, M.KEEL + 0.03, lz))

        for cut in cutters:                     # one at a time: the exact solver gives nothing for them all at once
            done = kit.carve(body.copy(), cut)
            if not len(done.faces):
                print('WARNING: hulls: a cutter did not carve at', cut.verts[0].co[:] if cut.verts else None)
                done.free()
                continue
            body.free()
            body = done

        # Paint each face: pockets, decks, transom and stem faces, boot, outboard, inboard.
        bmesh.ops.bisect_plane(body, geom=body.verts[:] + body.edges[:] + body.faces[:], plane_co=(0, M.BOOT, 0), plane_no=(0, 1, 0))
        door = [f for f in body.faces if (f.calc_center_median().x - cx) * s < 0 and -3.3 < f.calc_center_median().z < -1.5]
        for co, no in (((0, M.BAY_DOOR_Y[0], 0), (0, 1, 0)), ((0, M.BAY_DOOR_Y[1], 0), (0, 1, 0))):
            geom = list({v for f in door for v in f.verts}) + list({e for f in door for e in f.edges}) + door
            bmesh.ops.bisect_plane(body, geom=geom, plane_co=co, plane_no=no)
            door = [f for f in body.faces if (f.calc_center_median().x - cx) * s < 0 and -3.3 < f.calc_center_median().z < -1.5]
        gone = [f for f in door if M.BAY_DOOR_Z[0] < f.calc_center_median().z < M.BAY_DOOR_Z[1] and M.BAY_DOOR_Y[0] < f.calc_center_median().y < M.BAY_DOOR_Y[1]]
        bmesh.ops.delete(body, geom=gone, context='FACES')
        body.faces.index_update()
        paints = {}
        for f in body.faces:
            c, n = f.calc_center_median(), f.normal
            paint = None
            for p in pockets:
                if p.holds(f):
                    paint = p.back if abs(n.x if p.axis == 'x' else n.y) > 0.7 else p.wall
                    break
            if paint is None:
                if n.y > 0.9 and c.y > M.ROOF - 0.01:
                    paint = 'deck'
                elif c.z < M.STERN + 0.002 or c.z > M.STEM - 0.002:
                    paint = 'flank'
                elif c.y < M.BOOT:
                    paint = 'boot'
                else:
                    paint = 'flank' if (c.x - cx) * s > 0 else 'inner'
            paints.setdefault(paint, []).append(f.index)
        body.faces.ensure_lookup_table()
        for paint, idx in paints.items():
            piece = body.copy()
            piece.faces.ensure_lookup_table()
            keep = set(idx)
            bmesh.ops.delete(piece, geom=[f for f in piece.faces if f.index not in keep], context='FACES')
            add('body', paint, piece)
        body.free()

        # Stripes and pin-stripes, outboard all along, inboard where the tunnel and bows show them.
        add('body', 'stripe', band(cx, 1, *M.STRIPE['y'], *M.STRIPE['z'], M.STRIPE['proud']))
        add('body', 'pin', band(cx, 1, *M.PIN['y'], *M.PIN['z'], M.PIN['proud']))
        add('body', 'stripe', band(cx, -1, *M.STRIPE['y'], 4.9, M.STRIPE['z'][1], M.STRIPE['proud']))
        add('body', 'pin', band(cx, -1, *M.PIN['y'], 4.95, M.PIN['z'][1], M.PIN['proud']))

        # Rubbing strake under the deck edge, chine strake low on the flank.
        add('body', 'trim', strake(cx, 1, M.STRAKE_Y, -8.0, 8.85, 0.04))
        add('body', 'trim', strake(cx, 1, 2.2, -7.6, 7.2, 0.032, sides=6))

        # Keel bars broken at the wells and the lift nozzle, the stem bar up the stem to its head.
        keel = lambda z, dy=0.0: (cx, M.hull_at(z)[1] + dy, z)
        aw, fw = -5.4 - wl / 2 - 0.05, 4.3 - wl / 2 - 0.05
        for z0, z1 in ((-7.9, aw), (-5.4 + wl / 2 + 0.05, lz - lr - 0.08), (lz + lr + 0.08, fw)):
            add('body', 'trim', shipkit.beam(keel(z0, -0.015), keel(z1, -0.015), 0.04, segments=4))
        stem = [keel(z, -0.01) for z in (4.3 + wl / 2 + 0.05, 6.2, 7.2, 8.1, 8.75, M.STEM - 0.01)]
        stem.append((cx, M.ROOF - 0.03, M.STEM - 0.005))
        add('body', 'trim', kit.tube(stem, 0.032, segments=8, steps=1))

        # Stem-head fairing, lamp mast, cleats.
        add('body', 'door', kit.ball(1.0, at=(cx, M.ROOF - 0.13, 9.048), segments=16, rings=6, squash=(0.1, 0.2, 0.2)))
        add('body', 'rail', kit.cylinder(0.04, 0.05, at=(cx, M.ROOF + 0.07, 9.02), segments=8, bevel=0.0))
        add('body', 'rail', shipkit.beam((cx, M.ROOF - 0.02, 9.02), (cx, M.NAV['stem'][0][1] - 0.04, 9.02), 0.02, segments=6))
        for cz, sign in ((7.0, -1), (7.25, 1)):                                                   # today's places: half the deck's half width off the middle line
            ccx = cx + sign * 0.5 * M.hull_at(cz)[0] * M.HULL_HALF
            add('body', 'trim', kit.box(0.12, 0.04, 0.06, at=(ccx, M.ROOF + 0.015, cz), bevel=0.0))
            add('body', 'trim', kit.box(0.26, 0.03, 0.035, at=(ccx, M.ROOF + 0.06, cz), bevel=0.0))

        # Yellow grab rail astern, outboard.
        gz = -7.55
        for yy in (4.15, 4.65):
            add('body', 'yellow', shipkit.beam((sx(cx, 1, gz, yy, -0.01), yy, gz), (sx(cx, 1, gz, yy, 0.07), yy, gz), 0.013, segments=5))
        add('body', 'yellow', shipkit.beam((sx(cx, 1, gz, 4.12, 0.07), 4.12, gz), (sx(cx, 1, gz, 4.68, 0.07), 4.68, gz), 0.015, segments=6))

        # The stern hatch on the transom: a framed panel and its handle.
        th = M.STERN_HATCH
        tw, tt, ty = th['w'], th['h'], th['y']
        fr = [(cx + a, ty + b, M.STERN) for a, b in rrect(tw + 0.08, tt + 0.08, 0.06, 1)]
        fi = [(cx + a, ty + b, M.STERN) for a, b in rrect(tw, tt, 0.03, 1)]
        zz = lambda loop, dz: [(x, y, z + dz) for x, y, z in loop]
        add('body', 'trim', loft([zz(fr, SINK), zz(fr, -0.022), zz(fi, -0.022), zz(fi, SINK)], cap=False, cyclic=True))
        add('body', 'door', loft([zz(fi, SINK), zz(fi, -0.01)]))
        add('body', 'chrome', shipkit.beam((cx - 0.12, ty - 0.2, M.STERN - 0.05), (cx + 0.12, ty - 0.2, M.STERN - 0.05), 0.012, segments=6))
        for dx in (-0.12, 0.12):
            add('body', 'chrome', shipkit.beam((cx + dx, ty - 0.2, M.STERN - 0.005), (cx + dx, ty - 0.2, M.STERN - 0.05), 0.01, segments=5))

        # Lamp housings: the shoulder lamp's boss outboard, the stern lamp's on the transom.
        nav = M.NAV['port' if port else 'starboard'][1]
        add('body', 'bezel', kit.ball(1.0, at=(sx(cx, 1, nav[2], nav[1], -0.02), nav[1], nav[2]), segments=8, rings=4, squash=(0.06, 0.07, 0.13)))
        st = M.NAV['stern'][0 if port else 1]
        add('body', 'bezel', kit.ball(1.0, at=(cx, st[1], M.STERN + 0.01), segments=8, rings=4, squash=(0.08, 0.07, 0.05)))
