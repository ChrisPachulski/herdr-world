# Slave I's body: the red dish, the skirt and the broad end as one smooth closed shell, with the
# two tail lobes either side of the ramp's channel, the ribbed vent band round its edge, the rolled
# lip under it and the flat back plate facing the deck; the four collars the landing legs come out
# of; a few latches near the rim and a slot panel on each flank. Everything on node 'body'.
# Frame (measures.py): +y up, the deck at y = 0, +x port; the broad end toward +z (apex z = 10.5),
# u along the ship from the apex, z = M.z_at(u). The ship lies on its back face (the back plate).
# For the page:
# - the dome ('body' paint) is left clean and smooth for the page's worn-paint picture: it spans
#   u 0 to 18.98, |x| up to the vent band's inner edge, its faces facing up and out.
# - the back plate ('back' paint) is flat at y = M.BASE 0.55 facing -y, |x| up to M.plate_half(u),
#   open between x = -1.08 and 1.08 aft of u = M.FLOOR_END 16.28 (the ramp passes through).
# - the channel between the lobes is empty: |x| < 1.08 from u = 10.1 (z 0.4) to the tail, its bed
#   at y = 1.7 to u 12.6, then y = M.channel_floor(u); nothing of the body lies inside M.TUNNEL.
# - the legs' collars stand at each M.LEGS root, their axis along root to foot.
# - the vent band's ground is 'grille' (dark, unchipped) with 'edge' ribs 0.14 m apart; only the
#   bead above it and the lip under it are 'rim'.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

CH = M.RAMP_CHANNEL                                # the channel's half width
LIP = 0.05                                         # the rounded lip on the channel walls' top edge
TUNNEL_BED = 1.7                                   # the slot's bed under the fuselage, under the tunnel
UA = 16.0                                          # the last ring of the joined shell
UB = 16.04                                         # the first ring of the two separate lobes
BEAD_W = 0.04                                      # the vent band's top bead, across
WALL_LOW = M.BASE - 0.15                           # the band's outer wall comes down to here
RECESS = 0.035                                     # the band's dark ground, in from the bead and lip
N_TOP = 11                                         # points across the dome on each half


def dome_y(u, x):
    return max(M.skirt_top(u, x), M.rim_top(u))


def x_meet(u, xi):
    """Where the dome comes down onto the vent band's top, between xi and the band's bead."""
    half = M.skirt_half(u)
    rt = M.rim_top(u)
    lo, hi = xi, half - BEAD_W
    if M.skirt_top(u, lo) <= rt:
        return xi + 0.5 * (hi - xi)
    for _ in range(40):
        mid = (lo + hi) / 2
        if M.skirt_top(u, mid) > rt:
            lo = mid
        else:
            hi = mid
    return max(lo, xi + 0.3 * (half - BEAD_W - xi))


def bed(u):
    return TUNNEL_BED if u < M.DOOR_U else M.channel_floor(u)


def half_path(u, stage):
    """The port half's section at u, from the middle out over the dome, down the rim, and back in
    under the plate: a list of (x, y, role). stage: 'nose' (whole dome), 'slot' (the channel cut),
    'lobe' (a separate lobe: its inner wall at x = CH)."""
    half = M.skirt_half(u)
    rt = M.rim_top(u)
    pts = []
    if stage == 'nose':
        xi = min(CH + LIP, 0.4 * half)                 # near the apex the dish is narrower than the lip
        for x in (0.0, 0.45, 0.9):
            x *= xi / (CH + LIP)
            pts.append((x, dome_y(u, x), 'body'))
    else:
        yt = dome_y(u, CH + LIP)
        lo = bed(u) if stage == 'slot' else M.BASE + 0.07
        if stage == 'slot':
            pts.append((0.0, lo, 'rim'))
        else:
            pts.append((CH, lo, 'rim'))
        pts.append((CH, lo + 0.45 * (yt - LIP - lo) if stage == 'lobe' else lo, 'rim'))
        pts.append((CH, yt - LIP, 'body'))
        pts.append((CH + LIP * 0.3, yt - LIP * 0.3, 'body'))
        xi = CH + LIP
    xm = x_meet(u, xi)
    for k in range(N_TOP):
        t = k / (N_TOP - 1)
        s = 1 - (1 - t) ** 1.45
        x = xi + s * (xm - xi)
        pts.append((x, dome_y(u, x), 'body'))
    pts.append((half - BEAD_W, rt + 0.015, 'rim'))                 # the bead: a few cm, its top chamfered
    pts.append((half, rt - 0.005, 'rim'))                          # its face
    pts.append((half, rt - 0.035, 'grille'))                       # its underside, into the band
    pts.append((half - RECESS, rt - 0.05, 'grille'))               # the band's dark ground the ribs stand on
    pts.append((half - RECESS, WALL_LOW + 0.05, 'rim'))            # the lip under it: its top, face and roll
    pts.append((half, WALL_LOW + 0.015, 'rim'))
    pts.append((half, WALL_LOW - 0.02, 'rim'))
    pts.append((0.985 * half, M.RIM_LIP, 'rim'))
    floor_x = CH + 0.02 if stage == 'lobe' else 0.02
    pts.append((min(max(M.plate_half(u), floor_x), 0.8 * half), M.BASE, 'back'))    # never folded over at the apex or a lobe's end
    pts.append((0.0 if stage != 'lobe' else CH, M.BASE, 'back'))
    return pts


