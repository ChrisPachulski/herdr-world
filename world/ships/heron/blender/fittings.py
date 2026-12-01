"""The Heron's fittings, as Blender models them: everything that stands on the body's flats.

Builds four thruster quads (a banded housing, four flared bells with dark throats, braced
outriggers with clevis feet over a scorched deflector plate), the nose spike with its collar and
the caged beacon, the dish on its boom and two-axis yoke, two whips, the landing radar's wedge,
the two landing-light fairings with their lenses, the docking collar with its latches, bolt
circle, hatch disc and handle and the target over it, and the three fold-flat radiators with
their piano hinges and latches.

Frame: measures.py's. +y up and toward the nose, deck y = 0, +z the canopy's face (side 0), +x
the dock's (side 2), -z the radiators' (side 4), -x the hatch's (side 6). Things on a flat are
built in that side's own (u, y, o) and laid on it by measures.on_side(), so they follow the
body's taper and sink 1 cm into the face.

For the page:
- landing lenses: middle measures.on_side(0, -0.95 and 0.95, 12.46, 0.085), r 0.055, facing
  (0, -0.905, 0.426): the beam and halo start there.
- beacon: middle (0, 19.15, 0), r 0.05, 'lamp_beacon'; nothing above y 19.2.
- radiator faces ('radiator'): side 4 u 0.22 to 0.8 and -0.22 to -0.8, side 2 u -0.8 to 0.8,
  y 5.0 to 8.4, the face 0.065 out, facing the side's normal. Its uv runs 0 to 1 from u0 to u1
  and from y 5.0 to 8.4, so paintRadiator's picture (128 by 256) spans each panel once: its 9
  tubes (7 px on a 14 px pitch from x 6) fall on 9 modelled ribs 12 mm proud, and its two
  manifold bands on the two header pipes 12 px in from each end.
- radiator pivots: measures.radiator_pivot(name), each panel swings about +y there.
- dock: middle measures.on_side(2, 0, 12.6, 0); everything inside r 0.8 of it (the painted
  keep-out ring at 0.82 stays free). The target's plate faces +x, middle y 13.54.
- the stencilled panels either side of the radar (|u| > 0.39 on side 0) stay free.
"""
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

UP = Vector((0.0, 1.0, 0.0))


def on_flat(bm, i):
    """A shape built in side i's own (u, y, o) laid on that side: every point goes where
    measures.on_side() puts it, so it follows the face's lean."""
    for v in bm.verts:
        u, y, o = v.co
        v.co = Vector(M.on_side(i, u, y, o))
    bm.normal_update()
    return bm


def to_axis(bm, at, direction):
    """A shape built along +y turned so +y lies along direction, its origin at at."""
    e2 = Vector(direction).normalized()
    h = Vector((0.0, 1.0, 0.0)) if abs(e2.y) < 0.9 else Vector((1.0, 0.0, 0.0))
    e1 = e2.cross(h).normalized()
    e3 = e1.cross(e2)
    for v in bm.verts:
        c = v.co.copy()
        v.co = Vector(at) + e1 * c.x + e2 * c.y + e3 * c.z
    bm.normal_update()
    return bm


def in_frame(bm, at, ex, ey, ez):
    """A shape built in a local (x, y, z) set into the frame ex, ey, ez (right-handed) at at."""
    ex, ey, ez = Vector(ex), Vector(ey), Vector(ez)
    for v in bm.verts:
        c = v.co.copy()
        v.co = Vector(at) + ex * c.x + ey * c.y + ez * c.z
    bm.normal_update()
    return bm


def slab(u0, u1, y0, y1, o0, o1, bevel=0.0):
    """A box in a side's (u, y, o), corners given."""
    return kit.box(abs(u1 - u0), abs(y1 - y0), abs(o1 - o0), at=((u0 + u1) / 2, (y0 + y1) / 2, (o0 + o1) / 2), bevel=bevel)


###############
# The thruster quads
###############

