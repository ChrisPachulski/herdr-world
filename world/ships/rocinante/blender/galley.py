"""Rocinante mess, after frames 35-37. Blender background factory startup.
-- maps regenerates the tiles. -- <round> [final] [access] renders all three Eevee views and optional landing checks.
Without arguments, pack the game mesh. Local drawing axes right, up, toward entry.
"""

import math, os, sys
import bpy, bmesh
from mathutils import Vector, Matrix
import numpy as np
from math import sin, cos, radians, pi, tau

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, "..", "galley.glb"))
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(HERE, "../../..", "droids"))
import kit

args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
# blender → rocinante → ships → world → wt → lane root
R = os.path.abspath(os.path.join(HERE, *[".."] * 5, "renders", "galley")) + os.sep
os.makedirs(R, exist_ok=True)
CAM = {
    35: (-2.59, 1.68, 7.98, 5.73, -4.05, -0.24, 1494),
    36: (0.883, 1.236, 5.68, -3.449, -0.971, 0.02, 1521),
    37: (0.374, 1.1245, 6.022, 64.204, 13.309, 2.476, 1639),
}
L = 9.15
X = -1.15


def game(p):
    return (X - p[0], p[1], L - p[2])


def rgb(h):
    return tuple((int(h[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))


palette = dict(
    panel_map="42505b",
    plate_map="363f47",
    ink="090e14",
    joint="171d24",
    hull="252e37",
    frame="333e48",
    slate="53616b",
    alloy="87939a",
    silver="becacf",
    pearl="bcc8cc",
    porcelain="dbdede",
    red="92212e",
    wine="771027",
    blue="184585",
    rubber="10171e",
    leaf="235437",
    mossDark="0b201f",
    sprig="458362",
    mossDeep="1e4543",
    sage="52815a",
    sprout="89ac73",
    moss="123123",
    lampGarden="f3f9f6",
    lampIce="55caff",
    lampWhite="f5f7ff",
    lampFrost="89919b",
    lampBelt="bfc0c6",
    lampNiche="eef4ff",
    lampRack="a7b7c8",
    capEnamel="c4cdd0",
    splash="778999",
    displaySteel="4b6676",
    canEnamel="dce4e8",
    lampHerb="87cfff",
    lampWash="6298ad",
    lampStrip="d7e8ff",
    islandBlue="2f4e6a",
    lampTable="eef6f3",
    lampRim="bfccde",
    lampApron="3c6797",
    lampDot="e0faff",
    lampShelf="b6cadf",
    frost="8595a5",
    glacier="537e94",
    caution="deac42",
    screenCoffee1="66c2e0",
    screenCoffee2="65c3e1",
    screenCoffeeGlyph1="bcefff",
    screenCoffeeGlyph2="bceeff",
    ceramicGlaze="41545c",
    tinIvory="cad6d9",
    tinGraphite="384651",
    tinRed="a51732",
    clothWeave="465666",
    clothThread="82929b",
    foodEnamel="e1e8e7",
    ringHousing="34444e",
    screen="051824",
    screenAqua="44abae",
    screenPale="9ec7d1",
    screenGrid="103340",
    screenGold="ff9639",
    screenRed="912432",
    screenFeed="092034",
)


# Relief in metres, periodic derivatives and an AO bake on the neighbouring
# tiles. Card and image writer adapted from tardis/blender/hall/hall.py.
def shade(h, size, reach, out, samples=12):
    """The relief's own shade: its height as a mesh with eight copies round it, baked onto a card."""
    fine = max(1, h.shape[1] // 512)
    low = h[::fine, ::fine]
    rows, cols = low.shape
    x, y = np.meshgrid(np.arange(cols + 1) / cols * size[0], np.arange(rows + 1) / rows * size[1])
    z = np.pad(low, ((0, 1), (0, 1)), mode="wrap")
    verts = np.stack([x, y, z], -1).reshape(-1, 3).astype(np.float32)
    a = (np.arange(rows)[:, None] * (cols + 1) + np.arange(cols)[None]).ravel()
    faces = np.stack([a, a + 1, a + cols + 2, a + cols + 1], -1).astype(np.int32)
    mesh = bpy.data.meshes.new("relief")
    mesh.vertices.add(len(verts))
    mesh.vertices.foreach_set("co", verts.ravel())
    mesh.loops.add(faces.size)
    mesh.loops.foreach_set("vertex_index", faces.ravel())
    mesh.polygons.add(len(faces))
    mesh.polygons.foreach_set("loop_start", np.arange(len(faces), dtype=np.int32) * 4)
    mesh.update(calc_edges=True)
    mesh.materials.append(bpy.data.materials.new("relief"))
    made = []
    for i in (0, -1, 1):
        for j in (0, -1, 1):
            o = bpy.data.objects.new("relief", mesh)
            o.location = (i * size[0], j * size[1], 0)
            sc.collection.objects.link(o)
            made.append(o)
    card = bpy.data.meshes.new("card")
    top = float(h.max()) + 0.01
    card.from_pydata([(0, 0, top), (size[0], 0, top), (size[0], size[1], top), (0, size[1], top)], [], [(0, 1, 2, 3)])
    uv = card.uv_layers.new()
    for k, at in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
        uv.data[k].uv = at
    m = bpy.data.materials.new("card")
    m.use_nodes = True
    slot = m.node_tree.nodes.new("ShaderNodeTexImage")
    m.node_tree.nodes.active = slot
    card.materials.append(m)
    flat = bpy.data.objects.new("card", card)
    sc.collection.objects.link(flat)
    img = bpy.data.images.new("shade", out[0], out[1], float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    slot.image = img
    bpy.ops.object.select_all(action="DESELECT")
    made[0].select_set(True)
    flat.select_set(True)
    bpy.context.view_layer.objects.active = flat
    sc.cycles.samples = samples
    sc.world.light_settings.distance = reach
    bpy.ops.object.bake(
        type="AO",
        use_selected_to_active=True,
        cage_extrusion=0.0,
        max_ray_distance=0.5,
        margin=0,
        use_clear=True,
    )
    ao = np.array(img.pixels[:], np.float32).reshape(out[1], out[0], 4)[:, :, 0]
    for o in made + [flat]:
        bpy.data.objects.remove(o)
    return ao


def save(name, pixels, srgb=False, quality=90):
    if pixels.ndim == 2:
        pixels = np.repeat(pixels[..., None], 3, axis=2)
    p = np.clip(pixels, 0, 1).astype(np.float32)
    if srgb:
        p = np.where(p <= 0.0031308, p * 12.92, 1.055 * p ** (1 / 2.4) - 0.055)
    h, w = p.shape[:2]
    img = bpy.data.images.new(name, w, h)
    img.pixels[:] = np.concatenate([p, np.ones((h, w, 1), np.float32)], 2).ravel()
    img.filepath_raw = os.path.join(HERE, name + ".jpg")
    img.file_format = "JPEG"
    img.save(quality=quality)
    bpy.data.images.remove(img)
    print("WROTE", name, w, h, os.path.getsize(os.path.join(HERE, name + ".jpg")))


def grow_light():
    """Transmitted silhouettes of the second layer of vines on opal glass."""
    size = 1024
    rng = np.random.default_rng(361)
    canvas = np.ones((size,size,3),dtype=np.float32)*(.935,.978,.963)

    def blade(start, end, radius, colour, alpha):
        delta = end-start
        length = np.linalg.norm(delta)
        tangent = delta/max(.001,length)
        y0,x0 = np.maximum(0,np.floor(np.minimum(start,end)-radius-3)).astype(int)
        y1,x1 = np.minimum(size,np.ceil(np.maximum(start,end)+radius+3)).astype(int)
        if x1<=x0 or y1<=y0:
            return
        y,x = np.mgrid[y0:y1,x0:x1]
        v = (y-start[0])*tangent[0]+(x-start[1])*tangent[1]
        u = (y-start[0])*tangent[1]-(x-start[1])*tangent[0]
        f = np.clip(v/length,0,1)
        shape = np.sin(pi*f)**.7 * (1.35-.72*f)
        width = radius*shape
        cover = np.clip(width+.55-abs(u),0,1) * ((v>0)&(v<length))
        tint = (1+.23*np.sign(u)+.65*np.exp(-(u/1.05)**2))[...,None]*colour
        patch = canvas[y0:y1,x0:x1]
        patch += (tint-patch)*(cover*alpha)[...,None]

    for _ in range(268):
        a = rng.uniform(0,tau)
        drift = rng.uniform(-.36,.36)
        reach = rng.uniform(.26,.68)
        def point(t):
            angle = a+drift*t
            return size*.5+size*.5*(1-t*reach)*np.array([sin(angle),cos(angle)])
        shade = rng.uniform(.035,.34)
        color = np.array([.34,1,.47])*shade
        opacity = rng.uniform(.46,.97)
        for j in range(8):
            blade(point(j/8),point((j+1)/8),1.6,color,opacity)
            root = point((j+.9)/8)
            b = a+pi+(-1)**j*rng.uniform(.55,1.43)
            tip = root+rng.uniform(12,52)*np.array([sin(b),cos(b)])
            blade(root,tip,rng.uniform(3,9),color,opacity)
    save("galley-garden-color",canvas,True,95)


def tiles():
    global sc
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.world = bpy.data.worlds.new("tile world")
    N = 1024
    v, u = (np.mgrid[0:N, 0:N].astype(np.float32) + 0.5) / N
    rng = np.random.default_rng(953)

    def cloud(a, b):
        fy = np.fft.fftfreq(N)[:, None]
        fx = np.fft.rfftfreq(N)[None, :]
        mask = np.exp(-((fx * a) ** 2) - (fy * b) ** 2)
        tile = np.fft.irfft2(np.fft.rfft2(rng.normal(size=u.shape)) * mask, s=u.shape)
        return (tile / tile.std()).astype(np.float32)

    def bake(name, h, c):
        c = np.broadcast_to(c, (*h.shape, 3))
        ao = shade(h, (1, 1), 0.029, (N, N))
        dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * (N / 2)
        dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * (N / 2)
        n = np.stack([-dx, -dy, np.ones_like(h)], -1)
        n /= np.linalg.norm(n, axis=2, keepdims=True)
        save("galley-" + name + "-color", c * (0.47 + 0.53 * ao[..., None]), True, 93)
        save("galley-" + name + "-normal", n * 0.5 + 0.5, False, 96)

    # The opal trim shares a metre of brushed resin in both channels.
    # A two-scale haze follows the grain with a few fine polishing trails.
    if "resin" in args or "maps" in args:
        haze = cloud(99, 69)
        fleck = cloud(21, 14)
        drag = cloud(51, 3)
        scuff = np.maximum(0, cloud(5, 6) - 1.28)
        patina = 0.72 + 0.103 * haze + 0.055 * fleck + 0.019 * drag + 0.09 * scuff
        relief = 0.00013 * fleck + 0.00003 * drag - 0.000063 * scuff
        bake("apron", relief, patina[..., None])
        if "resin" in args:
            return

    grain = cloud(2, 2)
    brush = cloud(29, 2)
    broad = cloud(164, 100)
    seam = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v))
    recess = np.clip(1 - seam / 0.0038, 0, 1)
    lip = np.exp(-(((seam - 0.006) / 0.002) ** 2))
    # Variable enamel thickness, drag lines and tiny peened screw heads
    screw = np.hypot(np.minimum(u, 1 - u) - 0.027, np.minimum(v, 1 - v) - 0.025)
    stud = np.clip((0.006 - screw) / 0.0018, 0, 1)
    cut = np.exp(-(((screw - 0.007) / 0.0014) ** 2))
    slot = stud * np.clip(1 - abs(abs(u - 0.5) - 0.474) / 0.0016, 0, 1)
    # Rolled edge wear and buffed screw recesses, 1 m repeating.
    scatter = np.clip(cloud(11,4)*.55+.43,0,1)
    brushed = cloud(62,1.7)
    worn = np.exp(-((seam-.009)/.0026)**2)*scatter
    h = (
        .000054*brushed-.00013*worn
        + 0.000026 * grain
        + 0.000023 * brush
        + 0.00011 * cloud(32, 32)
        - 0.002 * recess
        + 0.00032 * lip
        + 0.001 * stud
        - 0.0009 * (slot + cut)
    )
    wear = np.clip(0.7 + brush * 0.16 + broad * 0.21, 0, 1) * lip
    paint = (
        1
        + .23*worn + .048*brushed
        + 0.064 * broad
        + 0.055 * brush
        + 0.035 * grain
        - 0.69 * recess
        + 0.39 * wear
        + 0.31 * stud
        - 0.5 * (slot + cut)
    )
    # Fine cross-grain and short polished flecks at the rolled seams.
    hair = np.maximum(0, cloud(1.1, 44) - 1.12)
    rub = np.exp(-((seam-.013)/.004)**2) * np.maximum(0,cloud(3, 3)-.65)
    h += .000035*hair - .000095*rub
    # Paired edge stamps and short cross-scratches at the quarter-turn locks.
    cx = np.abs(u-.5)-.44
    cy = abs(v-.5)-.472
    stamp = np.clip((.00165-abs(cy))/.0008,0,1)*np.clip((.008-abs(cx))/.001,0,1)
    nick = np.exp(-((seam-.0075)/.0037)**2)*np.maximum(0,cloud(2.4,9)-1.05)
    h += .000035*nick - .00016*stamp
    paint += .027*hair + .118*rub + .077*nick - .21*stamp
    bake("panel", h, paint[..., None] * 0.875)
    if "finish" in args:
        return
    # Raised short ovals, staggered by half a row.
    rx = (u * 40 + np.floor(v * 40) * 0.5) % 1 - 0.5
    ry = v * 40 % 1 - 0.5
    dist = np.hypot(rx * 1.14, ry)
    tread = np.clip((0.266 - dist) / 0.101, 0, 1)
    h = 0.00132 * tread + 0.000018 * grain + 0.000032 * brush - 0.002 * recess
    paint = (
        0.88
        + 0.061 * broad
        + 0.048 * grain
        + 0.053 * brush
        + 0.36 * tread
        - 0.19 * np.exp(-(((dist - 0.278) / 0.039) ** 2))
        - 0.48 * recess
    )
    bake("plate", h, paint[..., None] * 0.922)
    grow_light()


if "garden" in args:
    grow_light()

if "maps" in args or "resin" in args or "finish" in args:
    tiles()
    kit.reset()

kit.reset()
model = kit.Model(
    "galley",
    {
        k: (
            rgb(c),
            .24 if k == "ceramicGlaze" else .91 if k.startswith("cloth") else .34 if k.startswith("tin") else
            0.32
            if k == "lampTable"
            else 0.41
            if k in ("alloy", "silver", "plate_map", "wine")
            else 0.78
            if k in ("canEnamel", "capEnamel", "splash")
            else 0.49,
            0.0 if k.startswith(("cloth", "ceramic", "tin", "food")) else 0.14 if k == "lampTable" else 0.57 if k in ("silver", "alloy", "frame", "plate_map") else 0.12,
        )
        for k, c in palette.items()
    },
    dict(rays=12 if not args or "final" in args else 2, reach=0.24, floor=0),
)
node = "galley"


# Each run is drawn in its own plane. The front is +z, out from the wall.
def wall(x=0, z=0, angle=0):
    global O, A
    O = Vector((x, 0, z))
    A = Matrix.Rotation(radians(angle), 3, "Y")


wall()


def pos(x, y, z):
    return O + A @ Vector((x, y, z))


fixtures = []


def put(m, bm, n=None, s=35):
    n = n or node
    if n not in model.nodes:
        model.node(n)
    for v in bm.verts:
        v.co = game(O + A @ v.co)
    bm.normal_update()
    if m.startswith(("lamp", "screen")):
        v = np.array([tuple(p.co) for p in bm.verts])
        fixtures.append((m, n, (v.max(0) + v.min(0)) / 2, v.max(0) - v.min(0)))
    model.add(n, m, bm, s)


def face(m, pts, n=None):
    bm = bmesh.new()
    bm.faces.new([bm.verts.new(p) for p in pts])
    put(m, bm, n)


def box(m, x, y, z, w, h, d, b=0, n=None):
    if d <= 0.007 or (d<=.012 and w>.035 and h>.018 and m in ("ink","joint","red","rubber","blue","frame","slate","silver")):
        face(m, [(x + i * w / 2, y + j * h / 2, z + d / 2) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], n)
    elif h <= 0.004:
        face(m, [(x + i * w / 2, y + h / 2, z + j * d / 2) for i, j in ((-1, 1), (1, 1), (1, -1), (-1, -1))], n)
    else:
        put(m, kit.box(w, h, d, (x, y, z), b if b > 0.01 else 0), n)


def rod(m, x, y, z, r, h, axis="y", q=10, b=0, n=None):
    # Flush screw heads on backed panels use a single stamped polygon.
    if axis=="z" and h <= .012 and r <= .014 and n is None:
        face(m,[(x+r*cos(i*tau/q),y+r*sin(i*tau/q),z+h/2) for i in range(q)])
        return
    if h < 0.01 and axis == "y":
        face(
            m,
            [
                (
                    x + r * sin(i * tau / q),
                    y + (-1 if m.startswith("lamp") else 1) * h / 2,
                    z + r * cos(i * tau / q),
                )
                for i in (reversed(range(q)) if m.startswith("lamp") else range(q))
            ],
            n,
        )
    else:
        if n:
            core=bmesh.new()
            bmesh.ops.create_cone(core,cap_ends=False,segments=q,radius1=r,radius2=r,depth=h)
            kit.turn(core,"x",90)
            put(m,kit.move(core,x,y,z),n,55)
            return
        # Single cap per end, flat shoulders, interpolated barrel.
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=q, radius1=r, radius2=r, depth=h)
        if axis != "z":
            kit.turn(bm, "x" if axis == "y" else "y", 90)
        put(m, kit.move(bm, x, y, z), n, 55)


def pipe(m, path, r, q=5, steps=1, n=None):
    bm = kit.tube(path, r, q, steps)
    if n is None:
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if len(f.verts)>4], context="FACES")
    put(m, bm, n, 60)


