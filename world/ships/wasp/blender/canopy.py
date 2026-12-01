# The Wasp's way aboard as hardware: the one-piece blown canopy on its back hinge, the coaming round
# the cockpit opening it shuts on, the four sill latches, and the hook-on boarding ladder left on
# the port side (world/ships/wasp/blender/canopy.py, build(stand)).
#
# Frame: ship coordinates in metres (measures.py): +z the nose, +y up, the deck at y = 0, +x port.
# Built shut; the page turns the nodes about their pivots in measures.NODES:
#   canopy  the glass (a closed shell 8 mm thick lofted through M.BUBBLE on an elliptic arch, as the
#           page's own bubble, its foot raised 3 cm into the frame), its chamfered black foot frame
#           (3.6 cm thick, 4.7 cm deep) with a fastener row, the hoop at M.HOOP (a flat bonded strip
#           30 mm wide and 3.5 mm proud, a grey sealant bead along both edges, screw heads), the
#           latch keepers along each sill, a grab handle inside the port frame, two hinge arms to M.HINGE and the strut-head lugs at
#           M.STRUT['head'] (the page draws the rods)
#   body    the coaming: a flat sill cap, its outer face 1.9 cm outboard of the foot line (the page's
#           own coaming face, so its stencil strip at 2.3 cm lies on it) dropping to 3 cm under the
#           pod's skin, and its thin rubber seal line round the foot line, the hinge beam and brackets,
#           the strut-foot lugs at M.STRUT['foot'], and on the port side the kick-step, the grab
#           handle and the ladder's two hook receivers
#   latch_* a bright hook rising from a dark well between two cheeks, 2.7 cm over the frame's top,
#           turning about z at its pivot
#   ladder  stringers, four treads, the head platform with its grip plate, hooks, stand-offs, posts
#
# For the page:
#   - tread i (1 to 4): top face flat at y = i * 0.33, x from 1.92 - (i + 1) * 0.18 to 1.92 - i * 0.18,
#     z 0.43 to 0.93, facing +y; nothing stands on it
#   - the head platform's grip plate: top face flat at y 1.65, x 0.47 to 1.02, z 0.18 to 1.08, facing +y
#   - the hand-hold posts' tops: (1.00, 2.27, 0.20) and (1.00, 2.27, 1.06)
#   - the canopy's strut-head lugs' eyes: (+-0.32, 1.92, 0.25); the strut-foot lugs' eyes (+-0.30, 1.74, -0.40)
#   - the coaming's outer face along each sill: vertical, x = side * (half-width + 0.019), from 6 mm
#     under the sill down to the pod's skin, facing out: the page's STRIP (WARNING, call sign,
#     danger triangle, kick-step outline) lies 4 mm proud of it as before; the ladder's receivers
#     (z 0.42, 0.94) stand on it
#   - the frame's outer face (3.6 cm band) is black, no marking
#   - the grip plate meets the coaming's seal where the ladder hooks over the sill (both fixed by measures)
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

Y = Vector((0, 1, 0))
NU = 24                                     # bubble segments across, sill to sill
NV = 14                                     # bubble segments along, back to front
GLASS = 0.008                               # the bubble's wall
SUPER = 2.0                                 # the bubble's section: an elliptic arch, as today's page draws it
LIFT = 0.03                                 # the glass's foot stands this far over the sill, inside the frame
FRAME = [(-0.012, 0.0), (0.024, 0.0), (0.024, 0.043), (0.021, 0.047), (-0.009, 0.047), (-0.012, 0.044)]                                           # (out, up) off the foot line: 3.6 cm thick, 4.7 cm deep, chamfered
COAMING_FACE = 0.019                         # the coaming's outer face off the foot line: the page's own (aboard.js LIP), its stencil strip 3 mm proud of it
SEAL = [(-0.008, -0.006), (0.020, -0.006), (0.020, 0.002), (-0.008, 0.002)]                                                                        # a thin rubber line under the frame
Z0, Z1 = M.OPENING['z0'], M.OPENING['z1']


