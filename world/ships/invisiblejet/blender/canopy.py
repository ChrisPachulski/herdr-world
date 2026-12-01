# The Invisible Jet's cockpit glazing and what shows through it from outside, modelled in Blender:
# the one long bubble canopy over both seats (node 'canopy', modelled SHUT; the page swings it up
# about its rear hinge), the fixed windscreen ahead of it with its arch, side frames and faired,
# fastened base, the hinge brackets and the lining of the cockpit well (node 'body').
#
# Frame: the contract's (measures.py): metres, +z the nose, +y up, the deck at y = 0, +x port.
# Node 'canopy' turns about M.HINGE (0, 3.3, 1.62), the hinge line along x at its back edge.
#
# The canopy's surface is M.canopy_at(z): a cross-section is the upper half of an ellipse through
# the rail's half-width and the top, standing on the rail at M.SILL + 0.04. Every piece of the
# canopy stays within M.CANOPY_SKIN of it (the room inside, ../cockpit.js, draws the same canopy).
# The windscreen's is the same kind of section through M.opening(z) and M.windscreen_top(z),
# standing on the opening's sill and never under the skin (M.top_at + 0.004).
#
# For the page:
# - The glass ('glass'): the bubble (node 'canopy', z 1.64 to 4.19) and the windscreen (node
#   'body', z 4.25 to its foot), each a closed slab 8 mm thick, smooth, no seams: drawn see-through
#   with the bright rim; no livery goes on them.
# - Nothing is left free for livery here: the serial and every lamp are on the body's flanks.
# - The canopy handle's clear ball: 3 cm round (-0.2, 4.04, 4.12), just aft of the front bow and
#   under the glass; the front bow's aft face is at z 4.155.
# - The rail plate (the ladder's head): port sill, x 0.60 to 1.12, z 2.63 to 3.47, left open.
# - The well: inner faces exactly M.WELL (|x| 0.83, floor y 2.18, front z 4.43, rear z 2.42 under
#   the sill); nothing of this part inside it. The bulkhead's front face z 2.42, top y 3.36; the
#   shelf's top y 3.29; the deck under the windscreen's top y 3.215 from z 4.36 to 4.74.
# - The hinge pins (bright) lie on the hinge line at x +-0.3.
import math

import bmesh
from mathutils import Vector

import kit
import measures as M

TAU = 2 * math.pi
BASE = M.SILL + 0.04                                   # the canopy's sections stand on the rail here


#########
# Surfaces
#########

def canopy_point(z, th, off=0.0):
    """A point of the canopy's surface at z, th from 0 (the +x rail) over the top to pi (the -x
    rail), raised off along the section's normal."""
    c = M.canopy_at(z)
    a, b = c['half'], c['top'] - BASE
    n = Vector((math.cos(th) / a, math.sin(th) / b, 0.0)).normalized()
    return Vector((a * math.cos(th), BASE + b * math.sin(th), z)) + n * off


def screen_point(z, th, off=0.0):
    """A point of the windscreen's surface at z, as canopy_point(): the section through the opening
    and the windscreen's crown, never under the fuselage's skin (floor over it)."""
    o = M.opening(z)
    a, base = o['half'], o['sill']
    b = max(0.01, M.windscreen_top(z) - base)
    n = Vector((math.cos(th) / a, math.sin(th) / b, 0.0)).normalized()
    p = Vector((a * math.cos(th), base + b * math.sin(th), z)) + n * off
    floor = 0.008 + off                                # the glass's inner face 4 mm over the skin, each layer kept apart
    p.y = max(p.y, M.top_at(z, min(abs(p.x), M.station(z)['rx'] * 0.999)) + floor)
    return p


def screen_foot():
    """Where the windscreen's crown comes down onto the skin."""
    z = M.CANOPY['front'] + 0.02
    while z < M.CANOPY['foot'] and M.windscreen_top(z) - M.top_at(z, 0.0) > 0.025:
        z += 0.005
    return z


