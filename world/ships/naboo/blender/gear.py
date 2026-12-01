# Naboo Royal Starship: the landing gear and its bays. Three legs, one under the forward body to
# starboard of the ramp (gear_nose) and one under each engine pod (gear_port, gear_star), each a
# hip > knee > ankle chain folding in one plane of constant x, after frames 04, 08, 10 and 17:
# a box-section upper link and shin with pressed channels in their side faces (two rounded rails
# round a sunk web), a hip trunnion in bearing blocks, clevis and tongue joints with pins, heads
# and retaining rings at knee and ankle, a boat-shaped chrome ski with a raised spine, an
# down-curving blade from a raised heel spur to a pointed claw on the deck, and on the hull an oval
# bay: a chrome housing faired into the skin (the skin is not cut) with a 2.5 cm lip, a dark well
# BAY_D deep inside it with a floor, two ribs and the trunnion's bearing blocks, and two curved
# doors 2 cm thick hanging open on hinge knuckles with a rib inside. The nose bay carries the
# strut lamp (hull.js receiver()). The housing's flared top is sunk 12 mm into the skin and is
# open (hot pink seen from above in an --only render; the skin hides it on the whole ship).
#
# Frame (world/ships/contract.md): metres, +z the nose, +y up, deck y = 0, +x port.
# Nodes: '<leg>' (hip: upper link, trunnion, cheeks of the knee's clevis, hydraulic line),
# '<leg>_shin' (knee: shin, knee tongue and pin, ankle tongue, the ram's shin lug),
# '<leg>_shoe' (ankle: ski, its clevis and the ankle pin), 'body' (bays, bearing blocks, the
# ram's anchor lug, the strut lamp). Every point comes from measures.LEGS and is not moved.
#
# For the page:
# - no face here is left free for livery (the ship carries none).
# - the ram the page draws runs from M.RAM['anchor'] off each hip (a lug sits there, node body)
#   to the shin 57 % of the way from knee to ankle at x + M.RAM['side'] (a lug sits there).
# - the strut lamp: lens base at (nose hip x, nose hip y - 0.09 - 0.02, nose hip z + 0.29),
#   facing -y, radius 0.084, its crest 0.058 under that, paint 'lamp'.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

SEG = 24                                                    # sides of every round joint part


