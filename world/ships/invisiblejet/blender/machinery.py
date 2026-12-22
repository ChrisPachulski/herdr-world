# The Invisible Jet's machinery, built in Blender: the two afterburner nozzles (pipes, petals with
# their follower leaves and pointed actuator fairings, liners, flame holders and turbine cones),
# the boat-tail fairing between them, the twin-wheel nose leg, the two single-wheel main legs and
# the yellow chocks. Measures come from measures.py (import measures as M) and nothing else.
#
# Frame: the contract's: metres, +z the nose, +y up, the deck at y = 0, +x port. Nodes:
#   body       the nozzle pipes ('burnt'), liners ('dark'), flame holders' spokes and cones ('burnt'),
#              the flame holders' rings ('metal', so they read from astern), the keel fairing ('hull')
#   burners    the petals alone ('petal'): the page makes them glow with the burn
#   gear_nose  pivot M.NOSE_GEAR; the leg, its twin wheels, links, lamp housing and doors
#   gear_left  pivot M.MAIN_GEAR; the port main leg, wheel, brace, struts and door
#   gear_right its mirror (kit.mirror of gear_left)
#   chocks     the yellow wedges and their ropes, standing on the deck
# The legs are modelled down with their doors open. Every tyre's lowest point is y = 0 exactly.
#
# For the page:
#   - the lit core discs, flames and plume: the cylinder r < 0.40 on each nozzle axis
#     (x +-0.5, y 2.52) from z -6.35 (the flame holder's and cone's rearmost face) to z -7.25 is
#     empty; the petals' inner lip is r 0.412 at z -7.25, the follower leaves' r 0.401
#   - the nose-leg lamp: the housing is a bucket r 0.065 at (0, 1.05) from z 6.62 to 6.745, open
#     toward +z, its bore r 0.052 from z 6.66 forward: the lens ball at M.LAMPS['nose_leg'] + 0.03
#     in z (r 0.045) sits inside it with nothing in front
#   - no livery faces: the doors' red inner edges are modelled ('tag')
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

SIDES = 32                                            # everything round on the nozzles and wheels


