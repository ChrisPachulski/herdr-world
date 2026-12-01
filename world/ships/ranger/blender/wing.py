# The Ranger's airframe forward of the stern block: the whole outer skin of the flat arrowhead from
# the wing tips (M.Z_JOIN, z -9.45) to the nose point (M.NOSE, z 11.6), top and bottom, in node
# 'body'. Frame: the contract's (+z nose, +y up, deck y 0, +x port), metres, every section built
# exactly to section() so the stern, cab and fittings parts meet it.
#
# Across each section, crown to keel, five paint bands, each a thin closed shell whose outer face
# is the hull's surface and whose two inner corners lie a few centimetres inside it:
#   hull   the pale deck from the crown to the white edge, softly crowned as M.deck_y has it
#   weave  the woven blanket: a soft 9 mm lip on a smoothly curved line over the deck just inboard
#          of the white edge, then the band to the cloth edge, standing a 22 mm step proud of the edge
#   edge   the dark leading edge block: a main slope from the cloth edge, then (in 'steel') the bright
#          bare-metal top facet 0.38 to 0.52 m wide with the ridge's 2 cm chamfer, then (in 'edge')
#          the block's steep underface down to the bevel
#   flank  the edge block's underside from the bevel to the chine; over the tip (z -9.45 to -8.6)
#          the block deepens into the gear housing, its floor at y 0.45, with the leg's slot cut up
#          into it to y 0.68 round M.GEAR (M.SLOT across and along)
#   belly  the light grey underside from chine to chine through the keel
# On them: hairline deck seams and a few toned panels (shipkit.seamed), few long joints across the
# edge block, a keel strake, and the rows of framed recesses under the belly as closed relief.
# The loft ends with a flat face at Z_JOIN, which the stern block covers.
#
# For the page:
#   - the weave band round (+-4.75, band_y, -8.97), 1 m square, facing up and out: left clean (checker)
#   - the deck round (+-0.52, 6.24), (+-1.82, -3.52), (+-1.23, -7.04), facing up: no seams (placards)
#   - the deck round (+-2.34, -5.95), 0.9 x 0.85 m, facing up: no seams (the dial plate)
#   - the weave band between z -7.2 and -4.6, facing up: no seams (the tile panel)
#   - the surface follows M.deck_y, M.band_y and M.belly_y within 5 mm; the edge block's step sits
#     1.5 cm under the band at the cloth edge; the ridge has a 2 cm chamfer at x = M.span(z)
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

HOUSING = (-9.1, -8.6)                                 # the gear housing: full depth aft of the first z, none by the second
HOUSE_Y = 0.45                                         # its underside, the edge block deepened down to the foot
HOUSE_IN = 0.8                                         # its flat underside's width inboard of the bevel
SLOT_Z = (M.GEAR[0][2] - M.SLOT[1] / 2, M.GEAR[0][2] + M.SLOT[1] / 2)
SLOT_X = (M.GEAR[0][0] - M.SLOT[0] / 2, M.GEAR[0][0] + M.SLOT[0] / 2)
SLOT_Y = 0.68                                          # the slot's ceiling, where the fittings part lays its lip


def housing(z):
    """How far toward full depth the gear housing is at z, eased."""
    t = min(1.0, max(0.0, (HOUSING[1] - z) / (HOUSING[1] - HOUSING[0])))
    return t * t * (3 - 2 * t)


def slot_open(z):
    """1 where the gear's slot is cut through the housing's floor, 0 past its closing ring."""
    return 1.0 if z <= SLOT_Z[1] + 1e-6 else 0.0


def section(z, side):
    """M.section with the cloth edge kept over the bevel (toward the nose M's cloth falls under the
    flank, the section crossed itself) and, over the wing tip, the bevel deepened into the gear
    housing: frames 16, 17, 22 show the dark block coming down to the foot round the strut's slot."""
    s = [tuple(p) for p in M.section(z, side)]
    s[2] = (s[2][0], max(s[2][1], s[4][1] + 0.012))
    cx, wide = abs(s[2][0]), abs(s[3][0])
    if abs(s[4][0]) < cx + 0.45 * (wide - cx):          # toward the nose the bevel fell inboard of the cloth edge
        s[4] = (side * (cx + 0.45 * (wide - cx)), s[4][1])  # and the underface folded over the band: keep it outboard
    h = housing(z)
    if h > 0:
        wide, bx, by = abs(s[3][0]), abs(s[4][0]), s[4][1]
        s[4] = (side * (bx + (wide - 0.10 - bx) * h), by + (HOUSE_Y - by) * h)
    return s


