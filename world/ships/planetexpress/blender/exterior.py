"""Build the two packed exteriors with the shared ship kit.

Run via Blender --background --factory-startup --python exterior.py
An optional directory after -- stages both files there for inspection.
"""
import json
import math
import struct
from pathlib import Path
import runpy
import sys

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
SHIP = HERE.parent


def paint_skin(rgb):
    """Symmetric 18 m × 9 m half-shell. Relief is a signed height in metres.
    V increases from the stripe toward the pole of each half-section.
    """
    y, x = np.ogrid[:1024, :2048]
    u = (x + .5) * 18 / 2048 - 6.5
    v = (y + .5) * 6 / 1024
    # Stagger the longitudinal joints. The port row and glazing sit on clear skin.
    def wrap(t, pitch):
        return (t + pitch / 2) % pitch - pitch / 2

    station = u + .47 * (v > 2.16)
    cross = np.abs(wrap(station - 1.72, 3.1))
    along = np.abs(v - 2.16)
    groove = np.minimum(cross, along)
    rivet = np.minimum(np.hypot(cross - .063, wrap(v, .27)),
                       np.hypot(wrap(u, .27), along - .063))
    allowed = (v > .27) & ((u < -.70) | (u > .85)) & (v < 4.52) & (u < 8.85) & (u > -5.87)
    groove = np.where(allowed, groove, 1.)
    rivet = np.where(allowed, rivet, 1.)
    lip = np.clip(1 - groove / .026, 0, 1)
    head = np.clip(1 - (rivet / .023)**2, 0, 1)
    height = .006 * head - .007 * lip
    slope_v, slope_u = np.gradient(height, 6 / 1024, 18 / 2048)
    vectors = np.stack((-slope_u, -slope_v, np.ones_like(height)), axis=2)
    vectors /= np.linalg.norm(vectors, axis=2, keepdims=True)
    panel = (np.floor((station - 1.72) / 3.1) + 2 * (v > 2.16)) % 5
    tone = np.where((panel == 2) & allowed, .938, 1.)
    tone *= 1 - .60 * lip + .12 * ((groove > .023) & (groove < .037))
    tone *= 1 - .32 * ((rivet < .028) & (rivet > .018)) + .08 * head
    base = np.array(rgb)**(1/2.2)
    # The chart follows the local rail and section depth. Fade at the
    # poles, keeping the original enamel and ink as the midtones.
    def step(t):
        t = np.clip(t,0,1)
        return t*t*(3-2*t)

    if rgb[1] > .53:
        light = step((v-1.26)/.68)*(1-step((v-2.64)/1.05))
        target = np.array([158,255,151])/255
    else:
        light = 1-step((v-.76)/.095)
        target = np.array([91,225,128])/255
    base = base+(target-base)*light[:,:,None]
    return tone[:, :, None] * base, .5 + .5 * vectors


def packed_image(name, data, linear=False):
    h, w, _ = data.shape
    im = bpy.data.images.new(name, width=w, height=h, alpha=False)
    if linear:
        im.colorspace_settings.name = 'Non-Color'
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(data, 0, 1)
    im.pixels.foreach_set(rgba.ravel())
    im.pack()
    return im


def coat(model, key, data):
    tree = model.mats[key].node_tree
    shader = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    image = tree.nodes.new('ShaderNodeTexImage')
    image.image = packed_image(key + ' enamel', data)
    tree.links.new(image.outputs['Color'], shader.inputs['Base Color'])
    tree.nodes.active = image