def bell():
    """One quad's bell along +y from the housing's face: a short stub, the throat, a flared bell
    with a rolled lip and wall thickness, open to a throat floor."""
    rt, re, long, stub = M.QUADS['bell'][1], M.QUADS['bell'][2], M.QUADS['bell'][0], M.QUADS['reach']
    profile = [(0.0, -0.012), (rt + 0.008, -0.012), (rt + 0.003, stub),       # foot, the stub up to the throat
               (re + 0.002, stub + long), (re - 0.005, stub + long + 0.002),  # the bell flaring out to its lip
               (rt - 0.002, stub + 0.012), (0.0, stub + 0.012)]               # and back down the inside to the throat floor
    return kit.lathe(profile, 12)


def quad(stand, i):
    s = M.side(i)
    n, t = Vector(s['n']), Vector(s['t'])
    y = M.QUADS['y']
    hx, hy, hz = M.QUADS['half']
    c = Vector(M.on_side(i, 0, y, M.QUADS['out']))
    frame = (t, UP, n)
    stand.add('fittings', 'white', in_frame(kit.box(2 * hx, 2 * hy, 2 * hz, bevel=0.02), c, *frame))              # the housing
    stand.add('fittings', 'dark', in_frame(kit.box(2 * hx + 0.008, 0.05, 2 * hz + 0.008, bevel=0.0), c, *frame))  # its dark band
    for d, base in (((0, 1, 0), hy), ((0, -1, 0), hy), ((1, 0, 0), hx), ((-1, 0, 0), hx)):
        local = Vector(d)
        world = t * local.x + UP * local.y
        foot = c + world * (base - 0.004)
        stand.add('fittings', 'bell', to_axis(bell(), foot, world))
        stand.add('fittings', 'soot', to_axis(kit.lathe([(0.0, -0.006), (M.QUADS['bell'][1] - 0.002, -0.006), (M.QUADS['bell'][1] - 0.002, 0.004), (0.0, 0.004)], 4), foot + world * (M.QUADS['reach'] + 0.012), world))
    back = M.QUADS['out'] - hz
    struts = ((M.QUADS['mount'] + 0.04, y - 0.1, 0.022), (y + 0.1, y + 0.04, 0.014))  # (skin y, housing y, r)
    for y_skin, y_box, r in struts:
        p0 = Vector(M.on_side(i, 0, y_skin, -0.005))
        p1 = Vector(M.on_side(i, 0, y_box, back + 0.03))
        stand.add('fittings', 'metal', shipkit.beam(p0, p1, r, segments=4))
        stand.add('fittings', 'metal', on_flat(slab(-0.03, 0.03, y_skin - 0.03, y_skin + 0.03, -0.01, 0.028, 0.0), i))           # the clevis block
    stand.add('fittings', 'plate', on_flat(slab(-0.07, 0.07, M.QUADS['mount'], M.QUADS['mount'] + 0.07, -0.01, 0.008, 0.0), i))  # the mount pad
    stand.add('fittings', 'soot', on_flat(slab(-0.19, 0.19, 15.85, 16.17, -0.02, 0.014, 0.0), i))                                # the deflector, over the joint ring


###############
# The nose: spike, beacon, dish, whips
###############

def spike(stand):
    y0, y1 = M.SPIKE['y']
    r0, r1 = M.SPIKE['collar']
    stand.add('fittings', 'plate', kit.lathe([(0.0, y0 - 0.02), (r0, y0 - 0.02), (r0, y0 + 0.02), (r1 + 0.01, y0 + 0.06), (r1, y0 + 0.1), (0.0, y0 + 0.1)], 12))
    stand.add('fittings', 'metal', kit.lathe([(0.0, y0 + 0.09), (M.SPIKE['r'][0], y0 + 0.09), (M.SPIKE['r'][0] - 0.005, y0 + 0.2), (M.SPIKE['r'][1], y1), (0.0, y1 + 0.005)], 12))
    ly, lr = M.SPIKE['lamp'], M.SPIKE['lamp_r']
    stand.add('fittings', 'metal', kit.lathe([(0.0, ly - lr - 0.03), (0.02, ly - lr - 0.03), (0.042, ly - lr + 0.008), (0.036, ly - lr + 0.012), (0.0, ly - lr + 0.002)], 12))  # the cup
    stand.add('fittings', 'lamp_beacon', kit.ball(lr, at=(0, ly, 0), segments=10, rings=5))
    for k in range(3):
        a = k * 2 * math.pi / 3 + 0.4
        stand.add('fittings', 'metal', shipkit.beam(M.polar(0.036, a, ly - lr + 0.005), M.polar(0.054, a, ly + 0.04), 0.004, segments=3))