DECK_STEPS = 5                                         # faces across each half of the deck
SPACING = 0.8                                          # rings this far apart, closer at the stations and bends
BELLY_STEPS = 2                                        # faces across each half of the belly
STEP = 0.022                                           # the weave band stands this proud of the edge block
CHAMFER = 0.02                                         # the ridge's chamfer
FACET = (0.38, 0.52)                                   # the bright top facet's width: at least, at most
FACET_RISE = 0.035                                     # how far the facet's inner crease stands over a straight line
Z_END = 11.50                                          # the last full ring; a cap closes it to the nose point
LIP = 0.009                                            # the weave blanket's inner lip stands this proud of the deck
LIP_IN = 0.04                                          # and lies this far inboard of the white edge at least
EDGE_SEAMS = 1.8                                       # a joint across the edge block every so many metres
OPEN_OVER = 0.03                                       # the deck opens under the cab where the blister stands this high over it
OPEN_RIM = 0.02                                        # and stops this far inside that line


def rings():
    """The z of every ring: every 0.5 m, every AIRFRAME row, closer round the crown's bends."""
    zs = {round(M.Z_JOIN + SPACING * i, 4) for i in range(int((Z_END - M.Z_JOIN) / SPACING) + 1)}
    zs |= {r[0] for r in M.AIRFRAME if M.Z_JOIN <= r[0] <= Z_END}
    zs |= {0.25, 0.70, 3.85, 4.35, Z_END}
    zs = sorted(z for z in zs if M.Z_JOIN <= z <= Z_END)
    out = [zs[0]]
    for z in zs[1:]:
        if z - out[-1] > 0.12 or z in (r[0] for r in M.AIRFRAME) or z == Z_END:
            if z - out[-1] < 0.12 and out[-1] not in (r[0] for r in M.AIRFRAME):
                out[-1] = z
            else:
                out.append(z)
    extra = {round(SLOT_Z[1], 4), round(SLOT_Z[1] + 0.01, 4), -9.25, -8.85}  # the slot's square fore end, the housing's ease
    return sorted(set(out) | {z for z in extra if M.Z_JOIN < z < Z_END})


ZS = rings()
ZLIM = min(z for z in ZS if z >= HOUSING[1])            # the housing's own loft ends here, the plain flank's begins
DECK_US = [i / DECK_STEPS for i in range(-DECK_STEPS, DECK_STEPS + 1)]


def thick(z):
    """How far a band's inner corners lie inside the surface: thinner toward the nose point."""
    r = M.row(z)
    return max(0.004, min(0.04, 0.25 * (r[1] - r[7])))


def middle(z):
    r = M.row(z)
    return Vector((0.0, (r[1] + r[7]) / 2))


def deck_pt(u, z):
    white = section(z, 1)[1][0]
    x = u * white
    return Vector((x, M.deck_y(x, z)))


def blanket_x(z):
    """The weave blanket's inner edge, x on the port side: the white edge's stations smoothed into
    one sweeping curve (frames 01, 09), lying over the deck a little inboard of the white edge."""
    white = M.row(z)[2]
    acc = wsum = 0.0
    for k in range(-12, 13):
        zz = min(M.NOSE, max(M.Z_JOIN, z + 0.25 * k))
        w = math.exp(-0.5 * (0.25 * k / 1.1) ** 2)
        acc += w * M.row(zz)[2]
        wsum += w
    smooth = acc / wsum
    soft = -0.05 * math.log(math.exp(-white / 0.05) + math.exp(-smooth / 0.05))
    return max(white * 0.85, min(white - 0.012, soft - LIP_IN))


def weave_chain(z, side):
    """The blanket's section, port order: its foot sunk on the deck, the soft lip, across the deck to
    the white edge, then down the band to the cloth edge (kept on band_y within 3 mm)."""
    s = section(z, side)
    white, cloth = Vector(s[1]), Vector(s[2])
    xi = blanket_x(z)
    xs = [xi, xi + 0.012, xi + (abs(white.x) - xi) * 0.55]
    up = [-0.003, LIP, LIP * 0.6]
    out = [Vector((side * x, M.deck_y(x, z) + u)) for x, u in zip(xs, up)]
    return out + [white + Vector((0.0, 0.003)), cloth + Vector((0.0, 0.002))]


