# The Heron's body, modelled for its Blender hull: the eight-sided tower in four sections (thrust,
# tank, crew, nose), its long edges rounded to FIL (0.22 m; M.FILLET through the window band, where
# the quarter windows need the chamfers' flats), the joint rings at 4.0, 9.3 and 15.8 (two flange
# lips and a bolted groove each), the skirt's lip rolled to 0.12 m over a 0.13 m wall, the nose as
# an ogive whose edges melt round toward a shallow spun cap (the spike's socket), every window with a chamfered frame, a gasket, a bolt row, a reveal and a
# glass slab, the two round ports, the hatch's opening and the lift's recess, the accent line and
# bar, the thrust section's four access panels, and hairline seams where the pictures paint them.
# Frame: the ship's (measures.py): +y up toward the nose, deck y = 0, axis x = z = 0, +z the
# canopy's face (side 0), +x the dock's (2), -z the radiators' (4), -x the hatch's (6).
# Nodes: 'lower' (thrust and tank sections, the 4.0 ring), 'crew' (crew section, nose, the rest).
#
# For the page:
# - The flats stay on M.on_side(i, u, y, 0) from y 1.55 to 15.8; above, the nose follows nose_half(y),
#   a smooth curve through M.PROFILE's stations (never inside the straight chords).
# - Left flat for livery (relief no more than the 2.5 mm seams): side 0 y 11.0 to 11.6 (HERON),
#   y 12.1 to 12.35 (stencil row), y 13.8 to 15.52 between the frames (visor); side 6 y 14.6 to 15.0
#   (HERON), the emblem at u -0.93 y 12.62, RESCUE at u 0.86 y 13.0, the booms' feet u +-0.62 y 12.4
#   to 14.3; side 2 a circle r 0.85 round y 12.6 (the dock); the thrust section y 2.4 to 3.0 on
#   sides 0, 2, 6 (HN-7) and y 3.66 to 3.92 all round (hazard band); sides 2 and 4 of the tank,
#   y 5.0 to 8.4, |u| <= 0.85 (radiators); side 4 at u 0 and the bearings +-60 degrees from y 1.4
#   to 7.6 (fin roots).
# - The hatch's opening (M.HATCH) is bare: its reveal runs 0.18 back with nothing behind it; the
#   face is flat 0.2 m round it for lift.js's frame and door.
# - The recess (M.RECESS) is a pocket 0.3 deep with a flat empty back for lift.js's rails and cage.
# - Every window's reveal runs back its 'deep' plus 2 cm, open at the back for the rooms; panes are
#   8 mm slabs whose outer face is M.GLASS_SUNK inside the side's plane.
import math

import bmesh
from mathutils import Vector

import kit
import measures as M

T22 = math.tan(math.pi / 8)
NOSE_FROM = M.SECTIONS['nose'][0]                                  # 15.8: the nose's curve starts here
TOP = 18.70                                                        # the cap's crown
GUARD = 0.03                                                       # a flat's extra vertex this far in from a fillet, so the fillet's shading stays on the fillet
FIL = 0.22                                                         # the long edges' radius below the windows (about a tenth of a face)
FIL_GLAZED = M.FILLET                                              # and where the quarter windows stand on the chamfers (their frames need the flat)
ARC = 3                                                            # segments in a 45-degree fillet


def _pchip():
    """A smooth monotone curve through the nose's stations (Fritsch-Carlson)."""
    pts = [p for p in M.PROFILE if p[0] >= NOSE_FROM]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    d = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(len(xs) - 1)]
    m = [d[0]] + [0.0 if d[i - 1] * d[i] <= 0 else 2 / (1 / d[i - 1] + 1 / d[i]) for i in range(1, len(d))] + [d[-1]]
    m[0] = (d[0] + (M.PROFILE[3][1] - M.PROFILE[2][1]) / (M.PROFILE[3][0] - M.PROFILE[2][0])) / 2  # ease out of the crew section's taper

    def f(y):
        y = min(max(y, xs[0]), xs[-1])
        i = 0
        while i < len(xs) - 2 and y > xs[i + 1]:
            i += 1
        hh = xs[i + 1] - xs[i]
        t = (y - xs[i]) / hh
        h00, h10, h01, h11 = 2 * t ** 3 - 3 * t ** 2 + 1, t ** 3 - 2 * t ** 2 + t, -2 * t ** 3 + 3 * t ** 2, t ** 3 - t ** 2
        return h00 * ys[i] + h10 * hh * m[i] + h01 * ys[i + 1] + h11 * hh * m[i + 1]
    return f