def enamel(model, M, kit, far=False):
    """Lay out both flanks, splitting at the stripe instead of running across it."""
    mesh = model.made['body'].data
    inverse = kit.TO_BLENDER.inverted()
    uv = mesh.uv_layers.active
    from roundel import insignia
    centre = M.LOGO
    for poly in mesh.polygons:
        key = mesh.materials[poly.material_index].name
        if key not in ('hull', 'belly', 'fin', 'visor_glass'):
            continue
        for loop in poly.loop_indices:
            x, y, z = inverse @ mesh.vertices[mesh.loops[loop].vertex_index].co
            if key == 'fin':
                # Use the same local coordinates as the runtime paint, mirrored to read outboard.
                if z < -1.33 and y > 5.10:
                    u = math.copysign(1., -poly.center.x) * (z - centre['z']) / (1.105 * centre['size'])
                    v = (y - centre['y'] + .08) / (1.105 * centre['size'])
                    uv.data[loop].uv = (.5 + u/4, .5 + v/2)
                else:
                    # A shared chart along both sides of the bend prevents
                    # triangulation from breaking up the return shadow.
                    shade = np.clip((mesh.corner_normals[loop].vector.z+.16)*3,0,1)
                    uv.data[loop].uv = (.04 + .16*shade,.018)
                continue
            if key == 'visor_glass':
                uv.data[loop].uv = (.5 + x / 3.5, (y - 3.5) / 2.1)
                continue
            # Height-based charts stay finite at the pole. Both rows land on
            # the unprinted margin where the two halves meet the bumper.
            h = np.interp(z,[-6.5,-4,0,4,7,8.5,9.6,10.26],
                             [3.93,3.74,3.69,3.55,3.48,3.53,3.35,3.14])
            # Normalise by local depth so the cel boundary rolls round
            # the keel and turns up at the stem, even through a plate.
            stations = [-6.5,-5.5,-3.5,0,3.5,5.3,7,8.5,9.6,10.26]
            depth = [1.,1.46,2.04,2.20,2.28,2.11,1.48,.94,.52,.14]
            crown = [1.5,1.83,2.09,2.45,2.33,2.14,1.71,1.22,.72,.14]
            radius = np.interp(z,stations,crown if key == 'hull' else depth)
            depth_fraction = abs(y-h)/radius
            surface_height = 2.24*depth_fraction
            if key == 'hull':
                surface_height *= np.clip((10.31-z)/1.97,0,1)
            uv.data[loop].uv = ((z + 6.5) / 18, surface_height/6.0)
    # Leave a full chord of plain enamel either side. Every triangle maps
    # affinely, including long triangles straddling the edge of the badge.
    badge = insignia(M.PAINTS['fin'][0])
    sheet = np.empty((2048,4096,3),dtype=np.float32)
    sheet[:] = badge[0,0]
    ramp = np.linspace(0,1,900)
    ramp = np.clip((ramp-.36)*6+.5,0,1)
    sheet[:100,:900] = np.array([7,124,79])/255 + ramp[None,:,None]*(badge[0,0]-np.array([7,124,79])/255)
    sheet[512:1536,1536:2560] = badge
    coat(model, 'fin', sheet)
    v, u = np.mgrid[0:256,0:512] / np.array([256,512])[:,None,None]
    band = u + .21*v
    streak = ((band>.29)&(band<.305)) | ((band>.32)&(band<.39))
    sky = np.array([.70,.925,.955]) * (1.-.22*v[:,:,None])
    sky[streak] = [.90,1.,1.]
    coat(model, 'visor_glass', sky)
    for key in ('hull', 'belly'):
        mat = model.mats[key]
        tree = mat.node_tree
        shader = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
        colour, normal = paint_skin(M.PAINTS[key][0])
        if far:
            # Prefilter panels to reduce transfer and suppress subpixel dots at 54 m.
            coat(model, key, colour.reshape(256, 4, 512, 4, 3).mean((1, 3)))
            continue
        relief = tree.nodes.new('ShaderNodeTexImage')
        relief.image = packed_image('Skin relief', normal, True)
        bump = tree.nodes.new('ShaderNodeNormalMap')
        tree.links.new(relief.outputs['Color'], bump.inputs['Color'])
        tree.links.new(bump.outputs['Normal'], shader.inputs['Normal'])
        coat(model, key, colour)


# Keep the leading edges, stripe and window components. Thin paint islands
# flatten faster than the main skin, so give each its own collapse target.
RATIOS = {
    'hull': .345, 'belly': .37, 'rim': .38, 'ink': .39, 'door': .73,
    'nozzle': 1., 'nozzle_lip': 1., 'nozzle_bore': 1., 'nozzle_face': .5,
    'metal': .115, 'bell': .29, 'neck': .23, 'cream': .46, 'fin': .47,
    'stripe': 1., 'stripe_under': .74, 'grille': .41, 'glass': 1.,
    'visor_glass': 1., 'visor_frame': .66, 'bay': 1., 'visor_wall': .42,
    'dark': .59,
}