def flank_chain(z, side):
    """The edge block's underside, port order: bevel, the slot's outer wall (two points), its inner
    wall (two), the housing floor's inner edge, the housing's chamfered inner wall, the chine. Away
    from the tip the points lie spread on the straight flank; over the tip they form the housing."""
    s, m = section(z, side), M.section(z, side)
    h = housing(z)
    bx, by = abs(s[4][0]), s[4][1]
    mbx, mby = abs(m[4][0]), m[4][1]
    cx, cy = abs(s[5][0]), s[5][1]
    line = lambda x: mby + (cy - mby) * (mbx - x) / max(mbx - cx, 1e-6)
    ox = min(SLOT_X[1], bx - 0.04)
    near = [ox, ox, SLOT_X[0], SLOT_X[0], bx - HOUSE_IN, bx - HOUSE_IN - 0.25]
    share = [0.05, 0.06, 0.10, 0.11, 0.20, 0.30]
    floor = [HOUSE_Y, HOUSE_Y, HOUSE_Y, HOUSE_Y, HOUSE_Y + 0.01, None]
    n = slot_open(z) if h > 0.5 else 0.0
    pts = [Vector((side * bx, by))]
    for k, (xa, f, fl) in enumerate(zip(near, share, floor)):
        x = (bx + (cx - bx) * f) * (1 - h) + xa * h
        y = line(x) if fl is None else line(x) + (fl - line(x)) * h
        if k in (1, 2):
            y += (SLOT_Y - y) * n
        pts.append(Vector((side * x, y)))
    return pts + [Vector(s[5])]


def edge_chain(z, side):
    """The edge block's section on one side: cloth (stepped down), crease, facet, chamfer, bevel."""
    s = section(z, side)
    cloth, ridge, bevel = Vector(s[2]), Vector(s[3]), Vector(s[4])
    width = abs(ridge.x - cloth.x)
    facet = min(FACET[1], max(FACET[0], width * 0.62), width * 0.72)
    t = 1.0 - facet / max(width, 1e-6)
    crease = cloth.lerp(ridge, t) + Vector((0.0, FACET_RISE * min(1.0, width / 0.8)))
    if width < 0.3:                                    # toward the nose the block is too small to facet
        return [cloth, cloth.lerp(ridge, 0.5), cloth.lerp(ridge, 0.9), ridge, bevel]
    ch = min(CHAMFER, width * 0.1)
    top = ridge + Vector((-side * ch, ch * 0.35))
    low = ridge + Vector((0.0, -ch))
    return [cloth + Vector((0.0, -STEP * min(1.0, width / 0.5))), crease, top, low, bevel]


def bands(z):
    """Every band's outer chain at z, port side first then starboard where it is one-sided."""
    s = {side: section(z, side) for side in (1, -1)}
    out = {'hull': [[deck_pt(u, z) for u in DECK_US]]}
    for side in (1, -1):
        order = (lambda c: c) if side > 0 else (lambda c: list(reversed(c)))
        e = edge_chain(z, side)
        out.setdefault('weave', []).append(order(weave_chain(z, side)))
        out.setdefault('edge', []).append(order(e[:2]))
        out.setdefault('facet', []).append(order(e[1:4]))
        out.setdefault('under', []).append(order(e[3:]))
        if z <= ZLIM:
            out.setdefault('flank', []).append(order(flank_chain(z, side)))
        if z >= ZLIM:
            out.setdefault('flank2', []).append(order([Vector(s[side][4]), Vector(s[side][5])]))
    chine_p, chine_s, keel = Vector(s[1][5]), Vector(s[-1][5]), Vector(s[1][6])
    belly = [chine_s.lerp(keel, i / BELLY_STEPS) for i in range(BELLY_STEPS)] + [keel.lerp(chine_p, i / BELLY_STEPS) for i in range(1, BELLY_STEPS + 1)]
    out['belly'] = [list(reversed(belly))]
    return out


def sink(chain, t, outward):
    """A chain moved t inward along its own normals, the outward side known (up for the band, down
    for the flank): orienting by the section's middle flipped near the thin nose."""
    ns = []
    for i in range(len(chain)):
        d = (chain[min(len(chain) - 1, i + 1)] - chain[max(0, i - 1)]).normalized()
        ns.append(Vector((d.y, -d.x)))
    if sum(n.dot(outward) for n in ns) < 0:
        ns = [-n for n in ns]
    return [p - n * t for p, n in zip(chain, ns)]