def sweep(rings):
    """A closed solid over rings of points (each the same count), capped at both ends."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(rings[0])
    for a, b in zip(vs, vs[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bm.faces.new(list(reversed(vs[0])))
    bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def superring(c, ax, av, hx, hv, n, segs):
    """Points of a superellipse section about c, hx along ax and hv along av."""
    out = []
    for j in range(segs):
        a = math.tau * j / segs
        ca, sa = math.cos(a), math.sin(a)
        px = math.copysign(abs(ca) ** (2 / n), ca) * hx
        pv = math.copysign(abs(sa) ** (2 / n), sa) * hv
        out.append(c + ax * px + av * pv)
    return out


def link(p0, p1, w0, t0, w1, t1, bow, s0=0.0, s1=1.0, steps=4):
    """A box-section arm in a plane of constant x from p0 to p1, bowed aft by bow: two rounded
    rails along its edges in 'satin' and a web between them sunk 12 mm under their side faces
    (the pressed channel) in 'recess'. w is the width in the plane, t the thickness across x."""
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    length = d.length
    d.normalize()
    e = Vector((0, -d.z, d.y))
    if e.z > 0:
        e = -e
    ax = Vector((1, 0, 0))
    rails = [[], []]
    web = []
    for i in range(steps):
        s = s0 + (s1 - s0) * i / (steps - 1)
        c = p0 + d * (length * s) + e * (bow * math.sin(math.pi * s))
        tan = d * length + e * (bow * math.pi * math.cos(math.pi * s))
        tan.normalize()
        nv = Vector((0, -tan.z, tan.y))
        if nv.dot(e) < 0:
            nv = -nv
        w = w0 + (w1 - w0) * s
        t = t0 + (t1 - t0) * s
        rw = 0.036
        for k, sign in enumerate((1, -1)):
            rails[k].append(superring(c + nv * (sign * (w / 2 - rw)), ax, nv, t / 2, rw, 3.0, 8))
        web.append(superring(c, ax, nv, t / 2 - 0.012, w / 2 - rw, 4.0, 8))
    return {'rails': kit.join(sweep(rails[0]), sweep(rails[1])), 'web': sweep(web)}


AXES = {'x': Vector((1, 0, 0)), 'y': Vector((0, 1, 0)), 'z': Vector((0, 0, 1))}


def rod(at, axis, prof, segs=16):
    """A round solid about axis (a letter or a vector) through at: prof is [(offset along it, radius)]."""
    d = (AXES[axis] if isinstance(axis, str) else Vector(axis)).normalized()
    u = d.orthogonal().normalized()
    v = d.cross(u)
    at = Vector(at)
    return sweep([[at + d * o + (u * math.cos(math.tau * j / segs) + v * math.sin(math.tau * j / segs)) * r for j in range(segs)] for o, r in prof])


def cyl_x(r, length, at, ch=0.0, segs=16):
    """A cylinder along x, its ends chamfered by ch."""
    h = length / 2
    prof = [(-h, r - ch), (-h + ch, r), (h - ch, r), (h, r - ch)] if ch else [(-h, r), (h, r)]
    return rod(at, 'x', prof, segs)


def pin(at, r, length, cap=True):
    """A through pin along x: shaft and head and retaining ring in 'edge', a cap in 'fitting'."""
    at = Vector(at)
    edge = kit.join(cyl_x(r, length, at, segs=8),
                    cyl_x(r * 1.45, 0.022, at + Vector((length / 2, 0, 0))),
                    cyl_x(r * 1.3, 0.012, at - Vector((length / 2 - 0.006, 0, 0))))
    if not cap:
        return edge, None
    return edge, cyl_x(r * 0.8, 0.024, at + Vector((length / 2 + 0.012, 0, 0)))


def cheek(pivot, toward, r, tail, half, x, thick, arc=9, chamfer=True):
    """A clevis cheek plate: round about the pin at pivot, its tail running tail metres toward
    toward (a unit vector in the plane) at half width, thick across x, middle at x."""
    pivot, u = Vector(pivot), Vector(toward).normalized()
    v = Vector((0, -u.z, u.y))
    pts = []
    for i in range(arc):
        a = math.radians(75 + 210 * i / (arc - 1))
        pts.append(pivot + u * (r * math.cos(a)) + v * (r * math.sin(a)))
    pts += [pivot + u * tail - v * half, pivot + u * tail + v * half]
    mid = sum(pts, Vector()) / len(pts)
    inset = [p + (mid - p).normalized() * 0.006 for p in pts]
    h = thick / 2
    layers = [(-h, inset), (-h + 0.006, pts), (h - 0.006, pts), (h, inset)] if chamfer else [(-h, pts), (h, pts)]
    return sweep([[Vector((x + dx, p.y, p.z)) for p in ring] for dx, ring in layers])


def fasteners(pivot, toward, x, r, angles=(40, 180, 320)):
    """Four bolt heads on a cheek's outer face round the pin."""
    pivot, u = Vector(pivot), Vector(toward).normalized()
    v = Vector((0, -u.z, u.y))
    heads = []
    for a in angles:
        p = pivot + u * (r * math.cos(math.radians(a))) + v * (r * math.sin(math.radians(a)))
        heads.append(cyl_x(0.013, 0.014, (x, p.y, p.z), segs=6))
    return kit.join(*heads)


def lower_surface(leg):
    """The hull's underside where the leg leaves it: f(x, z) -> y."""
    if leg['on_pod']:
        px = math.copysign(M.POD_X, leg['hip'][0])
        return lambda x, z: M.POD_Y - math.sqrt(max(M.pod_r(z) ** 2 - (x - px) ** 2, 1e-6))
    return M.under


def on(f, x, z, off):
    """The point on the underside f at (x, z) raised off along its outward (downward) normal."""
    e = 0.01
    dx = (f(x + e, z) - f(x - e, z)) / (2 * e)
    dz = (f(x, z + e) - f(x, z - e)) / (2 * e)
    l = math.sqrt(dx * dx + 1 + dz * dz)
    n = Vector((dx / l, -1 / l, dz / l))
    return Vector((x, f(x, z), z)) + n * off, n


def vpt(f, x, z, dy):
    """The point on the underside f at (x, z) moved dy straight up (negative: down, out of the hull)."""
    return Vector((x, f(x, z) + dy, z))


def oval(f, cx, cz, r, dy, segs):
    return [vpt(f, cx + r[0] * math.cos(math.tau * j / segs), cz + r[1] * math.sin(math.tau * j / segs), dy) for j in range(segs)]


