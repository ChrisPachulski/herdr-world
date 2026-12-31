"""Boarding stair and the single swept runner in game metres (Y up, Z forward)."""
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

RISE = M.STAIR['rise']
SIDES = (1, -1)


###############
# Helpers
###############

def turned(profile, base, direction=(0.0, 1.0, 0.0), segments=16):
    """A lathe of (radius, y) points along direction, its y = 0 at base."""
    bm = kit.lathe(profile, segments)
    shipkit.along(bm, Vector(direction))
    return kit.move(bm, *base)


def rod(p0, p1, r, segments=8):
    """A plain round rod from p0 to p1, flat ended (fewer faces than shipkit.beam)."""
    a, b = Vector(p0), Vector(p1)
    length = (b - a).length
    return turned([(0, 0), (r, 0), (r, length), (0, length)], a, b - a, segments)


def prism(outline, x0, x1, bevel=0.0):
    """An outline of (z, y) points pushed out across x from x0 to x1."""
    return kit.extrude(outline, x1 - x0, bevel=bevel, plane='zy', at=((x0 + x1) / 2, 0.0, 0.0))


def plate(p, q, w, x0, x1):
    """A flat bar of width w in the zy plane from p to q (points (x, y, z)), across x from x0 to x1."""
    a, b = Vector((p[2], p[1])), Vector((q[2], q[1]))
    n = Vector(((b - a).y, -(b - a).x)).normalized() * (w / 2)
    return prism([tuple(a + n), tuple(b + n), tuple(b - n), tuple(a - n)], x0, x1)


def hexhead(at, out, r=0.022, h=0.016):
    """A hex bolt head standing h out of a face along out, its seat at at."""
    return turned([(0, 0), (r, 0), (r, h), (0, h)], at, out, 6)


def rail_y(z):
    """The handrail's centre over the stair at z."""
    y0 = M.stair_y(7.3) + 0.92
    return y0 + (7.3 - z) * (2.68 - y0) / (7.3 - 5.42)


def bend(corner, a, b, r, n=3):
    """n points rounding the corner between the leg from a and the leg toward b."""
    c = Vector(corner)
    p = c + (Vector(a) - c).normalized() * r
    q = c + (Vector(b) - c).normalized() * r
    return [p * (1 - t) ** 2 + c * 2 * t * (1 - t) + q * t * t for t in [(k + 1) / (n + 1) for k in range(n)]]


###############
# The stair
###############

def treads(stand):
    for i in range(1, M.STAIR['risers'] + 1):
        top = i * RISE
        zc = M.STAIR['foot'] - (i - 0.5) * M.STAIR['tread'] - 0.005
        zf, zb, t, rn = zc + 0.145, zc - 0.145, 0.06, 0.03
        nose = [(zf - rn + rn * math.cos(a), top - rn + rn * math.sin(a)) for a in (math.radians(d) for d in (-90, -45, 0, 45, 90))]
        grooves = []
        for gz in (zf - 0.085, zf - 0.165):  # two anti-slip grooves across the tread
            grooves += [(gz + 0.007, top), (gz + 0.005, top - 0.006), (gz - 0.005, top - 0.006), (gz - 0.007, top)]
        outline = [(zb, top - t)] + nose + grooves + [(zb + 0.008, top), (zb, top - 0.008)]
        stand.add('stair', 'gear_tread', prism(outline, -0.59, 0.59))
        stand.add('stair', 'gear_edge', kit.box(1.15, 0.016, 0.038, at=(0, top, zf - 0.043), bevel=0))


def stringers(stand):
    a, b = Vector((7.38, 0.16)), Vector((5.34, 1.64))
    d = (b - a).normalized()
    n = Vector((d.y, -d.x))  # up the stringer's face
    length = (b - a).length
    top = lambda t: a + n * 0.17 + d * t
    bot = lambda t: a - n * 0.17 + d * t
    t_b = (0.04 - bot(0).y) / d.y  # the heel, level on the foot plate
    t_t = (7.62 - top(0).x) / d.x  # the toe, plumb
    web = [bot(t_b), Vector((7.62, 0.04)), top(t_t), top(length), bot(length)]
    upper = [top(t_t + 0.004), top(length - 0.004), top(length - 0.004) - n * 0.025, top(t_t + 0.004) - n * 0.025]
    lower = [bot(t_b + 0.004) + n * 0.025, bot(length - 0.004) + n * 0.025, bot(length - 0.004), bot(t_b + 0.004)]
    for s in SIDES:
        lo, hi = sorted((0.55 * s, 0.60 * s))
        stand.add('stair', 'gear_green', prism([tuple(p) for p in web], lo, hi))
        flo, fhi = sorted((0.575 * s, 0.65 * s))
        for f in (upper, lower):
            stand.add('stair', 'gear_green', prism([tuple(p) for p in f], flo, fhi))
        stand.add('stair', 'gear_edge', kit.box(0.16, 0.06, 0.34, at=(0.60 * s, 0.03, 7.45), bevel=0.0))
    return top


