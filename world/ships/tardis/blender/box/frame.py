"""The police box's fixed carcass (part frame of the Blender box's hull.glb), all on node 'body'.

Builds the plinth in two plain low steps with worn 1 cm arrises and three knocked corners; the
four corner posts, square timber with a foot block and a raised strip on each outer face, running
plain up into the cornice and sitting in a shadow gap on the plinth; the door sills and the
lintels between the posts on all four faces, with painted-over screw heads; the four sign boxes,
each a rebated box whose lit strip sits behind a moulded frame; and the cornice, a band at its
foot and one plain fascia with a softened arris, swept round the four sides and mitred at the
corners. One face is built and turned 0, 90, 180 and 270 degrees about y.

Frame: ship metres, +y up, the deck at y = 0, the front doors toward +z, the box centred on
x = z = 0 (measures.py). Every number comes from measures.py; small reveals and profiles are
given here in metres.

For the page:
- The four sign strips, paint 'lit_sign': one quad per face, M.SIGN (1.92 x 0.28), middle at
  y = M.SIGN_AT[0] (4.38), in the plane M.SIGN_AT[1] (1.4024) out from the box's middle, facing
  out (+z on the front, then +x, -z, -x as the face turns). Nothing stands in front of them.
- The floor of the doorway: the top of the upper plinth step, flat at y = M.SILL_Y (0.24).
- The posts' inner faces stand flat and plumb at |x| = M.HINGE_X (1.04): the leaves hinge there.
- The leaves' slot between sill and lintel (y 0.20 to 4.06, 1.20 to 1.28 out) is left empty.
- The cornice's head is one closed flat face at y = M.CORNICE[2] (4.80), half 1.455 inside its
  5 mm rounded rim: part roof stands on it.
- M.HOLLOW is kept empty: no core, no floor above 0.24, no ceiling below 4.56.
"""
import math

import bmesh

import kit
import measures as M

def corners(ax, az, r, cs):
    """The outline of a rectangle of halves ax, az with corners rounded by r in cs steps (cs = 0
    a sharp mitre), anticlockwise from +x, +z."""
    pts = []
    for i, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        if cs == 0:
            pts.append((sx * ax, sz * az))
            continue
        cx, cz = sx * (ax - r), sz * (az - r)
        a0 = i * math.pi / 2
        for k in range(cs + 1):
            a = a0 + k * (math.pi / 2) / cs
            pts.append((cx + r * math.cos(a), cz + r * math.sin(a)))
    return pts


def sweep(ax, az, profile, r=0.0, cs=0, closed=False, plane='xz', at=(0.0, 0.0, 0.0)):
    """A moulding: profile [(o, w)] swept round a rectangle of halves ax, az, mitred at the
    corners (rounded by r when cs > 0). o is out from the rectangle, w along its normal (y for
    plane 'xz', z for plane 'xy'). An open profile is capped at both ends; closed makes a ring."""
    bm = bmesh.new()
    rings = []
    for o, w in profile:
        ring = []
        for u, v in corners(ax + o, az + o, r, cs):
            p = (u, w, v) if plane == 'xz' else (u, v, w)
            ring.append(bm.verts.new((p[0] + at[0], p[1] + at[1], p[2] + at[2])))
        rings.append(ring)
    n = len(rings[0])
    last = len(rings) if closed else len(rings) - 1
    for i in range(last):
        a, b = rings[i], rings[(i + 1) % len(rings)]
        for j in range(n):
            bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
    if not closed:
        bm.faces.new(rings[0])
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def quad(x0, x1, y0, y1, z):
    """One flat face facing +z."""
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in ((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z))]
    bm.faces.new(vs)
    return bm


def chip(bm, corner, top, half, depth):
    """A knocked corner: at the corner of signs corner (sx, sz), the head's ring pulled in toward
    the middle by depth and the rings under it pulled down, so a sloped facet cuts the arris."""
    sx, sz = corner
    for v in bm.verts:
        p = v.co
        if p.x * sx < half - 0.06 or p.z * sz < half - 0.06 or p.y < top - 0.02:
            continue
        w = max(0.0, min(1.0, (p.y - (top - 0.012)) / 0.012))                                     # 1 at the head, 0 below the arris
        reach = 1.0 - max(abs(abs(p.x) - half), abs(abs(p.z) - half)) / 0.06                       # fades along the faces from the corner
        d = depth * max(0.0, reach)
        p.x -= sx * d * w
        p.z -= sz * d * w
        p.y -= d * 1.2 * (1.0 - w)
    return bm