# ---- small solids ----

def solid(rings, closed=False):
    """A closed solid through rings of equal length (each a closed loop of Vectors): quads between
    consecutive rings, the loop of rings closed on itself or capped at both ends."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n, m = len(vs), len(vs[0])
    for i in range(n if closed else n - 1):
        a, b = vs[i], vs[(i + 1) % n]
        for j in range(m):
            bm.faces.new((a[j], a[(j + 1) % m], b[(j + 1) % m], b[j]))
    if not closed:
        bm.faces.new(vs[0])
        bm.faces.new(vs[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def rod(p0, p1, r, seg=6):
    """A plain prism from p0 to p1: bolt heads, pins."""
    a, b = Vector(p0), Vector(p1)
    d = (b - a).normalized()
    u = d.orthogonal().normalized()
    w = d.cross(u)
    ring = lambda c: [c + (u * math.cos(k * math.tau / seg) + w * math.sin(k * math.tau / seg)) * r for k in range(seg)]
    return solid([ring(a), ring(b)])


def join(parts):
    return kit.join(*parts)


# ---- the foot line ----

def S(s):
    return math.copysign(abs(s) ** (2 / SUPER), s)


def C(c):
    return abs(c) ** (2 / SUPER)


def zs():
    """The bubble's rows back to front, a little closer at the ends where it turns fastest."""
    return [Z0 + (Z1 - Z0) * (0.5 * k / NV + 0.5 * (1 - math.cos(math.pi * k / NV)) / 2) for k in range(NV + 1)]


def angles():
    return [-math.pi / 2 + math.pi * j / NU for j in range(NU + 1)]


def bubble_pt(z, a, inset=0.0):
    hw, sill, crown = M.bubble(z)
    return Vector(((hw - inset) * S(math.sin(a)), sill + max(0.002, crown - inset) * C(math.cos(a)), z))


def glass_pt(z, a, inset=0.0):
    """A point of the glass: the arch's foot raised LIFT into the frame, its crown where M.BUBBLE puts it."""
    hw, sill, crown = M.bubble(z)
    c = C(math.cos(a))
    top = max(LIFT + 0.004, crown)
    return Vector(((hw - inset) * S(math.sin(a)), sill + LIFT * (1 - c) + max(0.002, top - LIFT - inset) * c + LIFT * c, z))


def foot_loop():
    """The canopy's foot line all round: port sill back to front, the windscreen arch, the starboard
    sill front to back, the hinge arch. A list of points, no repeats."""
    rows = [Z0 + (Z1 - Z0) * k / 10 for k in range(11)]
    a = [-math.pi / 2 + math.pi * j / 6 for j in range(7)]
    port = [bubble_pt(z, math.pi / 2) for z in rows]
    front = [bubble_pt(Z1, x) for x in a[::-1][1:-1]]
    star = [bubble_pt(z, -math.pi / 2) for z in rows[::-1]]
    back = [bubble_pt(Z0, x) for x in a[1:-1]]
    return port + front + star + back


def loop_frames(points):
    """(point, out, up, mitre) round a closed loop: out level and away from the middle."""
    n = len(points)
    mid = sum(points, Vector()) / n
    outs = []
    for i in range(n):
        t = points[(i + 1) % n] - points[i]
        o = t.cross(Y)
        o.y = 0
        o.normalize()
        if o.dot(points[i] - mid) < 0:
            o = -o
        outs.append(o)
    frames = []
    for i in range(n):
        o = (outs[i - 1] + outs[i]).normalized()
        k = 1 / max(0.7, o.dot(outs[i]))
        frames.append((points[i], o, Y, k))
    return frames


def skin_y(z, x):
    """How high the pod's skin (as built, measures.skin_at) stands where it is x out from the middle."""
    prev = None
    for k in range(0, 181):
        p = M.skin_at(z, math.pi / 2 * k / 180)
        if prev and (prev[0] - x) * (p[0] - x) <= 0 and prev[0] != p[0]:
            return prev[1] + (p[1] - prev[1]) * (x - prev[0]) / (p[0] - prev[0])
        prev = p
    return M.section(z)[0]


