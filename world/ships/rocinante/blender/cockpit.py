"""Rocinante flight deck, after frames 33, 31, 34 and 32. Run with Blender in background.
Pass -- bake to refresh the two metre tiles. No arguments builds and packs cockpit.glb.
Coordinates are the walker's, +Z from the entry towards the flight instruments.
"""

import math
import sys
from pathlib import Path
from math import sin, cos, pi, radians
import bpy
import bmesh
import numpy as np
from mathutils import Vector, Matrix

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2] / "droids"))
import kit

ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
kit.reset()
scene = bpy.context.scene
scene.world = bpy.data.worlds.new("night")


def tile(name, rgb, normal=False):
    """Store a periodic image. JPEG normals are data in tangent space."""
    h, w = rgb.shape[:2]
    im = bpy.data.images.new(name, w, h)
    if normal:
        im.colorspace_settings.name = "Non-Color"
    im.colorspace_settings.name="Non-Color"
    im.pixels.foreach_set(np.dstack((rgb, np.ones((h, w)))).astype("f").ravel())
    im.file_format = "JPEG"
    im.filepath_raw = str(HERE / ("cockpit-" + name + ".jpg"))
    scene.render.image_settings.quality = 96
    im.save()
    bpy.data.images.remove(im)


def relief(name):
    # Painted rail panels and the paired diagonal tread. All distances in metres.
    n = 1024
    y, x = (np.mgrid[:n, :n] + 0.5) / n
    grain = np.random.default_rng(42).normal(size=x.shape)

    def seam(t):
        return abs((t + 0.5) % 1 - 0.5)

    def cut(d, width):
        return np.clip(1 - d / width, 0, 1)

    if name == "panel":
        edge = np.minimum(seam(x), seam(y * 2) / 2)
        screws = np.hypot(seam(abs(x - 0.5) - 0.474), seam((y - 0.25) * 2 + 0.444) / 2)
        bolt = cut(screws, 0.009)
        h = -0.003 * cut(edge, 0.005) - 0.001 * cut(abs(edge - 0.012), 0.003) - 0.002 * bolt
        light = 0.92 - 0.5 * cut(edge, 0.005) + 0.13 * cut(abs(edge - 0.017), 0.003) - 0.34 * bolt
        light += 0.018 * np.sin(12 * pi * x) * np.sin(20 * pi * y)
    else:
        a, b = (x + y) * 8, (x - y) * 8
        lug = np.minimum(seam(a) * 2 + seam(b) * 6, seam(a + 0.5) * 6 + seam(b + 0.5) * 2)
        h = 0.002 * np.clip((0.76 - lug) * 4, 0, 1)
        light = 0.77 + h * 85 + 0.06 * cut(abs(lug - 0.64), 0.1)
    # Brushed base coat, burnished ridges and recessed quarter-turn heads.
    rng = np.random.default_rng(247)
    brush = rng.normal(size=(n, 1)) * 0.021
    light += brush + 0.037 * np.sin(6 * pi * x + 0.3 * np.cos(y * 18 * pi))
    if name == "panel":
        lip = cut(abs(edge - 0.007), 0.002)
        wear = np.clip(0.53 + 0.34 * grain + 0.19 * np.cos(80 * pi * y), 0, 1)
        light += lip * wear * 0.44
        cross = cut(seam(x - 0.026), 0.002) + cut(seam(x + 0.026), 0.002)
        slot = cross * cut(screws, 0.006)
        h += 0.0011 * cut(screws, 0.006) - 0.0008 * slot
        light += 0.29 * cut(screws, 0.006) - 0.61 * slot
        # Interrupted return line inside the pressed border, polished only
        # on the high side of the crease. Broken paint at the fastener seats.
        crease = cut(abs(edge - 0.020), 0.0018) * cut(seam(y * 4 + x * 2), 0.45)
        h -= 0.00048 * crease
        light += 0.22 * cut(abs(edge - 0.022), 0.0017) - 0.37 * crease
        light += 0.38 * cut(abs(screws - 0.007), 0.0017) * wear
    else:
        # Compressed paint and directional rub on the high points of the diamonds.
        ridge = cut(abs(lug - 0.52), 0.075) * np.clip(0.57 + grain * 0.27, 0, 1)
        light += 0.25 * ridge - 0.14 * cut(abs(lug - 0.81), 0.09)
        h += ridge * 0.00019
    # A pair of recessed, slotted retainers on each service seam.
    # The edge of the spun cup catches the light in the brushed paint.
    if name == "panel":
        # Feathered double gasket and pairs of punched indexing dimples.
        border = cut(abs(edge-.032),.0018)
        dimple = cut(np.hypot(seam(x*8)/8, abs(edge-.032)),.004)
        h += .00032*border - .0017*dimple
        light += .14*border - .49*dimple
        cup = np.hypot(seam(x - .5), seam(y * 2 - .055) / 2)
        recess = cut(cup, .009)
        lip = cut(abs(cup - .007), .002)
        drive = cut(abs(seam(x - .5) - .001), .002) * cut(cup, .006)
        h += .00047 * lip - .0012 * recess - .001 * drive
        light += .33 * lip - .25 * recess - .6 * drive
    h += grain * 0.000043
    slope = [(np.roll(h, 1, i) - np.roll(h, -1, i)) * n / 2 for i in (1, 0)]
    normal = np.dstack((*slope, np.ones_like(h)))
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    # Short-range horizon shade over the wrapped relief.
    occ = (
        sum(
            np.maximum(0, np.roll(h, i, axis) - h) / abs(i) * n
            for axis in (0, 1)
            for i in (-7, -2, 2, 7)
        )
        / 8
    )
    shade = np.clip(1 - 0.84 * occ, 0.4, 1)
    colour = np.clip(light + grain * 0.026 + 0.012 * np.sin(y * pi * 882), 0, 1)
    paint = colour[:, :, None] * [0.93, 0.97, 1]
    if name == "panel":
        # Registration stripe and service stamps in the panel margin.
        for margin in (0.037, 0.537):
            u, v = x - 0.051, y - margin
            # Narrow red index with a pale, broken stencil under it.
            band = (abs(v) < 0.004) & (u > 0) & (u < 0.113)
            paint[band] = (0.96, 0.29, 0.29)
            # A small block-cut panel number aligned to the screw pitch.
            digits = ("111101101101111", "010110010010111", "111001111100111")
            for col, digit in enumerate((digits[0], digits[1 if margin < 0.5 else 2])):
                for idx, bit in enumerate(digit):
                    if bit == "1":
                        a = 0.083 + col * 0.018 + (idx % 3) * 0.004
                        b = 0.041 - (idx // 3) * 0.006
                        paint[(u > a) & (u < a + 0.004) & (v > b) & (v < b + 0.006)] = (0.92, 0.96, 1)
            for j in range(4):
                mark = (abs(v - 0.014) < 0.003) & (u > 0) & (u < 0.07 - 0.011 * j)
                paint[mark & (abs(v - 0.014) < 0.002)] = (0.96, 0.98, 1)
                v = v - 0.009
    tile(name + "-color", paint)
    tile(name + "-normal", 0.5 + 0.5 * normal, True)
    tile(name + "-shade", np.repeat(shade[:, :, None], 3, axis=2), True)


if "bake" in ARGS:
    for surface in ("panel", "plate"):
        relief(surface)

palette = dict(
    panel_map="515e72",
    plate_map="45576a",
    shell="394055",
    seam="151c2e",
    edge="606e81",
    alloy="8796a8",
    galvanised="c1b9b3",
    return_blue="647dbc",
    blue_steel="5b74aa",
    smoked="192239",
    black="080e1a",
    rubber="111629",
    web="212332",
    pad="263047",
    pearl="151c28",
    scarlet="85243d",
    lamp_blue="169ee5",
    lamp_ice="78e3ff",
    lamp_white="efe8de",
    lamp_opal="fff1dc",
    lamp_red="fa1252",
    lamp_green="51ffd1",
    screen_glass="0b1a32",
    screen_keys="092e39",
    screen_holo="02162b",
)


def linear(h):
    return tuple(((int(h[k : k + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for k in (0, 2, 4))


model = kit.Model(
    "cockpit",
    {
        k: (
            linear(c),
            0.67 if k in ("pad", "web", "rubber", "pearl") else 0.39,
            0.58 if k in ("alloy", "edge", "panel_map", "plate_map") else 0.08,
        )
        for k, c in palette.items()
    },
    dict(rays=16, reach=0.32, floor=0),
)
node = "cockpit"
model.node(node)
for name, m in model.mats.items():
    tree = m.node_tree
    bs = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    if name == "screen_keys":
        bs.inputs["Emission Color"].default_value = (*linear("14b394"), 1)
        bs.inputs["Emission Strength"].default_value = 0.75
    if name.startswith("lamp"):
        bs.inputs["Emission Color"].default_value = m.diffuse_color
        bs.inputs["Emission Strength"].default_value = 1.45
    if name.endswith("_map"):
        for kind in ("color", "normal", "shade"):
            t = tree.nodes.new("ShaderNodeTexImage")
            t.image = bpy.data.images.load(str(HERE / f"cockpit-{name[:-4]}-{kind}.jpg"))
            if kind != "color":
                t.image.colorspace_settings.name = "Non-Color"
            if kind == "normal":
                bump = tree.nodes.new("ShaderNodeNormalMap")
                tree.links.new(t.outputs[0], bump.inputs["Color"])
                tree.links.new(bump.outputs[0], bs.inputs["Normal"])
            else:
                mix = tree.nodes.new("ShaderNodeMixRGB")
                mix.blend_type = "MULTIPLY"
                mix.inputs[0].default_value = 1
                mix.inputs[1].default_value = m.diffuse_color
                if kind == "color":
                    tint = mix
                else:
                    tree.links.new(tint.outputs[0], mix.inputs[1])
                tree.links.new(t.outputs[0], mix.inputs[2])
                tree.links.new(mix.outputs[0], bs.inputs["Base Color"])


def add(mat, mesh):
    # A zero-bevel kit cylinder repeats the two rim rings. Weld before shade rays and counting.
    if len(mesh.verts) >= 20:
        bmesh.ops.remove_doubles(mesh, verts=mesh.verts[:], dist=0.000001)
    mesh.normal_update()
    model.add(node, mat, mesh, 72 if node.startswith("couch") else 45)


stock = {}
rotated_stock = {}


def face_plate(mat, pos, size, direction, angle=0, axis="x"):
    """An enamel layer on a solid backing, with its normal toward the aisle."""
    plate = kit.box(*size, bevel=0)
    plate.normal_update()
    omit = [f for f in plate.faces if f.normal.dot(Vector(direction)) < 0.99]
    bmesh.ops.delete(plate, geom=omit, context="FACES")
    if angle:
        kit.turn(plate, axis, angle)
    add(mat, kit.move(plate, *pos))


def box(mat, pos, size, bevel=0, angle=0, axis="x"):
    if size == (.14,.125,.042):
        # Die-cut switch covers. The rear flange seats inside the rib.
        cutout(mat,pos,.14,.125,.042,.012)
        return
    if size == (.089,.048,.117):
        # Sleeves seat in the casting above and below the tread pin.
        for end in (-1,1):
            face_plate(mat,pos,size,(0,0,end))
            face_plate(mat,pos,size,(end,0,0))
        return
    if size in ((.034,.005,.119),(.052,.046,.114)):
        face_plate(mat, pos, size, (0,0,1))
        return
    if size in ((.204, .190, .021), (.209, .325, .064)):
        # The back of each cassette seats on its carrier. The visible rim
        # and four narrow returns are the folded edges of the bezel.
        for normal in ((0,0,1), (-1,0,0), (1,0,0), (0,1,0), (0,-1,0)):
            face_plate(mat,pos,size,normal)
        return
    if size == (.984,.028,.022):
        # The lower face is seated on the collector plate and the ends enter the liner.
        part=kit.box(*size,bevel=0)
        part.normal_update()
        bmesh.ops.delete(part,geom=[f for f in part.faces if abs(f.normal.x)>.99 or f.normal.y<-.99],context="FACES")
        add(mat,kit.move(part,*pos))
        return
    if size == (.609,.042,.044):
        # Upper flange buried in the headliner.
        part = kit.box(*size,bevel=0)
        part.normal_update()
        bmesh.ops.delete(part,geom=[f for f in part.faces if f.normal.y>.99],context="FACES")
        add(mat,kit.move(part,*pos))
        return
    if size == (.042,.059,.115) and node == "ladder":
        # The short sides are inside the stringer and the rolled tread.
        for axis_id in (1,2):
            for side in (-1,1):
                direction=[0,0,0]
                direction[axis_id]=side
                face_plate(mat,pos,size,direction)
        return
    if size == (.088,.01,.109):
        # Steel shims between the clamp shoes and rubber stops.
        face_plate(mat,pos,size,(0,0,1))
        face_plate(mat,pos,size,(0,0,-1))
        for s in (-1,1):
            face_plate(mat,pos,size,(s,0,0))
        return
    # Surface markings on a common plinth, including the seat service tabs.
    if node.startswith("couch") and not bevel and size == (0.021, 0.028, 0.016):
        face_plate(mat,pos,size,(1 if pos[0] > (1 if node.endswith("second") else 0) else -1,0,0))
        return
    if node.startswith("couch") and not bevel and min(size) <= 0.005 and max(size) < 0.13 and pos[2] < 3:
        i = int(np.argmin(size))
        direction = [0, 0, 0]
        direction[i] = -1 if i == 2 else 1
        face_plate(mat, pos, size, direction, angle, axis)
        return
    # Faces of the enamel and diffusers sit on the carriers below.
    if mat == "blue_steel" and size[0] == 0.011 and angle:
        # The face sheet laps the red stamping by half a millimetre.
        # The socket provides the entire return around the flush insert.
        face_plate(mat, pos, size, (-1 if pos[0] > 0 else 1, 0, 0), angle, axis)
        return
    if size == (.017,.022,.019) and pos[0] == 2.31:
        face_plate(mat,pos,size,(-1,0,0))
        return
    if mat == "lamp_white" and size == (0.509, 0.106, 0.269):
        # Inside surface only. The deep jamb on the spandrel encloses the rim.
        face_plate("lamp_opal", pos, size, (0,-1,0), angle, axis)
        return
    if mat == "lamp_white" and ((pos[1] > 2.3 and size[1] <= 0.018) or size == (.07,.082,.225)):
        # Flat diffuser sheets set just proud of the ceiling carriers.
        part = kit.box(*size, bevel=0)
        part.normal_update()
        bmesh.ops.delete(part, geom=[f for f in part.faces if f.normal.y > -0.99], context="FACES")
        if angle:
            kit.turn(part, axis, angle)
        add("lamp_opal", kit.move(part, *pos))
        return
    if mat == "lamp_red" and size == (0.004, 0.006, 0.008):
        inlay(mat, (pos[0], pos[1], 2.215), size[0], size[1])
        return
    if node == "cockpit" and not bevel and not mat.startswith("lamp"):
        axis_id = int(np.argmin(size))
        if size[axis_id] <= 0.006 and max(size) < 0.5:
            facing = 1 if pos[axis_id] < (0, 1.45, 2.42)[axis_id] else -1
            if axis_id == 2 and (1.8 < pos[2] < 2.4 or 0.8 < pos[2] < 1.7):
                facing = 1
            part = kit.box(*size, bevel=0)
            part.normal_update()
            bmesh.ops.delete(
                part, geom=[f for f in part.faces if f.normal[axis_id] * facing < 0.99], context="FACES"
            )
            if angle:
                kit.turn(part, axis, angle)
            add(mat, kit.move(part, *pos))
            return
    # Socket bezels are pressed around the lens. The mating face
    # lies on the rear of the socket, inside the carrier.
    if size[:2] in ((.098,.095),(.158,.119)):
        part = kit.box(*size, bevel=0)
        edges = [e for e in part.edges if abs((e.verts[0].co-e.verts[1].co).z) > .01]
        bmesh.ops.bevel(part, geom=edges, offset=.007, segments=1, affect="EDGES")
        part.normal_update()
        bmesh.ops.delete(part, geom=[f for f in part.faces if f.normal.z < -.99], context="FACES")
        add(mat, kit.move(kit.turn(part, axis, angle), *pos))
        return
    # The four walls of each rubber foot wrap a continuous steel shoe.
    if size == (.054,.031,.036):
        part = kit.box(*size, bevel=0)
        part.normal_update()
        bmesh.ops.delete(part, geom=[f for f in part.faces if abs(f.normal.x)>.99], context="FACES")
        add(mat, kit.move(part, *pos))
        return
    # Extruded rails have four continuous arrises and square-cut ends.
    if bevel and node.startswith("couch") and max(size) < .2 and size != (.026,.019,.022):
        # Pressed seat fittings use radiused returns of constant section.
        part = kit.box(*size,bevel=0)
        long_axis = int(np.argmax(size))
        edges = [e for e in part.edges if abs((e.verts[0].co-e.verts[1].co)[long_axis]) > .9 * max(size)]
        bmesh.ops.bevel(part,geom=edges,offset=min(bevel,min(size)*.43),segments=1,affect="EDGES")
    elif bevel and size != (.028,.205,.032) and max(size) > 2.6 * sorted(size)[1] and size != (.102,2.661,.135):
        part = kit.box(*size, bevel=0)
        long_axis = int(np.argmax(size))
        rails = [e for e in part.edges if abs((e.verts[0].co-e.verts[1].co)[long_axis]) > .9 * max(size)]
        bmesh.ops.bevel(part, geom=rails, offset=bevel, segments=1, affect="EDGES")
    elif node.startswith("screen_arm_") and mat == "edge":
        # Rebate the long sides only, retaining both extreme corners in the
        # tilted YZ cross section used by the arm-screen hit rectangle.
        part = kit.box(*size, bevel=0)
        edges = [e for e in part.edges if abs((e.verts[0].co - e.verts[1].co).z) > 0.09]
        bmesh.ops.bevel(part, geom=edges, offset=bevel, segments=1, affect="EDGES")
    elif size in ((0.23, 0.227, 0.039), (0.153, 0.025, 0.039),
                  (0.443, 0.579, 0.126), (0.395, 0.361, 0.14),
                  (0.14, 0.591, 0.054), (0.264, 0.697, 0.191)):
        # Pressed drawer fronts and projecting pulls share a folded lip.
        # Break the four edges facing the aisle and leave the buried side flat.
        part = kit.box(*size, bevel=0)
        front = 1 if pos[2] < 1 else -1
        edges = [e for e in part.edges if all(v.co.z * front > 0 for v in e.verts)]
        bmesh.ops.bevel(part, geom=edges, offset=bevel, segments=1, affect="EDGES")
        part.normal_update()
        bmesh.ops.delete(part, geom=[f for f in part.faces if f.normal.z * front < -0.99], context="FACES")
    elif mat == "panel_map" and size == (0.061, 0.426, 0.238):
        # Fold the four exposed edges of the locker return. Its back is inset.
        part = kit.box(*size, bevel=0)
        side = -1 if pos[0] > 0 else 1
        edges = [e for e in part.edges if all(v.co.x * side > 0 for v in e.verts)]
        bmesh.ops.bevel(part, geom=edges, offset=0.006, segments=1, affect="EDGES")
        part.normal_update()
        bmesh.ops.delete(part, geom=[f for f in part.faces if f.normal.x * side < -0.99], context="FACES")
    elif mat == "edge" and size == (0.028, 0.205, 0.032):
        # Chamfer only the four long grip edges. The ends are clamped.
        part = kit.box(*size, bevel=0)
        edges = [e for e in part.edges if abs((e.verts[0].co - e.verts[1].co).y) > 0.2]
        bmesh.ops.bevel(part, geom=edges, offset=bevel, segments=1, affect="EDGES")
        part.normal_update()
        bmesh.ops.delete(part, geom=[f for f in part.faces if abs(f.normal.y) > 0.99], context="FACES")
    else:
        part = kit.box(*size, bevel=bevel)
    if angle:
        kit.turn(part, axis, angle)
    add(mat, kit.move(part, *pos))
    obj = model.nodes[node]["pieces"][-1]
    half = np.array(size) / 2 - bevel
    if angle:
        # Record the inscribed block in its own frame for the buried-face
        # test. The axis-aligned broad phase uses its enclosing box.
        rotation = np.asarray(Matrix.Rotation(radians(angle), 3, axis.upper()))
        rotated_stock[obj] = (np.array(pos), half, rotation)
    else:
        stock[obj] = np.array(pos), half


def boss(r, h, pos, axis, sides, bevel):
    if r in (.006, .008):
        # Recessed hex insert, its crown flush with the outer skin.
        facing = (1 if pos[0] > (1 if node=="couch_second" else 0) else -1) if axis=="x" else (-1 if pos[2]>2 else 1)
        if r == .008 and axis == "x":
            facing = 1
        part = kit.cylinder(r,h,pos,axis,6,0)
        part.normal_update()
        bmesh.ops.delete(part, geom=[f for f in part.faces if f.normal["xyz".index(axis)]*facing<.99],context="FACES")
        return part
    # Pins use 24 sides. The recessed drive sockets are polygonal.
    if r == 0.023 and axis == "y":
        # Hose crimp with the hose itself forming the bottom of the groove.
        ring = kit.tube([Vector(pos) + Vector((0, dy, 0)) for dy in (-h / 2, h / 2)], r, 24, 1)
        bmesh.ops.delete(ring, geom=[f for f in ring.faces if len(f.verts) > 4], context="FACES")
        return ring
    if sides in (5, 6) or r <= 0.008:
        if r == .039 and sides == 5:
            # The five-sided datum tabs on the crown sit on the long support.
            part = kit.cylinder(r,h,pos,axis,5,bevel)
            part.normal_update()
            bmesh.ops.delete(part,geom=[f for f in part.faces if f.normal.z<.99],context="FACES")
            return part
        # Drive heads have a flat stamped top and integral hex shank.
        # Hex and pentagonal sockets with a buried rear cap.
        part = kit.cylinder(r, h, pos, axis, 5 if sides == 5 else 6, bevel)
        part.normal_update()
        if axis == "x":
            outward = (1 if pos[0] < 0 else -1) if r > 0.02 else (1 if pos[0] > 0 else -1)
        else:
            outward = -1 if pos[2] > 2 else 1
        bmesh.ops.delete(
            part,
            geom=[f for f in part.faces if f.normal["xyz".index(axis)] * outward < -0.99],
            context="FACES",
        )
        return part
    # The outer edge of a stacked hinge is visible around the shaft.
    part = kit.cylinder(r, h, pos, axis, 24, bevel)
    part.normal_update()
    # Shoulder journals seat against the shell. Keep the visible cap.
    if axis == "x" and r >= 0.035:
        outward = 1 if pos[0] > 1.48 or 0 < pos[0] < 0.4 else -1
    elif axis == "z":
        outward = 1 if pos[2] < 2 else -1
    else:
        return part
    bmesh.ops.delete(
        part,
        geom=[f for f in part.faces if f.normal["xyz".index(axis)] * outward < -0.99],
        context="FACES",
    )
    return part


def pipe(mat, path, radius=0.016, sides=7, steps=1):
    # Piping sewn into the upholstery is a flattened welt.
    if radius <= 0.005:
        part = bmesh.new()
        last = None
        for point in path:
            v = Vector(point)
            d = Vector((radius, 0, 0)) if radius == 0.0025 else Vector((0, 0, radius))
            pair = [part.verts.new(v - d), part.verts.new(v + d)]
            if last:
                part.faces.new((*last, *pair[::-1]))
            last = pair
        add(mat, part)
        return
    part = kit.tube(path, radius, 24, steps)
    if mat == "lamp_blue" and radius == 0.026:
        # Extruded half lens. Its rear chord seats inside the guard channel.
        out = Vector((-.02,0,.055) if path[0][0]>0 else (.058,0,.049))
        part.normal_update()
        bmesh.ops.delete(part, geom=[f for f in part.faces if f.normal.dot(out) < -.022], context="FACES")
    # Ends meet the adjoining collars.
    caps = [f for f in part.faces if len(f.verts) > 4]
    bmesh.ops.delete(part, geom=caps, context="FACES")
    add(mat, part)


def inlay(material, centre, width, height, facing=1):
    """Flush painted marks and screw heads on an XY face."""
    sheet = bmesh.new()
    a, b, c = centre
    sheet.faces.new(
        [
            sheet.verts.new((a + i * width / 2, b + facing * j * height / 2, c))
            for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))
        ]
    )
    add(material, sheet)


def cutout(mat, pos, w, h, d, c=0.02, plane="xy", bevel=0):
    a, b = w / 2, h / 2
    c = min(c, a * 0.9, b * 0.9)
    points = [
        (-a + c, -b),
        (a - c, -b),
        (a, -b + c),
        (a, b - c),
        (a - c, b),
        (-a + c, b),
        (-a, b - c),
        (-a, -b + c),
    ]
    add(mat, kit.extrude(points, d, bevel, plane, pos))


def arc(mat, path, width, depth, z, bevel=0):
    # Tangent lead-ins and quadratic bends keep the inner and outer rails concentric.
    guard = z in (1.985, 2.025, 2.065)
    if len(path) > 2:
        eased = [path[0]]
        for a, b, c in zip(path, path[1:], path[2:]):
            a, b, c = map(Vector, (a, b, c))
            radius = min(
                0.125 if guard or width > 0.06 else 0.086,
                0.43 * (b - a).length,
                0.43 * (c - b).length,
            )
            start = b + (a - b).normalized() * radius
            end = b + (c - b).normalized() * radius
            samples = 5 if guard or width in (.139,.098) else (3 if radius > .05 else 2)
            for t in np.linspace(0, 1, samples):
                eased.append(tuple((1 - t) ** 2 * start + 2 * t * (1 - t) * b + t * t * end))
        path = eased + [path[-1]]
    p = [Vector(v) for v in path]
    rim = []
    for i, v in enumerate(p):
        a = (v - p[i - 1]).normalized() if i else (p[1] - v).normalized()
        b = (p[i + 1] - v).normalized() if i + 1 < len(p) else a
        t = (a + b) * (0.5 * width / (1 + a.dot(b)))
        rim.append(Vector((-t.y, t.x)))
    if guard or width in (.139,.098):
        # Stitch corresponding sections instead of triangulating a thin
        # concave cap. Shared stations prevent saw teeth on the inside bend.
        rib = bmesh.new()
        front = z + depth/2
        if depth == .026:
            # Inset enamel on the continuous rib. Fold the socket lands out over it.
            front = z+.0014
        if guard and depth == .016:
            front = 1.977 if z < 2 else 2.073
        previous = None
        for v, t in zip(p,rim):
            section = [rib.verts.new((*q, d)) for d in (z-depth/2, front) for q in (v-t,v+t)]
            if previous:
                for i,j in ((2,3),(1,0),(0,2),(3,1)):
                    if guard and depth == .016 and i != 2:
                        continue
                    if depth == .026 and i != 2:
                        continue
                    rib.faces.new((previous[i],previous[j],section[j],section[i]))
            previous = section
        # The forward guard has a second ribbon facing the entry.
        if z != 1.985:
            bmesh.ops.reverse_faces(rib, faces=rib.faces[:])
        add(mat,rib)
        return
    loop = [tuple(v + t) for v, t in zip(p, rim)] + [tuple(v - t) for v, t in zip(p, rim)][::-1]
    part = kit.extrude(loop, depth, bevel, "xy", (0, 0, z))
    if width <= 0.017:
        part.normal_update()
        if depth == 0.016:
            # Ribbon on a solid arch.
            outward = 1 if z > 2 else -1
            bmesh.ops.delete(
                part, geom=[f for f in part.faces if f.normal.z * outward < 0.99], context="FACES"
            )
        elif mat == "lamp_blue":
            bmesh.ops.delete(part, geom=[f for f in part.faces if f.normal.z > 0.99], context="FACES")
    add(mat, part)


# 33. The two upper panels are almost vertical. The bottom pair kick out
# at the foot. Clear glass is on the rear face of each bezel in game axes.
glass = {}
D = 4.35
M = 1.443


def monitor(name, x, y, z, w, h, tilt=0, yaw=0, border=0.027):
    global node

    def place(mesh):
        return kit.move(kit.turn(kit.turn(mesh, "x", tilt), "y", yaw), x, y, z)

    node = "cockpit"
    floating = name.startswith(("screen_touch", "screen_wing"))
    if floating:
        node = name
        model.node(node)
    cut = 0.008 if node != "cockpit" else border
    a, b = w / 2 + cut, h / 2 + cut
    corners = [
        (-a + cut, -b),
        (a - cut, -b),
        (a, -b + cut),
        (a, b - cut),
        (a - cut, b),
        (-a + cut, b),
        (-a, b - cut),
        (-a, -b + cut),
    ]
    if node == "cockpit":
        add("black", place(kit.extrude(corners, 0.068, 0, "xy", (0, 0, 0.035))))
    else:
        # A projected plane has a light border and no opaque backing.
        for s in (-1, 1):
            add("lamp_ice", place(kit.box(w, 0.0012, 0.001, (0, s * h / 2, 0), 0)))
            add("lamp_ice", place(kit.box(0.0012, h, 0.001, (s * w / 2, 0, 0), 0)))
    if node != name:
        node = name
        model.node(node)
    glass[name] = (x, y, z, w, h, tilt, yaw)
    face = bmesh.new()
    face.faces.new(
        [face.verts.new((u * w / 2, v * h / 2, 0)) for u, v in ((-1, -1), (-1, 1), (1, 1), (1, -1))]
    )
    add("screen_holo" if floating else "screen_glass", place(face))
    node = "cockpit"


monitor("screen_3", 0, M, D, 0.312, 0.535, border=0.037)
for s, k in ((1, 1), (-1, 4)):
    monitor("screen_" + str(k), s * 0.47, M + 0.137, D + 0.026, 0.464, 0.192, border=0.022)
    monitor(
        "screen_" + str(k + 1),
        s * 0.467,
        M - 0.127,
        D + 0.011,
        0.466,
        0.195,
        9,
        border=0.024,
    )
    # Vertical carrier bridges both tilted frames to the instrument crossbeam.
    box("panel_map", (s * 0.47, 1.47, 4.491), (0.268, 0.37, 0.109))
    box("seam", (s * 0.47, 1.446, 4.398), (0.422, 0.057, 0.091))
    # Split black reveals follow the tilted lower screens.
    for side in (-1, 1):
        lip = kit.box(0.003, 0.185, 0.003, (side * 0.239, 0, -0.004), bevel=0)
        add("edge", kit.move(kit.turn(lip, "x", 9), s * 0.467, M - 0.127, D + 0.011))
    # Recessed channel at the foot of the wing with a row of vent cuts.
    box("seam", (s * 0.467, 1.203, 4.35), (0.364, 0.006, 0.035))
    for i in range(7):
        inlay("edge", (s * (0.371 + i * 0.011), 1.203, 4.3323), 0.004, 0.003, -1)
    for j in range(5):
        inlay("alloy", (s * (0.594 + j * 0.006), 1.205, 4.3323), 0.003, 0.004, -1)
    # Service fasteners and a split keeper over the pair of wing housings.
    for u in (0.262, 0.678):
        for h in (1.47, 1.688):
            inlay("edge", (s * u, h, D + 0.0265), 0.007, 0.007, -1)
            inlay("seam", (s * u, h, D + 0.026), 0.004, 0.0015, -1)
    box("edge", (s * 0.687, 1.447, 4.38), (0.026, 0.043, 0.071))
    pipe(
        "black",
        [
            (s * 0.158, 1.68, D + 0.04),
            (s * 0.158, 1.792, D + 0.04),
            (0, 1.801, D + 0.04),
        ],
        0.011,
    )
    pipe(
        "shell",
        [
            (s * 0.31, 1.215, 4.58),
            (s * 0.478, 1.072, 4.57),
            (s * 0.706, 0.781, 4.57),
            (s * 0.84, 0.56, 4.57),
        ],
        0.06,
        10,
        1,
    )
    add("edge", boss(0.054, 0.025, (s * 0.495, 0.998, 4.63), "z", 24, 0))
    # The cap sits proud of the stay. A thin blue edge shows at grazing angles.
    add("alloy", boss(0.053, 0.01, (s * 0.495, 0.998, 4.493), "z", 20, 0))
    add("shell", boss(0.049, 0.014, (s * 0.495, 0.998, 4.485), "z", 20, 0))
    box("seam", (s * 0.439, 1.045, 4.507), (0.314, 0.039, 0.014), 0, -43 * s, "z")
    # Backlit channels on the bulkhead, broken at the centre.
    shoulder = [
        (s * 0.04, 1.771),
        (s * 0.068, 1.807),
        (s * 0.755, 1.807),
        (s * 0.787, 1.795),
        (s * 1.05, 1.54),
    ]
    arc("lamp_blue", shoulder, 0.007, 0.014, 4.57)
    outer = [
        (0, 1.861),
        (s * 0.786, 1.876),
        (s * 0.823, 1.865),
        (s * 1.13, 1.55),
        (s * 1.13, 0.69),
        (s * 0.82, 0.38),
    ]
    arc("shell", outer, 0.102, 0.058, 4.64)
    arc("lamp_blue", outer, 0.015, 0.015, 4.602)
    # Deep outboard console cheeks shade the edge guides from the adjacent station.
    box("shell", (s * 1.056, 1.05, 4.469), (0.101, 1.298, 0.297), .012)
    face_plate("panel_map", (s * 1.005, 1.05, 4.47), (.002,1.231,.254), (-s,0,0))
    for y in (.505, 1.073, 1.595):
        face_plate("seam", (s * 1.003,y,4.47), (.003,.012,.254), (-s,0,0))
        for dz in (-.098,.098):
            face_plate("alloy", (s * 1.002,y,4.47+dz), (.004,.009,.012), (-s,0,0))
    for i in range(7):
        face_plate("black",(s*1.003,1.369+i*.024,4.481),(.003,.013,.163),(-s,0,0))
    box("seam", (s * 1.056, 1.05, 4.311), (0.086, 1.198, 0.021))
    for x in (0.54, 0.78):
        box("seam", (s * x, 1.877, 4.59), (0.007, 0.03, 0.016), 0, 30 * s, "z")
box("shell", (0, 1.32, 4.52), (1.43, 0.18, 0.205), 0.017)
box("panel_map", (0, 0.7, 4.53), (0.26, 1.05, 0.22), 0.015)
for i in range(2):
    monitor(
        "screen_trim_" + str(i + 1),
        -0.005,
        1.011 - i * 0.108,
        D - 0.02 - i * 0.031,
        0.18,
        0.077,
        16,
        border=0.017,
    )
box("edge", (0, 0.22, 4.53), (0.55, 0.39, 0.33), 0.04)


# Split pedestal cover, louvred intake, bus and strain relief on the service side.
# Fold two end access panels round the removable intake pack.
for side in (-1,1):
    for x,mat,h,w in ((.275,"seam",.252,.201),(.277,"panel_map",.229,.178)):
        face_plate(mat,(side*x,.218,4.53),(.002,h,w),(side,0,0))
    for k in range(5):
        face_plate("black",(side*.279,.165+.018*k,4.53),(.002,.01,.129),(side,0,0))
    face_plate("scarlet",(side*.279,.292,4.53),(.002,.009,.119),(side,0,0))
    for dx in (-.062,.062):
        for y in (.127,.314):
            face_plate("alloy",(side*.279,y,4.53+dx),(.002,.009,.009),(side,0,0))
box("seam", (0,.224,4.36),(.439,.285,.014))
for side in (-1,1):
    x = side * .106
    box("panel_map",(x,.225,4.351),(.201,.261,.014),.003)
    for h in (.116, .334):
        for dx in (-.08, .08):
            inlay("alloy",(x+dx,h,4.343),.009,.009,-1)
    box("seam",(x,.211,4.341),(.152,.142,.009))
    for j in range(6):
        face_plate("edge", (x, .157 + .022*j, 4.333), (.136, .006, .019), (0, 1, 0), -34)
    inlay("scarlet",(x,.312,4.343),.117,.008,-1)
    box("shell",(side*.133,.499,4.498),(.041,.14,.132),.007)
    box("seam",(side*.106,.5,4.422),(.037,.134,.038))
    for j in range(3):
        y=.456+.042*j
        inlay("black",(side*.106,y,4.402),.031,.028,-1)
        inlay("alloy",(side*.106,y,4.401),.021,.009,-1)
    # The panel ferrules seat the two rising cables just below the trim box.
    pipe("rubber",[(side*.106,.54,4.408),(side*.09,.612,4.357),(side*.085,.764,4.431)],.011,24)
    box("edge",(side*.09,.612,4.371),(.03,.017,.061))
box("seam",(0,.626,4.416),(.176,.358,.01))
box("panel_map",(0,.626,4.405),(.16,.341,.015),.004)
for j in range(8):
    inlay("black",(0,.51+.019*j,4.396),.113,.009,-1)
    inlay("alloy",(0,.516+.019*j,4.396),.113,.002,-1)
# Crash frames: local coordinates relative to the back of the head cushion.
def couch(name, x, z):
    global node
    node = name
    model.node(node)

    def block(m, p, d, b=0, t=0):
        box(m, (p[0] + x, p[1], p[2] + z), d, b, t)

    def hose(m, pts, r=0.016, n=7, steps=1):
        pipe(m, [(x + i, j, k + z) for i, j, k in pts], r, n, steps)

    # Transverse sections of the moulding, seat foam and separate neck roll.
    def pad(m, sections, n=20, offset=0, shape=2.65):
        rings = [dict(y=y, rx=w, rz=d, cz=f, cx=offset, n=shape) for y, w, d, f in sections]
        add(m, kit.move(kit.loft(rings, n), x, 0, z))

    pad(
        "pearl",
        [
            (0.42, 0.25, 0.08, 0.26),
            (0.61, 0.31, 0.11, 0.22),
            (0.80, 0.274, 0.079, 0.16),
            (0.90, 0.267, 0.078, 0.126),
            (0.96, 0.284, 0.084, 0.112),
            (1.015, 0.299, 0.09, 0.1),
            (1.066, 0.294, 0.087, 0.092),
            (1.102, 0.273, 0.078, 0.081),
            (1.142, 0.222, 0.067, 0.056),
            (1.184, 0.185, 0.058, 0.035),
            (1.238, 0.163, 0.054, 0.018),
            (1.286, 0.155, 0.056, 0.007),
            (1.35, 0.15, 0.059, -0.009),
            (1.409, 0.121, 0.061, -0.023),
            (1.441, 0.118, 0.053, -0.032),
            (1.459, 0.092, 0.04, -0.035),
            (1.466, 0.049, 0.026, -0.036),
            (1.468, 0.022, 0.014, -0.036),
        ],
        24,
    )
    pad(
        "pad",
        [
            (0.558, 0.18, 0.04, 0.31),
            (0.623, 0.224, 0.075, 0.295),
            (0.703, 0.235, 0.074, 0.269),
            (0.801, 0.218, 0.064, 0.232),
            (0.91, 0.229, 0.069, 0.209),
            (0.977, 0.253, 0.077, 0.188),
            (1.039, 0.264, 0.081, 0.164),
            (1.091, 0.246, 0.072, 0.138),
            (1.13, 0.203, 0.063, 0.109),
            (1.17, 0.149, 0.05, 0.088),
            (1.183, 0.097, 0.028, 0.078),
        ],
    )
    pad(
        "black",
        [
            (1.159, 0.078, 0.042, 0.081),
            (1.18, 0.103, 0.059, 0.081),
            (1.211, 0.123, 0.072, 0.078),
            (1.261, 0.134, 0.083, 0.061),
            (1.321, 0.133, 0.088, 0.036),
            (1.363, 0.126, 0.086, 0.016),
            (1.401, 0.115, 0.081, 0.002),
            (1.429, 0.099, 0.073, -0.009),
            (1.446, 0.078, 0.061, -0.016),
            (1.455, 0.052, 0.044, -0.02),
            (1.459, 0.021, 0.021, -0.021),
        ],
        20,
        shape=2.3,
    )
    for y, width, depth in (
        (0.808, 0.193, 0.297),
        (0.891, 0.201, 0.284),
        (0.973, 0.216, 0.269),
        (1.052, 0.22, 0.248),
    ):
        hose(
            "rubber",
            [
                (-width, y, depth - 0.024),
                (0, y - 0.009, depth),
                (width, y, depth - 0.024),
            ],
            0.003,
            5,
            2,
        )
    block("shell", (0, 0.49, 0.52), (0.58, 0.135, 0.64), 0.038, -5)
    block("pad", (0, 0.592, 0.526), (0.51, 0.12, 0.59), 0.047, -5)
    block("black", (0, 0.315, 0.475), (0.46, 0.215, 0.38), 0)
    block("edge", (0, 0.16, 0.48), (0.41, 0.3, 0.32), 0)
    block("panel_map", (0, 0.048, 0.48), (0.64, 0.096, 0.64), 0.012)
    block("seam", (0, 0.109, 0.48), (0.45, 0.035, 0.368))
    for side in (-1, 1):
        block("alloy", (side * 0.213, 0.16, 0.48), (0.023, 0.058, 0.29))
        block("edge", (side * 0.158, 0.175, 0.316), (0.033, 0.137, 0.016))
        for j in range(4):
            face_plate("black",(x+side*.212,.25,z+.411+j*.045),(.021,.028,.016),(side,0,0))
    for s in (-1, 1):
        # Rolled side bolster follows the waist and curls into the shoulder.
        pad(
            "pearl",
            [
                (0.49, 0.04, 0.247, 0.466),
                (0.556, 0.054, 0.291, 0.502),
                (0.61, 0.055, 0.284, 0.512),
                (0.654, 0.051, 0.225, 0.467),
                (0.68, 0.046, 0.146, 0.364),
                (0.733, 0.044, 0.108, 0.24),
                (0.797, 0.043, 0.102, 0.2),
                (0.88, 0.045, 0.107, 0.196),
                (0.943, 0.048, 0.12, 0.181),
                (0.983, 0.051, 0.127, 0.178),
                (1.014, 0.049, 0.116, 0.164),
                (1.044, 0.042, 0.101, 0.149),
                (1.07, 0.032, 0.062, 0.132),
                (1.076, 0.021, 0.037, 0.128),
            ],
            11,
            s * 0.258,
            2.55,
        )
        hose(
            "shell",
            [
                (s * 0.298, 0.59, 0.276),
                (s * 0.301, 0.77, 0.169),
                (s * 0.301, 0.978, 0.116),
                (s * 0.276, 1.054, 0.081),
                (s * 0.188, 1.158, 0.018),
                (s * 0.14, 1.3, -0.027),
            ],
            0.004,
            6,
            2,
        )
        hose(
            "rubber",
            [
                (s * 0.12, 1.26, 0.036),
                (s * 0.137, 1.32, 0.016),
                (s * 0.115, 1.411, -0.019),
                (s * 0.067, 1.45, -0.032),
                (0, 1.454, -0.033),
            ],
            0.005,
            6,
            2,
        )
        hose(
            "alloy",
            [
                (s * 0.182, 0.45, 0.125),
                (s * 0.243, 0.735, -0.073),
                (s * 0.258, 0.887, -0.102),
                (s * 0.157, 1.215, -0.093),
                (s * 0.118, 1.374, -0.072),
                (s * 0.064, 1.447, -0.058),
            ],
            0.011,
            9,
            1,
        )
        hose(
            "black",
            [
                (s * 0.142, 0.26, 0.45),
                (s * 0.19, 0.33, 0.023),
                (s * 0.196, 0.85, -0.135),
                (s * 0.109, 1.01, -0.12),
            ],
            0.018,
            8,
            1,
        )
        hose("alloy", [(s * 0.18, 0.313, 0.027), (s * 0.195, 0.618, -0.067)], 0.037)
        hose(
            "rubber",
            [(s * 0.15, 0.218, 0.44), (s * 0.31, 0.378, 0.37), (s * 0.31, 0.77, 0.29)],
            0.037,
        )
        block("shell", (s * 0.32, 0.72, 0.543), (0.13, 0.121, 0.54), 0.013)
        block("pad", (s * 0.32, 0.79, 0.608), (0.129, 0.066, 0.275), 0.023)
        block("edge", (s * 0.32, 0.874, 0.793), (0.135, 0.055, 0.219), 0.006, -24)
        block("black", (s * 0.32, 0.903, 0.78), (0.113, 0.012, 0.19), 0.003, -24)
        for j in range(3):
            block(
                "alloy",
                (s * 0.32, 0.884 + j * 0.012, 0.71 + j * 0.025),
                (0.078, 0.013, 0.018),
                0,
                -24,
            )
        add(
            "black",
            boss(0.064, 0.142, (x + s * 0.326, 0.689, z + 0.46), "x", 10, 0),
        )
        add(
            "edge",
            boss(0.035, 0.148, (x + s * 0.326, 0.689, z + 0.46), "x", 8, 0),
        )
        block("shell", (s * 0.139, 0.47, 0.945), (0.254, 0.151, 0.442), 0.034, 46)
        block("pad", (s * 0.139, 0.533, 0.998), (0.211, 0.093, 0.407), 0.021, 46)
        block("shell", (s * 0.139, 0.286, 1.225), (0.236, 0.115, 0.32), 0.024, 9)
        hose("edge", [(s * 0.12, 0.326, 0.46), (s * 0.12, 0.195, 1.22)], 0.035)
        if name == "couch_pilot":
            face = "screen_arm_" + ("left" if s == 1 else "right")
            node = face
            model.node(node)
            # Project the control surface onto the keyed arm at its 24-degree rake.
            centre = (x + s * 0.32, 0.928, z + 0.819)
            block("edge", (s * 0.32, 0.92, 0.823), (0.099, 0.014, 0.097), 0.003, -24)
            glass[node] = (*centre, 0.081, 0.078, 66, 0)
            surface = bmesh.new()
            surface.faces.new(
                [
                    surface.verts.new((u * 0.0405, v * 0.039, 0))
                    for u, v in ((-1, -1), (-1, 1), (1, 1), (1, -1))
                ]
            )
            add("screen_keys", kit.move(kit.turn(surface, "x", 66), *centre))
            node = name
    hose(
        "rubber",
        [
            (0.182, 0.93, -0.119),
            (0.179, 1.191, -0.169),
            (0.138, 1.289, -0.157),
            (0.043, 1.304, -0.14),
            (0.008, 1.259, -0.064),
        ],
        0.019,
        24,
        2,
    )
    hose(
        "black",
        [
            (0.156, 0.872, -0.119),
            (0.034, 0.977, -0.191),
            (-0.084, 1.098, -0.143),
            (-0.145, 1.217, -0.066),
        ],
        0.025,
        7,
        1,
    )
    block("shell", (-0.132, 1.208, -0.04), (0.067, 0.063, 0.11), 0.009)
    block("rubber", (0.022, 1.249, -0.064), (0.065, 0.064, 0.086), 0.011)
    for i in range(4):
        y = 1.085 + i * 0.027
        add(
            "edge",
            boss(0.023, 0.005, (x + 0.186 - 0.001 * i, y, z - 0.174), "y", 8, 0),
        )
    # Split crimp bands follow the tangent to the same hose as the coupling.
    for j in range(4):
        theta = j * pi / 8
        hose(
            "edge",
            [
                (
                    0.043 + 0.135 * cos(t),
                    1.191 + 0.108 * sin(t),
                    -0.174 + 0.034 * sin(t),
                )
                for t in (theta, theta + 0.088)
            ],
            0.0225,
            24,
        )
    # The rear cover wraps over the hinge. Keep the standoff bolts on the moving shell.
    for sign in (-1, 1):
        hose(
            "blue_steel",
            [
                (sign * u, y, d)
                for u, y, d in (
                    (0.227, 1.062, 0.047),
                    (0.164, 1.168, 0.0),
                    (0.132, 1.261, -0.029),
                    (0.109, 1.356, -0.049),
                    (0.078, 1.425, -0.065),
                )
            ],
            0.003,
            5,
            1,
        )
        for y, u, d in ((1.11, 0.217, 0.052), (1.181, 0.181, 0.021), (1.283, 0.151, 0.003)):
            add("alloy", boss(0.006, 0.013, (x + sign * u, y, z + d), "x", 6, 0))
    # Crimp saddle over the oil line. Its crown sets the original rear
    # service clearance on both crash couches.
    for side in (-1, 1):
        # Flared saddle captures the bend. The flat crown retains the
        # service envelope and the narrow neck seats on the olive.
        lug = [(-.017,-.010),(.017,-.010),(.017,.001),(.008,.010),(-.008,.010),(-.017,.001)]
        add("edge", kit.extrude(lug,.019,0,"xz",(x+side*.192,1.094,z-.228425)))
    # Inspection plate on the rear cover and its two slotted retainers.
    block("shell", (0, 0.988, -0.155), (0.155, 0.087, 0.014))
    block("rubber", (0, 0.988, -0.164), (0.129, 0.064, 0.006))
    for end in (-1, 1):
        block("edge", (end * 0.069, 0.989, -0.164), (0.009, 0.008, 0.005))
    # Slotted cover bridges into the actuator recess.
    block("panel_map", (0, 0.988, -0.094), (0.13, 0.077, 0.128))
    # Coupled oil lines and sheet-metal standoff at the shoulder pivots.
    for side in (-1, 1):
        hose(
            "smoked",
            [
                (side * 0.154, 1.099, -0.19),
                (side * 0.192, 1.094, -0.229),
                (side * 0.24, 1.012, -0.219),
                (side * 0.229, 0.89, -0.194),
            ],
            0.009,
            7,
            1,
        )
        hose(
            "black",
            [
                (side * 0.183, 1.185, -0.14),
                (side * 0.18, 1.126, -0.179),
                (side * 0.199, 0.967, -0.19),
                (side * 0.208, 0.884, -0.164),
            ],
            0.006,
            6,
            1,
        )
        add(
            "alloy",
            boss(0.012, 0.014, (x + side * 0.153, 1.097, z - 0.192), "z", 8, 0),
        )
        for y in (0.906, 0.927):
            block("shell", (side * 0.235, y, -0.192), (0.056, 0.011, 0.041))
    # Tie the loose rear line ends to the moving lumbar casing.
    for side in (-1, 1):
        block("shell", (side * 0.211, 0.87, -0.125), (0.093, 0.064, 0.168),.008)
        # Clipped corners under the threaded flange clear the cable turn.
        cutout("edge",(x+side*.205,.874,z-.191),.098,.055,.028,.012,"xz")
    block("shell", (0, 0.969, -0.089), (0.227, 0.16, 0.151), 0.012)
    for row in range(3):
        block("alloy", (0, 0.975 + row * 0.011, -0.168), (0.077 - row * 0.012, 0.004, 0.003))
    # Shouldered sockets carry both hydraulic lines into the lumbar bridge.
    for side in (-1, 1):
        block("shell", (side * 0.186, 0.754, -0.048), (0.079, 0.073, 0.245))
        block("edge", (side * 0.201, 0.779, -0.159), (0.072, 0.044, 0.045))
        block("shell", (side * 0.11, 1.078, -0.081), (0.116, 0.102, 0.138), 0.011)
        block("smoked", (side * 0.149, 1.097, -0.157), (0.055, 0.06, 0.086))
        block("shell", (side * 0.125, 1.261, -0.033), (0.088, 0.052, 0.102), 0.009)
        block("rubber", (side * 0.179, 1.178, -0.094), (0.051, 0.054, 0.116))
    # Flattened webbing under soft shoulder cuffs, with edge binding.
    for sign in (-1, 1):
        strap = [
            (0.631, 0.032, 0.011, 0.391),
            (0.72, 0.035, 0.012, 0.366),
            (0.83, 0.034, 0.011, 0.326),
            (0.959, 0.035, 0.012, 0.286),
            (1.07, 0.036, 0.012, 0.253),
            (1.136, 0.038, 0.015, 0.229),
            (1.17, 0.036, 0.017, 0.207),
            (1.193, 0.034, 0.014, 0.164),
            (1.196, 0.032, 0.011, 0.108),
        ]
        pad("web", strap, 8, sign * 0.152, 4)
        pad(
            "rubber",
            [
                (1.005, 0.036, 0.017, 0.276),
                (1.018, 0.044, 0.022, 0.274),
                (1.102, 0.048, 0.026, 0.247),
                (1.153, 0.046, 0.024, 0.227),
                (1.18, 0.039, 0.022, 0.196),
                (1.19, 0.031, 0.02, 0.174),
            ],
            12,
            sign * 0.152,
        )
        hose("edge", [(sign * .18, y, f + d) for y, w, d, f in strap], 0.0025, 4)
        hose(
            "alloy",
            [
                (sign * 0.16, 1.287, -0.071),
                (sign * 0.203, 1.119, -0.165),
                (sign * 0.243, 0.91, -0.197),
                (sign * 0.196, 0.74, -0.156),
            ],
            0.012,
            8,
            1,
        )
        # Draw a single flared lip. The circular journal behind it
        # fills the throat and takes the recessed black drive head.
        fitting = kit.lathe([(.024,-.1755),(.058,-.12)],24)
        kit.turn(fitting,"x",90)
        add("edge",kit.move(fitting,x+sign*.153,1.097,z))
        add("black",boss(.024,.009,(x+sign*.153,1.097,z-.173),"z",6,0))
        block("shell", (sign * 0.174, 0.721, 0.375), (0.089, 0.103, 0.03), 0, 18)
        block("alloy", (sign * 0.174, 0.722, 0.392), (0.05, 0.03, 0.014), 0, 18)
        block("black", (sign * 0.174, 0.722, 0.401), (0.032, 0.017, 0.007), 0, 18)
        for j in range(3):
            block(
                "web",
                (sign * 0.254, 0.772 + j * 0.084, 0.236 - j * 0.032),
                (0.051, 0.009, 0.028),
                0,
                17,
            )
        add(
            "edge",
            boss(0.043, 0.026, (x + sign * 0.304, 0.999, z + 0.26), "x", 8, 0),
        )
        block("black", (sign * 0.115, 0.173, 0.992), (0.121, 0.047, 0.074), 0, 7)
    block("black", (0, 1.046, -0.055), (0.282, 0.182, 0.17), 0, 15)
    hose(
        "black",
        [(-0.271, 0.863, 0.813), (-0.163, 1.039, 0.855), (-0.036, 1.196, 0.879)],
        0.024,
        10,
        1,
    )
    block("seam", (-0.263, 0.831, 0.808), (0.057, 0.088, 0.077), 0.01, -29)
    # Palm rest and the raised centre band on the control grip.
    block("rubber", (-0.127, 1.100, 0.854), (0.065, 0.131, 0.068), 0.021, -39)
    block("edge", (-0.125, 1.106, 0.854), (0.073, 0.022, 0.076), 0.007, -39)
    # Button-well surround and two enamel reference marks on the grip.
    block("alloy", (-0.036, 1.209, 0.862), (0.046, 0.007, 0.014))
    for side in (-1, 1):
        block("pad", (-0.036 + side * 0.017, 1.214, 0.86), (0.004, 0.004, 0.009))
    # Trigger boot and knurled cap, on the grip below the thumb switch.
    block("rubber", (-0.068, 1.175, 0.871), (0.071, 0.042, 0.059), 0, -37)
    for ring in range(3):
        block(
            "edge", (-0.058 - ring * 0.009, 1.195 - ring * 0.011, 0.866), (0.062, 0.004, 0.051), 0, -37
        )
    block("edge", (-0.036, 1.193, 0.879), (0.037, 0.026, 0.039), 0)
    block("alloy", (-0.043, 1.215, 0.879), (0.039, 0.004, 0.044))
    block("scarlet", (-0.036, 1.216, 0.873), (0.026, 0.015, 0.031), 0)
    for side in (-1, 1):
        block("alloy", (-0.036 + side * 0.022, 1.193, 0.868), (0.007, 0.009, 0.015))
        block("edge", (-0.036 + side * 0.012, 1.205, 0.857), (0.004, 0.008, 0.004))
    node = "cockpit"


couch("couch_pilot", 0, 2.52)
couch("couch_second", 1.48, 2.43)


# Pressure shell. The lower entry is the square well between the handrails.
H, L, W = 2.72, 4.85, 2.5


def deck(x0, x1, z0, z1):
    box("plate_map", ((x0 + x1) / 2, -0.046, (z0 + z1) / 2), (x1 - x0, 0.092, z1 - z0))


for a, b in ((-1.84, -0.5), (0.5, 1.84)):
    deck(a, b, 0, 1)
# Back the expansion gaps below the plated deck.
box("seam", (0, -0.06, 2.924), (3.62, 0.096, 3.846))
for k in range(4):
    for j in range(4):
        deck(-1.84 + 0.92 * k, -0.9202 + 0.92 * k, 1 + 0.9625 * j, 1.9623 + 0.9625 * j)
for s in (-1, 1):
    box("edge", (s * 0.536, 0.006, 0.5), (0.072, 0.012, 1))
    box("lamp_blue", (s * 0.562, 0.014, 0.5), (0.009, 0.006, 1))
    box("seam", (s * 0.499, -0.068, 0.5), (0.008, 0.124, 1))
    for j in range(8):
        box(
            "alloy",
            (s * 0.525, 0.0104, 0.06 + j * 0.125),
            (0.027, 0.004, 0.07),
            0,
            25,
            "y",
        )
    box("seam", (s * 1.705, 0.003, 2.927), (0.15, 0.012, 3.835))
    for j in range(33):
        # Folded tread welded to the sill. Only the three exposed faces.
        tread = kit.box(0.14, 0.023, 0.012, (s * 1.705, 0.017, 1.056 + j * 0.115), bevel=0)
        tread.normal_update()
        bmesh.ops.delete(
            tread,
            geom=[f for f in tread.faces if f.normal.y < -0.9 or abs(f.normal.x) > 0.9],
            context="FACES",
        )
        add("edge", tread)
    box("lamp_blue", (s * 1.612, 0.006, 2.927), (0.012, 0.014, 3.835))
box("edge", (0, 0.008, 1.023), (1, 0.016, 0.046))

profile = [
    (-1.84, 0),
    (-W, 0.66),
    (-W, 2.06),
    (-1.84, H),
    (1.84, H),
    (W, 2.06),
    (W, 0.66),
    (1.84, 0),
]
for at in (-0.05, L + 0.05):
    add("panel_map", kit.extrude(profile, 0.1, 0, "xy", (0, 0, at)))
for (x, y), (u, v) in zip(profile, profile[1:]):
    a = math.degrees(math.atan2(v - y, u - x))
    dx, dy = u - x, v - y
    span = math.hypot(dx, dy)

    def skin(m, along, height, z, width, depth, length, b=0):
        centre = (
            x + (dx * along - dy * height) / span,
            y + (dy * along + dx * height) / span,
            z,
        )
        if m == "seam" and depth == 0.026:
            # Keep the seam reveal under the raised panel.
            depth = 0.024
        if m == "panel_map" or m == "edge" and depth > 0.015 or m == "seam" and depth == 0.024:
            # Omit the back face where the raised piece meets a solid panel.
            part = kit.box(width, depth, length, bevel=0)
            part.normal_update()
            bmesh.ops.delete(part, geom=[f for f in part.faces if f.normal.y > 0.99], context="FACES")
            add(m, kit.move(kit.turn(part, "z", a), *centre))
            return
        if m == "scarlet" or (depth <= 0.015 and width <= 0.071):
            # Single-sided painted stripe follows the exposed plate face.
            stripe = bmesh.new()
            stripe.faces.new(
                [
                    stripe.verts.new((u * width / 2, -depth / 2, v * length / 2))
                    for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))
                ]
            )
            add(m, kit.move(kit.turn(stripe, "z", a), *centre))
            return
        box(
            m,
            centre,
            (width, depth, length),
            b,
            a,
            "z",
        )

    # The sloping ladder emerges through the opening on the +X shoulder.
    if y == v:
        skin("shell", 1.84, 0.04, 2.995, 3.68, 0.08, 3.71)
        skin("shell", 1.513, 0.04, 0.57, 3.026, 0.08, 1.14)
        skin("shell", 3.353, 0.04, 0.154, 0.654, 0.08, 0.308)
    elif x == 1.84 and v < y:
        skin("shell", span / 2, 0.04, 2.995, span, 0.08, 3.71)
        skin("shell", span / 2, 0.04, 0.154, span, 0.08, 0.308)
        skin("shell", 0.657, 0.04, 0.724, 0.56, 0.08, 0.832)
    else:
        skin("shell", span / 2, 0.04, L / 2, span + 0.035, 0.08, L)
    for j in range(4):
        z = 1.15 + (j + 0.5) * 0.92
        skin("seam", span / 2, -0.01, z, span - 0.015, 0.026, 0.901)
        skin("panel_map", span / 2, -0.026, z, span - 0.068, 0.04, 0.837)
        skin("scarlet", span / 2, -0.044, z + 0.38, span - 0.17, 0.005, 0.008)
        for z1 in (z - 0.345, z + 0.345):
            skin("edge", 0.097, -0.0418, z1, 0.023, 0.009, 0.023)
        if x == u:
            skin("black", span * 0.76, -0.052, z - 0.22, 0.413, 0.019, 0.11)
            for k in range(7):
                skin(
                    "edge",
                    span * 0.76 + 0.05 * (k - 3),
                    -0.063,
                    z - 0.22,
                    0.019,
                    0.018,
                    0.104,
                )
            skin("seam", span * 0.39, -0.052, z - 0.21, 0.341, 0.024, 0.109)
            skin("alloy", span * 0.39, -0.101, z - 0.21, 0.25, 0.027, 0.035, 0.004)
            for sign in (-1, 1):
                skin(
                    "edge",
                    span * 0.39 + sign * 0.114,
                    -0.076,
                    z - 0.21,
                    0.034,
                    0.064,
                    0.037,
                )
            for k in range(4):
                skin(
                    "alloy",
                    0.24,
                    -0.0422,
                    z + 0.2 + k * 0.014,
                    0.071 - 0.01 * k,
                    0.008,
                    0.005,
                )
    for z in (1.14, 2.067, 3.002, 3.947, 4.78):
        skin("edge", span / 2, -0.065, z, span + 0.031, 0.113, 0.089)
        skin("shell", span / 2, -0.122, z, span - 0.061, 0.011, 0.045)
        for j in (0.067, span - 0.067):
            skin("alloy", j, -0.13, z, 0.038, 0.015, 0.038)

# OPS ladder head. The game owns the descent below the section cut.
# Seat the existing 46 mm hand tubes in stiles which continue below the tread.
for side in (-1, 1):
    box("edge", (side * 0.281, -0.009, 0.057), (0.065, 0.299, 0.072), 0.005)
    box("alloy", (side * 0.281, 0.145, 0.057), (0.069, 0.024, 0.074))
    box("edge", (side * 0.281, 0.182, 0.048), (0.052, 0.052, 0.091))
    box("alloy", (side * 0.281, 0.26, 0.119), (0.067, 0.052, 0.046), 0.007)
    box("edge", (side * 0.281, 0.273, 0.087), (0.055, 0.102, 0.048))
    box("scarlet", (side * 0.281, 0.191, 0.057), (0.058, 0.009, 0.069))
    box("shell", (side * 0.533, -0.101, 0.5), (0.046, 0.119, 1))
    box("alloy", (side * 0.505, -0.108, 0.5), (0.01, 0.042, 1))
    box("edge", (side * 0.524, 0.009, 0.5), (0.048, 0.018, 0.94), 0.004)
    box("shell", (side * 0.281, -0.122, 0.126), (0.077, 0.071, 0.151))
    for z in (0.21, 0.79):
        face_plate("alloy", (side * 0.515, 0.019, z), (0.016, 0.003, 0.024), (0, 1, 0))
box("panel_map", (0, -0.079, 0.009), (1.022, 0.157, 0.018))
box("edge", (0, -0.122, 0.155), (0.536, 0.052, 0.105), 0.008)
box("plate_map", (0, -0.095, 0.154), (0.478, 0.006, 0.087))
box("alloy", (0, -0.116, 0.207), (0.462, 0.013, 0.004))
box("edge", (0, -0.084, 1.014), (1.02, 0.149, 0.028))
box("edge", (0, 0.009, 0.03), (0.987, 0.018, 0.06), 0.004)
# Recessed bridge grate at the room cut. Separate load bars and cross ties
# keep the tread visible. The side liners pick up the original deck seams.
face_plate("panel_map", (0,-.158,.504), (.992,.006,.982), (0,1,0))
for side in (-1,1):
    box("panel_map", (side*.491,-.075,.504), (.008,.15,.992))
    box("edge", (side*.483,-.108,.504), (.01,.016,.985))
    for z in (.274,.506,.738):
        box("seam", (side*.486,-.063,z), (.005,.12,.007))
    box("seam", (side*.477,-.059,.52), (.036,.049,.397))
    face_plate("lamp_ice", (side*.462,-.061,.52), (.006,.026,.344), (-side,0,0))
    box("edge", (side*.46,-.04,.52), (.031,.009,.374))
for side in (-1,1):
    for z in (.317,.713):
        box("edge",(side*.467,-.06,z),(.044,.058,.022))
# Retaining marks along the inside of the grate rails.
for side in (-1, 1):
    for j in range(6):
        z = .129 + j * .147
        face_plate("seam", (side*.526,.018,z), (.024,.002,.03), (0,1,0))
        face_plate("alloy", (side*.526,.019,z), (.012,.003,.012), (0,1,0))
for i in range(19):
    bar = kit.box(.024,.024,.784,bevel=0)
    bar.normal_update()
    bmesh.ops.delete(bar, geom=[f for f in bar.faces if f.normal.y<-.99 or abs(f.normal.z)>.99], context="FACES")
    add("alloy",kit.move(bar,(i-9)*.05,-.119,.602))
for j in range(8):
    box("edge",(0,-.141,.222+j*.109),(.984,.028,.022))
for z in (.209,.989):
    box("edge",(0,-.122,z),(.977,.038,.022))
# Non-slip landing with a worn, stencilled destination facing the pilot.
box("seam", (0, 0.005, 1.121), (0.522, 0.011, 0.154), 0.004)
box("black", (0, 0.011, 1.121), (0.497, 0.005, 0.132))
for side in (-1, 1):
    for j in range(3):
        face_plate("scarlet", (side * (0.142 + j * 0.039), 0.014, 1.121),
                   (0.023, 0.001, 0.104), (0, 1, 0), -24, "y")
# Stencil strokes on the landing. Coordinates are in 18 x 19 mm cells.
glyphs = (
    ((0, 0, 3, 1), (0, 4, 3, 1), (0, 1, 1, 3), (2, 1, 1, 3)),
    ((0, 0, 3, 1), (0, 2, 3, 1), (0, 1, 1, 1), (2, 1, 1, 1), (0, 3, 1, 2)),
    ((0, 0, 3, 1), (0, 2, 3, 1), (0, 4, 3, 1), (0, 1, 1, 1), (2, 3, 1, 1)),
)
for letter, strokes in enumerate(glyphs):
    for col, row, width, height in strokes:
        centre = ((letter - 1) * 0.075 + (col + width / 2 - 1.5) * 0.018,
                  0.014, 1.121 + (row + height / 2 - 2.5) * 0.019)
        face_plate("galvanised", centre, (width * 0.018, 0.001, height * 0.019), (0, 1, 0))

# Narrow return above the well, inside the hand rail.
for s in (-1, 1):
    box("shell", (s * 1.11, 1.972, 0.635), (0.136, 0.127, 0.48))
    box("edge", (s * 1.116, 1.09, 0.624), (0.146, 0.186, 0.397))
    box("shell", (s * 1.056, 0.207, 0.439), (0.143, 0.413, 0.725))
    pipe(
        "edge",
        [(s * 1.019, 0.764, 0.241), (s * 1.019, 0.764, 0.707), (s * 1.019, 1.2, 0.707)],
        0.024,
    )
    box("shell", (s * 1.019, 0.764, 0.213), (0.076, 0.076, 0.419))
    box("edge", (s * 1.019, 1.2, 0.704), (0.094, 0.064, 0.092))
    for h in (0.23, 1.9):
        box("shell", (s * 1.53, h, 0.07), (0.674, 0.338, 0.113))
        box("panel_map", (s * 1.53, h, 0.137), (0.619, 0.297, 0.059))
        box("seam", (s * 1.53, h, 0.171), (0.21, 0.076, 0.01))
        box("edge", (s * 1.53, h, 0.194), (0.184, 0.017, 0.04), 0.003)
# 31. Three successive octagons. The light boxes around the hatch sit flush
# in the broad faces, with separate switches and steel collars on the risers.
for z, w in ((1.47, 1.061), (1.14, 1.034), (0.86, 0.949)):
    ring = [
        (-w + 0.38, 0),
        (-w, 0.53),
        (-w, 1.59),
        (-w + 0.35, 2.02),
        (w - 0.35, 2.02),
        (w, 1.59),
        (w, 0.53),
        (w - 0.38, 0),
    ]
    arc("panel_map", ring, 0.139, 0.131, z)
    arc("edge", ring, 0.098, 0.026, z + 0.065)
    if z == 1.47:
        # Cheek facing the ladder, just inside the curved shoulder.
        # Turn the sides of the panel into the rib behind the gasket.
        box("seam",(w+.066,1.083,z),(.022,.536,.092))
        box("panel_map",(w+.073,1.083,z),(.011,.524,.081))
        for j in range(6):
            face_plate("black",(w+.079,1.09+.035*j,z),(.001,.018,.062),(1,0,0))
        for y in (.842,1.035,1.314):
            for end in (-1,1):
                face_plate("alloy",(w+.079,y,z+.029*end),(.001,.008,.008),(1,0,0))

    for side in (-1,1):
        # One-piece maintenance return above the ladder's service switch.
        u = side*w
        box("panel_map",(u,1.538,z+.073),(.109,.072,.025),.006)
        inlay("seam",(u,1.538,z+.086),.079,.042)
        inlay("edge",(u,1.538,z+.0866),.068,.032)
        for dx in (-.045,.045):
            inlay("alloy",(u+dx,1.538,z+.086),.007,.008)
    for s in (-1, 1):
        # Lamp boxes on the upper and lower fillets of each rib.
        upper, lower = {
            1.47: ((0.842, 1.757), (0.931, 0.928)),
            1.14: ((0.755, 1.758), (0.799, 1.05)),
            0.86: ((0.696, 1.756), (0.673, 1.087)),
        }[z]
        for top, (x, y) in ((False, lower), (True, upper)):
            if s < 0:
                x = -x
            # Deep lamp extensions clear the flange of the nearer frame.
            face_z = z
            if s > 0:
                face_z = {1.47: 1.951, 1.14: 1.927, 0.86: 1.903}[z]
                # Bring the upper lens beyond the 2.025 m guard. Keep its
                # visible corner inside the right edge of the aft camera.
                if top and z == 1.47:
                    face_z = 2.009
                x, y = {
                    1.47: ((0.886, 1.684), (0.916, 1.23)),
                    1.14: ((0.903, 1.713), (0.931, 1.243)),
                    0.86: ((0.919, 1.713), (0.947, 1.256)),
                }[z][0 if top else 1]
                # Eccentric lens clears the upper switch return.
                x -= .022 if top else .014
                y += .012 if top else .003
            # Bridge the recessed flange to each projecting carrier.
            if s > 0:
                # Folded octagonal spar, with a narrow flat on the crown.
                # The lamp socket overlaps the end of the extrusion.
                if top and z == 1.47:
                    box("edge",(x, y+.045,z+.02),(.066,.119,.103))
                length = face_z - z
                boom = kit.box(.084, .076, length, bevel=0)
                rails = [e for e in boom.edges if abs((e.verts[0].co-e.verts[1].co).z) > .3]
                bmesh.ops.bevel(boom, geom=rails, offset=.018, segments=2, affect="EDGES")
                boom.normal_update()
                # Terminate the spar inside the socket, across the entire
                # thickness of the hatch shoulder.
                for vert in boom.verts:
                    if vert.co.z < 0:
                        vert.co.z -= .036
                add("panel_map", kit.move(boom, x, y, z + length / 2))
                for sign in (-1, 1):
                    # Flush hex drive through the web at the rib seat.
                    at = z + length * (.5 + sign * .24)
                    head = bmesh.new()
                    head.faces.new([head.verts.new((x-.0424, y+.008*cos(a), at+.008*sin(a)))
                                    for a in np.arange(6)[::-1] * pi / 3])
                    add("alloy", head)
                    face_plate("black", (x-.043,y,at), (.001,.003,.009), (-1,0,0))
                for j in range(4):
                    face_plate("black", (x-.043,y,face_z-.088-j*.021), (.003,.028,.011), (-1,0,0))
                for fraction in (.29,.78):
                    at = z + length * fraction
                    face_plate("seam", (x-.043,y,at), (.003,.038,.025), (-1,0,0))
                    inboard = (x-.045, y, at)
                    face_plate("alloy", inboard, (.003,.016,.016), (-1,0,0))
                    face_plate("black", (x-.047,y,at), (.002,.003,.009), (-1,0,0))
            angle = s * (7 if top else -39)

            def lens(m, shift, depth, width, height, thick):
                if m in ("lamp_white", "lamp_ice"):
                    # A two-tone lens film on a single moulded gasket.
                    depth = 0.11 if m == "lamp_white" else 0.109
                    face_plate(m, (x, y, face_z + depth), (width, height, thick), (0, 0, 1), angle, "z")
                    return
                box(
                    m,
                    (
                        x + shift * cos(radians(angle)),
                        y + shift * sin(radians(angle)),
                        face_z + depth,
                    ),
                    (width, height, thick),
                    0,
                    angle,
                    "z",
                )

            if s < 0:
                box("shell", (x - 0.059, y, z), (0.163, 0.08, 0.084))
            lens("panel_map", 0, 0.002, 0.098 if s > 0 else 0.158, 0.095 if s > 0 else 0.119, 0.149)
            for side in (-1, 1):
                inlay("alloy", (x + side * (0.042 if s > 0 else 0.053), y, face_z + 0.111), 0.007, 0.009)
            lens("shell", 0, 0.075, 0.094 if s > 0 else 0.15, 0.091, 0.032)
            lens("seam", 0, 0.099, 0.089 if s > 0 else 0.131, 0.076, 0.018)
            lens("lamp_ice", 0, 0.104, (0.043 if s > 0 else 0.074) if top else 0.082, 0.049, 0.01)
            lens("lamp_white", 0, 0.11, (0.029 if s > 0 else 0.059) if top else 0.069, 0.041, 0.003)
            for side in (-1, 1):
                lens("edge", side * (0.046 if s > 0 else 0.063), 0.105, 0.008, 0.06, 0.009)
        for y in (0.74, 1.43):
            box("panel_map", (s * w, y, z + 0.073), (0.14, 0.125, 0.042),.008)
            for end in (-1,1):
                inlay("black",(s*w+end*.053,y,z+.0946),.009,.072)
                for dy in (-.046,.046):
                    inlay("alloy",(s*w+end*.053,y+dy,z+.0946),.009,.008)
            add("edge", boss(0.031, 0.012, (s * w, y, z + 0.099), "z", 6, 0))
            box("lamp_blue", (s * w, y, z + 0.106), (0.025, 0.008, 0.004))
        box("panel_map", (s * w, 1.058, z + 0.052), (0.151, 0.517, 0.103), .006)
        for y in (1.525, 1.33, .696, .375, .136):
            inlay("seam",(s*w,y,z+.0786),.096,.006)
            inlay("alloy",(s*w,y+.007,z+.0785),.062,.002)
        for side in (-1,1):
            for y in (.827,1.292):
                inlay("alloy",(s*w+side*.058,y,z+.104),.007,.008)
        for j in range(6):
            inlay("alloy", (s * w, 0.881 + j * 0.059, z + 0.1039), 0.084, 0.004)
            inlay("black", (s * w, 0.872 + j * 0.059, z + 0.1036), 0.087, 0.023)
    # White witness dots along both switch rails.
    for side in (-1, 1):
        for k in range(3):
            inlay("alloy", (side * w, 0.853 + 0.135 * k, z + 0.103), 0.009, 0.005)
    box("shell", (0, 1.996, z + 0.077), (1.275, 0.113, 0.022))
    for i in range(-4, 5):
        for side in (-1, 1):
            inlay("alloy", (i * 0.139 + side * 0.047, 1.962, z + 0.0885), 0.007, 0.007)
        inlay("seam", (i * 0.139, 1.984, z + 0.0883), 0.11, 0.081)
        inlay("edge", (i * 0.139, 1.984, z + 0.0887), 0.081, 0.027)

for s in (-1, 1):
    height = 1.277 if s < 0 else 1.197
    box("shell", (s * 1.18, height, 0.055), (0.086, 0.073, 0.112))
    pipe(
        "edge",
        [
            (s * 0.492, 0.018, 1.06),
            (s * 0.424, height, 1.06),
            (s * 0.522, height, 0.276),
            (s * 1.18, height, 0.276),
            (s * 1.18, height, 0.009),
        ],
        0.019,
    )
    pipe(
        "edge",
        [(s * 0.459, 0.61, 1.06), (s * 0.522, 0.61, 0.276), (s * 0.886, 0.61, 0.111)],
        0.014,
    )
    pipe("alloy", [(s * 0.522, 0, 0.276), (s * 0.522, height, 0.276)], 0.016)
    box("shell", (s * 0.424, height, 1.06), (0.071, 0.048, 0.065), 0.009)
    box("edge", (s * 0.49, height, 0.276), (0.112, 0.052, 0.054), 0.007)
    for x, z in ((0.492, 1.06), (0.522, 0.276)):
        box("shell", (s * x, 0.024, z), (0.102, 0.048, 0.094), 0.008)
    pipe(
        "edge",
        [(s * 0.281, -0.132, 0.056), (s * 0.281, 0.22, 0.056), (s * 0.281, 0.26, 0.111)],
        0.023,
    )
    pipe("alloy", [(s * 0.608, 0.4, 0.097), (s * 0.522, 0.4, 0.276), (s * 0.471, 0.4, 1.06)], 0.012)
    for i in range(4):
        box("seam", (s * (0.565 + i * 0.126), 0.4, 1.061), (0.119, 0.08, 0.025))
        box("edge", (s * (0.565 + i * 0.126), 0.4, 1.076), (0.082, 0.023, 0.012))
for i in range(12):
    box("seam", (0, 0.31 + i * 0.138, 0.042), (1.78, 0.12, 0.072))
    box("edge", (0, 0.315 + i * 0.138, 0.082), (1.63, 0.015, 0.012))

# Lower grab bars and the raised lip of the upper well.
for s in (-1, 1):
    pipe("alloy", [(s * 0.281, -0.14763, 0.061), (s * 0.281, -0.14763, 0.093)], 0.014)
    for y in (-0.131, 0.26):
        box("shell", (s * 0.281, y, 0.082), (0.064, 0.058, 0.124))
    box("edge", (s * 0.491, 0.008, 0.035), (0.11, 0.016, 0.07))
    box("edge", (s * 0.493, 0.025, 1.06), (0.116, 0.05, 0.111))
    box("edge", (s * 0.491, 0.008, 0.97), (0.11, 0.016, 0.07))
    pipe(
        "edge",
        [
            (s * 2.42, 1.226, 1.47),
            (s * 1.924, 1.226, 1.47),
            (s * 1.924, 1.884, 1.47),
            (s * 1.924, 1.884, 0.07),
        ],
        0.018,
    )
for j in range(8):
    box("scarlet", (-0.431 + j * 0.123, 0.0134, 1.019), (0.046, 0.006, 0.038), 0, 31, "y")
box("edge", (1.532, 2.662, 0.307), (0.674, 0.087, 0.057))
box("edge", (1.532, 2.662, 1.137), (0.674, 0.087, 0.057))
box("edge", (1.182, 2.662, 0.722), (0.057, 0.087, 0.884))

# Aft suspended instrument on its yoke, and the access ladder in the second bay.
cutout("shell", (0.337, 1.61, 0.211), 1.17, 0.55, 0.089, 0.04)
monitor("screen_aft", 0.337, 1.61, 0.288, 1.07, 0.482, 0, 180)
for s in (-1, 1):
    pipe(
        "edge",
        [
            (0.337 + s * 0.48, 1.52, 0.225),
            (0.337 + s * 0.48, 2.24, 0.225),
            (0.337 + s * 0.48, 2.24, 0.025),
        ],
        0.032,
    )
    box("edge", (0.337 + s * 0.48, 2.24, 0.039), (0.117, 0.102, 0.077))
    box("panel_map", (s * 0.59, 2.111, 0.122), (1.18, 0.109, 0.204))
    for i in range(8):
        box("shell", (s * (0.072 + 0.148 * i), 2.111, 0.288), (0.134, 0.118, 0.157))
        add(
            "edge",
            boss(0.039, 0.041, (s * (0.072 + 0.148 * i), 2.073, 0.359), "z", 5, 0),
        )


# Keep the top centre on the existing hatch datum while adjusting rake.
def ladder(y, x=0):
    return (2.086 - 0.225 * y + 0.044 * (2.72 - y) + x, y, 1.417 - 0.205 * y)


node = "ladder"
model.node(node)
for s in (-1, 1):
    part = kit.turn(kit.turn(kit.box(0.075, 2.454, 0.1, bevel=0.006), "x", -11.59), "z", 15.06)
    add("galvanised", kit.move(part, *ladder(1.544, s * 0.243)))
    for k in range(8):
        box("alloy", ladder(0.454 + k * 0.255, s * 0.243), (0.088, 0.01, 0.109))
        box("rubber", ladder(0.482 + k * 0.255, s * 0.243), (0.089, 0.048, 0.117))
        for h, metal in ((.477,"seam"),(.489,"alloy")):
            face_plate(metal,ladder(h+k*.255,s*.243),(.034,.005,.119),(0,0,1))
    # Zinc retaining clips on the outer wall of each stringer.
    for k in range(8):
        y = .482 + k * .255
        centre = Vector(ladder(y, s * .243)) + Vector((0, 0, .059))
        face_plate("alloy", centre, (.058,.027,.002), (0,0,1))
        face_plate("black", centre + Vector((0,0,.001)), (.012,.004,.003), (0,0,1))
    # Raked outer lip ends inside the original ladder stops.
    pipe("edge", [ladder(y, s * 0.243 + 0.041) for y in (0.71, 2.53)], 0.018, 24)
    for y in (0.71, 2.53):
        box("edge", ladder(y, s * 0.243 + 0.041), (0.043, 0.05, 0.048))
    if s > 0:
        box("edge", (2.31885, 0.711, 1.271), (0.12765, 0.058, 0.093), 0.006)
    # Set the diagonal face of the stringers back from the rung nosings.
    for row in range(3):
        y = 1.32 + 0.37 * row
        box("seam", ladder(y, s * 0.243), (0.052, 0.046, 0.114))
for k in range(9):
    y = 0.419 + 0.255 * k
    # A constant-section folded tread. Only the two long nosings are rounded.
    step = kit.box(0.425, 0.042, 0.11, bevel=0)
    rails = [e for e in step.edges if abs((e.verts[0].co - e.verts[1].co).x) > 0.4]
    bmesh.ops.bevel(step, geom=rails, offset=0.005, segments=1, affect="EDGES")
    step.normal_update()
    bmesh.ops.delete(step, geom=[f for f in step.faces if abs(f.normal.x) > 0.99], context="FACES")
    add("edge", kit.move(step, *ladder(y)))
    face_plate("plate_map", ladder(y + 0.022), (0.395, 0.006, 0.082), (0, 1, 0))
    for end in (-1, 1):
        box("rubber", ladder(y, end * 0.204), (0.042, 0.059, 0.115))
    face_plate("alloy", Vector(ladder(y)) + Vector((0, 0, 0.055)),
               (0.389, 0.016, 0.006), (0, 0, 1))
node = "cockpit"

# Three inspection leaves and their reinforcing beads at the ladder landing.
for i in range(3):
    cx = .587 + i*.213
    box("panel_map",(cx,2.691,.629),(.204,.043,.646))
    face_plate("seam",(cx,2.669,.633),(.141,.002,.501),(0,-1,0))
    face_plate("edge",(cx,2.667,.633),(.124,.002,.479),(0,-1,0))
    for j in range(5):
        face_plate("black",(cx,2.665,.529+j*.05),(.087,.002,.018),(0,-1,0))
    for end in (-1,1):
        face_plate("alloy",(cx,2.668,.633+end*.282),(.013,.002,.012),(0,-1,0))
# Divided diffuser behind the sloping ladder, fastened back to the aft skin.
box("panel_map", (1.788, 1.824, 0.339), (1.345, 0.386, 0.524))
for j in range(6):
    x = 1.203 + j * 0.211
    box("seam", (x, 1.779, 0.612), (0.209, 0.325, 0.064))
    y = 1.908 - 0.012 * j
    box("edge", (x, y, .649), (.204, .190, .021))
    face_plate("lamp_opal", (x, y, .657), (.184,.168,.009), (0, 0, 1))
    for sign in (-1,1):
        inlay("black",(x+sign*.095,y-.077,.66),.009,.012)
        inlay("alloy",(x+sign*.095,y-.077,.661),.003,.006)
    inlay("black", (x, 1.828 - 0.012 * j, 0.662), 0.014, 0.018)
# End diffuser follows the turn onto the starboard bevel.
box("seam", (2.391, 1.79, 1.005), (0.106, 0.298, 0.791))
box("edge", (2.325, 1.846, .974), (.029,.134,.69))
for j in range(3):
    face_plate("lamp_opal", (2.31,1.846,.753+.221*j), (.005,.104,.209), (-1,0,0))
box("black", (2.31, 1.789, 0.792), (0.017, 0.022, 0.019))
# Continuous footing below the sloping ladder on the hull bevel.
add(
    "shell",
    kit.extrude(
        [(1.709, 0.004), (1.839, 0.004), (2.195, 0.36), (1.709, 0.36)],
        0.226,
        0.008,
        "xy",
        (0, 0, 1.358),
    ),
)
box("plate_map", (2.037, 0.364, 1.358), (0.546, 0.024, 0.247), 0.005)
for x in (1.807, 2.267):
    box("edge", (x, 0.381, 1.36), (0.077, 0.036, 0.244), 0.004)
for s in (-1, 1):
    box("shell", (ladder(2.62, s * 0.218)[0], 2.62, 0.876), (0.105, 0.055, 0.555))
    box("edge", (ladder(2.62, s * 0.218)[0], 2.653, 1.13), (0.121, 0.076, 0.062))
for z in (0.462, 1.035):
    box("edge", (1.77, 2.641, z), (0.065, 0.074, 0.065))
# 32. Slit lights flanking the second seat, behind louvred cheeks.
for x, sign in ((1.178, -1), (2.299, 1)):
    # Laser-folded jambs. The captive return hides the guard's terminal
    # where it enters the alert post. The locker side carries the louvres.
    cutout("panel_map",(x,1.385,2.028),.184,2.389,.103,.027)
    if sign < 0:
        for sill, lintel in ((.302,.83),(.887,1.446),(1.50,1.97),(2.024,2.46)):
            mid = (sill+lintel)/2
            box("seam",(x,mid,1.975),(.144,lintel-sill,.018))
            box("panel_map",(x,mid,1.968),(.129,lintel-sill-.016,.018))
            for edge in (-1,1):
                inlay("alloy",(x+edge*.05,sill+.026,1.9583),.009,.008,-1)
                inlay("alloy",(x+edge*.05,lintel-.026,1.9583),.009,.008,-1)
            inlay("edge",(x,mid-.113,1.958),.102,.004,-1)
            inlay("black",(x,mid-.106,1.958),.102,.006,-1)
            if sill > .86:
                for j in range(5):
                    inlay("black",(x,mid+.033*j,1.958),.083,.019,-1)
            else:
                inlay("scarlet",(x,mid,1.958),.097,.009,-1)

    cutout("seam", (x, 1.37, 2.12), 0.165, 1.19, 0.147, 0.053)
    cutout("scarlet", (x, 1.37, 2.2), 0.127, 0.87, 0.029, 0.05)
    for height in (1.127, 1.477):
        box("shell", (x - sign * 0.081, height, 2.17), (0.052, 0.044, 0.073))
    if sign < 0:
        box("edge", (x + 0.046, 1.19, 2.227), (0.062, 0.042, 0.077))
        box("edge", (x + 0.074, 1.201, 2.26), (0.126, 0.017, 0.04))
        box("lamp_white", (x + 0.092, 1.21, 2.282), (0.093, 0.005, 0.006))
    for side in (-1, 1):
        box("edge", (x + side * 0.073, 1.391, 2.195), (0.009, 0.493, 0.015))
        for height in (1.154, 1.632):
            inlay("alloy", (x + side * 0.073, height, 2.2029), 0.007, 0.009)
    for h in (1.285, 1.471):
        slope = (20 if h > 1.32 else -20) if sign > 0 else (-9 if h > 1.32 else -7)
        add(
            "lamp_red",
            kit.move(
                kit.turn(
                    kit.box(
                        (0.014 if sign > 0 else 0.021),
                        (0.207 if sign > 0 else 0.212) if h > 1.32 else (0.151 if sign > 0 else 0.14),
                        0.034,
                        bevel=0.003,
                    ),
                    "z",
                    -slope,
                ),
                x + ((-0.021 if sign > 0 else 0.035) if h < 1.32 else 0),
                h + ((0.021 if sign > 0 else -0.016) if h > 1.32 else (0.004 if sign > 0 else -0.026)),
                2.226,
            ),
        )
        for j in range(4):
            box(
                "lamp_red",
                (
                    x
                    + 0.03 * sign
                    + (j - 1.5) * (0.018 if sign > 0 and h > 1.32 else -0.014 if sign > 0 else -0.001),
                    h - 0.064 + 0.043 * j,
                    2.216,
                ),
                (0.004, 0.006, 0.008),
            )
    # Pair of matte light traps and stamped fasteners at the slot ends.
    for height in (1.365, 1.583):
        box("scarlet", (x, height, 2.212), (0.099, 0.008, 0.009))
        for side in (-1, 1):
            inlay("alloy", (x + side * 0.056, height, 2.215), 0.006, 0.006)
    for h in (1.017, 1.716):
        box("edge", (x, h, 2.194), (0.133, 0.04, 0.043), 0.005)
        box("seam", (x, h, 2.218), (0.083, 0.012, 0.012))
    box("edge", (x, 0.523, 2.153), (0.092, 0.742, 0.084))
    box("edge", (x, 2.166, 2.153), (0.092, 0.651, 0.084))
    box("lamp_red", (x, 2.38, 2.2), (0.09, 0.016, 0.02))
    pipe(
        "alloy",
        [
            (x - sign * 0.084, 1.127, 2.155),
            (x - sign * 0.084, 1.127, 2.261),
            (x - sign * 0.084, 1.477, 2.261),
            (x - sign * 0.084, 1.477, 2.155),
        ],
        0.012,
    )
for s in (-1, 1):
    box("seam", (s * 2.399, 1.318, 2.588), (0.053, 0.69, 0.59))
    for i, rows in enumerate(("1101", "1011", "0110", "1001", "0111")):
        for j, ch in enumerate(rows):
            face_plate(
                "lamp_opal" if ch == "1" else "shell",
                (s * 2.352, 1.264 + i * 0.054, 2.394 - i * 0.013 + j * 0.08),
                (0.025, 0.05, 0.075),
                (-s, 0, 0),
                6,
                "x",
            )
    # Fasten the split white grid to its wall carrier.
    box("panel_map", (s * 2.36, 1.367, 2.485), (0.04, 0.334, 0.389), 0.009)
    for end in (-1, 1):
        box("edge", (s * 2.376, 1.367 + end * 0.149, 2.485), (0.095, 0.023, 0.322))
    for j in range(5):
        box(
            "seam",
            (s * 1.918, 2.525, 0.387 + j * 0.313),
            (0.665, 0.117, 0.305),
            0,
            45 * s,
            "z",
        )
        box(
            "lamp_white",
            (s * 1.894, 2.456, 0.387 + j * 0.313),
            (0.509, 0.106, 0.269),
            0,
            45 * s,
            "z",
        )
        box("black", (s * 1.745, 2.269, 0.387 + j * 0.313), (0.045, 0.068, 0.036))
    # Pink zigzag in 34 and the banks of frosted panes above and below it.
    wall = s * 1.94
    # Stop the port jamb at the diffuser return. Keep the backing continuous
    # under the diamond array and tie the canopy beam into the seam.
    for paint, x, w, h, d, distance, bottom in (
        ("panel_map",2.184,.389,1.587,1.476,3.863,.5565),
        ("seam",2.068,.132,1.894,1.479,3.87,.403),
        ("panel_map",2.018,.061,1.99,1.326,3.815,.325)):
        top = bottom+h if s > 0 else 1.939
        box(paint,(s*x,(bottom+top)/2,distance),(w,top-bottom,d))
    if s < 0:
        # The diffuser flange clears the lower liner across the width.
        box("panel_map",(-2.042,2.088,4.418),(.044,.073,.904))
        box("panel_map",(-2.026,2.126,3.54),(.089,.378,.818))
    for y in (0.427, 1.565):
        box("seam", (s * 2.044, y, 3.728), (0.116, 0.749, 1.063))
    box("panel_map", (s * 2.426, 1.37, 1.46), (0.092, 0.605, 0.613))
    box("panel_map", (s * 2.462, 1.356, 2.517), (0.056, 0.75, 0.546))
    box("seam", (s * 2.397, 2.12, 1.023), (0.12, 0.44, 1.647), 0, 45 * s, "z")
    path = [
        (wall, 0.213, 4.806),
        (wall, 0.769, 4.35),
        (wall, 1.217, 4.811),
    ]
    # Mitre where the level length butts against the diagonal.
    pipe("rubber", [(wall, 1.217, 4.811), (wall, 1.217, 3.156)], 0.047, 8)
    pipe(
        "lamp_red",
        [(wall - s * 0.045, 1.217, 4.811), (wall - s * 0.045, 1.217, 3.156)],
        0.014,
        8,
    )
    for y, z in ((1.217, 3.18), (1.217, 4.76), (0.769, 4.35), (0.213, 4.78)):
        box("seam", (s * 1.988, y, z), (0.108, 0.127, 0.081))
    for h, run in ((0.213, 4.806), (1.217, 3.156)):
        box("edge", (wall - s * 0.024, h, run), (0.083, 0.098, 0.044), 0.006)
    pipe("rubber", path, 0.047, 8)
    pipe("lamp_red", [(x - s * 0.045, y, z) for x, y, z in path], 0.014, 8)
    for angle in (42, -42):
        origin = Vector((wall, 1.54 if angle > 0 else 0.45, 3.713))
        for j in (-1, 0, 1):
            for k in (-2, -1, 0, 1, 2):
                off = Matrix.Rotation(radians(angle), 3, "X") @ Vector((0, j * 0.148, k * 0.143))
                pos = origin + off
                # The backs of these stamped sockets seat against the full
                # carrier. Retain the returns and the painted relief.
                socket = kit.box(0.065, 0.143, 0.138, bevel=0)
                socket.normal_update()
                bmesh.ops.delete(socket, geom=[f for f in socket.faces if f.normal.x * s > 0.99],
                                 context="FACES")
                add("scarlet", kit.move(kit.turn(socket, "x", angle), *pos))
                box(
                    "blue_steel",
                    pos - Vector((s * 0.0273, 0, 0)),
                    (0.011, 0.119, 0.116),
                    0,
                    angle,
                )
        # Diamond arrays sit on a continuous angled carrier.
        box("panel_map", (s * 1.981, origin.y, 3.713), (0.056, 0.45, 0.726), 0, angle)
    # Recessed crown luminaires. The small gaps between lenses are real.
    box("seam", (s * 1.228, 2.607, 3.91), (0.661, 0.156, 0.714))
    for i in range(-1, 2):
        for j in range(-3, 4):
            box(
                "lamp_white",
                (s * 1.228 + i * 0.182, 2.5365, 3.91 + j * 0.089),
                (0.162, 0.018, 0.078),
            )
    # Slender blue crash hoops around the pilot.
    curve = [
        (s * 0.74, 0.21),
        (s * 0.74, 0.81),
        (s * 0.73, 1.11),
        (s * 0.685, 1.419),
        (s * 0.596, 1.715),
        (s * 0.44, 1.953),
        (s * 0.234, 2.102),
        (0, 2.15),
    ]
    # Stand the forward arch outside the holographic work envelope.
    curve = [(1.56 * x, y) for x, y in curve]
    arc("shell", curve, 0.104, 0.093, 2.025)
    arc("seam", curve, 0.017, 0.016, 1.985)
    arc("edge", curve, 0.017, 0.016, 2.065)
    for a, b in zip(curve[1::2], curve[2::2]):
        box("shell", (*b, 2.025), (0.071, 0.011, 0.124))
    pipe(
        "edge",
        [(s * 1.154, 0.32, 2.025), (s * 1.154, 0.391, 1.899), (s * 1.154, 0.391, 1.48)],
        0.028,
    )
    # Twin foot clamps secure the hoop and the inner shoulder brace.
    box("edge", (s * 1.154, 0.127, 2.025), (0.142, 0.252, 0.157))
    box("alloy", (s * 1.154, 0.197, 2.025), (0.151, 0.03, 0.163))
    box("shell", (s * 1.154, 0.389, 1.654), (0.118, 0.088, 0.284))
    # Console and bench on the red line.
    cutout("panel_map", (s * 2.296, 0.894, 2.931), 1.69, 0.547, 0.255, 0.074, "zy", 0)
    for i in range(6):
        box("panel_map", (s * 2.147, 0.91, 2.244 + i * 0.267), (0.061, 0.426, 0.238))
        # Turned pull with flush ends inside the two clamp shoes.
        station = 2.244 + i*.267
        pipe("edge", [(s*2.094,h,station) for h in (.846,1.018)], .014)
        face_plate("seam", (s*2.115,.932,station),(.004,.229,.067),(-s,0,0))
        for j in range(2):
            face_plate("rubber",(s*2.08035,.907+.05*j,station),(.001,.004,.012),(-s,0,0))
        for dy in (-0.086, 0.086):
            box("alloy", (s * 2.116, 0.932 + dy, 2.244 + i * 0.267), (0.054, 0.031, 0.036))
            face_plate("black", (s * 2.091, 0.932 + dy, 2.244 + i * 0.267),
                       (0.005, 0.004, 0.016), (-s, 0, 0))
        box("seam", (s * 2.116, 1.076, 2.244 + i * 0.267), (0.021, 0.026, 0.058))
        # Recessed status insert set in the black bezel.
        face_plate("lamp_green", (s * 2.113, 1.076, 2.244 + i * 0.267),
                   (0.017, 0.012, 0.038), (-s, 0, 0))
    for z in (2.24, 3.64):
        box("edge", (s * 2.12, 0.67, z), (0.116, 0.065, 0.069))
    box("edge", (s * 2.12, 0.67, 2.935), (0.116, 0.065, 0.069))
    pipe("alloy", [(s * 2.081, 0.67, 2.24), (s * 2.081, 0.67, 3.64)], 0.027)
    for i in range(6):
        box("seam", (s * 1.368, 2.637, 1.375 + i * 0.457), (0.677, 0.1, 0.417))
        for j in range(3):
            box(
                "shell",
                (s * 1.368, 2.582, 1.27 + i * 0.457 + j * 0.103),
                (0.609, 0.042, 0.044),
            )

# Folded sight shield on the inner cheek of the pilot console.
box("panel_map", (0.836, 1.464, 2.725), (0.102, 0.65, 0.091), 0, -4)
box("blue_steel", (0.786, 1.464, 2.716), (0.009, 0.65, 0.071), 0, -4)
# Inner return of the console cheek behind the port data wing.
box("panel_map", (0.831, 1.41, 2.89), (0.036, 0.714, 0.115))
box("edge", (0.81, 1.411, 2.942), (0.008, 0.711, 0.012))
for i in range(4):
    box("seam", (0.811, 1.156 + 0.026 * i, 2.89), (0.007, 0.012, 0.081))
# Sloped return at the left side of the pilot touch panel.
box("panel_map", (0.842, 1.338, 2.681), (0.102, 2.661, 0.135), 0.009, -18)
def flange_mark(y, material, dy, dz, width, height):
    # Project the two screw seats and joint lines along the sloping fold.
    offset = Vector((0, (y - 1.338) / cos(radians(18)) + dy, dz))
    pos = Vector((0.7908, 1.338, 2.681)) + Matrix.Rotation(radians(-18), 3, "X") @ offset
    face_plate(material, pos, (.0004, height, width), (-1, 0, 0), -18)


for y in (0.39, 0.81, 1.12, 1.62, 1.97, 2.34):
    flange_mark(y, "seam", 0, 0, .123, .006)
    flange_mark(y, "alloy", .01, 0, .123, .006)
    for offset in (-.043, .043):
        flange_mark(y, "edge", .024, offset, .009, .009)

# Attach the diverging trim returns to the sloped spine at both ends.
for y in (1.082, 1.745):
    start = 2.681 - .325*(y-1.338)
    box("edge",(.834, y, (start+2.89)/2), (.047, .032, abs(2.89-start)+.118))
    inlay("alloy", (.833, y, 2.9495), .014, .007)
# Seat the return and folded rail on opposite sides of the same web.
# The previous long bevel intersected the rectangular runner at grazing angles.
box("edge", (.79,1.338,2.742), (.024,2.646,.019),.004,-18)
for y in (.592, 1.384, 2.147):
    box("edge", (.895,y,2.681-.325*(y-1.338)),(.016,.219,.092),0,-18)
    for j in range(5):
        offset = Vector((0,(j-2)*.032,0))
        centre = Vector((.904,y,2.681-.325*(y-1.338))) + Matrix.Rotation(radians(-18),3,"X") @ offset
        face_plate("seam",centre,(.001,.014,.062),(1,0,0),-18)
box("seam", (.788,1.338,2.728), (.014,2.646,.011), 0, -18)
for y in (0.63, 1.413, 2.1):
    add("alloy", boss(0.008, 0.014, (0.896, y, 2.695 - 0.325 * (y - 1.338)), "x", 8, 0))
# Flush collector on the port chamfer. Its pan runs along the hull.
# The outboard return terminates in the sloping liner.
box("seam", (-2.265,2.088,4.485),(.417,.07,.714))
box("panel_map",(-2.218,2.157,4.485),(.305,.07,.701))
for end in (-1,1):
    box("edge",(-2.104,2.319,4.485+.268*end),(.051,.283,.051))
for j in range(-2,2):
    box("edge",(-2.265-.078*(j+.5),2.066,4.485),(.007,.031,.696))
for i in (-1,0,1):
    for j in range(-2,3):
        box("lamp_white",(-2.265-.078*j,2.092,4.485+.232*i),(.07,.082,.225))
box("panel_map", (0, 2.608, 3.28), (0.648, 0.21, 0.981))
box("seam", (0, 2.46, 3.28), (0.57, 0.134, 0.89))
for side in (-1, 1):
    for end in (-1, 1):
        box("edge", (side * 0.267, 2.397, 3.28 + end * 0.422), (0.034, 0.024, 0.037))
for i in range(-1, 2):
    for j in range(-3, 4):
        box("lamp_white", (i * 0.154, 2.396, 3.28 + j * 0.108), (0.145, 0.01, 0.099))
monitor("screen_touch", -0.112, 1.298, 3.175, 0.501, 0.232, -22, -11)
for s in (-1, 1):
    monitor(
        "screen_wing_" + str(1 if s > 0 else 2),
        (0.387 if s > 0 else -0.706),
        1.312 if s > 0 else 1.315,
        (3.156 if s > 0 else 3.168),
        0.061 if s > 0 else 0.12,
        0.227 if s > 0 else 0.272,
        (-26.3 if s > 0 else -5.3),
        (21 if s > 0 else -24),
    )

# Triangulated blue guard following the back of the pilot's gimbal.
# Its lens is broken into three lengths by the steel clamp between each pair.
for sign in (-1, 1):
    rail = [
        (sign * 0.506, 0.165, 2.177),
        (sign * 0.535, 0.558, 2.314),
        (sign * 0.529, 0.941, 2.371),
        (sign * 0.484, 1.21, 2.435),
        (sign * 0.413, 1.473, 2.512),
        (sign * 0.315, 1.696, 2.638),
    ]
    if sign > 0:
        # Sweep the leg between stations, outside the shoulder bolsters.
        rail = [(x + 0.531, y, 2.395 - 0.38 * max(0, 1.36 - y)) for x, y, z in rail]
    else:
        rail = [(x - 0.544, y, 2.508 + 0.192 * (y - 1.21)) for x, y, z in rail]
    pipe("seam", rail, 0.057, 24, 1)
    for a, b in zip(rail, rail[1:]):
        p, q = Vector(a), Vector(b)
        e = Vector((-0.02, 0, 0.055) if sign > 0 else (0.058, 0, 0.049))
        pipe("lamp_blue", [p.lerp(q, 0.018) + e, p.lerp(q, 0.977) + e], 0.026, 9)
    foot = (rail[0][0], 0.047, rail[0][2])
    pipe("edge", [rail[0], foot], 0.067)
    box("shell", foot, (0.161, 0.091, 0.163))
    box("edge", rail[0], (0.145, 0.042, 0.151))
    pipe(
        "edge",
        [rail[-1], (rail[-1][0], 1.774, 2.684), (sign * 0.235, 2.119, 2.025)],
        0.026,
    )
    pipe("alloy", [rail[1], (sign * 1.154, 0.558, 2.025)], 0.027)
    if sign < 0:
        # Lower crash-bar ties meet the sill behind the pilot's left elbow.
        for h in (1.016, 1.082):
            pipe(
                "edge",
                [(-0.4, h - 0.042, 2.392), (-0.736, h, 2.457), (-0.988, h + 0.049, 2.484)],
                0.014,
                8,
            )
    if sign < 0:
        # Tie both rails into the stationary gimbal hoop and the slanted gimbal leg.
        pipe(
            "edge",
            [(-0.4, 0.97, 2.392), (-0.4, 1.047, 2.392), (-0.4, 1.114, 2.025), (-0.4, 2.018, 2.025)],
            0.018,
            8,
        )
        pipe("alloy", [(-0.988, 1.018, 2.484), (-0.988, 1.158, 2.484)], 0.023, 8)
    # Small spill lens underneath the two parallel tubes, seated on the tie.
    if sign < 0:
        for y in (1.016, 1.082):
            pipe(
                "lamp_blue",
                [(-0.4, y - 0.04, 2.382), (-0.736, y, 2.448), (-0.988, y + 0.049, 2.475)],
                0.006,
                6,
            )
    # 33. Six retaining dogs, service blanks and landing console mechanisms.
    for j in range(3):
        x = sign * (0.317 + j * 0.124)
        box("edge", (x, 1.788, 4.532), (0.046, 0.023, 0.241))
        box("black", (x, 1.789, 4.415), (0.047, 0.014, 0.009))
    pipe(
        "alloy",
        [
            (sign * 0.175, 1.712, 4.367),
            (sign * 0.175, 1.83, 4.367),
            (sign * 0.14, 1.841, 4.367),
            (0, 1.841, 4.367),
        ],
        0.009,
        24,
        2,
    )
    box("shell", (sign * 0.118, 0.65, 4.46), (0.067, 0.094, 0.186))
    box("edge", (sign * 0.118, 0.65, 4.379), (0.071, 0.079, 0.048))
    box("panel_map", (sign * 0.947, 0.942, 4.787), (0.443, 0.579, 0.126), 0.008)
    for j in range(6):
        box("black", (sign * 0.949, 0.811 + j * 0.036, 4.719), (0.313, 0.015, 0.022))
    box("seam", (sign * 1.075, 1.136, 4.711), (0.097, 0.058, 0.029))
    for k in range(3):
        box(
            "alloy",
            (sign * 1.075, 1.122 + k * 0.012, 4.6962),
            (0.067 - 0.014 * k, 0.006, 0.004),
        )
    pipe(
        "rubber",
        [
            (sign * 0.099, 1.107, 4.456),
            (sign * 0.124, 1.003, 4.327),
            (sign * 0.119, 0.803, 4.251),
            (sign * 0.109, 0.646, 4.384),
        ],
        0.012,
        6,
        1,
    )
    # Rounded head of the lower instrument stay and concentric hub.
    for r, z, m in (
        (0.058, 4.55, "black"),
        (0.047, 4.528, "edge"),
        (0.029, 4.512, "seam"),
    ):
        add(m, boss(r, 0.024, (sign * 0.479, 1.012, z), "z", 10, 0))
    box("alloy", (sign * 0.479, 1.012, 4.494), (0.026, 0.006, 0.015))
    box("panel_map", (sign * 0.959, 0.434, 4.79), (0.395, 0.361, 0.14), 0.008)
    box("seam", (sign * 0.959, 0.477, 4.711), (0.313, 0.025, 0.023))
    box("edge", (sign * 0.959, 0.48, 4.693), (0.108, 0.019, 0.027))

    # The aft banks have individual grab bars, latches and status slits.
    box("shell", (sign * 0.61, 0.558, 0.086), (0.075, 0.24, 0.136))
    box("seam", (sign * 0.756, 1.3, 0.112), (0.27, 0.827, 0.131))
    for j in range(3):
        box("panel_map", (sign * 0.757, 0.998 + j * 0.251, 0.187), (0.23, 0.227, 0.039), 0.005)
        box("edge", (sign * 0.754, 1.011 + j * 0.251, 0.217), (0.153, 0.025, 0.039), 0.004)
        inlay("lamp_red", (sign * 0.794, 0.931 + j * 0.251, 0.2075), 0.044, 0.009)
    pipe(
        "alloy",
        [
            (sign * 0.608, 0.532, 0.142),
            (sign * 0.608, 0.532, 0.256),
            (sign * 0.608, 1.19, 0.256),
            (sign * 0.608, 1.19, 0.138),
        ],
        0.013,
    )
# Fasteners on both cheeks of the main unit, and the attenuator strips.
for s in (-1, 1):
    box("shell", (s * 0.157, 0.814, 4.444), (0.056, 0.072, 0.202))
    box("alloy", (s * 0.174, 0.812, 4.351), (0.022, 0.019, 0.018))
    for y in (0.812, 1.418, 1.741):
        add("edge", boss(0.008, 0.011, (s * 0.174, y, 4.3462), "z", 8, 0))
        inlay("seam", (s * 0.174, y, 4.3404), 0.009, 0.002, -1)
    box("edge", (s * 0.65, 1.196, 4.353), (0.038, 0.013, 0.051), 0.002)
    for i in range(6):
        inlay("seam", (s * (0.471 + i * 0.009), 1.197, 4.3273), 0.004, 0.012, -1)
    for x in (0.247, 0.69):
        for y in (1.209, 1.424, 1.466, 1.693):
            inlay(
                "edge", (s * x, y, 4.3766 if y > 1.45 else 4.378 if y > 1.3 else 4.343), 0.008, 0.008, -1
            )
    for x in (0.31, 0.47, 0.63):
        box("seam", (s * x, 1.819, 4.613), (0.011, 0.018, 0.048))
    for i in range(5):
        inlay("alloy", (s * (0.345 + i * 0.061), 1.703, 4.3765), 0.006, 0.006, -1)
    # Parallel umbilicals terminate inside chequered ferrules.
    for j in range(3):
        pipe(
            "black",
            [
                (s * 0.834, 0.753, 4.54),
                (s * 0.663, 0.544, 4.506 + j * 0.019),
                (s * 0.463, 0.278, 4.5 + j * 0.019),
                (s * 0.463, 0.077, 4.5 + j * 0.019),
            ],
            0.009,
            6,
        )
    box("seam", (s * 0.463, 0.186, 4.545), (0.078, 0.222, 0.031))
    box("edge", (s * 0.463, 0.136, 4.524), (0.062, 0.031, 0.083))
    box("edge", (s * 0.463, 0.041, 4.524), (0.083, 0.082, 0.103))
    box("alloy", (s * 0.837, 0.756, 4.559), (0.057, 0.059, 0.089))
    box("panel_map", (s * 0.749, 1.313, 4.744), (0.264, 0.697, 0.191), 0.012)
    # The plenum beside the displays: a painted cover with seven slots, each
    # over a folded sill, between two captive fasteners.
    box("panel_map", (s * 0.766, 1.313, 4.635), (0.14, 0.591, 0.054), 0.006)
    for i in range(7):
        y = 1.163 + i * 0.05
        face_plate("black", (s * 0.766, y, 4.6075), (0.098, 0.019, 0.003), (0, 0, -1))
        face_plate("edge", (s * 0.766, y - 0.0125, 4.607), (0.098, 0.006, 0.004), (0, 0, -1))
    for y in (1.06, 1.566):
        face_plate("alloy", (s * 0.766, y, 4.607), (0.014, 0.014, 0.004), (0, 0, -1))
    # Hexagonal lens recess and socket in the bay beside the ladder.
    for j in range(3):
        for k in range(5):
            pos = (s * 2.386, 1.266 + j * 0.097 + 0.048 * (k % 2), 1.287 + k * 0.084)
            add("black", boss(0.053, 0.031, pos, "x", 6, 0))
            # Flat hex lens seated on the opaque socket.
            lens = bmesh.new()
            ring = []
            for i in range(6):
                a = -s * i * pi / 3
                ring.append(lens.verts.new((pos[0] - 0.0165 * s,
                                            pos[1] + 0.023 * cos(a), pos[2] + 0.023 * sin(a))))
            lens.faces.new(ring)
            add("lamp_ice", lens)
# The circular instrument projects through clear air toward the forward camera in 31.
node = "screen_projection"
model.node(node)
# The three focal distances travel and switch as a unit in the game.
projection = {
    "screen_projection": (1.392, 3.31, 1.071, 0.544),
    "scale": (1.386, 3.245, 1.11, 0.571),
    "flags": (1.407, 3.385, 1.011, 0.517),
}
for label, (centre, z, w, h) in projection.items():
    face = bmesh.new()
    face.faces.new(
        [
            face.verts.new((u * w / 2, centre + v * h / 2, z))
            for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))
        ]
    )
    add("screen_holo", face)
