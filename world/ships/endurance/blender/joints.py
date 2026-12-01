# The Endurance's joints and main engines, modelled for the Blender hull (frames 06, 07, 12, 01).
#
# Builds, on the ring's nodes (M.JOINT_NODE, M.MODULE_NODE):
# - the twelve joints between the ring's modules: a turned boss whose axis runs fore and aft (one
#   white body end to end, a grey cap on each end with a lipped rim round a recessed fitting face:
#   grey bars 6 cm wide over a 'dark' disc on the fore faces of the four lowest joints), and on the
#   airlock joints (M.AIRLOCKS) a stub standing radially out from the boss with a grey crown and a
#   cell face; the arms into the modules are not built here yet (over the share);
# - the four main engines on the aft faces of the plain modules (M.PLAIN): a bevelled charcoal
#   housing with a raised grey frame and two side rails, and three bells, each a grey shell with a
#   rolled lip, a 'bell' liner flaring down to a throat (open there) and a 'nozzle' throat disc
#   standing forward of the liner's inner cone, so the throat shows.
#
# Frame: every piece is built in a frame's own coordinates (u along the ring toward k + 1, r out
# from the hub's axis, w fore) and laid down by that frame's at(): M.joint_frame(j) for a joint,
# M.module_frame(k) (canted by M.CANT[k]) for an engine. Round things are lathes: 24 sides where
# the eye comes near (the end lips of the four lowest joints, the bells' shells), fewer up the
# wheel where the ring is 10 to 17 m over the deck. The share is 8800 triangles in all.
#
# For the page:
# - joint j's fitting faces: 'fitting' discs (or 'fitting' bars over a 'dark' disc on the fore
#   faces of the lowest joints) centred on joint_frame(j).at(0, joint_centre(j), +-(joint_long(j)
#   - 0.06)), radius 0.37, facing +-z; kind (j + (1 if aft else 0)) % 3 as today.
# - an airlock stub's cell face: 'fitting', radius 0.177, centred on at(0, joint_centre(j) + 0.42
#   + 0.51 + 0.10), facing out (joint_frame(j)['out']).
# - the bells: lips exactly on M.nozzles()' lip centres, axes -module_frame(k)['z']; the 'bell'
#   liners and 'nozzle' throat discs are separate pieces for the burn. Nothing passes the lip plane.
# - white body and arms, charcoal necks and housings are left smooth for the plates pictures.
import math

import bmesh

import kit
import shipkit
import measures as M

NEAR = (11, 0, 10, 1)                                       # the lowest joints: nearest the eye
MID = (2, 9)                                                # level with the hub
BOLTED = (11, 0)                                            # bolt heads on the fore lip of the two lowest


def laid(bm, f, du=0.0, dr=0.0, dw=0.0):
    """bm, built in a frame's (u, r, w) coordinates, laid down by the frame's at(). at() is a
    left-handed map, so the faces are turned back to face out."""
    for v in bm.verts:
        x, y, z = v.co
        v.co = f['at'](x + du, y + dr, z + dw)
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


def turned(profile, n, axis):
    """A lathe of profile round the local y axis, turned to lie along axis."""
    return shipkit.aim(kit.lathe(profile, n), axis)


###############
# Joints
###############

def module_wall(j, side):
    """u, in joint j's frame at the ring's plane, where the neighbouring module's side wall stands
    (side +1: module j + 1, -1: module j)."""
    k = (j + 1) % 12 if side > 0 else j
    wide = M.module_size(k)[0]
    rc = M.joint_centre(j)
    t = math.radians(15.0)
    return side * (rc * math.sin(t) - wide / 2) / math.cos(t)


def fitting_face(stand, node, f, rc, w, s, kind, rich, n=16):
    """The recessed fitting face at the end w (sign s) of a boss: a 'fitting' disc for the page's
    picture, or on the near fore faces proud 'fitting' bars over a 'dark' disc."""
    back = s * (w - 0.07)                                   # the neck's end: the back of the recess
    if not rich:
        disc = turned([(0, -0.012), (0.375, 0.0), (0, 0.010)], n, '+z')
        stand.add(node, 'fitting', laid(disc, f, 0, rc, back + s * 0.012))
        return
    disc = turned([(0, -0.012), (0.38, 0.0), (0, 0.006)], 16, '+z')
    stand.add(node, 'dark', laid(disc, f, 0, rc, back + s * 0.008))
    depth = (back - s * 0.01, back + s * 0.06)              # the bars: sunk 1 cm, 6 cm proud of the back
    bars = []
    if kind == 1:                                           # hexagon cells: a hexagon and six spokes to the rim
        corner = [(0.2 * math.cos(math.radians(60 * i)), rc + 0.2 * math.sin(math.radians(60 * i))) for i in range(6)]
        for i in range(6):
            (u0, r0), (u1, r1) = corner[i], corner[(i + 1) % 6]
            bars.append(((u0, r0), (u1, r1)))
            a = math.radians(60 * i)
            bars.append(((u0, r0), (0.39 * math.cos(a), rc + 0.39 * math.sin(a))))
    elif kind == 2:                                         # a spoked wheel: six spokes from a hub
        for i in range(6):
            a = math.radians(60 * i + 30)
            bars.append(((0.07 * math.cos(a), rc + 0.07 * math.sin(a)), (0.39 * math.cos(a), rc + 0.39 * math.sin(a))))
    else:                                                   # a ring of small cells: eight short ribs round an inner ring
        for i in range(8):
            a = math.radians(45 * i + 22.5)
            bars.append(((0.22 * math.cos(a), rc + 0.22 * math.sin(a)), (0.39 * math.cos(a), rc + 0.39 * math.sin(a))))
    mid = (depth[0] + depth[1]) / 2
    thick = abs(depth[1] - depth[0])
    for (u0, r0), (u1, r1) in bars:
        bm = shipkit.beam((u0, r0, mid), (u1, r1, mid), 0.03, square=True, bevel=0.0)
        for v in bm.verts:
            v.co.z = mid + (v.co.z - mid) * (thick / 0.06)    # the bar's depth stretched to thick
        stand.add(node, 'grey', laid(bm, f))
    if kind == 2:                                           # the spoked wheel's hub
        hub = turned([(0, -thick / 2), (0.08, -thick / 2), (0.08, thick / 2), (0, thick / 2)], 12, '+z')
        stand.add(node, 'grey', laid(hub, f, 0, rc, mid))