nose_half = _pchip()


def _smooth(a, b, y):
    t = min(max((y - a) / (b - a), 0.0), 1.0)
    return t * t * (3 - 2 * t)


def fil(y, h):
    """The long edges' radius at y: FIL on the lower body, narrowing to FIL_GLAZED through the window
    band, then growing up the nose until its top melts round."""
    r = FIL + (FIL_GLAZED - FIL) * _smooth(13.3, 13.75, y)
    return r + (0.48 * h - r) * _smooth(16.4, 18.3, y)


def rnd(y):
    """How far the nose's section is drawn onto a circle at y (0 below 17.3, 1 at the tip)."""
    return _smooth(17.3, 18.65, y)


def H(y):
    """The half width of a face at y: measures' straight taper below the nose, the curve above."""
    return M.half_at(y) if y <= NOSE_FROM else nose_half(y)


def dH(y):
    return (H(y + 1e-3) - H(y - 1e-3)) / 2e-3


def pt(i, u, y, o=0.0):
    """M.on_side's point, raised o along the true normal (which leans up on the nose)."""
    s = M.side(i)
    d = s['out'] * H(y)
    nr, ny = 1.0, -s['out'] * dH(y)
    k = math.hypot(nr, ny)
    nx, nz = s['n'][0], s['n'][2]
    tx, tz = s['t'][0], s['t'][2]
    return Vector((nx * d + tx * u + o * nx * nr / k, y + o * ny / k, nz * d + tz * u + o * nz * nr / k))


def ring(y, h, off=0.0, guard=False, fillet=None, arc=ARC, mids=False):
    """The section at y of half width h, raised off: eight flats, each corner rounded to fillet + off
    (fil(y) unless given); mids adds a point in the middle of each face's flat (the nose, which
    melts round toward its tip by rnd(y))."""
    fillet = fil(y, h) if fillet is None else fillet
    r = max(min(fillet + off, 0.49 * h + off), 0.002)
    corners = []
    sides = [M.side(i) for i in range(8)]
    for c in range(8):
        out = []
        a, b = sides[c], sides[(c + 1) % 8]
        da, db = a['out'] * h + off - r, b['out'] * h + off - r
        na, nb = Vector(a['n']), Vector(b['n'])
        det = na.x * nb.z - na.z * nb.x                            # the corner of the core octagon
        cx = (da * nb.z - db * na.z) / det
        cz = (na.x * db - nb.x * da) / det
        core = Vector((cx, 0.0, cz))
        if guard:
            ta = Vector(a['t'])
            out.append(Vector((core.x + na.x * r, y, core.z + na.z * r)) - ta * GUARD)
        for k in range(arc + 1):
            ang = a['a'] + (math.pi / 4) * k / arc
            out.append(Vector((core.x + math.sin(ang) * r, y, core.z + math.cos(ang) * r)))
        if guard:
            tb = Vector(b['t'])
            out.append(Vector((core.x + nb.x * r, y, core.z + nb.z * r)) + tb * GUARD)
        corners.append(out)
    out = []
    for c in range(8):
        out += corners[c]
        if mids and (c + 1) % 2 == 0:                              # side c + 1 is a face
            out.append(corners[c][-1].lerp(corners[(c + 1) % 8][0], 0.5))
    b = rnd(y)
    if b > 0:
        R = h + off
        out = [Vector((p.x * (1 - b + b * R / max(math.hypot(p.x, p.z), 1e-6)), y, p.z * (1 - b + b * R / max(math.hypot(p.x, p.z), 1e-6)))) for p in out]
    return out


