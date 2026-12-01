# The Heron's aft part: the engine end under the base plate and the ground equipment that stays on
# the berth when the ship leaves. Frame (measures.py): metres, +y up, the deck at y = 0, the ship's
# axis at x = 0, z = 0; a bearing is atan2(x, z) and M.polar(r, bearing, y) is a point. Everything is
# built in ship coordinates; a node's pivot only says what it turns about.
#
# Nodes: 'engine' (base plate, manifold, feed lines, relief, verniers), 'bell' (main bell, liner,
# injector, gimbal ring and actuators; turns about the throat (0, 1.5, 0)), 'ground' (blast plate,
# chocks, umbilical mast, power cart, its cable), 'arm' (the umbilical arm; turns about M.MAST_AT).
#
# For the page:
# - 'base': one flat face looking down at y 1.54, an octagon of half width 2.0 (corners chamfered
#   0.3 of it), middle on the axis: the burn lights it and lays its picture by x and z.
# - 'bell_in': the bell's whole inside from the throat (y 1.5, r 0.3) to the exit (y 0.75,
#   r 0.78) and the lip's under ring out to r 0.815 at y 0.75: the page makes it glow.
# - 'injector': a disc r 0.31 looking down at y 1.53, on the axis.
# - the plume starts at the bell's exit, y 0.75 on the bell's axis.
# - 'heat': the bell's outside, one lathe unwrap: u round the axis 0 to 1, v from the lip (0, y 0.75)
#   to the collar's top (1, y 1.55), as today's bellOut picture runs; hoops at its bands' heights.
# - 'blast': a disc on the deck, top flat at y 0.06 out to r 1.70 (edge bevelled to r 1.76),
#   middle on the axis, looking up: the page lays its scorched picture, uv u round the plate,
#   v 0 to 0.5 up the bevelled rim and 0.5 to 1 across the top from the rim in to the middle.
# - 'hazard': each chock's slope, 0.5 wide, r 4.87 to 5.11 on bearings pi, +60 and -60 degrees;
#   uv a tile every 0.25 m across and 0.125 m up the slope, so the tiled stripes repeat.
# - 'yellow' cart body: its +z end a flat face at z 0.05, middle (6.85, 0.63), 0.8 wide and
#   0.7 high, with a recess 0.56 x 0.36, 1 cm deep, under a dark hood for the dial face (hung at
#   z 0.055); its beacon's top at (7.05, 1.27, -1.05).
# - the arm's plug plate faces the hull at r 2.32, y 3.05 on bearing 120 degrees.
import math
import bmesh
import bpy
import kit
import shipkit
import measures as M

TAU = 2 * math.pi
SIDES = 32                                                         # round things on the engine
WHEEL = 24                                                         # the cart's wheels


def prism(outline, y0, y1, bevel=0.0):
    """A slab from y0 to y1 over a plan outline of (x, z) points, its edges chamfered by bevel."""
    bm = bmesh.new()
    lo = [bm.verts.new((x, y0, z)) for x, z in outline]
    hi = [bm.verts.new((x, y1, z)) for x, z in outline]
    bm.faces.new(lo)
    bm.faces.new(list(reversed(hi)))
    n = len(outline)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        kit.bevel(bm, bevel)
    return bm


def section(points, depth, at, across, up, out):
    """A slab of a flat outline: points (a, b) along vectors up-plane 'across' and 'up', thickened
    depth along 'out' (centred), its origin at."""
    bm = bmesh.new()
    def p(a, b, c):
        return tuple(at[k] + across[k] * a + up[k] * b + out[k] * c for k in range(3))
    lo = [bm.verts.new(p(a, b, -depth / 2)) for a, b in points]
    hi = [bm.verts.new(p(a, b, depth / 2)) for a, b in points]
    bm.faces.new(lo)
    bm.faces.new(list(reversed(hi)))
    n = len(points)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def rod(p0, p1, r, segments=8, square=False, bevel=None):
    """A plain rod from p0 to p1, flat-ended: 4 * segments triangles (square: a four-sided bar)."""
    n = 4 if square else segments
    d = [p1[k] - p0[k] for k in range(3)]
    length = math.sqrt(sum(v * v for v in d))
    bm = kit.lathe([(0.0, 0.0), (r, 0.0), (r, length), (0.0, length)], n, start=math.pi / 4 if square else 0.0)
    shipkit.along(bm, d)
    kit.move(bm, *p0)
    return bm


