# The Planet Express Ship's fittings for its Blender hull: everything that sits ON the skin above
# the stripe. On node 'body': the window strip on the nose (flush frame with a narrow return, two
# slim mullions, six panes set down inside it), the portholes (four a flank and the side
# doors' two: thick rounded rims with the dark glass set below the crown), the two louvred grilles
# on the aft flanks (a stepped bezel following the flank, a bronze step, a dark channel and eleven
# tilted louvres), the dome turret (stepped skirt, cream ring, dome, antenna, banded gun with a
# flared, bored muzzle), and the spine's vent, cream panel, three hooks, red band and the top
# hatch's collar, lip, well, hinge block and latch. On node 'hatch': the clear bubble lid, built
# SHUT (the page swings it -87 degrees about x about M.HATCH_PIVOT).
#
# Frame: the contract's (metres, +z the nose, +y up, deck y = 0, +x port); every piece is placed
# with measures.py's skin functions (flank, on_top, skin, visor_point) so it meets the body.
#
# For the page:
# - visor panes and their frame are part of the fitted skin (windscreen.py).
# - porthole glass (paint 'glass': the page lays its sky streak there): the cabin's eight are turned
#   after the fit (cabin_ports), each on the line out from the long axis through the page's PORTS.at,
#   3 cm off the finished skin, the pane's radius 0.205; the doors' at M.flank(-0.182, 5.30, side, 0.05)
#   r 0.189
# - the bearing is centred at z 3.10. The muzzle is at (.19, 6.553, 5.63),
#   elevated 18.6 degrees in the ship frame (19.5 in still 05).
# - the bubble lid (node 'hatch'): its middle (0, 6.421, 1.45) shut, dome 0.205 tall, radius 0.446
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

PI = math.pi


###############
# Builders
###############

