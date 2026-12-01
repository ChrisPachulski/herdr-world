# Serenity's head and neck for her Blender hull (build(stand), all on node 'body'): z 0.6 to 14.0.
# Frame: measures.py's (ship metres, +z the nose, +y up, deck y 0, +x port). Angles a are lines.js's:
# 0 the port side's middle, M.MID the top, negative below. The neck is lofted from rings of
# M.neck_point (z 0.6 to 8.95, capped flat at 0.6 inside the body's dome), the head from rings of
# M.head_point squared aft of the glass into the wedge (HQ; z 7.4 to 14.0, capped at the nose), with
# hard chine lines at a -0.29 and -0.72; the neck runs into the head under a short lap on each flank.
# Over them: hairline seams, the bridge greenhouse in heavy frames on M.windscreen_at, the neck's
# canopy, the flank windows, the cheeks and neck bays, the chin, the brow fins and mast, the rust
# band, the lamps, ports, pipes and vents. Port side built, starboard mirrored.
#
# For the page:
# - EMBLEM_FACE, both neck flanks: neck_point a -0.11 to 0.31, z 6.42 to 7.53, facing out along
#   the flank normal, middle about neck_point(0.10, 6.98); left clean (seams only, nothing proud).
# - Bridge panes (paint 'glass') lie 8 mm proud of M.windscreen_at over M.BRIDGE_PANES, cut off
#   below the sill (GLASS_LOW, sin a = 0.1) so the nose's low band stays hull; frames and post
#   7 to 10 cm wide stand 5 cm proud, sunk 8 mm; nothing sinks more than 1 cm within 2 m of M.PILOT_EYE.
# - Lamps (paint 'lamp'): M.HEAD_LAMPS, M.NECK_LAMPS, M.CHIN_LAMPS, lit faces about 4 cm proud.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU, MID = math.tau, M.MID
GLASS_LOW = 1.47                                            # the glass's lowest edge from the top: sin a = 0.1, the sill
OUT = Vector((1, 0, 0))


# ---- helpers -----------------------------------------------------------------------------------
def _angles(extra, count=48):
    base = [-math.pi + TAU * k / count for k in range(count)]
    for e in extra:
        e = (e + math.pi) % TAU - math.pi
        base = [b for b in base if abs(b - e) > 0.03]
        base.append(e)
    return sorted(set(round(b, 6) for b in base))


def _zs(z0, z1, step, extra):
    n = max(1, round((z1 - z0) / step))
    zs = [z0 + (z1 - z0) * k / n for k in range(n + 1)]
    for e in extra:
        if z0 < e < z1:
            zs = [z for z in zs if abs(z - e) > 0.08]
            zs.append(e)
    return sorted(zs)


