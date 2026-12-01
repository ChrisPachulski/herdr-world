# The Hail Mary's ground equipment (part 'yard'): what stays on the berth when she flies. The cradle
# she stands in (three posts, arms and curved saddles under the elbow tips, deck beams), the gantry
# up her aisle face (two I rails, flanges to the aisle, web run out as the car's guide blade; base
# plates and anchor bolts, foot gussets, splice plates every 3 m, braces to the two aisle-side
# tanks on pads), the striped step plate, the lift car at the rails' foot (welded tube frame and
# sling, checker floor plate on channels, kick plates, waist rails and slim bars, a steel roof
# plate sunk inside the yellow frame, roller trucks gripping the blades, call box, hoist cables), the
# head frame (two channels, grooved sheaves on pillow blocks, the amber lamp in its cage), the two
# sliding gate leaves on their top track and floor guide, and the quilted boarding sleeve with its
# hatch ring, dished door, port and handles.
#
# Frame (measures.py): metres, +y up, deck y = 0, +z the aisle, +x her left, her axis x = 0, z = 0.
# Everything is built in the berth's coordinates; the nodes' pivots are measures.NODES'.
#
# For the page:
# - Step plate top: middle (0, 0.16, 5.125), 1.6 across x by 0.35 along z, facing +y; six yellow
#   stripes 1 cm proud on it, 0.14 wide from x = -0.65 every 0.26.
# - Car posts: flat yellow faces 0.07 wide, x = +-0.785, z = 2.985 and 4.855, y 0.08 to 2.55.
# - Sleeve quilt between ribs: a cone about the axis (0, 15.11, z), z 0.86 to 2.86, r 0.55 to 0.74.
# - Hatch door: a dish facing +z, middle (0, 15.11, 2.935), r 0.56; the stencil goes on it.
# - Points: sill (0, 0.32, 4.95); call box (0.62, 1.22, 3.11); lamp (0, 15.89, 3.95); gate leaves'
#   feet (+-0.34, 0.32, 4.93), each sliding 0.68 outward along x, the path clear to x = +-1.36.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M


def rod(p0, p1, r, segments=8):
    """A plain round rod between two points: four triangles a side."""
    a, b = Vector(p0), Vector(p1)
    h = (b - a).length
    bm = kit.lathe([(0.0, -h / 2), (r, -h / 2), (r, h / 2), (0.0, h / 2)], segments)
    shipkit.along(bm, b - a)
    return kit.move(bm, *((a + b) / 2))


def bar(p0, p1, w, d=None, bevel=0.0):
    """A rectangular bar between two points, w by d in section."""
    a, b = Vector(p0), Vector(p1)
    bm = kit.box(w, (b - a).length, d or w, bevel=bevel)
    shipkit.along(bm, b - a)
    return kit.move(bm, *((a + b) / 2))


def bolt(at, r=0.016, h=0.014):
    """A hex bolt head standing on a plate (y up), its foot sunk 3 mm."""
    x, y, z = at
    bm = kit.lathe([(0.0, -0.003), (r, -0.003), (r, h), (0.0, h)], 4, start=math.pi / 4)
    return kit.move(bm, x, y, z)