def solid(rings, closed_path=False):
    """A closed solid through rings of points (each ring a closed loop, all the same length):
    joined ring to ring, the ends capped flat unless the rings close on themselves."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n, m = len(rings[0]), len(rings)
    for i in range(m if closed_path else m - 1):
        a, b = vs[i], vs[(i + 1) % m]
        for k in range(n):
            bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    if not closed_path:
        bm.faces.new(vs[0])
        bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def slab(fn, us, vs, top, bot):
    """A closed solid over the grid us by vs of a surface fn(u, v, lift), from lift bot to top."""
    bm = bmesh.new()
    T = [[bm.verts.new(fn(u, v, top)) for v in vs] for u in us]
    B = [[bm.verts.new(fn(u, v, bot)) for v in vs] for u in us]
    nu, nv = len(us), len(vs)
    for i in range(nu - 1):
        for j in range(nv - 1):
            bm.faces.new((T[i][j], T[i + 1][j], T[i + 1][j + 1], T[i][j + 1]))
            bm.faces.new((B[i][j], B[i][j + 1], B[i + 1][j + 1], B[i + 1][j]))
    edge = [(i, 0) for i in range(nu - 1)] + [(nu - 1, j) for j in range(nv - 1)] + \
           [(i, nv - 1) for i in range(nu - 1, 0, -1)] + [(0, j) for j in range(nv - 1, 0, -1)]
    for k in range(len(edge)):
        (i0, j0), (i1, j1) = edge[k], edge[(k + 1) % len(edge)]
        bm.faces.new((T[i0][j0], B[i0][j0], B[i1][j1], T[i1][j1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def lathe(profile, segments, closed=False):
    bm = kit.lathe(profile, segments=segments, closed=closed)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def rrect(hx, hy, rc, nx, ny, kc):
    """A rounded rectangle about the origin: corners of rc in kc steps, nx and ny points inside
    each straight edge. The same count of points for any size, anticlockwise."""
    rc = max(0.004, min(rc, hx - 0.002, hy - 0.002))
    cx, cy = hx - rc, hy - rc
    pts = []
    corners = [(cx, cy), (-cx, cy), (-cx, -cy), (cx, -cy)]
    for q, (ox, oy) in enumerate(corners):
        for k in range(kc + 1):
            a = (q + k / kc) * PI / 2
            pts.append((ox + rc * math.cos(a), oy + rc * math.sin(a)))
        nxt = corners[(q + 1) % 4]
        n = nx if q % 2 == 0 else ny
        a1 = (q + 1) * PI / 2
        p0 = (ox + rc * math.cos(a1), oy + rc * math.sin(a1))
        p1 = (nxt[0] + rc * math.cos(a1), nxt[1] + rc * math.sin(a1))
        for k in range(1, n + 1):
            f = k / (n + 1)
            pts.append((p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f))
    return pts


def ring_of(fn, centre, hx, hy, rc, counts, profile):
    """A frame round a rounded rectangle on a surface fn(u, v, lift): profile is (inset, lift)
    points, a closed section; each becomes a ring at that inset."""
    rings = []
    for d, lift in profile:
        rings.append([fn(centre[0] + x, centre[1] + y, lift)
                      for x, y in rrect(hx - d, hy - d, rc - d, *counts)])
    return solid(rings, closed_path=True)


def sweep(fn, path, profile):
    """A bar along path (values of the surface's v) of profile (du, lift) points, a closed
    section; fn(v, du, lift) gives the point."""
    return solid([[fn(v, du, lift) for du, lift in profile] for v in path])


def on_axis(bm, at, normal, up=(0, 1, 0)):
    """A shape built about the y axis (y out of the surface) set at at facing normal."""
    kit.turn(bm, 'x', 90)
    return shipkit.place(bm, at, normal, up) or bm


def line(a, b, n):
    return [a + (b - a) * k / n for k in range(n + 1)]


###############
# Glass set into depth
###############

def porthole(stand, at, normal, r, base=0.05, sides=16):
    """The side door's window: a thin cream bead between two ink lines, pitched to the fitted shoulder."""
    centre = Vector(at) + Vector(normal) * (.035 - base)
    axis = Vector((math.copysign(.786, normal[0]), .617, normal[2])).normalized()
    seat = -.023
    def set_ring(key, profile):
        ring = lathe([(width * r, lift + seat) for width, lift in profile], sides, closed=True)
        stand.add('body', key, on_axis(ring, centre, axis), smooth=55)

    set_ring('ink', [(1.19,-.115),(1.16,.024),(.72,.018),(.71,-.052)])
    set_ring('rim', [(1.065,.022),(1.015,.039),(.963,.021)])
    # A short aperture on the side-door face avoids the handle.
    radius, lift = .76*r, .018
    glass = lathe([(0.,lift), (radius,lift), (radius,-lift), (0.,-lift)], sides)
    stand.add('body', 'glass', on_axis(glass, centre, axis), smooth=30, near=True)


def portholes(stand):
    # The cabin's are turned after the fit, on the finished shoulder (cabin_ports).
    for side in (1, -1):
        porthole(stand, M.flank(-0.182, 5.30, side, 0.05), M.flank_normal(-0.182, 5.30, side), M.SIDE_DOOR['window'])


# The rooms' portholes, where the page has them (shape.js PORTS.at): across, up, along.
CABIN = ((2.178, 5.105, 4.303), (2.264, 5.056, 3.202), (2.308, 5.052, 2.101), (2.31, 5.051, 1.0))


def crisp(bm, degrees=50):
    """Splits a shape along its edges sharper than degrees, so a smooth shade keeps its creases."""
    sharp = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0.) > math.radians(degrees)]
    if sharp:
        bmesh.ops.split_edges(bm, edges=sharp)
    return bm


