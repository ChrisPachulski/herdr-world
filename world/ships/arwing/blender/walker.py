# The Arwing's Walker mechanism: the two reverse-jointed legs it stands on at the berth (thigh,
# shin and a three-clawed foot each), the belly body with its hip arms and bearings, the neck
# column, the firewall bared when the nose folds and the gun on its cradle. Stout boxed spars with
# pale armour plates, round knuckle drums (the hip's with a stepped bearing housing, a hub cap and
# a bolt circle) carried on pins through clevis cheeks (a washer and domed pin head on each outer
# cheek, a plain cap on each inner one), hydraulic rams with a chamfered end cap, a gland ring and
# a bright rod, a hose run along the thigh, claws lofted to a splayed taper with a bevelled ridge
# and toe pads on an ankle block with a saddle and side bosses.
#
# Frame: metres, +z nose, +y up, +x the ship's own left, deck y = 0, the FLIGHT pose (measures.py).
# Each leg link is modelled along +z from its own node as a straight link (x across, y its back,
# z along it), its node at rest on M.STOWED; the page turns each onto the line between its joints.
# The shin's back (+y) is left plain: the lower blade is laid over it as armour.
#
# For the page:
# - foot_l / foot_r: the sole is M.FOOT_Y under the node; the claws' pads stand on it, the deck.
# - A shin's ram is painted ram_metal and ram_steel (the page draws them as metal and steel), not
#   with the pins and cheeks at the ankle: one mesh holding both has a box whose corner, turned
#   with the shin, reaches under the deck.
# - gun: the green muzzle lamp is a 0.14 disc facing +z at (0, 1.77, 2.766), paint lamp_green.
# - firewall: the relief stands on the plane z 1.88 facing +z, at most 8 cm proud.
# - No face is left free for livery: this part carries none.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

ROUND = 24                                      # sides of every large round thing
SMALL = 16                                      # sides of pins, caps and rams
SOLE = -M.FOOT_Y                                # the sole under a foot's node


def hexbolt(r, h, at, axis='+x'):
    """A hex bolt head standing h out of a face along axis, sunk 4 mm into it."""
    bm = kit.lathe([(0.0, -0.004), (r, -0.004), (r, h), (0.0, h)], 6)
    shipkit.aim(bm, axis)
    return kit.move(bm, *at)


def turned(profile, axis, at, sides):
    """A lathe of (radius, y) points from the axis out and back, laid along axis and moved to at."""
    bm = kit.lathe(profile, sides)
    shipkit.aim(bm, axis)
    return kit.move(bm, *at)


def drum(r, half, step=None):
    """A knuckle drum about x, 2 * half wide, its rims chamfered; step (r2, s) adds a stepped
    bearing housing r2 wide standing s out of its +x face."""
    b = min(0.022, r * 0.08)
    prof = [(0.0, -half), (r, -half), (r, half - b), (r - b, half)]
    if step:
        r2, s = step
        prof += [(r2, half), (r2, half + s), (0.0, half + s)]
    else:
        prof += [(0.0, half)]
    return turned(prof, '+x', (0, 0, 0), ROUND)


def pin(x, z, side, rw=0.13, rp=0.075, plain=False):
    """A pin through a clevis cheek's face at x (side +1 faces +x): a washer and a domed head, or
    a plain cap where plain."""
    prof = [(0.0, -0.004), (rw, -0.004), (rw, 0.024), (0.0, 0.024)] if plain else [(0.0, -0.004), (rw, -0.004), (rw, 0.016), (rp, 0.034), (0.0, 0.052)]
    return turned(prof, '+x' if side > 0 else '-x', (x, 0, z), SMALL)


def bolt_ring(x, z, rc, n, side):
    return kit.join(*[hexbolt(0.017, 0.016, (x, rc * math.cos(math.tau * k / n + 0.4), z + rc * math.sin(math.tau * k / n + 0.4)), '+x' if side > 0 else '-x') for k in range(n)])


def fork(z, x0, thick, r, depth, h):
    """Clevis cheeks either side of a joint at z, from x0 outward, thick: a rounded end of radius
    r about the joint, narrowing to h deep where they run back depth into the link; each with a
    pin, the outer (+x) one with a bolt circle. {'cheeks', 'pins', 'bolts'}."""
    pts = [(z - depth, -h / 2), (z - depth, h / 2)]
    for k in range(8):
        a = math.pi / 2 - math.pi * k / 7
        pts.append((z + r * math.cos(a), r * math.sin(a)))
    pts.reverse()
    cheeks, pins = [], []
    for s in (1, -1):
        cheeks.append(kit.move(kit.extrude(pts, thick, bevel=0.0, plane='zy'), s * (x0 + thick / 2), 0, 0))
        pins.append(pin(s * (x0 + thick), z, s, plain=s < 0))
    return {'cheeks': kit.join(*cheeks), 'pins': kit.join(*pins)}