def cyl(r, h, at=(0, 0, 0), axis='y', segments=12, r2=None, bevel=None):
    """A plain cylinder centred on at along axis: 4 * segments triangles."""
    bm = kit.lathe([(0.0, -h / 2), (r, -h / 2), (r2 if r2 is not None else r, h / 2), (0.0, h / 2)], segments)
    shipkit.aim(bm, '+' + axis)
    kit.move(bm, *at)
    return bm


def radial(a):
    """The outward unit vector on bearing a and the tangent to its right."""
    return (math.sin(a), 0.0, math.cos(a)), (math.cos(a), 0.0, -math.sin(a))


def at(a, r, y, t=0.0):
    """A point r out on bearing a at height y, t along the tangent."""
    e, s = radial(a)
    return (e[0] * r + s[0] * t, y, e[2] * r + s[2] * t)


def boxed(w, h, d, centre, a=0.0, bevel=0.004):
    """kit.box turned to bearing a about its own middle (w across, d along the bearing)."""
    bm = kit.box(w, h, d, bevel=bevel)
    kit.turn(bm, 'y', math.degrees(a))
    kit.move(bm, *centre)
    return bm


def ring(r0, r1, y0, y1, segments=SIDES, chamfer=0.0):
    """A flat ring r0..r1 from y0 to y1, its outer corners chamfered."""
    c = chamfer
    prof = [(r0, y0), (r1 - c, y0), (r1, y0 + c), (r1, y1 - c), (r1 - c, y1), (r0, y1)] if c else [(r0, y0), (r1, y0), (r1, y1), (r0, y1)]
    return kit.lathe(prof, segments, closed=True)


def disc(r, y0, y1, segments=SIDES, chamfer=0.0):
    c = chamfer
    prof = [(0.0, y0), (r - c, y0), (r, y0 + c), (r, y1), (0.0, y1)] if c else [(0.0, y0), (r, y0), (r, y1), (0.0, y1)]
    return kit.lathe(prof, segments)


def add_uv(stand, node, paint, bm, uv_of, round_u=False):
    """stand.add, then the new piece's uv laid by uv_of(point, normal) -> (u, v) in place of the
    flat metre grid; round_u: u runs round the axis 0 to 1, so a face across the seam is unwrapped
    whole and a pole (u None) takes its face's mean."""
    before = set(bpy.data.objects.keys())
    stand.add(node, paint, bm)
    for ob in bpy.data.objects:
        if ob.name in before or ob.type != 'MESH':
            continue
        me = ob.data
        layer = me.uv_layers.active
        for poly in me.polygons:
            uvs = [uv_of(me.vertices[me.loops[i].vertex_index].co, poly.normal) for i in poly.loop_indices]
            if round_u:
                us = [u for u, _ in uvs if u is not None]
                if us and max(us) - min(us) > 0.5:
                    uvs = [((u + 1.0 if u is not None and u < 0.5 else u), v) for u, v in uvs]
                    us = [u for u, _ in uvs if u is not None]
                mean = sum(us) / len(us) if us else 0.0
                uvs = [(mean if u is None else u, v) for u, v in uvs]
            for i, uv in zip(poly.loop_indices, uvs):
                layer.data[i].uv = uv


def round_uv(v_of):
    """A uv_of for a lathed piece: u the bearing round the axis, v = v_of(radius, y, normal)."""
    def uv_of(co, n):
        r = math.hypot(co.x, co.z)
        u = None if r < 1e-6 else (math.atan2(co.x, co.z) / TAU) % 1.0
        return u, v_of(r, co.y, n)
    return uv_of


###############
# The engine end
###############