#########
# Builders: closed solids from rings of points
#########

def solid(rings, cap=True):
    """A closed skin through rings of points (each a closed loop, the same count), capped at both
    ends, faces turned outward."""
    bm = bmesh.new()
    vs = [[bm.verts.new(tuple(p)) for p in ring] for ring in rings]
    m = len(rings[0])
    for i in range(len(vs) - 1):
        for j in range(m):
            k = (j + 1) % m
            bm.faces.new((vs[i][j], vs[i][k], vs[i + 1][k], vs[i + 1][j]))
    if cap:
        bm.faces.new(vs[0])
        bm.faces.new(list(reversed(vs[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    return bm


def slab(point, us, vs, inner, outer):
    """A thin closed slab over a surface: point(v, u, off) for u across, v along, between the
    offsets inner and outer. Its rings run across, one per v."""
    rings = []
    for v in vs:
        ring = [point(v, u, outer) for u in us] + [point(v, u, inner) for u in reversed(us)]
        rings.append(ring)
    return solid(rings)


def bow(point, z0, width, inner, outer, th0, th1, n, chamfer=0.008):
    """A frame across the glass at z0: a section width along z by inner..outer off the surface,
    its outer corners chamfered, swept over the top from th0 to th1; each corner follows the
    surface at its own z, so the frame lies true on a sloping canopy."""
    w = width / 2
    sec = [(-w, inner), (w, inner), (w, outer - chamfer), (w - chamfer, outer), (-w + chamfer, outer), (-w, outer - chamfer)]
    rings = []
    for i in range(n + 1):
        th = th0 + (th1 - th0) * i / n
        rings.append([point(z0 + dz, th, off) for dz, off in sec])
    return solid(rings)


def rail(zs, section):
    """A bar along z: section(z) gives its loop of (x, y) points at each z."""
    return solid([[Vector((x, y, z)) for x, y in section(z)] for z in zs])


def span(a, b, n):
    return [a + (b - a) * i / n for i in range(n + 1)]


def fastener(at, normal, r=0.0065, h=0.006, sides=5):
    """A flush hex-headed fastener standing h out of a surface facing normal (sunk 2 mm)."""
    bm = kit.lathe([(0.0, -0.002), (r, -0.002), (r, h), (0.0, h)], sides)
    n = Vector(normal).normalized()
    rot = Vector((0, 1, 0)).rotation_difference(n).to_matrix()
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=rot)
    kit.move(bm, *at)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def barrel(r, length, at, sides):
    """A plain round barrel along x (a hinge knuckle or pin), its middle at at."""
    bm = kit.lathe([(0.0, -length / 2), (r, -length / 2), (r, length / 2), (0.0, length / 2)], sides)
    kit.turn(bm, 'z', -90)
    kit.move(bm, *at)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def skin_point(z, x, off):
    """A point on the fuselage's top skin over x at z (the stations' surface), raised off."""
    s = M.station(z)
    return Vector((x, M.top_at(z, min(abs(x), s['rx'] * 0.999)) + off, z))


def mirrored(bm):
    other = kit.mirror(kit.copy(bm), 'x')
    bmesh.ops.recalc_face_normals(other, faces=other.faces)
    return other


def both(stand, node, paint, bm, smooth=35):
    """A piece and its mirror across x = 0 (stand.add frees what it takes, so the copy goes first)."""
    other = mirrored(bm)
    stand.add(node, paint, bm, smooth=smooth)
    stand.add(node, paint, other, smooth=smooth)


#########
# The canopy (node 'canopy')
#########

def canopy(stand):
    front, rear = M.CANOPY['front'], M.CANOPY['rear']
    # The bubble: one slab 8 mm thick, 18 across and 14 along.
    glass = slab(canopy_point, span(0.0, math.pi, 18), span(1.64, 4.19, 14), -0.004, 0.004)
    stand.add('canopy', 'glass', glass, smooth=60)

    # The bows: the heavy front one (its aft face clear of the handle), the light mid one, the rear.
    ends = (-0.06, math.pi + 0.06)
    stand.add('canopy', 'frame', bow(canopy_point, 4.19, 0.07, -0.045, 0.014, *ends, 20, 0.012), smooth=50)
    stand.add('canopy', 'frame', bow(canopy_point, 2.95, 0.05, -0.03, 0.011, *ends, 18), smooth=50)
    stand.add('canopy', 'frame', bow(canopy_point, 1.675, 0.075, -0.035, 0.012, *ends, 14), smooth=50)

    # The rails: x half - 0.05 to half + 0.02, y 3.215 to 3.27, the outer top corner rounded off;
    # a rubber sealing bead inboard of the glass's foot.
    zs = [rear] + span(rear + 0.06, front + 0.005, 10)
    def rail_section(z):
        h = M.canopy_at(z)['half']
        return [(h - 0.05, 3.215), (h + 0.02, 3.215), (h + 0.02, 3.252), (h + 0.012, 3.266), (h - 0.002, 3.27), (h - 0.05, 3.27)]
    def seal_section(z):
        h = M.canopy_at(z)['half']
        return [(h - 0.042, 3.266), (h - 0.012, 3.266), (h - 0.027, 3.279)]
    for make in (rail_section, seal_section):
        piece = rail(zs, make)
        paint = 'frame' if make is rail_section else 'tub'
        both(stand, 'canopy', paint, piece, 40)

    # The locking lugs: four hooks on each rail's inner face, catching the sill's keepers.
    for z in (2.05, 2.75, 3.45, 4.05):
        h = M.canopy_at(z)['half']
        hook = [(h - 0.045, 3.247), (h - 0.045, 3.217), (h - 0.07, 3.217), (h - 0.084, 3.212), (h - 0.084, 3.228), (h - 0.078, 3.247)]
        lug = solid([[Vector((x, y, z + dz)) for x, y in hook] for dz in (-0.025, 0.025)])
        both(stand, 'canopy', 'metal', lug)

    # The latches: two hooks on each rail's inner face, a housing on the rail with its tongue
    # turned down to catch the sill (frames 24, 36).
    latch = [(-0.03, 3.268), (0.022, 3.268), (0.034, 3.256), (0.034, 3.236), (0.02, 3.213), (0.006, 3.213), (0.006, 3.232), (-0.03, 3.236)]
    for z in (2.4, 3.75):
        h = M.canopy_at(z)['half']
        hook = solid([[Vector((x, y, z + dz)) for dz, y in latch] for x in (h - 0.062, h - 0.046)])
        both(stand, 'canopy', 'metal', hook)

    # A row of fasteners along the heavy front bow's outer face, where the eye comes close.
    heads = [fastener(canopy_point(4.19, th, 0.0135), canopy_point(4.19, th, 1.0) - canopy_point(4.19, th, 0.0), h=0.005)
             for th in span(0.32, math.pi - 0.32, 6)]
    stand.add('canopy', 'metal', kit.join(*heads))

    # The hinge: the canopy's knuckle (outboard) on a strap up to the rear bow.
    hx, hy, hz = M.HINGE
    for sx in (1, -1):
        knuckle = barrel(0.03, 0.05, (sx * 0.33, hy, hz), 18)
        strap = kit.box(0.04, 0.026, 0.09, bevel=0.0)
        kit.turn(strap, 'x', -35)
        kit.move(strap, sx * 0.33, hy + 0.035, hz + 0.045)
        stand.add('canopy', 'metal', kit.join(knuckle, strap), smooth=40)


#########
# The windscreen, the hinge brackets and the well (node 'body')
#########

def windscreen(stand):
    foot = screen_foot()
    front = M.CANOPY['front']
    glass = slab(screen_point, span(0.0, math.pi, 14), span(4.25, foot, 5), -0.004, 0.004)
    stand.add('body', 'glass', glass, smooth=60)

    # The arch: the single heavy frame the canopy shuts against.
    stand.add('body', 'frame', bow(screen_point, 4.255, 0.05, -0.035, 0.015, -0.06, math.pi + 0.06, 20, 0.01), smooth=50)

    # The side frames, faired down onto the sill, from the arch to the foot.
    zs = span(4.23, foot + 0.03, 6)
    def side(z):
        o = M.opening(z)
        a, s = o['half'], o['sill']
        return [(a - 0.04, s - 0.015), (a + 0.035, s - 0.015), (a + 0.035, s + 0.004), (a + 0.008, s + 0.04), (a - 0.04, s + 0.04)]
    piece = rail(zs, side)
    both(stand, 'body', 'frame', piece, 40)

    # The faired base strip round the foot where the glass meets the nose's skin, its front edge
    # rounded down onto the skin; ahead of it the matt anti-glare panel tapering forward along the
    # nose's top (frame 04: the dark line running down from the windscreen into the nose).
    def band(zs, width, lo, hi, n):
        rings = []
        for z in zs:
            w = width(z)
            us = span(-w, w, n)
            rings.append([skin_point(z, x, hi) for x in us] + [skin_point(z, x, lo) for x in reversed(us)])
        return solid(rings)
    fz = [foot - 0.035, foot - 0.015, foot + 0.02, foot + 0.045]
    hw = lambda z: M.opening(min(z, M.CANOPY['foot']))['half'] + 0.06
    stand.add('body', 'frame', band(fz, hw, -0.004, 0.008, 10), smooth=50)
    gz = span(foot + 0.02, 5.75, 4)
    gw = lambda z: 0.58 - 0.3 * ((z - foot) / (5.75 - foot)) ** 1.6
    stand.add('body', 'frame', band(gz, gw, -0.003, 0.004, 6), smooth=50)

    # Fasteners along the side frames' faired face and across the base strip.
    heads = []
    for z in span(4.32, foot - 0.02, 3):
        o = M.opening(z)
        a, s = o['half'], o['sill']
        heads.append(fastener((a + 0.022, s + 0.022, z), (0.8, 0.6, 0.0)))
    side_heads = kit.join(*heads)
    both(stand, 'body', 'metal', side_heads)
    across = [fastener(skin_point(foot, x, 0.0075), (0.0, 1.0, 0.0), h=0.004) for x in span(-0.42, 0.42, 3)]
    stand.add('body', 'metal', kit.join(*across))


def hinge_brackets(stand):
    hx, hy, hz = M.HINGE
    for sx in (1, -1):
        knuckle = barrel(0.03, 0.05, (sx * 0.27, hy, hz), 18)
        cheek = kit.extrude([(-0.035, M.SHELF['y'] - 0.01), (0.03, M.SHELF['y'] - 0.01), (0.012, hy), (-0.012, hy)],
                            0.03, bevel=0.0, plane='zy', at=(sx * 0.27, 0, hz))
        stand.add('body', 'metal', kit.join(knuckle, cheek), smooth=40)
        pin = barrel(0.011, 0.13, (sx * 0.3, hy, hz), 12)
        stand.add('body', 'bright', pin, smooth=40)


def well(stand):
    W = M.WELL
    x0, y0 = W['half'], W['floor']
    za, zb = W['z']
    top = M.SILL - 0.015                               # the lining stops under the sill strip
    t = 0.03
    # The floor, the side walls, the front and the rear wall: 3 cm panels, inner faces on the box.
    stand.add('body', 'tub', kit.box(2 * (x0 + t), t, zb + t - (za - t), at=(0, y0 - t / 2, (za + zb) / 2), bevel=0.0))
    for sx in (1, -1):
        stand.add('body', 'tub', kit.box(t, top - (y0 - t), zb + 0.02 - (za - t), at=(sx * (x0 + t / 2), (top + y0 - t) / 2, (za - t + zb + 0.02) / 2), bevel=0.0))
    stand.add('body', 'tub', kit.box(2 * (x0 + t), top - (y0 - t), t, at=(0, (top + y0 - t) / 2, zb + t / 2), bevel=0.0))
    stand.add('body', 'tub', kit.box(2 * (x0 + 0.015), top - y0 + 0.01, t, at=(0, (top + y0) / 2 - 0.005, za - t / 2), bevel=0.0))

    # Shallow ribs (6 mm proud) and a row of fasteners on each side wall.
    ribs = []
    for z in (2.8, 3.55, 4.2):
        ribs.append(kit.box(0.01, top - y0 - 0.06, 0.03, at=(x0 + 0.001, (top + y0) / 2, z), bevel=0.0))
    ribs.append(kit.box(0.01, 0.025, zb - za - 0.06, at=(x0 + 0.001, 2.62, (za + zb) / 2), bevel=0.0))
    rib = kit.join(*ribs)
    both(stand, 'body', 'tub', rib)
    row = kit.join(*[fastener((x0 + 0.004, 3.1, z), (-1, 0, 0), r=0.006, h=0.004) for z in span(2.7, 4.1, 2)])
    both(stand, 'body', 'metal', row)

    # The sill's top strip from the well's edge out to the rail, the port side open over the
    # ladder's rail plate.
    def strip(z, sx):
        o = M.opening(z)
        inner = min(x0 - 0.002, o['half'] - 0.06)
        pts = [(inner, M.SILL - 0.03), (o['half'] + 0.03, M.SILL - 0.03), (o['half'] + 0.03, M.SILL - 0.004), (inner, M.SILL - 0.004)]
        return [(sx * x, y) for x, y in pts] if sx > 0 else [(sx * x, y) for x, y in reversed(pts)]
    plate = M.LADDER['plate']['z']
    for sx, runs in ((1, [(M.CANOPY['rear'], plate[0]), (plate[1], zb + t)]), (-1, [(M.CANOPY['rear'], zb + t)])):
        for z0, z1 in runs:
            n = max(2, int((z1 - z0) / 0.25))
            stand.add('body', 'frame', rail(span(z0, z1, n), lambda z, sx=sx: strip(z, sx)), smooth=30)

    # The bulkhead behind the seats, its top arched under the glass; the shelf behind it.
    b = M.BULKHEAD
    arc = [(b['half'] * math.cos(a), 3.29 + (b['top'] - 3.29) * math.sin(a)) for a in span(0.0, math.pi, 8)]
    outline = [(-b['half'], M.SILL - 0.015), (b['half'], M.SILL - 0.015)] + arc
    stand.add('body', 'wall', kit.extrude(outline, 0.05, bevel=0.0, plane='xy', at=(0, 0, b['z'] - 0.025)))
    s = M.SHELF
    stand.add('body', 'wall', kit.box(2 * s['half'], 0.1, s['z'][1] - 0.05 - s['z'][0], at=(0, s['y'] - 0.05, (s['z'][0] + s['z'][1] - 0.05) / 2), bevel=0.008))

    # The deck under the windscreen, at the sill and never above it.
    z0, z1 = M.HOODS_FOOT, 4.74
    sill = min(M.opening(z)['sill'] for z in span(z0, z1, 8)) - 0.005
    deck = [(M.opening(z)['half'] - 0.01, z) for z in span(z0, z1, 4)]
    outline = deck + [(-x, z) for x, z in reversed(deck)]
    stand.add('body', 'frame', kit.extrude(outline, 0.03, bevel=0.004, plane='xz', at=(0, sill - 0.015, 0)))


def build(stand):
    canopy(stand)
    windscreen(stand)
    hinge_brackets(stand)
    well(stand)