def loop(rings):
    """A closed solid over rings of points joined in a cycle (last back to first): a torus-like wall."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(rings[0])
    for a in range(len(rings)):
        b = (a + 1) % len(rings)
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((vs[a][j], vs[a][k], vs[b][k], vs[b][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bar(p0, p1, u, hu, hv):
    """A thin straight bar from p0 to p1, hu across u and hv across the third axis."""
    p0, p1, u = Vector(p0), Vector(p1), Vector(u).normalized()
    v = (p1 - p0).normalized().cross(u).normalized()
    sec = [u * hu + v * hv, -u * hu + v * hv, -u * hu - v * hv, u * hu - v * hv]
    return sweep([[p0 + q for q in sec], [p1 + q for q in sec]])


BAY_R = (0.33, 0.52)                                        # the opening's half width across x and half length along z
BAY_D = 0.24                                                # how far the bay's housing stands under the skin: the well's depth
BAY_SEG = 16                                                # sides of the housing's oval


def door(f, cx, cz, side, rx, length):
    """A bay door hanging open from a hinge along one long side of the opening: a curved piece of
    skin 2 cm thick bowed outward, its ends drawn in, with a stiffening rib inside and two knuckles."""
    hx = cx + side * (rx + 0.012)
    a = math.radians(18)
    dirv = Vector((side * math.sin(a), -math.cos(a), 0))     # from the hinge down and out
    perp = Vector((side * math.cos(a), math.sin(a), 0))      # the door's outer side
    w, bow, k = 0.27, 0.035, 4
    rings = []
    for zf, wf in ((-1, 0.72), (-0.62, 1.0), (0.62, 1.0), (1, 0.72)):
        z = cz + zf * length / 2
        h = Vector((hx, f(hx, z) - BAY_D + 0.01, z))
        mid = [h + dirv * (w * wf * t / (k - 1)) + perp * (bow * math.sin(math.pi * t / (k - 1))) for t in range(k)]
        rings.append([p + perp * 0.01 for p in mid] + [p - perp * 0.01 for p in reversed(mid)])
    skin = sweep(rings)
    h0 = Vector((hx, f(hx, cz) - BAY_D + 0.01, cz))
    rp = h0 + dirv * (w * 0.5) + perp * (bow - 0.02)
    rib = bar(rp - Vector((0, 0, length * 0.38)), rp + Vector((0, 0, length * 0.38)), perp, 0.012, 0.012)
    knuckles = kit.join(*[rod(Vector((hx, f(hx, cz + o) - BAY_D + 0.01, cz + o)), 'z', [(-0.05, 0.016), (0.05, 0.016)], 6)
                          for o in (-length * 0.3, length * 0.3)])
    return skin, rib, knuckles


def bay(stand, leg):
    """The bay the leg comes out of: a chrome housing faired into the skin with a 2.5 cm lip, a dark
    well BAY_D deep inside it with a floor, two ribs and the trunnion's bearing blocks, two doors open."""
    hip = Vector(leg['hip'])
    f = lower_surface(leg)
    cx, cz = hip.x, hip.z + 0.02
    rx, rz = BAY_R
    n = BAY_SEG
    fair = loop([oval(f, cx, cz, (rx * 1.3, rz * 1.16), 0.012, n),          # sunk into the skin, flared
                 oval(f, cx, cz, (rx, rz), -BAY_D, n),                       # the lip's outer edge
                 oval(f, cx, cz, (rx - 0.025, rz - 0.025), -BAY_D, n),       # the lip's inner edge
                 oval(f, cx, cz, (rx - 0.025, rz - 0.025), -BAY_D + 0.05, n)])
    stand.add('body', 'chrome', fair)
    wi = (rx - 0.03, rz - 0.03)
    wo = (rx - 0.045, rz - 0.045)
    well = sweep([oval(f, cx, cz, wi, 0.0, n), oval(f, cx, cz, wi, -BAY_D + 0.03, n),       # first cap: the well's floor
                  oval(f, cx, cz, wo, -BAY_D + 0.03, n), oval(f, cx, cz, wo, 0.02, n)])   # last cap: hidden in the hull
    stand.add('body', 'recess', well)
    ribs = [bar(vpt(f, cx - wo[0] + 0.01, cz + o, -0.02), vpt(f, cx + wo[0] - 0.01, cz + o, -0.02), Vector((0, 0, 1)), 0.018, 0.035)
            for o in (-0.27, 0.3)]
    yb = hip.y - 0.075
    blocks = [kit.box(0.05, 0.13, 0.24, at=(hip.x + s * 0.235, yb, hip.z), bevel=0.0) for s in (1, -1)]
    stand.add('body', 'fitting', kit.join(*ribs, *blocks))
    for side in (1, -1):
        skin, rib, kn = door(f, cx, cz, side, rx, rz * 1.7)
        stand.add('body', 'chrome', skin)
        stand.add('body', 'fitting', rib)
        stand.add('body', 'edge', kn)
    a = hip + Vector(M.RAM['anchor'])
    stand.add('body', 'fitting', kit.box(0.06, 0.1, 0.1, at=(a.x, a.y + 0.03, a.z), bevel=0.0))