def stations():
    us = [0.03, 0.12, 0.28, 0.5, 0.8, 1.1, 1.45, 1.8, 2.2, 2.65, 3.1, 3.6, 4.1]    # dense round the apex and the shoulder
    u = 4.7
    while u < 10.0:
        us.append(round(u, 3))
        u += 0.65
    us += [10.06, 10.12]                               # the slot's front wall
    for u in (10.6, 11.2, 11.8, 12.4, 13.6, 14.2, 14.8, 15.4):
        us.append(u)
    us.append(13.05)                                   # the lobes' crest: a ring on it keeps the seams down
    us.append(UA)
    return sorted(us)


def tail_stations():
    us = [UB, 16.9]
    for deg in (0, 22, 44, 62, 78):
        us.append(17.8 + (M.BODY_END - 17.8) * math.sin(math.radians(deg)))
    return us


def shell():
    """The dish as one closed solid: (bmesh, {face: role})."""
    bm = bmesh.new()
    role = {}

    def ring(u, stage, side):
        z = M.z_at(u)
        return [(bm.verts.new((side * x, y, z)), r) for x, y, r in half_path(u, stage)]

    def full(u, stage):
        port = ring(u, stage, 1)
        star = ring(u, stage, -1)
        bm.verts.remove(star[0][0])
        bm.verts.remove(star[-1][0])
        star = [port[0]] + star[1:-1] + [port[-1]]
        return port, star

    def strip(a, b, closed, flip=False):
        n = len(a)
        last = n if closed else n - 1
        for i in range(last):
            j = (i + 1) % n
            q = (a[i][0], a[j][0], b[j][0], b[i][0])
            if flip:
                q = q[::-1]
            f = bm.faces.new(q)
            role[f] = a[i][1]                          # a point's role paints the band from it to the next
    us = stations()
    rings = []
    for u in us:
        stage = 'nose' if u <= M.CHANNEL_START + 0.0 else 'slot'
        if 10.0 < u < 10.1:
            stage = 'nose'
        rings.append(full(u, stage))
    for (p0, s0), (p1, s1) in zip(rings, rings[1:]):
        strip(p0, p1, False)
        strip(s0, s1, False, flip=True)
    p, s = rings[0]                                    # the apex
    loop = [v for v, _ in p] + [v for v, _ in s[1:-1][::-1]]
    f = bm.faces.new(loop)
    role[f] = 'rim'
    lobes = []
    tail = tail_stations()
    for side in (1, -1):
        lobes.append([ring(u, 'lobe', side) for u in tail])
    pa, sa = rings[-1]
    lp, ls = lobes[0][0], lobes[1][0]
    strip(pa, lp, False)
    strip(sa, ls, False, flip=True)
    hexa = [pa[0][0], lp[0][0], lp[-1][0], pa[-1][0], ls[-1][0], ls[0][0]]
    f = bm.faces.new(hexa)
    role[f] = 'rim'
    for k, side in enumerate((1, -1)):
        rs = lobes[k]
        for a, b in zip(rs, rs[1:]):
            strip(a, b, True, flip=(side < 0))
        f = bm.faces.new([v for v, _ in rs[-1]])
        role[f] = 'rim'
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm, role


def split(bm, role):
    """The shell's faces as one bmesh per paint (they share their edges: together closed)."""
    names = {}
    for f in bm.faces:
        names.setdefault(role.get(f, 'rim'), []).append(f.index)
    bm.faces.index_update()
    out = {}
    for name in set(role.values()) | {'rim'}:
        piece = bm.copy()
        piece.faces.ensure_lookup_table()
        keep = set(i for i, f in enumerate(bm.faces) if role.get(f, 'rim') == name)
        gone = [f for i, f in enumerate(piece.faces) if i not in keep]
        bmesh.ops.delete(piece, geom=gone, context='FACES')
        bmesh.ops.triangulate(piece, faces=[f for f in piece.faces if len(f.verts) > 4], ngon_method='EAR_CLIP')
        out[name] = piece
    bm.free()
    return out