def dish(stand):
    s = M.side(M.DISH['side'])
    n, t = Vector(s['n']), Vector(s['t'])
    y = M.DISH['y']
    root = Vector(M.on_side(3, 0, y, 0))
    end = Vector(M.on_side(3, 0, y, M.DISH['boom']))
    axis = (n * 0.55 + UP * 0.85).normalized()
    hub = end + axis * 0.1
    stand.add('fittings', 'plate', on_flat(slab(-0.09, 0.09, y - 0.09, y + 0.09, -0.01, 0.025, 0.006), 3))                                    # the mount
    stand.add('fittings', 'metal', to_axis(kit.lathe([(0.0, -0.01), (0.065, -0.01), (0.065, 0.03), (0.04, 0.07), (0.0, 0.07)], 8), root, n))  # the boom's root fairing
    stand.add('fittings', 'metal', shipkit.beam(root + n * 0.05, end, 0.03, segments=8))                                                      # the boom
    stand.add('fittings', 'metal', to_axis(kit.lathe([(0.0, -0.03), (0.045, -0.03), (0.045, 0.03), (0.0, 0.03)], 10), end, n))                # azimuth drum
    for k in (-1, 1):                                                                                                                         # the fork's cheeks
        stand.add('fittings', 'metal', in_frame(kit.box(0.018, 0.13, 0.07, bevel=0.0), end + t * (0.06 * k) + n * 0.03 + UP * 0.05, t, UP, n))
    stand.add('fittings', 'dark', shipkit.beam(end + t * -0.075 + n * 0.03 + UP * 0.09, end + t * 0.075 + n * 0.03 + UP * 0.09, 0.016, segments=6))  # trunnion
    stand.add('fittings', 'metal', shipkit.beam(end + n * 0.03 + UP * 0.09, hub + axis * 0.01, 0.024, segments=6))                                   # arm to the hub
    r, deep = M.DISH['r'], M.DISH['deep']
    stand.add('fittings', 'white', to_axis(kit.lathe([(0.0, 0.0), (0.16, 0.022), (0.29, 0.084), (r + 0.004, deep), (r + 0.004, deep + 0.016),
                                                        (r - 0.012, deep + 0.016), (0.16, 0.042), (0.0, 0.02)], 24), hub, axis))
    stand.add('fittings', 'dark', to_axis(kit.lathe([(0.0, 0.0), (0.05, 0.0), (0.05, 0.05), (0.035, 0.06), (0.0, 0.06)], 12), hub, axis))  # the hub boss
    feed = hub + axis * 0.2
    e1 = axis.cross(UP).normalized()
    e3 = e1.cross(axis)
    for k in range(3):
        a = k * 2 * math.pi / 3 + 0.5
        rim = hub + axis * (deep + 0.006) + (e1 * math.cos(a) + e3 * math.sin(a)) * (r - 0.03)
        stand.add('fittings', 'dark', shipkit.beam(rim, feed, 0.006, segments=4))
    stand.add('fittings', 'dark', to_axis(kit.lathe([(0.0, -0.02), (0.016, -0.02), (0.03, 0.04), (0.024, 0.044), (0.0, 0.02)], 8), feed + axis * 0.02, -axis))  # the horn, its mouth to the dish


def facet_normal(p):
    """The nose cone's outward normal at p, from the slope of its surface."""
    e = 1e-3
    def g(x, y, z):
        return math.hypot(x, z) - M.reach_at(y, math.atan2(x, z))
    x, y, z = p
    return Vector(((g(x + e, y, z) - g(x - e, y, z)), (g(x, y + e, z) - g(x, y - e, z)), (g(x, y, z + e) - g(x, y, z - e)))).normalized()


