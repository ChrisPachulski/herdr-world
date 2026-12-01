# The Wasp's gear and the ground crew's clutter: the three legs of the short tricycle gear (oleo
# sleeve, chromed piston, torque links, fork or spat, wheel), their six doors hanging open, the
# landing lamp on the nose leg, a pair of roped chocks at each wheel, and the remove-before-flight
# covers (intake plugs, pitot sleeve, gear pins) with their red streamers. Built parked: legs down,
# tyres sunk 1 cm in the deck, doors hanging open about 11.5 degrees out from straight down (each is
# built shut against its well and turned open by the opposite of POSES['gear-up'], so the pose
# shuts it flush). Frame: metres, +z the nose, +y up, deck y 0, +x port; ship coordinates.
#
# For the page:
# - the landing lamp's lens: middle (0, 0.55, 2.305), 0.036 radius, facing +z (glow there).
# - each streamer: a flat strip about 0.36 x 0.05 m, faces toward +-x; its top at the pin's ring
#   (M.PINS + (0.10 outboard, 0, 0)), at the pitot sleeve's back (0, 1.09, 3.80) and under each
#   plug's handle (+-3.40, 1.30, 2.13); free for lettering if the page wants it.
# - no other flat face is left for markings.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

NOSE = M.GEAR['nose']
MAIN = M.GEAR['main']
SPLAY = M.DOOR_SPLAY


def V(*p):
    return Vector(p[0] if len(p) == 1 else p)


def rod(p0, p1, r, seg=8, bevel=None):
    """A rod p0 to p1; chamfered ends only when bevel is given (a plain one is 4 * seg triangles)."""
    if bevel:
        return shipkit.beam(tuple(p0), tuple(p1), r, segments=seg, bevel=bevel)
    a, b = V(p0), V(p1)
    h = (b - a).length
    bm = kit.lathe([(0, -h / 2), (r, -h / 2), (r, h / 2), (0, h / 2)], seg)
    shipkit.along(bm, b - a)
    return kit.move(bm, *((a + b) / 2))


def bar(p0, p1, w, d=None):
    """A plain box-section arm p0 to p1, w by d across (12 triangles): links, fork legs, hinge arms."""
    a, b = V(p0), V(p1)
    bm = kit.box(w, (b - a).length, d or w, bevel=0.0)
    shipkit.along(bm, b - a)
    return kit.move(bm, *((a + b) / 2))