def base_plate(stand):
    h = 1.995                                                      # 5 mm inside the skirt's soot lining (2.0), so the two never share a face
    k = h * (1 - M.CHAMFER)
    outline = [(k, h), (h, k), (h, -k), (k, -h), (-k, -h), (-h, -k), (-h, k), (-k, h)]
    stand.add('engine', 'base', prism(outline, M.BASE, 1.60, bevel=0.012))
    relief = []                                                    # ribs and covers within 4 cm of the plate
    for a in (math.radians(d) for d in (30, 150, -150, -30)):
        relief.append(kit.box(0.04, 0.035, 1.2, at=at(a, 1.28, 1.525), bevel=0.0))
        kit.turn(relief[-1], 'y', math.degrees(a), about=at(a, 1.28, 1.525))
    stand.add('engine', 'dark', kit.join(*relief))
    covers, bolts = [], []
    for d in (90, -90, 0, 120, -120):
        a = math.radians(d)
        r = 1.6 if d in (90, -90) else 0.9
        if d in (0, 120, -120):
            continue
        c = boxed(0.42, 0.02, 0.34, at(a, r, 1.535), a, bevel=0.0)
        covers.append(c)
        for u in (-0.17, 0.17):
            for v in (-0.13, 0.13):
                b = kit.lathe([(0.0, 1.512), (0.012, 1.512), (0.012, 1.528)], 4)
                kit.move(b, *at(a, r + v, 0.0, u))
                bolts.append(b)
    stand.add('engine', 'metal', kit.join(*covers, *bolts))


def manifold(stand):
    r0, r1 = M.MANIFOLD['r']
    prof = [(r0, 1.45), (r1, 1.45), (r1, 1.545), (r0, 1.545)]
    stand.add('engine', 'copper', kit.lathe(prof, 24, closed=True))
    pipes, clamps, flanges = [], [], []
    for a in M.FIN_BEARINGS.values():
        run = shipkit.pipe_run([at(a, 0.53, 1.485), at(a, 0.9, 1.42), at(a, 1.32, 1.44), at(a, 1.45, 1.56)], 0.045, clamp_every=99.0, segments=6, steps=2)
        pipes.append(run['pipe'])
        clamps.append(rod(at(a, 1.08, 1.41), at(a, 1.2, 1.416), 0.062, segments=6))    # a clamp band, and its foot on the plate
        clamps.append(rod(at(a, 1.14, 1.42), at(a, 1.14, 1.55), 0.014, segments=6))
        f = disc(0.085, 1.51, 1.545, 8)
        kit.move(f, *at(a, 1.45, 0.0))
        flanges.append(f)
    stand.add('engine', 'metal', kit.join(*pipes))
    stand.add('engine', 'dark', kit.join(*clamps, *flanges))


def verniers(stand):
    mounts, bells, throats, feeds = [], [], [], []
    r_t, r_e = 0.038, 0.085
    top, ex = 1.42, M.VERNIERS['exit']
    for a in M.VERNIERS['bearings']:
        c = at(a, M.VERNIERS['r'], 0.0)
        mounts.append(boxed(0.24, 0.12, 0.24, at(a, M.VERNIERS['r'], 1.49), a, bevel=0.0))
        L = top - ex
        bell_r = lambda s: r_t + (r_e - r_t) * (s ** 0.7)
        out = [(r_e - 0.004, ex), (r_e + 0.007, ex + 0.006)]
        for s in (0.55,):
            out.append((bell_r(s) + 0.006, top - L * s))
        out += [(r_t + 0.008, top), (0.06, 1.47)]
        inner = [(r_t, top - 0.005)] + [(bell_r(s), top - L * s) for s in (0.45,)]
        prof = out + inner
        b = kit.lathe(prof, 10, closed=True)
        kit.move(b, c[0], 0.0, c[2])
        bells.append(b)
        t = disc(r_t + 0.002, top - 0.012, top + 0.02, 6)
        kit.move(t, c[0], 0.0, c[2])
        throats.append(t)
        feeds.append(kit.tube([at(a, 0.56, 1.47), at(a, 0.9, 1.455), at(a, 1.17, 1.5)], 0.025, segments=5, steps=2))
    stand.add('engine', 'dark', kit.join(*mounts))
    stand.add('engine', 'nozzle', kit.join(*bells))
    stand.add('engine', 'soot', kit.join(*throats))
    stand.add('engine', 'foil', kit.join(*feeds))


