# The Heron's three tail fins, the legs it stands on: each fin a thick swept foil with a round
# leading edge, a blunt trailing edge, a fillet into the body and a rounded tip, a streamlined pod
# at the tip's lower corner carrying the leg; at each root a foil-wrapped fairing with copper edges,
# a pair of small attitude nozzles firing across and a landing lamp in its hood; a navigation lamp
# at each tip's leading corner; under each tip a stout oleo: a foil-wrapped sleeve with copper
# collars, braces up to the fin, torque links, a bright piston, a ball joint and a dished pad.
#
# Frame: the ship's (measures.py): +y up and to the nose, deck y = 0, the axis x = 0, z = 0. Each
# fin is built in its own plane, x = w across it, y up, z = r out from the axis, and turned onto
# its bearing about +y, so a local point (w, y, r) lands on M.fin_at(key, r, y, w).
#
# Nodes: 'body' takes the fins, fairings, nozzles, lamps, sleeves, braces and upper torque links;
# 'leg_a', 'leg_b', 'leg_c' take each piston, lower torque link, ball joint and pad (pivot
# M.leg_pivot(key); the page slides it M.STROKE down as the weight comes off).
#
# For the page:
#  - The fin's skin lies on the loft M.FIN_ROOT / M.FIN_TIP / M.FIN_THICK with the NACA section
#    (within 10 mm; the trailing edge only is held 6 mm either side of the plane), both faces
#    painted 'fin': lay the fin's picture by (r, y). Left clean on both faces: the registry
#    r 2.5 to 3.9 by y 2.9 to 3.4 (facing +-w), the NO STEP line y 4.0 to 4.1, the purple stripe
#    r 3.92 to 4.06 full height and the dark band 0.24 m under the leading edge.
#  - The root fairing is 'foil' from y 1.46 to 3.5: the crinkled foil picture goes on it.
#  - Landing lamp lens: middle at r = max(2.3, M.reach_at(2.9, bearing) + 0.34), y 2.3, w 0,
#    facing unit(0.45 out, -0.9 up) in the fin's plane: the beam starts there.
#  - Navigation lamp lens middle at M.fin_at(key, 4.33, 2.61), r 0.055.
#  - Nozzles: bell exits at r = M.reach_at(2.3, bearing) + 0.18, y 2.3, w +-0.36, firing +-w, on a
#    soot patch and a faired housing at w +-0.23 to 0.27.
#  - Pad: middle exactly at M.fin_at(key, 4.6, 0), r 0.26 at its widest, sole 1 cm under the deck.
#  - The tip pod and its blend are 'white', not 'fin': the fin's picture is not laid on them.
#  - Modelled seams only above y 3.3 (the spars); the rudder's outline is the picture's.
#  - Nothing of the fin or its pod stands beyond r 4.72 above the pad.
import math
import random

from mathutils import Vector

import kit
import shipkit
import measures as M

R0, R1 = M.FIN_ROOT['r'], M.FIN_TIP['r']
SPANS = (0.0, 0.06, 0.25, 0.46, 0.56, 0.78, 0.89, 1.0)                # span stations, kept off the seams' lines
CHORDS = 14                                                          # chord stations, bunched at both edges
TE_HALF = 0.006                                                      # the blunt trailing edge, half its thickness
SEAM_W, SEAM_UP = 0.0035, 0.0025                                     # a seam's half width and how proud it stands
SEAM_FLOOR = 3.3                                                     # no modelled seam under this: the fin's picture draws the sooted lower fin's
FILLET = 0.15                                                        # the root fillet's reach out onto the body and up the fin
# the oleo's radii, stouter than M.STRUT's: a 19 m hull stands on these
LEG = {'sleeve': 0.17, 'piston': 0.11, 'ball': 0.11, 'brace': 0.045, 'link': 0.035}
PAD_R = 0.26                                                         # the pad's widest: chocks stand 0.27 out (M.PAD)


def naca(s):
    s = max(0.0, min(1.0, s))
    return 0.2969 * math.sqrt(s) - 0.126 * s - 0.3516 * s ** 2 + 0.2843 * s ** 3 - 0.1036 * s ** 4


NMAX = max(naca(i / 2000) for i in range(2001))


def lerp(a, b, t):
    return a + (b - a) * t


def span_t(r):
    return max(0.0, min(1.0, (r - R0) / (R1 - R0)))