def ribbon(points, across, width, thick):
    """A closed thin strip along points, width along across, thick across both."""
    pts = [V(p) for p in points]
    a = V(across).normalized()
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        w = (a - t * a.dot(t)).normalized()
        n = t.cross(w).normalized()
        rings.append([bm.verts.new(p + w * sx * width / 2 + n * sy * thick / 2) for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1))])
    for lo, hi in zip(rings, rings[1:]):
        for j in range(4):
            k = (j + 1) % 4
            bm.faces.new((lo[j], lo[k], hi[k], hi[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def streamer(top, side, length=0.36):
    """A red remove-before-flight streamer hanging from top, a little curled, its face toward x."""
    x, y, z = top
    pts = [(x + side * 0.004 * math.sin(k * 1.3), y - length * k / 3, z + 0.012 * math.sin(k * 1.1)) for k in range(4)]
    return ribbon(pts, (0, 0, 1), 0.05, 0.003)


# ---- wheels -----------------------------------------------------------------------------------

def wheel(c, r, w, segs, face=True, groove=True):
    """A tyre with rounded shoulders and a centre tread groove on a dished hub along x at c. face:
    the hub's bolt circle and lightening holes on both sides (the nose wheel; the mains hide theirs
    in the spat). {'rubber', 'metal', 'dark'}."""
    ri = r * 0.58
    h = w / 2
    tread = [(r, -h * 0.14), (r * 0.975, -h * 0.08), (r * 0.975, h * 0.08), (r, h * 0.14)] if groove else []
    prof = [(ri, -h * 0.80), (r * 0.80, -h), (r * 0.95, -h * 0.88), (r, -h * 0.52)] + tread + [(r, h * 0.52), (r * 0.95, h * 0.88), (r * 0.80, h), (ri, h * 0.80)]
    tyre = kit.lathe(prof, segs, closed=True)
    hub = kit.lathe([(0, -h * 0.62), (ri * 0.30, -h * 0.62), (ri * 0.42, -h * 0.45), (ri + 0.004, -h * 0.84),
                     (ri + 0.004, h * 0.84), (ri * 0.42, h * 0.45), (ri * 0.30, h * 0.62), (0, h * 0.62)], 10) if face else \
        kit.lathe([(ri * 0.5, -h * 0.84), (ri + 0.004, -h * 0.84), (ri + 0.004, h * 0.84), (ri * 0.5, h * 0.84)], 8, closed=True)
    metal, dark = [hub], []
    if face:
        for s in (-1, 1):
            for k in range(3):                                               # the bolt circle that splits the hub's halves
                a = math.tau * (k + 0.5) / 3
                q = V(ri * 0.36 * math.sin(a), 0, ri * 0.36 * math.cos(a))
                metal.append(rod(q + V(0, s * h * 0.50, 0), q + V(0, s * (h * 0.58 + 0.004), 0), 0.0045, 4))
            for k in range(3):                                               # three lightening holes in the dish
                a = math.tau * (k + 0.5) / 3
                q = V(ri * 0.70 * math.sin(a), 0, ri * 0.70 * math.cos(a))
                dark.append(rod(q + V(0, s * h * 0.62, 0), q + V(0, s * (h * 0.70), 0), ri * 0.14, 4))
    out = {'rubber': tyre, 'metal': kit.join(*metal)}
    if dark:
        out['dark'] = kit.join(*dark)
    for bm in out.values():
        kit.turn(bm, 'z', -90)
        kit.move(bm, *c)
    return out


def merge(into, more):
    for k, bm in more.items():
        into[k] = kit.join(into[k], bm) if k in into else bm
    return into


# ---- the nose leg ----------------------------------------------------------------------------

def nose_leg():
    top = V(M.NOSE_GEAR)
    ax, az = NOSE['at']
    r = NOSE['r']
    axle = V(ax, r - 0.01, az)
    d = axle - top
    P = lambda t: top + d * t
    y_at = lambda y: (top.y - y) / (top.y - axle.y)
    out = {}
    sleeve = kit.join(rod(P(-0.07), P(y_at(0.50)), 0.032, 8),
                      rod(P(-0.01), P(0.06), 0.039, 8),             # the trunnion collar in the well
                      rod(P(y_at(0.53)), P(y_at(0.49)), 0.038, 8),  # the gland nut at the sleeve's foot
                      rod(V(-0.05, top.y - 0.03, top.z), V(0.05, top.y - 0.03, top.z), 0.016, 6))
    t_crown = y_at(0.36)
    piston = rod(P(y_at(0.51)), P(t_crown), 0.021, 8)
    crown = kit.box(0.16, 0.034, 0.05, bevel=0.0)
    shipkit.along(crown, (0, 1, 0))
    kit.move(crown, *P(t_crown))
    fork = [crown]
    for s in (-1, 1):
        a0 = P(t_crown) + V(s * 0.068, 0, 0)
        fork.append(bar(a0, axle + V(s * 0.068, 0, 0), 0.016, 0.034))
    fork.append(rod(axle + V(-0.082, 0, 0), axle + V(0.082, 0, 0), 0.010, 6))
    nuts = [kit.cylinder(0.016, 0.012, at=tuple(axle + V(s * 0.084, 0, 0)), axis='x', segments=6, bevel=0.0) for s in (-1, 1)]
    fwd = V(0, -d.z, d.y).normalized()
    if fwd.z < 0:
        fwd = -fwd
    u, l = P(y_at(0.49)), P(t_crown - 0.02)
    knee = (u + l) / 2 + fwd * 0.07
    links = kit.join(bar(u, knee, 0.026, 0.012), bar(knee, l, 0.026, 0.012),
                     rod(knee + V(-0.018, 0, 0), knee + V(0.018, 0, 0), 0.007, 6))
    # the landing lamp: a bracket off the sleeve to a housing facing forward, M.LAMPS['landing']
    lamp = V(M.LAMPS['landing'])
    base = P(y_at(0.55))
    house = kit.join(kit.cylinder(0.042, 0.06, at=(lamp.x, lamp.y, lamp.z - 0.035), axis='z', segments=10, bevel=0.004),
                     rod(V(lamp.x, lamp.y, lamp.z - 0.013), V(lamp.x, lamp.y, lamp.z - 0.003), 0.046, 10))
    bracket = kit.join(rod(base, V(lamp.x, lamp.y - 0.01, lamp.z - 0.06), 0.008, 6),
                       rod(base + V(0, 0.025, 0), V(lamp.x, lamp.y + 0.02, lamp.z - 0.06), 0.007, 6))
    lens = kit.lathe([(0, -0.004), (0.036, -0.004), (0.036, 0.0), (0.03, 0.006), (0, 0.009)], 10)
    kit.turn(lens, 'x', 90)
    kit.move(lens, lamp.x, lamp.y, lamp.z - 0.004)
    out['strut'] = kit.join(sleeve, house, bracket, links)
    out['metal'] = kit.join(*fork, *nuts)
    out['bright'] = piston
    out['lens'] = lens
    merge(out, wheel(tuple(axle), r, NOSE['w'], 12, groove=False))
    return out


# ---- a main leg and its spat -------------------------------------------------------------------

SPAT_L, SPAT_NOSE = 0.86, 0.30          # the spat's length and how far its nose stands ahead of the axle
SPAT_W, SPAT_H, SPAT_Y = 0.088, 0.20, 0.26  # half-width, half-height, middle's height at the fullest section
SPAT_T = [0.0, 0.035, 0.10, 0.21, 0.38, 0.58, 0.79, 1.0]  # stations, nose to tail


def tear(t):
    """The spat's thickness at t (0 its nose, 1 its tail), 1 at the fullest: a symmetric aerofoil's."""
    return max(0.02, 2.969 * math.sqrt(t) - 1.26 * t - 3.516 * t * t + 2.843 * t ** 3 - 1.015 * t ** 4)


def shell(rings, th, segs=16, roll=0.003, segs_in=6):
    """A thick shell over rings (z, cy, half-width, half-height, phi), open under the bottom by phi
    either side, its open edges rolled; closed solid. The outside has segs round it, the inside (seen
    only from under) segs_in."""
    bm = bmesh.new()
    O, I, R = [], [], []

    def ring(n, z, cy, hw, hh, phi):
        out = []
        for j in range(n + 1):
            a = phi + (math.tau - 2 * phi) * j / n
            sx, sy = math.sin(a), math.cos(a)
            ex, ey = math.copysign(abs(sx) ** (2 / 2.3), sx), math.copysign(abs(sy) ** (2 / 2.3), sy)
            out.append(bm.verts.new((ex * hw, cy - ey * hh, z)))
        return out

    for z, cy, hw, hh, phi in rings:
        o = ring(segs, z, cy, hw, hh, phi)
        i = ring(segs_in, z, cy, max(0.002, hw - th), max(0.002, hh - th), phi)
        r = []
        for j, jj, sg in ((0, 0, -1), (segs, segs_in, 1)):                    # the rolled lip on each open edge
            m = (o[j].co + i[jj].co) / 2
            a = phi if sg < 0 else math.tau - phi
            r.append(bm.verts.new(m + V(-math.cos(a) * sg, -math.sin(a) * sg * 0, 0) * 0 + V(math.sin(a + sg * 1.57), -math.cos(a + sg * 1.57), 0) * roll * -1))
        O.append(o), I.append(i), R.append(r)
    for k in range(len(rings) - 1):
        for j in range(segs):
            bm.faces.new((O[k][j], O[k][j + 1], O[k + 1][j + 1], O[k + 1][j]))
        for j in range(segs_in):
            bm.faces.new((I[k][j + 1], I[k][j], I[k + 1][j], I[k + 1][j + 1]))
        for e, j, jj in ((0, 0, 0), (1, segs, segs_in)):
            bm.faces.new((O[k][j], O[k + 1][j], R[k + 1][e], R[k][e]))
            bm.faces.new((R[k][e], R[k + 1][e], I[k + 1][jj], I[k][jj]))
    for k in (0, len(rings) - 1):
        bm.faces.new(O[k] + [R[k][1]] + I[k][::-1] + [R[k][0]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def spat_rings(x0, z0, ts, grow=0.0, th=0.0):
    out = []
    for t in ts:
        z = z0 + SPAT_NOSE - SPAT_L * t
        k = tear(t)
        u = (z - z0) / 0.245
        phi = max(0.05, 1.0 * math.sqrt(max(0.0, 1 - u * u)))               # the cut-out: an ellipse in plan round the tyre
        cy = SPAT_Y + 0.035 * max(0.0, (t - 0.45) / 0.55) ** 1.4              # the tail lifts to a point
        out.append((z, cy, SPAT_W * k + grow, SPAT_H * k + grow, phi))
    return out


def spat(x0, z0, s):
    body = shell(spat_rings(x0, z0, SPAT_T), 0.006)
    za = z0 - 0.035                                                            # the joint strap where the halves meet, behind the leg
    t0 = (z0 + SPAT_NOSE - za) / SPAT_L
    strap = shell(spat_rings(x0, z0, (t0 - 0.012, t0 + 0.012), grow=0.0028), 0.005, roll=0.0015, segs_in=4)
    screws = []
    for a in (1.35, 2.25, math.tau - 1.35, math.tau - 2.25):
        k = tear(t0)
        sx, sy = math.sin(a), math.cos(a)
        ex, ey = math.copysign(abs(sx) ** (2 / 2.3), sx), math.copysign(abs(sy) ** (2 / 2.3), sy)
        p = V(ex * (SPAT_W * k + 0.0028), SPAT_Y - ey * (SPAT_H * k + 0.0028), za)
        n = V(ex / SPAT_W, -ey / SPAT_H, 0).normalized()
        screws.append(rod(p - n * 0.002, p + n * 0.0022, 0.0045, 4))
    parts = [body, strap]
    for bm in parts + screws:
        kit.move(bm, x0, 0, 0)
    return kit.join(*parts), kit.join(*screws)


def main_leg(s):
    x0, z0 = MAIN['at']
    x0 *= s
    r = MAIN['r']
    top = V(s * M.MAIN_GEAR[0], M.MAIN_GEAR[1], M.MAIN_GEAR[2])
    axle = V(x0, r - 0.01, z0)
    out = {}
    # the strut: a stout sleeve to y 0.66, the chromed piston down into the spat's boot
    sleeve = kit.join(rod(top + V(0, 0.05, 0), V(x0, 0.665, z0), 0.055, 12),
                      rod(V(x0, 0.99, z0), V(x0, 1.05, z0), 0.064, 12),             # the trunnion collar
                      rod(V(x0, 0.70, z0), V(x0, 0.655, z0), 0.062, 12),            # the gland nut
                      )
    piston = rod(V(x0, 0.67, z0), V(x0, 0.44, z0), 0.040, 12)
    boot = kit.cylinder(0.058, 0.045, at=(x0, 0.468, z0 + 0.01), segments=12, bevel=0.0, r2=0.046)
    # the side brace from the sleeve inboard up into the well's roof, its lugs at both ends
    c0, c1 = V(x0 - s * 0.055, 0.80, z0), V(x0 - s * 0.115, 1.06, z0 - 0.02)
    sbrace = kit.join(rod(c0, c1, 0.017, 8), bar(c0 + V(s * 0.012, 0.0, 0), c0 - V(s * 0.012, 0, 0), 0.03, 0.05),
                    bar(c1 + V(0, 0.012, 0), c1 - V(0, 0.012, 0), 0.04, 0.05))
    yoke = kit.join(kit.box(0.03, 0.21, 0.05, at=(x0, 0.34, z0), bevel=0.0),                  # inside the spat: the axle's yoke
                    rod(V(x0 - 0.075, axle.y, z0), V(x0 + 0.075, axle.y, z0), 0.012, 5))
    # torque links ahead of the strut: two box-section arms and the knee's pin
    u, l = V(x0, 0.645, z0 + 0.06), V(x0, 0.49, z0 + 0.045)
    knee = V(x0, 0.567, z0 + 0.135)
    links = kit.join(bar(u, knee, 0.034, 0.016), bar(knee, l, 0.034, 0.016),
                     rod(knee + V(-0.022, 0, 0), knee + V(0.022, 0, 0), 0.009, 6),
                     bar((x0, 0.645, z0 + 0.03), u + V(0, 0, 0.008), 0.04, 0.02))
    # the drag brace forward and up into the well, its fittings at both ends
    b0, b1 = V(x0, 0.75, z0 + 0.05), V(x0, 1.01, 0.40)
    brace = kit.join(rod(b0, b1, 0.022, 10),
                     rod(b0 + V(-0.028, 0, 0), b0 + V(0.028, 0, 0), 0.022, 6),
                     rod(b1 + V(-0.028, 0, 0), b1 + V(0.028, 0, 0), 0.020, 6))
    body, screws = spat(x0, z0, s)
    hub_caps = []
    for side in (-1, 1):                                                       # the axle's nuts proud of the spat's sides
        hub_caps.append(kit.cylinder(0.026, 0.008, at=(x0 + side * (SPAT_W * tear(0.35) - 0.001), axle.y, z0), axis='x', segments=8, bevel=0.0))
    hose = shipkit.pipe_run([(x0 + s * 0.02, 1.05, z0 - 0.04), (x0 + s * 0.03, 0.82, z0 - 0.063),
                             (x0 + s * 0.03, 0.60, z0 - 0.063), (x0 + s * 0.03, 0.47, z0 - 0.07)], 0.006, clamp_every=0.45, segments=4, steps=2)
    plate = kit.box(0.004, 0.035, 0.05, at=(x0 + s * 0.0565, 0.86, z0), bevel=0.0)  # the leg's data plate
    out['strut'] = kit.join(sleeve, brace, sbrace, plate, links)
    out['bright'] = piston
    out['metal'] = kit.join(yoke, *hub_caps, screws)
    out['accent'] = body
    out['boot'] = boot
    out['hose'] = hose['pipe']
    w = wheel(tuple(axle), r, MAIN['w'], 10, face=False, groove=False)
    w['rubber'] = w['rubber']
    merge(out, w)
    return out


PAINT = {'strut': 'strut', 'bright': 'bright', 'metal': 'metal', 'lens': 'lens', 'rubber': 'rubber', 'dark': 'dark',
         'accent': 'accent', 'boot': 'rubber', 'hose': 'black'}


# ---- the doors -------------------------------------------------------------------------------

def opened(bm, pivot, pose):
    kit.turn(bm, 'z', -pose, about=pivot)           # undoes the pose: built shut, turned open
    return bm


def door(surface, pivot, pose, along, inner_off, z_mid, nu=4, ribs=(0.08, 0.5, 0.92), edge=False):
    """A door from a surface(u, v, d) (u 0 at the hinge to 1 at the free edge, v 0..1 along z, d out
    of the skin): a 7 mm skin, three ribs and an edge stiffener on its inner face, two hinge knuckles
    on the pivot line; built shut and turned open. {'skin', 'frame'}."""
    skin = shipkit.panel(surface, 0.0, 1.0, 0.0, 1.0, depth=0.0015, sink=0.0055, nu=nu, nv=2)
    inner = lambda u, v, d: surface(u, v, -0.0055 - d)
    frame = [shipkit.panel(inner, 0.06, 0.94, v - 0.012, v + 0.012, depth=0.016, sink=0.001, nu=2, nv=1) for v in ribs]
    if edge:                                                                   # the stiffener down the free edge and one down the middle
        frame.append(shipkit.panel(inner, 0.80, 0.94, 0.03, 0.97, depth=0.018, sink=0.001, nu=1, nv=2))
        frame.append(shipkit.panel(inner, 0.40, 0.52, 0.03, 0.97, depth=0.012, sink=0.001, nu=1, nv=2))
    px, py, _ = pivot
    for v in (0.2, 0.8):
        zk = surface(0, v, 0).z
        frame.append(rod(V(px, py, zk - 0.028), V(px, py, zk + 0.028), 0.0085, 6))
        h0 = surface(0.18, v, -0.01)
        frame.append(bar(h0, (px, py, zk), 0.014, 0.010))
    skin, fr = opened(skin, pivot, pose), opened(kit.join(*frame), pivot, pose)
    # the link rod from the door's middle to the well's side
    m = surface(0.5, 0.5, -0.02) - V(pivot)
    c, s = math.cos(math.radians(-pose)), math.sin(math.radians(-pose))
    m = V(pivot) + V(m.x * c - m.y * s, m.x * s + m.y * c, m.z)
    link = rod(m, V(along), 0.005, 5)
    return {'skin': skin, 'frame': kit.join(fr, link)}


def door_main(px, pose):
    """A main door: from its hinge (px) round the nacelle's belly to the bottom centre, its ends
    eased in toward the free edge."""
    cx, cy = (M.POD['x'] if px > 0 else -M.POD['x']), M.POD['y']
    pivot = (px, M.MAIN_DOOR[1], M.MAIN_DOOR[2])
    a1 = math.asin(min(1.0, abs(px - cx) / M.POD['r']))
    sgn = 1 if px > cx else -1
    z0, z1 = -0.24, 0.44

    def surface(u, v, d):
        a = a1 * (1 - u)
        rr = M.POD['r'] + 0.002 + d
        ease = 0.035 * u * u                                                   # the free edge's corners drawn in
        z = (z0 + ease) + (z1 - z0 - 2 * ease) * v
        return V(cx + sgn * rr * math.sin(a), cy - rr * math.cos(a), z)

    well = (cx + sgn * 0.11, 1.09, 0.10)
    return door(surface, pivot, pose, well, 0.0055, 0.10)


def door_nose(side, pose):
    """A nose door: a skin cambered like the chin's belly from its hinge to the keel line."""
    px = side * M.NOSE_DOOR[0]
    pivot = (px, M.NOSE_DOOR[1], M.NOSE_DOOR[2])
    z0, z1 = 1.90, 2.40
    drop = 0.10 * math.tan(math.radians(5.5))

    def surface(u, v, d):
        y = pivot[1] - 0.003 - drop * u - 0.006 * math.sin(math.pi * u)         # the camber across the door
        ease = 0.02 * u * u
        return V(px * (1 - u), y - d, (z0 + ease) + (z1 - z0 - 2 * ease) * v)

    return door(surface, pivot, pose, (side * 0.06, 0.80, 2.15), 0.0055, 2.15, nu=2, ribs=(0.06, 0.5, 0.94), edge=True)


# ---- the ground kit ----------------------------------------------------------------------------

def ribbed(a, b, h, z, dirn, width, x, teeth=5):
    """The rubber grip on a chock's slope: a strip with a saw of ribs across it, facing the tyre."""
    f0, f1 = V(a + 0.012, 0.0, 0), V(b - 0.004, h - 0.006, 0)
    n = V(-0.7071, 0.7071, 0)
    on = lambda t, d: f0 + (f1 - f0) * t + n * d
    pts = [on(0, -0.004), on(1, -0.004), on(1, 0.003)]
    for k in range(teeth, 0, -1):                                              # each rib: a sharp crest toward the tyre, a sloped back
        t = (k - 0.15) / teeth
        pts += [on(t, 0.011), on(t - 0.7 / teeth, 0.003)]
    out = [(z + dirn * p.x, p.y) for p in pts]
    if dirn < 0:
        out = out[::-1]
    return kit.extrude(out, width, bevel=0.0, plane='zy', at=(x, 0, 0))


def chock(x, z, r, w, dirn):
    """One chock dirn (+1 ahead, -1 behind) of the wheel at (x, z): a yellow wedge tangent to the
    tyre at 45 degrees, a rubber face on its slope, an eye for the rope."""
    h = min(0.45 * r, 0.068 if r > 0.2 else 0.08)
    a = 0.414 * r + 0.006
    b = a + h + 0.01
    L = b + 0.09
    out = [(a, -0.01), (L, -0.01), (L, h - 0.02), (L - 0.02, h), (b, h)]
    pts = [(z + dirn * p, y) for p, y in out]
    if dirn < 0:
        pts = pts[::-1]
    width = w + 0.08
    body = kit.extrude(pts, width, bevel=0.0, plane='zy', at=(x, 0, 0))
    f0, f1 = (a + 0.012, 0.0), (b - 0.004, h - 0.006)
    n = (-0.7071, 0.7071)
    face = [(f0[0] - n[0] * 0.004, f0[1] - n[1] * 0.004), (f1[0] - n[0] * 0.004, f1[1] - n[1] * 0.004),
            (f1[0] + n[0] * 0.003, f1[1] + n[1] * 0.003), (f0[0] + n[0] * 0.003, f0[1] + n[1] * 0.003)]
    fpts = [(z + dirn * p, y) for p, y in face]
    if dirn < 0:
        fpts = fpts[::-1]
    pad = kit.extrude(fpts, width - 0.02, bevel=0.0, plane='zy', at=(x, 0, 0))
    pad = ribbed(a, b, h, z, dirn, width - 0.02, x)
    eye_at = (x + (width / 2 + 0.006) * (1 if x >= 0 else -1) * (1 if abs(x) > 0.01 else 1), 0.035, z + dirn * (L - 0.04))
    eye = rod(V(eye_at) - V(0.008, 0, 0), V(eye_at) + V(0.004, 0, 0), 0.012, 5)
    return body, pad, eye, V(eye_at)


def chocks():
    yellow, rubber, metal, rope = [], [], [], []
    for x, z, r, w in M.CHOCKS:
        ends = []
        for dirn in (1, -1):
            body, pad, eye, e = chock(x, z, r, w, dirn)
            yellow.append(body)
            rubber.append(pad)
            ends.append(e)
        s = 1 if x >= 0 else -1
        side = ends[0].x + s * 0.03
        rope.append(kit.tube([ends[0], V(side + s * 0.015, 0.011, z), ends[1]], 0.008, segments=6, steps=2))
    return {'accent': kit.join(*yellow), 'rubber': kit.join(*rubber), 'rope': kit.join(*rope)}


def covers():
    red, black, bright, metal = [], [], [], []
    lip = M.POD['z1']
    for s in (1, -1):
        prof = [(0, -0.03), (0.266, -0.03), (0.301, 0.004),
                (0.29, 0.040), (0.17, 0.074), (0, 0.083)]                                    # the padded dome over a flange pushed into the lip
        plug = kit.lathe(prof, 28)
        kit.turn(plug, 'x', 90)
        kit.move(plug, s * M.POD['x'], M.POD['y'], lip)
        red.append(plug)
        cx, cy = s * M.POD['x'], M.POD['y']
        black.append(ribbon([(cx - 0.07, cy + 0.03, lip + 0.072), (cx - 0.05, cy + 0.03, lip + 0.11), (cx, cy + 0.03, lip + 0.125),
                             (cx + 0.05, cy + 0.03, lip + 0.11), (cx + 0.07, cy + 0.03, lip + 0.072)], (0, 1, 0), 0.03, 0.004))
        red.append(streamer((cx + s * 0.002, cy - 0.06, lip + 0.088), s, 0.36))
        black.append(kit.box(0.04, 0.03, 0.006, at=(cx + s * 0.002, cy - 0.055, lip + 0.086), bevel=0.0))
    # the pitot sleeve over its last 0.26 m, short of z 4.07, its streamer from the back
    t = V(M.PITOT['tip'])
    pr = M.PITOT['r']
    sleeve = kit.lathe([(0, -0.265), (pr + 0.011, -0.265), (pr + 0.008, -0.245), (pr + 0.008, -0.02),
                        (pr - 0.002, 0.012), (0, 0.018)], 10)
    kit.turn(sleeve, 'x', 90)
    kit.move(sleeve, t.x, t.y, t.z)
    red.append(sleeve)
    red.append(streamer((t.x + 0.0, t.y - 0.03, t.z - 0.25), 1, 0.36))
    # the gear pins, their rings and flags
    for i, (x, y, z) in enumerate(M.PINS):
        s = 1 if x >= 0 else -1
        x1 = x + s * 0.10
        bright.append(rod(V(x - s * 0.03, y, z), V(x1, y, z), 0.005, 5, 0.0))
        bright.append(rod(V(x - s * 0.036, y, z), V(x - s * 0.030, y, z), 0.009, 5))
        ring = kit.lathe([(0.013, -0.0025), (0.019, -0.0025), (0.019, 0.0025), (0.013, 0.0025)], 4, closed=True)
        kit.turn(ring, 'z', -90)
        kit.move(ring, x1 + s * 0.002, y - 0.016, z)
        metal.append(ring)
        red.append(streamer((x1 + s * 0.004, y - 0.03, z), s, 0.36 if i else 0.33))
    return {'red': kit.join(*red), 'black': kit.join(*black), 'bright': kit.join(*bright), 'metal': kit.join(*metal)}


def build(stand):
    pose = M.POSES['gear-up']
    stand.add('gear_nose', PAINT, nose_leg())
    stand.add('gear_port', PAINT, main_leg(1))
    stand.add('gear_starboard', PAINT, main_leg(-1))
    for name, side in (('door_nose_port', 1), ('door_nose_starboard', -1)):
        stand.add(name, {'skin': 'hull', 'frame': 'strut'}, door_nose(side, pose[name][1]), smooth=30)
    for name in ('door_port_out', 'door_port_in', 'door_starboard_in', 'door_starboard_out'):
        piv = [p for n, p, _ in M.NODES if n == name][0]
        stand.add(name, {'skin': 'accent', 'frame': 'strut'}, door_main(piv[0], pose[name][1]), smooth=30)
    stand.add('chocks', {'accent': 'accent', 'rubber': 'rubber', 'metal': 'metal', 'rope': 'plate'}, chocks(), smooth=30)
    stand.add('covers', {'red': 'red', 'black': 'black', 'bright': 'bright', 'metal': 'metal'}, covers())