def ski(leg):
    """The ski foot: a long blade from a raised heel spur past the ankle, its top curving down aft to
    a pointed claw on the deck, a raised spine along it and tread strips under its sides."""
    x = leg['hip'][0]
    heel, toe = leg['heel_z'], leg['toe_z']
    span = heel - toe
    stations = [                                            # (fraction heel to toe, half width, bottom y, top y)
        (0.0, 0.05, 0.075, 0.115), (0.06, 0.13, 0.02, 0.135), (0.16, 0.175, -0.004, 0.135), (0.36, 0.17, -0.004, 0.105),
        (0.56, 0.14, -0.004, 0.082), (0.75, 0.09, -0.004, 0.058), (0.9, 0.04, -0.004, 0.032), (1.0, 0.006, -0.004, 0.0),
    ]
    rings = [superring(Vector((x, (b + t) / 2, heel - span * s)), Vector((1, 0, 0)), Vector((0, 1, 0)), hw, (t - b) / 2, 2.6, 10)
             for s, hw, b, t in stations]
    shoe = sweep(rings)
    spine = [(0.08, 0.03, 0.14), (0.4, 0.035, 0.11), (0.72, 0.022, 0.07), (0.9, 0.01, 0.04)]
    spine_rings = [superring(Vector((x, y - 0.012, heel - span * s)), Vector((1, 0, 0)), Vector((0, 1, 0)), hw, 0.025, 3.0, 8) for s, hw, y in spine]
    shoe = kit.join(shoe, sweep(spine_rings))
    treads = kit.join(*[kit.box(0.035, 0.018, span * 0.45, at=(x + side * 0.12, 0.005, heel - span * 0.38), bevel=0.0) for side in (1, -1)])
    return shoe, treads


def leg(stand, name, leg):
    hip, knee, ankle = (Vector(leg[k]) for k in ('hip', 'knee', 'ankle'))
    x = hip.x
    up = link(hip, knee, 0.32, 0.27, 0.26, 0.24, 0.15 if leg['on_pod'] else 0.12, 0.05, 0.9)
    stand.add(name, {'rails': 'satin', 'web': 'recess'}, up)
    stand.add(name, 'satin', cyl_x(0.11, 0.42, hip, segs=16))
    back = (hip - knee).normalized()
    cheeks = kit.join(*[cheek(knee, back, 0.13, 0.28, 0.125, x + s * 0.135, 0.03, arc=7) for s in (1, -1)])
    stand.add(name, 'satin', cheeks)
    stand.add(name, 'edge', kit.join(fasteners(knee, back, x + 0.153, 0.095, (50, 310)), fasteners(knee, back, x - 0.153, 0.095, (50, 310))))
    side_pt = lambda s: hip + (knee - hip) * s + Vector((0.14, 0, 0))
    stand.add(name, 'edge', kit.tube([tuple(side_pt(s)) for s in (0.15, 0.45, 0.8)], 0.012, segments=6, steps=2))
    d = (knee - hip).normalized()
    stand.add(name, 'fitting', kit.join(*[rod(side_pt(s), d, [(-0.015, 0.02), (0.015, 0.02)], 6) for s in (0.3, 0.65)]))

    shin = name + '_shin'
    lo = link(knee, ankle, 0.26, 0.21, 0.17, 0.17, 0.05, 0.08, 0.92)
    stand.add(shin, {'rails': 'satin', 'web': 'recess'}, lo)
    stand.add(shin, 'satin', cyl_x(0.105, 0.2, knee, segs=SEG))
    e, c = pin(knee, 0.045, 0.34)
    stand.add(shin, 'edge', e)
    stand.add(shin, 'fitting', c)
    stand.add(shin, 'satin', cyl_x(0.08, 0.17, ankle, segs=16))
    r = knee + (ankle - knee) * 0.57
    stand.add(shin, 'fitting', kit.box(0.06, 0.08, 0.09, at=(x + 0.107, r.y, r.z), bevel=0.0))

    shoe = name + '_shoe'
    s, treads = ski(leg)
    stand.add(shoe, 'chrome', s)
    stand.add(shoe, 'edge', treads)
    down = Vector((0, -1, 0.0))
    stand.add(shoe, 'satin', kit.join(*[cheek(ankle, down, 0.095, 0.12, 0.085, x + sg * 0.1, 0.03, arc=7, chamfer=False) for sg in (1, -1)]))
    e, _ = pin(ankle, 0.035, 0.26, cap=False)
    stand.add(shoe, 'edge', e)


def lamp(stand, hip):
    at = Vector(hip) + Vector((0, -0.09, 0.29))
    stand.add('body', 'fitting', rod(at, 'y', [(0.04, 0.10), (-0.03, 0.115)], 16))
    stand.add('body', 'lamp', rod(at, 'y', [(-0.02, 0.084), (-0.045, 0.062), (-0.058, 0.02)], 16))


def build(stand):
    for name, l in M.LEGS.items():
        bay(stand, l)
        leg(stand, name, l)
    lamp(stand, M.LEGS['gear_nose']['hip'])
