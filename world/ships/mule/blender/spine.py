"""The Mule's spine: the slim beam carried 4.6 m over the deck, what rides on its flanks, roof
and aft face, and the carry frame under it that the six pods hang from.

Frame: the contract's (+z the nose, +y up, the deck at y 0, +x port), metres at true size, every
number from measures.py by name. Nodes: body (everything fixed), latch_fore and latch_aft (P2's
two latch bars, built in ship coordinates about their pivots M.LATCHES).

The beam is a constant box section, flat flanks, its two top edges rolled to M.SPINE_EDGE; its
fore end at M.SPINE fore is OPEN and laps M.JOIN_LAP into the neck (the passage M.ROOMS 'spine'
starts there), its aft end closed. Nothing is inside it. The underside is its own plate in
'under' (lower face y 4.573) carrying the carry frame as relief; nothing cuts it.

For the page:
- spine flank picture: x = +/-1.447 (facing out), z -10.8..4.7, y 4.6..7.3; nothing proud of the
  flank stands more than 4 cm out except the porthole frames (2.5 cm), the tank, its pipe and the
  conduit (x 1.5).
- MULE  ML-12: kept clear, z -2.1..1.3, y 5.1..5.7 each flank (middle z -0.4, y 5.4, facing +/-x).
- MAX LOAD 40 T: kept clear, z -6.6..-4.8, y 7.0..7.2 each flank (middle z -5.7, y 7.1).
- HOIST POINT plates: kept clear, y 4.76..4.90, 0.4 either side of each M.BEAMS z, x = +/-1.452.
- roof: y = 7.345 over the walkway (STEP marks; the grating's top is y 7.325) and the roof either
  side of it (NO STEP, ML-12) from x 0.5 out to 1.28, facing +y.
- left bare for the drive part: the pylon roots (x +/-1.4, y 5.7..6.2, z -10.5..-8.1), the brace
  feet (+/-1.42, 7.0, -7.6) and (+/-1.42, 4.85, -10.5), the rear leg hinges (+/-1.4, 5.0, -8.6),
  and the disc r 0.9 round (0, 5.95) on the aft face (z -10.8).
- the beacon's base: top at (0, 7.4, -0.5); the glow at M.BEACON is the page's.
- P2's latch bars: node latch_fore, latch_aft, turned about x at M.LATCHES.
"""
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

S = M.SPINE
H = S['half']                                                       # the flank's plane, port
TOP = S['top']
UND = S['under']
COUNT = {}                                                          # triangles spent, by share
DETAIL = {}                                                         # the same by share and paint


def tris(bm):
    return sum(len(f.verts) - 2 for f in bm.faces)


def put(stand, cat, node, paint, bm, both=False):
    """Adds a piece (and with both its starboard mirror), counting its triangles under cat."""
    pieces = [bm] + ([kit.mirror(kit.copy(bm), 'x')] if both else [])
    for p in pieces:
        COUNT[cat] = COUNT.get(cat, 0) + tris(p)
        DETAIL[cat + ':' + paint] = DETAIL.get(cat + ':' + paint, 0) + tris(p)
        stand.add(node, paint, p)


def cyl(r, h, at=(0, 0, 0), axis='y', seg=12, r2=None):
    """A plain capped cylinder (frustum with r2), no bevel: 4 * seg triangles."""
    top = r if r2 is None else r2
    bm = kit.lathe([(0, -h / 2), (r, -h / 2), (top, h / 2), (0, h / 2)], seg)
    if axis == 'x':
        kit.turn(bm, 'z', -90)
    elif axis == 'z':
        kit.turn(bm, 'x', 90)
    return kit.move(bm, *at)


def box(x0, x1, y0, y1, z0, z1, bevel=0.0):
    b = bevel if bevel >= 0.012 else 0.0                            # small chamfers cost 32 triangles a box: only where the eye sees them
    return kit.box(x1 - x0, y1 - y0, z1 - z0, at=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), bevel=b)