# The plinth (02, 04, 11): two worn steps, the lower wider, the top of the upper the doorway's floor.
LOW = [(0.0, 0.0), (0.0, M.PLINTH_Y1 - 0.01), (-0.003, M.PLINTH_Y1 - 0.003), (-0.01, M.PLINTH_Y1)]  # o from HALF, y: a plain slab, a worn 1 cm arris
HIGH = [(0.0, 0.094), (0.0, M.SILL_Y - 0.01), (-0.003, M.SILL_Y - 0.003), (-0.01, M.SILL_Y)]          # o from PLINTH2_HALF, y: sunk 6 mm into the lower step


def plinth():
    """The two steps, their arrises rounded and chipped at the corners (frames 02, 04)."""
    low = sweep(M.HALF, M.HALF, LOW, r=0.02, cs=3)
    chip(low, (-1, 1), M.PLINTH_Y1, M.HALF, 0.04)                                              # front left, by the hatch's leaf
    chip(low, (1, -1), M.PLINTH_Y1, M.HALF, 0.035)                                             # back right
    high = sweep(M.PLINTH2_HALF, M.PLINTH2_HALF, HIGH, r=0.016, cs=3)
    chip(high, (1, 1), M.SILL_Y, M.PLINTH2_HALF, 0.035)                                        # front right
    return low, high


# A corner post (01, 03, 04): shaft and foot block over a shadow gap, running plain into the cornice.
HALF_POST = M.POST_W / 2                                                                                              # 0.16
FOOT_O = M.POST_FOOT[0] / 2 - HALF_POST                                                                               # the foot's step out from the shaft (0.02)
FOOT = [(FOOT_O, M.POST_FOOT[1] - 0.008), (FOOT_O, M.POST_FOOT[2] - 0.022), (FOOT_O - 0.004, M.POST_FOOT[2] - 0.01),
        (FOOT_O - 0.012, M.POST_FOOT[2] - 0.003), (0.0, M.POST_FOOT[2] + 0.004)]                                      # ovolo top into the shaft
GAP = 0.03                                                                                                            # the shadow gap's inset under the foot


def post():
    """The post at (+POST_AT, +POST_AT), in blue, with its seam-painted shadow gap."""
    c = M.POST_AT
    shaft = sweep(HALF_POST, HALF_POST, [(0.0, M.POST_FOOT[2] - 0.01), (0.0, M.POST_Y[1])], r=0.01, cs=2, at=(c, 0, c))
    foot = sweep(HALF_POST, HALF_POST, FOOT, r=0.012, cs=2, at=(c, 0, c))
    gap = kit.box(M.POST_W - GAP, M.POST_FOOT[1] - 0.004 - (M.SILL_Y - 0.03), M.POST_W - GAP,
                  at=(c, (M.POST_FOOT[1] - 0.004 + M.SILL_Y - 0.03) / 2, c), bevel=0.0)
    return kit.join(shaft, foot), gap


def strip(x):
    """The raised strip on the post's face toward +z, at x: stopped on the foot and under the cornice."""
    y0, y1 = M.POST_FOOT[2] - 0.004, M.POST_STRIP_Y[1]
    w, proud = M.POST_STRIP
    face = M.POST_AT + HALF_POST
    return kit.box(w, y1 - y0, proud + 0.004, at=(x, (y0 + y1) / 2, face + (proud - 0.004) / 2), bevel=0.005, segments=1)


def screws(x, face, ys, r=0.0085):
    """Countersunk screw heads standing a hair proud of a face toward +z."""
    out = []
    for y in ys:
        out.append(kit.cylinder(r, 0.006, at=(x, y, face + 0.0015), axis='z', segments=10, bevel=0.0015, r2=r * 0.8))
    return out


# The sill under the leaves and the lintel over them, between the posts (frames 02, 11).
SILL = [(1.285, M.DOOR_SILL[0]), (M.DOOR_SILL[2], M.DOOR_SILL[0]), (M.DOOR_SILL[2], 0.262), (M.DOOR_SILL[2] - 0.006, 0.274),
        (M.DOOR_SILL[2] - 0.018, M.DOOR_SILL[1]), (1.285, M.DOOR_SILL[1])]                                                    # (z, y): weathered top falling outward
LINTEL = [(1.282, M.LINTEL[0]), (M.LINTEL[2] - 0.006, M.LINTEL[0]), (M.LINTEL[2], M.LINTEL[0] + 0.008),
          (M.LINTEL[2], M.LINTEL[1]), (1.282, M.LINTEL[1])]


