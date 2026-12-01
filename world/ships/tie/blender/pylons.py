"""The TIE Fighter's two pylons: the short arms that carry the wings, each straight out from the
ball's flank along x at hub height to the wing's inner hub. Built for +x and mirrored for -x.

Frame (world/ships/contract.md): metres, +z the nose, +y up, +x the ship's own left. A pylon's axis
is the line y = M.CY, z = 0; its sections are (tall in y, deep in z). From the ball out:
  - the root fairing: a lip 3 cm wide and 1.5 cm proud laid on the ball's sphere all round where
    the wedge leaves it (inside M.SIDE_CLEAR), a ring of hex bolts on it;
  - the wedge: one smooth skin with rounded chamfered corners, M.PYLON_ROOT where it leaves the
    ball, tapering hard to 1.03 tall at x 1.60 and on to 0.52 x 0.40 at x 2.20, hairline seams laid
    on it (shipkit.seamed); the stepped fitting M.PYLON_BLOCK lies on its top and bottom faces;
  - the neck: a bare round tube M.PYLON_NECK across, a turned collar where it leaves the wedge,
    its top under 0.30 above the axis at x = 2.51 (a test keeps that clear); a pipe on the fore and
    the after face, each out of a flanged union on the wedge, bent down along the neck in clamp
    saddles and into a union on the cuff's taper;
  - the cuff: a turned sleeve, tapering up off the neck to a flange, the flat run M.CUFF_R over
    M.CUFF_X with two raised metal bands, a second flange at its outer end; each flange carries a
    ring of hex bolts on its inner face;
  - the shoe: a stepped block run 4 cm past M.SEAT_X into the wing's inner hub, a clamp strap over
    its top and bottom, a raised cover plate with two bolts on its fore and aft faces.
Nothing comes inside x = M.PYLON_FROM or past x = 3.10.

For the page:
  - no face is left for a marking (the pylons carry none);
  - the hub seat the shoe sinks into: x = +-M.SEAT_X, y = M.CY, z = 0.
"""
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
CY = M.CY
X0 = M.PYLON_FROM
SHOE_END = M.SEAT_X + 0.04                                         # 3.055: 4 cm into the wing's hub
CORNER = 0.05                                                      # the wedge's rounded corner
WEDGE = [(X0, 1.50, 0.80), (1.12, M.PYLON_ROOT[0], M.PYLON_ROOT[1]), (1.60, 1.03, 0.62), (2.20, 0.52, 0.40), (2.30, 0.44, 0.35)]
NECK_R = M.PYLON_NECK[0] / 2                                       # 0.17
NECK_X = (2.26, 2.62)                                              # the tube's run, its ends sunk in the wedge and the cuff
PIPE_R = 0.024                                                     # the conduits on the fore and after faces


def rrect(t, d, c, segs=3):
    """A rectangle t tall and d deep, corners rounded c in segs facets: (y, z) points round it."""
    c = min(c, t * 0.45, d * 0.45)
    pts = []
    for sy, sz, a0 in ((1, 1, 0.0), (-1, 1, 90.0), (-1, -1, 180.0), (1, -1, 270.0)):
        cy, cz = sy * (t / 2 - c), sz * (d / 2 - c)
        for k in range(segs + 1):
            a = math.radians(a0 + 90.0 * k / segs)
            pts.append((cy + c * math.cos(a), cz + c * math.sin(a)))
    return pts


def xsolid(sections, c=0.012, segs=2):
    """A closed chamfered box along x through sections (x, tall, deep[, y, z]): y and z are the
    section's middle off the pylon's axis."""
    bm = bmesh.new()
    rings = []
    for s in sections:
        x, t, d = s[:3]
        oy, oz = (s[3], s[4]) if len(s) > 3 else (0.0, 0.0)
        rings.append([bm.verts.new((x, CY + oy + y, oz + z)) for y, z in rrect(t, d, c, segs)])
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def wedge_at(x):
    """(tall, deep) of the wedge at x, on its straight runs between WEDGE's sections."""
    for a, b in zip(WEDGE, WEDGE[1:]):
        if x <= b[0] or b is WEDGE[-1]:
            f = (x - a[0]) / (b[0] - a[0])
            return a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f


RING = [rrect(t, d, CORNER, 2) for _, t, d in WEDGE]
COUNT = len(RING[0])


def skin(u, v, off):
    """The wedge's skin for seamed(): u round it from the top's fore edge (0 to TAU, a vertex line
    at every TAU / COUNT), v = x along it, raised off along its normal in the section's plane."""
    k = u / TAU * COUNT
    i = min(int(k), COUNT - 1)
    f = k - i
    j = (i + 1) % COUNT
    for s in range(len(WEDGE) - 1):
        if v <= WEDGE[s + 1][0] or s == len(WEDGE) - 2:
            break
    g = (v - WEDGE[s][0]) / (WEDGE[s + 1][0] - WEDGE[s][0])
    def at(ring):
        return Vector((ring[i][0] + (ring[j][0] - ring[i][0]) * f, ring[i][1] + (ring[j][1] - ring[i][1]) * f))
    p = at(RING[s]).lerp(at(RING[s + 1]), g)
    e = Vector(RING[s][j]) - Vector(RING[s][i])
    n = Vector((e.y, -e.x)).normalized()
    if n.dot(p) < 0:
        n = -n
    return Vector((v, CY + p.x + off * n.x, p.y + off * n.y))