def spar(z0, z1, w, h0, h1, bevel=0.02):
    """A boxed link from z0 to z1, w across, h0 deep at z0 tapering to h1, its edges chamfered."""
    pts = [(z0, -h0 / 2), (z1, -h1 / 2), (z1, h1 / 2), (z0, h0 / 2)]
    return kit.extrude(pts, w, bevel=bevel, plane='zy')


def ram(x, y, z0, z1, r, split=0.55):
    """A hydraulic ram along z at (x, y): a barrel with a chamfered end cap and a gland ring (metal),
    a bright rod out of it (lip), and a lug at each end into the link. {'barrel', 'rod', 'lugs'}."""
    zm = z0 + (z1 - z0) * split
    c = r * 0.5
    barrel = turned([(0.0, z0 + c), (r, z0), (r, zm - 0.05), (r * 1.2, zm - 0.05), (r * 1.2, zm), (0.0, zm)], '+z', (x, y, 0), SMALL)
    rod = turned([(0.0, zm - 0.02), (r * 0.55, zm - 0.02), (r * 0.55, z1), (0.0, z1)], '+z', (x, y, 0), SMALL)
    lugs = kit.join(kit.box(r * 1.2, abs(y) * 0.5, 0.08, at=(x, y * 0.75, z0 + 0.02), bevel=0.0), kit.box(r * 1.0, abs(y) * 0.5, 0.08, at=(x, y * 0.75, z1 - 0.02), bevel=0.0))
    return {'barrel': barrel, 'rod': rod, 'lugs': lugs}


def plate(z0, z1, h0, h1, x, thick=0.035):
    """A pale armour plate on a link's outer (+x) face: a chamfered, clipped-corner slab."""
    c = 0.06
    pts = [(z0, -h0 / 2 + c), (z0 + c, -h0 / 2), (z1 - c, -h1 / 2), (z1, -h1 / 2 + c), (z1, h1 / 2 - c), (z1 - c, h1 / 2), (z0 + c, h0 / 2), (z0, h0 / 2 - c)]
    return kit.move(kit.extrude(pts, thick, bevel=0.01, plane='zy'), x + thick / 2 - 0.01, 0, 0)


def thigh():
    L = M.THIGH_LEN
    hip = drum(0.30, 0.20, step=(0.21, 0.035))
    w, h0, h1 = 0.40, 0.46, 0.36
    f = fork(L, 0.165, 0.06, 0.235, 0.52, 0.34)
    r = ram(0.0, 0.29, 0.34, L - 0.40, 0.06)
    hub = turned([(0.0, 0.23), (0.12, 0.23), (0.12, 0.262), (0.10, 0.282), (0.0, 0.282)], '+x', (0, 0, 0), SMALL)
    hose = kit.tube([(-0.11, -0.23, 0.30), (-0.13, -0.255, 1.0), (-0.11, -0.22, L - 0.45)], 0.026, segments=8, steps=2)
    return {
        'dark': kit.join(spar(0.18, L - 0.28, w, h0, h1), hip),
        'panel': plate(0.36, L - 0.50, h0 - 0.10, h1 - 0.10, w / 2),
        'steel': kit.join(f['cheeks'], r['lugs']),
        'metal': kit.join(hub, f['pins'], r['barrel']),
        'seam': bolt_ring(0.282, 0.0, 0.165, 4, 1),
        'lip': r['rod'],
        'recess': hose,
    }


def shin():
    L = M.SHIN_LEN
    knee = drum(0.28, 0.16)
    w, h0, h1 = 0.36, 0.42, 0.30
    f = fork(L, 0.155, 0.06, 0.205, 0.50, 0.28)
    r = ram(0.0, -0.27, 0.36, L - 0.46, 0.06, split=0.5)
    return {
        'dark': kit.join(spar(0.16, L - 0.26, w, h0, h1), knee),
        'panel': plate(0.36, L - 0.52, h0 - 0.12, h1 - 0.10, w / 2),
        'steel': f['cheeks'],
        'metal': f['pins'],
        'ram_steel': r['lugs'],
        'ram_metal': r['barrel'],
        'lip': r['rod'],
    }