def whips(stand):
    y = M.WHIPS['y']
    for b in M.WHIPS['bearings']:
        foot = Vector(M.polar(M.reach_at(y, b), b, y))
        nrm = facet_normal(foot)
        out = Vector((math.sin(b), 0.0, math.cos(b)))
        lean = (out * math.sin(M.WHIPS['lean']) + UP * math.cos(M.WHIPS['lean'])).normalized()
        pad = kit.box(0.09, 0.09, 0.03, at=(0, 0, 0.004), bevel=0.0)
        stand.add('fittings', 'plate', shipkit.place(pad, foot, nrm))
        stand.add('fittings', 'dark', to_axis(kit.lathe([(0.0, -0.01), (0.022, -0.01), (0.016, 0.05), (0.0, 0.05)], 8), foot + nrm * 0.01, lean))  # the base boss
        stand.add('fittings', 'dark', shipkit.beam(foot + nrm * 0.01 + lean * 0.04, foot + lean * M.WHIPS['long'], 0.008, segments=4))
        stand.add('fittings', 'dark', kit.ball(0.016, at=tuple(foot + lean * M.WHIPS['long']), segments=6, rings=3))


###############
# The canopy's face: radar and landing lights
###############

def radar(stand):
    y0, y1 = M.RADAR['y']
    f, top = M.RADAR['out']
    stand.add('fittings', 'white', on_flat(kit.extrude([(-0.01, y0), (f, y0), (top, y1), (-0.01, y1)], 0.7, bevel=0.012), 0))  # the wedge
    s = Vector((top - f, y1 - y0)).normalized()
    w = Vector((s.y, -s.x))  # out of the sloping face
    a = Vector((f, y0)) + s * 0.035
    b = Vector((top, y1)) - s * 0.035
    stand.add('fittings', 'plate', on_flat(kit.extrude([tuple(a - w * 0.01), tuple(b - w * 0.01), tuple(b + w * 0.012), tuple(a + w * 0.012)], 0.62, bevel=0.004), 0))
    for k in (0.25, 0.5, 0.75):
        m = a + (b - a) * k
        stand.add('fittings', 'dark', on_flat(kit.extrude([tuple(m - s * 0.008), tuple(m + s * 0.008), tuple(m + s * 0.008 + w * 0.02), tuple(m - s * 0.008 + w * 0.02)], 0.6, bevel=0.002), 0))
    for k in (-1, 1):
        g = kit.extrude([(-0.01, y0 + 0.03), (f + 0.02, y0 + 0.05), (top - 0.03, y1 - 0.03), (-0.01, y1 - 0.02)], 0.02, bevel=0.004)
        stand.add('fittings', 'metal', on_flat(kit.move(g, x=k * 0.365), 0))


def landing(stand):
    y0, y1 = M.LANDING['y']
    d = Vector((0.0, -0.905, 0.426))
    outline = [(-0.01, y0 - 0.006), (0.17, 12.50), (0.167, 12.58), (0.145, 12.68), (0.105, 12.77), (0.055, 12.85), (-0.01, y1 + 0.004)]
    for u in M.LANDING['u']:
        stand.add('fittings', 'white', on_flat(kit.move(kit.extrude(outline, 0.24, bevel=0.012), x=u), 0))
        p = Vector(M.on_side(0, u, 12.46, 0.085))
        stand.add('fittings', 'dark', to_axis(kit.lathe([(0.0, -0.02), (0.074, -0.02), (0.074, 0.004), (0.064, 0.01), (0.058, 0.002), (0.0, 0.002)], 12), p, d))  # bezel
        stand.add('fittings', 'lamp_landing', to_axis(kit.lathe([(0.0, -0.004), (M.LANDING['lens'], -0.004), (M.LANDING['lens'], 0.006), (0.03, 0.012), (0.0, 0.014)], 12), p, d))


###############
# The dock and its target
###############