def _loft(point, angles, zs):
    """A closed solid through rings of point(a, z): quads between rings, a flat cap each end."""
    bm = bmesh.new()
    rings = [[bm.verts.new(point(a, z)) for a in angles] for z in zs]
    n = len(angles)
    for lo, hi in zip(rings, rings[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((lo[j], lo[k], hi[k], hi[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _normal(point, a, z):
    return (Vector(point(a, z, 0.05)) - Vector(point(a, z, 0.0))).normalized()


def _orient(bm, point, a, z):
    """Turns a sheet's faces to look out of the skin."""
    n = _normal(point, a, z)
    for f in bm.faces:
        f.normal_update()
        if f.normal.dot(n) < 0:
            f.normal_flip()
    return bm


def _sheet(point, a0, a1, z0, z1, na, nz, out):
    """A sheet lying out off the skin over a patch: its top only, facing out."""
    bm = bmesh.new()
    g = [[bm.verts.new(point(a0 + (a1 - a0) * i / na, z0 + (z1 - z0) * j / nz, out)) for i in range(na + 1)] for j in range(nz + 1)]
    for j in range(nz):
        for i in range(na):
            bm.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
    return _orient(bm, point, (a0 + a1) / 2, (z0 + z1) / 2)


def _lines(a0, a1, z0, z1, angles, zs):
    """A patch's own lines: its edges and every loft line between them, so a sheet over it never
    dips under the loft's facets."""
    lo, hi = min(a0, a1), max(a0, a1)
    aa = sorted(set([lo, hi] + [a for a in angles if lo + 0.01 < a < hi - 0.01]))
    zz = sorted(set([z0, z1] + [z for z in zs if z0 + 0.02 < z < z1 - 0.02]))
    return aa, zz


def _grid_sheet(point, aa, zz, out):
    """A sheet lying out off the skin on the lines aa by zz: its top only, facing out."""
    bm = bmesh.new()
    g = [[bm.verts.new(point(a, z, out)) for a in aa] for z in zz]
    for j in range(len(zz) - 1):
        for i in range(len(aa) - 1):
            bm.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
    return _orient(bm, point, (aa[0] + aa[-1]) / 2, (zz[0] + zz[-1]) / 2)


def _plate(point, a0, a1, z0, z1, na, nz, lo, hi):
    """A closed plate on the skin over a patch: its bottom lo off it (negative: sunk), top hi."""
    bm = bmesh.new()
    grids = []
    for out in (lo, hi):
        grids.append([[bm.verts.new(point(a0 + (a1 - a0) * i / na, z0 + (z1 - z0) * j / nz, out)) for i in range(na + 1)] for j in range(nz + 1)])
    b, t = grids
    for j in range(nz):
        for i in range(na):
            bm.faces.new((b[j][i], b[j][i + 1], b[j + 1][i + 1], b[j + 1][i]))
            bm.faces.new((t[j][i], t[j + 1][i], t[j + 1][i + 1], t[j][i + 1]))
    edge = [(0, i) for i in range(na)] + [(j, na) for j in range(nz)] + [(nz, i) for i in range(na, 0, -1)] + [(j, 0) for j in range(nz, 0, -1)]
    for (j0, i0), (j1, i1) in zip(edge, edge[1:] + edge[:1]):
        bm.faces.new((b[j0][i0], b[j1][i1], t[j1][i1], t[j0][i0]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _bar(point, path, w, lo, hi, steps=3, ext=None):
    """A closed bar standing on the skin along a path of (a, z) corners: w wide, from lo to hi off
    the skin, its ends run on ext past the first and last corners (mitre by overlap)."""
    pts = []
    for (a0, z0), (a1, z1) in zip(path, path[1:]):
        for s in range(steps):
            t = s / steps
            pts.append((a0 + (a1 - a0) * t, z0 + (z1 - z0) * t))
    pts.append(path[-1])
    ps = [Vector(point(a, z)) for a, z in pts]
    ns = [_normal(point, a, z) for a, z in pts]
    e = w / 2 if ext is None else ext
    bm = bmesh.new()
    rings = []
    for i, (p, n) in enumerate(zip(ps, ns)):
        tg = (ps[min(i + 1, len(ps) - 1)] - ps[max(i - 1, 0)]).normalized()
        if i == 0:
            p = p - tg * e
        if i == len(ps) - 1:
            p = p + tg * e
        sd = n.cross(tg).normalized() * (w / 2)
        rings.append([bm.verts.new(p - sd + n * lo), bm.verts.new(p + sd + n * lo), bm.verts.new(p + sd + n * hi), bm.verts.new(p - sd + n * hi)])
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(4):
            m = (k + 1) % 4
            bm.faces.new((r0[k], r0[m], r1[m], r1[k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _fan(point, corners, out, sub=3):
    """A sheet over a polygon of (a, z) corners, fanned from its middle, lying out off the skin."""
    ca = sum(c[0] for c in corners) / len(corners)
    cz = sum(c[1] for c in corners) / len(corners)
    ring = []
    for (a0, z0), (a1, z1) in zip(corners, corners[1:] + corners[:1]):
        for s in range(sub):
            t = s / sub
            ring.append((a0 + (a1 - a0) * t, z0 + (z1 - z0) * t))
    bm = bmesh.new()
    c = bm.verts.new(point(ca, cz, out))
    mids = [bm.verts.new(point(ca + (a - ca) * 0.5, cz + (z - cz) * 0.5, out)) for a, z in ring]
    vs = [bm.verts.new(point(a, z, out)) for a, z in ring]
    n = len(vs)
    for i in range(n):
        k = (i + 1) % n
        bm.faces.new((c, mids[i], mids[k]))
        bm.faces.new((mids[i], vs[i], vs[k], mids[k]))
    return _orient(bm, point, ca, cz)


def _shrink(corners, k):
    ca = sum(c[0] for c in corners) / len(corners)
    cz = sum(c[1] for c in corners) / len(corners)
    return [(ca + (a - ca) * k, cz + (z - cz) * k) for a, z in corners]


def _lamp(at, normal, r, up=(0, 1, 0)):
    """A short flanged housing in 'iron' with a round lit face: {'iron', 'lamp'}."""
    housing = _prism(r * 1.6, 0.05, 6, r2=r * 1.25)
    lens = kit.move(_prism(r, 0.025, 12, r2=r * 0.92), 0, 0, 0.035)
    for bm in (housing, lens):
        shipkit.place(bm, at, normal, up)
    return {'iron': housing, 'lamp': lens}


def HPF(a, z, out=0.0):
    """M.head_point with its chine kept from folding the keel over itself under the nose."""
    x, y, zz = M.head_point(a, z, out)
    x0 = M.windscreen_at(a, z, out)[0]
    if x0:
        x = math.copysign(max(x * math.copysign(1.0, x0), 0.25 * abs(x0)), x0)
    return (x, y, zz)


def _square_ring(z):
    """M.HEAD's section at z made boxier: a flat sloping top and slab sides aft of the glass, as
    the reference's wedge has (squareness 4.6 above, 4.2 below), easing back to M.HEAD's own by
    z 11.7 so the glass lies on windscreen_at as drawn."""
    r = M.ring_at(M.HEAD, z)
    w = M.clamp((11.7 - z) / 1.5)
    return r, r[:5] + (r[5] + (4.6 - r[5]) * w, r[6] + (max(r[6], 4.2) - r[6]) * w)


def HQ(a, z, out=0.0):
    """The head's skin as built: HPF with its section squared aft of the glass."""
    x, y, zz = HPF(a, z, out)
    r, q = _square_ring(z)
    if q == r:
        return (x, y, zz)
    p0, p1 = M.rim(r, a, -out), M.rim(q, a, -out)
    return (x + p1[0] - p0[0], y + p1[1] - p0[1], zz)


def _blade(point, x, z, top=9.28, chord=0.34, thick=0.028):
    """A thin antenna blade standing on the skin at (x, z), raked aft, its top under y top: a
    closed six-sided plate, its root sunk 3 cm into the skin."""
    ys = []
    for dz in (0.0, -chord):
        a = math.acos(max(-1.0, min(1.0, x / 1.9)))
        ys.append(point(a, z + dz)[1])
    y0 = min(ys) - 0.03
    h = top - max(ys)
    prof = [(z, y0), (z - chord, y0), (z - chord - 0.16, y0 + 0.03 + h), (z - chord * 0.55 - 0.16, y0 + 0.03 + h), (z - 0.04, y0 + 0.05 + h * 0.3)]
    bm = bmesh.new()
    vs = [[bm.verts.new((x + s * thick / 2, py, pz)) for pz, py in prof] for s in (-1, 1)]
    n = len(prof)
    for i in range(n):
        k = (i + 1) % n
        bm.faces.new((vs[0][i], vs[0][k], vs[1][k], vs[1][i]))
    bm.faces.new(vs[0])
    bm.faces.new(list(reversed(vs[1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _prism(r, h, segs, r2=None):
    """A short round solid along local z from 0 to h: segs sides, flat ends (r2 its top radius)."""
    bm = bmesh.new()
    t = r if r2 is None else r2
    lo = [bm.verts.new((r * math.cos(TAU * k / segs), r * math.sin(TAU * k / segs), 0.0)) for k in range(segs)]
    hi = [bm.verts.new((t * math.cos(TAU * k / segs), t * math.sin(TAU * k / segs), h)) for k in range(segs)]
    for k in range(segs):
        m = (k + 1) % segs
        bm.faces.new((lo[k], lo[m], hi[m], hi[k]))
    bm.faces.new(list(reversed(lo)))
    bm.faces.new(hi)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _ring(r_in, r_out, h, segs):
    """A flat ring along local z from 0 to h, its outer top edge chamfered: a flange's lip."""
    c = min(h * 0.5, (r_out - r_in) * 0.3)
    prof = [(r_in, 0.0), (r_out, 0.0), (r_out, h - c), (r_out - c, h), (r_in, h)]
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.cos(TAU * k / segs), r * math.sin(TAU * k / segs), y)) for k in range(segs)] for r, y in prof]
    for p, q in zip(range(len(prof)), list(range(1, len(prof))) + [0]):
        for k in range(segs):
            m = (k + 1) % segs
            bm.faces.new((rings[p][k], rings[p][m], rings[q][m], rings[q][k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _on(point, a, z, out=0.0):
    return Vector(point(a, z, out)), _normal(point, a, z)


# ---- build -------------------------------------------------------------------------------------
def build(stand):
    NP, HP, WS = M.neck_point, HQ, M.windscreen_at
    pane_a = [MID + s * d for s in (1, -1) for d in (0.045, 0.63, 1.05, GLASS_LOW)]
    chines = [-0.29, -0.72, -math.pi + 0.29, -math.pi + 0.72]  # the hard chine under the cheek, both sides
    head_a = _angles(pane_a + chines, 26)
    neck_a = _angles([MID + s * d for s in (1, -1) for d in (0.42,)], 20)
    head_z = sorted(set(_zs(7.4, 14.0, 0.85, [8.6, 10.15, 11.8, 12.51, 13.4, 13.82, 13.95]) + [14.0]))  # keep the nose's own ring at 14.0
    neck_z = _zs(M.NECK_ROOT_Z, M.HEAD_JOINT_Z, 0.85, [2.2, 3.4, 4.52, 5.72, 6.9, 7.8])

    # -- the two lofts, in the hull's paint
    stand.add('body', 'hull', _loft(NP, neck_a, neck_z), smooth=35)
    stand.add('body', 'hull', _loft(HP, head_a, head_z), smooth=28)

    # -- hairline seams, a few toned panels, rivets on the neck flanks and along the chine
    hs, ns = (lambda u, v, off=0.0: Vector(HQ(MID - u, v, off))), M.skin(NP)
    hgrid = (sorted((MID - a) % TAU for a in head_a), head_z)
    ngrid = (sorted((MID - a) % TAU for a in neck_a), neck_z)
    paint = {'seams': 'seam', 'tones': 'plate', 'rivets': 'iron'}
    # neck: under and beside the canopy (u 0.42 .. TAU-0.42); aft of z 3.4 it is in the dome, unseamed
    stand.add('body', paint, shipkit.seamed(ns, 0.42, TAU - 0.42, 3.4, 6.9, grid=ngrid, panel_size=(1.0, 1.1), width=M.SEAM_WIDTH, seed=11, tones=0.15, rivets=None, pitch=0.6))
    # head: all round aft of the glass, under it only forward of it
    stand.add('body', paint, shipkit.seamed(hs, 0.0, TAU, 7.6, 11.8, grid=hgrid, panel_size=(0.85, 1.0), width=M.SEAM_WIDTH, seed=21, tones=0.15, rivets=None, pitch=0.45))
    stand.add('body', paint, shipkit.seamed(hs, 1.71, TAU - 1.71, 11.8, 13.95, grid=hgrid, panel_size=(0.8, 0.9), width=M.SEAM_WIDTH, seed=22, tones=0.15, rivets=None, pitch=0.45))

    # -- where the neck runs into the head: a short stepped lap on each flank only, no ring
    for lo, hi in ((-0.55, 0.62), (math.pi - 0.62, math.pi + 0.55)):
        stand.add('body', 'plate', _plate(HP, lo, hi, 7.40, 7.62, 10, 1, -0.03, 0.022), smooth=35)

    # -- the bridge greenhouse: panes 8 mm proud on windscreen_at, frames and post 2.5 to 3 cm proud
    for p in M.BRIDGE_PANES:                                # glass stops at the sill line: the nose's low band stays hull
        (a0, a1), (z0, z1) = p['a'], p['z']
        a0, a1 = max(a0, MID - GLASS_LOW), min(a1, MID + GLASS_LOW)
        stand.add('body', 'glass', _grid_sheet(WS, *_lines(a0, a1, z0, z1, head_a, head_z), 0.008), smooth=40)
    frames = []
    for s in (1, -1):
        edge = lambda d: MID - s * d
        for d, w in ((0.63, 0.08), (1.05, 0.07)):           # mullions: between low and cheek panes, and across the cheek
            frames.append(_bar(WS, [(edge(d), 11.8), (edge(d), 12.51), (edge(d), 13.82)], w, -0.008, 0.05, steps=2))
        frames.append(_bar(WS, [(edge(GLASS_LOW), 11.76), (edge(GLASS_LOW), 12.51), (edge(GLASS_LOW), 13.86)], 0.10, -0.008, 0.055, steps=2))  # the outer jamb
    for z, w in ((11.8, 0.10), (12.51, 0.08), (13.82, 0.10)):  # sill, transom, head of the glass
        frames.append(_bar(WS, [(MID - GLASS_LOW - 0.04, z), (MID, z), (MID + GLASS_LOW + 0.04, z)], w, -0.008, 0.05, steps=5))
    frames.append(_bar(WS, [(MID, 11.8), (MID, 12.8), (MID, 13.82)], 0.09, -0.008, 0.05, steps=2))   # the centre post
    stand.add('body', 'iron', kit.join(*frames), smooth=30)

    # -- the canopy on the neck's top: three panes, a heavy frame, cross bars in 'plate'
    (ca0, ca1), (cz0, cz1) = M.CANOPY['a'], M.CANOPY['z']
    stand.add('body', 'glass', _grid_sheet(NP, *_lines(ca0, ca1, cz0, cz1, neck_a, neck_z), 0.015), smooth=40)
    cframe = [_bar(NP, [(ca0, cz0), (ca0, cz1)], 0.10, -0.01, 0.06, steps=3),
              _bar(NP, [(ca1, cz0), (ca1, cz1)], 0.10, -0.01, 0.06, steps=3),
              _bar(NP, [(ca0 - 0.03, cz0), (MID, cz0), (ca1 + 0.03, cz0)], 0.10, -0.01, 0.06, steps=4),
              _bar(NP, [(ca0 - 0.03, cz1), (MID, cz1), (ca1 + 0.03, cz1)], 0.10, -0.01, 0.06, steps=4)]
    stand.add('body', 'iron', kit.join(*cframe), smooth=30)
    stand.add('body', 'plate', kit.join(*[_bar(NP, [(ca0, z), (MID, z), (ca1, z)], 0.06, -0.01, 0.045, steps=2) for z in M.CANOPY['bars']]), smooth=30)

    # -- the rust band either side of the canopy
    (r0, r1), (rz0, rz1) = M.RUST_BAND['a'], M.RUST_BAND['z']
    for lo, hi in ((r0, r1), (math.pi - r1, math.pi - r0)):
        stand.add('body', 'rust', _plate(NP, lo, hi, rz0, rz1, 1, 4, -0.01, 0.05), smooth=35)

    # -- port-side things, mirrored to starboard
    side = {k: [] for k in ('glass', 'iron', 'dark', 'duct', 'plate', 'lamp', 'silver', 'seam')}

    def put(shapes):
        for k, bm in shapes.items():
            side[k].append(bm)

    # flank window: pentagon in a thick raised frame
    pane = M.NECK_PANE
    side['glass'].append(_fan(NP, pane, 0.015))
    ring = pane + pane[:1]
    side['iron'].append(_bar(NP, ring, 0.11, -0.01, 0.07, steps=2, ext=0.055))

    # cheek under the glass: an iron lip round a dark floor with ducts and a lamp-like fitting
    cheek = [(-0.29, 10.12), (-0.14, 10.54), (-0.19, 12.59), (-0.25, 13.48), (-0.59, 12.50), (-0.62, 11.12)]
    side['iron'].append(_bar(HP, cheek + cheek[:1], 0.08, -0.01, 0.09, steps=2, ext=0.04))
    side['dark'].append(_fan(HP, _shrink(cheek, 0.97), 0.012))
    for k, (a, z) in enumerate([(-0.32, 11.1), (-0.34, 12.1)]):
        p, n = _on(HP, a, z, 0.0)
        p0, _ = _on(HP, a, z - 0.3, 0.07)
        p1, _ = _on(HP, a, z + 0.3, 0.07)
        side['duct'].append(shipkit.beam(p0, p1, 0.075 - 0.01 * k, segments=10, bevel=0.01))
    p, n = _on(HP, -0.17, 10.42)
    side['iron'].append(shipkit.place(_prism(0.29, 0.06, 24, r2=0.27), p - n * 0.01, n))
    side['dark'].append(shipkit.place(_prism(0.19, 0.07, 20, r2=0.18), p - n * 0.01, n))

    # neck bay low on the flank: frame, dark back, ducting
    # neck bay low on the flank: a stepped lip, a dark floor filled with ducts and ribs, a lamp
    bay = [(-0.62, 4.0), (-0.30, 4.0), (-0.30, 7.1), (-0.62, 7.1)]
    side['iron'].append(_bar(NP, bay + bay[:1], 0.12, -0.01, 0.05, steps=2, ext=0.06))   # the outer step
    side['plate'].append(_bar(NP, _shrink(bay, 0.93) + _shrink(bay, 0.93)[:1], 0.05, -0.01, 0.10, steps=2, ext=0.025))  # the inner lip
    side['dark'].append(_sheet(NP, -0.60, -0.32, 4.05, 7.05, 3, 8, 0.006))
    for k, (a, r) in enumerate(((-0.53, 0.055), (-0.45, 0.07), (-0.37, 0.05))):
        pts = [Vector(NP(a, z, 0.006 + r)) for z in (4.1, 5.0, 6.1, 7.0)]
        put({'duct': shipkit.pipe_run([tuple(q) for q in pts], r, clamp_every=9, segments=8, steps=1)['pipe']})
    for z in (4.55, 5.55, 6.55):                # ribs across the floor, over the ducts
        side['iron'].append(_bar(NP, [(-0.59, z), (-0.33, z)], 0.04, -0.005, 0.16, steps=2, ext=0.0))

    # pipe run along the shoulder
    pr = shipkit.pipe_run([NP(0.53, z, 0.05) for z in (3.2, 4.6, 6.0, 7.3)], 0.04, clamp_every=3.0, segments=8, steps=2)
    put({'duct': pr['pipe'], 'iron': pr['clamps']})

    # twin round ports
    for z in (3.28, 3.69):
        p, n = _on(NP, 0.16, z)
        side['iron'].append(shipkit.place(_prism(0.13, 0.035, 16, r2=0.12), p - n * 0.008, n))
        side['dark'].append(shipkit.place(_prism(0.085, 0.045, 12), p - n * 0.008, n))

    # louvred vents in the lower flank
    va0, va1, vz0, vz1 = -1.20, -0.99, 4.27, 7.49
    side['dark'].append(_sheet(NP, va0, va1, vz0, vz1, 2, 6, 0.004))
    box = [(va1, vz0), (va1, vz1), (va0, vz1), (va0, vz0)]
    side['iron'].append(_bar(NP, box + box[:1], 0.07, -0.01, 0.06, steps=2, ext=0.035))
    nl = 7
    for k in range(nl):                                     # louvres across the vent, each a slat tilted by its depth
        z = vz0 + 0.12 + (vz1 - vz0 - 0.24) * k / (nl - 1)
        side['plate'].append(_bar(NP, [(va0 + 0.01, z), (va1 - 0.01, z)], 0.07, -0.004, 0.035, steps=1, ext=0.0))

    # lamps
    for z in M.HEAD_LAMPS['z']:
        p, n = _on(HP, M.HEAD_LAMPS['a'], z)
        put(_lamp(p - n * 0.01, n, M.HEAD_LAMPS['r']))
    for z in M.NECK_LAMPS['z']:
        p, n = _on(NP, M.NECK_LAMPS['a'], z)
        put(_lamp(p - n * 0.01, n, M.NECK_LAMPS['r']))

    # brow blades along the spine, raked aft (port row, starboard mirrors)
    for z, xb in ((8.72, 0.42), (9.18, 0.32), (9.64, 0.24)):
        side['iron'].append(_blade(HP, xb, z))

    for k in list(side.keys()):
        if not side[k]:
            continue
        port = kit.join(*side[k])
        star = kit.mirror(kit.copy(port), 'x')
        stand.add('body', k, kit.join(port, star), smooth=35)


    # mast on the spine (one, at port of centre)
    stand.add('body', 'iron', kit.join(kit.cylinder(0.03, 0.30, at=(-0.31, 9.14, 8.7), segments=10, bevel=0.005),
                                       kit.cylinder(0.06, 0.05, at=(-0.31, Vector(HP(MID, 8.7)).y - 0.02, 8.7), segments=12, bevel=0.008)), smooth=35)

    # chin: a stepped block under the nose with a small hatch, and its two lamps
    chin = kit.box(1.3, 0.16, 0.9, at=(0, 5.70, 13.42), bevel=0.02)
    stand.add('body', 'iron', chin, smooth=30)
    stand.add('body', 'brass', kit.join(*[kit.box(0.06, 0.02, 0.04, at=(x, 5.585, 13.58), bevel=0.004) for x in (-0.15, 0.15)]), smooth=30)
    stand.add('body', 'iron', kit.box(0.5, 0.02, 0.34, at=(0, 5.585, 13.38), bevel=0.006), smooth=30)
    for x, y, z in M.CHIN_LAMPS:
        n = Vector((0, -0.5, 1)).normalized()
        L = _lamp(Vector((x, y, z)) - n * 0.02, n, 0.089)
        stand.add('body', {'iron': 'iron', 'lamp': 'lamp'}, L)