def bell(stand):
    yt, ye = M.BELL['throat'], M.BELL['exit']
    L = yt - ye
    w = M.BELL['wall']
    y_of = lambda s: yt - L * s
    br = M.bell_r
    hoops = (0.381, 0.637, 0.87)                                   # where today's bellOut picture draws its stiffener bands
    # The outside, in 'heat': one spun wall from the rolled lip up to the collar over the throat,
    # three slim raised hoops on it, unwrapped as one lathe (u round, v the lip 0 to the collar 1).
    out = [(0.79, ye + 0.004), (0.8155, ye + 0.012), (0.8155, ye + 0.038), (0.805, ye + 0.05)]
    for s in (0.87, 0.637, 0.5, 0.381, 0.2):
        r = br(s) + w
        if s in hoops:
            out += [(br(s + 0.016) + w + 0.012, y_of(s) - 0.012), (br(s - 0.016) + w + 0.012, y_of(s) + 0.012)]    # a band 2.4 cm tall standing 1.2 cm proud
        else:
            out.append((r, y_of(s)))
    out += [(0.378, 1.47), (0.378, 1.55), (0.302, 1.55)]               # the collar over the throat
    inner = [(0.302, yt - 0.01), (br(0.4) + 0.016, y_of(0.4)), (br(0.97) + 0.012, y_of(0.97))]
    add_uv(stand, 'bell', 'heat', kit.lathe(out + inner, SIDES, closed=True), round_uv(lambda r, y, n: max(0.0, min(1.0, (y - ye) / (1.55 - ye)))), round_u=True)
    # The inside, in 'bell_in': one piece from the throat to the exit and the lip's under ring.
    ss = (0.0, 0.2, 0.5, 1.0)
    liner = [(0.816, ye), (br(1.0) + 0.01, ye + 0.002), (br(0.45) + 0.01, y_of(0.45)), (0.3, yt + 0.03)]
    liner += [(br(s), y_of(s)) for s in ss]
    stand.add('bell', 'bell_in', kit.lathe(liner, SIDES, closed=True))
    stand.add('bell', 'injector', disc(0.31, 1.53, 1.548, 24))
    # The gimbal: ring, pins to the collar, trunnion blocks, two actuators with clevises.
    g0, g1 = M.GIMBAL['ring']
    gim = [ring(g0, g1, 1.45, 1.55, 24, chamfer=0.008)]
    for sz in (1, -1):
        gim.append(rod((0, 1.5, sz * 0.33), (0, 1.5, sz * 0.375), 0.022, segments=6))
        gim.append(kit.box(0.07, 0.09, 0.12, at=(sz * 0.425, 1.5, 0.0), bevel=0.0))
        gim.append(rod((sz * 0.39, 1.5, 0), (sz * 0.47, 1.5, 0), 0.026, segments=6))
    bodies, rods, metal = [], [], []
    for a in M.GIMBAL['actuators']:
        tr, ty = M.GIMBAL['top']
        top = at(a, tr, ty)
        foot = at(a, 0.655, 1.19)                                  # the bell's wall stands at r 0.6 here: the bracket carries the pin clear of it
        d = [foot[k] - top[k] for k in range(3)]
        n = math.sqrt(sum(v * v for v in d))
        u = [v / n for v in d]
        P = lambda f: tuple(top[k] + u[k] * n * f for k in range(3))
        bodies.append(rod(P(0.09), P(0.58), 0.05, segments=8))
        rods.append(rod(P(0.57), P(0.9), 0.028, segments=8))
        e, tg = radial(a)
        for f, r in ((0.05, 0.034), (0.93, 0.03)):                  # a clevis and its pin at each end
            c = P(f)
            gim.append(rod(tuple(c[k] - u[k] * 0.045 for k in range(3)), tuple(c[k] + u[k] * 0.045 for k in range(3)), r, segments=8, square=True))
            metal.append(rod(tuple(c[k] - tg[k] * 0.05 for k in range(3)), tuple(c[k] + tg[k] * 0.05 for k in range(3)), 0.012, segments=8))
        gim.append(boxed(0.1, 0.05, 0.1, at(a, 1.0, 1.535), a, bevel=0.0))    # its bracket on the plate
        gim.append(boxed(0.08, 0.07, 0.09, at(a, 0.625, 1.19), a, bevel=0.0))  # and on the bell
    stand.add('bell', 'dark', kit.join(*gim, *bodies))
    stand.add('bell', 'piston', kit.join(*rods))
    stand.add('bell', 'metal', kit.join(*metal))