def joint(stand, j):
    f = M.joint_frame(j)
    node = M.JOINT_NODE[j]
    rc = M.joint_centre(j)
    L = M.joint_long(j)
    near, mid = j in NEAR, j in MID
    n = 20 if near else 16 if mid else 12                   # the boss's sides
    a = L - 0.07                                            # the neck's ends: the backs of the recesses
    body = [(0, -a), (0.44, -a), (0.44, a), (0, a)]           # one white turned body from end to end (frame 06)
    stand.add(node, 'white', laid(turned(body, n, '+z'), f, 0, rc, 0))
    for s in (1, -1):
        rich = near and s > 0
        cn = 20 if rich else 18 if near else 16 if mid else 12
        if rich:
            cap = [(0.41, L - 0.17), (0.485, L - 0.12), (0.485, L - 0.014), (0.385, L)]
        else:
            cap = [(0.41, L - 0.17), (0.485, L - 0.03), (0.385, L)]
        bm = shipkit.aim(kit.lathe(cap, cn, closed=True), '+z')
        if s < 0:
            kit.mirror(bm, 'z')
        stand.add(node, 'grey', laid(bm, f, 0, rc, 0))
        kind = (j + (1 if s < 0 else 0)) % 3
        fitting_face(stand, node, f, rc, L, s, kind, rich, 16 if near or mid else 10)
        if rich and j in BOLTED:                            # a ring of bolt heads on the lip's top
            for i in range(6):
                t = math.radians(60 * i + 30)
                p = (0.44 * math.cos(t), rc + 0.44 * math.sin(t), L - 0.006)
                stand.add(node, 'grey', laid(kit.box(0.034, 0.034, 0.028, at=p, bevel=0.0), f))
    if j in M.AIRLOCKS:                                     # the airlock stub, standing out from the boss
        foot = rc + 0.40
        tip = foot + 0.51
        stub = [(0, -0.06), (0.21, -0.06), (0.24, 0.51), (0, 0.51)]
        stand.add(node, 'white', laid(kit.lathe(stub, 12), f, 0, foot, 0))
        crown = [(0, -0.02), (0.255, -0.02), (0.20, 0.095), (0, 0.095)]
        stand.add(node, 'grey', laid(kit.lathe(crown, 16), f, 0, tip, 0))
        face = [(0, -0.01), (0.177, 0.0), (0, 0.008)]
        stand.add(node, 'fitting', laid(kit.lathe(face, 16), f, 0, tip + 0.095, 0))


###############
# Engines
###############

def engine(stand, k):
    f = M.module_frame(k)
    node = M.MODULE_NODE[k]
    E = M.ENGINE
    hu, hr, hw = E['half']
    r0 = E['r']
    aft = E['w'] - hw                                       # the housing's aft face (= base_w)
    stand.add(node, 'charcoal', laid(kit.box(2 * hu, 2 * hr, 2 * hw + 0.02, at=(0, r0, E['w'] + 0.01), bevel=0.05), f))
    rim = 0.05                                              # the raised rim round the aft face: four bars
    for (cu, cr, wu, wr) in ((0, r0 + hr - rim, 2 * hu - 0.06, 2 * rim), (0, r0 - hr + rim, 2 * hu - 0.06, 2 * rim),
                             (hu - rim, r0, 2 * rim, 2 * hr - 0.06), (-hu + rim, r0, 2 * rim, 2 * hr - 0.06)):
        stand.add(node, 'grey', laid(kit.box(wu, wr, 0.08, at=(cu, cr, aft + 0.02), bevel=0.0), f))
    for s in (1, -1):                                       # the rails down two sides
        stand.add(node, 'chine', laid(kit.box(0.08, 2 * hr - 0.1, 0.30, at=(s * (hu + 0.03), r0, E['w'] - 0.02), bevel=0.0), f))
    L = E['base_w'] - E['lip_w']                            # 0.27: how far a bell stands aft of the housing
    for du, dr in E['nozzles']:
        at = (du, r0 + dr, E['base_w'])
        shell = [(0.43, -0.03), (0.50, L - 0.035), (0.468, L)]   # chine outside, the lip rolled in
        stand.add(node, 'grey', laid(shipkit.aim(kit.lathe(shell, 20, closed=True), '-z'), f, *at))
        cup = [(0, -0.14), (0.468, L - 0.006), (0.39, 0.09), (0.345, 0.0), (0, -0.08)]   # the liner, open at the throat
        liner = shipkit.aim(kit.lathe(cup, 20), '-z')
        bmesh.ops.reverse_faces(liner, faces=liner.faces)  # the profile runs down the inside: turned to face the eye
        stand.add(node, 'bell', laid(liner, f, *at))
        throat = [(0, -0.05), (0.35, -0.012), (0, 0.008)]   # the throat disc, forward of the liner's inner cone
        stand.add(node, 'nozzle', laid(shipkit.aim(kit.lathe(throat, 20), '-z'), f, *at))


def build(stand):
    for j in range(12):
        joint(stand, j)
    for k in M.PLAIN:
        engine(stand, k)