def hexbolt(at, normal, r=0.012):
    """A hex bolt head r across its corners standing out along normal from at, its open foot 4 mm
    under the surface."""
    bm = bmesh.new()
    h = r * 0.75
    lo = [bm.verts.new((r * math.cos(TAU * k / 6), -0.004, r * math.sin(TAU * k / 6))) for k in range(6)]
    hi = [bm.verts.new((r * math.cos(TAU * k / 6), h, r * math.sin(TAU * k / 6))) for k in range(6)]
    for k in range(6):
        bm.faces.new((lo[k], lo[(k + 1) % 6], hi[(k + 1) % 6], hi[k]))
    cap = bm.faces.new(list(reversed(hi)))
    bm.normal_update()
    if cap.normal.y < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    shipkit.along(bm, Vector(normal))
    return kit.move(bm, *at)


def onaxis(bm):
    """A shape built along +y on the y axis, turned to lie along +x on the pylon's axis."""
    for v in bm.verts:
        lx, ly, lz = v.co
        v.co = (ly, CY - lx, lz)                                   # a turn about z: winding kept
    return bm


def xlathe(profile, segments=24, closed=False):
    """A profile of (radius, x) turned round the pylon's axis."""
    return onaxis(kit.lathe(profile, segments=segments, closed=closed))


def sphere_x(y, z, lift=0.0):
    """x on the ball's skin (radius M.R about (0, CY, 0)) at y, z off the axis, lifted along x."""
    return math.sqrt(max(M.R * M.R - y * y - z * z, 0.0)) + lift