def rails(stand, top_line):
    a, d = Vector((7.38, 0.16)), Vector((-2.04, 1.48)).normalized()
    n = Vector((d.y, -d.x))
    def flange_y(z):
        p = a + n * 0.17
        return p.y + (z - p.x) / d.x * d.y
    foot, head = 7.42, 5.36
    for s in SIDES:
        x = 0.615 * s
        c1 = Vector((x, rail_y(foot), foot))
        c2 = Vector((x, rail_y(head), head))
        e1 = c1 - Vector((0, 0.17, 0))
        e2 = c2 - Vector((0, 0.15, 0))
        pts = [e1] + bend(c1, e1, c2, 0.06, 2) + bend(c2, c1, e2, 0.06, 2) + [e2]
        stand.add('stair', 'gear_green', kit.tube([tuple(p) for p in pts], 0.025, segments=8, steps=1))
        for z in (7.3, 6.35, 5.42):
            y0 = flange_y(z) - 0.01
            stand.add('stair', 'gear_green', rod((x, y0, z), (x, rail_y(z), z), 0.028, 6))
            c = Vector((z, flange_y(z))) + n * 0.004
            p, q = c - d * 0.05, c + d * 0.05
            stand.add('stair', 'gear_edge', plate((0, p.y, p.x), (0, q.y, q.x), 0.012, 0.585 * s, 0.645 * s))  # the post's foot plate on the flange


def outlined(stand, paint, profile, width, smooth):
    """A 22 mm bevel doubles as an ink edge around both side faces."""
    # The cream runner has a 34 mm rolled return. The contact patch is
    # 712 mm wide and extends from station 6.334 to 7.186 m.
    shape=prism(profile,-width,width,.034 if paint=='gear_cream' else .022)
    shape.normal_update()
    trim=shape.copy()
    bmesh.ops.delete(trim,geom=[f for f in trim.faces if abs(f.normal.x)<.2
                               or abs(f.normal.x)>.98],context='FACES')
    bmesh.ops.delete(shape,geom=[f for f in shape.faces if .2<=abs(f.normal.x)<=.98],
                     context='FACES')
    stand.add('lips',paint,shape,smooth=smooth)
    stand.add('lips','ink',trim,smooth=smooth)


def runner(stand):
    # Sections traced from the pad profile. The curved heel rolls upwards
    # behind the spring and the toe narrows to a shallow cream return.
    sole = [(4.91,.53),(5.18,.369),(5.52,.273),(5.97,.19),
            (6.36,.136),(6.87,.126),(7.40,.136),(7.76,.173),
            (7.91,.159),(7.89,.086),(7.45,.028),(7.22,0),
            (6.30,0),(5.94,.038),(5.58,.127),(5.21,.30),(4.91,.4)]
    spring = [(5.12,1.76),(5.48,1.76),(5.60,1.48),(5.88,1.19),
              (6.19,.888),(6.49,.608),(6.79,.392),(7.08,.21),
              (7.65,.196),(7.75,.174),(7.19,.128),(6.64,.116),
              (5.755,.157),(5.764,.305),(5.731,.50),(5.69,.696),
              (5.56,.89),(5.34,1.089),(5.15,1.26),(5.05,1.46)]
    # The shadow follows the front rake and curls over the top of the sole.
    edge = [(5.57,1.395),(5.80,1.10),(6.07,.804),(6.38,.519),
            (6.70,.289),(6.98,.168),(7.25,.171),(7.09,.231),
            (6.80,.411),(6.50,.628),(6.20,.908),(5.89,1.21),
            (5.62,1.49)]
    # The sweep stays below the stair treads in the boarding pose.
    outlined(stand,'gear_cream',sole,.39,42)
    outlined(stand,'hull',spring,.245,48)
    stand.add('lips','gear_green',prism(edge,-.252,.252,.008),smooth=42)
    # Rake follows the underside of the seven fixed tread planes in the
    # boarding pose. There is no protrusion through the walking surface.
    for side in SIDES:
        pivot=(side*.26,1.105,5.60)
        stand.add('lips','gear_cream',turned([(0,-.04),(.235,-.04),(.239,.018)],
                  pivot,(side,0,0),16),smooth=38)
        stand.add('lips','ink',turned([(.239,.018),(.218,.054)],
                  pivot,(side,0,0),16),smooth=38)
        stand.add('lips','gear_cream',turned([(.218,.054),(0,.054)],
                  pivot,(side,0,0),16),smooth=38)
        stand.add('lips','metal',turned([(0,.052),(.132,.052),(.116,.086),(0,.086)],
                  pivot,(side,0,0),16),smooth=38)


def heel_pads(stand):
    """Low dish, rolled dark sole and short neck under each paddle."""
    for side in SIDES:
        base = (side*3.41, 0, -3.14)
        for paint, section in [
            ('gear_edge', [(0,0),(.557,0),(.595,.027),(.60,.056),(.574,.094),(0,.094)]),
            ('gear_cream', [(0,.061),(.55,.068),(.564,.092),(.55,.11),(.53,.155),(.46,.233),
                            (.36,.29),(.235,.319),(.155,.327),(.152,.68),(0,.68)])]:
            stand.add('feet', paint, turned(section,base,segments=10 if kit.FAR else 20), smooth=45)


def build(stand):
    treads(stand)
    top_line=stringers(stand)
    rails(stand,top_line)
    runner(stand)
    heel_pads(stand)
    # Registration meshes stay inside the shell at the two animation axes.
    # They have no external geometry or weight-bearing surfaces.
    for key, pivot in zip(('strut_aft','strut_fore'),M.STRUT_TOPS):
        stand.add(key,'gear_edge',kit.box(.042,.042,.042,at=(pivot[0],pivot[1]+.48,pivot[2]),bevel=0))