def spin(m, x, y, z, profile, q=16, axis="y", n=None):
    bm = kit.lathe(profile, q)
    # Collapse planar cap fans before triangulation.
    bmesh.ops.dissolve_limit(bm, angle_limit=0.0001, verts=list(bm.verts), edges=list(bm.edges))
    if axis == "z":
        kit.turn(bm, "x", 90)
    put(m, kit.move(bm, x, y, z), n, 52)


def bevel(w, h, b):
    return [
        (i * (w / 2 - u), j * (h / 2 - v))
        for i, j in [(1, 1), (-1, 1), (-1, -1), (1, -1)]
        for u, v in ([(0, b), (b, 0)] if i == j else [(b, 0), (0, b)])
    ]


def slab(m, x, y, z, w, h, d, r=0.022, b=0, n=None):
    if d <= 0.012:
        bm = bmesh.new()
        bm.faces.new([bm.verts.new((x + u, y + v, z + d / 2)) for u, v in bevel(w, h, r)])
        put(m, bm, n)
    else:
        bm = kit.extrude(bevel(w, h, r), d, b, "xy", (x, y, z))
        if d < 0.04 and n is None:
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -0.99], context="FACES")
        put(m, bm, n)


def loop(m, x, y, z, w, h, r, t, n=None):
    pts = [(x + u, y + v, z) for u, v in bevel(w, h, r)]
    for a, b in zip(pts, pts[1:] + pts[:1]):
        u, v = Vector(a), Vector(b)
        e = (v - u).normalized().cross(Vector((0, 0, 1))) * t
        face(m, [u + e, v + e, v - e, u - e], n)


def bar(m, x, y, z, w, h, d, n=None):
    box(m, x, y, z, w, h, d, 0, n)


def grip(x, y, z, w, h, r=0.012, throw=None):
    # Mandrel tube with die-formed returns. The outer arc runs tangentially
    # into the barrel. Its inner shoulder leaves finger clearance at the wall.
    vertical = h > w
    span = max(h, w)
    if throw is None:
        throw = .079 if vertical else .07
    along = Vector((0, 1, 0) if vertical else (1, 0, 0))
    bend = 2.3*r
    centre = Vector((x, y, z + throw))
    tangent = along * (span/2 - bend)
    pipe("alloy", [centre - tangent, centre + tangent], r, 24)
    for sign in (-1, 1):
        foot = Vector((x,y,z)) + along * (sign*span/2)
        # Six segments per quarter turn on the exposed rack and window returns.
        steps = 6 if h >= .49 or h == .29 else 4
        arc = [(-bend + (bend+r)*sin(i*pi/(2*steps)), throw-bend + (bend+r)*cos(i*pi/(2*steps)))
               for i in range(steps+1)]
        outline = arc + [(1.5*r,-.014),(-1.5*r,-.014),(-r,throw-bend),
                         (-1.35*r,throw-1.4*r),(-bend,throw-r)]
        section = [(v,sign*u) if vertical else (sign*u,v) for u,v in outline]
        put("frame", kit.extrude(section, 2*r+.001, 0, "zy" if vertical else "xz", foot), s=50)
        # A flush ferrule around each countersunk toe.
        # The forged return seats directly into the supporting panel.


lights = []


def light(x, y, z, power, size, aim=(0, -1, 0), color=(0.267, 0.694, 1)):
    lights.append((pos(x, y, z), power, size, A @ Vector(aim), color))


# Bay. Inside mitres share a continuous stainless work surface.
w, l, depth = 0.64, 1.435, 0.502
ang = 46.95
c, s = cos(radians(ang)), sin(radians(ang))
ex, ez = w + 2.022 * c, 2.022 * s
end = 2.981


def counter(x0, x1, back0, back1, drawers):
    mid = (x0 + x1) / 2
    width = x1 - x0
    plan = [(back0, 0), (back1, 0), (x1, depth), (x0, depth)]
    put("alloy", kit.extrude(plan, 0.103, 0.009, "xz", (0, 0.910, 0)))
    bar("silver", mid, 0.952, depth + 0.002, width - 0.008, 0.005, 0.004)
    bar("alloy", mid, 0.908, depth + 0.002, width - 0.009, 0.008, 0.014)
    bar("joint", mid, 0.426, depth / 2 - 0.022, width, 0.814, depth - 0.04)
    bar("ink", mid, 0.045, depth - 0.09, width, 0.11, 0.07)
    for i in range(drawers):
        bar(
            "lampStrip",
            x0 + (i + 0.5) * width / drawers,
            0.117,
            depth - 0.004,
            width / drawers - 0.045,
            0.012,
            0.025,
        )
    light(mid, 1.103, 0.264, 9, (width, 0.26), (0, 0, -1), (0.73, 0.81, 0.9))
    light(mid, 0.48, depth + 0.49, 3.3, (width, 0.58), (0, 0, -1))
    light(mid, 0.074, depth + 0.085, 1.31, (width - 0.04, 0.04), (0, -1, 1))
    for i in range(drawers):
        x = x0 + (i + 0.5) * width / drawers
        a = width / drawers - 0.012
        for y in (0.319, 0.652):
            box("panel_map", x, y, depth - 0.014, a, 0.329, 0.05)
            slab("ink", x, y - 0.014, depth + 0.014, a - 0.089, 0.242, 0.008, 0.014)
            slab("joint", x, y - 0.014, depth + 0.021, a - 0.113, 0.222, 0.009, 0.011)
            for edge in (-1, 1):
                bar("frame", x + edge * (a / 2 - 0.024), y, depth + 0.012, 0.009, 0.291, 0.004)
                # A bent steel strap seats in the black escutcheon.
                face("slate",[(x+edge*u,y+v,depth+d) for u,v,d in
                              ((.078,.142,.014),(.092,.142,.014),(.092,.159,.024),(.078,.159,.024))])
            bar("rubber", x, y + 0.15, depth + 0.013, 0.21, 0.03, 0.006)
            bar("silver", x, y + 0.158, depth + 0.023, 0.184, 0.006, 0.004)
            for j in range(3):
                bar("red", x - 0.19 + j * 0.012, y + 0.069, depth + 0.027, 0.007, 0.028, 0.002)
            for dx in [-0.1, 0.1]:
                bar("red", x + dx, y + 0.06, depth + 0.027, 0.155, 0.003, 0.002)
            face("slate", [(x + a*.32 + dx, y-.09 + dy, depth+.029)
                           for dx,dy in ((-.032,0),(0,.052),(.032,0))])
            bar("joint", x + a * 0.32, y - 0.074, depth + 0.03, 0.026, 0.008, 0.003)


def shelf(x, y, z, width, height, depth):
    # The diffuser covers the full niche. Recess two thin LED bars behind it.
    diffuser = "frost"
    if x < 0 and z > -0.1:
        diffuser = "lampNiche" if z > 0 else "lampRack"
    bar(diffuser, x, y, z, width, height, depth)
    for sign in (-1, 1):
        bar("lampShelf", x, y + sign * height * 0.32, z + depth / 2 - 0.005, width * 0.76, 0.016, 0.012)
    light(x, y, z + depth / 2 + 0.087, width * height * (17 if x > 0 else 43), (width, height), (0, 0, -1), (0.71, 0.83, 1))


def flutes(x, y, z, wid, h=0.315):
    bar("frame", x, y, z, wid, h, 0.055)
    for side in (-1, 1):
        for dy in (-0.126, 0.126):
            face("silver", [(x + side * (wid / 2 - 0.01) + 0.006 * cos(i*tau/6), y+dy+0.006*sin(i*tau/6), z+0.053) for i in range(6)])
    for i in range(6):
        yy = y + (i - 2.5) * h / 6
        # Folded slat captured by the end rails.
        for a, b in [
            ((-0.023, 0.027), (-0.019, 0.048)),
            ((-0.019, 0.048), (0.019, 0.048)),
            ((0.019, 0.048), (0.023, 0.027)),
        ]:
            face(
                "splash",
                [
                    (x + side * (wid / 2 - 0.006), yy + dy, z + dz)
                    for side, (dy, dz) in [(-1, a), (1, a), (1, b), (-1, b)]
                ],
            )
        bar("lampStrip", x, yy + 0.012, z + 0.047, wid - 0.018, 0.005, 0.004)
        bar("silver", x, yy - 0.018, z + 0.048, wid - 0.02, 0.004, 0.004)
    for sign in [-1, 1]:
        bar("silver", x + sign * (wid / 2 - 0.01), y, z + 0.038, 0.014, h, 0.02)


def blade(material, base, end, width, twist):
    axis = (end - base).normalized()
    across = axis.cross(Vector((sin(twist), 0, cos(twist)))).normalized()
    ridge = axis.cross(across)
    if ridge.z < 0:
        ridge.negate()
    bm = bmesh.new()
    foot, point = bm.verts.new(base), bm.verts.new(end)
    # An asymmetric ovate blade. Roll the two lips around a convex midrib
    # and turn the tip away from the diffuser. Both sides share the stem.
    curl = .19 * sin(73*base.x + 44*end.y)
    # A folded strip shares each segment across both margins.
    rows = [[foot]]
    for t,radius in ((.26,.78),(.58,1),(.84,.62)):
        row = []
        for side in (-1,1):
            v = base.lerp(end,t+side*.046)
            v += across*width*(radius*side+curl*t)
            v += ridge*width*(.40*sin(pi*t) - .75*t*t + curl*side)
            row.append(bm.verts.new(v))
        rows.append(row)
    rows.append([point])
    for a,b in zip(rows,rows[1:]):
        f = bm.faces.new(a + b[::-1])
        f.normal_update()
        if f.normal.z < 0:
            f.normal_flip()
    put(material, bm, s=54)


def garden(x, y, z, rx, ry):
    bar("ringHousing", x, y-.010, z - 0.035, 2 * rx + 0.226, 1.19, 0.065)
    pts = [(rx * cos(tau * i / 48), ry * sin(tau * i / 48)) for i in range(48)]
    face("lampGarden",[(x+a,y+b,z+.012) for a,b in pts])
    # Pressed gasket, rear edge captured by the opal pane.
    for j in range(48):
        for m,a,b in (("frame",(1.033,0),(1.017,.032)),("slate",(1.017,.032),(.976,.023))):
            face(m,[(x+pts[k][0]*u,y+pts[k][1]*u,z+d) for k,(u,d) in ((j-1,a),(j,a),(j,b),(j-1,b))])
    for sign in [-1, 1]:
        if rx > 0.49:
            gx = x + sign * (rx + .055)
            # Flared sockets with radiused ends, in the same finish as the pull.
            for yy in (y-.255,y+.255):
                face("frame",[(gx+u,yy+v,z-.002) for u,v in bevel(.042,.058,.012)])
            grip(gx, y, z, .02, .51, .014)
    light(x, y, z + 0.14, 4, (rx * 1.8, ry * 1.8), (0, 0, 1), (0.8, 1, 0.97))
    light(x, y + 0.01, z + 0.31, 4, (rx * 1.55, ry * 1.55), (0, 0, -1), (0.8, 1, 0.91))
    rng = np.random.default_rng(73)
    for i in range(29):
        t = tau * (i + rng.random()) / 29
        reach = rng.uniform(0.44, 0.665)
        if i % 6 == 0:
            reach = 0.705
        drift = rng.uniform(-.21,.21)

        def point(f, off=0):
            return (
                x + rx * f * cos(t+drift*(1-f)) + off * sin(t),
                y + ry * f * sin(t+drift*(1-f)) - off * cos(t),
                z + 0.014 + 0.057 * (1 - f),
            )

        # Anchor the cord in the diffuser. Interpolate the actual chord for the leaf feet.
        base = Vector(point(reach))
        anchor = Vector(point(.997))
        anchor.z = z+.011
        rail = Vector((sin(t),-cos(t),0))*.0012
        face("moss", [base+rail,anchor+rail,anchor-rail,base-rail])
        for j in range(3):
            k = reach + j * (0.976 - reach) / 3
            u = (-1)**j * rng.uniform(.016,.048)
            root = base.lerp(anchor, (k-reach)/(.997-reach))
            tip = Vector(point(k-.085,u))
            width = rng.uniform(.009,.0155)
            paint = rng.choice(["moss", "leaf", "sage", "sprout", "leaf"])
            # Roll the outer lips away from the stem. Vary their pitch
            # along the stem so the silhouette changes when passing the glass.
            blade(paint, root, tip, width, .66*sin(t+j*1.72))


# End wall, two suspended taps.
bar("hull", -0.35, 1.17, -0.109, 2.06, 2.34, 0.18)
counter(-l + depth, w - depth * math.tan(radians(ang / 2)), -l, w, 2)
garden(0, 1.566, 0, 0.5, 0.493)
shelf(-0.934, 1.54, 0.003, 0.598, 0.56, 0.021)
light(-0.98, 1.56, 0.12, 8, (0.48, 0.47), (0, 0, 1))
bar("panel_map", -0.936, 1.956, 0.034, 0.653, 0.298, 0.079)
for x in (-1.05, -0.786):
    flutes(x, 1.106, 0.049, 0.286)
    bar("screenRed", x, 1.954, 0.076, 0.095, 0.148, 0.015, "screen_tap_" + str(1 if x < -1 else 2))
    bar("ink", x, 1.956, 0.086, 0.109, 0.017, 0.006)
    for i in range(4):
        bar("red", x - 0.036 + i * 0.024, 1.95, 0.091, 0.006, 0.137, 0.004)
    for i in range(3):
        bar("pearl", x - 0.03 + i * 0.022, 2.025, 0.091, 0.017, 0.006, 0.004)
    bar("frame",x,1.84,.099,.138,.078,.15)
    bar("alloy",x,1.811,.148,.114,.014,.072)
    spin("ink",x,1.632,.132,[(.032,0),(.032,.21)],24)
    for y, r, h in [(1.776, 0.055, 0.022), (1.626, 0.083, 0.045), (1.588, 0.051, 0.023)]:
        if r<.06:
            spin("frame",x,y-h/2,.132,[(0,0),(r,0),(r,h)],24)
        else:
            rod("frame", x, y, 0.132, r, h, q=24, b=0.004)
    for j in range(6):
        # Hex keys seat in the underside of the casting.
        spin("silver",x+.057*sin(j*pi/3),1.5645,.132+.057*cos(j*pi/3),[(0,0),(.012,0),(.012,.04)],6)
    pipe(
        "alloy",
        [
            (x - 0.041, 1.83, 0.15),
            (x - 0.026, 1.74, 0.16),
            (x, 1.69, 0.15),
            (x + 0.025, 1.72, 0.15),
            (x + 0.04, 1.83, 0.15),
        ],
        0.006,
    )
    for side in (-1, 1):
        bar("alloy", x + side * 0.079, 1.633, 0.142, 0.032, 0.045, 0.078)
    spin("silver",x,1.766,.132,[(.038,0),(.038,.049)],24)
    spin("ink",x,1.537,.132,[(.012,0),(.012,.049)],24)
    spin("ink", x, 1.274, 0.15, [(0, 0), (0.046, 0), (0.062, 0.077), (0.06, 0.113), (0, 0.113)], 24)
    spin("wine",x,1.355,.15,[(.061,0),(.060,.017)],24)
    bar("frame",x,1.256,.109,.163,.036,.232)
    bar("lampStrip", x, 1.265, 0.213, 0.161, 0.012, 0.025)
    for j in range(-4,5):
        face("joint",[(x+dx,1.2744,.15+j*.011+dz) for dx,dz in ((-.065,.003),(.065,.003),(.065,-.003),(-.065,-.003))])
    for offset in (-0.046, 0.046):
        pipe(
            "joint",
            [
                (x + offset, 1.808, 0.127),
                (x + offset * 1.33, 1.761, 0.169),
                (x + offset * 1.18, 1.721, 0.173),
                (x, 1.682, 0.174),
            ],
            0.004,
            5,
        )
        rod("slate", x + offset * 1.64, 1.627, 0.184, 0.0138, 0.0119, "z", 8)
    for t in range(8):
        a = tau*t/8
        face("ink",[(x+.0834*sin(a+da),1.626+dy,.132+.0834*cos(a+da))
                    for da,dy in ((-.05,-.019),(.05,-.019),(.05,.019),(-.05,.019))])
    rod("alloy", x, 1.576, 0.132, 0.052, 0.013, q=24)
    spin("joint",x,1.534,.132,[(.019,0),(.019,.016)],24)
    rod("silver", x, 1.49, 0.15, 0.025, 0.015, q=24)
    # Two-part dispensing stem and bell connect the suspended nozzle.
    pipe("slate", [(x,1.54,.132),(x,1.516,.132),(x,1.509,.15),(x,1.489,.15)],.012,8)
    spin("ink",x,1.458,.15,[(0,0),(.009,0),(.009,.028)],24)
    for j in range(3):
        bar("pearl", x - 0.022, 1.958 - j * 0.018, 0.096, 0.024, 0.005, 0.003)
bar("ink", 0.448, 1.947, 0.014, 0.18, 0.118, 0.013)


# Port lockers, transverse canisters
wall(-l, 0, 90)
bar("hull", -0.436, 1.17, -0.08, 0.872, 2.34, 0.146)
counter(-1.214, -depth, -1.214, 0, 2)
# Exposed short end of the rack base, facing the aisle. Fold the nose
# over the jamb, tuck the trailing edge back into the carcass.
wall(-l,1.214)
bar("alloy",depth/2,.425,.006,depth-.041,.815,.016)
for height in (.319,.652):
    slab("joint",.25,height,.015,.405,.31,.006,.018)
    slab("panel_map",.25,height,.024,.389,.293,.020,.023)
    bar("frame",.25,height+.115,.036,.137,.022,.004)
    bar("silver",.25,height+.115,.038,.087,.005,.003)
wall(-l,0,90)
shelf(-0.646, 1.545, -0.009, 1.155, 0.579, 0.044)
bar("panel_map", -0.626, 1.96, 0.045, 1.18, 0.319, 0.13)
bar("joint", -0.626, 1.99, 0.112, 1.045, 0.188, 0.012)
for i in range(4):
    flutes(-0.337 - i * 0.255, 1.109, 0.053, 0.252)
