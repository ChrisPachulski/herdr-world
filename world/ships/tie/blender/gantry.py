"""The TIE fighter's ground equipment, which stays on the berth when the ship flies: the boarding
gantry on the starboard after quarter (node 'gantry'), the two wing cradles (node 'cradles') and
the housing's door leaf (node 'door'). No frame shows a TIE/ln landed or boarded: this is the
owner's own boarding design, dressed as Imperial hangar structure (grey panelled plate on a steel
frame, columns of recessed white light bars, round red lamps).

Frame: ship coordinates, metres, deck y = 0, +z the nose, +x port; every walkable surface and
opening is the one measures.py fixes (STAIR, PLATFORM, PARAPET, PIERS, BRACES, SILL, HOUSING,
DOOR, CRADLE, RED_LAMPS).

Built: the stair (27 folded treads with a nosing and a back flange, flanged channel stringers on
cleats, a light strip in each stringer's channel, handrails and knee rails on posts with bolted
base plates, newels at the foot, the first treads on their own brackets); the platform (deck
plate, edge beam, a yellow threshold strip, framed parapets with cap rails, red lamps on the
after corners); two panelled piers on plinths with corner posts, light-bar columns, a vent, an
access hatch, a junction box and a conduit up into the housing; the braces; the sill box with
the door's slot carved down into it; the housing as one carved solid shell with panels, frame
bands, a light strip under each roofline and a yellow foot strip; the door leaf; the cradles
(padded channel, clamps, four jacking feet each, chocks, a tow eye, yellow deck edges).
Third round: structure in dark station steel ('steel', FRAME below), never the ship's pale paint;
stringer webs in darker 'deckplate', recessed between 4 cm flanges, with stiffener plates across the
channel and a white light strip on a dark bezel down each outer web; light bars 3 cm x 0.45 m in
threes, rows unstaggered, in a dark recess with a proud steel bezel; red corner lamps 8 cm in
radius with 16-sided bezels; a red light line along each cradle rail; cradle struts 8 cm square.
Second round: a bright nosing on every tread; heavier stringer flanges, a bolted head cleat and gusset where each
stringer lands; post base plates (bolt heads under 4 cm across left out for the budget); two I-beams and four
cross-joists under the platform; pier base plates with anchor bolts, a bolted splice band at
y 3.84 to 3.96 and one diagonal between the piers above 3.1 m; on each wing two upright padded
clamp jaws a side, to y 0.54, each braced to a bolted base plate 0.62 m out.

For the page:
- the housing's cavity floor is at DECK - 0.07 (not DECK), so the arm's floor (underside
  DECK - 0.06) slides in it with 1 cm to spare; the cavity is x +-0.55, DECK - 0.07 to
  DECK + 2.20, z -3.90 to the open end at -1.70 (cut on through -1.60).
- free flat faces for markings: the housing's after face above the door frame (middle
  (0, DECK + 2.23, -4.00), 0.9 x 0.18, facing -z); each housing side's after bay upper panel
  (middle (+-0.712, DECK + 1.52, -3.47), 0.80 x 0.92, facing +-x); the port pier's outboard
  face above its hatch (middle (0.805, 4.35, -4.82), 0.5 x 0.9, facing +x).
- the red lamps' lenses are centred on M.RED_LAMPS, facing -z.
- the door leaf sits in the slot z -3.99 to -3.91, built shut; the sill's slot (x +-0.51,
  z -3.99 to -3.91) runs down to DECK - 2.18, deep enough for its 2.1 m drop.
"""
import math

import bmesh

import kit
import shipkit
import measures as M

DECK = M.DECK
ZC = (M.STAIR['z0'] + M.STAIR['z1']) / 2          # the stair's middle line, -4.95
HALF = (M.STAIR['z1'] - M.STAIR['z0']) / 2        # half the clear width between the stringers, 0.5
FOOT, HEAD = M.STAIR['foot'], M.STAIR['head']
RISE, TREAD = M.STAIR_RISE, M.STAIR_TREAD
SLOPE = RISE / TREAD                              # the tread line's rise per metre of run
SKIRT = M.STAIR['skirt']
X0 = FOOT + M.STRINGER                            # where the stringers start
PX = M.PLATFORM['x']
PZ0, PZ1 = M.PLATFORM['z0'], M.PLATFORM['z1']
HZ0, HZ1 = M.HOUSING['z0'], M.HOUSING['z1']
OW, OH = M.HOUSING['outer']
IW = M.HOUSING['inner'][0]
HB = DECK - (OH - M.HOUSING['inner'][1]) / 2      # the housing's underside, DECK - 0.15
HT = HB + OH                                      # its roof, DECK + 2.35
CAV = DECK - 0.07                                 # the cavity's floor: the arm's floor slides 1 cm over it
DZ = M.DOOR['z']                                  # the doorway's plane, -4.00
FRAME = 'steel'                                   # dark station steel (stringers, piers' frames, beams, rails): ground equipment, never the ship's pale paint


def rail(x, h):
    """Height of the rail that stands h over the tread line at the newel and h over the deck at the head."""
    nx = FOOT + 0.045
    return h + (x - nx) * (DECK / (HEAD + 0.02 - nx))


