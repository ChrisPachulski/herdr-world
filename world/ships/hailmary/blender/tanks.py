# The Hail Mary's three fuel tanks with their aft elbows, and the dark strut frame tying them to the
# spine's hub (node 'stack'). One tank is built about the y axis at the origin and copied to each
# bearing of M.TANK_BEARINGS: moved out along +z by M.TANK_AT, then turned about y. In a tank's own
# frame +y is up and the ship's forward, +z points OUTWARD from the ship's axis, and an angle u round
# the tank counts from +z toward +x (kit.ring_point), so u = 0 faces away from the ship.
#
# What it builds, per tank: five barrel sections of their own girth (alternately 'hull' and 'hull2')
# with a flanged grey ring joint at each section foot; two sunk waists with closed floors and the
# pale belt in the first; the wide foil band between two grey straps; the outward foil patches on the
# barrel and on the elbow; the nose's rounded shoulder, its 'joint' rim, the dark gasket inside it,
# the sunk 'nose' face with twelve radial ribs, a hub boss and hub ring, and two brackets with a
# handrail on the rim; the elbow: a vertical knuckle stub, a mitred flanged ring at the knee and one
# straight cone canted in about 13 degrees to a machined cap whose aft face is flat at y = 0.80;
# hairline seams; the conduit along the barrel with saddle clamps; a few access boxes and round
# covers on base plates and a boxed handhold. Then the strut frame: at each bearing an arm of two
# round diagonals and a tie from the hub (r 0.66) to the tank skin, with a gusset plate at each end.
#
# For the page:
# - Adrian cut: tank 0 (bearing 60), y 8.7, 0.54 rad round from outward toward -bearing, plain skin
#   at radius 0.793 over 0.5 m square (y 8.45 to 8.95), no seams or fittings there.
# - Gantry brace landings: M.on_tank(bearing 60, 1.05, 3.95, y) and M.on_tank(bearing 300, -1.05,
#   3.95, y) for y in M.RAILS['braces']: plain skin within 0.15 m of each.
# - Livery faces left clean: every barrel section between its joints (smooth round skin, middle at
#   the section's middle height, facing all round), the cone (y 0.95 to 5.5, the page lays grime),
#   the foil band (y 13.70 to 14.46 all round), the foil patches (120 degrees facing outward,
#   y 15.67 to 16.02 and 4.57 to 4.87) and the nose face between its ribs (y 16.184, r 0.66).
# - The elbow tip's flat aft face: y 0.80, middle at the axis offset M.ELBOW_TIP[1], r 0.405; its
#   outer half is bare below 0.80 for the cradle's saddle.
import math

import bmesh

import kit
import shipkit
import measures as M

TAU = math.tau
SEG = 24                                          # round things: never under 24
LOCAL_AT = M.TANK_AT                              # a tank's own axis before it is moved out
CLAMP_PROUD = M.COLLAR_PROUD                      # its clamp blocks reach the old ring's 0.041: the rear tank still sets AFT


def ring(profile, segments=SEG):
    """A closed ring of revolution from a section listed anticlockwise (r right, y up)."""
    return kit.lathe(profile, segments, closed=True)


def band(r_in, r_out, y0, y1, chamfer=0.0, segments=SEG):
    """A plain ring from r_in to r_out between y0 and y1, its outer edges chamfered."""
    c = min(chamfer, (y1 - y0) / 3, (r_out - r_in) / 2)
    if c <= 0:
        return ring([(r_in, y0), (r_out, y0), (r_out, y1), (r_in, y1)], segments)
    return ring([(r_in, y0), (r_out - c, y0), (r_out, y0 + c), (r_out, y1 - c), (r_out - c, y1), (r_in, y1)], segments)


def elbow_off(y):
    """The elbow's axis offset (in the tank's own frame: toward -z is toward the ship) and radius."""
    off, r = M.tank_at(y)
    return off - LOCAL_AT, r


def elbow_surface(u, v, off):
    cz, r = elbow_off(v)
    p = kit.ring_point(r + off, u, v)
    p.z += cz
    return p


NOSE_PROFILE = [(0.809, 15.91), (0.797, 16.06), (0.770, 16.165), (0.722, 16.245)]


def nose_r(y):
    if y <= NOSE_PROFILE[0][1]:
        return M.TANK_RADII[-1]
    for (r0, y0), (r1, y1) in zip(NOSE_PROFILE, NOSE_PROFILE[1:]):
        if y <= y1:
            return r0 + (r1 - r0) * (y - y0) / (y1 - y0)
    return NOSE_PROFILE[-1][0]