def le_y(r):
    return lerp(M.FIN_ROOT['y'][1], M.FIN_TIP['y'][1], span_t(r))


def te_y(r):
    return lerp(M.FIN_ROOT['y'][0], M.FIN_TIP['y'][0], span_t(r))


def thick(r):
    return lerp(M.FIN_THICK[0], M.FIN_THICK[1], span_t(r))


def chord_s(r, y):
    return (le_y(r) - y) / (le_y(r) - te_y(r))


def half(r, y):
    """Half the fin's thickness at (r, y): the loft's NACA section, the trailing edge held blunt."""
    s = chord_s(r, y)
    h = thick(r) / 2 * naca(s) / NMAX
    return max(h, TE_HALF) if s > 0.6 else h


def surf_r(key, y, w):
    """How far out along the fin's plane, w across it, the body's surface stands at height y."""
    lo, hi = 0.3, 3.5
    for _ in range(32):
        mid = (lo + hi) / 2
        x, _, z = M.fin_at(key, mid, y, w)
        if math.hypot(x, z) < M.reach_at(y, math.atan2(x, z)):
            lo = mid
        else:
            hi = mid
    return lo


def P(w, y, r):
    return Vector((w, y, r))


def skin(rings, closed=True, caps=True):
    """A closed solid through rings of local points, each ring as long as the others."""
    import bmesh
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(vs[0])
    for a, b in zip(vs, vs[1:]):
        for j in range(n if closed else n - 1):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    if caps:
        bm.faces.new(vs[0])
        bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def sheet(left, right, outward):
    """A thin strip lying on a skin (a seam), its face toward outward (a local vector)."""
    import bmesh
    bm = bmesh.new()
    a = [bm.verts.new(p) for p in left]
    b = [bm.verts.new(p) for p in right]
    for j in range(len(a) - 1):
        f = bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
        f.normal_update()
        if f.normal.dot(outward) < 0:
            f.normal_flip()
    return bm


def spun(profile, base, direction, segments, closed=False):
    """A lathe built along +y, turned onto direction and stood on base."""
    bm = kit.lathe(profile, segments, closed=closed)
    shipkit.along(bm, Vector(direction))
    return kit.move(bm, *base)


def onto(bm, key):
    return kit.turn(bm, 'y', math.degrees(M.FIN_BEARINGS[key]))


###############
# The fin
###############

def chord_ss():
    return [0.5 * (1 - math.cos(math.pi * i / (CHORDS - 1))) for i in range(CHORDS)]


def section(key, r, root=False, scale=1.0, dr=0.0):
    """One ring round the fin's section at r: the leading edge, down the +w face, up the -w face."""
    ss = chord_ss()
    pts = []
    def at(s, sgn):
        y = lerp(le_y(r), te_y(r), s)
        rr = min(r, surf_r(key, y, 0.0) - 0.03) if root else r
        return P(sgn * half(r, y) * scale, y, rr + dr * (1 - s * 0.3) if s < 0.98 else rr + dr * 0.7)
    pts.append(at(0.0, 1))
    pts += [at(s, 1) for s in ss[1:]]
    pts += [at(s, -1) for s in reversed(ss[1:])]
    return pts


def fin(key):
    rings = [section(key, lerp(R0, R1, t), root=(t == 0.0)) for t in SPANS]
    for phi in (42.0, 78.0):                                   # the rounded tip cap
        a = math.radians(phi)
        rings.append(section(key, R1, scale=math.cos(a), dr=0.05 * math.sin(a)))
    return skin(rings)


def fillets(key):
    """A concave strip either side of the root, from the body's surface onto the fin's face."""
    out = []
    a = M.FIN_BEARINGS[key]
    for sgn in (1, -1):
        rings = []
        for i in range(6):
            s = lerp(0.05, 0.68, i / 5)
            y = lerp(M.FIN_ROOT['y'][1], M.FIN_ROOT['y'][0], s)
            h = half(R0, y)
            f = FILLET
            if key == 'a' and y > 4.9:
                f = max(0.012, min(f, 0.205 - h))
            rc = surf_r(key, y, sgn * h)
            ring = [P(sgn * (h - 0.012), y, rc - 0.03), P(sgn * (h + f), y, surf_r(key, y, sgn * (h + f)) - 0.025)]
            for k in range(3):
                ph = math.radians(90 * k / 2)
                w = h + f - f * math.sin(ph)
                rb = surf_r(key, y, sgn * w)
                r = rb + f - f * math.cos(ph) - (0.003 if k == 0 else 0.0)
                ring.append(P(sgn * (w - (0.002 if k == 2 else 0.0)), y, r))
            rings.append(ring)
        out.append(skin(rings))
    return out