# Two tiers with collars, blue indexing tabs and a pull-out cradle per stack.
for i in range(7):
    x = -0.099 - i * 0.159
    # Seat the final column further into the mitre to clear the tap bank.
    setback = 0.111 if i == 0 else 0.065 if i == 1 else 0
    wall(-l - setback, 0, 90)
    bar("frame",x,1.457,.009,.143,.412,.025)
    for y in [1.413, 1.569]:
        # Rolled sleeve, flush locking ring, enamel insert. Back seated in cradle.
        def circle(r,d):
            return [(x+r*cos(t),y+r*sin(t),d) for t in np.arange(24)*tau/24]
        shell=bmesh.new()
        bmesh.ops.create_cone(shell, cap_ends=False,segments=24,radius1=.064,radius2=.065,depth=.163)
        put("foodEnamel",kit.move(shell,x,y,.095),s=55)
        rim=circle(.065,.1765)
        lid=circle(.056,.19)
        for j in range(24):
            face("capEnamel",[rim[j-1],rim[j],lid[j],lid[j-1]])
        face("capEnamel",lid)
        # Rolled spring clip. Both ends land on the shell, leaving an air
        # gap above the barrel and seating the underside in the slide rail.
        path = [(.063,.012),(.074,.025),(.079,.042),(.079,.133),(.075,.151),(.063,.168)]
        for a,b in zip(path,path[1:]):
            face("blue",[(x+dx,y+dy,d) for dx,(dy,d) in
                         ((-.019,a),(-.019,b),(.019,b),(.019,a))])
        for dy in (-.076, -.064):
            face("slate",[(x+dx,y+dy,d) for dx,d in ((-.058,-.018),(-.058,.172),(.058,.172),(.058,-.018))])
        face("slate", [(x+dx,y+dy,.172) for dx,dy in ((-.058,-.076),(.058,-.076),(.058,-.064),(-.058,-.064))])
    for dy in (0.028, 0.191):
        bar("blue", x, 1.35 + dy, 0.059, 0.023, 0.012, 0.094)
    for dx in (-0.057, 0.057):
        rod("joint", x + dx, 1.303, 0.151, 0.005, 0.005, "z", 5)
    # Folded chassis runs into the back plate. Clip the exposed front corners.
    front = [(x+a,1.303+b,.141) for a,b in bevel(.148,.079,.009)]
    face("slate",front)
    for a,b in zip(front,front[1:]+front[:1]):
        face("slate",[a,(*a[:2],.007),(*b[:2],.007),b])
    slab("silver", x, 1.303, 0.143, 0.133, 0.055, 0.012, .008)
    bar("joint", x, 1.303, 0.146, 0.086, 0.028, 0.009)
    # Ribbed spring tongue with a hollow underside and turned-in nose.
    path = [(-.012,.149),(-.007,.163),(.006,.166),(.013,.158),(.013,.149)]
    for k, (a,b) in enumerate(zip(path,path[1:])):
        face("silver" if k==2 else "blue",[(x+u,1.303+v,d)
              for u,(v,d) in ((-.024,a),(.024,a),(.024,b),(-.024,b))])
    for y in (1.413, 1.569):
        # Circular face carries a recessed key and two witness marks.
        bar("joint",x,y,.1891,.041,.005,.002)
        bar("frost", x, y + 0.022, 0.1891, 0.048, 0.005, 0.002)
        bar("silver", x, y - 0.021, 0.1887, 0.024, 0.004, 0.003)
        face("blue", [(x-.026+a,y+.021+b,.1905) for a,b in bevel(.011,.014,.003)])
wall(-l, 0, 90)
for x in (-0.122,-1.09):
    for y in (1.32,1.684):
        bar("frame",x,y,0.076,0.094,0.016,0.119)
        rod("slate",x,y,0.138,0.008,0.006,"z",6)
bar("frame", -0.025, 1.511, 0.056, 0.022, 0.49, 0.126)
# Folded release bail on the outer rack stile, with both pads on the stile.
grip(-.025, 1.51, .118, .01, .29, .010)
bar("slate", -0.583, 1.266, 0.067, 1.129, 0.023, 0.135)
light(-0.65, 1.55, 0.278, 1.44, (1.12, 0.38), (0, -0.16, -1), (0.75, 0.83, 0.88))
# Guide rails disappearing into the two stepped cradles.
for i, reach in enumerate((0.111, 0.065)):
    x = -0.099 - i * 0.159
    for y in (1.345, 1.501):
        bar("joint", x, y, -reach / 2, 0.112, 0.013, reach + 0.022)
bar("joint", -0.607, 1.795, 0.101, 1.126, 0.051, 0.052)
bar("lampStrip", -0.607, 1.795, 0.13, 1.08, 0.022, 0.011)
for dx in (-1.16, -0.054):
    bar("alloy", dx, 1.746, 0.082, 0.032, 0.091, 0.097)
    rod("ink", dx, 1.732, 0.134, 0.008, 0.01, "z", 6)
wall()
bar("panel_map", -2.154, 1.115, 1.59, 0.211, 2.23, 1.58)
# Service doors on the broad return facing the passage in frame 35.
for y in (.37,1.09,1.805):
    slab("frame",-2.154,y,2.386,.194,.687,.022,.017)
    slab("alloy",-2.154,y,2.402,.161,.571,.010,.021)
    bar("joint",-2.154,y,2.409,.017,.104,.008)
    bar("silver",-2.154,y,2.415,.009,.08,.014)
wall(-1.452, 0.905, 76.0)
bar("alloy", -1.627, 1.117, -0.157, 0.038, 2.224, 0.305)
bar("joint", -0.81, 1.115, -0.158, 1.615, 2.23, 0.312)
bar("silver", -1.623, 1.115, -0.151, 0.024, 2.23, 0.334)
bar("frame", -1.639, 1.115, -0.151, 0.009, 2.23, 0.298)
for y in (0.374, 1.087, 1.795):
    for i, x in enumerate([-0.432, -1.218]):
        sign = 1 if i else -1
        box("alloy", x, y, 0.024, 0.776, 0.683, 0.052, 0.009)
        slab("frame", x, y, 0.052, 0.604, 0.549, 0.008, 0.018)
        slab("pearl", x, y, 0.059, 0.587, 0.536, 0.012, 0.014)
        for edge in (-1, 1):
            bar("silver", x + edge * 0.377, y, 0.050, 0.012, 0.663, 0.007)
        latch = x + sign * 0.314
        bar("ink", latch, y, 0.071, 0.046, 0.081, 0.018)
        for dy in (-0.027, 0.027):
            rod("silver", latch, y + dy, 0.084, 0.013, 0.012, "z", 8)
        grip(latch, y-.05, .065, .008, .14, .008, .039)
        rod("silver", latch, y + 0.02, 0.108, 0.0138, 0.0119, "z", 8)
        for dy in (-0.32, 0.32):
            bar("slate", x - sign * 0.318, y + dy, 0.053, 0.089, 0.032, 0.022)
    bar("frame", -0.797, y + 0.357, 0.018, 1.589, 0.013, 0.039)
light(-0.85, 1.42, 0.71, 4, (1.36, 1.42), (0, 0, -1), (0.74, 0.91, 1))
wall()
light(-1.96, 1.38, 2.674, 8, (0.27, 1.48), (0, 0, -1), (0.23, 0.57, 1))

# Starboard angled bank and return
wall(w, 0, -ang)
k = depth * math.tan(radians(ang / 2))
bar("frame", 1.011, 1.15, -0.089, 2.022, 2.3, 0.17)
counter(k, 2.022 - depth * math.tan(radians((90 - ang) / 2)), 0, 2.022, 2)
shelf(0.405, 1.58, 0.002, 0.623, 1.11, 0.024)
bar("alloy", 0.431, 1.72, 0.157, 0.626, 0.031, 0.316)
bar("alloy", 0.431, 1.298, 0.157, 0.626, 0.039, 0.316)
light(0.38, 1.69, 0.36, 12, (0.5, 0.3), (0, -1, 1))
for j in range(2):
    x = 0.463 + j * 0.237
    # Rear boiler and clipped cheeks carry the pump and removable drip cassette.
    slab("panel_map", x, 1.111, .222, .21, .301, .224, .014)
    slab("rubber", x, 1.094, .337, .173, .212, .014, .013)
    for i in range(8):
        bar("frame",x,1.023+i*.018,.3435,.121,.004,.003)
    bar("red",x-.068,1.007,.344,.012,.004,.002)
    bar("slate",x-.018,1.007,.344,.065,.004,.002)
    for side in (-1,1):
        slab("frame", x+side*.093, 1.11, .389, .028, .274, .121, .008)
        bar("alloy", x+side*.093, 1.105, .451, .009, .208, .005)
        bar("joint", x+side*.093, 1.108, .453, .004, .128, .002)
    slab("ink", x, 1.237, .371, .219, .092, .124, .012)
    slab("slate", x, 1.245, .437, .202, .068, .012, .01)
    slab("joint", x, 1.245, .443, .14, .056, .004, .006)
    bar(f"screenCoffee{j+1}", x, 1.245, 0.444, 0.125, 0.046, 0.005, "screen_coffee_" + str(j + 1))
    for side in (-1,1):
        face("silver", [(x+side*.082+.007*cos(i*tau/12),1.245+.007*sin(i*tau/12),.4468) for i in range(12)])
    slab("alloy", x, 1.192, .395, .144, .023, .102, .009)
    spin("joint", x, 1.162, .401, [(.019,0),(.034,.012),(.034,.030)],24)
    spin("silver", x, 1.129, .401, [(.009,0),(.012,.003),(.012,.033),(.019,.033)],24)
    rod("ink",x,1.129,.401,.009,.001,q=24)
    slab("ink",x,.975,.379,.215,.028,.211,.015)
    # A stamped surround carries eleven slots above the black drain pan.
    for sign in (-1,1):
        bar("slate",x+sign*.084,.994,.398,.016,.015,.164)
        bar("alloy",x+sign*.084,1.091,.449,.01,.16,.004)
        slab("ink",x+sign*.082,1.245,.443,.024,.026,.006,.004)
        bar("silver",x+sign*.082,1.245,.447,.011,.002,.002)
    for t in range(12):
        # Folded webs end inside the sides and sit 5 mm above the sump.
        dz=.401+(t-5.5)*.012
        face("alloy",[(x+i*.079,.994,dz+k*.0033) for i,k in ((-1,1),(1,1),(1,-1),(-1,-1))])
        face("frame",[(x+i*.079,y,dz+.0033) for i,y in ((-1,.988),(1,.988),(1,.994),(-1,.994))])
    for dz in (.331,.471):
        bar("slate",x,.991,dz,.158,.01,.009)
    bar("silver", x,.98,.4835,.162,.005,.003)
    bar("joint", x,.974,.484,.065,.004,.002)
light(.58,1.145,.59,1.7,(.4,.23),(0,-.4,-1),(.53,.8,1))
for i in range(4):
    flutes(0.841 + i * 0.324, 1.101, 0.068, 0.318)
for j in range(3):
    x = 1.01 + j * 0.38
    box("panel_map", x, 1.852, 0.091, 0.373, 0.459, 0.192, 0.007)
    slab("slate", x, 1.852, 0.196, 0.339, 0.395, 0.019, 0.029)
    for side in (-1, 1):
        bar("frame", x + side * 0.121, 1.85, 0.208, 0.003, 0.283, 0.004)
        for yy in (1.709, 1.992):
            bar("joint", x + side * 0.094, yy, 0.208, 0.055, 0.004, 0.004)
    for a in (-0.101, 0.101):
        slab("ink", x + a, 1.846, 0.21, 0.054, 0.119, 0.011, 0.011)
        bar("alloy", x + a + 0.022, 1.85, 0.213, 0.007, 0.089, 0.007)
    for dx in (-0.149, 0.149):
        for dy in (-0.17, 0.17):
            rod("joint", x + dx, 1.85 + dy, 0.21, 0.006, 0.009, "z", 6)
    bar("pearl", x, 1.851, 0.208, 0.024, 0.096, 0.003)
    for sign in [-1, 1]:
        bar("alloy", x, 1.851 + sign * 0.191, 0.2065, 0.079, 0.018, 0.007)
bar("joint", 1.41, 1.449, 0.095, 1.125, 0.36, 0.203)
bar("alloy", 1.41, 1.453, 0.201, 1.11, 0.292, 0.013)
bar("ink", 1.467, 1.447, 0.215, 0.889, 0.242, 0.025)
shelf(1.436, 1.458, 0.231, 0.777, 0.157, 0.01)
for side in (-1, 1):
    for yy in (1.37, 1.531):
        bar("frame", 1.435 + side * 0.376, yy, 0.252, 0.021, 0.028, 0.019)
        rod("silver", 1.435 + side * 0.376, yy, 0.264, 0.005, 0.007, "z", 6)
for t in range(6):
    bar("red", 1.862, 1.486 - t * 0.011, 0.234, 0.019, 0.004, 0.003)
bar("silver", 1.436, 1.467, 0.241, 0.801, 0.007, 0.023)
# Perforated return and stencilled thermal warning on the oven door.
for side in (-1, 1):
    bar("joint", 1.436, 1.458 + side * 0.065, 0.246, 0.756, 0.009, 0.006)
    for i in range(11):
        bar("slate", 1.081 + 0.071 * i, 1.458 + side * 0.072, 0.247, 0.024, 0.009, 0.005)
for i in range(4):
    bar("pearl", 1.892, 1.476 - 0.013 * i, 0.227, 0.024, 0.005, 0.003)
bar("red", 1.898, 1.46, 0.214, 0.043, 0.082, 0.022)
grip(1.842, 1.456, 0.224, 0.018, 0.196)
bar("lampStrip", 1.41, 1.283, 0.201, 1.22, 0.008, 0.019)
wall(ex, ez, -90)
bar("frame", 0.774, 1.15, -0.16, 1.548, 2.3, 0.138)
counter(depth * math.tan(radians((90 - ang) / 2)), end - ez, 0, end - ez, 2)
garden(0.822, 1.516, 0.126, 0.542, 0.487)
light(1.605, 1.11, 0.75, 6, (0.13, 1.15), (0, -0.2, 1), (0.065, 0.624, 1))
bar("ink", 1.855, 1.172, 0.231, 0.086, 1.88, 0.09)
slab("lampIce", 1.899, 1.205, 0.32, 0.030, 1.17, 0.012, 0.014)
light(1.824, 1.204, 0.363, 13, (0.09, 1.187), (0, 0, 1), (0.13, 0.59, 1))
wall()