def coaming(frames):
    """The coaming all round: the inner lip 7 cm in and 3 cm down, a flat cap, a small chamfer, and its
    outer face COAMING_FACE outboard, dropping to 3 cm under the pod's skin there (as the page's own
    face does), so the page's stencil strip lies on it at the same place as before."""
    rings = []
    for p, o, up, k in frames:
        q = p + o * COAMING_FACE * k
        d = min(0.22, max(0.03, p.y - skin_y(q.z, abs(q.x)) + 0.03))
        prof = [(-0.068, -0.030), (0.0, -0.030), (0.0, -d), (COAMING_FACE, -d), (COAMING_FACE, -0.006), (COAMING_FACE - 0.004, -0.004), (-0.068, -0.004)]
        rings.append([p + o * (a * k) + up * b for a, b in prof])
    return solid(rings, True)


def swept(frames, profile, closed=True):
    rings = [[p + o * (a * k) + up * b for a, b in profile] for p, o, up, k in frames]
    return solid(rings, closed)


def foot(z, side):
    """(point, out, up) on the foot line at z on one side (1 port, -1 starboard)."""
    p = bubble_pt(z, side * math.pi / 2)
    t = bubble_pt(z + 0.01, side * math.pi / 2) - bubble_pt(z - 0.01, side * math.pi / 2)
    o = t.cross(Y)
    o.y = 0
    o.normalize()
    if o.x * side < 0:
        o = -o
    return p, o, Y


def at_foot(z, side, out, up):
    p, o, u = foot(z, side)
    return p + o * out + u * up


def skin_x(z, y):
    """Where the pod's port skin (as built, measures.skin_at) stands at height y: (x, outward normal)."""
    prev = None
    for k in range(0, 181):
        t = math.pi / 2 * k / 180
        p = M.skin_at(z, t)
        if prev and (prev[1] - y) * (p[1] - y) <= 0 and prev[1] != p[1]:
            f = (y - prev[1]) / (p[1] - prev[1])
            x = prev[0] + (p[0] - prev[0]) * f
            dx, dy = p[0] - prev[0], p[1] - prev[1]
            nrm = Vector((-dy, dx, 0)).normalized()
            if nrm.x < 0:
                nrm = -nrm
            return x, nrm
        prev = p
    return M.flank(z, y), Vector((1, 0, 0))


def on_skin(z, y, off):
    x, n = skin_x(z, y)
    return Vector((x, y, z)) + n * off, n


# ---- the canopy ----