def seams(key):
    """The spar seams and the rudder's outline, hairlines either side, the livery's fields clear."""
    out = []
    def line(pts, steps):
        res = []
        for (r0, y0), (r1, y1) in zip(pts, pts[1:]):
            for i in range(steps):
                res.append((lerp(r0, r1, i / steps), lerp(y0, y1, i / steps)))
        res.append(pts[-1])
        return res
    hinge = lambda r: lerp(1.98, 1.58, (r - 2.3) / 1.92)
    runs = []
    for share in M.FIN_SPARS:
        r = lerp(R0, R1, share)
        top = le_y(r) - M.FIN_EDGE
        for y0, y1 in ((max(3.4, SEAM_FLOOR), 4.0), (4.1, top)):
            if y1 - y0 > 0.05:
                runs.append(line([(r, y0), (r, y1)], max(2, int((y1 - y0) / 0.25))))
    # the rudder's outline lies under SEAM_FLOOR: the fin's picture draws it; the hinge blocks mark it
    for sgn in (1, -1):
        for run in runs:
            left, right = [], []
            for i, (r, y) in enumerate(run):
                j0, j1 = run[max(0, i - 1)], run[min(len(run) - 1, i + 1)]
                dr, dy = j1[0] - j0[0], j1[1] - j0[1]
                n = math.hypot(dr, dy) or 1.0
                nr, ny = -dy / n * SEAM_W, dr / n * SEAM_W
                for (rr, yy), lst in (((r + nr, y + ny), left), ((r - nr, y - ny), right)):
                    lst.append(P(sgn * (half(rr, yy) + SEAM_UP), yy, rr))
            out.append(sheet(left, right, Vector((sgn, 0, 0))))
    return out


def hinges(key):
    out = []
    hinge = lambda r: lerp(1.98, 1.58, (r - 2.3) / 1.92)
    ang = math.degrees(math.atan2(1.58 - 1.98, 1.92))
    for r in (2.55, 2.95, 3.35, 3.75, 4.15):
        y = hinge(r)
        for sgn in (1, -1):
            h = half(r, y)
            bm = kit.box(0.018, 0.022, 0.07, bevel=0.0)              # along r, 7 cm long
            kit.turn(bm, 'x', -ang)
            out.append(kit.move(bm, sgn * (h + 0.002), y, r))
    return out


def pod():
    """The streamlined pod at the tip's lower corner, along the sleeve's line, carrying it: a foot
    ring the sleeve enters, a full body and a long tail drawn up the tip; and the fairing that
    blends it into the tip's faces."""
    top, knee = Vector((0, M.STRUT['top'], M.STRUT['r'])), Vector((0, M.STRUT['knee'][1], M.STRUT['knee'][0]))
    up = (top - knee).normalized()
    rs = LEG['sleeve']
    prof = [(0.0, -0.17), (rs + 0.012, -0.17), (rs + 0.022, -0.12), (rs + 0.02, 0.2), (0.14, 0.55), (0.07, 0.84), (0.0, 0.98)]
    body = spun(prof, top, up, 16)
    rings = []
    for i, y in enumerate((1.0, 1.25, 1.55, 1.85, 2.08)):
        t = i / 4
        hw = lerp(0.16, max(half(R1, y), 0.03) + 0.004, t)
        rc, hd = lerp(4.43, 4.36, t), lerp(0.13, 0.05, t)
        rings.append([P(*(lambda w, dz: (w, y, rc + dz))(*kit.superpoint(hw, hd, math.tau * j / 12, 2.6))) for j in range(10)])
    return body, skin(rings)


###############
# The root: fairing, nozzles, landing lamp
###############