# Dining island. Rounded perimeter, steel apron, opal face.
def island():
    wall(-1.219, 4.416, -15.6)
    # End chamfer tangencies in the island plane from the two opposite views.
    contour = [
        (1.273, 0.871),
        (1.207, 0.914),
        (1.113, 0.876),
        (0.584, 0.804),
        (-0.512, 0.714),
        (-1.001, 0.642),
        (-1.093, 0.616),
        (-1.139, 0.568),
        (-1.273, 0.407),
        (-1.812, -0.393),
        (-1.844, -0.425),
        (-1.837, -0.508),
        (-1.764, -0.573),
        (-1.05, -0.969),
        (-0.964, -0.986),
        (-0.57, -0.96),
        (0.697, -0.883),
        (0.835, -0.858),
        (1.363, -0.619),
        (1.478, -0.555),
        (1.577, -0.504),
        (1.591, -0.461),
        (1.549, -0.396),
        (1.404, -0.238),
    ]
    # Wrap the diffuser around the apron with a rolled silver foot.
    def ring(y, inset):
        return [(x * (1 - inset / 1.55), y, z * (1 - inset)) for x, z in contour]

    profile = [(0.649, 0.019), (0.654, 0.006), (0.664, 0),
               (0.85, 0), (0.864, 0.004), (0.875, 0.016)]
    for low, high, paint in zip(profile, profile[1:], ["silver", "lampRim", "lampApron", "lampApron", "lampRim"]):
        lower, upper = ring(*low), ring(*high)
        for i in range(len(contour)):
            face(paint, [lower[i-1], upper[i-1], upper[i], lower[i]])
    face("joint", ring(*profile[0]))
    opal = kit.extrude(contour, 0.023, 0.011, "xz", (0, 0.879, 0))
    bmesh.ops.delete(opal, geom=[f for f in opal.faces if f.normal.y < -.99], context="FACES")
    # Subdivide the diffuser where the six backlight bays overlap.
    for axis, cuts in [
        (0, (-1.10, -.76, -.46, 0, .48, .8, 1.075)),
        (2, (-.57, -.36, 0, .39, .58)),
    ]:
        normal = Vector((0, 0, 0))
        normal[axis] = 1
        for cut in cuts:
            bmesh.ops.bisect_plane(
                opal, geom=[*opal.verts, *opal.edges, *opal.faces], plane_co=normal * cut, plane_no=normal, dist=0.00001
            )
    put("lampTable", opal)
    for sign in (-1, 1):
        box("frame", sign * 0.702, 0.324, 0, 0.15, 0.638, 0.326, 0.023)
        box("alloy", sign * 0.702, 0.049, 0, 0.283, 0.098, 0.555, 0.0)
        box("hull", sign * 0.702, 0.646, 0, 0.525, 0.081, 0.75, 0.018)
        for side in (-1, 1):
            spin("silver", sign*.702, .097, side*.211, [(.034,0),(.034,.5275)],24)
            spin("joint", sign*.702, .097, side*.211, [(0,0),(.043,0),(.043,.042)],24)
    box("slate", 0, 0.398, 0, 1.38, 0.22, 0.225, 0.026)
    light(0, 1.04, 0, 18, (2.48, 1.12), (0, 1, 0))
    light(0, 1.4, 0.34, 20, (2.47, 0.34), (0, -1, -0.67))
    light(-0.88, 0.94, 0.774, 0.55, (0.483, 0.254), (0, -0.7, -1), (0.36, 0.61, 1))
    light(0, 0.528, 1.43, 6, (2.4, 0.199), (0, 0, -1), (0.69, 0.78, 1))
    # Luminous bays in the ceiling reflect across the milk-glass top.
    for x in (-1.13, -0.31, 0.58):
        light(x, 2.23, -1.166, 3, (0.147, 0.235), (0, -1, 0.38), (0.82, 0.97, 1))
    light(-0.96, 0.382, 0.517, 6, (0.77, 0.225), (0, -0.3, -1), (0.85, 0.95, 1))
    settings = []
    for i, seat_x in enumerate((-0.76, 0.09, 1.016)):
        for j, direction in enumerate((-1, 1)):
            zz = ((-0.746, -0.597, -0.489), (0.485, 0.518, 0.589))[j][i]
            x = ((-0.501, 0.026, 0.82), (-0.454, 0.338, 1.107))[j][i]
            settings.append((x, zz, 0.139))
            spin(
                "ceramicGlaze",
                x,
                0.891,
                zz,
                [(.103,0),(.131,.024),(.135,.064),(.129,.065),(.116,.017),(0,.017)],
                24,
            )
            cup = ((-0.64, 0.528, 1.14), (-0.826, 0.582, 1.27))[j][i]
            cup_z = ((-0.404, -0.306, -0.337), (0.075, 0.185, 0.253))[j][i]
            # All six 144 mm travel lids clear all six 270 mm dishes.
            settings.append((cup, cup_z, 0.073))
            spin(
                [["tinIvory", "tinGraphite", "tinIvory"], ["tinIvory", "tinRed", "tinGraphite"]][j][i],
                cup,
                0.891,
                cup_z,
                [(.054,.014),(.067,.114)],
                24,
            )
            spin("silver",cup,1.004,cup_z,[(.067,.001),(.068,.01)],24)
            # The foot grows into the tapered body at 14 mm.
            spin("rubber",cup,.8905,cup_z,[(.046,0),(.054,.0145)],24)
            spin("ink",cup,.891,cup_z,[(.068,.123),(.072,.14),(.069,.151),(0,.151)],24)
            # Two layers of folded cloth with a raised fold and a narrow cuff.
            fold = ((-0.836, 0.338, 0.558), (-0.813, 0.048, 0.754))[j][i]
            if j and i == 0:
                # The loose corner has a stitched return, with the turned
                # edge in contact with the table and the inner roll.
                laps = []
                for t in (0,.56,1):
                    u = fold-.084+.009*t
                    corner_z = .398+.14*t
                    laps.append([(u+dx,.8905+dy,corner_z+dz) for dx,dy,dz in
                                 ((0,0,0),(.001,.006,0),(.01,.009,.004),
                                  (.072,.011,-.029),(.188,.005,-.067),(.188,0,-.067))])
                for a,b in zip(laps,laps[1:]):
                    for k in range(1,len(a)):
                        face("clothThread" if k==2 else "clothWeave",[a[k-1],a[k],b[k],b[k-1]])
                for row in (laps[0],laps[-1]):
                    face("clothWeave",row)
            z = ((-0.751, -0.618, -0.52), (0.503, 0.534, 0.584))[j][i]
            # Drape a doubled hem over a bias fold. Vary the crease depth
            # down the length and ease both corners inward at the exposed ends.
            cloth = bmesh.new()
            rows = []
            for row, dz in enumerate((-.109, -.031, .107)):
                section = [(-.088,0),(-.094,.007),(-.093,.017),(-.087,.024),
                           (-.063,.029),(-.035,.032),(-.023,.022),(-.014,.026),
                           (.064,.03),(.088,.026),(.094,.018),(.092,.009),
                           (.081,.005),(-.057,.005)]
                strip = []
                for u,v in section:
                    lift = .004*sin(i+j+u*47+row*2) + (.005 if row==1 else 0)
                    strip.append(cloth.verts.new((fold+u*(1 if row==1 else .96)+dz*.036,
                                 .8905+v+lift*min(1,v/.019), z+dz+.006*cos(31*u+i+row))))
                rows.append(strip)
            for a,b in zip(rows,rows[1:]):
                for k in range(len(a)):
                    cloth.faces.new([a[k-1],a[k],b[k],b[k-1]])
            for cap in (rows[0],rows[-1]):
                cloth.faces.new(cap)
            if not j and i==0:
                # A second turned corner. Pinch the flap against the bias
                # across the near end and curl the folded point downward.
                p,q,r = (rows[0][t].co.copy() for t in (3,6,9))
                p.y += .0005
                q.y += .0005
                r.y += .0005
                lobe = rows[1][7].co.copy()
                lobe.y += .001
                a,b = p.lerp(lobe,.56),r.lerp(lobe,.56)
                a.y += .014
                b.y += .012
                mid = q.lerp(lobe,.54)
                mid.y += .019
                for u,v,vv,uu in ((p,q,mid,a),(q,r,b,mid)):
                    face("clothWeave",[u,v,vv,uu])
                    face("clothWeave",[uu,vv,lobe])
                face("clothThread",[p,a,a+Vector((.002,.0007,0)),p+Vector((.002,.0007,0))])
            bmesh.ops.recalc_face_normals(cloth, faces=list(cloth.faces))
            # Follow the rolled margin with a lighter woven selvage.
            for a,b in zip(rows,rows[1:]):
                p,q = a[3].co, b[3].co
                offset = Vector((.003,.0008,0))
                face("clothThread",[p,q,q+offset,p+offset])
            put("clothWeave",cloth,s=62)
            for t in (-1, 1):
                a = x + t * (0.208 if j else 0.172)
                # Keep the cloth clear of the cutlery.
                if i == 1 and not j:
                    a = -.167 if t < 0 else .201
                if i == 2 and not j:
                    a = .675 if t < 0 else 1.018
                if i == 2 and j:
                    a = .921 if t < 0 else 1.304
                if j and i == 0:
                    a = -0.633 if t < 0 else -0.289
                if j and i == 1:
                    a = 0.172 if t < 0 else 0.58
                face("alloy", [(a+dx,.8987,z+direction*dz) for dx,dz in
                               ((-.004,-.083),(-.007,.08),(-.004,.092),(.004,.092),(.007,.08),(.004,-.083))])
                bar("alloy", a, 0.8945, z+direction*.009, 0.010, 0.008, 0.166)
                if t < 0:
                    bar("alloy", a, .895, z-direction*.077, .023, .008, .015)
                    for u in range(4):
                        # Ground the four tapered tines against the table and sink the roots into the neck.
                        px = a + .006*(u-1.5)
                        face("silver",[(px+dx,.898-h,z-direction*dz) for dx,h,dz in
                                       ((-.002,0,.082),(.002,0,.082),(.001,.0075,.118),(-.001,.0075,.118))])
                else:
                    face("silver",[(a+dx,.896-h,z-direction*dz) for dx,h,dz in
                                   ((-.004,0,.019),(.015,.004,.019),(.015,.0055,.095),(.009,.0055,.109),(-.004,0,.109))])
            x = seat_x
            node = "stool_" + str(2 * i + j + 1)
            seat = direction * (0.868 + 0.108 * x if j else 0.853)
            if i == 0 and j == 1:
                x, seat = -1.06, -0.025
            rod("frame", x, 0.269, seat, 0.043, 0.316, q=24, n=node)
            spin(
                "alloy",
                x,
                0,
                seat,
                [(0, 0.004), (0.142, 0.004), (0.136, 0.036), (0.045, 0.118)],
                24,
                n=node,
            )
            spin(
                "alloy",
                x,
                0,
                seat,
                [(0.024, 0.421), (0.178, 0.471), (0.1846, 0.491), (0.181, 0.505)],
                24,
                n=node,
            )
            spin(
                "rubber",
                x,
                0,
                seat,
                [(0.173, 0.505), (0.179, 0.52), (0.167, 0.553), (0.138, 0.561), (0, 0.565)],
                24,
                n=node,
            )
            # Retain the original rim support points on the rotated stool.
            # Subdivide away from the four extrema to preserve the game boxes.
            rim=bmesh.new()
            angles=sorted([i*tau/16 for i in range(16)]+[radians(38.1+45*i) for i in range(8)])
            bands=[[rim.verts.new((x+.186*sin(t),y,seat+.186*cos(t))) for t in angles]
                   for y in (.49125,.50075)]
            for k in range(24):
                rim.faces.new([bands[0][k-1],bands[0][k],bands[1][k],bands[1][k-1]])
            put("silver",rim,node,55)
            anchor = (-0.701, -0.207) if i == 0 and j == 1 else (x, 0.425 * direction)
            # Swage the round brace into the existing underside sockets.
            # The mating planes are the installed mesh's extrema in room metres.
            path = [(x+(anchor[0]-x)*t, height, seat+(anchor[1]-seat)*t)
                    for t,height in ((0,.41),(.34,.307),(.56,.311),(.93,.458),(1,.649))]
            brace = kit.tube(path, .033, 24, 1)
            axis, stop = ((2,5.31640625), (0,.656494140625), (2,5.087646484375),
                          (2,4.331787109375), (2,4.838623046875), (2,4.08251953125))[2*i+j]
            outward = -1 if not j or i==0 else 1
            plane = max(outward*game(O + A@v.co)[axis] for v in brace.verts)
            offset = A.transposed() @ Vector((-1,0,0) if axis==0 else (0,0,-1))
            for v in brace.verts:
                v.co += offset * (stop - outward*plane) * min(1,max(0,(v.co.y-.4)/.2))
            bmesh.ops.delete(brace,geom=[f for f in brace.faces if len(f.verts)>4],context="FACES")
            put("alloy",brace,node,60)
    wall()
    return settings


place_settings = island()
# Test all plate / cup envelopes in the same local plane used by the table bake.
for i, (x, z, radius) in enumerate(place_settings):
    for u, v, other in place_settings[:i]:
        assert math.hypot(x-u, z-v) >= radius + other, "Crowded setting"


# Structural shell. A full width passage visible through the wide port arch.
xl, xr = -4.68, 2.44
H = 2.56


def portal(lo, hi, d, t, wid, lamp=True):
    outline = [
        (lo, 0),
        (lo, 1.945),
        (lo + 0.029, 2.051),
        (lo + 0.114, 2.137),
        (lo + 0.417, 2.285),
        (hi - 0.417, 2.285),
        (hi - 0.114, 2.137),
        (hi - 0.029, 2.051),
        (hi, 1.945),
        (hi, 0),
        (hi + wid, 0),
        (hi + wid, H),
        (lo - wid, H),
        (lo - wid, 0),
    ]
    put("hull", kit.extrude(outline, t, 0.012, "xy", (0, 0, d)))
    for x in (lo - 0.073, hi + 0.073):
        slab("frame", x, 1.01, d + t / 2 + 0.004, 0.126, 1.97, 0.016, 0.03)
        if lamp:
            slab("ink", x, 1.016, d + t / 2 + 0.015, 0.059, 1.761, 0.02, 0.023)
            slab("lampWhite" if hi > 1 else "lampIce", x, 1.016, d + t / 2 + 0.027, 0.029, 1.719, 0.012, 0.012)
            light(x, 1.15, d + t / 2 + 0.081, 11, (0.06, 1.65), (0, 0, 1))


def runs(lo, hi, height=2.4):
    n = math.ceil((hi - lo) / 1.32)
    step = (hi - lo) / n
    for i in range(n):
        x = lo + step * (i + 0.5)
        bar("panel_map", x, height / 2, -0.057, step - 0.005, height, 0.112)
        for y, h in [(0.48, 0.702), (1.551, 1.339)]:
            slab("joint", x, y, 0.002, step - 0.067, h, 0.006, 0.073)
            slab("frame", x, y, 0.014, step - 0.085, h - 0.018, 0.029, 0.068)
            slab("panel_map", x, y, 0.032, step - 0.14, h - 0.065, 0.011, 0.057)
            if y > 1:
                loop("red", x, y, 0.039, step - 0.17, h - 0.095, 0.055, 0.002)
                grip(x - step * 0.305, y, 0.043, 0.012, 0.247)
                bar("joint", x + 0.165, y + 0.47, 0.04, 0.151, 0.076, 0.005)
                for j in range(3):
                    bar("slate", x + 0.159, y + 0.49 - j * 0.016, 0.047, 0.113 - j * 0.022, 0.005, 0.003)
        box("hull", x, 0.118, 0.093, step, 0.236, 0.21, 0)
        bar("lampStrip", x, 0.241, 0.139, step - 0.05, 0.023, 0.077)
        light(x, 0.285, 0.23, 3, (step - 0.1, 0.05), (0, -0.7, 1))
        bar("hull", x, 2.32, 0.028, step, 0.234, 0.234)
        bar("lampStrip", x, 2.24, 0.147, step - 0.1, 0.038, 0.006)
        for dx in [-0.5, 0.5] if i == 0 else [0.5]:
            bar("hull", x + dx * step, 1.24, 0.042, 0.073, 2.48, 0.071)


# Entry and lateral passage
wall(X, L, 180)
runs(-3.59, -0.62)
runs(0.62, 3.53)
portal(-0.62, 0.62, 0, 0.185, 0.176)
wall(-2.31, 0, 90)
runs(-L, -8.68)
portal(-8.68, -3.015, 0, 0.228, 0.268, False)
wall()
bar("panel_map", -2.766, 1.28, 2.761, 0.981, H, 0.502)
bar("hull", -2.242, 1.28, 1.632, 0.06, H, 2.698)
bar("hull", -3.547, 2.474, 2.916, 2.31, 0.168, 0.17)
wall(xl, 0, 90)
runs(-L, -8.15)
bar("hull", -5.10, 1.28, -0.053, 3.30, H, 0.106)
bar("panel_map", -3.075, 1.28, -0.056, 0.65, H, 0.11)
# Join the recessed cargo jamb to the first lighting bay.
bar("joint", -3.093, 1.28, 0.061, 0.671, H, 0.122)
slab("panel_map", -3.095, 1.33, 0.14, 0.621, 0.75, 0.038, 0.065)
for sign in (-1, 1):
    y = 1.335 + 0.401 * sign
    profile = [(0.11, y), (0.31, y), (0.31, y + sign * 0.2), (0.15, y + sign * 0.42), (0.11, y + sign * 0.42)]
    put("frame", kit.extrude(profile, 0.662, 0, "zy", (-3.094, 0, 0)))
    bar("lampBelt", -3.114, y + sign * 0.145, 0.313, 0.573, 0.058, 0.006)
    light(-3.114, y + sign * 0.145, 0.36, 7, (0.55, 0.09), (0, sign, 1))
bar("hull", -3.088, 0.26, 0.174, 0.66, 0.52, 0.348)
bar("hull", -3.088, 2.35, 0.18, 0.66, 0.42, 0.36)
wall(xr, 0, -90)
runs(6.53, L)
bar("frame", 3.35, 1.236, 0, 0.493, 2.472, 0.14)
bar("frame", 6.323, 1.236, 0, 0.426, 2.472, 0.14)
wall()
bar("ink", -1.12, -0.069, L / 2, 7.18, 0.095, L)
for x0, x1 in [(xl, -2.31), (-2.31, xr)]:
    for i in range(6):
        for j in range(3):
            step = (x1 - x0) / 3
            box(
                "plate_map",
                x0 + (j + 0.5) * step,
                -0.014,
                (i + 0.5) * L / 6,
                step - 0.007,
                0.028,
                L / 6 - 0.007,
                0,
            )
bar("panel_map", -1.12, H + 0.037, L / 2, 7.2, 0.074, L)
bar("hull", -0.44, 1.28, -0.153, 3.42, H, 0.084)
bar("frame", ex + 0.19, 1.28, 2.44, 0.34, H, 1.956)
bar("frame", 2.271, 1.28, 3.344, 0.357, H, 0.441)
bar("frame", 2.13, 1.28, 3.133, 0.245, H, 0.311)
for z in (2.96, 6.38):
    wall(0, z)
    if z < 4:
        portal(-2.322, 2.051, 0, 0.231, 0.215, False)
    else:
        bar("hull", 0, 2.42, 0, 4.5, 0.25, 0.23)
    if z > 4:
        bar("lampStrip", -0.432, 2.287, 0.004, 1.104, 0.024, 0.159)
        light(-0.432, 2.235, 0, 39, (1.219, 0.16))
    for side in [1.796] if z < 4 else []:
        bar("frame", side, 1.088, 0.019, 0.069, 2.176, 0.232)
wall()
for z in (0.36, 1.69, 2.83, 4.55, 6.31, 7.67, 8.984):
    bar("frame", -0.032, 2.463, z, 4.54, 0.192, 0.138)
    for x in (-1.246, 0, 1.247):
        bar("panel_map", x, 2.416, z, 0.089, 0.103, 1.53)
for z in (0.994, 2.244, 3.69, 5.441, 7.085, 8.285):
    for x in (-1.658, -0.62, 0.62, 1.658):
        bar("joint", x, 2.483, z, 0.962, 0.095, 1.111)
        for i in range(26 if z < 6 else 10):
            u = x + (i - 12.5) * 0.0354 if z < 6 else x + (i - 4.5) * 0.093
            face(
                "frame",
                [
                    (u + dx, 2.434, z + dz)
                    for dx, dz in ((-0.008, -0.537), (0.008, -0.537), (0.008, 0.537), (-0.008, 0.537))
                ],
            )
    bar("frame", -0.41, 2.402, z, 0.868, 0.067, 0.459)
    bar("slate", -0.41, 2.369, z, 0.789, 0.022, 0.395)
# Grille separators, perimeter flange and small mounting discs.
for z in (3.69, 5.441):
    for x in (-1.64, -0.618, 0.618, 1.64):
        for s in (-1, 1):
            bar("slate", x, 2.425, z + 0.516 * s, 0.968, 0.004, 0.014)
    for x in (-1.24, 0, 1.24):
        for dz in (-0.471, 0.471):
            rod("slate", x, 2.361, z + dz, 0.013, 0.006, q=6)