def dock(stand):
    yc = M.DOCK['y']
    ro, ri, proud = M.DOCK['ring'], M.DOCK['r'], M.DOCK['proud']
    def at_dock(bm):  # built along +y about (0, 0, 0): stood out of side 2 at the dock
        kit.turn(bm, 'x', 90)
        kit.move(bm, y=yc)
        return on_flat(bm, 2)
    collar = [(ri, -0.01), (0.71, -0.01), (0.71, 0.016), (ro, 0.026), (ro - 0.03, proud),  # the bolted base flange and the collar's outside
              (ri + 0.015, proud), (ri, proud - 0.015)]                                    # its machined face and the bore
    stand.add('crew', 'metal', at_dock(kit.lathe(collar, 24, closed=True)))
    for k in range(12):  # the bolt circle in the base flange
        a = k * math.pi / 6 + math.pi / 12
        bolt = kit.lathe([(0.0, 0.0), (0.012, 0.0), (0.012, 0.026), (0.0, 0.026)], 6)
        stand.add('crew', 'plate', at_dock(kit.move(bolt, x=0.67 * math.sin(a), z=0.67 * math.cos(a))))
    stand.add('crew', 'dark', at_dock(kit.lathe([(0.0, -0.01), (ri + 0.005, -0.01), (ri + 0.005, 0.02), (ri - 0.02, 0.03), (0.0, 0.034)], 24)))  # the hatch disc
    stand.add('crew', 'white', at_dock(kit.box(0.7, 0.012, 0.024, at=(0, 0.036, 0), bevel=0.0)))                                      # its target cross
    stand.add('crew', 'white', at_dock(kit.box(0.024, 0.014, 0.7, at=(0, 0.037, 0), bevel=0.0)))
    for k in range(8):
        a = k * math.pi / 4 + math.pi / 8
        latch = kit.box(0.07, 0.05, 0.06, at=(0, proud + 0.012, 0.01), bevel=0.0)
        latch = kit.join(latch, kit.box(0.03, 0.014, 0.1, at=(0, proud + 0.035, -0.03), bevel=0.0))
        kit.turn(latch, 'y', math.degrees(a))
        kit.move(latch, x=0.56 * math.sin(a), z=0.56 * math.cos(a))
        stand.add('crew', 'metal', at_dock(latch))
    handle = kit.box(0.6, 0.026, 0.026, at=(0, 0.1, 0), bevel=0.004)
    for k in (-1, 1):
        handle = kit.join(handle, kit.box(0.03, 0.09, 0.03, at=(k * 0.27, 0.06, 0), bevel=0.0))
    stand.add('crew', 'metal', at_dock(handle))
    ty = M.DOCK['target']
    stand.add('crew', 'dark', on_flat(slab(-0.17, 0.17, ty - 0.17, ty + 0.17, -0.01, 0.012, 0.006), 2))  # the target plate
    stand.add('crew', 'white', on_flat(slab(-0.14, 0.14, ty - 0.012, ty + 0.012, 0.0, 0.018, 0.0), 2))   # its cross
    stand.add('crew', 'white', on_flat(slab(-0.012, 0.012, ty - 0.14, ty + 0.14, 0.0, 0.02, 0.0), 2))
    stand.add('crew', 'metal', on_flat(kit.box(0.024, 0.024, 0.2, at=(0, ty, 0.1), bevel=0.0), 2))      # the standoff
    stand.add('crew', 'white', on_flat(slab(-0.06, 0.06, ty - 0.008, ty + 0.008, 0.2, 0.216, 0.0), 2))  # and its small cross
    stand.add('crew', 'white', on_flat(slab(-0.008, 0.008, ty - 0.06, ty + 0.06, 0.198, 0.214, 0.0), 2))


###############
# The radiators
###############

def picture_uv(stand, node, material, bm, uv_of, smooth=35.0):
    """stand.add(), then the piece's uv set from uv_of(vertex index) instead of the metres the kit
    lays: the page's picture of a radiator spans the whole panel once, so its tubes land on the
    modelled ribs."""
    import bpy
    before = set(bpy.data.objects)
    stand.add(node, material, bm, smooth=smooth)
    for ob in set(bpy.data.objects) - before:
        mesh = ob.data
        layer = mesh.uv_layers.active
        for loop in mesh.loops:
            layer.data[loop.index].uv = uv_of(loop.vertex_index)