def outline():
    """The vent band's outer wall round the dish, in plan: [(x, z, outward normal x, z, u)]."""
    pts = []
    us = [u for u in stations() if u <= UA] + [u for u in tail_stations()]    # the shell's own rings: the ribs sit on its facets
    for u in us:
        pts.append((M.skirt_half(u), M.z_at(u), u))
    return pts


def ribs(pitch=0.14):
    """The vent band's ribs, both sides, pitch apart along the outline: each a fin standing on the
    dark ground, its foot sunk into it, its two ends buried in the bead above and the lip below
    (the shell is closed, so the open ends are never seen): two flanks meeting in a ridge."""
    bm = bmesh.new()
    line = outline()
    run = 0.0
    nxt = pitch * 0.5
    for (x0, z0, u0), (x1, z1, u1) in zip(line, line[1:]):
        d = math.hypot(x1 - x0, z1 - z0)
        while run + d >= nxt:
            t = (nxt - run) / d
            x, z, u = x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, u0 + (u1 - u0) * t
            nxt += pitch
            if u > M.CHANNEL_START and x < CH + 0.4:            # the band ends where the lobes turn into the channel
                continue
            if x < 0.3:                                          # the apex's cap carries none
                continue
            ax, az = (x1 - x0) / d, (z1 - z0) / d
            nx, nz = -az, ax                             # outward in plan for the port side
            if nx < 0:
                nx, nz = -nx, -nz
            for side in (1, -1):
                fin(bm, side * x, z, side * nx, nz, side * ax, az, WALL_LOW - 0.002, M.rim_top(u) - 0.02, side)
        run += d
    return bm


def fin(bm, x, z, nx, nz, ax, az, y0, y1, side, foot=0.09, back=RECESS + 0.012, front=0.008):
    """One rib: a vertical vee foot wide at its root inside the ground, its ridge front in from the
    band's outer line, one flank lit and one in shadow; open at both ends where the bead and the
    lip swallow them."""
    c = Vector((x, 0, z))
    n = Vector((nx, 0, nz))
    a = Vector((ax, 0, az))
    ring = [c - n * back - a * foot / 2, c - n * front, c - n * back + a * foot / 2]
    lo = [bm.verts.new((p.x, y0, p.z)) for p in ring]
    hi = [bm.verts.new((p.x, y1, p.z)) for p in ring]
    for i in range(2):
        q = [lo[i], lo[i + 1], hi[i + 1], hi[i]]
        f = bm.faces.new(q)
        f.normal_update()
        mid = (ring[i] + ring[i + 1]) / 2 - (c - n * back)
        if f.normal.dot(Vector((mid.x, 0, mid.z))) < 0:
            f.normal_flip()


def collars():
    """At each leg's root, a thick ring the leg comes out of, its axis along root to foot."""
    out = {'rim': [], 'dark': []}
    for leg in M.LEGS.values():
        root = Vector(leg['root'])
        d = (Vector(leg['foot']) - root).normalized()
        ring = kit.lathe([(0.40, -0.32), (0.54, -0.32), (0.54, 0.03), (0.40, 0.09)], 16, closed=True)
        well = kit.lathe([(0.41, -0.16), (0.0, -0.16)], 16)                          # the well's dark floor; its back lies in the dome
        for bm, name in ((ring, 'rim'), (well, 'dark')):
            shipkit.along(bm, d)
            kit.move(bm, *root)
            out[name].append(bm)
    return {k: kit.join(*v) for k, v in out.items()}


def dome_surface(side):
    """The lobes' skin for seamed(): a in 0..1 across from the channel's lip to the band, v = u."""
    def at(a, v, off):
        xi = CH + LIP
        xm = x_meet(v, xi)
        x = xi + a * (xm - xi)
        p = Vector((side * x, dome_y(v, x), M.z_at(v)))
        e = 0.01
        pa = Vector((side * (x + e), dome_y(v, x + e), M.z_at(v)))
        pv = Vector((side * x, dome_y(v + e, x), M.z_at(v + e)))
        n = (pa - p).cross(pv - p).normalized()
        if n.y < 0:
            n = -n
        return p + n * off
    return at


def nose_surface(a, v, off):
    """The forward dome's skin for seamed(): a in -1..1 across, v = u."""
    xm = x_meet(v, CH + LIP)
    x = a * xm
    p = Vector((x, dome_y(v, x), M.z_at(v)))
    e = 0.01
    pa = Vector((x + e, dome_y(v, x + e), M.z_at(v)))
    pv = Vector((x, dome_y(v + e, x), M.z_at(v + e)))
    n = (pa - p).cross(pv - p).normalized()
    if n.y < 0:
        n = -n
    return p + n * off