def nose_surface(u, v, off):
    return kit.ring_point(nose_r(v) + off, u, v)


def patch(radius, follow, y0, y1, proud=0.012, sink=0.008):
    """A foil patch of 120 degrees facing outward, on the lathe's own facets so it lies parallel to
    the skin: a closed sector from y0 to y1; follow 1.0 shifts each ring onto the elbow's bent axis."""
    pts = [(radius(y0) - sink, y0), (radius(y0) + proud, y0), (radius(y1) + proud, y1), (radius(y1) - sink, y1)]
    bm = kit.lathe(pts, SEG // 3, start=-TAU / 6, sweep=TAU / 3, closed=True)
    bmesh.ops.holes_fill(bm, edges=bm.edges[:], sides=4)
    if follow:
        for v in bm.verts:
            v.co.z += follow * elbow_off(v.co.y)[0]
    return bm


def seams(surface, y0, y1, us, seed, u0=0.0, u1=TAU, tones=0.1):
    vs = [y0, y1]
    return shipkit.seamed(surface, u0, u1, y0, y1, grid=(us, vs), panel_size=(1.3, 2.3), seed=seed, tones=tones)


def on_skin(u, y, r, out=0.0):
    """A point on a barrel of radius r at angle u and height y, out along the normal."""
    return kit.ring_point(r + out, u, y)


def fitting_box(w, h, d, u, y, r):
    """The black access box of frame 12 on its base plate, laid on the barrel at (u, y): its lid in a
    raised frame with a bolt at each corner and a row of slots under it.
    {'plate', 'box', 'lid', 'bolts', 'slots'}."""
    top = 0.012 + d                                     # the box's outer face
    plate = kit.box(w + 0.06, h + 0.06, 0.03, bevel=0.0)
    kit.move(plate, z=0.004)
    box = kit.box(w, h, d, bevel=0.0)
    kit.move(box, z=d / 2 + 0.012)
    lid = kit.box(w - 0.03, h * 0.56, 0.02, at=(0, h * 0.16, top + 0.004), bevel=0.0)
    bolts = kit.join(*[kit.box(0.022, 0.022, 0.012, at=(sx * (w / 2 - 0.035), h * 0.16 + sy * (h * 0.28 - 0.025), top + 0.019), bevel=0.0)
                       for sx in (-1, 1) for sy in (-1, 1)])
    slots = kit.join(*[kit.box(0.034, 0.016, 0.01, at=(-w * 0.3 + w * 0.2 * i, -h * 0.33, top + 0.001), bevel=0.0) for i in range(4)])
    pieces = {'plate': plate, 'box': box, 'lid': lid, 'bolts': bolts, 'slots': slots}
    n = kit.ring_point(1.0, u, 0.0)
    return shipkit.place_all(pieces, on_skin(u, y, r, -0.008), n)


def cover(rad, u, y, r):
    """A round cover on a short base ring."""
    base = kit.cylinder(rad + 0.02, 0.03, axis='y', segments=12, bevel=0.0)
    lid = kit.cylinder(rad, 0.03, at=(0, 0.025, 0), axis='y', segments=12, bevel=0.0)
    for bm in (base, lid):
        shipkit.aim(bm, '+z')
    n = kit.ring_point(1.0, u, 0.0)
    return shipkit.place_all({'plate': base, 'box': lid}, on_skin(u, y, r, -0.006), n)


def handhold(u, y, r):
    """A boxed handhold on four feet, along y."""
    n = kit.ring_point(1.0, u, 0.0)
    rail = kit.box(0.03, 0.42, 0.03, at=(0, 0, 0.075), bevel=0.006)
    feet = kit.join(*[kit.box(0.03, 0.03, 0.08, at=(0, dy, 0.035), bevel=0.0) for dy in (-0.2, -0.07, 0.07, 0.2)])
    return shipkit.place_all({'box': rail, 'plate': feet}, on_skin(u, y, r, -0.005), n)


def brace_u(index):
    """The angle round tank index (its own frame) at which a gantry brace lands, or None."""
    if index not in (0, 2):
        return None
    bearing = M.TANK_BEARINGS[index]
    cx, _, cz = M.at(bearing, M.TANK_AT)
    x = M.RAILS['x'] * (1 if index == 0 else -1)
    return math.remainder(math.atan2(x - cx, M.RAILS['z'] - cz) - bearing, TAU)


def near_brace(index, y):
    return index in (0, 2) and any(abs(y - b) < 0.45 for b in M.RAILS['braces'])


def tank(index):
    """One tank in its own frame: [(paint, bmesh)]."""
    out = []
    add = lambda paint, bm: out.append((paint, bm))
    sec = M.TANK_SECTIONS
    radii = M.TANK_RADII
    side = -1.0 if index == 0 else 1.0                  # the aisle side of this tank's own frame
    us = [TAU * j / SEG for j in range(SEG)]

    # the barrel as ONE watertight profile of revolution, cut into runs of one paint each (the runs
    # share their end rings, so together they close): skins alternately 'hull' and 'hull2', the
    # flanged ring joints, the two sunk waists with the belt, the foil band between two straps, the
    # nose's shoulder, rim, gasket and sunk face
    rec1, rec2 = M.TANK_RECESS
    sink = 0.084
    lip = M.TANK_LIP
    well = M.TANK_END - 0.096
    runs = []                                           # [paint, [(r, y), ...]]

    def run(paint, *pts):
        if runs and runs[-1][0] == paint:
            runs[-1][1].extend(pts)
        else:
            start = [runs[-1][1][-1]] if runs else []
            runs.append([paint, start + list(pts)])

    def collar(k, floor=None):
        y = sec[k]
        w = M.TANK_COLLARS[k]
        y0, y1 = y - w / 2, y + w / 2
        rb = radii[k - 1] if k > 0 else radii[0]
        ra = radii[k] if floor is None else floor
        run('joint', (rb, y1), (ra, y1))                # a flat band flush with the section below it
        return y1

    runs.append(['joint', [(0.0, sec[0] - M.TANK_COLLARS[0] / 2), (radii[0], sec[0] - M.TANK_COLLARS[0] / 2)]])
    y = collar(0)
    run('hull', (radii[0], sec[1] - M.TANK_COLLARS[1] / 2))
    y = collar(1, floor=radii[1] - sink)
    run(rec1[2], (radii[1] - sink, M.TANK_BELT[0]))
    run('belt', (radii[1] - 0.024, M.TANK_BELT[0] + 0.012), (radii[1] - 0.024, M.TANK_BELT[1] - 0.012), (radii[1] - sink, M.TANK_BELT[1]))
    run(rec1[2], (radii[1] - sink, rec1[1]))
    run('hull2', (radii[1], rec1[1]), (radii[1], sec[2] - M.TANK_COLLARS[2] / 2))
    y = collar(2, floor=radii[2] - sink)
    run(rec2[2], (radii[2] - sink, rec2[1]))
    run('hull', (radii[2], rec2[1]), (radii[2], sec[3] - M.TANK_COLLARS[3] / 2))
    collar(3)
    b0, b1 = M.TANK_BAND
    r3 = radii[3]
    run('hull2', (r3, b0 - 0.03))
    run('joint', (r3, b0 + 0.005))                       # the band's grey straps: flat, flush with the skin
    run('foil', (r3 + 0.017, b0 + 0.012), (r3 + 0.017, b1 - 0.012), (r3, b1 - 0.005))
    run('joint', (r3, b1 + 0.03))
    run('hull2', (r3, sec[4] - M.TANK_COLLARS[4] / 2))
    collar(4)
    run('hull', *NOSE_PROFILE)
    run('joint', (lip + 0.006, 16.245), (lip, M.TANK_END), (0.668, M.TANK_END), (0.668, 16.236))
    run('gasket', (0.668, well), (0.62, well))
    run('nose', (0.0, well))
    for paint, pts in runs:
        add(paint, kit.lathe(pts, SEG))

    # the foil patches, 120 degrees facing outward
    add('foil', patch(nose_r, 0.0, M.TANK_PATCH[0], M.TANK_PATCH[1]))
    add('foil', patch(lambda y: elbow_off(y)[1], 1.0, M.ELBOW_PATCH[0], M.ELBOW_PATCH[1]))

    # the nose: rim, gasket, sunk face, ribs, hub
    for j in range(12):
        rib = kit.box(0.032, 0.05, 0.44, at=(0, well + 0.02, 0.41), bevel=0.0)
        add('frame', kit.turn(rib, 'y', 15 + 30 * j))
    add('frame', kit.lathe([(0, well - 0.01), (0.21, well - 0.01), (0.21, well + 0.022), (0.12, well + 0.06), (0, well + 0.06)], 12))
    for a in (side * 1.2, side * 2.4):
        foot = kit.box(0.08, 0.07, 0.1, at=(0, M.TANK_END + 0.03, 0), bevel=0.0)
        kit.move(foot, z=lip - 0.02)
        add('machine', kit.turn(foot, 'y', math.degrees(a)))
    for a in (side * 1.2, side * 2.4):
        add('frame', shipkit.beam(kit.ring_point(lip - 0.02, a, M.TANK_END + 0.06), kit.ring_point(lip - 0.02, a, M.TANK_END + 0.2), 0.012, segments=4))
    add('frame', shipkit.beam(kit.ring_point(lip - 0.02, side * 1.2, M.TANK_END + 0.2), kit.ring_point(lip - 0.02, side * 2.4, M.TANK_END + 0.2), 0.012, segments=4))

    # the elbow: one straight cone from the tip to the knee, a station every 0.4 m so no face spans
    # the taper (the page wraps its grime per face), then the barrel's radius up into the barrel
    tip_y, tip_off, tip_r = M.ELBOW_TIP
    knee_y = M.ELBOW_KNEE[0]
    cz_tip = tip_off - LOCAL_AT
    c0, c1 = tip_y + 0.08, 5.40
    steps = max(1, round((c1 - c0) / 0.5))
    cone_ys = [c0 + (c1 - c0) * i / steps for i in range(steps + 1)]

    def station(y, out=0.0):
        cz, r = elbow_off(y)
        return {'y': y, 'rx': r + out, 'rz': r + out, 'cz': cz}

    add('grime', kit.loft([station(y) for y in cone_ys] + [station(M.TANK_Y0 + 0.01)], segments=SEG))

    # the knuckle's dark machinery collar (01): 0.5 m of 'machine' over the mitre, a flange each side
    # and clamp blocks; each section follows the bent axis, so it sits true on cone and barrel alike
    k0, k1 = 5.38, 5.88
    add('machine', kit.loft([station(k0, 0.03), station(k0 + 0.05, 0.03), station(k1 - 0.05, 0.016), station(k1, 0.03)], segments=SEG))
    for j in range(3):
        u = TAU * (j + 0.5) / 3
        blk = kit.box(0.11, 0.3, 0.05, at=(0, 0, 0.02), bevel=0.0)
        add('joint', shipkit.place(blk, on_skin(u, (k0 + k1) / 2, radii[0], 0.0), kit.ring_point(1.0, u, 0.0)))
    # the thin orange stripe round the cone under the collar (01)
    add('foil', kit.loft([station(5.04, 0.006), station(5.11, 0.006)], segments=SEG))
    cap = kit.lathe([(0, tip_y), (tip_r + 0.01, tip_y), (tip_r + 0.014, tip_y + 0.1), (tip_r - 0.004, tip_y + 0.13), (0, tip_y + 0.13)], SEG)
    add('joint', kit.move(cap, z=cz_tip))

    # clamp blocks round every ring joint: the bands are low and plain, the blocks give them relief;
    # one block on each joint faces straight out, so the rear tank's still reaches the old ring's
    # 0.041 (AFT); none near a gantry brace landing
    bu = brace_u(index)
    for k, y in enumerate(sec[:5]):
        w = M.TANK_COLLARS[k]
        top = max(radii[k - 1] if k else radii[0], radii[k])
        n = 4 if index != 1 else 2
        for j in range(n):
            u = TAU * j / n
            if bu is not None and abs(math.remainder(u - bu, TAU)) < 0.3 and any(abs(y - b) < 0.5 for b in M.RAILS['braces']):
                continue
            d = CLAMP_PROUD + 0.01
            blk = kit.box(0.09, w + 0.05, d, at=(0, 0, d / 2), bevel=0.0)
            add('joint', shipkit.place(blk, on_skin(u, y, top, -0.01), kit.ring_point(1.0, u, 0.0)))

    # hairline seams: few long seams, panels of the frame 12 size; toned panels so panels differ
    u0, u1 = 0.0, TAU
    for k, (y0, y1) in enumerate([(sec[0] + 0.09, sec[1] - 0.05), (rec1[1] + 0.01, sec[2] - 0.07), (rec2[1] + 0.01, sec[3] - 0.11), (sec[3] + 0.11, b0 - 0.04)]):
        r = radii[k]
        a, b = (u0, u1)
        if index == 0 and k == 1:
            a, b = -0.54 + 0.45, -0.54 - 0.45 + TAU
        s = seams(kit.on_cylinder(r), y0, y1, us, seed=11 * index + k, u0=a, u1=b, tones=0.12 if index != 1 else 0.0)
        add('seam', s['seams'])
        add('hull2' if k % 2 == 0 else 'hull', s['tones'])
        s['rivets'].free()
    e0, e1 = tip_y + 0.2, 5.0
    s = shipkit.seamed(elbow_surface, 0.0, TAU, e0, e1, grid=(us, [e0] + [y for y in cone_ys if e0 < y < e1] + [e1]), panel_size=(1.3, 2.3), seed=5 + index, tones=0.12)
    add('seam', s['seams'])
    add('hull2', s['tones'])
    s['rivets'].free()

    # the conduit along the barrel with five saddle clamps
    ua = math.radians(17 + 6 * index) * side
    rails = M.TANK_RAIL
    pts = [on_skin(ua, rails[0], nose_r(rails[0]) if rails[0] > 15 else M.tank_at(rails[0])[1], 0.046),
           on_skin(ua, rails[1], nose_r(rails[1]), 0.046)]
    add('teeth', kit.tube([tuple(pts[0]), tuple(pts[1])], 0.022, segments=8, steps=1))
    for k in range(3):
        y = rails[0] + 0.3 + (rails[1] - rails[0] - 0.6) * k / 2
        if near_brace(index, y) and False:
            continue
        rr = M.tank_at(y)[1]
        n = kit.ring_point(1.0, ua, 0.0)
        clamp = kit.box(0.07, 0.04, 0.06, at=(0, 0, 0.028), bevel=0.0)
        add('joint', shipkit.place(clamp, on_skin(ua, y, rr, -0.005), n))

    # fittings on the aisle-facing flank (12), kept off the brace landings and the Adrian cut: the
    # black boxed fitting with its raised lid frame, four bolts and slot row, boxed handholds and
    # round capped ports near it
    if index != 1:
        fits = ((1.36, 9.35, 'box'), (1.66, 9.55, 'hold'), (1.15, 11.75, 'hold'))
    else:
        fits = ((1.5, 12.35, 'box'),)
    for (u, y, kind) in fits:
        if near_brace(index, y):
            continue
        u = u * side
        rr = M.tank_at(y)[1]
        if kind == 'box':
            pieces = fitting_box(0.26, 0.36, 0.08, u, y, rr)
            for name, paint in (('plate', 'machine'), ('box', 'dark'), ('lid', 'machine'), ('bolts', 'joint'), ('slots', 'grille')):
                add(paint, pieces[name])
        elif kind == 'cover':
            pieces = cover(0.075, u, y, rr)
            add('machine', pieces['plate'])
            add('cover', pieces['box'])
        else:
            pieces = handhold(u, y, rr)
            add('machine', pieces['plate'])
            add('joint', pieces['box'])
    return out


def struts(bearing):
    """The strut frame's arm at one bearing, in ship coordinates: [(paint, bmesh)]."""
    y0, y1 = M.STRUTS['y']
    hub, reach = M.STRUTS['hub'] - 0.01, M.STRUTS['reach']
    p = lambda r, y: tuple(kit.ring_point(r, bearing, y))
    side = lambda r, y, s: tuple(kit.ring_point(r, bearing, y) + kit.ring_point(0.1 * s, bearing + math.pi / 2, 0.0))
    out = []
    out.append(('frame', shipkit.beam(side(hub, y0 + 0.06, -1), side(reach, y1 - 0.06, -1), 0.026, segments=6)))
    out.append(('frame', shipkit.beam(side(hub, y1 - 0.06, 1), side(reach, y0 + 0.06, 1), 0.026, segments=6)))
    out.append(('frame', shipkit.beam(p(hub, (y0 + y1) / 2), p(reach, (y0 + y1) / 2), 0.03, segments=8)))
    for r in (hub + 0.02, reach - 0.04):
        g = kit.box(0.3, y1 - y0 - 0.04, 0.06, bevel=0.0)
        kit.move(g, y=(y0 + y1) / 2, z=r)
        out.append(('machine', kit.turn(g, 'y', math.degrees(bearing))))
    return out


def build(stand):
    for index, bearing in enumerate(M.TANK_BEARINGS):
        for paint, bm in tank(index):
            kit.move(bm, z=LOCAL_AT)
            kit.turn(bm, 'y', math.degrees(bearing))
            stand.add('stack', paint, bm)
        for paint, bm in struts(bearing):
            stand.add('stack', paint, bm)
    y0, y1 = M.STRUTS['y']                        # the struts' yoke: a ring hidden inside the crew's 'frame' hub,
    stand.add('stack', 'frame', band(0.56, M.STRUTS['hub'] - 0.015, y0 + 0.01, y1 - 0.01, segments=12))  # holding the arms when she parts