def fairing():
    """The root fairing: a lip laid on the sphere round the wedge where it leaves the ball. Gives
    (lip, [bolt bmesh])."""
    t, d = M.PYLON_ROOT
    def ring(e):
        base = rrect(t + 2 * e, d + 2 * e, CORNER + max(e, 0.0), 1)
        pts = []
        for a, b in zip(base, base[1:] + base[:1]):
            steps = max(1, round(math.dist(a, b) / 0.30))
            for k in range(steps):
                pts.append((a[0] + (b[0] - a[0]) * k / steps, a[1] + (b[1] - a[1]) * k / steps))
        return pts
    layers = [(-0.008, -0.025), (-0.004, 0.015), (0.026, 0.015), (0.032, -0.025)]
    rings = [ring(e) for e, _ in layers]
    bm = bmesh.new()
    vs = [[bm.verts.new((max(X0, sphere_x(y, z, lift)), CY + y, z)) for y, z in pts] for pts, (_, lift) in zip(rings, layers)]
    n = len(vs[0])
    for a, b in zip(vs, vs[1:] + vs[:1]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bolts = []
    mid = ring(0.014)
    for k in range(4):
        y, z = mid[round(k * len(mid) / 4 + len(mid) / 8) % len(mid)]
        p = Vector((sphere_x(y, z, 0.015), CY + y, z))
        bolts.append(hexbolt(p, Vector((p.x, y, z)).normalized(), 0.011))
    return bm, bolts


def side():
    """One pylon, for +x: {paint: [bmesh]}."""
    out = {'hull': [], 'plate': [], 'metal': []}

    # The root fairing on the ball.
    lip, bolts = fairing()
    out['plate'].append(lip)
    out['metal'] += bolts

    # The wedge: one smooth skin, hairline seams on it.
    out['hull'].append(xsolid(WEDGE, c=CORNER, segs=2))
    grid = ([TAU * k / COUNT for k in range(COUNT + 1)], [w[0] for w in WEDGE])
    seams = shipkit.seamed(skin, 0.0, TAU, 1.26, 2.24, grid=grid, panel_size=(0.75, 0.5), seed=7)
    out['plate'].append(seams['seams'])

    # The stepped fitting near the ball (M.PYLON_BLOCK), lying on the top and bottom faces.
    bx, (bw, bh, bd) = M.PYLON_BLOCK['x'], M.PYLON_BLOCK['size']
    for s in (1, -1):
        for (x0, x1, deep, rise, th) in ((bx - bw / 2, bx + bw / 2, bd, 0.0, bh / 2 + 0.01), (bx - bw / 2 + 0.08, bx + bw / 2 - 0.10, bd - 0.16, bh / 2, bh / 2 + 0.01)):
            secs = []
            for x in (x0, x1):
                top = wedge_at(x)[0] / 2 + rise
                secs.append((x, th, deep, s * (top + th / 2 - 0.01), 0.0))
            out['plate'].append(xsolid(secs, c=0.01, segs=1))

    # The neck: a bare tube, a turned collar where it leaves the wedge.
    out['hull'].append(xlathe([(NECK_R, NECK_X[0]), (NECK_R, NECK_X[1])], segments=16))   # its open ends lie inside the wedge and the cuff
    out['metal'].append(xlathe([(NECK_R - 0.005, 2.28), (0.215, 2.28), (0.215, 2.33), (NECK_R - 0.005, 2.335)], segments=16))

    # The conduits: out of a union on the wedge's face, bent along it and the neck into the cuff.
    for s, yp in ((1, 0.05), (-1, -0.05)):
        zf = lambda x: s * wedge_at(x)[1] / 2
        pts = [(1.78, CY + yp, zf(1.78) - s * 0.01), (1.785, CY + yp, zf(1.785) + s * 0.035), (1.84, CY + yp, zf(1.84) + s * (PIPE_R + 0.008)),
               (2.20, CY + yp, zf(2.20) + s * (PIPE_R + 0.006)), (2.32, CY + yp, s * 0.228), (2.66, CY + yp, s * 0.205)]
        out['metal'].append(kit.tube(pts, PIPE_R, segments=12, steps=1))
        for xc, zc in ((2.02, zf(2.02) + s * PIPE_R), (2.45, s * 0.205)):  # clamp saddles, 0.4 m apart, sunk into what they hold to
            out['metal'].append(kit.box(0.03, PIPE_R * 2 + 0.024, abs(zc) - 0.15 + PIPE_R + 0.008, at=(xc, CY + yp, s * (0.15 + abs(zc) + PIPE_R + 0.008) / 2), bevel=0.0))
        union = kit.lathe([(0.044, -0.01), (0.044, 0.012), (0.0, 0.012)], segments=12)
        shipkit.aim(union, '+z' if s > 0 else '-z')
        out['metal'].append(kit.move(union, 1.78, CY + yp, zf(1.78)))
        out['metal'].append(xlathe([(PIPE_R - 0.003, 2.55), (0.036, 2.55), (0.036, 2.59), (PIPE_R - 0.003, 2.59)], segments=12))  # open bore inside the pipe
        kit.move(out['metal'][-1], 0.0, yp, s * 0.205)

    # The cuff: tapering up off the neck to a flange, the flat run with two raised bands, a flange
    # at its outer end; a ring of bolts on each flange's inner face.
    c0, c1 = M.CUFF_X
    r, rf = M.CUFF_R, 0.365
    out['hull'].append(xlathe([(NECK_R - 0.01, 2.58), (0.172, 2.58), (0.31, 2.672), (rf, 2.672), (rf, c0 - 0.004), (r, c0 + 0.006),
                               (r, c1 - 0.03), (rf, c1 - 0.024), (rf, c1 + 0.008), (0.26, c1 + 0.03)], segments=24))  # open ends inside the neck and the shoe
    for xb in (2.76, 2.835):
        out['metal'].append(xlathe([(r - 0.004, xb), (r + 0.013, xb + 0.012), (r - 0.004, xb + 0.024)], segments=24))  # open underside sunk in the cuff
    for xf, rb in ((2.672, 0.335), (c1 - 0.03, 0.345)):
        for k in range(8 if xf > 2.7 else 8):
            a = TAU * (k + 0.5) / 8
            if xf < 2.7 and abs(math.sin(a)) > 0.93:
                continue                                           # the pipes come in here
            out['metal'].append(hexbolt((xf, CY + rb * math.cos(a), rb * math.sin(a)), (-1, 0, 0), 0.011))

    # The shoe: a stepped block clamped on the wing's inner hub, sunk into its seat.
    sh = M.SHOE['size']
    out['plate'].append(xsolid([(c1 - 0.01, 0.62, 0.58), (2.975, 0.62, 0.58)], c=0.03, segs=1))
    out['plate'].append(xsolid([(2.965, sh[1], sh[2]), (SHOE_END, sh[1], sh[2])], c=0.035, segs=1))
    for s in (1, -1):
        out['hull'].append(xsolid([(2.978, 0.52, 0.026, 0.0, s * (sh[2] / 2 + 0.007)), (3.042, 0.52, 0.026, 0.0, s * (sh[2] / 2 + 0.007))], c=0.006, segs=1))
        for dy in (-0.19, 0.19):
            out['metal'].append(hexbolt((3.01, CY + dy, s * (sh[2] / 2 + 0.02)), (0, 0, s), 0.013))
    return out


def build(stand):
    one = side()
    for paint, pieces in one.items():
        if not pieces:
            continue
        right = kit.join(*pieces)
        left = kit.mirror(kit.copy(right), 'x')
        stand.add('body', paint, kit.join(right, left))