def capped(bm):
    """Closes the open ends a part-turn lathe leaves."""
    edges = [e for e in bm.edges if len(e.link_faces) == 1]
    if edges:
        bmesh.ops.holes_fill(bm, edges=edges, sides=0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


# ---------------------------------------------------------------------------------------------
# Keep-outs on the port flank: (z0, z1, y0, y1); the same on starboard
# ---------------------------------------------------------------------------------------------
KEEP = [(-2.1, 1.3, 5.1, 5.7),                                      # MULE  ML-12
        (-6.6, -4.8, 7.0, 7.2),                                     # MAX LOAD 40 T
        (-10.5, -8.1, 5.7, 6.2),                                    # the pylon root
        (-7.85, -7.35, 6.85, 7.15), (-10.75, -10.25, 4.7, 5.0),     # the brace feet
        (-8.85, -8.35, 4.75, 5.25),                                 # the rear leg hinge
        (-5.0, -3.0, 4.72, 5.85)]                                   # the tank's saddles
KEEP += [(z - w / 2 - 0.05, z + w / 2 + 0.05, y - h / 2 - 0.05, y + h / 2 + 0.05) for z, y, w, h in M.FLANK_HATCHES]
KEEP += [(z - 0.3, z + 0.3, y - 0.2, y + 0.2) for z, y in M.LOUVRES]
KEEP += [(z - 0.22, z + 0.22, M.PORTHOLES['y'] - 0.22, M.PORTHOLES['y'] + 0.22) for z in M.PORTHOLES['z']]
KEEP += [(z - 0.4, z + 0.4, 4.74, 4.92) for z in M.BEAMS['z']]      # HOIST POINT plates


def free_spans(z0, z1, y0, y1):
    """The y spans of y0..y1 that a fitting from z0 to z1 may take without entering a keep-out."""
    spans = [(y0, y1)]
    for a, b, c, d in KEEP:
        if b <= z0 or a >= z1:
            continue
        out = []
        for s0, s1 in spans:
            if d <= s0 or c >= s1:
                out.append((s0, s1))
                continue
            if c > s0:
                out.append((s0, c))
            if d < s1:
                out.append((d, s1))
        spans = out
    return [(a, b) for a, b in spans if b - a > 0.12]


# ---------------------------------------------------------------------------------------------
# The beam and its underside
# ---------------------------------------------------------------------------------------------
def section():
    e = M.SPINE_EDGE
    port = [(H - 0.02, UND), (H, UND + 0.02), (H, TOP - e - 0.08), (H, TOP - e)]
    port += [(H - e + e * math.cos(math.radians(22.5 * k)), TOP - e + e * math.sin(math.radians(22.5 * k))) for k in (1, 2, 3)]
    port += [(H - e, TOP), (H - e - 0.08, TOP)]
    return port + [(-x, y) for x, y in reversed(port)]


def beam_body():
    sec = section()
    bm = bmesh.new()
    z0, z1 = S['aft'], S['fore'] + M.JOIN_LAP
    r0 = [bm.verts.new((x, y, z0)) for x, y in sec]
    r1 = [bm.verts.new((x, y, z1)) for x, y in sec]
    n = len(sec)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
    bm.faces.new(list(reversed(r0)))                                # the aft end, closed; the fore end stays open
    bm.normal_update()
    for f in bm.faces:                                              # face the flank out
        c = f.calc_center_median()
        if c.x > H - 0.001 and abs(f.normal.x) > 0.9:
            if f.normal.x < 0:
                bmesh.ops.reverse_faces(bm, faces=bm.faces)
            break
    bm.normal_update()
    aft = [f for f in bm.faces if len(f.verts) == n][0]
    if aft.normal.z > 0:
        bmesh.ops.reverse_faces(bm, faces=[aft])
    return bm


# ---------------------------------------------------------------------------------------------
# Flanks
# ---------------------------------------------------------------------------------------------
def flank_surface(u, v, off):
    return Vector((H + off, v, u))


def roof_surface(u, v, off):
    return Vector((u, TOP + off, -v))


def sheet_x(z0, z1, y0, y1, lift=0.0025):
    """A seam ribbon on the port flank: one outward sheet lift proud, z0..z1 by y0..y1."""
    bm = bmesh.new()
    x = H + lift
    vs = [bm.verts.new(p) for p in ((x, y0, z1), (x, y0, z0), (x, y1, z0), (x, y1, z1))]
    bm.faces.new(vs)
    return bm


def sheet_y(x0, x1, z0, z1, lift=0.0025):
    """A seam ribbon on the roof, facing up."""
    bm = bmesh.new()
    y = TOP + lift
    vs = [bm.verts.new(p) for p in ((x0, y, z0), (x0, y, z1), (x1, y, z1), (x1, y, z0))]
    bm.faces.new(vs)
    return bm


def free_runs(y0, y1, z0, z1):
    """The z runs of z0..z1 that a seam from y0 to y1 may take without entering a keep-out."""
    runs = [(z0, z1)]
    for a, b, c, d in KEEP:
        if d <= y0 or c >= y1:
            continue
        out = []
        for r0, r1 in runs:
            if b <= r0 or a >= r1:
                out.append((r0, r1))
                continue
            if a > r0:
                out.append((r0, a))
            if b < r1:
                out.append((b, r1))
        runs = out
    return [(a, b) for a, b in runs if b - a > 0.1]


def seams():
    """Seams on the frames (1.2 cm, so the panel rhythm reads at 30 m), hairlines at y 5.0 and
    7.0 along the flank, and the roof's joints on the frames either side of the walkway."""
    port = []
    for i, z in enumerate(M.RIBS):
        if i % 2 == 0:                                              # the even frames carry the hat stiffeners: their flange edges are the joint
            for a, b in free_spans(z - 0.08, z + 0.08, 4.71, 7.03):
                port += [sheet_x(z - 0.071, z - 0.065, a, b), sheet_x(z + 0.065, z + 0.071, a, b)]
            continue
        for a, b in free_spans(z - 0.006, z + 0.006, UND + 0.1, TOP - M.SPINE_EDGE - 0.01):
            port.append(sheet_x(z - 0.006, z + 0.006, a, b))
    for y in (5.0, 7.0):
        for a, b in free_runs(y - 0.0035, y + 0.0035, S['aft'] + 0.02, S['fore'] - 0.02):
            port.append(sheet_x(a, b, y - 0.0035, y + 0.0035))
    roof = []
    w0, w1 = M.WALKWAY['half'] + 0.03, H - M.SPINE_EDGE - 0.01
    for z in M.RIBS:
        for s in (-1, 1):
            roof.append(sheet_y(min(s * w0, s * w1), max(s * w0, s * w1), z - 0.006, z + 0.006))
    return kit.join(*port), kit.join(*roof)


def hat(z, y0, y1):
    """A hat-section frame stiffener standing 2.5 cm off the port flank at z, from y0 to y1."""
    pts = [(H - 0.01, -0.065), (H + 0.025, -0.026), (H + 0.025, 0.026), (H - 0.01, 0.065)]  # its flanges are the seams either side
    bm = kit.extrude([(x, zz) for x, zz in pts], y1 - y0, bevel=0.0, plane='xz')
    return kit.move(bm, 0, (y0 + y1) / 2, z)


def stiffeners():
    out = []
    for i, z in enumerate(M.RIBS):
        if i % 2:
            continue
        for a, b in free_spans(z - 0.07, z + 0.07, 4.71, 7.03):
            out.append(hat(z, a, b))
    lo = box(H - 0.01, H + 0.02, UND + 0.025, UND + 0.1, S['aft'] + 0.02, S['fore'], bevel=0.006)
    tops = [box(H - 0.01, H + 0.018, 7.03, 7.09, a, b, bevel=0.006) for a, b in ((-10.75, -7.85), (-7.35, -6.6), (-4.8, S['fore']))]
    band = box(H - 0.01, H + 0.01, M.SPINE_BAND['y0'], M.SPINE_BAND['y1'], S['aft'] + 0.005, S['fore'], bevel=0.004)
    return kit.join(*out, lo, *tops), band


def porthole_frame(z):
    """A bolted porthole frame with clipped corners, its pane opening a ring in 'dark'."""
    P = M.PORTHOLES
    ro, ri = P['frame'] / 2, P['pane'] / 2 + 0.01
    def loop(r, c):
        return [(r, r - c), (r - c, r), (-r + c, r), (-r, r - c), (-r, -r + c), (-r + c, -r), (r - c, -r), (r, -r + c)]
    bm = bmesh.new()
    xo, xi, xb = H + 0.025, H + 0.02, H - 0.01
    lo = loop(ro, 0.06)
    li = loop(ri, 0.04)
    of = [bm.verts.new((xo, P['y'] + b, z + a)) for a, b in lo]
    ob = [bm.verts.new((xb, P['y'] + b, z + a)) for a, b in lo]
    inf = [bm.verts.new((xi, P['y'] + b, z + a)) for a, b in li]
    inb = [bm.verts.new((xb, P['y'] + b, z + a)) for a, b in li]
    for i in range(8):
        j = (i + 1) % 8
        bm.faces.new((of[i], of[j], inf[j], inf[i]))
        bm.faces.new((ob[i], ob[j], of[j], of[i]))
        bm.faces.new((inf[i], inf[j], inb[j], inb[i]))
        bm.faces.new((inb[i], inb[j], ob[j], ob[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def pane(z):
    P = M.PORTHOLES
    r = P['pane'] / 2
    bm = bmesh.new()
    x = H + 0.013
    vs = [bm.verts.new((x, P['y'] + b, z + a)) for a, b in ((-r, -r), (r, -r), (r, r), (-r, r))]
    f = bm.faces.new(vs)
    bm.normal_update()
    if f.normal.x < 0:
        bmesh.ops.reverse_faces(bm, faces=[f])
    return bm


def tank():
    T = M.TANK
    r, L = T['r'], T['length']
    d = 0.24
    c = L / 2 - d
    prof = [(0, -c - d)] + [(r * math.sin(math.radians(a)), -c - d * math.cos(math.radians(a))) for a in (55,)]
    prof += [(r, -c), (r, c)] + [(r * math.sin(math.radians(a)), c + d * math.cos(math.radians(a))) for a in (55,)] + [(0, c + d)]
    bm = kit.lathe(prof, 24)
    kit.turn(bm, 'x', 90)
    welds = []                                                      # the girth weld where each dome meets the barrel
    for zc in (-c, c):
        ring = kit.lathe([(r + 0.003, -0.008), (r + 0.003, 0.008)], 24)  # a band seen only from outside, like the seams
        kit.turn(ring, 'x', 90)
        welds.append(kit.move(ring, T['x'], T['y'], T['z'] + zc))
    boss = cyl(0.06, 0.11, (T['x'] + 0.12, T['y'] + r * 0.96 + 0.03, T['z'] + 0.45), seg=12)
    return kit.move(bm, T['x'], T['y'], T['z']), kit.join(*welds), boss


def saddles():
    T = M.TANK
    cx, cy, r = T['x'], T['y'], T['r'] + 0.005
    out, straps = [], []
    for dz in (-0.5, 0.5):
        arc = [(cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a))) for a in (200, 235, 270, 305, 340)]
        outline = [(H - 0.02, arc[0][1])] + arc + [(cx + r * 0.98, cy - 0.32), (cx + 0.2, cy - 0.6), (H - 0.02, UND + 0.03)]
        sad = kit.extrude(outline, 0.08, bevel=0.0, plane='xy')
        out.append(kit.move(sad, 0, 0, T['z'] + dz))
        strap = kit.lathe([(T['r'] - 0.006, -0.025), (T['r'] + 0.014, -0.025), (T['r'] + 0.014, 0.025), (T['r'] - 0.006, 0.025)],
                          6, start=math.pi / 2 - 0.36, sweep=math.pi + 0.72, closed=True)
        capped(strap)
        kit.turn(strap, 'x', 90)
        straps.append(kit.move(strap, cx, cy, T['z'] + dz))
    return kit.join(*out), kit.join(*straps)


def plumbing():
    T = M.TANK
    feed = shipkit.pipe_run([(T['x'] - 0.1, T['y'] + T['r'] - 0.02, -3.55), (1.62, 6.05, -3.55), (1.5, 6.6, -3.55), (1.5, 6.86, -3.55)],
                            0.028, clamp_every=2.4, segments=6, steps=2)
    run = shipkit.pipe_run([(1.5, 7.05, 2.6), (1.5, 7.05, -1.7), (1.5, 6.86, -2.3), (1.5, 6.86, -8.4)],
                           0.038, clamp_every=5.0, segments=6, steps=2)
    end = cyl(0.05, 0.1, (1.5, 7.05, 2.62), axis='z', seg=6)
    feet = [box(H - 0.01, 1.49, 6.83, 6.89, z - 0.03, z + 0.03) for z in (-1.0, -4.9, -7.3)]
    return kit.join(feed['pipe'], run['pipe']), kit.join(feed['clamps'], run['clamps'], end, *feet)


def hatches_louvres():
    """Hatches: a doubler in the skin's grey, the door raised on it in plate with chamfered edges,
    two hinge barrels on its aft edge and two latch dogs and a pull on its fore edge. Louvres: a
    plate frame round a dark recess, three slats tipped 35 degrees across it."""
    parts = {'doubler': [], 'plate': [], 'hardware': [], 'back': []}
    for z, y, w, h in M.FLANK_HATCHES:
        parts['doubler'].append(box(H - 0.01, H + 0.008, y - h / 2, y + h / 2, z - w / 2, z + w / 2))
        parts['plate'].append(kit.box(0.032, h - 0.07, w - 0.07, at=(H + 0.006, y, z), bevel=0.012))
        for dy in (-h * 0.28, h * 0.28):
            parts['hardware'].append(cyl(0.016, 0.09, (H + 0.024, y + dy, z - w / 2 + 0.03), seg=6))
            parts['hardware'].append(box(H + 0.018, H + 0.034, y + dy - 0.022, y + dy + 0.022, z + w / 2 - 0.09, z + w / 2 - 0.03))
        parts['hardware'].append(box(H + 0.018, H + 0.036, y - 0.012, y + 0.012, z + w / 2 - 0.2, z + w / 2 - 0.1))
    for z, y in M.LOUVRES:
        f = 0.035
        parts['plate'] += [box(H - 0.01, H + 0.03, y - 0.15, y + 0.15, z - 0.25, z - 0.25 + f), box(H - 0.01, H + 0.03, y - 0.15, y + 0.15, z + 0.25 - f, z + 0.25),
                           box(H - 0.01, H + 0.03, y - 0.15, y - 0.15 + f, z - 0.25 + f, z + 0.25 - f), box(H - 0.01, H + 0.03, y + 0.15 - f, y + 0.15, z - 0.25 + f, z + 0.25 - f)]
        parts['back'].append(box(H - 0.01, H + 0.004, y - 0.12, y + 0.12, z - 0.22, z + 0.22))
        for k in range(3):
            blade = kit.box(0.01, 0.07, 0.43, bevel=0.0)
            kit.turn(blade, 'z', 35)
            parts['plate'].append(kit.move(blade, H + 0.017, y - 0.077 + 0.077 * k, z))
    return {k: kit.join(*v) for k, v in parts.items() if v}


# ---------------------------------------------------------------------------------------------
# Roof
# ---------------------------------------------------------------------------------------------
def walkway():
    W = M.WALKWAY
    plate = box(-W['half'], W['half'], TOP - 0.005, TOP + 0.025, W['z0'], W['z1'], bevel=0.006)
    kerbs = [box(s * W['half'] - 0.02, s * W['half'] + 0.02, TOP - 0.005, TOP + 0.029, W['z0'], W['z1']) for s in (-1, 1)]
    zs = [W['rail_z1'] - 4.0 * k for k in range(4)] + [W['rail_z0']]
    posts, rails = [], []
    for s in (-1, 1):
        x = s * W['rail_x']
        for z in zs:
            posts.append(cyl(0.022, W['rail_y'] + 0.01, (x, TOP + W['rail_y'] / 2, z), seg=6))
        for y in (TOP + W['rail_y'], TOP + 0.45):
            rails.append(shipkit.beam((x, y, W['rail_z0']), (x, y, W['rail_z1']), 0.02, segments=6))
    return plate, kit.join(*kerbs), kit.join(*posts, *rails)


def radiator(side):
    R = M.RADIATORS
    w, L = R['wide'], R['long']
    frame = [box(-w / 2, w / 2, 0, 0.05, -L / 2, -L / 2 + 0.05), box(-w / 2, w / 2, 0, 0.05, L / 2 - 0.05, L / 2),
             box(-w / 2, -w / 2 + 0.04, 0, 0.05, -L / 2 + 0.05, L / 2 - 0.05), box(w / 2 - 0.04, w / 2, 0, 0.05, -L / 2 + 0.05, L / 2 - 0.05)]
    slats = [box(-w / 2 + 0.04 + (w - 0.08) * (k + 0.5) / 5 - 0.016, -w / 2 + 0.04 + (w - 0.08) * (k + 0.5) / 5 + 0.016, 0.005, 0.07,
                 -L / 2 + 0.05, L / 2 - 0.05) for k in range(5)]
    header = [cyl(0.035, L + 0.12, (w / 2 + 0.01, 0.06, 0), axis='z', seg=6)]
    feet = [box(-w / 2 + 0.05, -w / 2 + 0.15, -0.25, 0.01, z - 0.04, z + 0.04) for z in (-L / 2 + 0.25, L / 2 - 0.25)]
    feet += [box(w / 2 - 0.15, w / 2 - 0.05, -0.25, 0.01, z - 0.04, z + 0.04) for z in (-L / 2 + 0.25, L / 2 - 0.25)]
    pieces = [kit.join(*frame, *header), kit.join(*slats), kit.join(*feet)]
    for p in pieces:
        kit.turn(p, 'z', -R['tilt'])                                # the outboard edge (+x) tipped down: outward
        kit.move(p, 0, TOP + 0.12, R['z'])
        if side < 0:
            kit.mirror(p, 'x')
        kit.move(p, side * R['x'], 0, 0)
    return pieces


def berthing():
    B = M.BERTHING
    x, y, z = B['at']
    r = B['r']
    ring = kit.lathe([(r - 0.07, -0.02), (r + 0.05, -0.02), (r + 0.05, 0.07), (r - 0.07, 0.1)], 32, closed=True)
    kit.move(ring, x, y, z)
    lid = kit.lathe([(0, 0.0), (r - 0.06, 0.0), (r - 0.06, 0.06), (0, 0.09)], 24)
    kit.move(lid, x, y, z)
    latches = []
    for k in range(4):
        a = math.radians(45 + 90 * k)
        b = box(-0.04, 0.04, 0.0, 0.13, -0.07, 0.07, bevel=0.008)
        kit.move(b, 0, 0, r + 0.06)
        kit.turn(b, 'y', math.degrees(a))
        latches.append(kit.move(b, x, y, z))
    return ring, lid, kit.join(*latches)


def aerial():
    A = M.AERIAL
    x, y, z = A['at']
    boss = cyl(0.07, 0.12, (x, y + 0.05, z), seg=8, r2=0.05)
    whip = cyl(0.018, A['tall'] - 0.11, (x, y + 0.11 + (A['tall'] - 0.11) / 2, z), seg=6, r2=0.008)
    bar = shipkit.beam((x - 0.18, y + 1.1, z), (x + 0.18, y + 1.1, z), 0.01, segments=6)
    blade = kit.extrude([(-0.12, 0.0), (0.1, 0.0), (0.02, 0.32), (-0.05, 0.32)], 0.02, bevel=0.0, plane='zy')
    kit.move(blade, -0.85, 7.29, 6.0)
    return kit.join(boss, whip, bar, blade)


def dish():
    D = M.DISH
    x, y, z = D['at']
    ped = cyl(0.11, D['head'] - 0.15, (x, y + (D['head'] - 0.15) / 2, z), seg=12, r2=0.08)
    base = cyl(0.17, 0.05, (x, y + 0.02, z), seg=12)
    yoke = [box(x - 0.2, x + 0.2, y + D['head'] - 0.17, y + D['head'] - 0.12, z - 0.06, z + 0.06),
            box(x - 0.2, x - 0.16, y + D['head'] - 0.15, y + D['head'] + 0.08, z - 0.05, z + 0.05),
            box(x + 0.16, x + 0.2, y + D['head'] - 0.15, y + D['head'] + 0.08, z - 0.05, z + 0.05)]
    r = D['r']
    prof = [(0, 0.0), (r * 0.4, 0.015), (r * 0.75, 0.055), (r, 0.12), (r, 0.135), (r * 0.75, 0.075), (r * 0.4, 0.04), (0, 0.03)]
    bowl = kit.lathe(prof, 24)
    legs = [shipkit.beam((r * 0.85 * math.sin(a), 0.1, r * 0.85 * math.cos(a)), (0, 0.42, 0), 0.008, segments=6) for a in (0, 2.1, 4.2)]
    feed = cyl(0.035, 0.09, (0, 0.44, 0), seg=8, r2=0.025)
    hub = cyl(0.06, 0.08, (0, -0.02, 0), seg=8)
    head = [bowl, kit.join(*legs, feed, hub)]
    for p in head:
        kit.turn(p, 'x', -50)                                       # the bowl faces up and aft
        kit.move(p, x, y + D['head'] + 0.02, z)
    return ped, base, kit.join(*yoke), head[0], head[1]


# ---------------------------------------------------------------------------------------------
# Aft face
# ---------------------------------------------------------------------------------------------
def aft_face():
    z = S['aft']
    A = M.AFT_HATCH
    hb = shipkit.hatch(A['wide'], A['high'], latches=2)
    hb['hardware'].free()
    hb['hardware'] = kit.join(*[cyl(0.022, 0.12, (A['x'] + s * A['wide'] * 0.3, A['y'] + A['high'] / 2 - 0.06, z - 0.03), axis='x', seg=6) for s in (-1, 1)],
                              *[kit.box(0.06, 0.03, 0.03, at=(A['x'] + s * A['wide'] * 0.3, A['y'] - A['high'] / 2 + 0.08, z - 0.025), bevel=0.0) for s in (-1, 1)])
    for k in ('frame', 'door'):
        shipkit.place(hb[k], (A['x'], A['y'], z), (0, 0, -1))
    lamps, lenses = [], []
    for x in (-1.15, 1.15):
        lamps.append(box(x - 0.13, x + 0.13, 6.66, 6.84, z - 0.1, z + 0.01))
        lamps.append(box(x - 0.14, x + 0.14, 6.84, 6.86, z - 0.14, z + 0.01))
        lenses.append(box(x - 0.11, x + 0.11, 6.68, 6.82, z - 0.106, z - 0.09))
    blocks, bells = [], []
    for x, y in M.RCS:
        sx, sy = math.copysign(1, x), (1 if y > 6 else -1)
        blocks.append(box(x - 0.09, x + 0.09, y - 0.09, y + 0.09, z - 0.16, z + 0.01))
        b1 = kit.lathe([(0.0, 0.0), (0.055, 0.075), (0.0, 0.035)], 12)  # a bell with its throat sunk in
        kit.turn(b1, 'z', -90 * sx)
        bells.append(kit.move(b1, x + sx * 0.085, y, z - 0.08))
        b2 = kit.lathe([(0.0, 0.0), (0.055, 0.075), (0.0, 0.035)], 12)
        if sy < 0:
            kit.turn(b2, 'x', 180)
        bells.append(kit.move(b2, x, y + sy * 0.085, z - 0.08))
    return hb, kit.join(*lamps), kit.join(*lenses), kit.join(*blocks), kit.join(*bells)


# ---------------------------------------------------------------------------------------------
# Carry frame
# ---------------------------------------------------------------------------------------------
def strongback(z):
    B = M.BEAMS
    h, y0, y1, d = B['half'], B['y0'], B['y1'] + 0.01, B['deep']
    t, w = 0.035, 0.03
    outline = [(-d / 2, y0), (d / 2, y0), (d / 2, y0 + t), (w / 2, y0 + t + 0.02), (w / 2, y1 - t - 0.02), (d / 2, y1 - t),
               (d / 2, y1), (-d / 2, y1), (-d / 2, y1 - t), (-w / 2, y1 - t - 0.02), (-w / 2, y0 + t + 0.02), (-d / 2, y0 + t)]
    ib = kit.extrude(outline, 2 * h - 0.02, bevel=0.0, plane='zy')
    kit.move(ib, 0, 0, z)
    caps = [box(s * h - 0.02, s * h + 0.0, y0, y1, z - d / 2 - 0.005, z + d / 2 + 0.005) for s in (-1, 1)]
    webs = [box(s * x - 0.006, s * x + 0.006, y0 + t, y1 - t, z - d / 2 + 0.01, z + d / 2 - 0.01) for s in (-1, 1) for x in (2.3,)]
    lugs = []
    for s in (-1, 1):
        lug = kit.extrude([(-0.07, 0.0), (0.07, 0.0), (0.07, -0.08), (0.04, -0.13), (0.0, -0.145), (-0.04, -0.13), (-0.07, -0.08)],
                          0.03, bevel=0.0, plane='zy')
        lugs.append(kit.move(lug, s * (h - 0.08), y0 + 0.005, z))
        lugs.append(cyl(0.022, 0.05, (s * (h - 0.08), y0 - 0.085, z), axis='x', seg=6))
    holes = []                                                      # lightening holes in the web, both faces
    for s in (-1, 1):
        for x in (1.3, 1.95):
            for f in (-1, 1):
                bm = bmesh.new()
                vs = [bm.verts.new((s * x + 0.07 * math.cos(math.pi * k / 4 + math.pi / 8), (y0 + y1) / 2 + 0.07 * math.sin(math.pi * k / 4 + math.pi / 8),
                                    z + f * (w / 2 + 0.002))) for k in range(8)]
                face = bm.faces.new(vs if f > 0 else list(reversed(vs)))
                holes.append(bm)
    return kit.join(ib, *caps, *webs), kit.join(*lugs), kit.join(*holes)


def carry(stand):
    B = M.BEAMS
    dark, steel, plate, hazard = [], [], [], []
    for z in B['z']:
        ib, lugs, holes = strongback(z)
        plate.append(ib)
        steel.append(lugs)
        dark.append(holes)
        for sx in (-1, 1):
            steel.append(box(sx * M.POD['x'] - 1.2, sx * M.POD['x'] + 1.2, 4.22, B['y0'] + 0.01, z - 0.17, z + 0.17, bevel=0.008))
    for pz in (2.35, -1.65, -5.65):
        for sx in (-1, 1):
            for dx in (-1, 1):
                for dz in (-1, 1):
                    x, z = sx * M.POD['x'] + dx * M.HANG['x'], pz + dz * M.HANG['z']
                    hazard.append(box(x - 0.07, x + 0.07, 4.17, 4.24, z - 0.06, z + 0.06))  # the clevis latch housing
    K = M.KEEL
    keel = [box(-K['half'] + 0.03, K['half'] - 0.03, K['y0'] + 0.03, K['y1'] + 0.02, K['z0'], K['z1'], bevel=0.01),
            box(-K['half'], K['half'], K['y0'], K['y0'] + 0.03, K['z0'], K['z1'], bevel=0.006)]
    rail = [box(-0.07, 0.07, 3.92, 3.95, -1.2, 3.45), box(-0.015, 0.015, 3.95, 4.01, -1.2, 3.45)]
    steel += keel + rail
    hz = M.HOOK[2]
    trolley = [box(-0.13, 0.13, 3.79, 3.89, hz - 0.2, hz + 0.2, bevel=0.01),
               box(-0.1, -0.085, 3.86, 3.99, hz - 0.18, hz + 0.18), box(0.085, 0.1, 3.86, 3.99, hz - 0.18, hz + 0.18)]
    plate += trolley
    steel.append(cyl(0.012, 0.17, (0, 3.705, hz), seg=6))           # the cable
    hx, hy = M.HOOK[0], M.HOOK[1]
    block = [box(hx - 0.11, hx + 0.11, hy + 0.3, hy + 0.5, hz - 0.075, hz + 0.075, bevel=0.025),
             cyl(0.1, 0.17, (hx, hy + 0.5, hz), axis='z', seg=16),
             cyl(0.035, 0.08, (hx, hy + 0.26, hz), seg=8)]
    hook = kit.tube([(hx, hy + 0.24, hz), (hx, hy + 0.13, hz), (hx, hy + 0.045, hz + 0.03), (hx, hy + 0.035, hz + 0.1),
                     (hx, hy + 0.09, hz + 0.14), (hx, hy + 0.14, hz + 0.12)], 0.022, segments=6, steps=2)
    danger = block + [hook]
    for sx, sy, sz in M.SHEAVES:
        steel.append(cyl(0.11, 0.05, (sx, sy, sz), axis='x', seg=16))
        plate.append(box(sx - 0.045, sx - 0.032, sy - 0.04, B['y0'] + 0.01, sz - 0.12, sz + 0.12))
        plate.append(box(sx + 0.032, sx + 0.045, sy - 0.04, B['y0'] + 0.01, sz - 0.12, sz + 0.12))
    fx, fz = -M.POD['x'], 2.35
    danger += [box(fx - 0.6, fx + 0.6, 4.55, 4.59, fz + 0.49, fz + 0.55), box(fx - 0.6, fx + 0.6, 4.55, 4.59, fz - 0.55, fz - 0.49),
               box(fx - 0.6, fx - 0.54, 4.55, 4.59, fz - 0.49, fz + 0.49), box(fx + 0.54, fx + 0.6, 4.55, 4.59, fz - 0.49, fz + 0.49)]
    T = M.TRUNK
    tx, tz = T['at']
    ax, az = T['half']
    hazard += [box(tx - ax - 0.03, tx + ax + 0.03, T['y0'], T['y1'] - 0.02, tz + az, tz + az + 0.03),
              box(tx - ax - 0.03, tx + ax + 0.03, T['y0'], T['y1'] - 0.02, tz - az - 0.03, tz - az),
              box(tx - ax - 0.03, tx - ax, T['y0'], T['y1'] - 0.02, tz - az, tz + az),
              box(tx + ax, tx + ax + 0.03, T['y0'], T['y1'] - 0.02, tz - az, tz + az)]
    hoses = []
    for z0, z1 in ((4.35, 4.25), (-7.65, -7.55)):
        for s in (-1, 1):
            hoses.append(kit.tube([(s * 0.6, 4.22, z0), (s * 0.66, 3.9, (z0 + z1) / 2 + 0.06), (s * 0.75, 3.55, z1)], 0.03, segments=6, steps=2))
    lamps = [box(s * 0.21 - 0.02, s * 0.21 + 0.02, 4.09, 4.11, z - 1.8, z + 1.8) for s in (-1, 1) for z in (2.35, -4.65)]
    housings, lenses = [], []
    for x, y, z in M.UNDER_FLOODS + M.BEAM_FLOODS:
        top = UND - 0.02 if y > 4.4 else M.BEAMS['y0'] + 0.01
        lx = 0.36 if abs(x) < 0.01 else 0.0                         # the floods on the centre line stand beside the keel
        if abs(x) < 0.01 and z > 3.4 or abs(x) < 0.01 and z < -10.4:
            lx = 0.0
        housings.append(box(x + lx - 0.14, x + lx + 0.14, y - 0.06, top, z - 0.09, z + 0.09))
        lenses.append(box(x + lx - 0.12, x + lx + 0.12, y - 0.068, y - 0.05, z - 0.07, z + 0.07))
    put(stand, 'carry', 'body', 'dark', kit.join(*dark, *housings))
    put(stand, 'carry', 'body', 'steel', kit.join(*steel))
    put(stand, 'carry', 'body', 'plate', kit.join(*plate))
    put(stand, 'carry', 'body', 'danger', kit.join(*danger))
    put(stand, 'carry', 'body', 'hazard', kit.join(*hazard))
    put(stand, 'carry', 'body', 'rubber', kit.join(*hoses))
    put(stand, 'carry', 'body', 'lamp_work', kit.join(*lamps, *lenses))
    for node, (px, py, pz), dz in (('latch_fore', M.LATCHES[0], 0.05), ('latch_aft', M.LATCHES[1], -0.05)):
        bar = kit.box(2.3, 0.05, 0.05, at=(px, py, pz + dz), bevel=0.006)
        put(stand, 'carry', node, 'hazard', bar)


def build(stand):
    COUNT.clear()
    DETAIL.clear()
    put(stand, 'beam', 'body', 'hull', beam_body())
    put(stand, 'beam', 'body', 'under', box(-H + 0.05, H - 0.05, 4.573, UND + 0.006, S['aft'] + 0.05, S['fore'] + M.JOIN_LAP, bevel=0.01))
    fl, rf = seams()
    put(stand, 'seams', 'body', 'seam', fl, both=True)
    put(stand, 'seams', 'body', 'seam', rf)
    st, band = stiffeners()
    put(stand, 'stiff', 'body', 'hull', st, both=True)                # frames in the skin's own colour: the page's rivets land on them
    put(stand, 'stiff', 'body', 'band', band, both=True)
    put(stand, 'ports', 'body', 'dark', kit.join(*[porthole_frame(z) for z in M.PORTHOLES['z']]), both=True)
    put(stand, 'ports', 'body', 'lit_port', kit.join(*[pane(z) for z in M.PORTHOLES['z']]), both=True)
    shell, welds, filler = tank()
    put(stand, 'tank', 'body', 'plate', shell, both=True)
    put(stand, 'tank', 'body', 'seam', welds, both=True)
    put(stand, 'tank', 'body', 'steel', filler, both=True)
    sd, sp = saddles()
    put(stand, 'tank', 'body', 'dark', sd, both=True)
    put(stand, 'tank', 'body', 'steel', sp, both=True)
    pipe, clamps = plumbing()
    put(stand, 'tank', 'body', 'steel', pipe, both=True)
    put(stand, 'tank', 'body', 'dark', clamps, both=True)
    hl = hatches_louvres()
    paints = {'doubler': 'hull', 'plate': 'plate', 'hardware': 'steel', 'back': 'dark'}
    for k, v in hl.items():
        put(stand, 'hatches', 'body', paints[k], v, both=True)
    plate, kerbs, rails = walkway()
    put(stand, 'roof', 'body', 'tread', plate)
    put(stand, 'roof', 'body', 'steel', kit.join(kerbs, rails))
    for side in (1, -1):
        fr, sl, ft = radiator(side)
        put(stand, 'roof', 'body', 'plate', fr)
        put(stand, 'roof', 'body', 'dark', kit.join(sl, ft))
    ring, lid, latches = berthing()
    put(stand, 'roof', 'body', 'steel', ring)
    put(stand, 'roof', 'body', 'plate', lid)
    put(stand, 'roof', 'body', 'dark', latches)
    put(stand, 'roof', 'body', 'steel', aerial())
    ped, base, yoke, bowl, feed = dish()
    put(stand, 'roof', 'body', 'plate', kit.join(ped, base, yoke))
    put(stand, 'roof', 'body', 'white', bowl)
    put(stand, 'roof', 'body', 'steel', feed)
    put(stand, 'roof', 'body', 'dark', cyl(0.13, 0.14, (M.BEACON[0], 7.33, M.BEACON[2]), seg=12))
    hb, lamps, lenses, blocks, bells = aft_face()
    for k, v in hb.items():
        put(stand, 'aft', 'body', {'frame': 'dark', 'door': 'plate', 'hardware': 'steel'}[k], v)
    put(stand, 'aft', 'body', 'dark', kit.join(lamps, blocks))
    put(stand, 'aft', 'body', 'lamp_work', lenses)
    put(stand, 'aft', 'body', 'steel', bells)
    carry(stand)
    print('SPINE SHARES', dict(COUNT), 'total', sum(COUNT.values()))
    print('SPINE DETAIL', dict(DETAIL))