###############
# The ground equipment
###############

def blast(stand):
    r0, hi = 1.76, M.BLAST['high']
    top = r0 - 0.06
    prof = [(r0, -0.004), (top, hi), (0.0, hi)]                  # sunk 4 mm into the deck (bounds keep below 0), open below
    def v_of(r, y, n):                                             # engine.js's blast picture: its lower half the rim, its upper the top in to the middle
        return 0.5 + 0.5 * (1.0 - min(r, top) / top) if n.y > 0.5 else 0.5 * max(0.0, (y + 0.01) / (hi + 0.01))
    add_uv(stand, 'ground', 'blast', kit.lathe(prof, 48), round_uv(v_of), round_u=True)
    joints, eyes, bolts = [], [], []
    for k in range(6):
        a = k * TAU / 6 + TAU / 12
        j = kit.box(0.008, 0.006, 1.5, at=at(a, 0.92, hi), bevel=0.0)
        kit.turn(j, 'y', math.degrees(a), about=at(a, 0.92, hi))
        joints.append(j)
    for k in range(4):
        a = k * TAU / 4 + TAU / 8
        eye = kit.lathe([(0.025, -0.008), (0.04, 0.0), (0.025, 0.008)], 5, closed=True)
        kit.turn(eye, 'x', 90)
        kit.turn(eye, 'y', math.degrees(a) + 90)
        kit.move(eye, *at(a, 1.62, hi + 0.022))
        eyes.append(eye)
    for k in range(20):                                            # the bolt circle at the picture's, r 1.58
        a = (k + 0.5) * TAU / 20
        b = kit.lathe([(0.024, hi - 0.004), (0.024, hi + 0.014), (0.0, hi + 0.014)], 4, start=a + math.pi / 4)    # sunk in the plate, open below
        kit.move(b, *at(a, 1.58, 0.0))
        bolts.append(b)
    stand.add('ground', 'soot', kit.join(*joints))
    stand.add('ground', 'metal', kit.join(*eyes[:2], *bolts))      # two lifting eyes, across the plate from each other


def chocks(stand):
    r0, r1 = M.CHOCK['r']
    half, hi = M.CHOCK['wide'] / 2, M.CHOCK['high']
    wedges, ribs, rope = [], [], []
    for a in M.FIN_BEARINGS.values():
        e, t = radial(a)
        wedge = section([(r0, -0.004), (r1, -0.004), (r1, hi), (r1 - 0.035, hi), (r0, 0.025)], M.CHOCK['wide'], (0, 0, 0), e, (0, 1, 0), t)
        def uv_of(co, n, e=e, t=t):                                # the tiled stripes four to a chock's width, running up the slope
            along = co.x * e[0] + co.z * e[2]
            across = co.x * t[0] + co.z * t[2]
            if abs(n.x * t[0] + n.z * t[2]) > 0.7:
                return along / 0.25, co.y / 0.125
            return across / 0.25, (along + co.y) / 0.125
        add_uv(stand, 'ground', 'hazard', wedge, uv_of)
        for f in (0.3, 0.68):                                     # the ribbed slope
            r = r0 + (r1 - 0.035 - r0) * f
            y = 0.025 + (hi - 0.025) * f
            rb = kit.box(M.CHOCK['wide'] - 0.06, 0.016, 0.02, at=at(a, r, y + 0.004), bevel=0.0)
            kit.turn(rb, 'y', math.degrees(a), about=at(a, r, y + 0.004))
            ribs.append(rb)
        rope.append(kit.tube([at(a, r1 - 0.01, 0.11, -0.1), at(a, r1 + 0.06, 0.1, 0.0), at(a, r1 - 0.01, 0.11, 0.1)], 0.011, segments=4, steps=2))
        rope.append(kit.tube([at(a, r1 - 0.05, 0.08, half - 0.005), at(a, r1 + 0.08, 0.03, half + 0.1), at(a, r1 + 0.3, 0.005, half + 0.12)], 0.009, segments=4, steps=1))
    stand.add('ground', 'dark', kit.join(*ribs))
    stand.add('ground', 'hose', kit.join(*rope))