def fairing(key, seed):
    rnd = random.Random(seed)
    fy = M.FIN_FAIRING['y']
    levels = [(fy[0], 0.92), (fy[0] + 0.05, 1.0), (1.9, 1.0), (2.4, 1.0), (2.9, 1.0), (3.3, 1.0), (3.44, 0.86), (fy[1], 0.6)]
    segs = 14
    rings, corners = [], ([], [])
    for li, (y, k) in enumerate(levels):
        t = (y - fy[0]) / (fy[1] - fy[0])
        sr = surf_r(key, y, 0.0)
        r_in = sr - M.FIN_FAIRING['in']
        r_out = sr + lerp(M.FIN_FAIRING['out'][0], M.FIN_FAIRING['out'][1], t) * k
        hw = lerp(M.FIN_FAIRING['half'][0], M.FIN_FAIRING['half'][1], t) * (0.5 + 0.5 * k)
        rc, hd = (r_in + r_out) / 2, (r_out - r_in) / 2
        ring = []
        for j in range(segs):
            a = math.tau * j / segs
            w, dz = kit.superpoint(hw, hd, a, 4.0)
            r = rc + dz
            if dz < 0:
                r += (surf_r(key, y, w) - sr) * (-dz / hd)
            jit = 0.0 if li in (0, len(levels) - 1) else rnd.uniform(-0.007, 0.007)
            nrm = Vector((w / hw ** 2, 0, dz / hd ** 2)).normalized()
            ring.append(P(w, y, r) + nrm * jit)
            if 0 < li < len(levels) - 1 and j in (3, 11):
                corners[0 if j == 3 else 1].append((P(w, y, r), nrm))
        rings.append(ring)
    strips = []
    for pts in corners:
        rs = []
        for p, n in pts:
            t = Vector((0, 1, 0)).cross(n).normalized()
            rs.append([p + n * 0.011 + t * 0.016, p + n * 0.011 - t * 0.016, p - n * 0.008 - t * 0.016, p - n * 0.008 + t * 0.016])
        strips.append(skin(rs))
    return skin(rings), strips


def nozzles(key):
    """{'plate', 'metal', 'bell', 'soot'} lists, either side: a stained plate on the fairing, a faired
    housing on it, a bolted flange, a bell with a rolled lip firing across, its throat."""
    out = {'plate': [], 'bell': [], 'soot': []}
    nz = M.FIN_NOZZLES
    r = M.reach_at(nz['y'], M.FIN_BEARINGS[key]) + nz['out']
    r0, r1 = nz['r']
    for sgn in (1, -1):
        d = (sgn, 0, 0)
        at = lambda w: P(sgn * w, nz['y'], r)
        # the stained patch on the foil, then the faired housing with its flange
        out['soot'].append(spun([(0.0, 0.0), (0.105, 0.0), (0.098, 0.016), (0.0, 0.016)], at(0.226), d, 12))
        out['plate'].append(spun([(0.0, 0.0), (0.072, 0.0), (0.066, 0.024), (0.054, 0.032), (0.058, 0.04), (0.0, 0.04)], at(0.234), d, 10))
        prof = [(r0 + 0.008, 0.0), (r1 + 0.003, nz['long'] - 0.01), (r1 + 0.007, nz['long']), (r1 - 0.004, nz['long'] - 0.004), (0.0, 0.03)]
        out['bell'].append(spun(prof, at(0.27), d, 16))
    return out


def landing_lamp(key):
    a = M.FIN_BEARINGS[key]
    lp = M.FIN_LAMP
    c = P(0.0, lp['y'], max(lp['r'], M.reach_at(2.9, a) + 0.34))
    d = Vector((0.0, -0.9, 0.45)).normalized()
    hood = spun([(0.0, -0.24), (0.095, -0.24), (0.075, 0.022), (0.062, 0.03), (0.056, -0.016), (0.0, -0.016)], c, d, 12)
    lens = spun([(0.0, -0.013), (lp['lens'], -0.006), (0.0, 0.014)], c, d, 12)
    return hood, lens


def nav_lamp(key):
    c = P(0.0, M.NAV['y'], M.NAV['r'])
    n = Vector((0.0, R1 - R0, M.FIN_ROOT['y'][1] - M.FIN_TIP['y'][1])).normalized()   # out of the leading edge
    n = Vector((0.0, n.y, n.z))
    base = spun([(0.0, -0.06), (0.042, -0.06), (0.042, -0.012), (0.0, -0.012)], c, n, 8)
    lens = kit.ball(M.NAV['lens'], at=tuple(c), segments=8, rings=4)
    return base, lens


###############
# The leg
###############