def _normals(bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def ring(profile, segs=SIDES):
    """A closed ring of the section profile (r, y) turned round y."""
    return _normals(kit.lathe(profile, segs, closed=True))


def solid(profile, segs=SIDES):
    """A solid of revolution whose profile starts and ends on the axis."""
    return _normals(kit.lathe(profile, segs))


def sector(profile, a0, a1, segs):
    """A closed ring section turned from angle a0 to a1 (radians) round y, its two ends capped."""
    wide = max(abs(r) for r, _ in profile)                  # as lathe() will have them
    profile, segs = kit.thinned(profile, True, 0.06 * wide), kit.around(segs, wide, a1 - a0)
    bm = kit.lathe(profile, segs, start=a0, sweep=a1 - a0, closed=True)
    bm.verts.ensure_lookup_table()
    n = segs + 1
    for j in (0, segs):
        bm.faces.new([bm.verts[i * n + j] for i in range(len(profile))])
    return _normals(bm)


def rod(p0, p1, r, segs=16, ch=None):
    """A round rod from p0 to p1, its ends chamfered."""
    a, b = Vector(p0), Vector(p1)
    length = (b - a).length
    c = min(r * 0.2 if ch is None else ch, length * 0.3)
    bm = solid([(0, 0), (r - c, 0), (r, c), (r, length - c), (r - c, length), (0, length)], segs) if c > 0 else \
        solid([(0, 0), (r, 0), (r, length), (0, length)], segs)
    shipkit.along(bm, b - a)
    return kit.move(bm, *a)


def bar(p0, p1, w, h, up=(0, 1, 0)):
    """A square-section bar (w by h) from p0 to p1, unbevelled (12 triangles)."""
    a, b = Vector(p0), Vector(p1)
    bm = kit.box(w, (b - a).length, h, bevel=0.0)
    shipkit.along(bm, b - a)
    return kit.move(bm, *((a + b) / 2))


def prism(outline, x0, x1):
    """A slab of the outline (z, y) from x0 to x1 across."""
    bm = bmesh.new()
    a = [bm.verts.new((x0, y, z)) for z, y in outline]
    b = [bm.verts.new((x1, y, z)) for z, y in outline]
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    n = len(outline)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    return _normals(bm)


###############
# The nozzles
###############

def nozzle(x):
    """One nozzle round the axis (x, M.NOZZLES['y']): {'burnt', 'dark', 'petal'}. Built along +y
    with y the distance aft (-z) and turned onto -z."""
    y0 = M.NOZZLES['y']
    n = M.NOZZLES['petals']
    pipe = ring([(0.44, 6.60), (0.50, 6.60), (0.50, 6.89), (0.476, 6.905), (0.49, 6.945), (0.476, 6.965),
                 (0.49, 6.995), (0.44, 7.01)])                # the collar, a hoop, the lip's hoop
    cup = solid([(0, 5.95), (0.437, 5.95), (0.437, 7.0), (0.41, 7.0), (0.41, 5.975), (0, 5.975)], 24)
    holder = [ring([(0.255, 6.27), (0.282, 6.345), (0.228, 6.345)], 24),
              solid([(0, 6.0), (0.15, 6.0), (0.08, 6.27), (0, 6.35)], 24)]
    for k in range(12):
        sp = kit.box(0.022, 0.05, 0.36, at=(0, 6.305, 0.23), bevel=0.0)
        holder.append(kit.turn(sp, 'y', 360.0 * k / 12 + 15))
    burnt = kit.join(pipe, *holder[1:])
    ring_metal = holder[0]
    leaves = []
    step = math.tau / n
    rout = lambda y: 0.460 + (0.420 - 0.460) * (y - 7.0) / 0.25
    for k in range(n):
        c = step * k
        leaves.append(sector([(0.452, 6.998), (0.460, 6.998), (0.420, 7.25), (0.412, 7.25)], c - step * 0.46, c + step * 0.46, 2))
        f = c + step / 2
        leaves.append(sector([(0.444, 6.99), (0.450, 6.99), (0.407, 7.235), (0.401, 7.235)], f - step * 0.22, f + step * 0.22, 1))
        bm = bmesh.new()                              # the actuator fairing: a ridge on the petal, pointed aft past the lip
        w = 0.024
        vs = [bm.verts.new(p) for p in ((-w, 6.99, rout(6.99) - 0.006), (w, 6.99, rout(6.99) - 0.006),
                                        (w * 0.55, 6.99, rout(6.99) + 0.055), (-w * 0.55, 6.99, rout(6.99) + 0.055),
                                        (0.0, 7.33, rout(7.33) + 0.045))]   # proud of the lip and pointed aft past it
        for face in ((0, 1, 2, 3), (0, 4, 1), (1, 4, 2), (2, 4, 3), (3, 4, 0)):
            bm.faces.new([vs[i] for i in face])
        leaves.append(kit.turn(_normals(bm), 'y', math.degrees(c)))
    parts = {'burnt': burnt, 'dark': cup, 'metal': ring_metal, 'petal': kit.join(*leaves)}
    for bm in parts.values():
        shipkit.aim(bm, '-z')
        kit.move(bm, x, y0, 0.0)
    return parts


def fairing():
    """The boat-tail between and above the nozzles, under the fin's overhang (M.TAIL_FAIRING): a
    keel whose section is round on top, as wide as the box at y 2.84 to 3.16, and narrows down into
    the notch between the two pipes to their centre line, tapering aft to a blunt rounded end."""
    hx = M.TAIL_FAIRING['x']
    ylo, yhi = M.TAIL_FAIRING['y']
    y0 = M.NOZZLES['y'] + 0.03                        # the keel's foot, just over the pipes' centre line
    top = (ylo + yhi) / 2                             # the round top's centre
    hr = (yhi - top)
    sec = []                                          # half a section, top to foot, on +x
    for k in range(5):
        a = math.pi / 2 * k / 4
        sec.append((hx * math.sin(a), top + hr * math.cos(a)))
    sec += [(hx * 0.92, ylo - 0.06), (hx * 0.62, ylo - 0.18), (hx * 0.30, y0 + 0.06), (0.0, y0)]
    ring_pts = sec + [(-x, y) for x, y in reversed(sec[1:-1])]
    rows = [(-6.70, 1.0, 0.0), (-7.05, 1.0, 0.0), (-7.25, 0.86, 0.10), (-7.38, 0.66, 0.30), (-7.46, 0.42, 0.55), (-7.5, 0.16, 0.75)]
    bm = bmesh.new()
    loops = []
    for z, k, lift in rows:                           # each row shrinks toward the top's centre; its foot rises by lift
        loops.append([bm.verts.new((x * k, top + (y - top) * k * ((1.0 - lift) if y < top else 1.0), z))
                      for x, y in ring_pts])
    n = len(ring_pts)
    for a, b in zip(loops, loops[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(loops[0])
    bm.faces.new(list(reversed(loops[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    vol = sum(f.calc_area() * f.normal.dot(f.calc_center_median()) for f in bm.faces)
    if vol < 0:                                       # the outward test: flip a ring wound inside out
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


###############
# Wheels
###############

def tyre(R, w, rr, segs=SIDES):
    """A tyre round the y axis: a sidewall bulge, a rounded shoulder, a crown groove (budget: one
    groove, not three)."""
    h, t, g = w / 2, w * 0.34, R * 0.03
    side = lambda s: [(rr, s * h * 0.80), (rr + (R - rr) * 0.5, s * h)]
    tread = [(R - (R - rr) * 0.05, -t), (R, -t * 0.55), (R - g, 0.0), (R, t * 0.55), (R - (R - rr) * 0.05, t)]
    prof = side(-1) + tread + list(reversed(side(1)))
    return ring(prof, segs)


def hub(R, w, segs=SIDES, bolts=8):
    """A dished hub inside a tyre of rim radius R and width w (outboard +y): a rim lip and bolt
    bosses round the dish."""
    h = w / 2
    body = solid([(0, -h * 0.75), (R * 1.04, -h * 0.75), (R * 1.04, h * 0.86), (R * 0.84, h * 0.66),
                  (R * 0.22, h * 0.56), (0, h * 0.62)], segs)
    pieces = [body]
    for k in range(bolts):
        a = math.tau * k / bolts
        pieces.append(kit.box(R * 0.09, h * 0.22, R * 0.09, at=(R * 0.32 * math.sin(a), h * 0.58, R * 0.32 * math.cos(a)), bevel=0.0))
    return kit.join(*pieces)


def wheel(centre, R, w, rr, outboard, segs=SIDES, brake=False, hub_segs=24, bolts=8):
    """{'tyre', 'leg', 'metal'} for one wheel at centre, its outboard face toward outboard (+1 is +x)."""
    parts = {'tyre': tyre(R, w, rr, segs), 'leg': hub(rr, w, hub_segs, bolts)}
    if brake:
        parts['metal'] = ring([(rr * 0.30, -w * 0.62), (rr * 0.86, -w * 0.62), (rr * 0.86, -w * 0.30)], 12)
    for bm in parts.values():
        shipkit.aim(bm, '+x' if outboard > 0 else '-x')
        kit.move(bm, *centre)
    return parts


def door(hinge, height, z0, z1, splay, outward, ribs=3):
    """A gear door hanging from a hinge line along z at hinge (x, y), splayed by splay degrees with
    its foot toward outward (+1 is +x): {'hull', 'leg', 'tag', 'metal'}."""
    x, y = hinge
    th = 0.03
    zc, ln = (z0 + z1) / 2, z1 - z0
    inner = -outward * (th / 2)                       # the face toward the leg
    skin = kit.box(th, height, ln, at=(0, -height / 2, zc), bevel=0.006)
    rib = [kit.box(0.025, height * 0.86, 0.03, at=(inner - outward * 0.011, -height * 0.5, z0 + ln * (k + 1) / (ribs + 1)), bevel=0.0)
           for k in range(ribs)]
    rib.append(kit.box(0.02, 0.03, ln * 0.92, at=(inner - outward * 0.009, -height * 0.45, zc), bevel=0.0))
    tag = kit.box(0.006, 0.05, ln * 0.96, at=(inner - outward * 0.002, -height + 0.035, zc), bevel=0.0)
    hinges = [rod((0, -0.005, zc + d - 0.05), (0, -0.005, zc + d + 0.05), 0.016, 6, 0.0) for d in (-ln * 0.38, 0.0, ln * 0.38)]
    parts = {'hull': skin, 'leg': kit.join(*rib), 'tag': tag, 'metal': kit.join(*hinges)}
    for bm in parts.values():
        kit.turn(bm, 'z', outward * splay)
        kit.move(bm, x, y, 0.0)
    return parts


def links(x, top, bottom, z, d, w, root=0.02, size=(0.03, 0.022)):
    """Scissor torque links on side d (+1 is +z) of a leg on the line (x, z), from top y to bottom
    y, their roots root off the leg's axis and their knee w off it."""
    k = (top + bottom) / 2
    a = (x, top, z + d * root)
    m = (x, k, z + d * w)
    b = (x, bottom, z + d * root)
    pin = rod((x - size[0] * 0.85, k, z + d * w), (x + size[0] * 0.85, k, z + d * w), size[1] * 0.55, 8, 0.0)
    return kit.join(bar(a, m, *size), bar(m, b, *size), pin)


###############
# The legs
###############

def nose_leg():
    """The nose leg: {paint: bmesh}."""
    lx, lz = M.GEAR['nose']['leg']
    R, w = M.GEAR['nose']['r'], M.GEAR['nose']['w']
    ax_y, ax_z = R, M.GEAR['nose']['at'][1]
    wx = (w + M.GEAR['nose']['gap']) / 2
    out = {'leg': [], 'bright': [], 'metal': [], 'tyre': [], 'hull': [], 'tag': []}
    out['leg'] += [rod((0, 0.74, lz), (0, 1.95, lz), 0.075, 16, 0.0),
                   rod((0, 1.50, lz), (0, 1.60, lz), 0.098, 12, 0.0),       # the steering collar
                   rod((0, 1.32, lz - 0.02), (0, 1.88, 5.83), 0.032, 8, 0.0),   # the drag strut
                   bar((0, ax_y + 0.02, ax_z), (0, ax_y + 0.17, lz), 0.10, 0.07),   # the axle fork
                   rod((-0.215, ax_y, ax_z), (0.215, ax_y, ax_z), 0.028, 10, 0.0)]  # the axle
    out['bright'].append(rod((0, ax_y + 0.12, lz), (0, 0.76, lz), 0.055, 12, 0.0))
    out['metal'].append(links(0.0, 0.84, ax_y + 0.16, lz, 1, 0.13))
    bucket = solid([(0, 0.0), (0.066, 0.0), (0.072, 0.125), (0.052, 0.125), (0.052, 0.04), (0, 0.04)], 12)   # the lamp housing, its rim flared
    shipkit.aim(bucket, '+z')
    out['metal'].append(kit.move(bucket, 0, 1.05, 6.62))
    out['leg'].append(bar((0, 1.05, lz + 0.05), (0, 1.05, 6.64), 0.03, 0.05))   # the housing's bracket
    for s in (1, -1):
        wp = wheel((s * wx, ax_y, ax_z), R, w, 0.13, s, 20, hub_segs=12, bolts=4)
        out['tyre'].append(wp['tyre'])
        out['leg'].append(wp['leg'])
        hy = M.belly_at(6.55, 0.26) + 0.01
        dp = door((s * 0.26, hy), 0.46, 5.85, 6.85, 7.0, s, ribs=2)
        for p, bm in dp.items():
            out[p].append(bm)
    return {p: kit.join(*bms) for p, bms in out.items() if bms}


def main_leg():
    """The port main leg: {paint: bmesh}. The oleo leans outward (its foot outboard) as 03, 09 and
    11 show; a fork carries the axle; the stays are stout enough for a 20 tonne jet."""
    cx, cz = M.GEAR['main']['at']
    R, w = M.GEAR['main']['r'], M.GEAR['main']['w']
    lx = M.GEAR['main']['leg_x']
    lean = math.tan(math.radians(4.0))                # the leg's cant: its top inboard of its foot
    at = lambda y: (lx - (y - R) * lean, y, cz)        # a point on the leg's axis at height y
    out = {'leg': [], 'bright': [], 'metal': [], 'tyre': [], 'hull': [], 'tag': []}
    out['leg'] += [rod(at(1.00), at(1.80), 0.12, 16, 0.012),             # the oleo's sleeve
                   rod(at(1.15), at(1.25), 0.138, 16, 0.0),             # the side stay's collar
                   rod(at(R + 0.13), at(R + 0.25), 0.085, 10, 0.0),     # the fork's crown
                   rod((at(R)[0] - 0.05, R, cz), (cx - w * 0.30, R, cz), 0.055, 12, 0.0),   # the axle stub
                   rod(at(1.20), (0.95, M.belly_at(-0.28, 0.95) + 0.03, -0.28), 0.06, 10, 0.0),   # the side stay
                   rod(at(1.28), (1.34, 1.74, 0.05), 0.06, 10, 0.0)]    # the drag strut
    for s in (1, -1):                                 # the fork's two cheeks, either side of the axle
        top = at(R + 0.16)
        out['leg'].append(bar((top[0], top[1], cz + s * 0.075), (at(R)[0] + 0.02, R - 0.04, cz + s * 0.075), 0.08, 0.04))
    out['bright'].append(rod(at(R + 0.22), at(1.03), 0.07, 16, 0.0))     # the polished oleo
    out['metal'].append(links(at(0.82)[0], 1.06, R + 0.20, cz, 1, 0.25, 0.10, (0.045, 0.03)))
    out['metal'].append(rod((at(1.2)[0], 1.2, cz - 0.15), (at(1.2)[0], 1.2, cz + 0.15), 0.03, 6, 0.0))   # the stay's pin
    wp = wheel((cx, R, cz), R, w, 0.27, 1, SIDES, brake=True, hub_segs=24)
    for p, bm in wp.items():
        out[p].append(bm)
    dp = door((1.74, 1.76), 0.56, -1.3, -0.2, 8.0, 1)
    for p, bm in dp.items():
        out[p].append(bm)
    return {p: kit.join(*bms) for p, bms in out.items() if bms}


###############
# The chocks
###############

def chock_pair(cx, cz, R, wide, high):
    """Two chamfered wedges fore and aft of a tyre at (cx, cz) and the rope between them."""
    s = math.sqrt(max(0.0, R * R - (R - high) ** 2))
    near, top = s * 0.38, s * 1.02                    # the slope's foot and head, off the contact point
    back = top + high * 0.9
    c = 0.01
    pieces = []
    for d in (1, -1):
        out = [(near, 0.0), (back, 0.0), (back - high * 0.25, high - c), (back - high * 0.25 - c, high), (top + c, high), (top, high - c)]
        bm = prism([(cz + d * z, y) for z, y in out], cx - wide / 2, cx + wide / 2)
        pieces.append(bm)
    rx = cx + wide / 2 - 0.02
    rope = rod((rx, 0.012, cz - back + 0.03), (rx, 0.012, cz + back - 0.03), 0.012, 6, 0.0)
    return kit.join(*pieces, rope)


def build(stand):
    burnt, dark, petal, metal = [], [], [], []
    for x in (M.NOZZLES['x'], -M.NOZZLES['x']):
        p = nozzle(x)
        burnt.append(p['burnt'])
        dark.append(p['dark'])
        metal.append(p['metal'])
        petal.append(p['petal'])
    stand.add('body', 'burnt', kit.join(*burnt))
    stand.add('body', 'dark', kit.join(*dark))
    stand.add('body', 'hull', fairing())
    stand.add('body', 'metal', kit.join(*metal))
    stand.add('burners', 'petal', kit.join(*petal), smooth=25)
    for p, bm in nose_leg().items():
        stand.add('gear_nose', p, bm)
    for p, bm in main_leg().items():
        stand.add('gear_left', p, kit.copy(bm))
        stand.add('gear_right', p, kit.mirror(bm))
    nx, nz = M.GEAR['nose']['at']
    mx, mz = M.GEAR['main']['at']
    stand.add('chocks', 'chock', kit.join(chock_pair(nx, nz, M.GEAR['nose']['r'], 0.52, 0.09),
                                          chock_pair(mx, mz, M.GEAR['main']['r'], 0.36, 0.166),
                                          chock_pair(-mx, mz, M.GEAR['main']['r'], 0.36, 0.166)))