def line(x):
    """Height of the tread line (the treads' leading edges) at x."""
    return (x - FOOT) * SLOPE


class Pile:
    """Pieces gathered per (node, paint) and handed to the stand joined, one object each."""

    def __init__(self):
        self.parts = {}

    def put(self, node, paint, bm):
        self.parts.setdefault((node, paint), []).append(bm)

    def flush(self, stand):
        for (node, paint), bms in self.parts.items():
            stand.add(node, paint, kit.join(*bms))


def span(x0, x1, y0, y1, z0, z1, bevel=0.0):
    """A box between two corners; bevels under 12 mm are left off (the budget)."""
    bevel = bevel if bevel >= 0.012 else 0.0
    return kit.box(x1 - x0, y1 - y0, z1 - z0, at=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), bevel=bevel)


def hexbolt(at, r=0.012, h=0.012, axis='+x', sides=6):
    """A six-sided bolt head, about 20 triangles, its foot sunk 3 mm at at, pointing along axis.
    Heads under r 20 mm are left out (an empty mesh): unseen from the deck, they cost the budget."""
    if r < 0.02:
        return bmesh.new()
    pts = [(r * math.cos(2 * math.pi / sides * k), r * math.sin(2 * math.pi / sides * k)) for k in range(sides)]
    bm = kit.extrude(pts, h + 0.003, bevel=0.0, plane='xz')
    kit.move(bm, 0, (h + 0.003) / 2 - 0.003, 0)
    shipkit.aim(bm, axis)
    return kit.move(bm, *at)


def plates(axis, sign, at, u, v, cuts, proud=0.012, sink=0.006, gap=0.015, holes=(), bevel=0.0):
    """Panel plates on a flat face: the face is the plane axis = at, facing sign; u and v the
    ranges along the other two axes (in x, y, z order); cuts the seam positions along each; holes
    (u0, u1, v0, v1) left bare. Returns one bmesh."""
    others = [a for a in 'xyz' if a != axis]
    us, vs = [u[0]] + list(cuts[0]) + [u[1]], [v[0]] + list(cuts[1]) + [v[1]]
    out = []
    for i in range(len(us) - 1):
        for j in range(len(vs) - 1):
            a0, a1 = us[i] + (gap / 2 if i else 0), us[i + 1] - (gap / 2 if i < len(us) - 2 else 0)
            b0, b1 = vs[j] + (gap / 2 if j else 0), vs[j + 1] - (gap / 2 if j < len(vs) - 2 else 0)
            if any(h[0] <= (a0 + a1) / 2 <= h[1] and h[2] <= (b0 + b1) / 2 <= h[3] for h in holes):
                continue
            n0, n1 = (at - sink, at + proud) if sign > 0 else (at - proud, at + sink)
            r = {axis: (n0, n1), others[0]: (a0, a1), others[1]: (b0, b1)}
            out.append(span(*r['x'], *r['y'], *r['z'], bevel=bevel))
    return kit.join(*out) if out else None