def ring(profile, segments, axis='+z', at=(0, 0, 0)):
    """A closed lathe section turned onto an axis."""
    bm = kit.lathe(profile, segments, closed=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    shipkit.aim(bm, axis)
    return kit.move(bm, *at)


def solid(profile, segments, axis='+z', at=(0, 0, 0)):
    bm = kit.lathe(profile, segments)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    shipkit.aim(bm, axis)
    return kit.move(bm, *at)


# ---------------------------------------------------------------------------------------------
# The cradle: built for the bearing +z, then turned to each tank's.

def cradle_leg():
    foot, tip = M.CRADLE['foot'], M.ELBOW_TIP
    sy, sr = M.CRADLE['saddle']
    yel, stl = [], []
    stl.append(kit.box(M.CRADLE['pad'], 0.06, M.CRADLE['pad'], at=(0, 0.03, foot), bevel=0.012))           # base plate, on the deck
    stl += [bolt((sx * 0.34, 0.06, foot + sz * 0.34)) for sx in (-1, 1) for sz in (-1, 1)]                  # anchor bolts
    yel.append(kit.box(0.22, 0.68, 0.22, at=(0, 0.385, foot), bevel=0.01))                                  # the fabricated post
    yel.append(kit.box(0.3, 0.026, 0.3, at=(0, 0.737, foot), bevel=0.0))                                    # its cap plate
    g = [(0.105, 0.05), (0.3, 0.05), (0.105, 0.32)]
    yel.append(kit.extrude([(foot + z, y) for z, y in g], 0.018, bevel=0.0, plane='zy'))                    # gussets, four faces
    yel.append(kit.extrude([(foot - z, y) for z, y in g], 0.018, bevel=0.0, plane='zy'))
    arm = [(foot - 0.05, 0.745), (0.98, 0.745), (0.98, 0.69), (1.25, 0.6), (foot - 0.05, 0.5)]
    yel.append(kit.extrude(arm, 0.15, bevel=0.006, plane='zy'))                                             # the tapered arm in to the saddle
    stl.append(kit.box(0.17, 0.03, 0.2, at=(0, 0.758, sr), bevel=0.0))                                      # pivot block
    cz = tip[1]
    arc = [(math.sin(math.radians(a)) * rr, cz + math.cos(math.radians(a)) * rr)
           for rr, angles in ((0.13, range(-55, 56, 22)), (0.36, range(55, -56, -22))) for a in angles]
    stl.append(kit.extrude(arc, 0.04, bevel=0.0, plane='xz', at=(0, sy + 0.02, 0)))                         # the curved saddle pad, top y 0.81
    return yel, stl


def cradle(stand):
    for b in M.CRADLE['bearings']:
        yel, stl = cradle_leg()
        for bm in yel:
            stand.add('cradle', 'yellow', kit.turn(bm, 'y', math.degrees(b)))
        for bm in stl:
            stand.add('cradle', 'steel', kit.turn(bm, 'y', math.degrees(b)))
    bs = M.CRADLE['bearings']
    for b0, b1 in zip(bs, bs[1:] + bs[:1]):
        p0, p1 = Vector(M.at(b0, M.CRADLE['foot'])), Vector(M.at(b1, M.CRADLE['foot']))
        span, mid = (p1 - p0).length - 0.84, (p0 + p1) / 2
        beam = kit.box(0.12, 0.1, span, at=(0, 0.05, 0), bevel=0.0)                            # deck beam pad to pad, flat on the deck
        beam = kit.turn(beam, 'y', math.degrees(math.atan2(p1.x - p0.x, p1.z - p0.z)))
        stand.add('cradle', 'steel', kit.move(beam, mid.x, 0.0, mid.z))


# ---------------------------------------------------------------------------------------------
# The gantry: rails, braces, step plate.

def rail(sx):
    x0, z0, top = M.RAILS['x'] * sx, M.RAILS['z'], M.RAILS['top']
    f, t0, t1, w, b = 0.09, 0.062, 0.08, 0.008, -0.14                                                     # half flange, flange inner and outer face, half web, blade tip
    c = 0.008                                                                                               # chamfer on the aisle flange's tips, where the light catches
    i = [(-f, t1 - c), (-f + c, t1), (f - c, t1), (f, t1 - c), (f, t0), (w, t0), (w, -t0), (f, -t0), (f, -t1), (-f, -t1),
         (-f, -t0), (-w, -t0), (-w, -w), (b, -w), (b, w), (-w, w), (-w, t0), (-f, t0)]                    # an I, flanges facing the aisle and the ship, its web run out as the car's guide blade
    out = [kit.extrude([(x0 + sx * x, z0 + z) for x, z in i], top - 0.02, bevel=0.0, plane='xz', at=(0, 0.02 + (top - 0.02) / 2, 0))]
    out.append(kit.box(0.36, 0.03, 0.36, at=(x0, 0.015, z0), bevel=0.004))                                 # base plate, on the deck
    out += [bolt((x0 + a * 0.13, 0.03, z0 + b * 0.13)) for a in (-1, 1) for b in (-1, 1)]
    g = [(0.0, 0.02), (0.13, 0.02), (0.0, 0.3)]
    for sz in (-1, 1):                                                                                      # foot gussets on both flanges
        out.append(kit.extrude([(z0 + sz * (t1 - 0.005 + gz), gy) for gz, gy in g], 0.014, bevel=0.0, plane='zy', at=(x0, 0, 0)))
    for y in (3.0, 6.0, 9.0, 12.0):                                                                         # bolted splice plates on the aisle flange
        out.append(kit.box(2 * f + 0.02, 0.36, 0.012, at=(x0, y, z0 + t1 + 0.004), bevel=0.0))
    return out


def braces(sx):
    out = []
    bearing = M.TANK_BEARINGS[0] if sx > 0 else M.TANK_BEARINGS[2]
    x0, z0 = M.RAILS['x'] * sx, M.RAILS['z']
    for y in M.RAILS['braces']:
        land = Vector(M.on_tank(bearing, x0, z0, y))
        off, _ = M.tank_at(y)
        axis = Vector(M.at(bearing, off, y))
        n = (land - axis).normalized()
        start = Vector((x0, y, z0))
        out.append(bar(start, land, 0.06))                                                                  # the brace
        out.append(bar(Vector((x0, y - 0.9, z0)), land - n * 0.0 + Vector((0, -0.03, 0)), 0.045))          # its diagonal
        pad = kit.box(0.16, 0.16, 0.03, bevel=0.0)
        out.append(shipkit.place(pad, land - n * 0.025, n))                                                 # pad sunk 1 cm into the skin
        out.append(kit.box(0.2, 0.22, 0.012, at=(x0, y - 0.03, z0 - 0.084), bevel=0.0))                    # gusset plate on the rail's back flange
    return out


def step(stand):
    z0, z1 = M.STEP['z']
    stand.add('gantry', 'steel', kit.box(2 * M.STEP['half'], M.STEP['y'], z1 - z0, at=(0, M.STEP['y'] / 2, (z0 + z1) / 2), bevel=0.008))
    stripes = [kit.box(0.14, 0.02, z1 - z0 - 0.05, at=(-0.65 + 0.26 * k + 0.07, M.STEP['y'], (z0 + z1) / 2), bevel=0.0) for k in range(6)]
    stand.add('gantry', 'yellow', kit.join(*stripes))


# ---------------------------------------------------------------------------------------------
# The lift car, its rollers, its head frame and lamp (node 'car').

def car(stand):
    hw, (zb, zf), fl, hi = M.CAR['x'], M.CAR['z'], M.CAR['floor'], M.CAR['high']
    top = fl + hi                                                                                           # 2.52: nothing lower inside
    px, pzb, pzf = hw + 0.035, zb + 0.035, 4.855
    yel, stl = [], []
    for sx in (-1, 1):                                                                                      # corner posts and the sling stile
        for pz in (pzb, pzf):
            yel.append(kit.box(0.07, 2.5, 0.07, at=(sx * px, 1.33, pz), bevel=0.006))
        yel.append(kit.box(0.07, 2.5, 0.1, at=(sx * px, 1.33, M.RAILS['z']), bevel=0.0))
        yel.append(kit.box(0.06, 0.06, pzf - pzb, at=(sx * px, top + 0.035, (pzb + pzf) / 2), bevel=0.0))  # top side rails
        for y in (0.72, 1.1):                                                                               # waist rails
            yel.append(kit.box(0.05, 0.05, pzf - pzb, at=(sx * px, y, (pzb + pzf) / 2), bevel=0.0))
        for k in range(6):                                                                                  # slim bars to the waist
            z = zb + 0.12 + k * (zf - zb - 0.3) / 5
            if abs(z - M.RAILS['z']) > 0.09:
                stl.append(bar((sx * px, fl, z), (sx * px, 1.08, z), 0.016))
        stl.append(kit.box(0.008, 0.15, zf - zb - 0.1, at=(sx * (hw - 0.004), fl + 0.075, (zb + zf) / 2 - 0.03), bevel=0.0))  # kick plate
        stl.append(kit.box(0.08, 0.2, zf - zb, at=(sx * (hw + 0.04), 0.19, (zb + zf) / 2), bevel=0.0))  # side floor channel
    yel.append(kit.box(2 * px, 0.06, 0.06, at=(0, top + 0.035, pzb), bevel=0.0))                          # top back and front rails
    yel.append(kit.box(2 * px, 0.06, 0.06, at=(0, top + 0.035, pzf), bevel=0.005))
    for y in (0.72, 1.1):
        yel.append(kit.box(2 * hw, 0.05, 0.05, at=(0, y, pzb), bevel=0.0))
    for k in range(5):
        x = -hw + 0.25 * (k + 1)
        stl.append(bar((x, fl, pzb), (x, 1.08, pzb), 0.016))
    stl.append(kit.box(2 * hw - 0.02, 0.15, 0.008, at=(0, fl + 0.075, zb + 0.004 + 0.07), bevel=0.0))       # back kick plate
    stl.append(kit.box(2 * hw + 0.12, 0.04, zf - zb, at=(0, fl - 0.02, (zb + zf) / 2), bevel=0.004))       # checker floor plate, top y 0.32, edge at the sill
    stl.append(kit.box(2 * hw + 0.16, 0.19, 0.045, at=(0, 0.185, zf - 0.025), bevel=0.0))               # front sill channel
    stl.append(kit.box(2 * px - 0.04, 0.022, pzf - pzb - 0.04, at=(0, top + 0.048, (pzb + pzf) / 2), bevel=0.0))    # steel roof plate, sunk inside the yellow top rails
    yel.append(kit.box(2 * px + 0.16, 0.08, 0.1, at=(0, top + 0.13, M.RAILS['z']), bevel=0.0))          # the sling's crosshead
    # guide: top track and floor guide along the gate's whole path
    stl.append(kit.box(2.74, 0.05, 0.045, at=(0, 2.49, M.GATE['z']), bevel=0.0))
    stl.append(kit.box(2.72, 0.045, 0.04, at=(0, fl - 0.025, M.GATE['z'] - 0.005), bevel=0.0))
    for sx in (-1, 1):
        stl.append(kit.box(0.05, 0.05, 0.11, at=(sx * px, 2.49, (pzf + M.GATE['z']) / 2 + 0.01), bevel=0.0))   # track brackets
    # roller trucks: a bracket out to each rail's blade and two wheels gripping it, top and bottom
    for sx in (-1, 1):
        for y in (0.2, top - 0.05):
            stl.append(kit.box(0.09, 0.12, 0.3, at=(sx * 0.865, y, M.RAILS['z']), bevel=0.0))
            for sz in (-1, 1):
                wh = solid([(0.0, -0.014), (0.045, -0.014), (0.045, 0.014), (0.0, 0.014)], 8, '+x', (sx * 0.935, y, M.RAILS['z'] + sz * 0.054))
                stl.append(wh)
    # call box on the right back post
    cx, cy, cz = 0.62, 1.22, 3.11
    stl.append(kit.box(0.12, 0.2, 0.07, at=(cx, cy, cz), bevel=0.006))
    stl.append(kit.box(0.14, 0.02, 0.1, at=(cx, cy + 0.11, cz + 0.015), bevel=0.0))                       # hood
    stl.append(bar((cx + 0.04, cy, cz - 0.03), (px - 0.03, cy, pzb + 0.01), 0.03))                        # bracket to the post
    stand.add('car', 'yellow', kit.join(rod((cx, cy + 0.04, cz + 0.03), (cx, cy + 0.04, cz + 0.045), 0.016, 5)))
    stand.add('car', 'steel', kit.join(rod((cx, cy - 0.04, cz + 0.03), (cx, cy - 0.04, cz + 0.045), 0.016, 5)))
    # hoist cables from the crosshead up the rails' middle to the sheaves
    for sx in (-1, 1):
        stl.append(rod((sx * 0.3, top + 0.16, M.RAILS['z']), (sx * 0.3, 15.99, M.RAILS['z']), 0.012, 4))
    # head frame: two channels on the rails' tops, pillow blocks, sheaves, the lamp
    y0, y1 = M.HEAD['y']
    for sz in (-1, 1):
        yel.append(kit.box(2 * M.HEAD['half'], y1 - y0, 0.06, at=(0, (y0 + y1) / 2, M.RAILS['z'] + sz * 0.08), bevel=0.0))
    yel.append(kit.box(0.3, 0.02, 0.24, at=(0, y1 + 0.009, M.RAILS['z']), bevel=0.0))
    for sx in (-1, 1):
        yel.append(kit.box(0.34, 0.02, 0.3, at=(sx * M.RAILS['x'], y0 + 0.01, M.RAILS['z']), bevel=0.0))
        c = (sx * 0.45, 15.99, M.RAILS['z'])
        stl.append(solid([(0.0, -0.025), (0.15, -0.025), (0.13, 0.0), (0.15, 0.025), (0.0, 0.025)], 10, '+z', c))
        stl.append(rod((c[0], c[1], M.RAILS['z'] - 0.13), (c[0], c[1], M.RAILS['z'] + 0.13), 0.022, 8))
        stl.append(kit.box(0.08, c[1] - y1 + 0.03, 0.26, at=(c[0], (c[1] + y1) / 2, M.RAILS['z']), bevel=0.0))   # pillow block across both channels
    lx, ly, lz = M.HEAD['lamp']
    stand.add('car', 'lamp_amber', solid([(0.0, ly - 0.035), (0.04, ly - 0.035), (0.04, ly + 0.01), (0.028, ly + 0.035), (0.0, ly + 0.042)], 12, '+y', (lx, 0, lz)))
    stl.append(kit.box(0.11, 0.025, 0.11, at=(lx, ly - 0.045, lz), bevel=0.0))
    for a in range(4):
        dx, dz = math.cos(a * math.pi / 2 + math.pi / 4) * 0.055, math.sin(a * math.pi / 2 + math.pi / 4) * 0.055
        stl.append(bar((lx + dx, ly - 0.04, lz + dz), (lx + dx * 0.4, ly + 0.055, lz + dz * 0.4), 0.007))
    stand.add('car', 'yellow', kit.join(*yel))
    stand.add('car', 'steel', kit.join(*stl))


def leaf(sx):
    """One gate leaf: a yellow frame of tube, slim round bars, hanger rollers, the latch side."""
    w, h, z, fl = M.GATE['half'], M.GATE['high'], M.GATE['z'], M.CAR['floor'] + 0.002
    x0, x1 = (0.005, w - 0.005) if sx > 0 else (-w + 0.005, -0.005)
    xm = (x0 + x1) / 2
    yel = [kit.box(0.04, h, 0.04, at=(x0 + 0.02, fl + h / 2, z), bevel=0.004), kit.box(0.04, h, 0.04, at=(x1 - 0.02, fl + h / 2, z), bevel=0.004),
           kit.box(x1 - x0 - 0.08, 0.04, 0.036, at=(xm, fl + 0.02, z), bevel=0.004), kit.box(x1 - x0 - 0.08, 0.04, 0.036, at=(xm, fl + h - 0.02, z), bevel=0.004),
           kit.box(x1 - x0 - 0.08, 0.035, 0.03, at=(xm, fl + 0.95, z), bevel=0.0)]
    stl = []
    for k in range(7):
        x = x0 + 0.04 + (k + 0.5) * (x1 - x0 - 0.08) / 7
        stl.append(rod((x, fl + 0.03, z), (x, fl + h - 0.03, z), 0.007, 5))
    for xh in (x0 + 0.1, x1 - 0.1):                                                                         # hangers up past the track to their rollers
        stl.append(kit.box(0.045, 0.16, 0.008, at=(xh, 2.49, z + 0.032), bevel=0.0))
        stl.append(rod((xh, 2.535, z - 0.025), (xh, 2.535, z + 0.03), 0.022, 6))
    edge = x0 if sx > 0 else x1                                                                             # the meeting edge
    stl.append(kit.box(0.025, 0.12, 0.05, at=(edge + sx * 0.03, fl + 1.05, z + 0.03), bevel=0.0))       # latch body
    stl.append(bar((edge + sx * 0.06, fl + 0.97, z + 0.06), (edge + sx * 0.06, fl + 1.17, z + 0.06), 0.012))  # handle
    stl.append(bar((edge + sx * 0.06, fl + 0.98, z + 0.03), (edge + sx * 0.06, fl + 0.98, z + 0.065), 0.01))
    stl.append(bar((edge + sx * 0.06, fl + 1.16, z + 0.03), (edge + sx * 0.06, fl + 1.16, z + 0.065), 0.01))
    return kit.join(*yel), kit.join(*stl)


def sleeve(stand):
    y, (z0, z1), (r0, r1) = M.SLEEVE['y'], M.SLEEVE['z'], M.SLEEVE['r']
    cone = lambda z: r0 + (r1 - r0) * (z - z0) / (z1 - z0)
    at = (0, y, 0)
    ribs = [1.25, 1.65, 2.05, 2.45]
    prof = [(0.0, 0.82), (cone(0.82) - 0.01, 0.82)]
    zs = [0.86] + [v for zr in ribs for v in (zr, zr + 0.2)]
    zs = [v for v in zs if v < 2.6] + [2.86]
    for v in zs:
        rib = any(abs(v - zr) < 0.03 for zr in ribs)
        prof.append((cone(v) + (0.018 if rib else 0.006 if abs(v - 0.86) > 0.01 and v < 2.85 else 0.0), v))
    prof.append((0.0, 2.86))
    stand.add('sleeve', 'quilt', _along_z(prof, 20, at))
    stand.add('sleeve', 'joint', _ring_z([(r0 - 0.01, 0.75), (r0 + 0.05, 0.75), (r0 + 0.05, 0.88)], 20, at))
    stand.add('sleeve', 'joint', _ring_z([(r1 - 0.15, 2.84), (M.SLEEVE['hatch'], 2.86), (M.SLEEVE['hatch'], 2.95), (0.56, 2.95)], 20, at))
    stand.add('sleeve', 'hatch', _along_z([(0.0, 2.88), (0.575, 2.88), (0.575, 2.915), (0.4, 2.932), (0.0, 2.938)], 20, at))
    px, py = -0.27, y + 0.26
    stand.add('sleeve', 'machine', _ring_z([(0.06, 2.925), (0.1, 2.925), (0.1, 2.965), (0.06, 2.965)], 8, (px, py, 0)))
    stand.add('sleeve', 'lens', _along_z([(0.0, 2.92), (0.065, 2.92), (0.065, 2.95), (0.0, 2.95)], 8, (px, py, 0)))
    for sx, a in ((-1, 40), (1, -40)):
        c = Vector((sx * 0.3, y - 0.25, 2.95))
        d = Vector((math.cos(math.radians(a)), math.sin(math.radians(a)), 0)) * 0.12
        pts = [c - d + Vector((0, 0, -0.02)), c - d * 0.8 + Vector((0, 0, 0.03)), c + d * 0.8 + Vector((0, 0, 0.03)), c + d + Vector((0, 0, -0.02))]
        stand.add('sleeve', 'machine', kit.tube([tuple(p) for p in pts], 0.011, segments=5, steps=2))


def _along_z(profile, segments, at):
    """A lathe about an axis along +z through at: profile (r, z)."""
    bm = kit.lathe(profile, segments)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    shipkit.aim(bm, '+z')
    return kit.move(bm, at[0], at[1], 0.0)


def _ring_z(profile, segments, at):
    bm = kit.lathe(profile, segments, closed=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    shipkit.aim(bm, '+z')
    return kit.move(bm, at[0], at[1], 0.0)


def build(stand):
    cradle(stand)
    for sx in (-1, 1):
        stand.add('gantry', 'steel', kit.join(*rail(sx), *braces(sx)))
    step(stand)
    car(stand)
    for sx, node in ((1, 'gate_left'), (-1, 'gate_right')):
        yel, stl = leaf(sx)
        stand.add(node, 'yellow', yel)
        stand.add(node, 'steel', stl)
    sleeve(stand)