def shell(chains, offset=None, tip=None):
    """A thin closed solid lofted through one chain a ring: the chain is the outer face, two inner
    corners close each ring (offset: a whole inner chain, for a chain with a notch in it), the first
    ring is capped, the last capped or drawn to the tip."""
    bm = bmesh.new()
    loops = []
    for z, chain in chains:
        t, mid = thick(z), middle(z)
        first, last = chain[0], chain[-1]
        if offset is not None:
            inner = list(reversed(sink(chain, t, offset)))
        else:
            inner = [last + (mid - last).normalized() * t, first + (mid - first).normalized() * t]
        loops.append([bm.verts.new((p.x, p.y, z)) for p in chain + inner])
    n = len(loops[0])
    for a, b in zip(loops, loops[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(loops[0])))             # both caps wound with the sides, so the volume's sign is true
    if tip is None:
        bm.faces.new(loops[-1])
    else:
        apex = bm.verts.new(tip)
        last = loops[-1]
        for i in range(n):
            bm.faces.new((last[i], last[(i + 1) % n], apex))
    bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method='BEAUTY', ngon_method='BEAUTY')
    volume = sum(f.verts[0].co.dot(f.verts[1].co.cross(f.verts[2].co)) for f in bm.faces)
    if volume < 0:                                     # the loft's winding is consistent; only its sign is unknown
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:]) # (recalc and merged points flipped islands at the thin nose)
    return bm


def cab_opening(z):
    """Half the width of the deck's opening under the cab at z: inside the line where cab.py's
    blister stands OPEN_OVER over the deck, OPEN_RIM short of it; 0 where it does not stand so
    high on the centre. The cockpit's standing eye is at the deck's height there (y 2.24 against
    a deck from 2.9 at the cab's aft end to 1.5 at its fore end), so the deck stops at the blister."""
    import cab
    if not M.CAB[0] < z < M.CAB[1]:
        return 0.0
    x = 0.0
    while cab._env_y(x, z) - M.deck_y(x, z) >= OPEN_OVER and x < 2.0:
        x += 0.01
    return max(0.0, x - 0.01 - OPEN_RIM)


def opening_span():
    """The z of the opening's aft and fore ends: where it is at least 0.3 m wide, 5 cm steps."""
    zs = [M.CAB[0] + 0.05 * i for i in range(int((M.CAB[1] - M.CAB[0]) / 0.05) + 1)]
    wide = [z for z in zs if cab_opening(z) >= 0.3]
    return round(min(wide), 4), round(max(wide), 4)


def deck_pieces():
    """The pale deck as three closed skins round the cab's opening: aft of it and fore of it the
    whole width, between them a strip each side from the opening's edge out to the white edge."""
    z0, z1 = opening_span()
    whole = lambda z: [deck_pt(u, z) for u in DECK_US]
    aft = [(z, whole(z)) for z in ZS if z < z0] + [(z0 + 0.01, whole(z0 + 0.01))]
    fore = [(z1 - 0.01, whole(z1 - 0.01))] + [(z, whole(z)) for z in ZS if z > z1]
    steps = int(math.ceil((z1 - z0) / 0.2))
    zs = sorted({round(z0 + (z1 - z0) * i / steps, 4) for i in range(steps + 1)} | {z for z in ZS if z0 < z < z1})
    strips = []
    for side in (1, -1):
        rings = []
        for z in zs:
            inner, white = max(cab_opening(z), 0.3), section(z, 1)[1][0]
            xs = [inner + (white - inner) * i / 4 for i in range(5)]
            chain = [Vector((side * x, M.deck_y(x, z))) for x in xs]
            rings.append((z, chain if side > 0 else list(reversed(chain))))
        strips.append(rings)
    return aft, fore, strips


def deck_surface(u, v, off=0.0):
    """The deck as seamed() wants it: u the signed share of the white edge, v = z."""
    p = deck_pt(u, v)
    d = 1e-3
    pu = deck_pt(min(1, u + d), v) - deck_pt(max(-1, u - d), v)
    pv = deck_pt(u, v + d) - deck_pt(u, v - d)
    a = Vector((pu.x, pu.y, 0.0))
    b = Vector((pv.x, pv.y, 2 * d))
    n = b.cross(a).normalized()
    if n.y < 0:
        n = -n
    return Vector((p.x, p.y, v)) + n * off