def sill_and_lintel():
    span = 2 * (M.HINGE_X + 0.006)
    return kit.join(kit.extrude(SILL, span, bevel=0.003, plane='zy'), kit.extrude(LINTEL, span, bevel=0.003, plane='zy'))


# The sign box (01, 05, 06): a box over the doors, a bead round its face, the strip behind a moulded frame.
BOX_W, BOX_Y0, BOX_Y1, BOX_BACK, BOX_FRONT = M.SIGN_BOX
SIGN_W, SIGN_H = M.SIGN
SIGN_Y, SIGN_Z = M.SIGN_AT
MW, MF = M.SIGN_MOULD
MOULD = [(0.0, BOX_FRONT - 0.004), (0.0, SIGN_Z + 0.007), (0.005, MF - 0.006), (0.012, MF), (MW - 0.012, MF),
         (MW - 0.005, MF - 0.005), (MW, MF - 0.013), (MW, BOX_FRONT - 0.004)]                                        # (o, z): rebate, ovolo, fillet
BEAD = [(0.0, BOX_FRONT - 0.004), (0.0, BOX_FRONT + 0.006), (0.006, BOX_FRONT + 0.011), (0.014, BOX_FRONT + 0.011),
        (0.02, BOX_FRONT + 0.005), (0.02, BOX_FRONT - 0.004)]                                                        # the bead round the face's rim


def sign_box():
    """The box, its bead and the strip's moulding in blue and edge; the lit strip itself."""
    mid = (BOX_Y0 + BOX_Y1) / 2
    box = kit.box(BOX_W + 0.02, BOX_Y1 - BOX_Y0, BOX_FRONT - BOX_BACK + 0.005,
                  at=(0, mid, (BOX_BACK - 0.005 + BOX_FRONT) / 2), bevel=0.008, segments=2)
    frame = sweep(SIGN_W / 2, SIGN_H / 2, MOULD, closed=True, plane='xy', at=(0, SIGN_Y, 0))
    bead = sweep(BOX_W / 2 - 0.035, (BOX_Y1 - BOX_Y0) / 2 - 0.03, BEAD, closed=True, plane='xy', at=(0, mid, 0))
    lit = quad(-SIGN_W / 2, SIGN_W / 2, SIGN_Y - SIGN_H / 2, SIGN_Y + SIGN_H / 2, SIGN_Z)
    return box, kit.join(frame, bead), lit


# The cornice (01, 04, 05): the band at its foot, then one plain square-edged fascia, its arrises softened.
C_HALF, C_Y0, C_Y1 = M.CORNICE
B_HALF, _, B_Y1 = M.CORNICE_BAND
CORNICE = [(1.0, C_Y0), (B_HALF - 0.005, C_Y0), (B_HALF, C_Y0 + 0.005), (B_HALF, B_Y1 - 0.005), (B_HALF - 0.005, B_Y1),
           (C_HALF, B_Y1), (C_HALF, C_Y1 - 0.005), (C_HALF - 0.005, C_Y1)]                                                   # (o, y): band, fascia, 5 mm arrises


def cornice():
    """Swept round all four sides at once, its corners mitred and lightly worn."""
    return sweep(0.0, 0.0, CORNICE, r=0.004, cs=1)


def face():
    """One face's pieces, toward +z: {paint: [bmesh]}."""
    shaft, gap = post()
    box, mouldings, lit = sign_box()
    c, foot_face = M.POST_AT, M.POST_AT + M.POST_FOOT[0] / 2
    fixings = []
    for x in (-c, c):
        fixings += screws(x - 0.07, foot_face, (0.3,)) + screws(x + 0.07, foot_face, (0.3,))
    for x in (-M.HINGE_X + 0.05, M.HINGE_X - 0.05):
        fixings += screws(x, M.DOOR_SILL[2], (0.256,), r=0.006)
    return {
        'blue': [shaft, box, sill_and_lintel()] + fixings,                                     # the screw heads painted over
        'edge': [strip(-c), strip(c), mouldings],
        'seam': [gap],
        'lit_sign': [lit],
    }


def build(stand):
    pieces = {}
    one = face()
    for k in range(4):
        for paint, bms in one.items():
            for bm in bms:
                turned = kit.turn(kit.copy(bm), 'y', 90.0 * k)
                pieces.setdefault(paint, []).append(turned)
    for bms in one.values():
        for bm in bms:
            bm.free()
    low, high = plinth()
    pieces['blue'] += [low, high, cornice()]
    for paint, bms in pieces.items():
        stand.add('body', paint, kit.join(*bms))
