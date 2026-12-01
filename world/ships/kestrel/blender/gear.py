# The Kestrel's gear: everything the page moves under and beside the hull. The three landing legs
# (oleo struts with gland nut, chromed piston, torque links, drag brace, steering collar, hoses;
# the nose leg's fork and lamp bracket; the mains' trailing arm and stub axle), their tyres with
# sidewall bulge, a tread groove and a flattened contact patch, dished hubs with a bolt circle and cap; the four gear doors
# (skin, inner stiffener pan, gooseneck hinges, link rod); the fittings inside the nose and main
# wells (ribs, retraction actuator, hose run, uplock); the boarding ladder (upper section, lower
# section nested in it, flat non-slip treads, rubber feet, hinge lugs) and its bay door; the two
# kick steps (plate, non-slip top, hinge barrel, folding stay) and the wing's grab handle.
#
# Frame: the contract's: metres, +z the nose, +y up, the deck at y = 0, +x the ship's left. Every
# piece is given in ship coordinates; each is modelled as its node stands at rotation 0: legs
# DOWN, gear doors SHUT, ladder STOWED, bay door SHUT, grip SUNK, kick steps folded OUT.
# Nodes: gear_nose, gear_left, gear_right, door_nose_l, door_nose_r, door_main_l, door_main_r,
# ladder, ladder_lower, ladder_bay, kick_0, kick_1, grip, body (the wells' fittings).
#
# For the page:
#   - ladder bay door: its outside (paint 'shield') is plain for the page's lettering: middle
#     about (3.0, 1.51, 1.16), 0.48 x 1.06 m, facing -y (down) when shut.
#   - kick steps: non-slip tops exactly at y 2.04 (kick_0, z 1.69 .. 2.05) and y 2.45 (kick_1,
#     z 2.05 .. 2.40), x 1.135 .. 1.405, facing +y.
#   - nose landing lamp: the housing's open mouth faces +z, its middle at (0, 1.00, 5.45), mouth
#     radius 0.038; the page's lens goes in it.
#   - ladder feet: once down and slid out, the rubber feet stand on the deck at about z 2.55.
#   - grip: the bar's middle 1 cm under M.GRIP, along z, 0.27 m long; legs 0.5 m down at dz +-0.12.
import math

import bmesh
from mathutils import Matrix, Vector

import kit
import shipkit
import measures as M


def V(x, y, z):
    return Vector((x, y, z))


def obox(c, ex, ey, ez, size, bevel=0.003):
    """A box size (along ex, ey, ez) centred on c, its axes the three given unit vectors."""
    bm = kit.box(*size, bevel=bevel)
    m = Matrix((Vector(ex), Vector(ey), Vector(ez))).transposed()
    for v in bm.verts:
        v.co = Vector(c) + m @ v.co
    return bm