def glass():
    """The bubble as a closed shell GLASS thick: outer and inner skins, closed along the feet and ends."""
    bm = bmesh.new()
    rows, a = zs(), angles()
    outer = [[bm.verts.new(glass_pt(z, x)) for x in a] for z in rows]
    inner = [[bm.verts.new(glass_pt(z, x, GLASS)) for x in a] for z in rows]
    for i in range(NV):
        for j in range(NU):
            bm.faces.new((outer[i][j], outer[i][j + 1], outer[i + 1][j + 1], outer[i + 1][j]))
            bm.faces.new((inner[i][j], inner[i + 1][j], inner[i + 1][j + 1], inner[i][j + 1]))
    for i in range(NV):
        for j in (0, NU):
            bm.faces.new((outer[i][j], outer[i + 1][j], inner[i + 1][j], inner[i][j]))
    for i in (0, NV):
        for j in range(NU):
            bm.faces.new((outer[i][j], inner[i][j], inner[i][j + 1], outer[i][j + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def hoop(z=None, w=0.015, heads_on=True):
    """A bow across the glass at z (M.HOOP by default) as the reference's bonded frame: a flat strip 2w
    wide and 3.5 mm proud outside with a sealant bead along both edges and screw heads every 8 cm,
    following the glass's own rows, so no chord dips under it."""
    z = M.HOOP if z is None else z
    out, beads, heads = [], [[], []], []
    for k, a in enumerate(angles()):
        o = lambda inset, dz: glass_pt(z, a, inset) + Vector((0, 0, dz))
        out.append([o(0.0008, -w), o(0.0008, w), o(-0.0025, w), o(-0.0035, w - 0.002), o(-0.0035, -w + 0.002), o(-0.0025, -w)])
        for b, s in zip(beads, (-1, 1)):
            b.append([o(0.0006, s * (w + 0.003)), o(0.0006, s * (w - 0.001)), o(-0.0016, s * (w - 0.0005))])
        if heads_on and 1 < k < NU - 1 and k % 2 == 0:
            c, n = o(-0.0035, 0), (o(-0.01, 0) - o(0.0, 0)).normalized()
            heads.append(rod(c - n * 0.001, c + n * 0.0018, 0.0045, 5))
    for ring in (out[0], out[-1], beads[0][0], beads[0][-1], beads[1][0], beads[1][-1]):
        ring[:] = [p - Vector((0, 0.02, 0)) for p in ring]
    return solid(out), join([solid(b) for b in beads]), heads


def fasteners(frames):
    """Screw heads every 9 to 10 cm along the frame's outer face."""
    out = []
    pts = [f for f in frames]
    acc = 0.0
    for i in range(len(pts)):
        p0, o0, _, _ = pts[i]
        p1, o1, _, _ = pts[(i + 1) % len(pts)]
        seg = (p1 - p0).length
        s = 0.06 - acc if acc else 0.06
        while s < seg and o0.z > -0.7:
            f = s / seg
            p = p0.lerp(p1, f) + Y * 0.027
            o = o0.lerp(o1, f).normalized()
            out.append(rod(p + o * 0.0225, p + o * 0.028, 0.005, 5))
            s += 0.10
        acc = s - seg
    return out


def keepers():
    """The keepers along each sill on the frame's inner face, a pin across the two the hooks catch."""
    blocks, pins = [], []
    for side in (1, -1):
        for z in (-0.20, 0.05, 0.80, 1.05):
            p, o, u = foot(z, side)
            c = p + o * -0.020 + u * 0.032
            b = kit.box(0.022, 0.050, 0.07, bevel=0.0)
            kit.turn(b, 'y', math.degrees(math.atan2(o.x, o.z)) - 90 * side)
            blocks.append(kit.move(b, *c))
            if z in M.LATCH_Z:
                q = p + o * -0.031 + u * 0.053
                pins.append(rod(q - Vector((0, 0, 0.032)), q + Vector((0, 0, 0.032)), 0.005, 6))
    return blocks, pins


def hinge_arms():
    """Two arms from the hinge eyes on M.HINGE forward along the inside of the frame, and the eyes."""
    arms, eyes = [], []
    hx, hy, hz = M.HINGE
    for side in (1, -1):
        x0 = side * 0.30
        p_eye = Vector((x0, hy, hz))
        p_end = at_foot(-0.17, side, -0.018, 0.026)
        mid = Vector((side * 0.36, hy + 0.045, -0.33))
        arms.append(shipkit.beam(p_eye, mid, 0.011, bevel=0.0, square=True))
        arms.append(shipkit.beam(mid, p_end, 0.011, bevel=0.0, square=True))
        eyes.append(rod((x0 - 0.015, hy, hz), (x0 + 0.015, hy, hz), 0.022, 8))
    return arms, eyes


def strut_heads():
    """A bracket from the frame up to each strut-head lug, and the lug with its eye along x."""
    bars, lugs = [], []
    hx, hy, hz = M.STRUT['head']
    for side in (1, -1):
        p = Vector((side * hx, hy, hz))
        base = at_foot(hz - 0.04, side, -0.016, 0.03)
        base2 = at_foot(hz + 0.06, side, -0.016, 0.03)
        bars.append(shipkit.beam(base, p + Vector((side * 0.012, 0, 0)), 0.010, bevel=0.0, square=True))
        bars.append(shipkit.beam(base2, p + Vector((side * 0.012, 0, 0.0)), 0.008, bevel=0.0, square=True))
        lugs.append(rod((side * (hx - 0.003), hy, hz), (side * (hx + 0.027), hy, hz), 0.016, 8))
    return bars, lugs


def inner_handle():
    pts = [at_foot(z, 1, out, up) for z, out, up in ((0.28, -0.010, 0.020), (0.32, -0.045, 0.035), (0.56, -0.045, 0.035), (0.60, -0.010, 0.020))]
    return kit.tube(pts, 0.009, segments=6, steps=2)


# ---- the coaming and its fittings ----

def hinge_hardware():
    """The hinge beam under the coaming's back, a clevis either side of each eye with its pin, the
    strut-foot lugs."""
    metal, bright = [], []
    hx, hy, hz = M.HINGE
    metal.append(shipkit.beam((-0.40, hy - 0.032, hz - 0.012), (0.40, hy - 0.032, hz - 0.012), 0.022, square=True))
    for side in (1, -1):
        for dx in (-0.025, 0.025):
            metal.append(kit.extrude([(hz - 0.05, hy - 0.04), (hz + 0.03, hy - 0.04), (hz + 0.02, hy + 0.005), (hz - 0.01, hy + 0.028), (hz - 0.04, hy + 0.02)], 0.01, bevel=0.0, plane='zy', at=(side * 0.30 + dx, 0, 0)))
        bright.append(rod((side * 0.268, hy, hz), (side * 0.332, hy, hz), 0.007, 6))
        fx, fy, fz = M.STRUT['foot']
        fx *= side
        metal.append(kit.box(0.06, 0.012, 0.07, at=(fx, M.TUB['shelf'] + 0.004, fz), bevel=0.002))
        for dx in (-0.018, 0.018):
            metal.append(kit.extrude([(fz - 0.025, M.TUB['shelf']), (fz + 0.025, M.TUB['shelf']), (fz + 0.015, fy + 0.012), (fz - 0.015, fy + 0.012)], 0.008, bevel=0.0, plane='zy', at=(fx + dx, 0, 0)))
        bright.append(rod((fx - 0.026, fy, fz), (fx + 0.026, fy, fz), 0.006, 6))
    return metal, bright


def port_fittings():
    """On the port coaming's outer face: the kick-step, the grab handle, the ladder's receivers."""
    metal, black, accent = [], [], []
    # the kick-step: a raised rim round a dark well, a step bar across it
    z = 0.05
    y = M.bubble(z)[1] - 0.095
    rim = []
    for dz, dy in ((-0.07, -0.032), (0.07, -0.032), (0.07, 0.032), (-0.07, 0.032)):
        rim.append(on_skin(z + dz, y + dy, 0.0)[0])
    n = on_skin(z, y, 0)[1]
    ring = []
    for i in range(4):
        p = rim[i]
        q = (rim[(i + 1) % 4] - rim[i - 1]).normalized()
        ring.append((p, q))
    frames = []
    mid = sum(rim, Vector()) / 4
    for p, _ in ring:
        o = (p - mid)
        o = (o - n * o.dot(n)).normalized()
        frames.append((p, o, n, 1.4))
    metal.append(swept(frames, [(-0.008, -0.004), (0.008, -0.004), (0.008, 0.008), (-0.008, 0.008)]))
    c, nn = on_skin(z, y, 0.002)
    well = kit.box(0.012, 0.064, 0.14, bevel=0.0)
    kit.turn(well, 'z', math.degrees(math.atan2(nn.y, nn.x)))
    black.append(kit.move(well, *(c - nn * 0.004)))
    bar = rod(on_skin(z - 0.066, y - 0.012, 0.004)[0], on_skin(z + 0.066, y - 0.012, 0.004)[0], 0.006, 8)
    metal.append(bar)
    # the grab handle, 4.5 cm off
    yh = M.bubble(1.16)[1] - 0.06
    pts = [on_skin(1.07, yh, -0.004)[0], on_skin(1.09, yh, 0.04)[0], on_skin(1.24, yh, 0.04)[0], on_skin(1.26, yh, -0.004)[0]]
    accent.append(kit.tube(pts, 0.010, segments=6, steps=2))
    for zz in (1.07, 1.26):
        p, nn = on_skin(zz, yh, 0.0)
        metal.append(rod(p - nn * 0.004, p + nn * 0.006, 0.018, 6))
    # the receivers the ladder's hooks drop into
    for zz in (0.42, 0.94):
        p, o, u = foot(zz, 1)
        c = p + o * 0.030 + u * -0.032
        metal.append(kit.box(0.024, 0.030, 0.034, at=tuple(c), bevel=0.0))
        black.append(kit.box(0.006, 0.018, 0.016, at=tuple(c + o * 0.0102 + u * 0.004), bevel=0.0))
    return metal, black, accent


def latch(side, z):
    """A latch hook in its housing, at its pivot: two cheeks either side of a dark well sunk into the
    cap, the hook rising out of the well to stand 2.7 cm over the frame, its beak reaching outboard
    over the keeper's pin. Returns (hook, housing, well)."""
    lift = 0.008
    outline = [(-0.008, 0.0), (0.008, 0.0), (0.008, 0.040), (0.012, 0.046), (0.025, 0.046), (0.028, 0.050), (0.028, 0.056), (0.023, 0.062), (0.004, 0.062), (-0.008, 0.055)]
    hook = kit.extrude([(x, y + lift) for x, y in outline], 0.014, bevel=0.0, plane='xy')
    pin = rod((0.0, 0.010, -0.019), (0.0, 0.010, 0.019), 0.005, 6)
    hook = kit.join(hook, pin)
    cheeks = kit.join(*[kit.box(0.040, 0.026, 0.007, at=(0.004, 0.002, dz), bevel=0.0) for dz in (-0.0115, 0.0115)])
    well = kit.box(0.038, 0.016, 0.017, at=(0.004, -0.002, 0.0), bevel=0.0)
    p = Vector([c for n, c, _ in M.NODES if n == latch_name(side, z)][0])
    p0, o, _ = foot(z, side)
    ang = math.degrees(math.atan2(-o.z, o.x if side > 0 else -o.x))
    for bm in (hook, cheeks, well):
        if side < 0:
            kit.mirror(bm, 'x')
        kit.turn(bm, 'y', ang * side)
        kit.move(bm, *p)
    return hook, cheeks, well


def latch_name(side, z):
    return 'latch_' + ('port' if side > 0 else 'starboard') + '_' + ('aft' if z < 0.5 else 'fore')


# ---- the ladder ----

def ladder():
    L = M.LADDER
    alloy, rubber, metal, black = [], [], [], []
    zl, zr = L['z0'] + 0.04, L['z1'] - 0.04
    slope = L['tread'] / L['rise']
    x_at = lambda y: L['foot'] - 0.055 - (y + 0.0) * slope
    top_y = M.SILL - 0.025
    for z in (zl, zr):
        alloy.append(shipkit.beam((x_at(0.02), 0.02, z), (x_at(top_y), top_y, z), 0.02, square=True))
        rubber.append(kit.box(0.10, 0.04, 0.05, at=(x_at(0.0), 0.01, z), bevel=0.0))
    for i in range(1, L['risers']):
        front = L['foot'] - i * L['tread']
        top = i * L['rise']
        alloy.append(kit.box(L['tread'], 0.022, zr - zl - 0.02, at=(front - L['tread'] / 2, top - 0.011, (zl + zr) / 2), bevel=0.003))
        metal.append(rod((front + 0.004, top - 0.012, zl + 0.01), (front + 0.004, top - 0.012, zr - 0.01), 0.008, 5))
        for z, d in ((zl, -1), (zr, 1)):
            metal.append(rod((front - 0.09, top - 0.012, z + d * 0.018), (front - 0.09, top - 0.012, z + d * 0.024), 0.0065, 5))
    P = M.SILL_PLATE
    alloy.append(kit.box(P['x1'] - P['x0'], 0.012, P['z1'] - P['z0'], at=((P['x0'] + P['x1']) / 2, P['y'] - 0.006, (P['z0'] + P['z1']) / 2), bevel=0.003))
    ty = P['y'] - 0.012 - 0.014
    alloy.append(shipkit.beam((L['head'] - 0.02, ty, P['z0'] + 0.02), (L['head'] - 0.02, ty, P['z1'] - 0.02), 0.016, bevel=0.0, square=True))
    for z in (zl, zr, P['z0'] + 0.02, P['z1'] - 0.02):
        alloy.append(shipkit.beam((0.68, ty, z), (L['head'] - 0.02, ty, z), 0.014, bevel=0.0, square=True))
    for z in (zl, zr):
        hook = kit.extrude([(0.62, 1.652 - 0.012 - 0.002), (0.72, 1.638), (0.72, 1.626), (0.663, 1.626), (0.663, 1.585), (0.645, 1.578), (0.640, 1.590), (0.651, 1.596), (0.651, 1.626), (0.62, 1.626)], 0.012, bevel=0.0, plane='xy', at=(0, 0, z))
        metal.append(hook)
        f = M.flank(z, 1.20)
        alloy.append(shipkit.beam((x_at(1.20), 1.20, z), (f + 0.03, 1.20, z), 0.013, bevel=0.0, square=True))
        rubber.append(kit.box(0.03, 0.06, 0.07, at=(f + 0.012, 1.20, z), bevel=0.0))
        metal.append(rod((x_at(1.20) - 0.01, 1.20, z + (0.025 if z > 0.6 else -0.025)), (x_at(1.20) - 0.01, 1.20, z + (0.019 if z > 0.6 else -0.019)), 0.0065))
    for z in (P['z0'] + 0.02, P['z1'] - 0.02):
        x = L['head'] - 0.02
        alloy.append(shipkit.beam((x, ty - 0.01, z), (x, 2.255, z), 0.016, segments=8))
        rubber.append(kit.cylinder(0.021, 0.30, at=(x, 2.27 - 0.15, z), axis='y', segments=8, bevel=0.0))
    return alloy, rubber, metal, black


# ---- the part ----

def build(stand):
    loop = loop_frames(foot_loop())
    stand.add('canopy', 'glass', glass(), smooth=60)
    h_strip, h_seal, h_heads = hoop()
    stand.add('canopy', 'black', join([swept(loop, FRAME), h_strip]), smooth=30)
    stand.add('canopy', 'seam', h_seal, smooth=30)
    blocks, pins = keepers()
    arms, eyes = hinge_arms()
    bars, lugs = strut_heads()
    stand.add('canopy', 'metal', join(fasteners(loop) + blocks + arms + h_heads))
    stand.add('canopy', 'bright', join(pins + eyes + lugs + bars))
    stand.add('canopy', 'accent', inner_handle())

    stand.add('body', 'hull', coaming(loop), smooth=30)
    stand.add('body', 'rubber', swept(loop, SEAL), smooth=30)
    metal, bright = hinge_hardware()
    m2, black, accent = port_fittings()
    stand.add('body', 'strut', join(metal))
    stand.add('body', 'bright', join(bright))
    stand.add('body', 'metal', join(m2))
    stand.add('body', 'black', join(black))
    stand.add('body', 'accent', join(accent))

    for side in (1, -1):
        for z in M.LATCH_Z:
            hook, cheeks, well = latch(side, z)
            stand.add(latch_name(side, z), 'bright', hook)
            stand.add(latch_name(side, z), 'strut', cheeks)
            stand.add(latch_name(side, z), 'black', well)

    alloy, rubber, metal, black = ladder()
    stand.add('ladder', 'alloy', join(alloy))
    stand.add('ladder', 'rubber', join(rubber))
    stand.add('ladder', 'metal', join(metal))