light(-0.51, 2.302, 4.93, 13, (2.12, 0.68), (0, 1, 0.34), (0.62, 0.74, 0.84))
light(0.05, 2.315, 7.21, 7, (2.15, 0.55), (0, 1, 0.13))
for z in (3.84, 5.55, 8.37):
    bar("frame", -3.55, 2.386, z, 2.3, 0.275, 0.262)
    bar("lampStrip", -3.473, 2.273, z, 0.485, 0.019, 0.099)
    light(-3.473, 2.231, z, 21, (0.682, 0.13))
light(-0.31, 2.216, 4.49, 24, (1.25, 0.75), (0.12, 0.7, -1), (0.79, 0.91, 1))
bar("joint", -1.167, 2.34, 4.416, 0.918, 0.104, 0.184)
bar("lampStrip", -1.167, 2.279, 4.416, 0.802, 0.018, 0.095)
light(-1.167, 2.237, 4.416, 28, (0.776, 0.14))
# Slotted centre grille and transverse illuminated cornice, frame 35.
for z in (5.441, 7.085):
    bar("ink", -0.41, 2.351, z, 0.782, 0.019, 0.305)
    for i in range(11):
        v = z+.026*(i-5)
        for low, high in ((-.005, 0), (0, .005)):
            face("alloy", [(x,2.329 if d==0 else 2.342,v+d)
                           for x,d in ((-.82,low),(0,low),(0,high),(-.82,high))])
    for x in (-0.824, 0.004):
        bar("alloy", x, 2.34, z, 0.015, 0.017, 0.361)
for z in (7.39,):
    bar("ink", -0.08, 2.367, z, 1.729, 0.065, 0.208)
    bar("lampStrip", -0.08, 2.327, z, 1.685, 0.013, 0.101)
    for x in (-0.777, -0.365, 0.042, 0.454):
        bar("frame", x, 2.337, z + 0.067, 0.051, 0.035, 0.025)
        rod("alloy", x, 2.333, z + 0.084, 0.008, 0.009, "z", 7)
    light(-0.255, 2.265, z, 28, (1.6, 0.14))


def cornice(start, length):
    x = start + length / 2
    bar("hull", x, 2.223, 0.089, length, 0.227, 0.261)
    bar("frame", x, 2.144, 0.221, length, 0.045, 0.026)
    grip(x, 2.269, 0.224, 0.583, 0.01)
    for sign in (-1, 1):
        bar("slate", x + sign * 0.29, 2.272, 0.227, 0.056, 0.03, 0.022)
        rod("joint", x + sign * 0.306, 2.27, 0.244, 0.006, 0.008, "z", 6)
    for at in (start + 0.173, start + length - 0.167):
        spin("ink", at, 2.104, .238, [(0,0),(.044,0),(.044,.022)],24)
        rod("lampDot", at, 2.102, 0.248, 0.031, 0.007, q=24)
        light(at, 2.068, 0.28, 5, (0.142, 0.142), (0, -1, -0.56), (0.66, 0.8, 1))


cornice(-l, l + w)
wall(w, 0, -ang)
cornice(0, 2)
wall(ex, ez, -90)
cornice(0, end - ez)
wall(-l, 0, 90)
cornice(-1.49, 1.49)
wall()

# Starboard screen
wall(2.35, 5.25, -90)
# Inclined lower edge follows the lightbox. Solid sides tuck behind the fascia.
put(
    "displaySteel",
    kit.extrude([(-0.805, 1.267), (0.805, 1.292), (0.805, 2.4615), (-0.805, 2.4615)], 0.166, 0, "xy", (0, 0, -0.085)),
)
put(
    "frame",
    kit.extrude([(-0.805, 1.256), (0.805, 1.304), (0.805, 1.326), (-0.805, 1.278)], 0.04, 0, "xy", (0, 0, 0.008)),
)
for i in range(4):
    x0 = -0.805 + i * 0.4025
    for v in [0.13, 0.87]:
        rod("slate", x0 + v * 0.4025, 1.291 + 0.030 * x0, 0.029, 0.004, 0.006, "z", 6)
slab("ink", 0.01, 1.753, 0.003, 1.345, 0.610, 0.019, 0.009)


def screen(m, x, y, wid, h, z=0.017):
    bar(m, x, y, z, wid, h, 0.003, "screen_wall")


screen("screen", 0.01, 1.753, 1.333, 0.598, 0.015)
screen("screenFeed", -0.158, 1.736, 0.877, 0.518)
for a in (-1, 1):
    screen("screenPale", -0.158, 1.736 + 0.259 * a, 0.877, 0.004, 0.021)
    screen("screenPale", -0.158 + 0.4385 * a, 1.736, 0.004, 0.518, 0.021)
screen("screenAqua", -0.57, 2.009, 0.153, 0.006, 0.021)
for i in range(7):
    screen("screenPale", 0.365, 1.989 - i * 0.031, 0.112, 0.023, 0.019)
    if 0 < i < 5:
        screen("screenGrid", 0.365, 1.989 - i * 0.031, 0.108, 0.019, 0.023)
for j in range(4):
    for i in range(3):
        x, y = 0.454 + 0.054 * i, 1.946 - 0.045 * j
        for a in range(10):
            face(
                "screenAqua",
                [
                    (x + r * cos(t * tau / 10), y + r * sin(t * tau / 10), 0.022)
                    for r, t in [(0.011, a), (0.016, a), (0.016, a + 1), (0.011, a + 1)]
                ],
                "screen_wall",
            )
for j in range(4):
    screen("screenAqua", 0.365, 1.509 + j * 0.072, 0.107, 0.045, 0.018)
screen("screenPale", 0.507, 1.717, 0.141, 0.016, 0.026)
light(0, 1.73, 0.073, 76, (1.25, 0.56), (0, 0, 1), (0.23, 0.68, 1))
light(0, 1.12, -0.095, 3, (1.4, 0.18))
wall()

# Bladder packs, edge clamps, refill bottles
wall(w, 0, -ang)
for i in range(2):
    for y in (1.322, 1.742):
        x = 0.243 + i * 0.14
        # Fold the front corners above the rolled lip of the shelf.
        case = bevel(.128,.287,.014)
        for a,b in zip(case,case[1:]+case[:1]):
            face("slate",[(x+u,y+.145+v,d) for (u,v),d in ((a,.059),(b,.059),(b,.293),(a,.293))])
        for d in (.059,.293):
            face("slate",[(x+u,y+.145+v,d) for u,v in case])
        slab("joint", x, y + 0.149, 0.302, 0.103, 0.249, 0.024, .014)
        for j in (-1, 1):
            # Spring bail pivots on a steel saddle. Fold the thumb end
            # away from the pack and curl it back under the release lip.
            cy = y + .144 + j*.098
            bar("ink",x,cy,.314,.084,.034,.008)
            for end in (-1,1):
                face("joint",[(x+u,cy+end*.017,d) for u,d in
                              ((-.042,.313),(.042,.313),(.042,.318),(-.042,.318))])
            profile = [(-.018,.314),(-.018,.328),(-.012,.338),(.008,.346),
                       (.013,.344),(.020,.352),(.023,.347),(.016,.337),
                       (-.008,.327),(-.009,.314)]
            put("blue",kit.extrude([(d,cy+j*u) for u,d in profile],.051,0,"zy",(x,0,0)),s=52)
            # A pair of bent retaining ears bears on the tongue.
            for side in (-1,1):
                for (a,d),(b,e) in zip([(.034,.317),(.030,.329)],[(.030,.329),(.024,.332)]):
                    face("silver",[(x+side*u,cy+j*h,z) for u,z,h in
                                   ((a,d,-.016),(a,d,-.009),(b,e,-.009),(b,e,-.016))])
            face("silver",[(x+u,cy+j*v,d) for u,v,d in
                           ((-.018,.016,.3489),(.018,.016,.3489),(.018,.019,.3525),(-.018,.019,.3525))])
        grip(x, y + 0.14, 0.314, 0.014, 0.119, 0.008)
stock = [
    (0.411, 1.319, 0.045),
    (0.515, 1.319, 0.05),
    (0.505, 1.74, 0.048),
    (0.622, 1.74, 0.04),
    (0.39, 1.74, 0.037),
]
for x,y,r in stock:
    # Smoked bottle, cold reflection stripe and wraparound stock label.
    # Match the cut cap diameter to the final neck ring.
    spin("alloy", x, y, .197, [(r,0),(r,.176),(r*.49,.208),(r*.49,.257)],24)
    def wrap(paint, lo, hi, bottom, top):
        for j in range(lo,hi):
            face(paint,[(x+(r+.0006)*sin(tau*k/24),y+h,.197+(r+.0006)*cos(tau*k/24))
                        for k,h in ((j,bottom),(j+1,bottom),(j+1,top),(j,top))])
    wrap("pearl",-3,4,.036,.115)
    wrap("red",-3,4,.115,.134)
    wrap("silver",4,5,.012,.168)
    for j in range(3):
        span = .036-j*.006
        face("slate",[(x+u,y+.065-.006*j+h,.1981+r*cos(u/r))
                      for u,h in ((-span/2,0),(0,0),(span/2,0),(span/2,.002),(0,.002),(-span/2,.002))])
    spin("frame",x,y+.257,.197,[(r*.49,0),(r*.58,.023),(0,.023)],24)
bar("lampStrip", 0.365, 1.711, 0.219, 0.595, 0.008, 0.165)
wall(ex, ez, -90)
for u in [1.224, 0.974]:
    pipe("alloy", [(u, .957, .118), (u, .966, .394), (u, 1.122, .396), (u, 1.119, .313)], .006, 24, 1)
spin(
    "pearl",
    1.099,
    1.118,
    0.309,
    [(0, 0), (0.125, 0), (0.148, 0.009), (0.150, 0.045), (0.146, 0.045), (0.139, 0.012), (0, 0.012)],
    28,
)
wall(2.35, 5.25, -90)


# Subdivide the wash for the shadows cast by each tied bundle.
def lip(t, back):
    y = 1.154 + 0.042 * t if back else 1.254 + 0.032 * t
    return (-0.805 + 1.61 * t, y, -0.206 if back else 0.030)


for i in range(32):
    u, v = i / 32, (i + 1) / 32
    face("lampWash", [lip(u, False), lip(u, True), lip(v, True), lip(v, False)])
put(
    "lampHerb",
    kit.extrude([(-0.794, 0.88), (0.794, 0.88), (0.794, 1.197), (-0.794, 1.157)], 0.016, 0, "xy", (0, 0, -0.214)),
)
light(0, 1.065, -0.157, 0.24, (1.5, 0.282), (0, 0, -1), (0.28, 0.65, 1))
bar("joint", 0, 1.125, -.238, 1.30, .026, .034)
bar("lampShelf", 0, 1.125, -0.255, 1.28, 0.018, 0.01)
light(0, 1.178, 0.018, 5.1, (1.48, 0.091), (0, -1, -0.34), (0.36, 0.8, 1))
light(0, 1.17, 0.21, 0.8, (1.41, 0.103), (0, -0.74, -1), (0.298, 0.745, 1))
for side in (-1, 1):
    bar("slate", side * 0.79, 1.102, -0.121, 0.012, 0.138, 0.168)
    bar("silver", side * 0.77, 1.315, 0.024, 0.007, 0.024, 0.006)
for sign in [-1, 1]:
    bar("frame", sign * 0.794, 0.839, -0.169, 0.031, 0.75, 0.191)
    for y in (1.313, 1.733, 2.167):
        rod("alloy", sign * 0.742, y, 0.004, 0.009, 0.013, "z", 7)
        rod("ink", sign * 0.742, y, 0.012, 0.004, 0.004, "z", 5)
    bar("joint", sign * 0.982, 1.36, -0.14, 0.342, 1.76, 0.111)
    for j in range(14):
        bar("hull", sign * 0.982, 0.54 + 0.126 * j, -0.087, 0.342, 0.116, 0.006)
        # The upper face of each lip remains visible at the low screen angle.
        y = 0.59 + 0.126 * j
        face("slate", [(sign * 0.982 + u, y + h, d) for u, h, d in
                       ((-0.169, 0, -0.091), (0.169, 0, -0.091), (0.169, 0.01, -0.062), (-0.169, 0.01, -0.062))])
    # Screen service handles bridge the depth of the vent on two mounting ears.
    for level in (1.228, 1.794):
        bar("frame",sign*.85,level,-.039,.047,.048,.093)
    grip(sign * 0.85, 1.511, 0.005, 0.02, 0.566)
bar("slate", 0, 0.466, -0.082, 1.588, 0.13, 0.315)
# Edge gasket beneath the angled steel fascia and light catching the flutes.
for side in (-1, 1):
    bar("alloy", side * 0.807, 1.713, -0.008, 0.012, 0.851, 0.022)
    light(side * 0.92, 1.758, 0.041, 0.012, (0.102, 0.824), (0, 0, -1))
bar("joint", 0, 1.113, -0.221, 1.56, 0.017, 0.079)
for sign in (-1, 1):
    for y in (1.333, 1.621, 1.934, 2.171):
        rod("silver", sign * 0.741, y, 0.0105, 0.004, 0.005, "z", 6)
    bar("frame", sign * 0.639, 1.506, 0.007, 0.014, 0.018, 0.006)
    bar("ink", sign * 0.79, 1.171, -0.099, 0.016, 0.019, 0.207)
# Hang twisted sprays from the slope of the light panel. A raised midrib
# splits the lamina and the two margins roll away at unequal angles.
rng = np.random.default_rng(37)
for i in range(10):
    x = (i - 4.5) * .166 + .027 * sin(i * 3.76)
    # Crimped hanger joins the back row of the wash. Vary the length
    # of the ties and spread the crown in front of the longer pendants.
    t = .5 + x/1.61
    socket = Vector(lip(t, True)).lerp(Vector(lip(t,False)), .34)
    tie = socket + Vector((.008*sin(i*1.6), -.012 - .031*(.5+.5*sin(3.7*i)), .005))
    cord = Vector((.0017,0,0))
    socket.y += .001
    face("frame", [socket-cord, tie-cord, tie+cord, socket+cord])
    face("joint", [(socket.x+a,socket.y+b-.002,socket.z+.0005)
                   for a,b in ((-.007,.002),(-.003,-.008),(.003,-.008),(.007,.002))])
    for j in range(4):
        phi = i*1.43 + j*tau/4 + .28*cos(5*i-j)
        u = (.092 + .032*cos(2.1*i+j))*cos(phi)
        end = tie + Vector((u, -.024-.033*sin(phi*3), .049*sin(phi)))
        blade("leaf" if j%2 else "sage", tie, end, .017+.005*sin(i*2+j), phi*.52)
    # Splay two short leaflets from the collar to soften the exposed tie.
    for turn in (-1,1):
        end = tie + Vector((.059*turn, .019+.008*cos(3*i), -.027))
        blade("sage", tie, end, .013, .35*turn)
    for j in range(6):
        a = j * 2.4 + i*1.14 + rng.uniform(-.32, .32)
        length = rng.uniform(.071, .149)
        fall = rng.uniform(.085, .183)
        spread = length*cos(a)
        # Keep the outer sprays inside the end cheeks.
        run = Vector((max(-.731-x,min(.731-x,spread)), -fall, length*sin(a)*.42))
        stem = Vector((.0016, 0, 0))
        face("mossDeep", [tie-stem, tie+run-stem, tie+run+stem, tie+stem])
        for k in range(3):
            root = tie + run * (.04 + .48*k)
            angle = a + (-1)**k * rng.uniform(.54, 1.43)
            reach = rng.uniform(.035, .068)
            tip = root + Vector((reach*cos(angle), -rng.uniform(.012, .046), reach*sin(angle)*.49))
            tip.x = max(-.753,min(.753,tip.x))
            width = rng.uniform(.013, .023)
            blade(rng.choice(["mossDark", "leaf", "mossDeep", "sage", "sprig"]),
                  root, tip, width, sin(angle)*.92 + rng.uniform(-.52,.52))

wall()

# Cut stock strokes for the small labels. Strings and strips share a plane.
alphabet = {
    "A": "06782 35",
    "B": "0685320 35",
    "C": "8602",
    "D": "06820",
    "E": "8602 35",
    "F": "068 35",
    "G": "860254",
    "H": "06 28 35",
    "I": "68 71 02",
    "J": "6820",
    "K": "06 38 32",
    "L": "602",
    "M": "06782",
    "N": "0628",
    "O": "06820",
    "P": "06853",
    "Q": "06820 42",
    "R": "06853 42",
    "S": "863520",
    "T": "68 71",
    "U": "6028",
    "V": "618",
    "W": "60428",
    "X": "62 08",
    "Y": "648 41",
    "Z": "6802",
    "0": "06820",
    "1": "71",
    "2": "685302",
    "3": "6820 35",
    "4": "635 82",
    "5": "863520",
    "6": "860253",
    "7": "681",
    "8": "06820 35",
    "9": "53682",
    "-": "35",
    " ": "",
    "А": "0628 35",
    "В": "06385632",
    "И": "6082",
    "О": "06820",
    "Ж": "62 08 71",
    "Т": "68 71",
    "Р": "06853",
    "Н": "06 28 35",
    "С": "8602",
    "Ь": "60253",
    "М": "06782",
    "Д": "01682",
    "Е": "8602 35",
}