def cabin_ports(shell):
    """The cabin portholes of the port flank, turned in finished hull metres on the fitted shoulder
    (shell: the finished skin, a BVH); blades.install mirrors them to starboard.

    Forward, the shoulder is drawn in past the rooms' portholes by up to 15 cm, and a pane kept at
    the room's wall stands off the skin on a stalk. Each is set on the skin instead: on the line through
    the room's porthole out from the hull's long axis, its middle 3 cm off where that line meets the
    skin. The bezel is a dark collar whose skirt goes into the skin, a cream bead on it and the pane
    inside, pitched as the stills have the panes (01, 46).
    """
    sides = 24 if getattr(kit, 'FAR', None) is None else 10
    r = M.PORTS['r'] * .855
    seat = -.009
    parts = []
    for x, y, z in CABIN:
        room = Vector((x, y, z))
        out = Vector((x, y - M.stripe_y(z), 0.)).normalized()
        hit = shell.ray_cast(room + out, -out)[0]
        if hit is None or (hit - room).length > .5:
            raise ValueError(f'no skin under the porthole at z {z}')
        centre = hit + out * .03
        axis = Vector((.786, .617, M.flank_normal(z, y, 1)[2])).normalized()
        print('PORT', z, 'in by', round((room - hit).dot(out), 3), flush=True)

        def ring(key, profile):
            shape = lathe([(width * r, lift + seat) for width, lift in profile], sides, closed=True)
            parts.append((key, crisp(on_axis(shape, centre, axis))))

        ring('ink', [(1.19,-.115), (1.16,.024), (.765,.018), (.745,-.052)])
        ring('rim', [(1.07,.022), (.995,.046), (.90,.021)])
        # The pane lies inside the bead, over the collar and under the bead's crown: the page draws it as it is.
        radius = .915 * r
        pane = lathe([(0.,.022), (radius,.022), (radius,-.03), (0.,-.03)], sides)
        parts.append(('glass', on_axis(pane, centre, axis)))
    return parts


###############
# Grilles
###############

def grilles(stand):
    # Nine narrow dark slots per side. The cream field between them is broad
    # on 01 and 05. Lean the mouths forward and raise their leading lips.
    cz, cy = -3.59, 4.67
    hz, hy = 1.53, .400
    for side in (1, -1):
        def fn(z, y, lift, side=side):
            # Extrude across the beam. A skin-normal offset also moves
            # the top edge up, leaving a gap at the sill on the tight bend.
            x, h, run = M.flank(z + .105*(y-cy), y + .039*(z-cz), side)
            return x + side*lift, h, run

        def bezel(paint, profile):
            rim = ring_of(fn, (cz, cy), hz, hy, .144, (6, 2, 3), profile)
            stand.add('body', paint, rim, smooth=42)

        bezel('ink', [(0., -.055), (0., .091), (.056, .156)])
        bezel('grille', [(.036, .102), (.052, .169), (.104, .166), (.132, .108)])
        field = slab(fn, line(cz-hz+.077, cz+hz-.077, 8),
                     line(cy-hy+.080, cy+hy-.080, 3), .150, -.042)
        stand.add('body', 'grille', field)
        # A narrow bent return catches a strip of light on each slat.
        for slot in line(cz-hz+.30, cz+hz-.30, 10):
            def blade(y, dz, lift):
                bow = .055*((y-cy)/hy)**2
                return fn(slot + dz + bow, y, lift)

            path = line(cy-hy+.153, cy+hy-.133, 3)
            vent = sweep(blade, path, [(-.057,.085), (-.048,.187), (.028,.18), (.034,.085)])
            stand.add('body', 'dark', vent, smooth=35)
            lip = sweep(blade, path, [(.017,.091), (.033,.192), (.075,.091)])
            stand.add('body', 'cream', lip, smooth=40)
        sill = sweep(lambda z, dy, lift: fn(z, cy-hy+dy, lift),
                     line(cz-hz+.13, cz+hz-.13, 8),
                     [(.044,.104), (.060,.189), (.095,.177)])
        stand.add('body', 'bronze', sill)


###############
# Turret and gun
###############

def tube_along(profile, p0, p1, sides, closed=False):
    bm = lathe(profile, sides, closed)
    d = Vector(p1) - Vector(p0)
    shipkit.along(bm, d)
    kit.move(bm, *p0)
    return bm