def light_column(axis, sign, at, across, y0, y1, cols=3, bar=(0.03, 0.45), pitch=0.065):
    """Frame 31's light bars: a dark recess on a face (the plane axis = at, facing sign, across the
    range on its other horizontal axis, y0 to y1 up it) ringed by a proud steel bezel, with slim
    tall white bars in it, in threes, rows unstaggered. Gives (dark, lit, bezel) bmeshes."""
    other = 'z' if axis == 'x' else 'x'
    n = lambda a, b: (at + a, at + b) if sign > 0 else (at - b, at - a)
    r = {axis: n(-0.006, 0.004), other: across, 'y': (y0, y1)}
    dark = span(*r['x'], *r['y'], *r['z'])
    b = 0.025                                     # the bezel's width
    rims = []
    for u0, u1, v0, v1 in ((across[0] - b, across[0], y0 - b, y1 + b), (across[1], across[1] + b, y0 - b, y1 + b),
                           (across[0], across[1], y0 - b, y0), (across[0], across[1], y1, y1 + b)):
        q = {axis: n(-0.004, 0.022), other: (u0, u1), 'y': (v0, v1)}
        rims.append(span(*q['x'], *q['y'], *q['z']))
    lit = []
    bw, bh = bar
    rows = max(1, int((y1 - y0 - 0.03) // (bh + 0.03)))
    gap = (y1 - y0 - rows * bh) / (rows + 1)
    mid = (across[0] + across[1]) / 2
    for i in range(cols):
        cu = mid + (i - (cols - 1) / 2) * pitch
        for j in range(rows):
            cv = y0 + gap + bh / 2 + j * (bh + gap)
            q = {axis: n(0.0, 0.010), other: (cu - bw / 2, cu + bw / 2), 'y': (cv - bh / 2, cv + bh / 2)}
            lit.append(span(*q['x'], *q['y'], *q['z']))
    return dark, kit.join(*lit), kit.join(*rims)


def stair(p):
    # Treads: one folded plate section (a nosing down the front, the top
    # flat at the tread's height), looped 27 times; the bare treads at the foot get a grip nosing.
    T = TREAD
    top = [(0.0, 0.0), (T, 0.0)]
    under = [(T, -0.026), (0.022, -0.026), (0.022, -0.07), (0.0, -0.07)]
    section = top + under
    width = 2 * HALF + 0.01                       # 5 mm into each stringer's web
    for i in range(1, M.STAIR['risers']):
        x0, y0 = FOOT + i * T, i * RISE
        t = kit.extrude(section, width, bevel=0.0, plane='xy')
        p.put('gantry', 'deckplate', kit.move(t, x0, y0, ZC))
        nose = 'warn' if i <= 3 else 'metal'      # a bright nosing on every tread, yellow grip on the bare ones at the foot
        p.put('gantry', nose, span(x0 - 0.006, x0 + 0.04, y0 - 0.058, y0 + 0.003, ZC - HALF + 0.02, ZC + HALF - 0.02, bevel=0.0))
        for s in (-1, 1):
            zi = ZC + s * HALF
            if x0 <= X0 + 0.02:                   # the bare treads stand on their own brackets; the rest sit in the stringers' webs
                bx = x0 + T / 2
                p.put('gantry', 'steel', shipkit.beam((bx, 0.0, zi - s * 0.04), (bx, y0 - 0.02, zi - s * 0.04), 0.02, bevel=0.0, square=True))
                p.put('gantry', 'steel', span(bx - 0.06, bx + 0.06, 0.0, 0.012, zi - s * 0.04 - 0.05, zi - s * 0.04 + 0.05))
                p.put('gantry', 'steel', span(x0 + 0.04, x0 + T - 0.04, y0 - 0.07, y0 - 0.024, *sorted((zi - s * 0.01, zi - s * 0.06))))

    # Stringers: channels, the web on the stair's side and flanges top and bottom turned outward.
    yt0, yt1 = line(X0) + 0.12, DECK + 0.12
    yb0, yb1 = line(X0) - SKIRT, DECK - SKIRT
    for s in (-1, 1):
        zi = ZC + s * HALF
        web = kit.extrude([(X0, yb0 + 0.01), (HEAD, yb1 + 0.01), (HEAD, yt1 - 0.01), (X0, yt0 - 0.01)], 0.014, bevel=0.0, plane='xy')
        p.put('gantry', 'deckplate', kit.move(web, 0, 0, zi + s * 0.008))   # the web, darker and recessed between the flanges
        for ya, yb in ((yt0, yt1), (yb0, yb1)):
            fl = kit.extrude([(X0, ya - 0.04), (HEAD, yb - 0.04), (HEAD, yb), (X0, ya)] if ya == yt0 else [(X0, ya), (HEAD, yb), (HEAD, yb + 0.04), (X0, ya + 0.04)], 0.076, bevel=0.006, plane='xy')
            p.put('gantry', FRAME, kit.move(fl, 0, 0, zi + s * 0.038))
        for k in range(1, 9):                         # stiffener plates across the channel, under the light strip
            sx = X0 + k * (HEAD - X0) / 9
            st = kit.extrude([(sx - 0.007, line(sx - 0.007) - SKIRT + 0.04), (sx + 0.007, line(sx + 0.007) - SKIRT + 0.04),
                              (sx + 0.007, line(sx) + 0.005), (sx - 0.007, line(sx) + 0.005)], 0.058, bevel=0.0, plane='xy')
            p.put('gantry', FRAME, kit.move(st, 0, 0, zi + s * 0.044))
        sb = kit.extrude([(X0 + 0.05, line(X0 + 0.05) + 0.012), (HEAD - 0.02, line(HEAD - 0.02) + 0.012),
                          (HEAD - 0.02, line(HEAD - 0.02) + 0.076), (X0 + 0.05, line(X0 + 0.05) + 0.076)], 0.012, bevel=0.0, plane='xy')
        p.put('gantry', 'dark', kit.move(sb, 0, 0, zi + s * 0.019))         # the strip's bezel on the web's outer face
        cap = kit.extrude([(X0, yt0 - 0.004), (X0, yb0 + 0.004), (X0 + 0.012, yb0 + 0.004), (X0 + 0.012, yt0 - 0.004)], 0.072, bevel=0.0, plane='xy')
        p.put('gantry', FRAME, kit.move(cap, 0, 0, zi + s * 0.036))
        strip = kit.extrude([(X0 + 0.06, line(X0 + 0.06) + 0.022), (HEAD - 0.03, line(HEAD - 0.03) + 0.022),
                             (HEAD - 0.03, line(HEAD - 0.03) + 0.066), (X0 + 0.06, line(X0 + 0.06) + 0.066)], 0.014, bevel=0.0, plane='xy')
        p.put('gantry', 'lit_strip', kit.move(strip, 0, 0, zi + s * 0.027))    # the white line down the stringer, 2 cm proud of the web
        # the stringer's foot: a short post on a bolted plate under its lower end
        fx = X0 + 0.06
        p.put('gantry', 'steel', shipkit.beam((fx, 0.0, zi + s * 0.036), (fx, line(fx) - SKIRT + 0.02, zi + s * 0.036), 0.035, bevel=0.0, square=True))
        p.put('gantry', 'steel', span(fx - 0.08, fx + 0.08, 0.0, 0.016, zi + s * 0.036 - 0.07, zi + s * 0.036 + 0.07, bevel=0.004))
        for bx in (fx - 0.055, fx + 0.055):
            p.put('gantry', 'metal', hexbolt((bx, 0.016, zi + s * 0.036), r=0.011, axis='+y'))

        # Handrail and knee rail on posts standing on the top flange, a newel at the foot.
        zr = zi + s * 0.036
        posts = [X0 + 0.25 + k * (HEAD - 0.15 - X0 - 0.25) / 3 for k in range(4)]
        for x in posts:
            y0 = line(x) + 0.12
            p.put('gantry', FRAME, shipkit.beam((x, y0 - 0.01, zr), (x, rail(x, 1.0) + 0.02, zr), 0.022, bevel=0.0, square=True))
            plate = kit.box(0.17, 0.016, 0.09, bevel=0.0)
            kit.turn(plate, 'z', math.degrees(math.atan(SLOPE)))
            p.put('gantry', FRAME, kit.move(plate, x, y0 + 0.004, zr))
            for bx in (-0.06, 0.06):
                p.put('gantry', 'metal', hexbolt((x + bx, y0 + 0.008 + bx * SLOPE, zr), r=0.01, h=0.008, axis='+y'))
        nx = FOOT + 0.045
        p.put('gantry', 'steel', shipkit.beam((nx, 0.0, zr), (nx, 1.08, zr), 0.034, bevel=0.0, square=True))
        p.put('gantry', 'steel', span(nx - 0.04, nx + 0.06, 1.06, 1.10, zr - 0.05, zr + 0.05))
        p.put('gantry', 'steel', span(nx - 0.085, nx + 0.10, 0.0, 0.015, zr - 0.07, zr + 0.07))
        for bz in (-0.045, 0.045):
            p.put('gantry', 'metal', hexbolt((nx + 0.07, 0.015, zr + bz), r=0.011, axis='+y'))
        p.put('gantry', FRAME, shipkit.beam((nx, 1.0, zr), (HEAD + 0.02, DECK + 1.0, zr), 0.024, segments=6))
        p.put('gantry', FRAME, shipkit.beam((nx, 0.52, zr), (HEAD + 0.02, DECK + 0.52, zr), 0.016, segments=6))
        # the stringer's head: a bolted cleat on the platform's edge beam and a gusset under the bottom flange
        p.put('gantry', FRAME, span(HEAD - 0.035, HEAD - 0.015, DECK - 0.88, DECK - 0.12, zr - 0.09, zr + 0.09))
        for by in (DECK - 0.75, DECK - 0.25):
            for bz in (-0.06, 0.06):
                p.put('gantry', 'metal', hexbolt((HEAD - 0.035, by, zr + bz), r=0.011, h=0.008, axis='-x'))
        yb = lambda x: line(x) - SKIRT
        gus = kit.extrude([(HEAD - 0.02, yb(HEAD) + 0.01), (HEAD - 0.40, yb(HEAD - 0.40) + 0.01), (HEAD - 0.02, DECK - 0.85)], 0.014, bevel=0.0, plane='xy')
        p.put('gantry', FRAME, kit.move(gus, 0, 0, zi + s * 0.045))


def platform(p):
    p.put('gantry', 'deckplate', span(-PX, PX, DECK - 0.14, DECK, PZ0, DZ + 0.005, bevel=0.006))
    # the edge beam: a channel round the slab's after, port and starboard edges
    p.put('gantry', FRAME, span(-PX - 0.02, PX + 0.02, DECK - 0.22, DECK - 0.03, PZ0 - 0.05, PZ0 + 0.06))
    for s in (-1, 1):
        p.put('gantry', FRAME, span(*sorted((s * (PX + 0.02), s * (PX - 0.06))), DECK - 0.22, DECK - 0.03, PZ0 + 0.03, DZ - 0.01))
    p.put('gantry', 'warn', span(-0.5, 0.5, DECK - 0.01, DECK + 0.004, DZ - 0.12, DZ - 0.005, bevel=0.002))
    # under the deck plate: two longitudinal I-beams between the piers and cross-joists between them
    for bx in (-0.42, 0.42):
        p.put('gantry', FRAME, span(bx - 0.012, bx + 0.012, DECK - 0.38, DECK - 0.13, PZ0 + 0.04, DZ - 0.02))
        p.put('gantry', FRAME, span(bx - 0.065, bx + 0.065, DECK - 0.40, DECK - 0.375, PZ0 + 0.04, DZ - 0.02))
    for jz in (-5.35, -4.95, -4.55, -4.22):
        p.put('gantry', FRAME, span(-0.60, 0.60, DECK - 0.27, DECK - 0.13, jz - 0.025, jz + 0.025))
        p.put('gantry', FRAME, span(-0.60, 0.60, DECK - 0.29, DECK - 0.265, jz - 0.05, jz + 0.05))
    # the parapets: kick plate, a recessed panel between battens, cap rail, posts at the ends
    runs = [('z', PZ0 + 0.02, (-PX, PX)), ('x', PX - 0.02, (PZ0, DZ)), ('x', -PX + 0.02, (PZ0, M.STAIR['z0'] - 0.08)),
            ('x', -PX + 0.02, (M.STAIR['z1'] + 0.08, DZ))]
    for axis, c, (a, b) in runs:
        def piece(a0, a1, y0, y1, t, paint, bevel=0.004):
            box = span(c - t / 2, c + t / 2, y0, y1, a0, a1, bevel) if axis == 'x' else span(a0, a1, y0, y1, c - t / 2, c + t / 2, bevel)
            p.put('gantry', paint, box)
        piece(a, b, DECK - 0.01, DECK + 0.12, 0.05, 'steel', 0.0)
        piece(a, b, DECK + 0.10, DECK + 0.92, 0.026, 'tube', 0.0)
        piece(a - 0.01, b + 0.01, DECK + 0.90, DECK + 1.0, 0.07, FRAME, 0.008)
        n = max(1, round((b - a) / 0.55))
        for k in range(n + 1):
            u = a + (b - a) * k / n
            piece(u - 0.03, u + 0.03, DECK - 0.01, DECK + 0.91, 0.056, FRAME, 0.0)
    for x, y, z in M.RED_LAMPS:
        p.put('gantry', 'steel', kit.cylinder(0.10, 0.05, at=(x, y, z + 0.035), axis='z', segments=16, bevel=0.008))   # the bezel, its foot sunk into the cap rail
        p.put('gantry', 'lamp_red', kit.cylinder(0.08, 0.04, at=(x, y, z + 0.0), axis='z', segments=16, bevel=0.008))   # the lens, 2 cm proud of the bezel


def piers(p):
    top = DECK - 0.14
    for k, pier in enumerate(M.PIERS):
        (cx, cz), (hx, hz) = pier['at'], pier['half']
        s = 1 if cx > 0 else -1
        x0, x1, z0, z1 = cx - hx, cx + hx, cz - hz, cz + hz
        p.put('gantry', FRAME, span(x0 - 0.02, x1 + 0.02, 0.0, 0.22, z0 - 0.02, z1 + 0.02, bevel=0.012))
        p.put('gantry', FRAME, span(x0 - 0.095, x1 + 0.095, 0.0, 0.03, z0 - 0.095, z1 + 0.095, bevel=0.004))
        p.put('gantry', 'warn', span(x0 - 0.10, x1 + 0.10, 0.0, 0.012, z0 - 0.10, z1 + 0.10, bevel=0.0))
        for ax in (x0 - 0.065, x1 + 0.065):                # anchor bolts with washers round the base plate
            for az in (z0 - 0.065, z1 + 0.065):
                p.put('gantry', 'metal', hexbolt((ax, 0.03, az), r=0.016, h=0.018, axis='+y'))
        # the splice: a bolted flange band round the pier at its joint
        sy0, sy1 = 3.84, 3.96
        p.put('gantry', FRAME, span(x0 - 0.045, x1 + 0.045, sy0, sy1, z0 - 0.045, z1 + 0.045, bevel=0.006))
        for bz in [z0 + k * (z1 - z0) / 4 for k in range(1, 4)]:
            p.put('gantry', 'metal', hexbolt((x1 + 0.045 if s > 0 else x0 - 0.045, (sy0 + sy1) / 2, bz), r=0.012, h=0.01, axis='+x' if s > 0 else '-x'))
        for bx in (cx - 0.05, cx + 0.05):
            p.put('gantry', 'metal', hexbolt((bx, (sy0 + sy1) / 2, z0 - 0.045), r=0.012, h=0.01, axis='-z'))
        p.put('gantry', 'tube', span(x0 + 0.02, x1 - 0.02, 0.20, top + 0.01, z0 + 0.02, z1 - 0.02, bevel=0.0))
        for cxp in (x0, x1):
            for czp in (z0, z1):
                p.put('gantry', FRAME, span(cxp - 0.03, cxp + 0.03, 0.21, top + 0.005, czp - 0.03, czp + 0.03))
        p.put('gantry', FRAME, span(x0 - 0.01, x1 + 0.01, top - 0.16, top + 0.005, z0 - 0.01, z1 + 0.01))
        rows = [1.2, 2.25, 3.3, 3.80, 4.0]
        out = x1 - 0.02 if s > 0 else x0 + 0.02     # the outboard face's core plane
        inn = x0 + 0.02 if s > 0 else x1 - 0.02
        holes = ()
        if s < 0:                                   # the stair side: a column of light bars and a vent
            holes = ((1.2, 3.3, cz - 0.25, cz + 0.25), (0.22, 1.2, cz - 0.25, cz + 0.25), (3.80, 4.0, z0 - 1, z1 + 1))
            d, l, bz = light_column('x', s, out, (cz - 0.16, cz + 0.16), 1.27, 3.23, cols=3)
            p.put('gantry', 'dark', d)
            p.put('gantry', 'lit_strip', l)
            p.put('gantry', 'steel', bz)
            vent = shipkit.place_all(shipkit.grille(0.42, 0.5, slats=4), (out - 0.004, 0.72, cz), (-1, 0, 0))
            p.put('gantry', 'steel', vent['frame'])
            p.put('gantry', 'metal', vent['slats'])
            p.put('gantry', 'dark', vent['back'])
        else:                                       # the far side: an access hatch, a junction box, the conduit
            holes = ((2.25, 3.3, cz - 0.25, cz + 0.25), (3.80, 4.0, z0 - 1, z1 + 1))
            h = shipkit.place_all(shipkit.hatch(0.5, 0.95, latches=2), (out + 0.004, 2.78, cz), (1, 0, 0))
            p.put('gantry', 'tube', h['door'])
            p.put('gantry', 'steel', h['frame'])
            p.put('gantry', 'metal', h['hardware'])
            jz = z1 - 0.2
            p.put('gantry', 'steel', span(out + 0.01, out + 0.13, 1.05, 1.40, jz - 0.12, jz + 0.12, bevel=0.01))
            for by in (1.08, 1.37):
                for bz in (jz - 0.09, jz + 0.09):
                    p.put('gantry', 'metal', hexbolt((out + 0.13, by, bz), r=0.008, h=0.006))
            cx2 = out + 0.065
            run = shipkit.pipe_run([(cx2, 1.40, jz), (cx2, 3.5, jz), (cx2, DECK - 0.45, jz), (cx2 - 0.01, DECK - 0.33, jz + 0.25),
                                    (0.80, DECK - 0.20, -3.6), (0.79, DECK + 0.05, -3.35)], 0.032, clamp_every=2.2, segments=6, steps=3)
            p.put('gantry', 'metal', run['pipe'])
            p.put('gantry', 'steel', run['clamps'])
            p.put('gantry', 'metal', shipkit.beam((cx2, 0.20, jz), (cx2, 1.06, jz), 0.024, segments=8))
            p.put('gantry', 'steel', span(0.70, 0.84, DECK + 0.0, DECK + 0.14, -3.43, -3.27, bevel=0.01))
        pl = plates('x', s, out, (0.24, top - 0.17), (z0 + 0.03, z1 - 0.03), (rows, [cz - 0.25, cz + 0.25]), holes=holes)
        if pl:
            p.put('gantry', 'tube', pl)
        # the after end: a column of light bars between two plates
        p.put('gantry', 'tube', plates('z', -1, z0 + 0.02, (x0 + 0.03, x1 - 0.03), (0.24, top - 0.17), ([], [0.9, 3.4, 3.80, 4.0]), holes=((x0, x1, 0.9, 3.4), (x0, x1, 3.80, 4.0))))
        d, l, bz = light_column('z', -1, z0 + 0.02, (cx - 0.055, cx + 0.055), 0.97, 3.33, cols=3, pitch=0.038)
        p.put('gantry', 'dark', d)
        p.put('gantry', 'lit_strip', l)
        p.put('gantry', 'steel', bz)


def pier_brace(p):
    """One diagonal between the piers' inner faces at their after ends, kept over 3 m so the way between stays open."""
    zb = M.PIERS[0]['at'][1] - M.PIERS[0]['half'][1] + 0.08
    xi = M.PIERS[1]['at'][0] - M.PIERS[1]['half'][0] - 0.03
    a, b = (-xi + 0.03, 3.15, zb), (xi - 0.03, DECK - 0.55, zb)
    p.put('gantry', FRAME, shipkit.beam(a, b, 0.035, square=True))
    for (x, y, z), sx in ((a, -1), (b, 1)):                # gusset plates bolted to each pier's inner face
        p.put('gantry', FRAME, span(*sorted((sx * (xi - 0.016), sx * (xi + 0.006))), y - 0.16, y + 0.16, z - 0.07, z + 0.07))
        for by in (y - 0.11, y + 0.11):
            p.put('gantry', 'metal', hexbolt((sx * (xi - 0.016), by, z), r=0.011, h=0.008, axis='+x' if sx < 0 else '-x'))


def braces_and_sill(p):
    (fy, fz), hz = M.BRACES['foot'], M.BRACES['head']
    (sw, sh, sd), (sx, sy, sz) = M.SILL['size'], M.SILL['at']
    for s in (-1, 1):
        x = s * M.BRACES['x']
        t = (sz + sd / 2 - 0.02 - fz) / (hz - fz)
        a = (x, fy + (HB - fy) * t, fz + (hz - fz) * t)
        p.put('gantry', 'steel', shipkit.beam(a, (x, HB + 0.01, hz), 0.04, square=True))
        p.put('gantry', 'steel', span(x - 0.06, x + 0.06, HB - 0.03, HB + 0.005, hz - 0.14, hz + 0.14, bevel=0.005))
        for bz in (hz - 0.1, hz + 0.1):
            p.put('gantry', 'metal', hexbolt((x, HB - 0.03, bz), r=0.01, h=0.008, axis='-y'))
    sill = span(sx - sw / 2, sx + sw / 2, sy - sh / 2, sy + sh / 2, sz - sd / 2, sz + sd / 2, bevel=0.01)
    sill = kit.carve(sill, span(-0.51, 0.51, sy - sh / 2 + 0.1, DECK + 0.2, DZ + 0.01, DZ + 0.09))
    p.put('gantry', 'steel', sill)
    for y in (sy - 0.6, sy + 0.25):
        p.put('gantry', 'tube', span(sx - sw / 2 - 0.012, sx + sw / 2 + 0.012, y - 0.04, y + 0.04, sz - sd / 2 - 0.012, sz + sd / 2 + 0.012))


def housing(p):
    shell = span(-OW / 2, OW / 2, HB, HT, HZ0, HZ1, bevel=0.012)
    shell = kit.carve(shell, span(-IW / 2, IW / 2, CAV, DECK + 2.20, DZ + 0.10, HZ1 + 0.10))
    w, h = M.DOOR['wide'], M.DOOR['high']
    shell = kit.carve(shell, span(-w / 2, w / 2, HB - 0.2, DECK + h, DZ - 0.1, DZ + 0.15))
    shell = kit.carve(shell, span(-w / 2 - 0.04, w / 2 + 0.04, HB - 0.2, DECK + h + 0.04, DZ + 0.01, DZ + 0.09))
    p.put('gantry', 'tube', shell)
    # frame bands round the outside about every metre, the last at the open mouth
    for z in (DZ + 0.04, -3.0, -2.0, HZ1 - 0.035):
        ring = span(-OW / 2 - 0.03, OW / 2 + 0.03, HB - 0.03, HT + 0.03, z - 0.04, z + 0.04)
        ring = kit.carve(ring, span(-OW / 2 + 0.01, OW / 2 - 0.01, HB + 0.01, HT - 0.01, z - 0.1, z + 0.1))
        if z == DZ + 0.04:
            ring = kit.carve(ring, span(-w / 2, w / 2, HB - 0.2, DECK + h, z - 0.1, z + 0.1))
        p.put('gantry', 'steel', ring)
    bays = [(DZ + 0.08, -3.04), (-2.96, -2.04), (-1.96, HZ1 - 0.075)]
    for s in (-1, 1):
        face = s * OW / 2
        for z0, z1 in bays:
            p.put('gantry', 'tube', plates('x', s, face, (HB + 0.07, DECK + 2.04), (z0, z1), ([DECK + 0.98], [])))
            p.put('gantry', 'tube', plates('x', s, face, (DECK + 2.16, HT - 0.02), (z0, z1), ([], [])))
            p.put('gantry', 'dark', span(*sorted((face - s * 0.004, face + s * 0.006)), DECK + 2.055, DECK + 2.145, z0, z1, bevel=0.0))
            p.put('gantry', 'lit_strip', span(*sorted((face - s * 0.004, face + s * 0.010)), DECK + 2.085, DECK + 2.115, z0 + 0.04, z1 - 0.04))
        p.put('gantry', 'warn', span(*sorted((face - s * 0.006, face + s * 0.018)), HB - 0.005, HB + 0.06, DZ + 0.08, HZ1 - 0.075))
    for z0, z1 in bays:
        p.put('gantry', 'tube', plates('y', 1, HT, (-OW / 2 + 0.02, OW / 2 - 0.02), (z0, z1), ([0.0], []), ))
    # the door's surround on the after face
    for s in (-1, 1):
        p.put('gantry', 'steel', span(*sorted((s * (w / 2 + 0.005), s * (w / 2 + 0.07))), DECK - 0.005, DECK + h + 0.07, DZ - 0.01, DZ + 0.005))
    p.put('gantry', 'steel', span(-w / 2 - 0.07, w / 2 + 0.07, DECK + h + 0.005, DECK + h + 0.07, DZ - 0.025, DZ + 0.005))
    p.put('gantry', 'warn', span(-w / 2 - 0.07, w / 2 + 0.07, DECK + h + 0.075, DECK + h + 0.11, DZ - 0.012, DZ + 0.005, bevel=0.002))


def door(p):
    w, h = M.DOOR['wide'], M.DOOR['high']
    zc = DZ + M.DOOR['slot'] / 2                   # -3.95
    p.put('door', 'tube', span(-w / 2 + 0.06, w / 2 - 0.06, DECK + 0.06, DECK + h - 0.06, zc - 0.02, zc + 0.02))
    frame = span(-w / 2, w / 2, DECK, DECK + h, zc - 0.03, zc + 0.03, bevel=0.006)
    frame = kit.carve(frame, span(-w / 2 + 0.06, w / 2 - 0.06, DECK + 0.06, DECK + h - 0.06, zc - 0.1, zc + 0.1))
    p.put('door', 'steel', frame)
    for y in (0.5, 1.0, 1.5):
        p.put('door', 'steel', span(-0.3, 0.3, DECK + y - 0.035, DECK + y + 0.035, zc - 0.035, zc + 0.03, bevel=0.006))
    p.put('door', 'warn', span(-w / 2 + 0.06, w / 2 - 0.06, DECK + h - 0.17, DECK + h - 0.08, zc - 0.026, zc + 0.0, bevel=0.002))
    p.put('door', 'dark', span(0.33, 0.41, DECK + 0.88, DECK + 1.14, zc - 0.024, zc + 0.0, bevel=0.002))
    p.put('door', 'metal', span(0.355, 0.385, DECK + 0.91, DECK + 1.11, zc - 0.03, zc - 0.01, bevel=0.004))


def cradles(p):
    W, L = M.CRADLE['wide'], M.CRADLE['long']
    top = M.CRADLE['high']
    hw = W / 2
    for side in (-1, 1):
        cx = side * M.WX
        ch = kit.extrude([(-hw, 0.0), (hw, 0.0), (hw, top - 0.005), (hw - 0.03, top - 0.005), (hw - 0.03, 0.035),
                          (-hw + 0.03, 0.035), (-hw + 0.03, top - 0.005), (-hw, top - 0.005)], L, bevel=0.0, plane='xy')
        p.put('cradles', FRAME, kit.move(ch, cx, 0, 0))
        n = 4
        seg = (L - 0.3) / n
        for k in range(n):
            z0 = -L / 2 + 0.15 + k * seg
            p.put('cradles', 'rubber', span(cx - 0.08, cx + 0.08, 0.03, top, z0 + 0.02, z0 + seg - 0.02))
        for s in (-1, 1):
            p.put('cradles', 'warn', span(*sorted((cx + s * (hw - 0.005), cx + s * (hw + 0.015))), 0.0, 0.022, -L / 2, L / 2))
            for z in (0.0,):                                      # a stiffening rib at the middle of each channel side, under the red strip
                p.put('cradles', 'steel', span(*sorted((cx + s * (hw - 0.005), cx + s * (hw + 0.03))), 0.024, 0.052, z - 0.012, z + 0.012))
            # the red light line along the rail under the wing's edge, in a dark bezel
            p.put('cradles', 'dark', span(*sorted((cx + s * (hw - 0.005), cx + s * (hw + 0.022))), 0.058, 0.102, -L / 2 + 0.5, L / 2 - 0.5))
            p.put('cradles', 'lamp_red', span(*sorted((cx + s * (hw + 0.010), cx + s * (hw + 0.030))), 0.068, 0.092, -L / 2 + 0.52, L / 2 - 0.52))
            for z in (-1.2, 1.2):                                 # clamps: an upright jaw each side of the rim, padded, braced to a bolted plate
                jx = cx + s * 0.097                               # the jaw's inner face; the rim's face is at 0.085
                p.put('cradles', FRAME, span(*sorted((jx, jx + s * 0.04)), 0.03, 0.54, z - 0.08, z + 0.08))
                p.put('cradles', 'rubber', span(*sorted((jx - s * 0.009, jx + s * 0.003)), 0.16, 0.50, z - 0.06, z + 0.06))
                p.put('cradles', 'metal', hexbolt((jx + s * 0.103, 0.42, z), r=0.022, h=0.02, axis='+x' if s > 0 else '-x'))
                px = cx + s * 0.62
                p.put('cradles', FRAME, shipkit.beam((jx + s * 0.03, 0.46, z), (px - s * 0.05, 0.03, z), 0.04, bevel=0.0, square=True))
                p.put('cradles', FRAME, span(px - 0.11, px + 0.11, 0.0, 0.025, z - 0.11, z + 0.11))
                for bx, bz in ((px + s * 0.075, z - 0.075), (px + s * 0.075, z + 0.075)):
                    p.put('cradles', 'metal', hexbolt((bx, 0.025, bz), r=0.013, h=0.012, axis='+y'))
            for z in (-L / 2 + 0.35, L / 2 - 0.35):               # jacking feet: a bracket on a pad
                fx = cx + s * (hw + 0.11)
                p.put('cradles', 'steel', span(*sorted((cx + s * (hw - 0.01), fx + s * 0.07)), 0.075, 0.105, z - 0.08, z + 0.08))
                p.put('cradles', 'steel', hexbolt((fx, 0.0, z), r=0.07, h=0.11, axis='+y', sides=6))
        for e in (-1, 1):                                          # chocks at the ends, a tow eye at the nose end
            ch = kit.extrude([(0.0, 0.0), (0.22, 0.0), (0.0, 0.13)], 0.30, bevel=0.008, plane='zy')
            if e < 0:
                kit.mirror(ch, 'z')
            p.put('cradles', 'warn', kit.move(ch, cx, 0, e * (L / 2 + 0.012)))
        eye = span(cx - 0.02, cx + 0.02, 0.02, 0.17, L / 2 - 0.08, L / 2 + 0.06, bevel=0.005)
        eye = kit.carve(eye, kit.cylinder(0.035, 0.2, at=(cx, 0.11, L / 2 + 0.005), axis='x', segments=12, bevel=0.0))
        p.put('cradles', 'metal', eye)


def build(stand):
    p = Pile()
    stair(p)
    platform(p)
    piers(p)
    pier_brace(p)
    braces_and_sill(p)
    housing(p)
    door(p)
    cradles(p)
    p.flush(stand)