def mast(stand):
    a, R = M.MAST['a'], M.MAST['r']
    hs = M.MAST['side'] / 2
    stand.add('ground', 'plinth', boxed(0.8, 0.12, 0.8, at(a, R, 0.056), a, bevel=0.02))
    steel, gus = [], []
    corners = [(dr, dt) for dr in (-hs, hs) for dt in (-hs, hs)]
    for dr, dt in corners:
        steel.append(rod(at(a, R + dr, 0.08, dt), at(a, R + dr, M.MAST['high'] + 0.02, dt), 0.035, segments=6))
    levels = [0.12, 1.3, 2.45, M.MAST['high']]
    faces = [((-hs, -hs), (-hs, hs)), ((-hs, hs), (hs, hs)), ((hs, hs), (hs, -hs)), ((hs, -hs), (-hs, -hs))]
    for i, y in enumerate(levels[1:]):
        for (p, q) in faces:
            steel.append(rod(at(a, R + p[0], y, p[1]), at(a, R + q[0], y, q[1]), 0.022, segments=4, square=True))
    for i in range(3):
        y0, y1 = levels[i] + 0.04, levels[i + 1] - 0.04
        for j, (p, q) in enumerate(faces):
            lo, hi_ = (p, q) if (i + j) % 2 == 0 else (q, p)
            steel.append(rod(at(a, R + lo[0], y0, lo[1]), at(a, R + hi_[0], y1, hi_[1]), 0.018, segments=3))
    e, tg = radial(a)
    for dr, dt in corners:                                         # gusset plates in both faces at every rail and at the foot
        for y, down in ((1.3, True), (2.45, True)):
            for along, sign in ((tg, -1 if dt > 0 else 1), (e, -1 if dr > 0 else 1)):
                out = e if along is tg else tg
                tri = [(0.0, 0.0), (0.12, 0.0), (0.0, -0.12 if down else 0.12)]
                gus.append(section(tri, 0.008, at(a, R + dr, y, dt), tuple(v * sign for v in along), (0, 1, 0), out))
    stand.add('ground', 'steel', kit.join(*steel, *gus))
    flange = [boxed(0.52, 0.025, 0.52, at(a, R, 0.122), a, bevel=0.006)]          # the base flange on the plinth, bolted down
    bolts = []
    for dr in (-0.21, 0.21):
        for dt in (-0.21, 0.21):
            b = kit.lathe([(0.0, 0.126), (0.022, 0.126), (0.022, 0.146), (0.0, 0.146)], 6)
            kit.move(b, *at(a, R + dr, 0.0, dt))
            bolts.append(b)
    stand.add('ground', 'dark', kit.join(*flange, *bolts))
    tray = section([(-0.07, 0.0), (0.07, 0.0), (0.07, 0.05), (0.062, 0.05), (0.062, 0.008), (-0.062, 0.008), (-0.062, 0.05), (-0.07, 0.05)],
                   3.25, at(a, R + hs + 0.03, 1.9, 0.0), tg, e, (0, 1, 0))    # a cable tray up the outer face
    stand.add('ground', 'steel', tray)
    stand.add('ground', 'hose', kit.join(*[rod(at(a, R + hs + 0.055, 0.3, dt), at(a, R + hs + 0.055, 3.55, dt), 0.014, segments=5) for dt in (-0.02,)]))
    ring_, o, w_ = [], 0.235, 0.045                                # the fixed bearing under the arm's slewing collar
    for dr, dt, across, along in ((o - w_ / 2, 0.0, 2 * o, w_), (w_ / 2 - o, 0.0, 2 * o, w_), (0.0, o - w_ / 2, w_, 2 * o - 2 * w_), (0.0, w_ / 2 - o, w_, 2 * o - 2 * w_)):
        ring_.append(boxed(across, 0.05, along, at(a, R + dr, 3.17, dt), a, bevel=0.0))
    stand.add('ground', 'dark', kit.join(*ring_))
    head = boxed(0.48, 0.32, 0.48, at(a, R, M.MAST['high'] + 0.16), a, bevel=0.02)
    stand.add('ground', 'yellow', head)