def turret():
    """Turn the stepped cupola and its banded gun in finished hull metres."""
    parts = []

    def mount(paint, shape):
        parts.append((paint, shape))

    z, y = 3.10, 5.88

    def tier(paint, profile, sides=20):
        shape = kit.lathe([(r*1.19,h*1.08) for r,h in profile], segments=sides)
        mount(paint, kit.move(shape, 0., y, z))

    # Each tier ends on its neighbour's first ring. Shared cuts give the
    # bearing black returns without laying a second skin over the green.
    tier('dark', [(.81,-.34), (.91,-.126), (.882,.004)])
    tier('fin', [(.882,.004), (.86,.046), (.737,.081)])
    tier('neck', [(.737,.081), (.736,.14), (.681,.171)])
    tier('fin', [(.681,.171), (.631,.243), (.535,.294)])
    tier('dark', [(.535,.294), (.537,.32), (.499,.32)])
    tier('cream', [(.499,.32), (.477,.384), (.358,.401)])
    tier('dark', [(.358,.401), (.335,.423), (.316,.421)])
    tier('dome_glass', [(.316,.421), (.31,.515), (.236,.642),
                        (.121,.695), (0.,.748)])
    tier('metal', [(.016,.73), (.012,.944), (0.,.944)], 6)
    mount('cream', kit.ball(.022, at=(0., y+1.0195, z), segments=6, rings=4))

    root = Vector((0., 5.998, 3.995))
    mouth = Vector((.19, 6.553, 5.63))
    axis = (mouth-root).normalized()
    mount('dark', kit.ball(.158, at=root, segments=12, rings=5))

    def barrel(paint, profile, sides=12):
        shape = kit.lathe(profile, segments=sides)
        shipkit.along(shape, axis)
        mount(paint, kit.move(shape, *root))

    barrel('dark', [(.108,.096), (.105,.215), (.057,.245), (.061,.62)])
    barrel('gun', [(.061,.62), (.127,.675), (.145,1.178)])
    for distance in (.688, .789, .890, .991, 1.092):
        radius = .145 + .035*(distance-.688)
        barrel('dark', [(radius-.028,distance), (radius,distance+.017),
                        (radius,distance+.054), (radius-.028,distance+.064)])
    barrel('metal', [(.145,1.178), (.171,1.206), (.171,1.272), (.135,1.286)])
    barrel('dark', [(.135,1.286), (.143,1.323)])
    length = (mouth-root).length
    barrel('gun', [(.143,1.323), (.188,length-.061)])
    barrel('dark', [(.188,length-.061), (.196,length), (.162,length+.008)])
    barrel('metal', [(.162,length+.008), (.119,length+.008)])
    barrel('dark', [(.119,length+.008), (.103,length-.155), (0.,length-.155)])

    return parts


###############
# The spine
###############

def roof(x, z, lift):
    return M.on_top(x, z, lift)