# Lower hand-control sill on the projected field. All attached to the projection switch.
for material, height, thickness, span, z in (
    ("shell", 1.038, 0.13, 0.214, 3.089),
    ("edge", 1.103, 0.009, 0.212, 3.088),
    ("lamp_ice", 1.108, 0.003, 0.179, 3.089),
):
    box(material, (0.095, height, z), (span, thickness, 0.018), 0, 3, "z")
for j in range(4):
    box("edge", (0.018 + j * 0.05, 1.035, 3.104), (0.005, 0.105, 0.016), 0, -17, "z")
glass[node] = (0, *projection[node], 0, 180)
node = "cockpit"


# Original vector flight instruments. The raster is generated in memory, never
# sampled from the reference. Six large cells carry the HUD and wall. Keys and floating panels use 512 px.
def avionics():
    atlas = np.zeros((2560, 4096, 4), "f")
    atlas[:, :, 3] = 1
    tiles = {}
    for i, key in enumerate(
        [
            "screen_1",
            "screen_2",
            "screen_3",
            "screen_4",
            "screen_5",
            "screen_projection",
        ]
    ):
        tiles[key] = (1024 * (i % 4), 1024 * (i // 4), 1024)
    for i, key in enumerate([k for k in glass if k not in tiles] + ["scale", "flags"]):
        tiles[key] = (2048 + 512 * (i % 4), 1024 + 512 * (i // 4), 512)
    grids = {n: np.mgrid[0:n, 0:n].astype("f") / n for n in (512, 1024)}
    rng = np.random.default_rng(231)
    ice = (0.682, 0.859, 1)
    pale = (0.65, 0.68, 1)
    blue = (0.038, 0.42, 0.73)
    dim = (0.03, 0.102, 0.19)
    mint = (0.03, 0.94, 0.66)
    for name, (a, b, size) in tiles.items():
        y, x = grids[size]
        img = atlas[b : b + size, a : a + size, :3]
        assert img.shape == (size, size, 3), (name, img.shape)
        img[:] = (0.001, 0.006, 0.019)

        def rect(u, v, w, h, col):
            img[
                max(0, int(v * size)) : max(0, int((v + h) * size)),
                max(0, int(u * size)) : max(0, int((u + w) * size)),
            ] = col

        def line(u, v, p, q, col, width=0.002):
            n = int(max(abs(p - u), abs(q - v)) * size) + 1
            for t in np.linspace(0, 1, n):
                rect(
                    u + t * (p - u) - width,
                    v + t * (q - v) - width,
                    2 * width,
                    2 * width,
                    col,
                )

        def ring(u, v, rx, ry, col, width=0.009):
            d = np.hypot((x - u) / rx, (y - v) / ry)
            img[abs(d - 1) < width] = col

        def readout(u, v, w, h, cols, rows):
            for r in range(rows):
                for c in range(cols):
                    rect(
                        u + c * w / cols,
                        v + r * h / rows,
                        0.8 * w / cols,
                        0.57 * h / rows,
                        np.array(ice) * rng.uniform(0.06, 0.77),
                    )

        def caption(label, u, v, scale, colour):
            letters = {
                "A": "25755",
                "B": "65656",
                "C": "34443",
                "D": "65556",
                "E": "74647",
                "F": "74644",
                "G": "34553",
                "H": "55755",
                "I": "72227",
                "J": "11152",
                "K": "55655",
                "L": "44447",
                "M": "57755",
                "N": "57775",
                "O": "25552",
                "P": "65644",
                "Q": "25573",
                "R": "65655",
                "S": "34216",
                "T": "72222",
                "U": "55557",
                "V": "55552",
                "W": "55775",
                "X": "55255",
                "Y": "55222",
                "Z": "71247",
                " ": "00000",
            }
            for j, ch in enumerate(label):
                for r, bits in enumerate(letters[ch]):
                    for c in range(3):
                        if int(bits) & (4 >> c):
                            rect(
                                u + (4 * j + c) * scale,
                                v + (4 - r) * scale,
                                scale,
                                scale,
                                colour,
                            )

        if name.startswith("screen_arm"):
            ring(0.5, 0.49, 0.319, 0.327, mint, 0.041)
            ring(0.5, 0.49, 0.249, 0.251, blue, 0.029)
            for j in range(3):
                k = 0.36 + j * 0.09
                line(k, 0.39, k + 0.086, 0.58, mint, 0.021)
                rect(0.386 + j * 0.097, 0.057, 0.056, 0.062, mint)
            readout(0.046, 0.816, 0.23, 0.128, 4, 4)
            continue
        if name == "screen_aft":
            img[:] = (0.041, 0.199, 0.324)
            for r in range(15):
                for c in range(7):
                    rect(
                        0.04 + c * 0.123,
                        0.08 + r * 0.056,
                        0.087,
                        0.006,
                        (0.035, 0.236, 0.358),
                    )
            for j in range(7):
                line(0.046, 0.31 + j * 0.033, 0.931, 0.319 + j * 0.033, (0.027, 0.169, 0.29), 0.003)
            for c in range(4):
                readout(0.054 + c * 0.231, 0.585, 0.189, 0.216, 6, 7)
            img[img[:, :, 0] > 0.1] *= 0.46
            for j in range(12):
                rect(0.052 + j * 0.076, 0.104, 0.046, 0.011, pale if j == 6 else dim)
            rect(0.241, 0.216, 0.29, 0.057, blue)
            caption("SYSTEM STATUS", 0.05, 0.895, 0.004, blue)
            continue
        if name in projection:
            img[:] = 0
            glow = (0.068, 0.44, 0.81)
            violet = (0.032, 0.09, 0.36)
            if name == "screen_projection":
                ring(0.508, 0.487, 0.163, 0.34, (0.029, 0.145, 0.393), 0.012)
                ring(0.508, 0.487, 0.16, 0.335, violet, 0.005)
                for s in (-1, 1):
                    for k in range(36):
                        t = (k - 18) * 0.026
                        rect(
                            0.508 + s * 0.122 * cos(t),
                            0.487 + 0.239 * sin(t),
                            0.002,
                            0.006,
                            blue,
                        )
                    line(0.508 + s * 0.085, 0.457, 0.508 + s * 0.111, 0.457, blue, 0.005)
                    rect(0.508 + s * 0.034, 0.443, 0.003, 0.029, ice)
                    for v in (0.252, 0.532, 0.676):
                        rect(0.508 + s * 0.051 - 0.036, v, 0.072, 0.004, glow)
                ring(0.508, 0.456, 0.036, 0.069, blue, 0.081)
                for tx, ty in ((0.495, 0.445), (0.52, 0.445), (0.508, 0.487)):
                    line(tx, ty, 0.506, 0.46, ice, 0.004)
                rect(0.426, 0.393, 0.164, 0.019, dim)
                readout(0.43, 0.396, 0.153, 0.014, 16, 1)
            elif name == "scale":
                for j in range(80):
                    t = pi * 2 * j / 80
                    major = j % 4 == 0
                    c = glow if major else violet
                    line(
                        0.508 + 0.17 * cos(t),
                        0.47 + 0.351 * sin(t),
                        0.508 + (0.178 if major else 0.173) * cos(t),
                        0.47 + (0.367 if major else 0.357) * sin(t),
                        c,
                        0.0036 if major else 0.0017,
                    )
                for s in (-1, 1):
                    for j in range(19):
                        rect(0.507 + s * 0.214, 0.224 + j * 0.027, 0.014, 0.005, dim)
                    rect(0.508 + s * 0.205, 0.208, 0.002, 0.48, glow)
                    rect(0.507 + s * 0.368, 0.105, 0.002, 0.797, violet)
                    for j in range(15):
                        rect(0.508 + s * 0.126 + j * 0.005, 0.398, 0.003, 0.008, blue)
                rect(0.064, 0.455, 0.852, 0.004, glow)
                rect(0.085, 0.475, 0.844, 0.002, dim)
                rect(0.508, 0.213, 0.001, 0.51, dim)
            else:
                for s in (-1, 1):
                    edge = 0.873 if s > 0 else 0.019
                    rect(edge, 0.111, 0.105, 0.736, (0.003, 0.021, 0.07))
                    for j in range(16):
                        u = edge + 0.016 + 0.004 * sin(j * 0.71)
                        v = 0.163 + j * 0.041
                        rect(u, v, 0.046, 0.019, dim)
                        readout(u + 0.052, v, 0.025, 0.027, 2, 2)
                        rect(u, v + 0.028, 0.075, 0.002, blue)
                    for v in (0.06, 0.87):
                        readout(edge, v, 0.093, 0.033, 4, 1)
                for j in range(25):
                    u = 0.082 + j * 0.034
                    rect(u, 0.036, 0.03, 0.027, dim)
                    rect(u + 0.003, 0.038, 0.021, 0.014, violet)
                    rect(u, 0.941, 0.022, 0.013, glow)
                for u in (0.411, 0.51):
                    rect(u, 0.674, 0.085, 0.013, glow)
                    rect(u, 0.53, 0.078, 0.009, violet)
                rect(0.389, 0.398, 0.237, 0.003, blue)
                rect(0.391, 0.218, 0.213, 0.006, dim)
            # Clear gaps between strokes. The separate planes can be seen edge-on.
            atlas[b : b + size, a : a + size, 3] = np.where(img.max(axis=2) > 0, 0.43, 0)
            continue

        def telemetry(u, v, w, h, rows, colour):
            for row in range(rows):
                for col in range(16):
                    if col in (6, 10) or rng.random() < 0.13:
                        continue
                    level = rng.uniform(0.27, 0.94)
                    rect(
                        u + col * w / 16,
                        v + row * h / rows,
                        0.048 * w,
                        0.45 * h / rows,
                        np.multiply(colour, level),
                    )

        def wire(u, v, scale):
            # Longitudinal stringers interpolated between successive hull stations.
            profile = [
                (-0.241, 0.076),
                (-0.224, 0.081),
                (-0.216, 0.067),
                (-0.186, 0.076),
                (-0.156, 0.095),
                (-0.101, 0.099),
                (-0.084, 0.081),
                (-0.033, 0.088),
                (-0.011, 0.127),
                (0.042, 0.131),
                (0.055, 0.092),
                (0.108, 0.092),
                (0.153, 0.064),
                (0.18, 0.032),
                (0.19, 0.012),
            ]
            for (h, r), (k, t) in zip(profile, profile[1:]):
                span = max(1, int((k - h) * size * scale))
                for height in np.linspace(h, k, span):
                    width = scale * (r + (height - h) * (t - r) / (k - h))
                    rect(
                        u - width,
                        v + height * scale,
                        2 * width,
                        0.0019,
                        (0.292, 0.49, 0.78),
                    )
                for j in range(27):
                    c = cos(j * pi / 26)
                    line(
                        u + scale * c * r,
                        v + h * scale,
                        u + scale * c * t,
                        v + k * scale,
                        ice if j % 4 else pale,
                        0.0024,
                    )
                rect(u - scale * r, v + h * scale, 2 * scale * r, 0.003, ice)
                if k - h > 0.035:
                    for f in (0.2, 0.4, 0.6, 0.8):
                        w = (r + (t - r) * f) * scale
                        rect(u - w, v + (h + (k - h) * f) * scale, 2 * w, 0.0015, blue)
            for sign in (-1, 1):
                for dx in (0.012, 0.066):
                    rect(
                        u + sign * dx * scale,
                        v - 0.28 * scale,
                        0.005,
                        0.084 * scale,
                        pale,
                    )
                rect(
                    u + sign * 0.076 * scale,
                    v + 0.145 * scale,
                    0.004,
                    0.094 * scale,
                    blue,
                )
                line(
                    u + sign * 0.103 * scale,
                    v - 0.04 * scale,
                    u + sign * 0.126 * scale,
                    v + 0.05 * scale,
                    ice,
                    0.003,
                )
            rect(u - 0.003, v - 0.25 * scale, 0.006, 0.515 * scale, ice)

        if name == "screen_3":
            img[::10, ::20] = dim
            img[1::10, ::20] = dim
            ring(0.50, 0.642, 0.449, 0.25, (0.162, 0.288, 0.472), 0.011)
            ring(0.50, 0.646, 0.473, 0.045, pale, 0.034)
            ring(0.50, 0.646, 0.464, 0.044, ice, 0.019)
            for level in (0.503, 0.899):
                rect(0.16, level, 0.68, 0.004, pale)
                rect(0.27, level + 0.005, 0.46, 0.003, ice)
            wire(0.50, 0.71, 1.025)
            rect(0.496, 0.343, 0.007, 0.64, pale)
            for dx in (-0.015, 0.015):
                line(0.5, 0.332, 0.5 + dx, 0.343, pale, 0.003)
            for u in (0.022, 0.921):
                readout(u, 0.888, 0.068, 0.062, 1, 4)
            caption("THRUSTER READINESS", 0.02, 0.384, 0.004, ice)
            caption("THRUSTER OVERVIEW", 0.689, 0.384, 0.004, ice)
            for u in (0.008, 0.19, 0.396, 0.616, 0.978):
                rect(u, 0.014, 0.003, 0.356 if u < 0.38 or u > 0.6 else 0.277, ice)
            for u in (0.016, 0.205):
                rect(u, 0.368, 0.18, 0.005, pale)
                for j in range(16):
                    v = 0.35 - 0.018 * j
                    caption("THR", u, v, 0.0028, ice)
                    telemetry(u + 0.04, v, 0.083, 0.015, 1, ice)
                    rect(u + 0.134, v, 0.023, 0.008, ice if j % 5 else blue)
                rect(u + 0.026, 0.017, 0.105, 0.018, (0.89, 0.83, 0.63))
                caption("RESULT", u + 0.015, 0.04, 0.003, ice)
            rect(0.396, 0.282, 0.202, 0.013, pale)
            telemetry(0.405, 0.019, 0.184, 0.257, 28, ice)
            rect(0.609, 0.368, 0.369, 0.004, ice)
            wire(0.798, 0.184, 0.645)
        elif name in ("screen_1", "screen_4", "screen_5"):
            # Each feed has its own valley floor, branching scarp and shadow mask.
            lower = name == "screen_5"
            for j in range(2 if lower else 3):
                width = 0.45 if lower else 0.30
                u = 0.05 + j * width
                v, h = (0.04, 0.64) if lower else (0.47, 0.39)
                patch = img[
                    int(v * size) : int((v + h) * size),
                    int(u * size) : int((u + width) * size),
                ]
                rows, cols = patch.shape[:2]
                by, bx = np.mgrid[:rows, :cols].astype("f")
                by /= rows
                bx /= cols

                # Warp each survey separately. Slopes facing the low sun
                # pick up snow highlights along the escarpment.
                def noise(x, y, frequency):
                    grid = rng.standard_normal((frequency + 4, frequency + 4)).astype("f")
                    u, v = x * frequency, y * frequency
                    ix, iy = np.floor(u).astype(int), np.floor(v).astype(int)
                    u, v = u - ix, v - iy
                    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
                    ix, iy = ix % frequency, iy % frequency
                    return (1 - v) * ((1 - u) * grid[iy, ix] + u * grid[iy, ix + 1]) + v * (
                        (1 - u) * grid[iy + 1, ix] + u * grid[iy + 1, ix + 1]
                    )

                warp = noise(bx, by, 4)
                land = bx + 0.19 * by + warp * 0.067
                rise = by - 0.54 * bx + noise(bx, by, 6) * 0.036
                field = sum(noise(land, rise, f) * (3 / f) ** 0.75 for f in (3, 7, 15, 31, 64, 133, 271))
                grain = field * 0.094
                route = by - 0.83 * bx - grain
                night = np.array((0.023, 0.052, 0.092))
                if lower:
                    lit = (route > -0.22) | (route < -0.39)
                    shade, tint = (0.02, 0.19, 0.29), (0.41, 0.69, 0.81)
                    if j:
                        lit = (route > 0.42) | (route < -0.49)
                        shade, tint = night, (0.43, 0.32, 0.33)
                elif name == "screen_1":
                    lit = (
                        (route > 0.25) | (route < -0.06),
                        ((route > -0.12) | (by > 0.73 + grain))
                        & (abs(bx - 0.64 + grain * 0.39) > 0.11 - abs(by - 0.42) * 0.21),
                        (bx > 0.51 + grain - 0.17 * by) | (bx < 0.08 + grain),
                    )[j]
                    shade = (0.009, 0.019, 0.036)
                    tint = ((0.41, 0.49, 0.59), (0.37, 0.28, 0.23), (0.17, 0.3, 0.25))[j]
                else:
                    lit = (
                        ((bx + grain < 0.65) & (bx + grain > 0.22))
                        if j == 0
                        else abs(route - 0.07) > 0.113
                    )
                    tint = ((0.028, 0.168, 0.204), (0.19, 0.41, 0.49), (0.07, 0.12, 0.17))[j]
                    shade = (0.02, 0.077, 0.119) if j == 1 else night
                slope, cross = np.gradient(abs(field + 0.42))
                sun = np.clip(0.602 + 0.23 * field + 2.4 * slope - 1.5 * cross, 0.09, 1.2)
                snow = np.clip((field - 0.56) * 1.55, 0, 1)[..., None]
                albedo = tint * (1 - snow) + snow * np.array((0.42, 0.54, 0.61))
                patch[:] = np.where(lit[..., None], sun[..., None] * albedo, shade)
                if j == 2 and name == "screen_4":
                    # Shadow side of the hull against the star field.
                    patch[:] = night
                    stars = rng.random(bx.shape) < 0.0022
                    patch[stars] = pale
                    for dy, dx in ((1, 0), (0, 1), (-1, 0), (0, -1)):
                        patch[np.roll(stars, (dy, dx), (0, 1))] = blue
                    hull = by < 0.14 + 0.54 * bx
                    patch[hull] = (0.143, 0.212, 0.32)
                    for k in range(6):
                        edge = by - 0.54 * bx - 0.14 + k * 0.093
                        patch[(abs(edge) < 0.012) & hull] = dim if k else blue
                        patch[(abs(bx + 0.44 * by - k * 0.238) < 0.008) & hull] = night
                # Fine reticle, corner brackets and lens telemetry.
                for hsign in (-1, 1):
                    corner = u + width * (0.5 + 0.464 * hsign)
                    rect(corner, v + 0.026, 0.002, 0.046, blue)
                    rect(corner - (0.019 if hsign > 0 else 0), v + 0.026, 0.02, 0.004, blue)
                # Small blown-out limb over the lower contact's horizon.
                if lower and j:
                    patch[(bx < 0.18 + grain) & (by > 0.61)] = (0.27, 0.30, 0.34)
                if name == "screen_4" and j == 1:
                    patch[:] = patch * 0.8 + (0.024, 0.085, 0.13)
                # The upper port tiles have a scalloped edge in deep shadow.
                if name == "screen_1" and j == 2:
                    patch[bx < 0.48 + grain - 0.21 * by] = (0.011, 0.023, 0.052)
                if lower and not j:
                    patch[route < -0.39] *= 1.12
                if name == "screen_4" and j == 2:
                    # Hull in deep blue shade beneath the attitude ladder.
                    patch[:] = 0.56 * patch + (0.096, 0.137, 0.18)
                patch[::6] *= 0.94
                rect(u, v, 0.002, h, dim)
                rect(u + 0.009, v + h - 0.015, 0.032, 0.004, ice)
                if j == 2 and name == "screen_4":
                    for k in range(4):
                        rect(
                            0.695 + k * 0.019,
                            0.504 + k * 0.021,
                            0.155 - k * 0.035,
                            0.003,
                            dim,
                        )
                rect(u + width - 0.058, v + h - 0.028, 0.034, 0.006, ice)
            if lower:
                caption("EXTERNAL CONTACT", 0.05, 0.797, 0.004, ice)
                telemetry(0.05, 0.711, 0.15, 0.077, 3, pale)
                for u in (0.255, 0.54, 0.81):
                    rect(u, 0.71, 0.002, 0.178, dim)
                    for j in range(3):
                        rect(u + 0.024 + j * 0.036, 0.763, 0.027, 0.055, ice)
                        rect(u + 0.027 + j * 0.036, 0.77, 0.021, 0.042, dim)
                for r in (0.015, 0.032):
                    ring(0.39, 0.802, r, r * 2.45, blue, 0.068)
                line(0.36, 0.829, 0.397, 0.8, pale, 0.005)
                telemetry(0.85, 0.71, 0.111, 0.147, 5, ice)
            else:
                for v in (0.347, 0.461):
                    rect(0.05, v, 0.90, 0.014, ice)
                for u in (0.05, 0.943):
                    rect(u, 0.349, 0.006, 0.115, ice)
                for k in range(20):
                    u = 0.055 + 0.044 * k
                    rect(u, 0.399, 0.044, 0.018, blue)
                    rect(u, 0.386, 0.008, 0.022, ice if k % 3 else pale)
                rect(0.254, 0.271, 0.49, 0.052, (0.1, 0.36, 0.49))
                rect(0.415, 0.271, 0.122, 0.052, ice)
                telemetry(0.043, 0.071, 0.18, 0.193, 9, ice)
                telemetry(0.864, 0.067, 0.08, 0.17, 6, ice)
                rect(0.249, 0.127, 0.304, 0.005, blue)
                for j in range(8):
                    rect(0.245 + j * 0.042, 0.117, 0.009, 0.025, ice)
                for u in (0.807, 0.838):
                    for k in range(12):
                        rect(
                            u + k * 0.001,
                            0.066 + k * 0.005,
                            0.025 - 0.002 * k,
                            0.005,
                            pale if u > 0.82 else blue,
                        )
        elif name == "screen_2":
            # Three landing clearance lobes bounded by the two diagonal approach rays.
            angle = np.arctan2(y - 0.57, 2.41 * (x - 0.355))
            radius = np.hypot(2.41 * (x - 0.355), y - 0.57)
            fan = np.maximum(0, np.sin(3 * angle - 0.29)) * np.clip(1.22 - radius * 1.7, 0, 1)
            img[(x < 0.62) & (y > 0.146) & (y < 0.89)] += (fan[..., None] * [0.83, 0.66, 1.38])[
                (x < 0.62) & (y > 0.146) & (y < 0.89)
            ]
            for v in (0.228, 0.57, 0.912):
                line(0.032, v, 0.618, 1.14 - v, pale, 0.003)
            ring(0.355, 0.57, 0.205, 0.429, blue, 0.006)
            ring(0.355, 0.57, 0.009, 0.022, ice, 0.56)
            rect(0.031, 0.146, 0.59, 0.011, ice)
            for j in range(9):
                d = np.hypot(x - 0.809 + 0.016 * np.sin(18 * y), 0.42 * (y - 0.52))
                contours = (
                    abs(
                        d - 0.017 * j - 0.006 * np.sin(42 * x + y * 19) - 0.004 * np.sin(y * 41 + x * 30)
                    )
                    < 0.0031
                )
                img[contours & (x > 0.64) & (x < 0.954) & (y > 0.15) & (y < 0.896)] = (
                    0.37,
                    0.53,
                    0.694,
                )
            for u in (0.715, 0.892):
                rect(u, 0.178, 0.003, 0.716, pale)
            for v in (0.305, 0.736):
                rect(0.645, v, 0.313, 0.005, pale)
            for u, span in ((0.033, 0.268), (0.641, 0.31)):
                rect(u, 0.146, span, 0.052, ice)
                readout(u, 0.044, span, 0.081, 4, 1)
            readout(0.347, 0.049, 0.283, 0.087, 10, 2)
        elif name.startswith("screen_trim"):
            readout(0.043, 0.073, 0.125, 0.85, 2, 6)
            if name.endswith("1"):
                for j in range(14):
                    u = 0.218 + 0.051 * j
                    v = 0.255 + 0.133 * abs(j - 6.5) / 6.5
                    for row in range(4):
                        rect(
                            u,
                            v + 0.115 * row,
                            0.041,
                            0.072,
                            ice if row == 3 or j in (0, 13) else (0.106, 0.301, 0.426),
                        )
                    rect(u, v - 0.052, 0.045, 0.041, blue)
                rect(0.43, 0.109, 0.193, 0.055, dim)
            else:
                for row in range(3):
                    u = 0.284 + row * 0.062
                    rect(u, 0.35 + row * 0.142, 0.55, 0.009, mint)
                    for j in range(5):
                        rect(u + j * 0.102, 0.32 + row * 0.142, 0.042, 0.072, ice)
                rect(0.216, 0.63, 0.115, 0.116, mint)
                rect(0.337, 0.16, 0.176, 0.077, ice)
        else:
            img[:] *= 0.28
            for u in (0.012, 0.982):
                line(u, 0.013, u, 0.98, ice, 0.004)
            for v in (0.019, 0.981):
                line(0.012, v, 0.982, v, ice, 0.004)
            if name == "screen_touch":
                # Hand target with short range brackets and a dotted flight vector.
                for j in range(16):
                    point = 0.31 + j * 0.021
                    rect(point, 0.341 + j * 0.016, 0.008, 0.013, ice)
                for s in (-1, 1):
                    line(0.5 + 0.45 * s, 0.228, 0.5 + 0.215 * s, 0.112, blue, 0.004)
                    line(0.5 + 0.45 * s, 0.228, 0.5 + 0.47 * s, 0.586, blue, 0.004)
                    line(0.5 + 0.47 * s, 0.586, 0.5 + 0.322 * s, 0.833, blue, 0.004)
                    for j in range(4):
                        line(
                            0.5 + 0.36 * s + 0.008 * j,
                            0.302,
                            0.5 + 0.382 * s + 0.008 * j,
                            0.622,
                            blue if j else (0.75, 0.02, 0.08),
                            0.002,
                        )
                    rect(0.5 + 0.069 * s, 0.134, 0.014, 0.022, mint)
                # Oblique exterior contact with a pair of flexible links and a visor.
                for u, v, r in (
                    (0.6, 0.565, 0.065),
                    (0.535, 0.512, 0.06),
                    (0.46, 0.486, 0.039),
                    (0.38, 0.4, 0.017),
                ):
                    d = np.hypot(x - u, 0.54 * (y - v))
                    img[d < r] = (0.002, 0.021, 0.03)
                    img[(d < r) & (d > 0.87 * r) & (y > v - 0.024)] = dim
                    img[(d < r) & (d > 0.79 * r) & (x > u) & (y > v)] = ice
                for j in range(3):
                    line(0.376, 0.415 + j * 0.067, 0.533, 0.536 + j * 0.028, dim, 0.008)
                    line(0.503, 0.533 + j * 0.035, 0.557, 0.56 + j * 0.039, ice, 0.004)
                for j in range(9):
                    rect(
                        0.51 + j * 0.012,
                        0.48 + 0.071 * sin(0.84 * j),
                        0.009,
                        0.019,
                        blue if j % 3 else mint,
                    )
                # Cold reflected light on the pressure shell and the tow boom.
                body = np.hypot((x - 0.544) * 0.63, (y - 0.54) * 0.41)
                inside = body < 0.054
                img[inside] += (1.0 - body[inside, None] / 0.054) * np.array([0.03, 0.24, 0.22])
                for j in range(7):
                    line(0.412, 0.419 + j * 0.022, 0.545, 0.49 + j * 0.026, dim, 0.006)
                ring(0.601, 0.564, 0.036, 0.064, dim, 0.14)
                for j in range(9):
                    line(
                        0.38 + j * 0.038,
                        0.39 + j * 0.025,
                        0.405 + j * 0.038,
                        0.4 + j * 0.025,
                        ice,
                        0.004,
                    )
                rect(0.55, 0.14, 0.018, 0.027, mint)
            else:
                # Split diagnostic pages with a luminous status tab and channel labels.
                if name == "screen_wing_1":
                    for j in range(11):
                        rect(0.11, 0.18 + j * 0.061, 0.46, 0.014, dim)
                        rect(0.66, 0.18 + j * 0.061, 0.15, 0.012, ice if j % 3 else mint)
                    rect(0.056, 0.131, 0.86, 0.045, (0.76, 0.025, 0.183))
                rect(0.02, 0.492, 0.96, 0.025, dim)
                rect(0.04, 0.505, 0.91, 0.005, pale)
                rect(0.075, 0.43, 0.185, 0.023, mint)
                rect(0.074, 0.16, 0.238, 0.018, (0.92, 0.035, 0.21))
                rect(0.074, 0.26, 0.175, 0.023, ice)
                readout(0.061, 0.05, 0.31, 0.853, 4, 22)
                for j in range(6 if name == "screen_wing_2" else 0):
                    ring(
                        0.716,
                        0.637,
                        0.08 + j * 0.03,
                        0.199,
                        mint if j < 3 else pale,
                        0.031,
                    )
                readout(0.47, 0.077, 0.46, 0.23, 3, 6)
        line(0.04, 0.924, 0.21, 0.924, ice, 0.005)
        if name == "screen_3":
            caption("ATTITUDE", 0.044, 0.933, 0.004, ice)

        elif name.startswith("screen_trim"):
            readout(0.044, 0.948, 0.14, 0.023, 10, 1)
        else:
            caption(
                {
                    "screen_2": "LANDING",
                    "screen_touch": "EXTERNAL TARGET",
                    "screen_wing_1": "RANGE",
                    "screen_wing_2": "AUX",
                }.get(name, "EXT HULL CAM"),
                0.043,
                0.945,
                0.004,
                pale,
            )
        if name in ("screen_1", "screen_4"):
            for u in (0.28, 0.44, 0.61):
                rect(u, 0.253, 0.097, 0.029, ice)
            for u in (0.051, 0.447, 0.839):
                rect(u, 0.385, 0.106, 0.007, ice)
            rect(0.049, 0.261, 0.173, 0.006, ice)
            rect(0.849, 0.153, 0.089, 0.026, ice)
            rect(0.861, 0.07, 0.072, 0.023, blue)
        if name in ("screen_1", "screen_4"):
            # Feed timecode, gate subdivisions and pip train.
            for k in range(11):
                rect(0.039 + k * 0.012, 0.16, 0.008, 0.008, ice)
                rect(0.297 + k * 0.033, 0.125, 0.01, 0.014, ice)
            for k in range(3):
                for j in range(5):
                    rect(0.06 + k * 0.299, 0.503 + j * 0.018, 0.018 + j * 0.009, 0.005, blue)
        if name == "screen_3":
            for j in range(16):
                for u in (0.02, 0.209):
                    rect(u, 0.354 - j * 0.018, 0.14, 0.0026, pale)
            for u in (0.03, 0.92):
                for j in range(5):
                    rect(u, 0.871 + j * 0.009, 0.052, 0.006, pale)
        if name == "screen_2":
            for j in range(22):
                rect(0.045 + j * 0.026, 0.819, 0.018, 0.004, pale)
            for j in range(3):
                rect(0.664 + j * 0.114, 0.515, 0.042, 0.006, mint)
            line(0.043, 0.57, 0.615, 0.57, pale, 0.0025)
        img[::4] *= 0.88
        if name in ("screen_1", "screen_2", "screen_3", "screen_4", "screen_5"):
            img[:] = img * 0.94 + np.array([0.009, 0.025, 0.045])
    # Flight inks specified as RGB fractions. Store the linear intensities at the shader input.
    im = bpy.data.images.new("Flight instruments", 4096, 2560, alpha=True)
    # Generated pixels are linear. Compensate the luminous glass gain in the
    # feed tiles so that shadow midtones survive the PNG and sRGB round trip.
    for key in ("screen_1", "screen_2", "screen_4", "screen_5"):
        a, b, size = tiles[key]
        cell = atlas[b : b + size, a : a + size, :3]
        cell[:] = np.clip(cell, 0, 1) ** 0.66
        if key in ("screen_1", "screen_4", "screen_5"):
            low, high = (0.04, 0.68) if key == "screen_5" else (0.47, 0.86)
            feeds = cell[int(size * low) : int(size * high), int(size * 0.05) : int(size * 0.95)]
            feeds[:] = feeds**0.86 * (1.4 if key == "screen_5" else 1.49)
    # Optical density film only over the landing bank. The other views
    # share this atlas, so keep the trim, arm, rear and HUD cells separate.
    for key in ("screen_1","screen_2","screen_3","screen_4","screen_5"):
        a, b, size = tiles[key]
        atlas[b:b+size, a:a+size, :3] *= .84
    im.pixels.foreach_set(atlas.ravel())
    # Save a contact sheet separately so the packed, transparent image stays lossless.
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 96
    im.save_render(str(HERE / "cockpit-instruments.jpg"), scene=scene)
    scene.render.image_settings.file_format = "PNG"
    im.pack()
    tree = model.mats["screen_glass"].node_tree
    tex = tree.nodes.new("ShaderNodeTexImage")
    tex.image = im
    bs = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    tree.links.new(tex.outputs[0], bs.inputs["Emission Color"])
    bs.inputs["Emission Strength"].default_value = 1.59
    bs.inputs["Specular IOR Level"].default_value = 0.06
    keys = model.mats["screen_keys"].node_tree
    key_tex = keys.nodes.new("ShaderNodeTexImage")
    key_tex.image = im
    key_shader = next(n for n in keys.nodes if n.type == "BSDF_PRINCIPLED")
    keys.links.new(key_tex.outputs[0], key_shader.inputs["Emission Color"])
    tree = model.mats["screen_holo"].node_tree
    tex = tree.nodes.new("ShaderNodeTexImage")
    tex.image = im
    bs = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    tree.links.new(tex.outputs[0], bs.inputs["Emission Color"])
    bs.inputs["Emission Strength"].default_value = 0.93
    tree.links.new(tex.outputs["Alpha"], bs.inputs["Alpha"])
    model.mats["screen_holo"].surface_render_method = "BLENDED"
    for name, (x, y, z, w, h, p, t) in glass.items():
        left, bottom, size = tiles[name]
        me = model.made[name].data
        undo = Matrix.Rotation(-radians(p), 3, "X") @ Matrix.Rotation(-radians(t), 3, "Y")
        for loop in me.loops:
            v = undo @ (
                Vector(me.vertices[loop.vertex_index].co).xzy * Vector((1, 1, -1)) - Vector((x, y, z))
            )
            if name == "screen_projection":
                if abs(v.z) > 0.12:
                    # Only the three holographic planes consume atlas coordinates.
                    continue
                layer = min(projection, key=lambda key: abs(projection[key][1] - z + v.z))
                centre, _, w, h = projection[layer]
                left, bottom, size = tiles[layer]
                v.y += y - centre
            me.uv_layers.active.data[loop.index].uv = (
                (left + size * (0.5 - 0.99 * v.x / w)) / 4096,
                (bottom + size * (0.5 + 0.99 * v.y / h)) / 2560,
            )


def remove_backing(name):
    # A flange buried inside a second solid on the same moving part needs
    # no backing. Probe outward to keep flush fronts and preserve UVs.
    parts = model.nodes[name]["pieces"]
    blocks = [stock[o] for o in parts if o in stock]
    tilted = [(obj, *rotated_stock[obj]) for obj in parts if obj in rotated_stock]
    # Include folded returns and bevels. Use only convex, closed volumes.
    # A face inside all their supporting planes is completely enclosed.
    hulls = []
    for obj in parts:
        mesh = obj.data
        if len(mesh.polygons) <= 6 or len(mesh.polygons) > 64:
            continue
        if sum(len(p.vertices) for p in mesh.polygons) != len(mesh.edges) * 2:
            continue
        pts = np.asarray([tuple(v.co) for v in mesh.vertices])
        normals = np.asarray([tuple(p.normal) for p in mesh.polygons])
        origins = pts[[p.vertices[0] for p in mesh.polygons]]
        planes = (origins * normals).sum(1)
        if np.all(pts @ normals.T <= planes + 1e-6):
            hulls.append((obj, pts.min(0), pts.max(0), normals.T, planes))
    if not blocks:
        return
    if hulls:
        lower, upper = map(np.array, zip(*[(a,b) for _,a,b,_,_ in hulls]))
    c, r = np.asarray(blocks).transpose(1, 0, 2)
    for obj in parts:
        mesh = obj.data
        points = np.array([tuple(v.co) for v in mesh.vertices])
        lo, hi = points.min(0), points.max(0)
        near = np.all((c + r >= lo - 1e-6) & (c - r <= hi + 1e-6), axis=1)
        if obj in stock:
            near &= np.any(c != stock[obj][0], axis=1)
        local = [(centre, half, rotation) for other, centre, half, rotation in tilted
                 if obj != other and np.all(centre + abs(rotation) @ half >= lo)
                 and np.all(centre - abs(rotation) @ half <= hi)]
        solids = []
        if hulls:
            ids = np.where(np.all((upper > lo) & (lower < hi), axis=1))[0]
            solids = [(hulls[i][3], hulls[i][4]) for i in ids if hulls[i][0] != obj]
        if not near.any() and not local and not solids:
            continue
        left, right = c[near] - r[near] - 1e-6, c[near] + r[near] + 1e-6
        buried = []
        for face in mesh.polygons:
            pts = points[list(face.vertices)] + np.array(face.normal) * 0.000005
            inside = np.any(np.all((pts.min(0) >= left) & (pts.max(0) <= right), axis=1))
            if inside or any(np.all(abs((pts - centre) @ rot) <= half + 1e-6)
                             for centre, half, rot in local) or any(
                                 np.all(pts @ normals < planes - 1e-6) for normals, planes in solids):
                buried.append(face.index)
        if buried:
            part = bmesh.new()
            part.from_mesh(mesh)
            part.faces.ensure_lookup_table()
            bmesh.ops.delete(part, geom=[part.faces[i] for i in buried], context="FACES")
            part.to_mesh(mesh)
            part.free()


for name in ("cockpit", "ladder", "couch_pilot", "couch_second"):
    remove_backing(name)
total = model.finish()
# Lift the open faces around the ladder header and the pilot's overhead
# diffuser. Keep the contact shadows and exclude the upholstery and lenses.
room = model.made["cockpit"].data
shade = room.color_attributes["shade"].data
for poly in room.polygons:
    paint = room.materials[poly.material_index].name
    if paint not in ("panel_map", "shell", "seam", "edge", "alloy", "plate_map"):
        continue
    for corner in poly.loop_indices:
        x, depth, height = room.vertices[room.loops[corner].vertex_index].co
        forward = min(1, max(0, (-depth - 2.28) / 0.8))
        aft = min(1, max(0, (x - 0.78) * 2)) * min(1, max(0, (2.65 + depth) * 2))
        r, g, b, alpha = shade[corner].color
        fill = 0.62 * aft + 0.83 * forward
        if height > 2.34 and -depth < 1.9:
            fill = max(fill,.76)
        shade[corner].color = tuple(v + fill * (1 - v) for v in (r, g, b)) + (alpha,)

# The well receives cool spill from the edge strips. The ladder and
# outboard console pick up the two overhead banks. Bake this into the
# packed colour attribute so it survives changes to the game lights.
for part in ("cockpit", "ladder", "couch_second", "couch_pilot"):
    mesh = model.made[part].data
    shade = mesh.color_attributes["shade"].data
    for poly in mesh.polygons:
        paint = mesh.materials[poly.material_index].name
        if paint.startswith(("lamp", "screen")):
            continue
        for corner in poly.loop_indices:
            x, depth, height = mesh.vertices[mesh.loops[corner].vertex_index].co
            z = -depth
            well = min(1, max(0, (1.93 - z) * 1.6))
            side = min(1, max(0, (x - .55) * 2)) * min(1, max(0, 3.6 - z))
            port = min(1, max(0, (-x - .46) * 2)) * min(1, max(0, z - 2.1))
            zone = max(well * min(1, max(.22, 1.7 - height)), side, port, 1 if part.startswith("couch") else 0)
            r, g, b, a = shade[corner].color
            gain = 1 + 1.54 * zone + .72 * port + .68 * well * max(0, 1 - height)
            shade[corner].color = tuple(min(3.0, v * gain) for v in (r, g, b)) + (a,)
# An injection moulded prismatic insert. Map the same repeat of the
# dimpled film inside each gasket, regardless of mounting inclination.


def opal_film():
    n = 256
    y,x = (np.mgrid[:n,:n]+.5)/n
    rim = np.minimum.reduce((x,y,1-x,1-y))
    pits = np.hypot((x*24)%1-.5, (y*16)%1-.5)
    core = .38 + .43 * np.exp(-7 * pits * pits) + .055 * np.cos(32 * pi * y)
    v = core * np.clip((rim - .017) * 24, .028, 1)
    v[(rim > .016) & (rim < .022)] = .095
    rgba = np.dstack((v, v * .936, v * .823, np.ones_like(v))).astype(np.float32)
    im = bpy.data.images.new("cockpit-opal", width=n, height=n)
    # Keep the photometric tile linear. The instrument image has its own RGB path.
    im.colorspace_settings.name = "Non-Color"
    im.pixels.foreach_set(rgba.ravel())
    im.pack()
    tree = model.mats["lamp_opal"].node_tree
    shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    tex = tree.nodes.new("ShaderNodeTexImage")
    tex.image = im
    tree.links.new(tex.outputs[0], shader.inputs["Emission Color"])
    shader.inputs["Base Color"].default_value = (.032, .027, .02, 1)
    uv = room.uv_layers.active.data
    for poly in room.polygons:
        if room.materials[poly.material_index].name != "lamp_opal":
            continue
        corners = list(poly.loop_indices)
        pts = [room.vertices[room.loops[i].vertex_index].co for i in corners]
        u, v = pts[1] - pts[0], pts[-1] - pts[0]
        for i, p in zip(corners, pts):
            offset = p - pts[0]
            uv[i].uv = (offset.dot(u) / u.length_squared, offset.dot(v) / v.length_squared)


opal_film()
avionics()
print("TRIANGLES", sum(total.values()), total)
if not ARGS or "export" in ARGS:
    # Keep the colour stream in the unit interval. Transfer the common
    # multiplier to the paint so the packed glTF can carry the same lift.
    for obj in model.made.values():
        mesh = obj.data
        shade = mesh.color_attributes["shade"].data
        for poly in mesh.polygons:
            paint = mesh.materials[poly.material_index].name
            if paint.startswith(("screen", "lamp")):
                continue
            for i in poly.loop_indices:
                r, g, b, a = shade[i].color
                shade[i].color = (r / 3, g / 3, b / 3, a)
    for key, material in model.mats.items():
        if key.startswith(("screen", "lamp")) or key.endswith("_map"):
            continue
        tree = material.node_tree
        bs = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
        r, g, b, a = material.diffuse_color
        bs.inputs[0].default_value = (min(1,3*r), min(1,3*g), min(1,3*b), a)
    # The glTF exporter traverses a single colour multiply. Bind the second
    # multiply as the standard occlusion socket so readers get the same shade.
    for key in ("panel_map", "plate_map"):
        m = model.mats[key]
        tree = m.node_tree
        bs = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
        mix = bs.inputs["Base Color"].links[0].from_node
        tint = mix.inputs[1].links[0].from_node
        tint.inputs[1].default_value = tuple(3*v for v in m.diffuse_color[:3]) + (1,)
        tree.links.new(tint.outputs[0], bs.inputs["Base Color"])
        group = bpy.data.node_groups.get("glTF Material Output")
        if group is None:
            group = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
            group.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
        output = tree.nodes.new("ShaderNodeGroup")
        output.node_tree = group
        tree.links.new(mix.inputs[2].links[0].from_socket, output.inputs["Occlusion"])
    assert sum(total.values()) <= 45000
    model.write(str(HERE.parent / "cockpit.glb"))