def leg(key):
    top = P(0.0, M.STRUT['top'], M.STRUT['r'])
    knee = P(0.0, M.STRUT['knee'][1], M.STRUT['knee'][0])
    ball = P(0.0, M.PAD['joint'], M.PAD['r'])
    pad_at = P(0.0, 0.0, M.PAD['r'])
    sd = (top - knee).normalized()
    sl = (top - knee).length
    rs, rp, rb = LEG['sleeve'], LEG['piston'], LEG['ball']
    fixed = {'foil': [], 'copper': [], 'metal': []}
    fixed['foil'].append(spun([(0.0, -0.03), (rs, -0.03), (rs, sl + 0.12), (0.0, sl + 0.12)], knee, sd, 20))
    for h in (sl - 0.2, 0.0):
        fixed['copper'].append(spun([(rs - 0.01, h - 0.035), (rs + 0.021, h), (rs - 0.01, h + 0.035)], knee, sd, 20, closed=True))
    hb = (0.72 - knee.y) / sd.y
    root = knee + sd * hb
    for r, y in ((3.75, te_y(3.75) + 0.02), (4.30, 0.98)):
        foot = root + (P(0.0, y, r) - root).normalized() * (rs - 0.01)
        fixed['metal'].append(shipkit.beam(foot, P(0.0, y, r), LEG['brace'], segments=10))
        fixed['metal'].append(kit.box(0.12, 0.08, 0.08, at=tuple(foot), bevel=0.0))
    # torque links, on the outboard side: upper fixed to the sleeve's foot, lower to the piston's foot
    o = Vector((0, 0, 1))
    pd = (ball - knee).normalized()
    u_lug = knee - sd * 0.04 + o * (rs + 0.03)
    l_lug = ball - pd * 0.2 + o * (rp + 0.04)
    apex = (u_lug + l_lug) / 2 + o * 0.1
    fixed['metal'].append(kit.box(0.1, 0.08, 0.08, at=tuple(knee - sd * 0.04 + o * rs), bevel=0.0))
    fixed['metal'].append(shipkit.beam(u_lug, apex, LEG['link'], square=True))
    moving = {'piston': [], 'metal': [], 'pad': []}
    pl = (knee - ball).length + 0.14
    moving['piston'].append(spun([(0.0, 0.03), (rb + 0.02, 0.05), (rp, 0.15), (rp, pl), (0.0, pl)], ball, -pd, 16))
    moving['metal'].append(shipkit.beam(l_lug, apex, LEG['link'], square=True))
    moving['metal'].append(kit.box(0.12, 0.07, 0.07, at=tuple(apex), bevel=0.0))                         # the links' knuckle
    moving['metal'].append(kit.box(0.1, 0.07, 0.07, at=tuple(ball - pd * 0.2 + o * rp), bevel=0.0))       # their lug on the piston
    moving['metal'].append(kit.ball(rb, at=tuple(ball), segments=10, rings=6))
    hp = M.PAD['high']
    prof = [(0.0, -0.004), (0.238, -0.004), (PAD_R, 0.035), (0.236, 0.078), (0.2, 0.05), (0.13, 0.045), (0.11, hp), (0.0, hp)]
    moving['pad'].append(spun(prof, pad_at, (0, 1, 0), 24))
    return fixed, moving


def build(stand):
    for i, key in enumerate(('a', 'b', 'c')):
        add = lambda node, paint, bm, smooth=35: stand.add(node, paint, onto(bm, key), smooth=smooth)
        add('body', 'fin', fin(key), smooth=50)
        for f in fillets(key):
            add('body', 'fin', f, smooth=50)
        body, blend = pod()
        add('body', 'white', body, smooth=50)
        add('body', 'white', blend, smooth=60)
        for s in seams(key):
            add('body', 'seam', s)
        for h in hinges(key):
            add('body', 'plate', h)
        skinbm, strips = fairing(key, 11 + i)
        add('body', 'foil', skinbm, smooth=60)
        for s in strips:
            add('body', 'copper', s)
        for paint, bms in nozzles(key).items():
            for bm in bms:
                add('body', paint, bm)
        hood, lens = landing_lamp(key)
        add('body', 'dark', hood)
        add('body', 'lamp_landing', lens)
        base, lens = nav_lamp(key)
        add('body', 'dark', base)
        add('body', M.NAV[key], lens)
        fixed, moving = leg(key)
        for paint, bms in fixed.items():
            for bm in bms:
                add('body', paint, bm, smooth=40)
        for paint, bms in moving.items():
            for bm in bms:
                add('leg_' + key, paint, bm, smooth=40)