def slab(yfn, x0, x1, z0, z1, thick, nx=2, nz=4, bevel=0.004):
    """A plate whose underside follows y = yfn(x, z) over x0..x1, z0..z1 and whose top stands thick
    above it; closed, its rim chamfered."""
    bm = bmesh.new()
    lo, hi = [], []
    for i in range(nx + 1):
        x = x0 + (x1 - x0) * i / nx
        rl, rh = [], []
        for j in range(nz + 1):
            z = z0 + (z1 - z0) * j / nz
            y = yfn(x, z)
            rl.append(bm.verts.new((x, y, z)))
            rh.append(bm.verts.new((x, y + thick, z)))
        lo.append(rl)
        hi.append(rh)
    for i in range(nx):
        for j in range(nz):
            bm.faces.new((hi[i][j], hi[i][j + 1], hi[i + 1][j + 1], hi[i + 1][j]))
            bm.faces.new((lo[i][j], lo[i + 1][j], lo[i + 1][j + 1], lo[i][j + 1]))
    for j in range(nz):
        bm.faces.new((lo[0][j], lo[0][j + 1], hi[0][j + 1], hi[0][j]))
        bm.faces.new((lo[nx][j], hi[nx][j], hi[nx][j + 1], lo[nx][j + 1]))
    for i in range(nx):
        bm.faces.new((lo[i][0], hi[i][0], hi[i + 1][0], lo[i + 1][0]))
        bm.faces.new((lo[i][nz], lo[i + 1][nz], hi[i + 1][nz], hi[i][nz]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel > 0:
        kit.bevel(bm, bevel, sharper_than=45.0)
    return bm


def mirrored(bm):
    return kit.mirror(kit.copy(bm), 'x')


# ---------------------------------------------------------------------------------------------
# Wheels

def cyl(r, h, at, axis='x', segments=8):
    """A small plain cylinder (4 triangles a side): pins, bosses, axles."""
    bm = kit.lathe([(0.0, -h / 2), (r, -h / 2), (r, h / 2), (0.0, h / 2)], segments)
    if axis == 'x':
        kit.turn(bm, 'z', -90)
    elif axis == 'z':
        kit.turn(bm, 'x', 90)
    return kit.move(bm, *at)


def tyre(r, w, at, segments=24):
    """A tyre about x through at: round shoulders over a bulging sidewall, a wide tread groove, the
    contact patch flattened on the deck (nothing under y -0.004)."""
    rb, g = 0.58 * r, min(0.012, r * 0.035)
    prof = [(rb, -0.40 * w), (0.84 * r, -0.50 * w), (r, -0.30 * w), (r - g, 0.0),
            (r, 0.30 * w), (0.84 * r, 0.50 * w), (rb, 0.40 * w)]
    bm = kit.lathe(prof, segments, closed=True)
    kit.turn(bm, 'z', -90)
    kit.move(bm, *at)
    for v in bm.verts:
        if v.co.y < -0.004:
            v.co.y = -0.004
    return bm


def hub(r, w, at, ra, segments=24, bolts=6):
    """The wheel about x through at, outboard face toward +x: rim flanges standing proud of the
    bead, a deep dished web, a hub barrel round the axle (bore ra), a domed hub cap and a bolt
    circle. Gives {'rim', 'cap'}."""
    rb = 0.58 * r
    rh = max(ra, 0.2 * r)
    prof = [(rh, -0.26 * w), (rb + 0.016, -0.46 * w), (rb + 0.016, 0.46 * w),
            (rb - 0.014, 0.38 * w), (rh, 0.06 * w)]
    rim = kit.lathe(prof, segments, closed=True)
    kit.turn(rim, 'z', -90)
    kit.move(rim, *at)
    x, y, z = at
    face = x + 0.30 * w
    cap = kit.lathe([(0.0, 0.0), (0.2 * r, 0.0), (0.15 * r, 0.035), (0.0, 0.045)], 12)
    kit.turn(cap, 'z', -90)
    kit.move(cap, x + 0.05 * w, y, z)
    br = 0.27 * r
    nuts = [kit.box(0.012, 0.018, 0.018, at=(x + 0.13 * w, y + br * math.cos(math.tau * (k + 0.5) / bolts),
                                              z + br * math.sin(math.tau * (k + 0.5) / bolts)), bevel=0.0) for k in range(bolts)]
    return {'rim': rim, 'cap': kit.join(cap, *nuts)}


# ---------------------------------------------------------------------------------------------
# Legs

def strut(x, z, top, sleeve_foot, r, segments=12):
    """The oleo's outer cylinder as one turned piece: trunnion head, steering collar band, the
    sleeve, the gland nut at its foot. top and sleeve_foot are heights."""
    prof = [(0.0, sleeve_foot), (r * 1.24, sleeve_foot), (r * 1.24, sleeve_foot + 0.05), (r, sleeve_foot + 0.065),
            (r, top - 0.2), (r * 1.3, top - 0.19), (r * 1.3, top), (0.0, top)]
    bm = kit.lathe(prof, segments)
    return kit.move(bm, x, 0, z)


def link(x, p0, p1, w0, w1, thick=0.03, pins=(True, True)):
    """A forged torque link in the zy plane at x from p0 to p1 (each (z, y)), w0 and w1 wide at its
    ends, thick across x, with a pin through each end."""
    a, b = Vector((p0[0], p0[1])), Vector((p1[0], p1[1]))
    d = (b - a).normalized()
    n = Vector((-d.y, d.x))
    pts = [a - d * w0 * 0.4 + n * w0 / 2, a - d * w0 * 0.4 - n * w0 / 2, b + d * w1 * 0.4 - n * w1 / 2, b + d * w1 * 0.4 + n * w1 / 2]
    bm = kit.extrude([(p.x, p.y) for p in pts], thick, bevel=0.004, plane='zy', at=(x, 0, 0))
    pins = [cyl(w * 0.3, thick + 0.016, at=(x, p[1], p[0]), segments=6) for p, w, on in ((p0, w0, pins[0]), (p1, w1, pins[1])) if on]
    return kit.join(bm, *pins)


def nose_leg():
    top = V(*M.NOSE_LEG)
    nw = M.NOSE_WHEEL
    r, wr, ww = 0.072, nw['r'], nw['w']
    wy = wr - 0.012  # weight on: the tyre squashed 1.2 cm
    wz = nw['at'][1]
    s0, crown = 0.84, 0.62  # the gland nut's foot, the fork's crown
    sleeve = strut(0, top.z, top.y, s0, r)
    piston = cyl(r * 0.66, s0 - crown + 0.04, at=(0, (s0 + crown) / 2, top.z), axis='y', segments=12)
    yoke = [(-0.15, wy - 0.03), (-0.15, 0.55), (-0.085, crown + 0.03), (0.085, crown + 0.03), (0.15, 0.55), (0.15, wy - 0.03),
            (0.112, wy - 0.03), (0.112, 0.53), (0.06, 0.575), (-0.06, 0.575), (-0.112, 0.53), (-0.112, wy - 0.03)]
    fork = kit.extrude(yoke, 0.085, bevel=0.0, plane='xy', at=(0, 0, wz))
    kz = top.z + 0.15  # the scissor's knee, ahead of the strut
    km = (s0 + crown) / 2 + 0.02
    metal = [fork,
             link(0.0, (top.z + 0.06, s0 + 0.08), (kz, km), 0.06, 0.045),                                    # upper torque link
             link(0.0, (kz, km), (top.z + 0.07, crown + 0.02), 0.045, 0.06, pins=(False, True)),             # lower torque link
             cyl(0.02, 0.31, at=(0, wy, wz)),                                                                # axle
             shipkit.beam((0.0, 1.22, top.z - 0.07), (0.0, 1.93, 4.90), 0.03, segments=6),                   # drag brace
             shipkit.beam((0.0, s0 + 0.04, top.z + 0.08), (0.0, 1.0, 5.40), 0.014, square=True, bevel=0.0)]  # lamp bracket
    lamp = kit.lathe([(0.0, -0.035), (0.048, -0.035), (0.05, 0.03), (0.038, 0.03), (0.038, -0.005), (0.0, -0.005)], 8)
    kit.turn(lamp, 'x', 90)
    kit.move(lamp, 0, 1.0, 5.45)
    placard = kit.box(0.05, 0.04, 0.004, at=(0, 1.32, top.z - r - 0.001), bevel=0.0)
    hose = kit.tube([(-0.05, 1.70, top.z - 0.06), (-0.085, 1.40, top.z - 0.03), (-0.08, 0.90, top.z - 0.03)], 0.009, segments=4, steps=2)
    h = hub(wr, ww, (0, wy, wz), 0.021, bolts=5)
    return {'sleeve': kit.join(sleeve, placard), 'piston': piston, 'links': kit.join(*metal, h['cap']),
            'lamp': lamp, 'tyre': tyre(wr, ww, (0, wy, wz)), 'hub': h['rim'], 'hose': hose}


def main_leg():
    """The +x main leg: trunnion, oleo, forged links, trailing arm, stub axle, side brace, brake hose."""
    top = V(*M.MAIN_LEG)
    mw = M.MAIN_WHEEL
    r, wr, ww = 0.078, mw['r'], mw['w']
    wx, wz = mw['at']
    wy = wr - 0.014
    x = top.x
    s0, foot = 0.92, 0.66
    sleeve = strut(x, top.z, top.y, s0, r)
    piston = cyl(r * 0.66, s0 - foot + 0.04, at=(x, (s0 + foot) / 2, top.z), axis='y', segments=12)
    piv = V(x, foot - 0.02, top.z + 0.04)  # the trailing arm's pivot at the strut's foot
    axle = V(x, wy, wz)
    kz = top.z + 0.16
    km = (s0 + foot) / 2 + 0.02
    metal = [link(x, (top.z + 0.07, s0 + 0.08), (kz, km), 0.065, 0.05),
             link(x, (kz, km), (top.z + 0.07, foot + 0.02), 0.05, 0.065, pins=(False, True)),
             cyl(0.04, 0.36, at=(x, top.y - 0.05, top.z), axis='z'),                                      # trunnion pin
             cyl(0.05, 0.15, at=tuple(piv), segments=10),                                                 # arm pivot boss
             shipkit.beam(piv, axle, 0.04, square=True, bevel=0.0),                                       # trailing arm
             cyl(0.036, wx + ww / 2 + 0.03 - x, at=((x + wx + ww / 2 + 0.03) / 2, wy, wz), segments=10),  # stub axle
             shipkit.beam((x, 1.10, top.z + 0.02), (1.95, 1.50, -0.62), 0.03, segments=6),                # side brace
             ]
    hose = kit.tube([(x - 0.07, 1.42, top.z - 0.06), (x - 0.09, 1.0, top.z - 0.07), (x - 0.04, 0.66, top.z - 0.05), (wx - 0.10, wy + 0.06, wz + 0.05)], 0.009, segments=4, steps=2)
    placard = kit.box(0.004, 0.04, 0.055, at=(x + r + 0.001, 1.22, top.z), bevel=0.0)
    h = hub(wr, ww, (wx, wy, wz), 0.037, bolts=6)
    return {'sleeve': kit.join(sleeve, placard), 'piston': piston, 'links': kit.join(*metal, h['cap']),
            'tyre': tyre(wr, ww, (wx, wy, wz)), 'hub': h['rim'], 'hose': hose}


# ---------------------------------------------------------------------------------------------
# Gear doors

def gooseneck(px, py, z, inner, y_in, r=0.01):
    """A gooseneck hinge arm at z: from the hinge line (px, py) arching up into the well and down
    onto the door's inside at x inner, height y_in."""
    s = 1 if inner < px else -1
    knee = (px + s * 0.25 * abs(inner - px), max(py, y_in) + 0.035, z)
    return kit.join(shipkit.beam((px, py + 0.01, z), knee, r, square=True, bevel=0.0),
                    shipkit.beam(knee, (inner, y_in, z), r, square=True, bevel=0.0))


def nose_door():
    """The +x nose door leaf: one skin matching the belly, 2 cm thick, an inner pan with two ribs,
    two gooseneck hinges and the link rod."""
    piv = V(*M.NOSE_DOOR_L)
    belly = lambda x, z: M.belly_at(z, x) - 0.006
    skin = slab(belly, 0.004, 0.166, 4.826, 5.594, 0.02, nx=1, nz=2, bevel=0.004)
    pan = slab(lambda x, z: belly(x, z) + 0.019, 0.025, 0.150, 4.87, 5.55, 0.008, nx=1, nz=2, bevel=0.0)
    ribs = [kit.box(0.11, 0.02, 0.02, at=(0.09, belly(0.09, z) + 0.035, z), bevel=0.0) for z in (5.0, 5.42)]
    hw = [gooseneck(piv.x, piv.y, z, 0.10, belly(0.10, z) + 0.035) for z in (4.92, 5.50)]
    yl = belly(0.08, 5.21) + 0.03
    hw.append(shipkit.beam((0.07, yl, 5.21), (0.03, yl + 0.13, 5.21), 0.007, segments=4, bevel=0.0))  # link rod
    return {'skin': skin, 'pan': kit.join(pan, *ribs), 'hw': kit.join(*hw)}


def main_door():
    """The +x main door leaf, flat under the glove, 2.5 cm thick: a pressed inner pan with two ribs,
    two goosenecks and the link rod."""
    piv = V(*M.MAIN_DOOR_L)
    x0, x1 = M.MAIN_DOOR_X
    skin = kit.box(x1 - x0 - 0.008, 0.025, 0.752, at=((x0 + x1) / 2, 1.23, -0.95), bevel=0.006)
    pan = kit.box(x1 - x0 - 0.09, 0.012, 0.66, at=((x0 + x1) / 2 - 0.005, 1.2475, -0.95), bevel=0.0)
    ribs = [kit.box(x1 - x0 - 0.13, 0.022, 0.02, at=((x0 + x1) / 2 - 0.005, 1.262, z), bevel=0.0) for z in (-1.13, -0.77)]
    hw = [gooseneck(piv.x, piv.y, z, x1 - 0.10, 1.26) for z in (-1.22, -0.68)]
    hw.append(shipkit.beam((1.58, 1.26, -0.95), (1.52, 1.40, -0.95), 0.008, segments=4, bevel=0.0))  # link rod
    return {'skin': skin, 'pan': kit.join(pan, *ribs), 'hw': kit.join(*hw)}


# ---------------------------------------------------------------------------------------------
# Wells

def well_fittings():
    nw = M.NOSE_WELL
    parts = {'structure': [], 'metal': [], 'dark': []}
    z0, z1 = nw['z']
    for z in (z0 + 0.08, z1 - 0.08):  # frames across the well's roof
        parts['structure'].append(kit.box(2 * nw['x'] - 0.05, 0.05, 0.022, at=(0, 1.955, z), bevel=0.0))
    parts['metal'].append(shipkit.beam((-0.10, 1.93, z1 - 0.10), (-0.10, 1.86, 5.12), 0.022, segments=6))  # retraction actuator
    parts['metal'].append(kit.box(0.05, 0.045, 0.035, at=(0.06, 1.95, z0 + 0.14), bevel=0.0))              # uplock
    parts['dark'].append(kit.tube([(0.12, 1.96, z1 - 0.04), (0.125, 1.92, 5.2), (0.11, 1.90, z0 + 0.04)], 0.008, segments=4, steps=2))
    mx0, mx1 = M.MAIN_WELL['x']
    mz0, mz1 = M.MAIN_WELL['z']
    roof = M.wing_top(2.0) - M.MAIN_WELL['roof_under_top'] - 0.02
    for s in (1, -1):
        st = [kit.box(mx1 - mx0 - 0.04, 0.06, 0.025, at=((mx0 + mx1) / 2, roof - 0.03, z), bevel=0.0) for z in (mz0 + 0.07, mz1 - 0.07)]
        mt = [shipkit.beam((1.45, roof - 0.06, -1.15), (1.95, roof - 0.08, -1.15), 0.028, segments=6),
              kit.box(0.06, 0.05, 0.05, at=(1.55, roof - 0.04, -0.95), bevel=0.0)]
        pipe = [kit.tube([(1.42, roof - 0.03, mz1 - 0.04), (2.00, roof - 0.04, -0.75), (2.50, roof - 0.03, mz0 + 0.05)], 0.009, segments=4, steps=2)]
        if s < 0:
            st = [kit.mirror(b, 'x') for b in st]
            mt = [kit.mirror(b, 'x') for b in mt]
            pipe = [kit.mirror(b, 'x') for b in pipe]
        parts['structure'] += st
        parts['metal'] += mt
        parts['dark'] += pipe
    return {k: kit.join(*v) for k, v in parts.items()}


# ---------------------------------------------------------------------------------------------
# The ladder and its bay

DOWN = math.radians(-M.LADDER_DOWN)           # the stowed frame is the down frame turned back
T_AX = V(0, math.cos(DOWN), math.sin(DOWN))   # the treads' thickness: world up once down
D_AX = V(0, -math.sin(DOWN), math.cos(DOWN))  # the treads' depth: world +z once down
X_AX = V(1, 0, 0)


def ladder():
    hx, hy, hz = M.LADDER['hinge']
    half = M.LADDER['half']
    yr = 1.585
    upper = {'yellow': [], 'metal': [], 'tyre': []}
    lower = {'yellow': [], 'metal': [], 'tyre': []}
    for s in (-1, 1):
        x = hx + s * half
        upper['yellow'].append(kit.box(0.04, 0.06, 0.99, at=(x, yr, hz - 0.505), bevel=0.006))
        upper['metal'].append(cyl(0.022, 0.05, at=(x - s * 0.005, hy, hz - 0.01), segments=6))  # hinge lug
        upper['metal'].append(kit.box(0.044, 0.03, 0.05, at=(x, (hy + yr) / 2, hz - 0.03), bevel=0.0))
        lower['yellow'].append(kit.box(0.026, 0.04, 0.98, at=(x - s * 0.002, yr, hz - 0.51), bevel=0.0))
        foot_c = V(x, yr, hz - 1.0) + T_AX * -0.03
        lower['tyre'].append(obox(foot_c, X_AX, T_AX, D_AX, (0.05, 0.06, 0.07), bevel=0.008))
    for sec, ds, w in ((upper, (0.126, 0.410, 0.694, 0.978), 2 * half - 0.02), (lower, (0.432, 0.716), 2 * half - 0.03)):
        for d in ds:  # flat non-slip treads, 9 cm deep, 2.5 cm thick
            sec['tyre'].append(obox(V(hx, yr + (0.004 if sec is lower else 0.0), hz - d), X_AX, T_AX, D_AX, (w, 0.025, 0.09), bevel=0.004))
    return upper, lower


def bay_door():
    x0, x1 = M.LADDER_BAY_X
    z0, z1 = M.LADDER['bay']

    def under(x, z):
        le, te = M.le_at(x), M.te_at(x)
        return M.wing_y(x, (le - z) / (le - te), lower=True) - 0.006
    skin = slab(under, x0 + 0.004, x1 - 0.004, z0 + 0.004, z1 - 0.004, 0.015, nx=1, nz=2, bevel=0.003)
    pan = slab(lambda x, z: under(x, z) + 0.014, x0 + 0.03, x1 - 0.03, z0 + 0.04, z1 - 0.05, 0.007, nx=1, nz=1, bevel=0.0)
    hy = M.BAY_DOOR[1]
    hw = [cyl(0.009, 0.06, at=(x1 - 0.006, hy + 0.01, z), axis='z', segments=6) for z in (0.80, 1.16, 1.52)]
    return {'skin': skin, 'pan': pan, 'hw': kit.join(*hw)}


# ---------------------------------------------------------------------------------------------
# Kick steps and the grip

def kick(i):
    k = M.KICK[i]
    x0, x1 = k['x']
    z0, z1 = k['z']
    y = k['y']
    zm = (z0 + z1) / 2
    plate = kit.box(x1 - x0, 0.021, z1 - z0, at=((x0 + x1) / 2, y - 0.0145, zm), bevel=0.004)
    top = kit.box(x1 - x0 - 0.03, 0.008, z1 - z0 - 0.03, at=((x0 + x1) / 2, y - 0.004, zm), bevel=0.0)
    barrel = cyl(0.012, z1 - z0 - 0.04, at=(x0 + 0.008, y - 0.014, zm), axis='z', segments=6)
    stay = shipkit.beam((x1 - 0.07, y - 0.025, zm), (x0 + 0.03, y - 0.11, zm), 0.008, square=True, bevel=0.0)  # folds flat with the plate
    return {'metal': kit.join(plate, barrel, stay), 'tyre': top}


def grip():
    """A bent tube hoop: bar 1 cm under the pivot's height, legs 0.5 m down, a rubber hand grip."""
    gx, gy, gz = M.GRIP
    hoop = kit.tube([(gx, gy - 0.51, gz - 0.12), (gx, gy - 0.06, gz - 0.12), (gx, gy - 0.01, gz - 0.07),
                     (gx, gy - 0.01, gz + 0.07), (gx, gy - 0.06, gz + 0.12), (gx, gy - 0.51, gz + 0.12)],
                    0.014, segments=6, steps=2)
    sleeve = cyl(0.019, 0.10, at=(gx, gy - 0.01, gz), axis='z', segments=8)
    return {'hoop': hoop, 'sleeve': sleeve}


# ---------------------------------------------------------------------------------------------

def build(stand):
    n = nose_leg()
    stand.add('gear_nose', {'sleeve': 'plate', 'piston': 'bright', 'links': 'metal', 'lamp': 'metal', 'tyre': 'tyre', 'hub': 'plate', 'hose': 'dark'}, n)
    m = main_leg()
    paints = {'sleeve': 'plate', 'piston': 'bright', 'links': 'metal', 'tyre': 'tyre', 'hub': 'plate', 'hose': 'dark'}
    stand.add('gear_right', paints, {k: mirrored(b) for k, b in m.items()})
    stand.add('gear_left', paints, m)
    dp = {'skin': 'hull', 'pan': 'structure', 'hw': 'metal'}
    d = nose_door()
    stand.add('door_nose_r', dp, {k: mirrored(b) for k, b in d.items()})
    stand.add('door_nose_l', dp, d)
    d = main_door()
    stand.add('door_main_r', dp, {k: mirrored(b) for k, b in d.items()})
    stand.add('door_main_l', dp, d)
    stand.add('body', {'structure': 'structure', 'metal': 'metal', 'dark': 'dark'}, well_fittings())
    up, lo = ladder()
    stand.add('ladder', {k: k for k in up if up[k]}, {k: kit.join(*v) for k, v in up.items() if v})
    stand.add('ladder_lower', {k: k for k in lo if lo[k]}, {k: kit.join(*v) for k, v in lo.items() if v})
    stand.add('ladder_bay', {'skin': 'shield', 'pan': 'structure', 'hw': 'metal'}, bay_door())
    for i in (0, 1):
        stand.add('kick_%d' % i, {'metal': 'metal', 'tyre': 'tyre'}, kick(i))
    stand.add('grip', {'hoop': 'yellow', 'sleeve': 'tyre'}, grip())