def spine(stand):
    zv = M.SPINE['vent']
    stand.add('body', 'cream', ring_of(roof, (0.0, zv), 0.445, 0.405, 0.06, (3, 3, 3),
                                       [(0.0, -0.03), (0.008, 0.12), (0.08, 0.12), (0.09, -0.03)]), smooth=40)
    stand.add('body', 'dark', slab(roof, line(-0.37, 0.37, 3), line(zv - 0.33, zv + 0.33, 2), 0.045, -0.03))
    half_round = [(0.036 * math.cos(a), 0.075 + 0.036 * math.sin(a)) for a in (0.0, 0.8, PI - 0.8, PI)] + [(-0.036, 0.03), (0.036, 0.03)]
    for k in range(5):
        zk = zv + (k - 2) * 0.14
        stand.add('body', 'metal', sweep(lambda x, dz, lift, zk=zk: roof(x, zk + dz, lift), line(-0.38, 0.38, 2), half_round), smooth=50)
    xp, zp = -0.45, M.SPINE['panel']
    stand.add('body', 'cream', panel(roof, (xp, zp), 0.295, 0.485, 0.05))
    cap = kit.ball(0.07, segments=8, rings=4, squash=(1.0, 0.35, 1.4))
    kit.move(cap, *roof(xp, zp + 0.15, 0.05))
    stand.add('body', 'metal', cap)
    hook = [(0.07, -0.03), (0.05, 0.08), (0.0, 0.15), (-0.07, 0.18), (-0.11, 0.165), (-0.06, 0.12), (-0.02, 0.06), (-0.05, -0.03)]
    for z_hook in (-0.45, -0.14, 0.17):
        kit_offset = roof(0.37, z_hook, 0.014)
        stand.add('body', 'metal', kit.box(0.084, 0.04, 0.154, at=kit_offset))
    for zh in (-0.45, -0.14, 0.17):
        bm = kit.extrude(hook, 0.035, bevel=0.0, plane='zy')
        kit.move(bm, *roof(0.37, zh, 0.0))
        stand.add('body', 'dark', bm, smooth=30)
    zb = M.SPINE['band']
    band = [(-0.185, -0.02), (-0.185, 0.012), (-0.172, 0.025), (0.172, 0.025), (0.185, 0.012), (0.185, -0.02)]
    stand.add('body', 'fin', sweep(lambda a, dz, lift: M.skin(zb + dz, a, lift), line(PI / 2 - 0.5, PI / 2 + 0.5, 6), band), smooth=40)
    zh = M.SPINE['hatch']
    yh = M.roof_at(0.0, zh)

    def at_hatch(bm):
        kit.move(bm, 0.0, yh, zh)
        return bm
    stand.add('body', 'fin', at_hatch(lathe([(0.70, -0.043), (0.69, 0.082), (0.52, 0.242), (0.44, 0.235)], 24, closed=True)), smooth=40)
    stand.add('body', 'cream', at_hatch(lathe([(0.51, 0.218), (0.52, 0.257), (0.423, 0.255), (0.407, 0.199)], 24, closed=True)), smooth=50)
    stand.add('body', 'dark', at_hatch(lathe([(0.0, -0.03), (0.41, -0.03), (0.435, 0.224), (0.0, 0.224)], 24)))
    stand.add('body', 'metal', at_hatch(lathe([(0.422, 0.165), (0.424, 0.205),
                                                   (0.401, 0.208), (0.401, 0.165)], 24, closed=True)))
    stand.add('body', 'metal', kit.box(0.34, 0.085, 0.095, at=(0.0, yh + 0.247, 0.97), bevel=0.01))
    stand.add('body', 'metal', kit.box(0.12, 0.07, 0.05, at=(0.0, yh + 0.2, zh + 0.55), bevel=0.008))


def panel(fn, centre, hx, hy, proud):
    """A raised plate on a surface: chamfered rim, flat-on-the-curve top on a grid."""
    cx, cz = centre
    xs, zs = line(cx - hx, cx + hx, 3), line(cz - hy, cz + hy, 4)
    top = slab(fn, xs, zs, proud, -0.03)
    return top


###############
# The bubble lid
###############

def lid(stand):
    px, py, pz = 0.0, 6.421, 1.45
    for x in (-0.13, 0.13):
        yoke = lathe([(0.04, -0.026), (0.074, -0.018), (0.074, 0.018), (0.04, 0.026)], 12, closed=True)
        kit.turn(yoke, 'z', 90)
        kit.move(yoke, x, py, pz - 0.44)
        stand.add('hatch', 'metal', yoke, smooth=40)
    ring = lathe([(0.478, 0.0), (0.468, 0.04), (0.443, 0.0)], 24, closed=True)
    kit.move(ring, px, py, pz)
    stand.add('hatch', 'metal', ring, smooth=40)
    rd, hd = M.HATCH['lid'], M.HATCH['lid'] * 0.016
    prof = [(0.0, 0.03)] + [(rd * math.cos(a), 0.03 + hd * math.sin(a)) for a in (0.0, 0.62, 1.15)] + [(0.0, 0.03 + hd)]
    dome = lathe(prof, 24)
    kit.move(dome, px, py, pz)
    stand.add('hatch', 'lid_glass', dome, smooth=60)
    stand.add('hatch', 'bronze', kit.box(0.25, 0.058, 0.10, at=(0.0, py + 0.02, 1.055), bevel=0.008))


def build(stand):
    # The windscreen is cut after fitting the shell in sections.fit.
    portholes(stand)
    grilles(stand)
    spine(stand)
    lid(stand)