def arm(stand):
    a = M.MAST['a']
    y = M.MAST['arm']
    r_in, plug_y = M.MAST['plug']
    stand.add('arm', 'yellow', rod(at(a, 3.4, y), at(a, r_in + 0.04, y), 0.06, square=True, bevel=0.01))
    stand.add('arm', 'steel', kit.join(
        rod(at(a, 3.38, 2.45), at(a, 2.9, y - 0.06), 0.025, segments=8),
        boxed(0.14, 0.1, 0.06, at(a, 3.4, y), a, bevel=0.0)))
    R, o, w_ = M.MAST['r'], 0.235, 0.045                             # the slewing collar round the mast it swings on, and the yoke the beam hangs in
    yoke = []
    for dr, dt, across, along in ((o - w_ / 2, 0.0, 2 * o, w_), (w_ / 2 - o, 0.0, 2 * o, w_), (0.0, o - w_ / 2, w_, 2 * o - 2 * w_), (0.0, w_ / 2 - o, w_, 2 * o - 2 * w_)):
        yoke.append(boxed(across, 0.14, along, at(a, R + dr, y, dt), a, bevel=0.0))
    for dt in (-0.085, 0.085):
        yoke.append(boxed(0.025, 0.2, 0.2, at(a, R - o - 0.08, y, dt), a, bevel=0.0))
    yoke.append(rod(at(a, R - o - 0.11, y, -0.11), at(a, R - o - 0.11, y, 0.11), 0.024, segments=6))
    stand.add('arm', 'dark', kit.join(*yoke))
    plug = boxed(0.52, 0.4, 0.06, at(a, r_in, plug_y), a, bevel=0.0)
    hang = rod(at(a, r_in + 0.05, y - 0.03), at(a, r_in + 0.05, plug_y + 0.18), 0.03, segments=6)
    stand.add('arm', 'metal', kit.join(plug, hang))
    lines = []
    for t, paint in ((-0.08, 'hose'), (0.08, 'metal')):
        p0, p1 = at(a, M.MAST['r'] - 0.2, 3.65, t), at(a, r_in + 0.06, plug_y + 0.1, t)
        sag = 0.4                                                  # one even hanging curve, no corner where it leaves the head
        pts = [tuple(p0[k] + (p1[k] - p0[k]) * s - (sag * 4 * s * (1 - s) if k == 1 else 0) for k in range(3)) for s in (i / 5 for i in range(6))]
        stand.add('arm', paint, kit.tube(pts, 0.04, segments=5, steps=1))