KEEP_DECK = [(x * s, z, 0.32, 0.18) for x, z in M.PLACARDS for s in (1, -1)] \
    + [(x, z, 0.50, 0.48) for x, z in M.DIALS] \
    + [(0.0, 2.2, 1.45, 1.95)]                         # the cab's footprint: hidden, not spent


def keep_out(bm, boxes):
    """Drops faces whose middle lies in any (x, z, half x, half z) box."""
    gone = [f for f in bm.faces if any(abs(f.calc_center_median().x - x) < hx and abs(f.calc_center_median().z - z) < hz for x, z, hx, hz in boxes)]
    bmesh.ops.delete(bm, geom=gone, context='FACES')
    return bm


def lift(chain, h, mid):
    """A chain raised h along its own normals (in the section plane), away from mid."""
    ns = []
    for i, p in enumerate(chain):
        a = chain[max(0, i - 1)]
        b = chain[min(len(chain) - 1, i + 1)]
        d = (b - a).normalized()
        ns.append(Vector((d.y, -d.x)))
    if sum(n.dot(p - mid) for n, p in zip(ns, chain)) < 0:                  # one sign for the whole chain: a flat facet
        ns = [-n for n in ns]                                               # beside mid flipped alone and twisted the joint
    return [p + n * h for p, n in zip(chain, ns)]


def edge_seams():
    """Few long joints across the edge block, each side: thin ribbons 9 mm wide, 2.5 mm proud."""
    bm = bmesh.new()
    z = M.Z_JOIN + 0.9
    while z < M.NOSE - 2.5:
        for side in (1, -1):
            chain = edge_chain(z, side)
            if side < 0:
                chain = list(reversed(chain))
            up = lift(chain, 0.0025, middle(z))
            a = [bm.verts.new((p.x, p.y, z - 0.0045)) for p in up]
            b = [bm.verts.new((p.x, p.y, z + 0.0045)) for p in up]
            for i in range(len(up) - 1):
                f = bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
                f.normal_update()
                lifted = (up[i] + up[i + 1]) / 2 - (chain[i] + chain[i + 1]) / 2
                if Vector((f.normal.x, f.normal.y)).dot(lifted) < 0:
                    f.normal_flip()
        z += EDGE_SEAMS
    return bm


def belly_point(x, z, off):
    """A point on the belly at (x, z) raised off along its outward (downward) normal."""
    r = M.row(z)
    k = (r[6] - r[7]) / max(r[5], 1e-3)
    s = 1 if x >= 0 else -1
    n = Vector((s * k, -1.0, 0.0)).normalized()
    return Vector((x, M.belly_y(x, z), z)) + n * off


def rrect(cx, cz, hw, hl, cut):
    """A rectangle's eight corners with chamfered (rounded at this size) corners, round the middle."""
    c = min(cut, hw * 0.45, hl * 0.45)
    return [(cx + hw, cz - hl + c), (cx + hw, cz + hl - c), (cx + hw - c, cz + hl), (cx - hw + c, cz + hl),
            (cx - hw, cz + hl - c), (cx - hw, cz - hl + c), (cx - hw + c, cz - hl), (cx + hw - c, cz - hl)]