def lod(model):
    root = model.made['body']
    bounds = {obj.name: np.array(obj.bound_box) for obj in model.made.values() if obj.type == 'MESH'}
    ops = bpy.ops.object
    ops.select_all(action='DESELECT')
    root.select_set(True)
    bpy.context.view_layer.objects.active = root
    ops.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.separate(type='MATERIAL')
    ops.mode_set(mode='OBJECT')
    skins = []
    for ob in bpy.context.scene.objects:
        if ob.type != 'MESH':
            continue
        bpy.context.view_layer.objects.active = ob
        ratio = .92 if ob.name == 'hatch' else .325
        if ob.name not in model.made or ob == root:
            skins.append(ob)
            ratio = RATIOS.get(ob.data.materials[0].name, .31)
        if ratio < 1:
            mod = ob.modifiers.new('Distance', 'DECIMATE')
            mod.use_collapse_triangulate = True
            mod.ratio = ratio
            ops.modifier_apply(modifier=mod.name)
    ops.select_all(action='DESELECT')
    for ob in skins:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = root
    ops.join()
    # Restore the six extrema at the same registration planes after collapse.
    # Do this per moving group so that all pads still contact the deck.
    for name, corners in bounds.items():
        # The distant mesh has its own registered fin crown. Match the
        # original distance box down to the 2 mm packed grid.
        if name == 'body':
            corners[:,2] = np.minimum(corners[:,2],8.345)
            corners[:,1] = np.maximum(corners[:,1],-10.34778)
        mesh = model.made[name].data
        for axis in range(3):
            vmin = min(mesh.vertices, key=lambda v: v.co[axis])
            vmax = max(mesh.vertices, key=lambda v: v.co[axis])
            lo, hi = corners[:, axis].min(), corners[:, axis].max()
            for v in mesh.vertices:
                v.co[axis] = max(lo, min(hi, v.co[axis]))
            vmin.co[axis] = lo
            vmax.co[axis] = hi
        mesh.update()
    bpy.context.view_layer.update()


def registered_pivots(path, doc, binary):
    """Fix the exported joint datums after the Blender axis conversion."""
    # Parent inversion in the exporter can lose one float32 unit at the gland.
    # Keep both LODs on the exact pivot used by the page.
    positions = {"strut_aft": [-1.25, 2.121183156967163, -2.750000238418579],
                 "strut_fore": [1.25, 1.7155539989471436, 0.1999998688697815]}
    for node in doc["nodes"]:
        if node["name"] in positions:
            node["translation"] = positions[node["name"]]
    data = json.dumps(doc, separators=(",", ":"), ensure_ascii=False).encode()
    data += b" " * (-len(data) % 4)
    header = struct.pack("<4sIIII", b"glTF", 2, 28 + len(data) + len(binary), len(data), 0x4E4F534A)
    temp = path.with_suffix(".packing")
    temp.write_bytes(header + data + struct.pack("<I4s", len(binary), b"BIN\x00") + binary)
    temp.replace(path)


def save(model, dest, far):
    # Keep Blender's embedded image views through the meshopt pass.
    import kit
    for obj in model.made.values():
        if obj.type == 'MESH':
            obj.data.validate(verbose=False, clean_customdata=False)
            obj.data.update()
    model.export(str(dest))
    print(kit.pack.pack(str(dest), ('FAR',) if far else ()))
    doc, binary = kit.pack.opened(str(dest))
    registered_pivots(dest, doc, binary)
    counts = {n['name']: sum(doc['accessors'][p['indices']]['count']//3
              for p in doc['meshes'][n['mesh']]['primitives']) for n in doc['nodes'] if 'mesh' in n}
    print(dest, sum(counts.values()), counts, dest.stat().st_size, len(doc.get('images', [])), flush=True)
    return sum(counts.values())


def build(output, far):
    sys.argv = ['build.py', '--', SHIP.name, '--no-write']
    if far:
        sys.argv.append('--far')
    job = runpy.run_path(str(HERE.parents[1] / 'blender' / 'build.py'))
    model = job['model']
    import sections
    sections.fit(model, job['kit'])
    if far:
        lod(model)
    from fairing import skin_normals
    skin_normals(model.made['body'].data)
    enamel(model, job['M'], job['kit'], far)
    name = 'far.glb' if far else 'hull.glb'
    count = save(model, output / name, far)
    print(name, count, model.bounds(), flush=True)
    if not far and count > job['M'].BUDGET:
        raise ValueError(f'{count} triangles exceeds the ship budget')


if __name__ == '__main__':
    output = Path(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv and sys.argv[-1] != '--' else SHIP
    output.mkdir(exist_ok=True)
    for distance in (False, True):
        build(output, distance)