def radiator(stand, name):
    i, u0, u1, hinge = M.RADIATORS['panels'][name]
    y0, y1 = M.RADIATORS['y']
    o0 = M.RADIATORS['off']
    o1 = o0 + M.RADIATORS['thick']
    lo, hi = min(u0, u1), max(u0, u1)
    wide = hi - lo
    rim = min(0.02, 2.6 / 128 * wide)                                                 # the frame, inside the picture's border
    # The page's picture (128 px across, 256 up): 9 tubes 7 px wide on a 14 px pitch from x = 6, two
    # manifold bands 12 px high 6 px in from each end. The ribs and headers sit where it draws them.
    tube = 7 / 128 * wide                                                             # rib width, picture-true
    band = (y0 + (12 / 256) * (y1 - y0), y1 - (12 / 256) * (y1 - y0))                 # the headers' centre lines
    section = [(lo, o0), (hi, o0), (hi, o1 + 0.006), (hi - rim, o1 + 0.006), (hi - rim, o1),  # the panel's section across: frame, face, frame
               (lo + rim, o1), (lo + rim, o1 + 0.006), (lo, o1 + 0.006)]
    pieces = [kit.extrude(section, y1 - y0, bevel=0.0, plane='xz', at=(0, (y0 + y1) / 2, 0))]
    for k in range(9):                                                                # the tubes, backs 12 mm proud that shade round
        uc = u0 + (9.5 + 14 * k) / 128 * (u1 - u0)
        h = tube / 2
        rib = [(uc - h, o1 - 0.002), (uc + h, o1 - 0.002), (uc + h, o1 + 0.007), (uc, o1 + 0.012), (uc - h, o1 + 0.007)]
        pieces.append(kit.extrude(rib, band[1] - band[0], bevel=0.0, plane='xz', at=(0, (band[0] + band[1]) / 2, 0)))
    panel = kit.join(*pieces)
    flat = [(v.co.x, v.co.y) for v in panel.verts]
    on_flat(panel, i)
    picture_uv(stand, name, 'radiator', panel, lambda j: ((flat[j][0] - u0) / (u1 - u0), (flat[j][1] - y0) / (y1 - y0)), smooth=32)
    for ym in band:                                                                   # the headers the tubes run into
        a = Vector(M.on_side(i, lo + rim - 0.004, ym, o1 + 0.002))
        b = Vector(M.on_side(i, hi - rim + 0.004, ym, o1 + 0.002))
        stand.add(name, 'metal', shipkit.beam(a, b, 0.011, segments=6))
    free = u0 if hinge == u1 else u1
    k = 1 if hinge > free else -1                                                                                                                            # from the free edge toward the hinge
    stand.add(name, 'metal', on_flat(slab(free + k * 0.004, free + k * 0.026, (y0 + y1) / 2 - 0.06, (y0 + y1) / 2 + 0.06, o1 - 0.004, o1 + 0.014, 0.0), i))  # the latch's handle
    # On the body: the hinge's barrel and knuckles, and the latch's keeper over the free edge's top.
    stand.add('lower', 'metal', on_flat(kit.move(kit.lathe([(0.0, y0 + 0.02), (0.011, y0 + 0.02), (0.011, y1 - 0.02), (0.0, y1 - 0.02)], 8), x=hinge, z=o0 + 0.0175), i))
    for yk in (5.3, 8.1):
        stand.add('lower', 'metal', on_flat(slab(hinge - k * 0.005, hinge + k * 0.05, yk - 0.06, yk + 0.06, -0.01, o0 + 0.004, 0.0), i))
        stand.add('lower', 'dark', on_flat(kit.move(kit.lathe([(0.0, yk - 0.06), (0.018, yk - 0.06), (0.018, yk + 0.06), (0.0, yk + 0.06)], 6), x=hinge, z=o0 + 0.0175), i))
    stand.add('lower', 'metal', on_flat(slab(free + k * 0.01, free + k * 0.07, y1 + 0.004, y1 + 0.05, -0.01, o1 + 0.012, 0.0), i))  # the keeper, its tongue over the top
    stand.add('lower', 'metal', on_flat(slab(free + k * 0.025, free + k * 0.055, y1 - 0.03, y1 + 0.03, o1 + 0.004, o1 + 0.012, 0.0), i))


def build(stand):
    for i in M.QUADS['sides']:
        quad(stand, i)
    spike(stand)
    dish(stand)
    whips(stand)
    radar(stand)
    landing(stand)
    dock(stand)
    for name in M.RADIATORS['panels']:
        radiator(stand, name)