def plate(outline, top, sink):
    """A closed plate over the belly through an outline of (x, z), top proud, sides sunk."""
    bm = bmesh.new()
    up = [bm.verts.new(belly_point(x, z, top)) for x, z in outline]
    dn = [bm.verts.new(belly_point(x, z, -sink)) for x, z in outline]
    n = len(outline)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((up[i], up[j], dn[j], dn[i]))
    bm.faces.new(up)
    bm.faces.new(list(reversed(dn)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def rim(outer, inner, top, sink):
    """A closed frame ring over the belly between two outlines of the same count."""
    bm = bmesh.new()
    ou = [bm.verts.new(belly_point(x, z, top)) for x, z in outer]
    iu = [bm.verts.new(belly_point(x, z, top)) for x, z in inner]
    od = [bm.verts.new(belly_point(x, z, -sink)) for x, z in outer]
    idn = [bm.verts.new(belly_point(x, z, -sink)) for x, z in inner]
    n = len(outer)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((ou[i], ou[j], iu[j], iu[i]))
        bm.faces.new((ou[j], ou[i], od[i], od[j]))
        bm.faces.new((iu[i], iu[j], idn[j], idn[i]))
        bm.faces.new((od[i], od[j], idn[j], idn[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def wells():
    """The rows of framed dark recesses under the belly: a 'frame' rim and a 'recess' floor each."""
    rims, floors = [], []
    for z in M.BELLY_WELLS:
        chine = M.row(z)[5]
        hw, hl = 0.27 * chine, 0.245
        for s in (1, -1):
            cx = s * 0.5 * chine
            outer = rrect(cx, z, hw, hl, 0.09)
            inner = rrect(cx, z, hw - 0.045, hl - 0.045, 0.06)
            rims.append(rim(outer, inner, 0.015, 0.01))
            floors.append(plate(inner, 0.010, 0.012))
    return kit.join(*rims), kit.join(*floors)


def keel():
    """A raised keel strake 4 cm wide along the centre, 2 cm proud, its ends chamfered down."""
    zs = [z for z in ZS if -9.0 <= z <= 6.0]
    zs = [-9.0] + [z for z in zs if -9.0 < z < 6.0] + [6.0]
    bm = bmesh.new()
    loops = []
    for i, z in enumerate(zs):
        r = M.row(z)
        y = r[7]
        h = 0.02 if 0 < i < len(zs) - 1 else 0.004
        loops.append([bm.verts.new(p) for p in ((0.02, y + 0.01, z), (0.02, y - h + 0.004, z), (0.014, y - h, z),
                                                 (-0.014, y - h, z), (-0.02, y - h + 0.004, z), (-0.02, y + 0.01, z))])
    n = len(loops[0])
    for a, b in zip(loops, loops[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(loops[0])
    bm.faces.new(list(reversed(loops[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def build(stand):
    per = {name: [] for name in ('hull', 'weave', 'edge', 'facet', 'under', 'flank', 'flank2', 'belly')}
    for z in ZS:
        for name, chains in bands(z).items():
            for k, chain in enumerate(chains):
                while len(per[name]) <= k:
                    per[name].append([])
                per[name][k].append((z, chain))
    smooth = {'hull': 35, 'weave': 35, 'edge': 12, 'facet': 12, 'under': 12, 'flank': 30, 'flank2': 35, 'belly': 35}
    paint = {'facet': 'steel', 'under': 'edge', 'flank2': 'flank'}
    OUTWARD = {'hull': Vector((0.0, 1.0)), 'weave': Vector((0.0, 1.0)), 'flank': Vector((0.0, -1.0)), 'belly': Vector((0.0, -1.0))}
    tip = (0.0, M.AIRFRAME[-1][1], M.NOSE)
    aft, fore, strips = deck_pieces()
    per['hull'] = []                                    # the deck is drawn round the cab's opening instead
    stand.add('body', 'hull', shell(aft, offset=OUTWARD['hull']), smooth=smooth['hull'])
    stand.add('body', 'hull', shell(fore, offset=OUTWARD['hull'], tip=tip), smooth=smooth['hull'])
    for strip in strips:
        stand.add('body', 'hull', shell(strip, offset=OUTWARD['hull']), smooth=smooth['hull'])
    for name, sides in per.items():
        for chains in sides:
            stand.add('body', paint.get(name, name), shell(chains, offset=OUTWARD.get(name), tip=None if name == 'flank' else tip), smooth=smooth[name])
    deck = shipkit.seamed(deck_surface, -1.0, 1.0, M.Z_JOIN + 0.02, Z_END - 0.3, grid=(DECK_US, ZS),
                          panel_size=(1.6, 2.2), seed=31, tones=0.1,
                          rivets=lambda p: abs(p.x) < 2.2 and -9.2 < p.z < -0.3 and abs(p.x) > 0.25, pitch=0.3)
    stand.add('body', 'seam', keep_out(deck['seams'], KEEP_DECK))
    stand.add('body', 'hull2', keep_out(deck['tones'], KEEP_DECK))
    stand.add('body', 'fastener', keep_out(deck['rivets'], KEEP_DECK))
    stand.add('body', 'seam_dark', edge_seams())
    rims, floors = wells()
    stand.add('body', 'frame', rims, smooth=30)
    stand.add('body', 'recess', floors, smooth=30)
    stand.add('body', 'frame', keel(), smooth=30)