def latches():
    """A few raised latches near the rim and on the lobes, and a slot panel on each flank."""
    bm = bmesh.new()
    spots = [(3.0, 0.93), (7.0, 0.94), (13.5, 0.9), (16.8, 0.88)]
    for u, k in spots:
        for side in (1, -1):
            x = k * M.skirt_half(u)
            y = M.skirt_top(u, x)
            n = (Vector((side * (x + 0.01), M.skirt_top(u, x + 0.01), M.z_at(u))) - Vector((side * x, y, M.z_at(u))))
            normal = Vector((-n.y, n.x, 0)) if side > 0 else Vector((n.y, -n.x, 0))
            if normal.y < 0:
                normal = -normal
            piece = kit.box(0.16, 0.10, 0.03, at=(0, 0, 0.005), bevel=0.0)
            shipkit.place(piece, (side * x, y, M.z_at(u)), normal, up=(0, 0, 1))
            bm = kit.join(bm, piece)
    return bm


PLATES = [(1.9, 3.1, 0.52, 0.8), (10.5, 11.9, 0.5, 0.78), (14.4, 15.6, 0.42, 0.74)]  # (u0, u1, across from, to) per flank, as 01 and 36


def plates():
    """Two or three large access plates on each flank: thin sheets laid on the dome's own surface,
    1.2 cm proud with a chamfered edge that catches the light, their sides sunk into the skin."""
    bm = bmesh.new()
    n_u, n_a = 2, 2
    for u0, u1, a0, a1 in PLATES:
        for side in (1, -1):
            surf = dome_surface(side) if u0 > M.CHANNEL_START else None

            def at(a, v, off):
                if surf:
                    return surf(a, v, off)
                return nose_surface(side * a, v, off)
            grid = []
            for i in range(n_u + 1):
                v = u0 + (u1 - u0) * i / n_u
                row = []
                for j in range(n_a + 1):
                    a = a0 + (a1 - a0) * j / n_a
                    edge = i in (0, n_u) or j in (0, n_a)
                    row.append(bm.verts.new(at(a, v, 0.008 if edge else 0.012)))
                grid.append(row)
            for i in range(n_u):
                for j in range(n_a):
                    q = [grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]]
                    bm.faces.new(q if side < 0 else q[::-1])
            rim_loop = [grid[0][j] for j in range(n_a + 1)] + [grid[i][n_a] for i in range(1, n_u + 1)]
            rim_loop += [grid[n_u][j] for j in range(n_a - 1, -1, -1)] + [grid[i][0] for i in range(n_u - 1, 0, -1)]
            sunk = []
            for v in rim_loop:
                p = v.co.copy()
                sunk.append(bm.verts.new(p - Vector((0, 0.03, 0))))
            k = len(rim_loop)
            for i in range(k):
                j = (i + 1) % k
                q = [rim_loop[i], sunk[i], sunk[j], rim_loop[j]]
                bm.faces.new(q if side < 0 else q[::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


GRID_NOSE = ([-0.97 + 1.94 * k / 12 for k in range(13)], [0.9 + 9.0 * k / 14 for k in range(15)])
GRID_LOBE = ([1 - (1 - k / (N_TOP - 1)) ** 1.45 for k in range(N_TOP)], stations() + tail_stations())    # the shell's own vertex lines


def build(stand):
    bm, role = shell()
    pieces = split(bm, role)
    stand.add('body', 'body', pieces.pop('body'), smooth=70)
    stand.add('body', 'back', pieces.pop('back'), smooth=20)
    stand.add('body', 'rim', pieces.pop('rim'), smooth=40)
    stand.add('body', 'grille', pieces.pop('grille'), smooth=20)
    stand.add('body', 'edge', ribs(), smooth=20)
    stand.add('body', 'body', plates(), smooth=30)
    stand.add('body', {'rim': 'rim', 'dark': 'dark'}, collars(), smooth=40)
    stand.add('body', 'rim', latches(), smooth=30)
    stand.add('body', {'seams': 'seam_body', 'tones': 'rim', 'rivets': 'steel'},
              shipkit.seamed(nose_surface, -0.97, 0.97, 0.9, 9.9, grid=GRID_NOSE, panel_size=(1.6, 1.6), seed=11, tones=0.06))
    for k, side in enumerate((1, -1)):
        stand.add('body', {'seams': 'seam_body', 'tones': 'rim', 'rivets': 'steel'},
                  shipkit.seamed(dome_surface(side), 0.12, 0.97, 10.6, 18.3, grid=GRID_LOBE, panel_size=(1.6, 1.6), seed=21 + k, tones=0.06))