def letters(m, label, x, y, h, z, n="galley", fat=0.137, barrel=None):
    bm = bmesh.new()

    def at(i):
        return Vector((x + int(i) % 3 * h * 0.278, y + int(i) // 3 * h * 0.5))

    for ch in label:
        for run in alphabet[ch].split():
            # A continuous stroke needs one rectangle through every straight run.
            path = []
            for digit in run:
                if len(path) >= 2:
                    a, b = at(path[-2]), at(path[-1])
                    if (b-a).dot(at(digit)-b) > 0 and abs((b-a).cross(at(digit)-b)) < 1e-10:
                        path.pop()
                path.append(digit)
            run = path
            for a, b in zip(run, run[1:]):
                p, q = at(a), at(b)
                if p == q:
                    continue
                s = (q - p).normalized() * (fat * h / 2)
                t = Vector((-s.y, s.x))
                bm.faces.new([bm.verts.new((*u, z)) for u in [p - s - t, q + s - t, q + s + t, p - s + t]])
        x += h * 0.803
    if barrel:
        centre, radius = barrel
        for v in bm.verts:
            v.co.z = .1981 + math.sqrt(radius**2 - (v.co.x-centre)**2)
    put(m, bm, n)


# Every mobile indicator is embedded in the face node for display replacement.
wall()
letters("slate", "KEEP THIS", 0.392, 1.958, 0.017, 0.021)
letters("slate", "AREA CLEAN", 0.386, 1.929, 0.017, 0.021)
for i in range(2):
    x = -1.05 + 0.264 * i
    letters("pearl", "0" + str(i + 1), x - 0.027, 1.967, 0.021, 0.096, "screen_tap_" + str(i + 1))
wall(w, 0, -ang)
for i in range(2):
    x = 0.463 + 0.237 * i
    nm = "screen_coffee_" + str(i + 1)
    letters(f"screenCoffeeGlyph{i+1}", "0" + str(i + 1), x - 0.042, 1.236, 0.019, 0.449, nm)
    for j in range(3):
        bar(f"screenCoffeeGlyph{i+1}", x + 0.018, 1.254 - 0.009 * j, 0.449, 0.043 - j * 0.007, 0.004, 0.001, nm)
for x,y,r in stock:
    letters("ink","02",x-.014,y+.078,.021,.198+r,barrel=(x,r))
letters("pearl", "HOT", 1.875, 1.479, 0.011, 0.228)
wall(2.35, 5.25, -90)


def label(txt, x, y, h=0.011, m="screenPale"):
    letters(m, txt, x, y, h, 0.031, "screen_wall")


label("COMMUNICATIONS", -0.585, 2.01, 0.014)
label("ROCINANTE", 0.494, 2.015, 0.011)
screen("screenPale", 0.505, 1.996, 0.143, 0.018, 0.023)
label("COMMS ARRAY", 0.448, 1.992, 0.008, "screen")
screen("screenPale", 0.508, 1.602, 0.138, 0.016, 0.023)
label("BAND PRESETS", 0.451, 1.598, 0.008, "screen")
label("INCOMING", 0.197, 1.970, 0.012)
label("WIDE BAND", 0.179, 1.956, 0.012)
label("LIVE FEED", -0.579, 1.498, 0.011)
label("INT CHNL", 0.438, 1.679, 0.013)
label("R01", 0.533, 1.679, 0.013, "screenGold")
for i, name in enumerate(["COMMS", "WIDE BAND", "TIGHT BEAM", "INTERNAL", "ARCHIVE", "EXT HULL", "REMOTE"]):
    label(name, 0.322, 1.983 - 0.031 * i, 0.008, "screenPale" if 0 < i < 5 else "screen")
for i in range(8):
    screen("screenPale", 0.622, 1.503 + i * 0.036, 0.037, 0.021, 0.019)
    screen("screenGrid", 0.622, 1.503 + i * 0.036, 0.034, 0.018, 0.022)
    label("0" + str(8 - i), 0.614, 1.499 + i * 0.036, 0.007)
for j in range(3):
    for i in range(3):
        x = 0.469 + 0.040 * i
        y = 1.498 + 0.032 * j
        label("0" + str(i + 1 + 3 * (2 - j)), x - 0.006, y - 0.003, 0.009, "screenAqua")
        for a, b in [(-0.009, 1), (0.009, -1)]:
            face(
                "screenAqua",
                [
                    (x + a + dx, y + dy, 0.022)
                    for dx, dy in [
                        (-0.009 * b, 0.014),
                        (-0.011 * b, 0.014),
                        (0.009 * b, -0.015),
                        (0.011 * b, -0.015),
                    ]
                ],
                "screen_wall",
            )
        screen("screenAqua", x, y + 0.014, 0.034, 0.002, 0.024)
wall()

# Backing plates close the narrow mitre and cladding returns.
wall()
bar("panel_map", -2.06, 1.28, 0.11, 0.456, H, 0.462)
bar("hull", -1.597, 1.28, -0.096, 0.858, H, 0.199)
bar("frame", -3.553, 2.47, 2.946, 2.279, 0.15, 0.255)
letters("pearl", "ОСТОРОЖНО", -4.238, 2.290, 0.054, 4.244)
bar("frame", -3.52, 2.29, 3.012, 2.25, 0.213, 0.131)
bar("joint", -2.41, 1.279, 1.287, 0.48, 2.558, 2.559)
bar("frame", -2.263, 1.28, 2.622, 0.173, 2.56, 0.756)
bar("frame", -2.28, 1.187, 2.844, 0.293, 2.374, 0.164)
bar("frame", -2.429, 1.154, 3.064, 0.134, 2.308, 0.089)
bar("ink", -2.392, 1.05, 3.113, 0.063, 1.79, 0.033)
bar("lampWhite", -2.392, 1.05, 3.135, 0.033, 1.653, 0.015)
light(-2.44, 1.109, 3.225, 10, (0.065, 1.743), (0, 0, 1), (0.73, 0.83, 1))
# Rounded cladding return, outside the kitchen reveal.
path = [(-2.418 + 0.48 * (1 - cos(t)), 1.913 + 0.348 * sin(t)) for t in np.linspace(0, pi / 2, 12)]
put("hull", kit.extrude(path + [(-2.418, 2.261)], 0.249, 0, "xy", (0, 0, 3.013)))
for r, m in [(0, "frame"), (0.025, "joint")]:
    pipe(m, [(x + r, y - r, 3.147) for x, y in path], 0.013, 5)
bar("alloy", -2.181, 2.111, 2.681, 0.285, 0.053, 0.223)
bar("ink", -1.19, 1.27, -0.18, 2.192, H, 0.088)
bar("frame", 2.274, 1.264, 2.368, 0.38, 2.528, 1.842)
bar("hull", 2.466, 1.28, 4.038, 0.083, H, 1.091)
bar("hull", 2.466, 1.28, 6.461, 0.083, H, 0.812)
bar("hull", 2.466, 1.931, 5.25, 0.083, 1.253, 1.674)
bar("hull", 2.612, 0.81, 5.25, 0.077, 1.116, 1.695)
bar("hull", 2.467, 0.237, 5.25, 0.088, 0.474, 1.668)
bar("hull", 2.235, 1.189, 3.973, 0.419, 2.378, 0.95)
bar("hull", 2.377, 1.222, 6.293, 0.123, 2.444, 0.634)
bar("hull", 2.403, 2.47, 7.79, 0.103, 0.18, 2.72)
bar("hull", -4.735, 2.473, 6.04, 0.106, 0.177, 6.201)
bar("frame", -0.112, 2.473, 9.132, 4.71, 0.174, 0.168)
bar("hull", -2.947, 2.473, 9.132, 3.465, 0.174, 0.168)
wall(w, 0, -ang)
bar("hull", 1, 1.26, -0.143, 2.082, 2.52, 0.141)
# Recessed centre controls, catches, rails below the cooker.
for row in (1.341, 1.555):
    bar("joint", 1.374, row, 0.248, 0.844, 0.044, 0.018)
    for i in range(17):
        bar("slate", 1.374 + (i - 8) * 0.046, row, 0.258, 0.029, 0.021, 0.001)
wall(ex, ez, -90)
bar("ink", 0.748, 1.28, -0.209, 1.524, H, 0.076)
bar("frame", 0.729, 0.567, 0.137, 1.46, 0.592, 0.214)
bar("frame", 1.418, 0.394, 0.256, 0.103, 0.848, 0.497)
bar("lampStrip", 1.166, 0.102, 0.475, 0.514, 0.016, 0.027)
bar("slate", 1.418, 0.89, 0.252, 0.095, 0.106, 0.513)
for u,y,h in ((1.284,1.544,.624),(.162,1.56,.493)):
    for dy in (-h/2,h/2):
        bar("slate",u,y+dy,.018,.045,.048,.222)
grip(1.284, 1.544, 0.122, 0.02, 0.624, 0.013)
grip(0.162, 1.56, 0.122, 0.025, 0.493)
bar("joint", 1.433, 0.214, 0.161, 0.052, 0.377, 0.128)
wall()

# Screen framing. All the UI and live rectangle live on one replaceable node.
wall(2.35, 5.25, -90)
for side in (-1, 1):
    bar("frame", side * 0.773, 1.83, 0.017, 0.018, 1.178, 0.016)
    for j in range(3):
        rod("slate", side * 0.741, 1.312 + j * 0.436, 0.005, 0.007, 0.021, "z", 6)

for a in (-1, 1):
    screen("screenAqua", 0.512, 1.674 + a * 0.043, 0.142, 0.002, 0.022)
    screen("screenAqua", 0.512 + a * 0.071, 1.669, 0.002, 0.085, 0.022)
    screen("screenPale", 0.512, 1.643 + a * 0.012, 0.12, 0.001, 0.024)
    screen("screenPale", 0.512 + a * 0.059, 1.643, 0.001, 0.024, 0.024)
label("SEND TO ARCHIVE", 0.452, 1.638, 0.008)
label("TRANSMISSION", 0.439, 1.714, 0.007, "screen")
for j in range(4):
    y = 1.509 + j * 0.072
    screen("screen", 0.365, y, 0.104, 0.026, 0.021)
    screen("screenGrid", 0.365, y - 0.002, 0.042, 0.012, 0.023)
    screen("screenGold", 0.346, y + 0.004, 0.018, 0.005, 0.024)
    screen("screenPale", 0.403, y + 0.002, 0.038, 0.013, 0.024)
    for i in range(3):
        screen("screenPale", 0.337 + i * 0.027, y - 0.022, 0.016, 0.003, 0.024)
    for i in range(3):
        x = 0.454 + 0.054 * i
        y_dial = 1.946 - 0.045 * j
        for a in (-1, 1):
            screen("screenPale", x + a * 0.012, y_dial, 0.002, 0.01, 0.026)
            screen("screenAqua", x, y_dial + a * 0.011, 0.013, 0.003, 0.026)
        screen("screenPale", x, y_dial, 0.004, 0.004, 0.028)
# Grid under the meter bank and outside channel keys.
for x in (0.295, 0.422, 0.59, 0.65):
    for j in range(0,26,2):
        screen("screenGrid", x, 1.482 + j * 0.021, 0.003, 0.003, 0.019)
for i in range(0,68,2):
    for y in [1.461, 2.044, 2.029]:
        screen("screenGrid", -0.65 + 0.0195 * i, y, 0.0025, 0.0025, 0.019)
# Ruled corners on the eight channel tabs and a fine vertical divider.
for j in range(8):
    for sign in (-1, 1):
        screen("screenAqua", 0.622 + sign * 0.018, 1.503 + 0.036 * j, 0.0015, 0.021, 0.025)
screen("screenGrid", 0.429, 1.746, 0.002, 0.533, 0.022)
screen("screenGold", 0.282, 1.97, 0.006, 0.012, 0.022)
for i in range(6):
    screen("screenGrid", -0.651, 1.545 + i * 0.07, 0.005, 0.028, 0.023)
wall()
# Dark continuations of the overhead screen box and of the passage.
for x, z in [(-2.191, 2.954), (1.856, 2.964)]:
    bar("frame", x, 2.19, z, 0.225, 0.283, 0.34)
wall(0, 2.96)
for y in (0.167, 1.62, 2.05):
    rod("slate", -2.142, y, 0.126, 0.034, 0.017, "z", 8)
    rod("ink", -2.142, y, 0.138, 0.018, 0.011, "z", 6)
wall()


# Two leaves share a rigid game node per doorway.
def access(name, centre, width, height, plane, caption):
    for sign in (-1, 1):
        x = centre + sign * (width / 2 + 0.052)
        slab("frame", x, height / 2, plane, 0.104, height, 0.166,.012)
        slab("joint", x,1.36,plane+.086,.067,.766,.009,.016)
        for dy in (-.36,.36):
            bar("silver",x,1.36+dy,plane+.095,.04,.008,.004)
        for y in (.27,1.89):
            bar("slate",x,y,plane+.086,.08,.006,.008)
        bar("red", x, height / 2, plane + 0.086, 0.012, height - 0.1, 0.014)
        bar("lampStrip", x, 1.36, plane + 0.096, 0.035, 0.702, 0.014)
        light(x, 1.36, plane + 0.15, 7, (0.045, 0.69), (0, 0, 1))
    bar("hull", centre, height + 0.08, plane, width + 0.21, 0.16, 0.16)
    letters("pearl", caption, centre - 0.21, height + 0.05, 0.056, plane + 0.087)
    if name == "cargo_door":
        light(centre, 2.19, plane + 0.22, 12, (1.09, 0.12), (0, -1, -0.24))
    bar("joint", centre, height / 2, plane, width + 0.01, height, 0.067, name)
    for sign in (-1, 1):
        x = centre + sign * width / 4
        slab("slate", x, height / 2, plane + 0.04, width / 2 - 0.012, height - 0.02, 0.026, 0.045, n=name)
        for y, h in [(0.466, 0.66), (1.598, 0.82)]:
            slab("hull", x, y, plane + 0.056, width / 2 - 0.11, h, 0.009, 0.054, n=name)
            loop("red", x, y, plane + 0.063, width / 2 - 0.16, h - 0.054, 0.042, 0.004, name)
        bar("ink", x, 0.987, plane + 0.059, width / 2 - 0.1, 0.093, 0.018, name)
        for y in (.94,1.034):
            bar("silver",x,y,plane+.069,width/2-.135,.004,.003,name)
        for i in range(4):
            bar("caution", x - 0.112 + i * 0.073, 0.987, plane + 0.072, 0.036, 0.066, 0.01, name)


wall()
# Cargo opens through the side wall on the entry side of the passage.
wall(xl, 0, 90)
access("cargo_door", -7.45, 1.05, 2.2, 0, "CARGO")
for x in (-8.025, -6.875):
    bar("panel_map", x, 1.28, -0.05, 0.1, H, 0.10)
bar("panel_map", -7.45, 2.38, -0.05, 1.05, 0.36, 0.10)
wall()
# Walkable side bay. The cargo pocket ends at local z=6.925.
# Leave the return clear from the kitchen jamb back to the forward rail.
bar("panel_map", -3.53, 1.28, 0.41, 2.28, H, 0.12)
# Continuous return to the wall behind the cargo door. Keep the entry
# elevation visible between the lighting cassettes and above the kick.
for i in range(3):
    z = 0.862 + i * 0.769
    wall(-4.633, z, 90)
    bar("frame", 0, 1.269, 0.076, 0.751, 2.516, 0.154)
    slab("panel_map", 0, 1.341, 0.159, 0.699, 0.747, 0.027, 0.047)
    loop("joint", 0, 1.341, 0.177, 0.65, 0.686, 0.044, 0.009)
    for y, sign in ((0.914, -1), (1.818, 1)):
        bar("joint", 0, y, 0.168, 0.741, 0.157, 0.12)
        bar("lampBelt", 0, y, 0.231, 0.733, 0.067, 0.006)
        light(0, y, 0.265, 9, (0.68, 0.097), (0, sign, 1))
    bar("hull", 0, 0.257, 0.216, 0.756, 0.514, 0.431)
    bar("joint", 0, 0.514, 0.262, 0.748, 0.029, 0.346)
    # Close the bevel from the toe ledge to the lower lamp trough.
    put("frame", kit.extrude([(0.112,0.517),(0.439,0.517),(0.227,0.731),(0.112,0.731)],0.754,0,"zy"))
    for edge in (-0.286,0.286):
        for height in (1.04,1.64):
            rod("alloy",edge,height,0.179,0.009,0.01,"z",6)
    bar("ink",0,0.383,0.434,0.488,0.051,0.008)
    for slot in range(5):
        bar("frame",0,0.363+0.01*slot,0.44,0.462,0.004,0.004)
    bar("joint", 0, 2.192, 0.213, 0.738, 0.309, 0.276)
# Hinge return beyond the last cassette, leaving the cargo guides free.
bar("hull", -3.2, 1.266, 0.108, 0.267, 2.532, 0.172)
bar("joint", -3.307, 1.266, 0.204, 0.055, 2.532, 0.028)
wall()
light(-4.18, 1.35, 1.86, 14, (1.02, 1.13), (0, -0.16, -1), (0.64, 0.79, 0.91))
bar("frame", -3.993, 0.14, 0.568, 1.176, 0.28, 0.19)
bar("lampShelf", -3.993, 0.24, 0.665, 1.12, 0.021, 0.005)
light(-3.993, 0.245, 0.688, 9, (1.07, 0.05), (0, -1, 0.56))
bar("hull", -3.53, 0.093, 0.59, 2.28, 0.186, 0.26)
for x in (-4.09, -2.97):
    slab("frame", x, 1.31, 0.488, 1.072, 1.656, 0.031, 0.07)
    loop("joint", x, 1.31, 0.509, 1.013, 1.587, 0.061, 0.012)
    bar("lampBelt", x, 2.212, 0.522, 0.87, 0.058, 0.012)
    light(x, 2.19, 0.59, 9, (0.91, 0.08), (0, -1, 0.42))

# Folded side lining. Deep toe and overhead slopes, recessed luminous lenses.
wall(xl, 0, 90)
for i in range(4):
    x = -6.495 + i * 0.849
    bar("joint", x, 1.28, 0.057, 0.849, 2.56, 0.11)
    slab("frame", x, 1.335, 0.128, 0.837, 0.816, 0.047, 0.042)
    slab("hull", x, 1.335, 0.156, 0.76, 0.692, 0.022, 0.061)
    bar("joint", x, 1.335, 0.174, 0.691, 0.006, 0.004)
    bar("ink", x - 0.226, 1.344, 0.17, 0.018, 0.297, 0.006)
    for y, sign in ((1.044, -1), (1.718, 1)):
        profile = [(0.11, y), (0.31, y), (0.31, y + sign * 0.20), (0.15, y + sign * 0.42), (0.11, y + sign * 0.42)]
        put("slate", kit.extrude(profile, 0.83, 0, "zy", (x, 0, 0)))
        bar("joint", x, y + sign * 0.145, 0.316, 0.807, 0.113, 0.018)
        for dy in (-0.045, 0.045):
            bar("lampFrost", x, y + sign * 0.145 + dy, 0.326, 0.821, 0.021, 0.004)
        bar("lampBelt", x, y + sign * 0.145, 0.327, 0.824, 0.074, 0.006)
        light(x, y + sign * 0.143, 0.36, 3, (0.69, 0.094), (0, sign, 1), (0.74, 0.86, 1))
    bar("hull", x, 0.253, 0.214, 0.834, 0.506, 0.419)
    bar("joint", x, 0.503, 0.373, 0.831, 0.026, 0.124)
    bar("ink", x, 1.619, 0.171, 0.169, 0.042, 0.005)
    for j in range(3):
        bar("slate",x-0.031,1.63-0.011*j,0.175,0.091-0.017*j,0.005,0.002)
    for y in (1.084,1.591):
        rod("slate",x+0.312,y,0.168,0.008,0.011,"z",6)
    face(
        "frame",
        [
            (x + dx, y, z)
            for dx, y, z in [(-0.417, 0.506, 0.424), (0.417, 0.506, 0.424), (0.417, 0.738, 0.31), (-0.417, 0.738, 0.31)]
        ],
    )
    bar("frame", x, 2.355, 0.203, 0.834, 0.409, 0.406)
# Mitred edge on the compartment side of the cargo frame.
for y, sign in ((1.044, -1), (1.718, 1)):
    face("frame", [(-6.916, y + sign * a, z) for a, z in ((0, 0.11), (0, 0.31), (0.2, 0.31), (0.42, 0.15))])
wall()
# Splay the inside lining out to the end bulkhead. The diagonal keeps
# both runs in sight through the fixed springing of the opening.
for station in range(5):
    if station < 3:
        wall(-3.102, 3.534 - 0.88 * station, -90)
    else:
        wall(-3.453 - 0.709 * (station - 3), 0.724 + 0.522 * (station - 3), 36.35)
    x = 0
    for side in (-1, 1):
        for height in (1.028, 1.667):
            face("silver", [(side*0.362+0.008*cos(t),height+0.008*sin(t),0.033)
                            for t in np.arange(6)*tau/6])
    bar("hull", x, 1.28, -0.077, 0.88, 2.56, 0.154)
    slab("frame", x, 1.365, 0.009, 0.861, 0.98, 0.026, 0.052)
    slab("panel_map", x, 1.365, 0.026, 0.811, 0.934, 0.011, 0.051)
    for y, sign in ((0.773, -1), (1.938, 1)):
        # In plan the first bay rolls away behind the arch. Keep all
        # three lens bands and both metal returns on the same chamfer.
        def section_point(u, h, d):
            setback = min(max(0, u - 0.064), 0.376) if station == 0 else 0
            return (u, y + sign*h, d - setback * min(1, d / 0.30))

        def strip(paint, a, b):
            ends = (-0.44, 0.064, 0.44) if station == 0 else (-0.44, 0.44)
            for u0, u1 in zip(ends, ends[1:]):
                face(paint, [section_point(u, h, d) for u,h,d in
                             ((u0,*a), (u1,*a), (u1,*b), (u0,*b))][::sign])

        strip("joint",(-0.082,0.021), (-0.082,0.108))
        strip("joint",(-0.082,0.108), (0.082,0.108))
        strip("frame",(0.082,0.108), (0.353,0.305))
        for dy, width, material in ((0, 0.075, "lampBelt"), (-0.05, 0.025, "lampFrost"), (0.05, 0.025, "lampFrost")):
            strip(material, (dy-width/2,0.114), (dy+width/2,0.114))
        bar("joint", -0.433, y, 0.117, 0.012, 0.15, 0.012)
        light(0, y, 0.15, 1.1, (0.81, 0.13), (0, -0.24, 1))
    # A continuous sloping kick closes against the arch rather than
    # terminating with the square end of the light trough.
    toe = [(-0.44, 0), (0.44, 0)]
    if station == 0:
        toe.extend([(0.44, 0.047), (0.064, 0.305)])
    else:
        toe.append((0.44, 0.305))
    toe.append((-0.44, 0.305))
    put("frame", kit.extrude(toe, 0.421, 0, "xz", (0,0.2105,0)))
    put("frame", kit.extrude(toe, 0.269, 0, "xz", (0,2.4255,0)))
wall()
# Linear downlight between the two grille runs, aimed along the passage.
bar("joint", -3.084, 2.339, 4.78, 0.172, 0.072, 1.314)
bar("lampBelt", -3.084, 2.291, 4.78, 0.069, 0.025, 1.224)
light(-3.084, 2.246, 4.78, 6, (0.092, 1.216))
for z in (1.22, 2.56, 3.44):
    bar("joint", -3.705, 2.337, z, 0.983, 0.08, 0.152)
    for side in (-1, 1):
        bar("frame", -3.605 + side * 0.371, 2.296, z, 0.021, 0.018, 0.118)
    bar("lampBelt", -3.605, 2.288, z, 0.712, 0.021, 0.11)
    light(-3.705, 2.25, z, 11, (0.85, 0.115))
for z in (3.71, 4.408, 5.073):
    bar("panel_map", -3.985, 2.497, z, 1.305, 0.141, 0.605)
    for j in range(6):
        bar("slate", -4.103, 2.417, z + (j - 2.5) * 0.049, 0.533, 0.003, 0.009)

# Deep jamb with curved soffit, rolled lip and inset joint on the camera side.
for x, sign in ((-4.62, 1), (-2.886, -1)):
    arc = [(x + sign * 0.443 * (1 - cos(t)), 1.89 + 0.30 * sin(t)) for t in np.linspace(0, pi / 2, 10)]
    put("frame", kit.extrude(arc + [(x, 2.19)], 0.27, 0, "xy", (0, 0, 4.103)))
    outer = [(u - sign * 0.107 * cos(t), v + 0.107 * sin(t)) for (u, v), t in zip(arc, np.linspace(0, pi / 2, 10))]
    for contour, paint, depth in ((arc, "slate", 3.968), (outer, "hull", 4.24)):
        path = [(x if contour is arc else x - sign * 0.107, 0)] + contour
        for (u, v), (a, b) in zip(path, path[1:]):
            face(paint, [(u, v, depth), (a, b, depth), (a, b, depth - 0.105), (u, v, depth - 0.105)])
    put("hull", kit.extrude(arc + outer[::-1], 0.28, 0, "xy", (0, 0, 4.106)))
    bar("hull", x - sign * 0.054, 0.945, 4.106, 0.108, 1.89, 0.28)
    pipe("frame", [(x - sign * 0.018, 0.01, 4.25)] + [(u - sign * 0.018, v + 0.009, 4.25) for u, v in arc], 0.012, 5)
bar("hull", -3.767, 2.285, 4.103, 1.83, 0.205, 0.27)
bar("frame", -3.767, 2.295, 4.205, 1.81, 0.186, 0.067)
bar("slate", -3.767, 2.233, 4.241, 1.807, 0.026, 0.008)
bar("joint", -3.767, 2.19, 3.916, 1.01, 0.018, 0.114)
for x in (-4.016, -3.55):
    bar("slate", x, 2.181, 3.914, 0.016, 0.009, 0.11)
    rod("lampDot", x, 2.171, 3.914, 0.019, 0.006, q=8)
    light(x, 2.14, 3.914, 6, (0.086, 0.086))
for z in (3.539, 4.164):
    bar("joint", -3.75, 2.405, z, 1.452, 0.037, 0.024)
    for x in (-4.25, -3.32):
        bar("frame", x, 2.379, z, 0.05, 0.044, 0.05)
        rod("slate", x, 2.353, z, 0.013, 0.006, q=7)
# Deep reveal closes the step between the lit lining and springing.
bar("hull", -2.99, 1.24, 3.99, 0.223, 2.48, 0.086)
bar("joint", -2.838, 1.262, 4.248, 0.082, 1.412, 0.01)
slab("lampWhite", -2.821, 1.236, 4.258, 0.058, 1.269, 0.008, 0.017)
for y in (0.561, 1.912):
    rod("joint", -2.832, y, 4.255, 0.012, 0.009, "z", 7)
    rod("slate", -2.832, y, 4.261, 0.005, 0.006, "z", 6)
for z in (4.375, 4.955, 5.535):
    for j in range(10):
        # Open U-section, the backing plate closes the channel.
        a = z + 0.026 * j
        for (v,y), (v1,y1) in zip([(-0.006,2.395),(-0.006,2.375),(0.006,2.375)], [(-0.006,2.375),(0.006,2.375),(0.006,2.395)]):
            face("slate", [(-3.832,y,a+v),(-3.313,y,a+v),(-3.313,y1,a+v1),(-3.832,y1,a+v1)])
    bar("joint", -3.572, 2.399, z + 0.113, 0.539, 0.004, 0.271)
light(-2.965, 1.27, 4.28, 6, (0.068, 1.33), (-1, 0, 0.15))
bar("hull", -3.83, 2.415, 4.727, 0.298, 0.235, 1.46)
bar("lampStrip", -3.72, 2.28, 4.727, 0.063, 0.017, 0.687)
light(-3.83, 2.26, 4.727, 9, (0.15, 1.85))
for x in (-4.196, -3.324):
    bar("frame", x, 0.004, 4.275, 0.042, 0.008, 5.55)
    bar("joint", x, 0.009, 4.275, 0.023, 0.004, 5.55)
for z in (2.04, 3.15, 4.26, 5.37, 6.48):
    bar("slate", -3.76, 0.003, z, 0.802, 0.006, 1.087)
    bar("joint", -3.76, 0.007, z, 0.744, 0.002, 1.028)
    bar("plate_map", -3.76, 0.009, z, 0.728, 0.002, 1.012)
    for x in (-4.144, -3.376):
        for dz in (-0.497,0.497):
            rod("ink",x,0.007,z+dz,0.009,0.003,q=6)
    light(-3.84, 1.56, z, 30, (1.46, 0.91), (0, -1, 0), (0.7, 0.82, 0.88))
light(-3.32, 1.82, 4.52, 12, (1.3, 1.23), (0, -0.35, -1))
wall()
# Spine landing in deck coordinates. Slabs and backing both stop at the well.
wall(X, L, 180)


def deck(x0, x1, z0, z1):
    for y, h, paint in ((-0.057, 0.114, "plate_map"), (H + 0.037, 0.074, "panel_map")):
        bar(paint, (x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, h, z1 - z0)


deck(-1.15, -0.6, -2.4, 0)
deck(-0.6, 0.4, -0.9, 0)
deck(0.4, 0.6, -2.4, 0)
deck(0.6, 1.7, -1.3, 0)
deck(1.7, 1.95, -2.4, 0)
deck(0.6, 1.7, -2.4, -1.3)
bar("panel_map", 0.4, H / 2, -2.45, 3.1, H, 0.1)
for x in (-1.2, 2.0):
    bar("panel_map", x, H / 2, -1.2, 0.10, H, 2.4)
for x in (0.55, 1.75):
    bar("hull", x, H / 2, -1.85, 0.10, H, 1.1)
bar("hull", 1.15, 2.36, -1.36, 1.1, 0.4, 0.12)
access("lift_door", 1.15, 1.10, 2.16, -1.3, "LIFT")
for x in (-0.635, 0.435):
    bar("joint", x, -0.145, -1.65, 0.068, 0.29, 1.5)
    bar("joint", x, H + 0.138, -1.65, 0.068, 0.276, 1.5)
    bar("red", x, 0.007, -1.65, 0.07, 0.014, 1.5)
    bar("alloy", x, H - 0.034, -1.65, 0.07, 0.068, 1.5)
    for post in (-.94,-2.27):
        spin("frame",x,0,post,[(.034,0),(.034,.068)],24)
    pipe("silver", [(x, 0, -0.94), (x, 1.02, -0.94), (x, 1.02, -2.27), (x, 0, -2.27)], 0.024, 24, 2)
    bar("frame", x, 0.48, -1.605, 0.036, 0.045, 1.33)
    for z in (-.94,-2.27):
        bar("slate",x,.48,z,.053,.054,.048)
        bar("joint",x,.082,z,.056,.014,.056)
    bar("lampIce", x, 0.022, -1.65, 0.019, 0.017, 1.30)
for z in (-0.865, -2.435):
    bar("joint", -0.1, -0.145, z, 1, 0.29, 0.068)
    bar("joint", -0.1, H + 0.138, z, 1, 0.276, 0.068)
for y in (0.015, H - 0.036):
    bar("frame", -0.1, y, -0.86, 1, 0.036, 0.08)
for i in range(11):
    bar("caution", -0.55 + 0.09 * i, 0.036, -0.86, 0.046, 0.006, 0.066)
for x in (-0.414, 0.214):
    for y in (0.299, 1.359, 2.419):
        bar("frame", x, y, -2.362, 0.081, 0.046, 0.073, "ladder")
    bar("alloy", x, 1.25, -2.366, 0.054, 2.7, 0.066, "ladder")
    bar("joint", x, 1.25, -2.328, 0.022, 2.7, 0.014, "ladder")
    for y in (.299,1.359,2.419):
        bar("frame",x,y,-2.321,.046,.054,.064,"ladder")
        bar("joint",x,y,-2.296,.057,.031,.029,"ladder")
    pipe("silver", [(x, 0.024, -2.30), (x, 2.55, -2.30)], 0.021, 24, n="ladder")
for i in range(10):
    y = 0.119 + i * 0.265
    bar("silver", -0.1, y, -2.38, 0.58, 0.039, 0.12, "ladder")
    for d in (-.02,0,.02):
        bar("frame",-.1,y+.0275,-2.36+d,.472,.001,.005,"ladder")
    bar("rubber", -0.1, y + 0.023, -2.36, 0.52, 0.008, 0.074, "ladder")
    for end in (-0.36, 0.16):
        bar("caution", end, y, -2.317, 0.035, 0.023, 0.008, "ladder")
light(-0.1, 1.76, -1.084, 18, (0.6, 1.55), (0, -0.32, -1))
bar("lampStrip", 0.25, 2.54, -0.48, 1.64, 0.022, 0.091)
light(0.25, 2.48, -0.48, 42, (1.64, 0.10))
wall()

# Omit faces enclosed by a fixed rectangular solid. Test every corner in
# the supporting solid's local axes, including the diagonal kitchen runs.
def remove_buried():
    solids=[]
    parts=model.nodes["galley"]["pieces"]
    for ob in parts:
        mesh=ob.data
        if len(mesh.vertices)==8 and len(mesh.polygons)==6 and all(len(f.vertices)==4 for f in mesh.polygons):
            p=np.array([tuple(v.co) for v in mesh.vertices])
            a=np.unique(np.round([np.abs(f.normal[:]) for f in mesh.polygons],4),axis=0)
            if len(a)!=3:
                continue
            axes=np.array([f.normal[:] for f in mesh.polygons])
            axes=axes[(axes @ [1,.3,.1])>0]
            if axes.shape!=(3,3) or not np.allclose(axes@axes.T,np.eye(3),atol=.0001):
                continue
            solids.append((p.mean(0),axes,np.max((p-p.mean(0))@axes.T,axis=0),ob))
    centres,bases,half,objects=zip(*solids)
    centres,bases,half=map(np.array,(centres,bases,half))
    extent=np.einsum("nij,ni->nj",abs(bases),half)
    for ob in parts:
        mesh=ob.data
        if not mesh.polygons or mesh.materials[0].name.startswith("lamp"):
            continue
        p=np.array([v.co[:] for v in mesh.vertices])
        lo,hi=p.min(0),p.max(0)
        near=np.where(np.all((hi>=centres-extent-.00001)&(lo<=centres+extent+.00001),axis=1))[0]
        hidden=set()
        for i in near:
            if objects[i]==ob:
                continue
            local=(p-centres[i])@bases[i].T
            inside=np.max(abs(local)-half[i],axis=1)<.000004
            if not inside.any():
                continue
            for f in mesh.polygons:
                if inside[list(f.vertices)].all():
                    probe=np.array(f.center[:])+.00002*np.array(f.normal[:])
                    if np.all(abs(bases[i]@(probe-centres[i]))<half[i]):
                        hidden.add(f.index)
        if hidden and len(hidden)==len(mesh.polygons):
            mesh.clear_geometry()
        elif hidden:
            bm=bmesh.new()
            bm.from_mesh(mesh)
            bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.index in hidden],context="FACES")
            bm.to_mesh(mesh)
            bm.free()

remove_buried()
parts = model.nodes["galley"]["pieces"]
# Remove emptied objects from the scene too. The GLB exporter otherwise
# writes a separate transform node for each fully enclosed part.
for ob in list(parts):
    if len(ob.data.polygons) == 0:
        parts.remove(ob)
        bpy.data.objects.remove(ob, do_unlink=True)
counts = model.finish()


def check_openings():
    """Cast through the fixed shell with the movable meshes excluded."""
    from mathutils.bvhtree import BVHTree

    ob = model.made["galley"]
    shell = BVHTree.FromPolygons([v.co for v in ob.data.vertices], [p.vertices[:] for p in ob.data.polygons])

    def clear(label, origin, aim, distance):
        start = kit.TO_BLENDER @ Vector(origin)
        vector = kit.TO_BLENDER @ Vector(aim)
        hit, normal, idx, length = shell.ray_cast(start, vector, distance)
        if hit is not None:
            coords = np.array(
                [tuple(kit.TO_BLENDER.inverted() @ ob.data.vertices[i].co) for i in ob.data.polygons[idx].vertices]
            )
            print(
                "Blocked by",
                ob.data.materials[ob.data.polygons[idx].material_index].name,
                coords.min(0),
                coords.max(0),
                flush=True,
            )
            print("Obstruction", label, tuple(kit.TO_BLENDER.inverted() @ hit), flush=True)
        return hit is None

    rays = []
    for x, z, width, h in [(0, 0, 1.24, 1.94), (3.53, 1.70, 1.05, 2.2), (1.15, -1.3, 1.1, 2.16)]:
        for dx in np.linspace(-0.47, 0.47, 7):
            for y in np.linspace(0.075, h - 0.04, 9):
                if x == 3.53:
                    rays.append(clear("cargo", (x - 0.32, y, z + dx * width), (1, 0, 0), 0.66))
                    continue
                rays.append(clear(str(x), (x + dx * width, y, z + 0.32), (0, 0, -1), 0.66))
    for x in np.linspace(-0.55, 0.35, 7):
        for z in np.linspace(-2.35, -0.95, 9):
            rays.append(clear("well", (x, -0.31, z), (0, 1, 0), 3.20))
    print("Apertures", sum(rays), "/", len(rays), flush=True)
    if not all(rays):
        raise RuntimeError("Fixed shell overlaps an opening")


check_openings()
with open(os.path.join(R, "lights.tsv"), "w") as fp:
    print("material", "node", "hex", "x", "y", "z", "dx", "dy", "dz", sep="\t", file=fp)
    for m, n, p, d in fixtures:
        print(m, n, "#" + palette[m], *(f"{a:.4f}" for a in (*p, *d)), sep="\t", file=fp)
with open(os.path.join(R, "areas.tsv"), "w") as fp:
    print("id", "x", "y", "z", "width", "height", "r", "g", "b", "watts", "aimX", "aimY", "aimZ", sep="\t", file=fp)
    for i, (p, watts, sz, v, col) in enumerate(lights):
        xyz = game(p)
        data = (*xyz, *sz, *col, 0.392 * watts, *game(p + v.normalized()))
        print(i, *(f"{a:.4f}" for a in data), sep="\t", file=fp)
from collections import Counter

print(
    Counter(
        {
            m: sum(
                len(f.vertices) - 2
                for ob in model.made.values()
                for f in ob.data.polygons
                if ob.data.materials[f.material_index].name == m
            )
            for m in palette
        }
    ).most_common(22),
    flush=True,
)
print("TRIS", sum(counts.values()), "of 45000", counts, flush=True)
for ob in model.made.values():
    values = ob.data.color_attributes["shade"].data
    for face in ob.data.polygons:
        m = ob.data.materials[face.material_index].name
        for i in face.loop_indices:
            k = 1 if m.startswith(("screen", "lamp")) else 0.47 + 0.53 * values[i].color[0]
            if m in ("hull", "frame", "slate", "plate_map", "panel_map", "joint", "islandBlue"):
                x, y, z = kit.TO_BLENDER.inverted() @ ob.data.vertices[ob.data.loops[i].vertex_index].co
                if x > 1.53 and 2.21 < z < 6.22:
                    # Light on the passage deck and a thin penumbra on each slant.
                    if y < 0.04:
                        k *= 2.25
                    elif z < 5.26:
                        k *= 0.41
                if m == "islandBlue":
                    k *= .77
                if m == "joint" and x > 1.55 and z > 5.5:
                    k *= 0.47
            # Extra bounce reaches the end cabinet, aisle service doors,
            # canister bank and painted necks inside the angled coffee bay.
            if m in ("alloy","pearl","frame","silver","ink","red","slate","blue","joint","hull","panel_map"):
                v = ob.data.vertices[ob.data.loops[i].vertex_index].co
                x,y,z = kit.TO_BLENDER.inverted() @ v
                if .89 < x < 1.19 and 6.69 < z < 8.37:
                    k = min(1.12, .79+.33*k)
                if .68 < x < 1.13 and 6.5 < z < 7.24:
                    k = min(1.36, k*1.62)
                if -2.25 < x < -1.89 and z > 8.30 and 1.30 < y < 2.04:
                    k = max(k,.98)
                if .03 < x < 1.03 and 6.57 < z < 8.36 and y < 2.25:
                    k = max(k,.99)
            if m == "displaySteel":
                k *= 2.47
            if m == "ringHousing":
                k = .85 + .15 * k
            if m in ("canEnamel", "capEnamel", "splash"):
                k *= {"capEnamel": 1.32, "canEnamel": .93, "splash": .68}[m]
            if m in ("sage", "mossDeep", "leaf", "sprig", "mossDark"):
                # Lighter ridge and darker foot survive the game's directional light.
                v = ob.data.vertices[ob.data.loops[i].vertex_index].co
                px, py, pz = kit.TO_BLENDER.inverted() @ v
                k *= (.41 + .28 * min(1, max(0, (1.20-py)*8))) if px < -3.12 else .48
            if m in ("lampBelt", "lampFrost"):
                v = ob.data.vertices[ob.data.loops[i].vertex_index].co
                x, y, z = kit.TO_BLENDER.inverted() @ v
                if 1.65 < x and 5.0 < z and y < 2.1:
                    k = 0.72 + 0.16 * cos(4*x + 5*z)
            if m == "lampWash":
                v = ob.data.vertices[ob.data.loops[i].vertex_index].co
                x, y, z = kit.TO_BLENDER.inverted() @ v
                u = z - 3.095
                k = (0.26 + 0.74 * min(1, max(0, (x + 3.71) / 0.236))) * (0.73 + 0.17 * cos(15 * u + 1.2 * sin(10 * u)) + 0.07 * sin(35 * u))
            if m == "lampApron":
                v = ob.data.vertices[ob.data.loops[i].vertex_index].co
                x, y, z = kit.TO_BLENDER.inverted() @ v
                k = 0.48 + 0.28 * (y - 0.664) / 0.20 + 0.10 * cos(17 * x - 8 * y)
            if m == "lampTable":
                v = ob.data.vertices[ob.data.loops[i].vertex_index].co
                x, y, z = kit.TO_BLENDER.inverted() @ v
                u, _, t = Matrix.Rotation(radians(15.6), 3, "Y") @ Vector((X - x + 1.219, 0, L - z - 4.416))
                pool = max(
                    math.exp(-((u - a) ** 2 / 0.102 + (t - b) ** 2 / 0.16))
                    for a in (-1.1, 0, 0.98)
                    for b in (-0.53, 0.48)
                )
                distance = min(math.hypot(u - a, t - b) - radius for a, b, radius in place_settings)
                contact = max(0.0, min(1.0, (distance + 0.045) / 0.137))
                k = (0.48 + 0.52 * pool) * (0.26 + 0.74 * contact)
            values[i].color = (k, k, k, 1)


# UV metre scale is in kit.Model.add. Embed the two shared tiles in the packed GLB.
def apply_maps():
    for key in ("panel_map", "plate_map", "lampApron","frame","slate","hull","alloy","displaySteel","joint","silver","pearl","splash","islandBlue"):
        tile={"plate_map":"plate","lampApron":"apron"}.get(key,"panel")
        m = model.mats[key]
        t = m.node_tree
        bs = next(x for x in t.nodes if x.type == "BSDF_PRINCIPLED")
        for kind in ("color", "normal"):
            path = os.path.join(HERE, "galley-" + tile + "-" + kind + ".jpg")
            if not os.path.isfile(path):
                raise FileNotFoundError(path + " (run -- maps first)")
            img = bpy.data.images.load(path,check_existing=True)
            tex = t.nodes.new("ShaderNodeTexImage")
            tex.image = img
            if kind == "color":
                t.links.new(tex.outputs[0], bs.inputs["Base Color"])
                if tile == "apron":
                    t.links.new(tex.outputs[0], bs.inputs["Emission Color"])
            else:
                img.colorspace_settings.name = "Non-Color"
                n = t.nodes.new("ShaderNodeNormalMap")
                t.links.new(tex.outputs[0], n.inputs["Color"])
                t.links.new(n.outputs[0], bs.inputs["Normal"])
                if key not in ("panel_map","plate_map","lampApron"):
                    n.inputs["Strength"].default_value=.46
        bs.inputs["Roughness"].default_value = 0.43


apply_maps()


def emissive():
    for m in model.mats.values():
        if not m.name.startswith(("lamp", "screen")):
            continue
        tree = m.node_tree
        bs = next(x for x in tree.nodes if x.type == "BSDF_PRINCIPLED")
        bs.inputs["Emission Color"].default_value = m.diffuse_color
        bs.inputs["Emission Strength"].default_value = {
            "lampTable": 0.347,
            "lampRim": 0.425,
            "lampApron": 0.28,
            "lampGarden": 1.03,
            "lampIce": 1.18,
            "lampStrip": 1.16,
            "lampShelf": 0.58,
            "lampWhite": 1.04,
            "lampFrost": 0.34,
            "lampBelt": 0.42,
            "lampNiche": .87,
            "lampRack": 1.12,
            "lampHerb": 1.09,
            "lampWash": 1.64,
        }.get(m.name, 0.95)


emissive()


def backlight():
    # Local planar UVs work in both wall rotations. The two opal panes
    # share one pattern, rotated half a turn on the side wall.
    mesh = model.made["galley"].data
    uv = mesh.uv_layers.active.data
    for f in mesh.polygons:
        if mesh.materials[f.material_index].name != "lampGarden":
            continue
        points = np.array([tuple(kit.TO_BLENDER.inverted() @ mesh.vertices[i].co) for i in f.vertices])
        axes = [int(np.argmax(np.ptp(points[:,[0,2]],axis=0)))*2,1]
        plane = points[:,axes]
        st = (plane-plane.min(0))/np.ptp(plane,axis=0)
        for i,p in zip(f.loop_indices,st):
            uv[i].uv = p if axes[0]==0 else 1-p
    tree = model.mats["lampGarden"].node_tree
    bs = next(x for x in tree.nodes if x.type=="BSDF_PRINCIPLED")
    img = tree.nodes.new("ShaderNodeTexImage")
    img.image = bpy.data.images.load(os.path.join(HERE,"galley-garden-color.jpg"))
    tree.links.new(img.outputs[0],bs.inputs["Emission Color"])
    tree.links.new(img.outputs[0],bs.inputs["Base Color"])


backlight()


def preview(roundno):
    import glob

    for m in model.mats.values():
        t = m.node_tree
        bs = next(x for x in t.nodes if x.type == "BSDF_PRINCIPLED")
        if not m.name.startswith(("lamp", "screen")) or m.name in ("lampTable", "lampWash", "lampApron", "lampBelt", "lampFrost"):
            vc = t.nodes.new("ShaderNodeVertexColor")
            vc.layer_name = "shade"
            k = t.nodes.new("ShaderNodeMixRGB")
            k.blend_type = "MULTIPLY"
            k.inputs[0].default_value = 1
            base = bs.inputs["Base Color"]
            if base.is_linked:
                tint = t.nodes.new("ShaderNodeMixRGB")
                tint.blend_type = "MULTIPLY"
                tint.inputs[0].default_value = 1
                tint.inputs[2].default_value = m.diffuse_color
                t.links.new(base.links[0].from_socket, tint.inputs[1])
                t.links.new(tint.outputs[0], k.inputs[1])
            else:
                k.inputs[1].default_value = m.diffuse_color
            t.links.new(vc.outputs[0], k.inputs[2])
            t.links.new(k.outputs[0], bs.inputs["Base Color"])
            if m.name in ("lampTable", "lampWash", "lampApron", "lampBelt", "lampFrost"):
                t.links.new(k.outputs[0], bs.inputs["Emission Color"])
        m.use_backface_culling = False
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.eevee.use_raytracing = "quick" not in args
    sc.eevee.taa_render_samples = 2 if "quick" in args else 12 if "final" in args else 4
    sc.render.resolution_x, sc.render.resolution_y = 1600, 900
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = "Standard"
    sc.world = bpy.data.worlds.new("galley night")
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (0.24, 0.56, 0.88, 1)
    bg.inputs[1].default_value = 0.044

    def direction(v):
        return Vector((-v[0], v[2], v[1]))

    for xyz, watts, sz, aim, tint in lights:
        d = bpy.data.lights.new("pool", "AREA")
        d.energy = watts * 0.392
        d.use_shadow = watts >= 25
        d.shape = "RECTANGLE"
        d.size, d.size_y = sz
        d.color = tint
        o = bpy.data.objects.new("pool", d)
        sc.collection.objects.link(o)
        o.location = kit.TO_BLENDER @ Vector(game(xyz))
        o.rotation_euler = direction(aim).to_track_quat("-Z", "Y").to_euler()
    # The opal cover reflects fixtures and crockery outside the screen-space trace.
    probe = bpy.data.lightprobes.new("Mess glass", "PLANE")
    mirror = bpy.data.objects.new("Mess glass", probe)
    sc.collection.objects.link(mirror)
    mirror.location = kit.TO_BLENDER @ Vector(game((-1.219, 0.891, 4.416)))
    mirror.scale = (2.1, 1.53, 0.1)
    cam = bpy.data.objects.new("eye", bpy.data.cameras.new("lens"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.sensor_fit = "HORIZONTAL"
    cam.data.clip_start = 0.035
    views = dict(CAM)
    if "access" in args:
        views[38] = (-1.36, 1.63, 9.33, 196, -17, 0, 614)
        views[40] = (-1.15, 1.52, 8.46, 180, -18, 0, 606)
        views[39] = (-2.81, 1.49, 7.31, -93, -9, 0, 820)
    for k, (x, y, z, yaw, pitch, roll, f) in views.items():
        a, b, r = map(radians, (yaw, pitch, roll))
        F = Vector((sin(a) * cos(b), sin(b), -cos(a) * cos(b)))
        Rgt = Vector((cos(a), 0, sin(a)))
        U = Rgt.cross(F)
        M = (
            Matrix([direction(v) for v in (Rgt * cos(r) + U * sin(r), U * cos(r) - Rgt * sin(r), -F)])
            .transposed()
            .to_4x4()
        )
        M.translation = kit.TO_BLENDER @ Vector(game((x, y, z)))
        cam.matrix_world = M
        cam.data.lens = f * 36 / 1600
        out = R + f"round{roundno}-{k}.png"
        sc.render.filepath = out
        bpy.ops.render.render(write_still=True)
        if k > 37:
            continue
        source = glob.glob(R + "../../../refs/rocinante/frames/" + str(k) + "-galley-*.jpg")[0]

        def read_pixels(path):
            img = bpy.data.images.load(path, check_existing=False)
            buf = np.empty(len(img.pixels), dtype=np.float32)
            img.pixels.foreach_get(buf)
            bpy.data.images.remove(img)
            return buf

        # Both decoded byte images supply display-space pixels.
        still, render = [read_pixels(path).reshape(900, 1600, 4) for path in (source, out)]
        pair = bpy.data.images.new("comparison", 3200, 900)
        pair.pixels.foreach_set(np.concatenate([still, render], axis=1).ravel())
        pair.filepath_raw = R + f"pair{roundno}-{k}.png"
        pair.file_format = "PNG"
        pair.save()
        bpy.data.images.remove(pair)
        mix = ((still + render) / 2).ravel()
        pixels = np.where(mix <= 0.04045, mix / 12.92, ((mix + 0.055) / 1.055) ** 2.4)
        overlay = bpy.data.images.new("blend", 1600, 900, float_buffer=True)
        overlay.pixels.foreach_set(pixels)
        overlay.save_render(R + f"overlay{roundno}-{k}.png", scene=sc)
        bpy.data.images.remove(overlay)
    print("BUILT", sum(counts.values()), flush=True)


if (not args or "final" in args) and "maps" not in args:
    print("Prepack budget", sum(counts.values()), flush=True)
    if sum(counts.values()) > 45000:
        raise RuntimeError("Galley over target triangle budget")
    model.write(OUT)
    import json, struct

    # Texture-linked sockets lose their factor on export. Replace just the JSON
    # chunk after packing, retaining the buffer-relative meshopt offsets.
    with open(OUT, "rb") as f:
        blob = f.read()
    size = struct.unpack_from("<I", blob, 12)[0]
    data = json.loads(blob[20 : 20 + size])
    for mat in data["materials"]:
        name = mat["name"]
        if name == "lampApron":
            mat["pbrMetallicRoughness"]["baseColorFactor"] = [*rgb(palette[name]), 1]
            mat["emissiveFactor"] = [c * 0.32 for c in rgb(palette[name])]
        elif not name.startswith("lamp"):
            mat.setdefault("pbrMetallicRoughness", {})["baseColorFactor"] = [*rgb(palette[name]), 1]
    body = json.dumps(data, separators=(",", ":")).encode()
    body += b" " * (-len(body) % 4)
    tail = blob[20 + size :]
    with open(OUT + ".tmp", "wb") as f:
        f.write(struct.pack("<4sIII4s", b"glTF", 2, 20 + len(body) + len(tail), len(body), b"JSON"))
        f.write(body + tail)
    os.replace(OUT + ".tmp", OUT)

    with open(OUT, "rb") as f:
        header = f.read(20)
        header_len = struct.unpack_from("<I", header, 12)[0]
        doc = json.loads(f.read(header_len))
    assert not any(any(k in node for k in ("translation", "scale", "rotation", "matrix")) for node in doc["nodes"])
    assert {node["name"] for node in doc["nodes"]} == set(counts)
    prims = [p for mesh in doc["meshes"] for p in mesh["primitives"]]
    total = sum(doc["accessors"][p["indices"]]["count"] // 3 for p in prims)
    # pack.surface can remove repeated or degenerate triangles.
    assert 0 < total <= sum(counts.values()) and all({"COLOR_0", "TEXCOORD_0"} <= set(p["attributes"]) for p in prims)
    assert len(doc["images"]) == 7 and "EXT_meshopt_compression" in doc["extensionsRequired"]
    assert {m["name"] for m in doc["materials"] if any(m.get("emissiveFactor", []))} == {m for m, _, _, _ in fixtures}
    for m in doc["materials"]:
        if not m["name"].startswith("lamp"):
            assert m["pbrMetallicRoughness"]["baseColorFactor"] == [*rgb(palette[m["name"]]), 1]
    print("Verified packed GLB:", total, "triangles,", len(doc["nodes"]), "nodes. Apertures clear.")
if args and args[0].isdigit():
    preview(args[0])