def cart(stand):
    cx, _, cz = M.CART['at']
    L, W, H = 1.3, M.CART['wide'], M.CART['high']
    zf = 0.05
    zb = zf - L
    stand.add('ground', 'dark', kit.join(
        kit.box(0.6, 0.1, 1.36, at=(cx, 0.23, cz), bevel=0.0),
        kit.box(W + 0.04, 0.03, L + 0.04, at=(cx, 0.28 + H + 0.012, zf - L / 2), bevel=0.0),
        rod((cx - 0.05, 0.22, zf - 0.02), (cx, 0.04, zf + 0.75), 0.022, segments=6),
        rod((cx + 0.05, 0.22, zf - 0.02), (cx, 0.04, zf + 0.75), 0.022, segments=6),
        cyl(0.035, 0.03, at=(cx, 0.03, zf + 0.76), segments=8, bevel=0.004),
        cyl(0.035, 0.74, at=(cx, 0.17, cz - 0.53), axis='x', segments=8),
        cyl(0.035, 0.74, at=(cx, 0.17, cz + 0.53), axis='x', segments=8)))
    yc = 0.28 + H / 2
    body = kit.box(W, H, L, at=(cx, yc, zf - L / 2), bevel=0.02)
    for wx in (-0.36, 0.36):
        for wz in (-0.53, 0.53):
            cut = cyl(0.215, 0.36, at=(cx + wx * 1.3, 0.17, cz + wz), axis='x', segments=16)
            body = kit.carve(body, cut)
    body = kit.carve(body, kit.box(0.56, 0.36, 0.02, at=(cx, yc, zf), bevel=0.0))    # the dial face's recess, 1 cm deep
    stand.add('ground', 'yellow', body)
    trim, slats, back = [], [], []
    trim.append(kit.box(0.66, 0.018, 0.09, at=(cx, yc + 0.205, zf + 0.035), bevel=0.0))    # the hood over the dial face
    for sx in (-1, 1):
        trim.append(kit.box(0.018, 0.1, 0.09, at=(cx + sx * 0.32, yc + 0.16, zf + 0.035), bevel=0.0))
    for sx in (-1, 1):
        x = cx + sx * W / 2
        zg = zb + 0.36                                             # a grille of seven slats in the rear half, its back dark
        back.append(kit.box(0.012, 0.4, 0.46, at=(x + sx * 0.003, yc + 0.03, zg), bevel=0.0))
        for k in range(7):
            g = kit.box(0.03, 0.012, 0.44, bevel=0.0)
            kit.turn(g, 'z', sx * 35)
            kit.move(g, x + sx * 0.014, yc - 0.135 + k * 0.05, zg)
            slats.append(g)
        zd = zf - 0.36                                             # a door in the front half: hairline seams, a handle
        for zz in (zd - 0.25, zd + 0.25):
            trim.append(kit.box(0.006, 0.58, 0.008, at=(x, yc + 0.01, zz), bevel=0.0))
        trim.append(kit.box(0.006, 0.008, 0.5, at=(x, yc + 0.3, zd), bevel=0.0))
        trim.append(kit.tube([(x, yc + 0.06, zd + 0.15), (x + sx * 0.02, yc + 0.06, zd + 0.17), (x + sx * 0.02, yc + 0.06, zd + 0.21), (x, yc + 0.06, zd + 0.23)], 0.009, segments=4, steps=1))
        for wz in (-0.53, 0.53):                                   # a fender over each wheel
            arc = [(math.cos(q) * rr, math.sin(q) * rr) for rr, qs in ((0.235, (0.15, 1.1, 2.04, 2.99)), (0.215, (2.99, 2.04, 1.1, 0.15))) for q in qs]
            trim.append(section(arc, 0.13, (cx + sx * 0.36, 0.17, cz + wz), (0, 0, 1), (0, 1, 0), (1, 0, 0)))
    stand.add('ground', 'dark', kit.join(*trim, *slats))
    stand.add('ground', 'hose', kit.join(*back))
    tyres, hubs = [], []
    r = M.CART['wheel']
    prof = [(0.1, -0.05), (r, -0.035), (r, 0.035), (0.1, 0.05)]
    for wx in (-0.36, 0.36):
        for wz in (-0.53, 0.53):
            t = kit.lathe(prof, WHEEL, closed=True)
            kit.turn(t, 'z', 90)
            kit.move(t, cx + wx, r, cz + wz)
            tyres.append(t)
            h = kit.lathe([(0.0, -0.042), (0.105, -0.042), (0.105, 0.04), (0.0, 0.052)], 8)
            kit.turn(h, 'z', 90 if wx > 0 else -90)
            kit.move(h, cx + wx, r, cz + wz)
            hubs.append(h)
    stand.add('ground', 'tyre', kit.join(*tyres))
    stand.add('ground', 'steel', kit.join(*hubs))
    stand.add('ground', 'yellow', kit.join(
        cyl(0.05, 0.06, at=(7.05, 1.03, -1.05), segments=10, bevel=0.005),
        cyl(0.042, 0.13, at=(7.05, 1.18, -1.05), segments=10, bevel=0.01, r2=0.032)))
    stand.add('ground', 'hose', kit.tube([(cx - W / 2 + 0.02, 0.5, cz - 0.3), (cx - W / 2 - 0.12, 0.2, cz - 0.3), (5.9, 0.03, -0.9), (4.6, 0.03, -1.4), at(M.MAST['a'], M.MAST['r'] + 0.38, 0.06)], 0.03, segments=6, steps=1))


def build(stand):
    base_plate(stand)
    manifold(stand)
    verniers(stand)
    bell(stand)
    blast(stand)
    chocks(stand)
    mast(stand)
    arm(stand)
    cart(stand)