def loft(profile, guard=False, arc=ARC, caps=False, mids=False):
    """A closed solid swept round the axis through profile [(y, h, off)], a closed loop (or capped
    at both ends when caps)."""
    bm = bmesh.new()
    rings = [[bm.verts.new(p) for p in ring(y, h, off, guard, arc=arc, mids=mids)] for y, h, off in profile]
    pairs = list(zip(rings, rings[1:])) + ([] if caps else [(rings[-1], rings[0])])
    for lo, hi in pairs:
        n = len(lo)
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((lo[j], lo[k], hi[k], hi[j]))
    if caps:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def sheet_ring(y, half_w, lift, skips=(), arc=3, mids=False):
    """A hairline seam all round at y: a thin ribbon lift proud, top only, broken where skips
    [(side, u0, u1)] say (openings). With mids (the nose) it is whole: skips are not read."""
    bm = bmesh.new()
    lo_r, hi_r = ring(y - half_w, H(y - half_w), lift, arc=arc, mids=mids), ring(y + half_w, H(y + half_w), lift, arc=arc, mids=mids)
    if mids:
        n = len(lo_r)
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new([bm.verts.new(p) for p in (lo_r[j], lo_r[k], hi_r[k], hi_r[j])])
        _face_out(bm)
        return bm
    n = len(lo_r)
    per = arc + 1
    for j in range(n):
        k = (j + 1) % n
        if j % per == arc:                                        # a flat: from corner c's end to corner c + 1's start
            side = (j // per + 1) % 8
            t = Vector(M.side(side)['t'])
            ua, ub = lo_r[j].dot(t), lo_r[k].dot(t)
            cuts = [0.0, 1.0]
            spans = []
            for s, u0, u1 in skips:
                if s == side:
                    spans.append(((u0 - ua) / (ub - ua), (u1 - ua) / (ub - ua)))
                    cuts += [min(max((u0 - ua) / (ub - ua), 0), 1), min(max((u1 - ua) / (ub - ua), 0), 1)]
            cuts = sorted(set(cuts))
            for a, b in zip(cuts, cuts[1:]):
                mid = (a + b) / 2
                if b - a < 1e-6 or any(s0 < mid < s1 for s0, s1 in spans):
                    continue
                q = [lo_r[j].lerp(lo_r[k], a), lo_r[j].lerp(lo_r[k], b), hi_r[j].lerp(hi_r[k], b), hi_r[j].lerp(hi_r[k], a)]
                bm.faces.new([bm.verts.new(p) for p in q])
        else:
            bm.faces.new([bm.verts.new(p) for p in (lo_r[j], lo_r[k], hi_r[k], hi_r[j])])
    _face_out(bm)
    return bm


def _face_out(bm):
    """Turns a sheet's faces to look away from the axis."""
    bm.normal_update()
    flip = [f for f in bm.faces if f.normal.dot(Vector((f.calc_center_median().x, 0, f.calc_center_median().z))) < 0]
    if flip:
        bmesh.ops.reverse_faces(bm, faces=flip)


def cut_strip(i, cut, y0, y1, skips=()):
    """A hairline seam down side i at u = cut * 0.7 * H(y), from y0 to y1, broken by skips [(y0, y1)]."""
    bm = bmesh.new()
    knots = sorted(set([y0, y1] + [min(max(v, y0), y1) for a, b in skips for v in (a, b)]))
    for a, b in zip(knots, knots[1:]):
        mid = (a + b) / 2
        if b - a < 1e-6 or any(s0 < mid < s1 for s0, s1 in skips):
            continue
        q = []
        for y, du in ((a, -0.0035), (a, 0.0035), (b, 0.0035), (b, -0.0035)):
            q.append(pt(i, cut * 0.7 * H(y) + du, y, 0.0025))
        bm.faces.new([bm.verts.new(p) for p in q])
    _face_out(bm)
    return bm


def hexhead(at, n, r, h, sink=0.003, rivet=False):
    """A six-sided bolt head standing h off a surface at at (normal n); a rivet is its top only."""
    n = Vector(n).normalized()
    x = n.cross(Vector((0, 1, 0)) if abs(n.y) < 0.9 else Vector((1, 0, 0))).normalized()
    y = n.cross(x)
    bm = bmesh.new()
    top = [bm.verts.new(Vector(at) + n * h + (x * math.cos(k * math.pi / 3) + y * math.sin(k * math.pi / 3)) * r * 0.85) for k in range(6)]
    if rivet:
        first = bm.faces.new(top)
    else:
        low = [bm.verts.new(Vector(at) - n * sink + (x * math.cos(k * math.pi / 3) + y * math.sin(k * math.pi / 3)) * r) for k in range(6)]
        first = bm.faces.new(top)
        for k in range(6):
            j = (k + 1) % 6
            bm.faces.new((low[k], low[j], top[j], top[k]))
    bm.normal_update()
    if first.normal.dot(n) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


# ---------------------------------------------------------------------------------------------
# Outlines on a side: lists of (u, y), anticlockwise seen from outside (u right, y up).

def offset(loop, d):
    """A convex loop moved d outward (negative: inward), each corner mitred."""
    n = len(loop)
    out = []
    for k in range(n):
        p0, p1, p2 = Vector(loop[k - 1]), Vector(loop[k]), Vector(loop[(k + 1) % n])
        e0, e1 = (p1 - p0).normalized(), (p2 - p1).normalized()
        n0, n1 = Vector((e0.y, -e0.x)), Vector((e1.y, -e1.x))   # outward for an anticlockwise loop
        b = (n0 + n1).normalized()
        out.append(tuple(p1 + b * d / max(b.dot(n0), 0.3)))
    return out


def rounded(u0, u1, y0, y1, r, steps=3):
    """A rectangle with its corners rounded to r."""
    loop = []
    for cu, cy, a0 in ((u1 - r, y0 + r, -90), (u1 - r, y1 - r, 0), (u0 + r, y1 - r, 90), (u0 + r, y0 + r, 180)):
        for k in range(steps + 1):
            a = math.radians(a0 + 90 * k / steps)
            loop.append((cu + r * math.cos(a), cy + r * math.sin(a)))
    return loop


def bevelled(quad, c=0.025):
    """A window's four corners each cut by c."""
    loop = []
    n = len(quad)
    for k in range(n):
        p0, p1, p2 = Vector(quad[k - 1]), Vector(quad[k]), Vector(quad[(k + 1) % n])
        loop.append(tuple(p1 + (p0 - p1).normalized() * c))
        loop.append(tuple(p1 + (p2 - p1).normalized() * c))
    return loop


def circle(cu, cy, r, n=32):
    return [(cu + r * math.cos(2 * math.pi * k / n - math.pi / 2), cy + r * math.sin(2 * math.pi * k / n - math.pi / 2)) for k in range(n)]


def fine(loop, step):
    """A loop with points added so no edge is longer than step (to follow the nose's curve)."""
    out = []
    for k in range(len(loop)):
        a, b = Vector(loop[k]), Vector(loop[(k + 1) % len(loop)])
        n = max(1, math.ceil(abs(b.y - a.y) / step))                 # the nose is flat across u, curved only up it
        out += [tuple(a.lerp(b, j / n)) for j in range(n)]
    return out


def band_solid(side, layers, caps=False):
    """A closed solid through loops: layers [(loop, o)], all loops the same length; a ring (the last
    layer joins the first) unless caps."""
    bm = bmesh.new()
    rings = [[bm.verts.new(pt(side, u, y, o)) for u, y in loop] for loop, o in layers]
    pairs = list(zip(rings, rings[1:])) + ([] if caps else [(rings[-1], rings[0])])
    for lo, hi in pairs:
        n = len(lo)
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((lo[j], lo[k], hi[k], hi[j]))
    if caps:
        bm.faces.new(rings[0])
        bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def cutter(side, loop, front=0.12, back=-0.45):
    return band_solid(side, [(loop, front), (loop, back)], caps=True)


def window(stand, side, loop, width, proud, deep, bolts=True, pitch=0.15, every=1):
    """A window: a chamfered frame in 'dark' with its reveal running deep + 2 cm back, a gasket, a
    bolt row and a glass slab. Gives the wall's cutter."""
    back = -(deep + 0.02)
    ch = min(0.01, width * 0.3)
    stand.add('crew', 'dark', band_solid(side, [
        (loop, back), (loop, proud), (offset(loop, width - ch), proud),
        (offset(loop, width), -0.012), (offset(loop, 0.02), back)]))  # the outer edge runs from the top's chamfer straight down into the wall
    stand.add('crew', 'gasket', band_solid(side, [
        (offset(loop, -0.012), -M.GLASS_SUNK + 0.008), (offset(loop, 0.004), -M.GLASS_SUNK + 0.008), (offset(loop, 0.004), -M.GLASS_SUNK - 0.014)]))
    stand.add('crew', 'glass', band_solid(side, [(offset(loop, 0.006), -M.GLASS_SUNK), (offset(loop, 0.006), -M.GLASS_SUNK - 0.008)], caps=True), smooth=10)
    if bolts:
        mid = offset(loop, width * 0.5)
        heads = []
        n = len(mid)
        for k in range(n):
            a, b = Vector(mid[k]), Vector(mid[(k + 1) % n])
            m = max(1, round((b - a).length / pitch))
            for j in range(m):
                p = a.lerp(b, (j + 0.5) / m)
                if (b - a).length < pitch * 0.5 or k % every:
                    continue
                at = pt(side, p.x, p.y, proud)
                heads.append(hexhead(at, pt(side, p.x, p.y, proud + 1) - at, 0.009, 0.003, rivet=True))
        if heads:
            stand.add('crew', 'metal', kit.join(*heads), smooth=10)
    return cutter(side, offset(loop, 0.01))


def sleeve(side, loop, back, wall=0.03, front=-0.004):
    """A reveal's lining: a tube from just inside the face back to back."""
    return band_solid(side, [(loop, back), (loop, front), (offset(loop, wall), front), (offset(loop, wall), back)])


def steps(a, b, n):
    """n heights from a to b: rings for the shade bake to land on."""
    return [(a + b) / 2] if n == 1 else [a + (b - a) * k / (n - 1) for k in range(n)]


def build(stand):
    y0, y1 = M.SECTIONS['thrust']
    sk = y0 - M.SKIRT['deep']                                      # 1.41: the lip's foot
    h0 = M.half_at(y0)
    w = M.SKIRT['inset']                                           # 0.05: the lip's wall

    # ----- lower: thrust section with its skirt lip, tank section, the bolted ring at 4.0 -----
    RL, WL = 0.12, 0.13                                            # the foot's roll and the lip's wall seen from the deck
    roll = [(sk + RL - RL * math.cos(a), h0, -RL + RL * math.sin(a)) for a in (math.radians(d) for d in (90, 60, 30, 0))]
    stand.add('lower', 'thrust', loft(
        [(y1, M.half_at(y1), 0.0), (y1, M.half_at(y1), -0.25), (1.525, h0, -0.25), (1.525, h0, -WL), (sk + 0.01, h0, -WL)] + roll[::-1], guard=True))  # the base plate's rim sinks into the wall above the ledge
    stand.add('lower', 'soot', loft([(sk + 0.03, h0, -WL + 0.01), (sk + 0.03, h0, -WL - 0.004), (1.52, h0, -WL - 0.004), (1.52, h0, -WL + 0.01)], arc=1))
    t0, t1 = M.SECTIONS['tank']
    stand.add('lower', 'tank', loft([(t0, M.half_at(t0), 0.0), (t1, M.half_at(t1), 0.0), (t1, M.half_at(t1), -0.3), (t0, M.half_at(t0), -0.3)], guard=True))

    GROOVE, LIP_P, GROOVE_P = 0.022, M.BAND_PROUD, 0.012           # a field joint: two flange lips with a bolted groove between

    def joint(y):
        hb, b = M.BAND / 2, 0.006
        lip = [(y, -0.03), (y - hb, LIP_P - b), (y - hb + b, LIP_P), (y - GROOVE, LIP_P), (y - GROOVE, GROOVE_P),
               (y + GROOVE, GROOVE_P), (y + GROOVE, LIP_P), (y + hb - b, LIP_P), (y + hb, LIP_P - b)]
        return loft([(yy, H(yy), o) for yy, o in lip], arc=2)

    def joint_bolts(y, pitch):
        heads = []
        for i in range(0, 8, 2):                                   # on the four faces, where the eye is
            s = M.side(i)
            h = H(y)
            L = s['half'] * h - 0.414 * fil(y, h) - 0.05
            n = max(1, int(2 * L / pitch))
            for j in range(n + 1):
                u = -L + 2 * L * j / n
                heads.append(hexhead(pt(i, u, y, GROOVE_P), Vector(s['n']), 0.02, 0.011))
        return kit.join(*heads)

    stand.add('lower', 'band', joint(4.0))
    stand.add('lower', 'metal', joint_bolts(4.0, 0.35), smooth=10)

    # access panels on the thrust section, with fasteners at corners and mid-edges
    fast = []
    for i, u0, u1 in ((2, -0.55, 0.45), (4, 0.45, 1.2), (4, -1.2, -0.45), (0, -1.05, -0.35)):
        surf = (lambda i: lambda u, v, off: pt(i, u, v, off))(i)
        stand.add('lower', 'thrust', kit.shell(surf, u0, u1, 1.95, 3.25, depth=0.004, sink=0.003, chamfer=0.002, nu=1, nv=1), smooth=10)
        for u in (u0 + 0.03, u1 - 0.03):                               # the corners
            for v in (1.98, 3.22):
                at = pt(i, u, v, 0.004)
                fast.append(hexhead(at, Vector(M.side(i)['n']), 0.011, 0.004))
    stand.add('lower', 'dark', kit.join(*fast), smooth=10)            # dull painted heads that read by their shadow

    # seams and rivets on the lower sections
    rows_t = [y for y in M.SEAM_ROWS['thrust'] + M.SEAM_ROWS['tank'] if y not in (1.55, 4.0, 9.3)]
    seams_t = [sheet_ring(y, 0.0035, 0.0025) for y in M.SEAM_ROWS['thrust'] if y in (2.35, 3.1)]
    seams_k = [sheet_ring(y, 0.0035, 0.0025) for y in M.SEAM_ROWS['tank'] if y not in (4.0, 9.3)]
    for i in (0, 2, 6):
        seams_t.append(cut_strip(i, 0.0, 1.47, 3.955, [(y - 0.004, y + 0.004) for y in (2.35, 3.1)]))
        seams_k.append(cut_strip(i, 0.0, 4.045, 9.255, [(y - 0.004, y + 0.004) for y in (5.33, 6.66, 7.99)]))
    stand.add('lower', 'seam_thrust', kit.join(*seams_t), smooth=10)
    stand.add('lower', 'seam_tank', kit.join(*seams_k), smooth=10)
    rv = []
    for ry in (2.35, 3.1):
        y = ry - 0.0035 - 0.012
        for i in (0, 2, 6):                                        # the radiators' face (4) carries fin A's root
            s = M.side(i)
            L = s['half'] * M.half_at(y) - 0.414 * FIL - 0.03
            n = max(1, int(2 * L / 0.45))
            for j in range(n + 1):
                u = -L + 2 * L * j / n
                rv.append(hexhead(pt(i, u, y, 0.0), Vector(s['n']), 0.007, 0.002, rivet=True))
    stand.add('lower', 'dark', kit.join(*rv), smooth=10)

    # ----- crew: the shell with every opening, the nose, the rings, the accent -----
    c0, c1 = M.SECTIONS['crew']
    # rings at the openings' edges, so the shade bake stays local
    shell = loft([(c0, M.half_at(c0), 0.0)] + [(y, M.half_at(y), 0.0) for y in (11.55, 13.3, 13.75, 15.45)] + [(c1, M.half_at(c1), 0.0), (c1, M.half_at(c1), -M.WALL), (c0, M.half_at(c0), -M.WALL)], guard=True)
    cuts = []
    for name, wdef in M.WINDOWS.items():
        if name == 'overhead':
            continue
        cuts.append(window(stand, wdef['side'], bevelled(wdef['outline'], 0.02), wdef['frame'], wdef['proud'], wdef['deep']))
    P = M.PORTS
    for u in P['u']:
        cuts.append(window(stand, P['side'], circle(u, P['y'], P['r'], 24), P['frame'], P['proud'], P['deep'], pitch=0.05, every=2))
    hd = M.HATCH
    hloop = rounded(hd['u'][0], hd['u'][1], hd['y'][0], hd['y'][1], hd['corner'])
    stand.add('crew', 'plate', sleeve(hd['side'], hloop, -(hd['deep'] + 0.02)))
    cuts.append(cutter(hd['side'], offset(hloop, 0.012)))
    rc = M.RECESS
    rloop = rounded(rc['u'][0], rc['u'][1], rc['y'][0], rc['y'][1], 0.03, steps=1)
    stand.add('crew', 'dark', sleeve(rc['side'], rloop, -rc['deep']))            # dark walls and back, so the cage's rails stand out
    stand.add('crew', 'dark', band_solid(rc['side'], [(offset(rloop, 0.03), -rc['deep'] + 0.01), (offset(rloop, 0.03), -rc['deep'] - 0.03)], caps=True))
    stand.add('crew', 'dark', band_solid(rc['side'], [(rloop, -0.01), (rloop, 0.004), (offset(rloop, 0.011), 0.015), (offset(rloop, rc['lip'] - 0.008), 0.015),
                                                      (offset(rloop, rc['lip']), 0.007), (offset(rloop, rc['lip']), -0.01)]))  # a lip chamfered on both edges
    cuts.append(cutter(rc['side'], offset(rloop, 0.012)))
    shell = kit.carve(shell, kit.join(*cuts))
    stand.add('crew', 'crew', shell)

    # nose: a faceted ogive, rings every 0.15 m, a small rounded cap, hollow behind the overhead
    n0 = NOSE_FROM
    tip = M.PROFILE[-1][0]
    ys = [n0 + (tip - n0) * k / round((tip - n0) / 0.2) for k in range(round((tip - n0) / 0.2) + 1)]
    prof = [(y, H(y), 0.0) for y in ys]
    hc = H(tip)
    cap = [(tip + (TOP - tip) * math.sin(a), hc * math.cos(a), 0.0) for a in (math.radians(d) for d in (40, 80))]  # a spun cap, the spike's socket
    prof += cap
    prof += [(17.3, H(17.3), -M.WALL), (n0, H(n0), -M.WALL)]
    nose = loft(prof, mids=True, arc=3)
    ov = M.WINDOWS['overhead']
    oloop = fine(bevelled(ov['outline'], 0.02), 0.12)
    nose = kit.carve(nose, window(stand, 0, oloop, ov['frame'], ov['proud'], ov['deep'] - 0.02))
    stand.add('crew', 'nose', nose)

    stand.add('crew', 'band', joint(9.3))
    stand.add('crew', 'band', joint(15.8))
    stand.add('crew', 'metal', kit.join(joint_bolts(9.3, 0.45), joint_bolts(15.8, 0.6)), smooth=10)
    a0, a1 = M.ACCENT_RING
    stand.add('crew', 'accent', loft([(a0, H(a0), -0.006), (a0, H(a0), 0.01), (a1, H(a1), 0.01), (a1, H(a1), -0.006)], arc=2))
    ab = M.ACCENT_BAR
    stand.add('crew', 'accent', kit.shell(lambda u, v, off: pt(0, u, v, off), ab['u'][0], ab['u'][1], ab['y'][0], ab['y'][1], depth=0.01, sink=0.004, chamfer=0.002, nu=1, nv=1), smooth=10)

    # seams on the crew section and the nose, broken at the openings
    skip = {
        10.62: [(6, -0.8, 0.8)],
        12.0: [(6, -0.48, 0.48)],
        14.35: [(0, 0.6, 1.11), (0, -1.11, -0.6)],
    }
    cs = [sheet_ring(y, 0.0035, 0.0025, skip.get(y, ())) for y in M.SEAM_ROWS['crew'] if y not in (9.3, 15.8)]
    rows_c = [(y - 0.004, y + 0.004) for y in M.SEAM_ROWS['crew']]
    for i in (2, 4):
        cs.append(cut_strip(i, 0.0, 9.345, 15.755, rows_c))
    cs.append(cut_strip(6, 0.0, 9.345, 15.755, rows_c + [(9.3, 11.56), (11.6, 13.3)]))
    for cut in M.SEAM_CUTS_FRONT:
        u = cut * 0.7 * M.half_at(14.0)
        holes = [(12.726 - 0.2, 12.726 + 0.2)] if any(abs(u - pu) < 0.2 for pu in P['u']) else []
        holes += [(13.85, 15.49)]
        cs.append(cut_strip(0, cut, 9.345, 15.755, rows_c + holes))
    stand.add('crew', 'seam', kit.join(*cs), smooth=10)
    ns = [sheet_ring(y, 0.0035, 0.0025, mids=True) for y in M.SEAM_ROWS['nose'] if y not in (15.8, 18.65, 16.35)]
    stand.add('crew', 'seam', kit.join(*ns), smooth=10)