def claw_section(w, h, lift):
    """A claw's section: a flat underside lifted by lift, upright sides, a bevelled ridge on top."""
    return [(w, lift), (w, lift + h * 0.42), (w * 0.55, lift + h * 0.82), (w * 0.14, lift + h), (-w * 0.14, lift + h), (-w * 0.55, lift + h * 0.82), (-w, lift + h * 0.42), (-w, lift)]


def claw(x0, x1, z0, z1, w0, h0, rings=6):
    """A claw lofted from its root at (x0, z0) to a point at (x1, z1) on the sole: tapering in
    width and height on a curve, its top falling to the tip, its underside arched mid-length."""
    bm = bmesh.new()
    made = []
    for i in range(rings + 1):
        t = i / rings
        w = w0 * (1.0 - 0.86 * t ** 1.4)
        h = h0 * (1.0 - 0.84 * t ** 0.8)
        lift = 0.012 + 0.035 * math.sin(math.pi * t) * (1.0 - t)
        x = x0 + (x1 - x0) * t
        z = z0 + (z1 - z0) * t
        made.append([bm.verts.new((x + p[0], SOLE + p[1], z)) for p in claw_section(w, h, lift)])
    n = len(made[0])
    for a, b in zip(made, made[1:]):
        for j in range(n):
            q = (j + 1) % n
            bm.faces.new((a[j], a[q], b[q], b[j]))
    bm.faces.new(made[0])
    bm.faces.new(list(reversed(made[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def foot():
    knuckle = drum(0.24, 0.15)
    splay = math.tan(math.radians(13.0))
    claws, pads = [], []
    for x, reach in zip(M.CLAWS['x'], M.CLAWS['reach']):
        s = (x > 0) - (x < 0)
        claws.append(claw(x, x + s * splay * (reach - 0.18), 0.18, reach, 0.12, 0.35, rings=5))
        pads.append(kit.box(0.13, 0.045, 0.30, at=(x + s * splay * (reach - 0.55), SOLE + 0.0225, reach - 0.40), bevel=0.0))
    claws.append(claw(0.0, 0.0, -0.18, M.CLAWS['spur'], 0.10, 0.24, rings=4))
    pads.append(kit.box(0.12, 0.045, 0.18, at=(0, SOLE + 0.0225, -0.40), bevel=0.0))
    block = kit.extrude([(-0.34, SOLE + 0.02), (0.40, SOLE + 0.02), (0.44, SOLE + 0.10), (0.30, SOLE + 0.24), (-0.22, SOLE + 0.24), (-0.36, SOLE + 0.12)], 0.66, bevel=0.02, plane='zy')
    saddle = kit.extrude([(-0.24, SOLE + 0.20), (0.24, SOLE + 0.20), (0.16, -0.08), (-0.16, -0.08)], 0.28, bevel=0.012, plane='zy')
    bosses = [turned([(0.0, -0.01), (0.09, -0.01), (0.09, 0.03), (0.0, 0.03)], '+x' if s > 0 else '-x', (s * 0.33, SOLE + 0.13, 0.02), SMALL) for s in (1, -1)]
    return {
        'dark': kit.join(block, knuckle),
        'steel': saddle,
        'ridge': kit.join(*claws),
        'recess': kit.join(*pads),
        'metal': kit.join(*bosses),
    }


def centre():
    c = M.CENTRE
    f = M.FAIRING
    z0, z1 = c['z0'], c['z1']
    body = kit.extrude([(z0, 0.62), (z0 + 0.22, 0.48), (z1 - 0.35, 0.48), (z1, 0.70), (z1, 1.10), (z1 - 0.20, 1.24), (z0 + 0.20, 1.24), (z0, 1.08)], 1.00, bevel=0.03, plane='zy')
    fairing = kit.extrude([(f['z0'], 0.40), (f['z0'] + 0.30, 0.24), (f['z1'] - 0.30, 0.22), (f['z1'], 0.36), (f['z1'], 0.52), (f['z0'], 0.52)], 2 * f['half'], bevel=0.0, plane='zy')
    hx, hy, hz = c['hip']
    arms, bearings, armour = [], [], []
    reach = hx - 0.30 - 0.45
    for s in (1, -1):
        arm = kit.extrude([(hz - 0.46, 0.86), (hz + 0.40, 0.86), (hz + 0.30, 1.36), (hz - 0.36, 1.36)], reach, bevel=0.025, plane='zy')
        arms.append(kit.move(arm, s * (0.45 + reach / 2), 0, 0))
        bearings.append(turned([(0.0, -0.10), (0.27, -0.10), (0.27, -0.01), (0.0, -0.01)], '+x' if s > 0 else '-x', (s * (hx - 0.20), hy, hz), ROUND))
        armour.append(kit.extrude([(z0 + 0.15, 0.70), (z1 - 0.25, 0.70), (z1 - 0.10, 0.90), (z1 - 0.30, 1.14), (z0 + 0.30, 1.14), (z0 + 0.10, 0.95)], 0.03, bevel=0.0, plane='zy', at=(s * 0.51, 0, 0)))
    return {
        'dark': kit.join(body, *arms),
        'plate': fairing,
        'panel': kit.join(*armour),
        'steel': kit.join(*bearings),
    }


def spine():
    n = M.NECK_COLUMN
    zc = (n['z0'] + n['z1']) / 2
    hd = (n['z1'] - n['z0']) / 2
    col = kit.loft([
        {'y': n['y0'], 'rx': 0.50, 'rz': hd, 'cz': zc, 'n': 5},
        {'y': (n['y0'] + n['y1']) / 2, 'rx': 0.40, 'rz': hd * 0.92, 'cz': zc, 'n': 5},
        {'y': n['y1'], 'rx': 0.30, 'rz': hd * 0.80, 'cz': zc + 0.1, 'n': 5},
    ], segments=ROUND)
    t = 0.55
    y = n['y0'] + (n['y1'] - n['y0']) * t
    s = (t - 0.5) / 0.5                                     # the collar's place between the mid and top rings
    rx = 0.40 + (0.30 - 0.40) * s
    rz = hd * (0.92 + (0.80 - 0.92) * s)
    cz = zc + 0.1 * s
    def band(yy, grow):
        return {'y': yy, 'rx': rx + grow, 'rz': rz + grow, 'cz': cz, 'n': 5}
    # an open ring round the column, its inner edge sunk in the column's skin: no face across the
    # axis, where the seat's floor stands over it
    collar = kit.loft([band(y - 0.03, -0.03), band(y - 0.03, 0.03), band(y + 0.03, 0.03), band(y + 0.03, -0.03)], segments=ROUND, cap=False)
    barrels, rods = [], []
    for s in (1, -1):
        a = Vector((s * 0.30, n['y0'] + 0.15, n['z1'] - 0.10))
        b = Vector((s * 0.22, n['y1'] - 0.10, n['z1'] - 0.15))
        L = (b - a).length
        bar = kit.lathe([(0.0, 0.0), (0.050, 0.0), (0.050, L * 0.55), (0.0, L * 0.55)], SMALL)
        rd = kit.lathe([(0.0, L * 0.55 - 0.02), (0.025, L * 0.55 - 0.02), (0.025, L), (0.0, L)], SMALL)
        for bm, out in ((bar, barrels), (rd, rods)):
            shipkit.along(bm, b - a)
            out.append(kit.move(bm, *a))
    return {
        'recess': col,
        'steel': collar,
        'metal': kit.join(*barrels),
        'lip': kit.join(*rods),
    }


def ring_slab(outer, inner, z0, z1):
    """A flat frame between two outlines of the same count in the xy plane, from z0 to z1 (+z out)."""
    bm = bmesh.new()
    lo = [bm.verts.new((x, y, z0)) for x, y in outer]
    hi = [bm.verts.new((x, y, z1)) for x, y in outer]
    li = [bm.verts.new((x, y, z0)) for x, y in inner]
    hii = [bm.verts.new((x, y, z1)) for x, y in inner]
    n = len(outer)
    for j in range(n):
        q = (j + 1) % n
        bm.faces.new((lo[j], lo[q], hi[q], hi[j]))
        bm.faces.new((hi[j], hi[q], hii[q], hii[j]))
        bm.faces.new((hii[j], hii[q], li[q], li[j]))
        bm.faces.new((li[j], li[q], lo[q], lo[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def firewall():
    F = M.FIREWALL
    z = F['z']
    hexo = [(0.32, F['y0']), (0.69, 1.56), (0.52, F['y1']), (-0.52, F['y1']), (-0.69, 1.56), (-0.32, F['y0'])]
    hexo = list(reversed(hexo))
    shrink = lambda pts, k, cy=1.36: [(x * k, cy + (y - cy) * k) for x, y in pts]
    base = kit.extrude(hexo, 0.03, bevel=0.006, plane='xy', at=(0, 0, z + 0.008))
    frame = ring_slab(shrink(hexo, 0.97), shrink(hexo, 0.84), z + 0.02, z + 0.07)
    ribs = []
    for k in range(4):
        y = 0.96 + k * 0.07
        half = 0.20 + 0.13 * k / 3
        ribs.append(kit.box(2 * half, 0.03, 0.04, at=(0, y, z + 0.04), bevel=0.0))
    frames, slats = [], []
    for s in (1, -1):
        cx, cy, hw, hh = s * 0.36, 1.40, 0.13, 0.15
        out = [(cx - hw, cy - hh), (cx + hw, cy - hh), (cx + hw, cy + hh), (cx - hw, cy + hh)]
        inn = [(cx - hw + 0.03, cy - hh + 0.03), (cx + hw - 0.03, cy - hh + 0.03), (cx + hw - 0.03, cy + hh - 0.03), (cx - hw + 0.03, cy + hh - 0.03)]
        frames.append(ring_slab(out, inn, z + 0.02, z + 0.065))
        for k in range(5):
            slat = kit.box(2 * hw - 0.07, 0.016, 0.03, at=(cx, cy - hh + 0.06 + k * 0.045, z + 0.04), bevel=0.0)
            slats.append(kit.turn(slat, 'x', -30.0, about=(cx, cy - hh + 0.06 + k * 0.045, z + 0.04)))
    gx, gy = M.WALKER_GUN[0], M.WALKER_GUN[1]
    cradle = kit.join(
        kit.box(0.06, 0.30, 0.06, at=(gx + 0.245, gy - 0.05, z + 0.05), bevel=0.0),
        kit.box(0.06, 0.30, 0.06, at=(gx - 0.245, gy - 0.05, z + 0.05), bevel=0.0),
        kit.box(0.55, 0.06, 0.06, at=(gx, gy - 0.17, z + 0.05), bevel=0.0),
    )
    return {
        'recess': base,
        'plate': frame,
        'metal': kit.join(*ribs),
        'steel': kit.join(cradle, *frames),
        'lip': kit.join(*slats),
    }


def gun():
    gx, gy, gz = M.WALKER_GUN
    tip = gz + 1.116
    housing = kit.extrude([(gz - 0.05, -0.115), (gz + 0.42, -0.115), (gz + 0.52, -0.06), (gz + 0.52, 0.06), (gz + 0.44, 0.115), (gz - 0.05, 0.115)], 0.40, bevel=0.02, plane='zy', at=(gx, gy, 0))
    cover = kit.extrude([(gz + 0.26, 0.0), (gz + 0.40, 0.0), (gz + 0.46, 0.025), (gz + 0.26, 0.025)], 0.30, bevel=0.005, plane='zy', at=(gx, gy + 0.105, 0))
    shroud = turned([(0.0, gz + 0.48), (0.08, gz + 0.48), (0.08, gz + 0.78), (0.0, gz + 0.80)], '+z', (gx, gy, 0), ROUND)
    barrel = turned([(0.0, gz + 0.78), (0.045, gz + 0.78), (0.045, tip - 0.09), (0.0, tip - 0.09)], '+z', (gx, gy, 0), SMALL)
    muzzle = turned([(0.0, tip - 0.11), (0.076, tip - 0.11), (0.076, tip - 0.016), (0.0, tip - 0.016)], '+z', (gx, gy, 0), ROUND)
    lamp = turned([(0.0, tip - 0.02), (0.07, tip - 0.02), (0.07, tip), (0.0, tip)], '+z', (gx, gy, 0), ROUND)
    return {
        'dark': housing,
        'plate': cover,
        'metal': shroud,
        'steel': barrel,
        'lip': muzzle,
        'lamp_green': lamp,
    }


def placed(shapes, at, mirror):
    out = {}
    for paint, bm in shapes.items():
        bm = kit.copy(bm)
        if mirror:
            kit.mirror(bm, 'x')
        out[paint] = kit.move(bm, *at)
    return out


def build(stand):
    legs = {'thigh': (thigh(), M.STOWED['hip']), 'shin': (shin(), M.STOWED['knee']), 'foot': (foot(), M.STOWED['ankle'])}
    for name, (shapes, (x, y, z)) in legs.items():
        for side, s in (('l', 1), ('r', -1)):
            for paint, bm in placed(shapes, (s * x, y, z), s < 0).items():
                stand.add(name + '_' + side, paint, bm)
    for node, shapes in (('centre', centre()), ('spine', spine()), ('firewall', firewall()), ('gun', gun())):
        for paint, bm in shapes.items():
            stand.add(node, paint, bm)
