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


def painted_cel(key):
    """The lower mint reflection is a drawn arc. The upper flick is a single cutout."""
    v, u = np.ogrid[:512,:1024]
    z = (u + .5)*18/1024 - 6.5
    y = (v + .5)*7/512
    mint = [92,228,130]
    if key == 'belly':
        from fairing import curve
        edge = curve(z.ravel(),[(-6.5,3.75),(-5.7,3.28),(-4.6,2.98),
                     (-2.2,2.48),(.6,2.61),(3.7,2.72),(5.1,2.73),
                     (6.15,2.66),(7.4,3.29),(8.5,3.52),(10.26,3.49),(11.5,3.48)])
        return np.where((y>edge)[...,None],mint,[47,141,81])/255.
    if key == 'hull':
        # Return the highlight to the crown ahead of the last light.
        centre = 5.22-.172*(z-4)-.040*(z-4)**2
        glint = ((y-centre)/.61)**2+((z-4.93)/4.5)**2<1
        return np.where(glint[...,None],[158,255,151],mint)/255.
    return np.broadcast_to(np.array([10,181,124])/255.,(128,256,3)).copy()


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
                    uv.data[loop].uv = (
                        (.03+.215*(z+7.72)/8, .025+.18*y/3.6)
                        if y<3.52 and z<0 else (.04,.29))
                continue
            if key == 'visor_glass':
                uv.data[loop].uv = (.5 + x / 3.5, (y - 3.5) / 2.1)
                continue
            # Fold the two well walls under the shadow on their own UV
            # corners. The visible flank keeps one continuous chart.
            if 5.1 < -poly.center.y < 8.46 and abs(poly.center.x)<.86 and poly.center.z<3.8:
                # Jamb and ceiling charts. Boolean returns can inherit
                # either half's paint. Both fold onto the shadow swatch.
                if key=='hull':
                    uv.data[loop].uv = (.07,.07)
                    continue
                y = 1.5
            uv.data[loop].uv = ((z+6.5)/18, y/7)
    badge = insignia(M.PAINTS['fin'][0])
    sheet = np.empty((2048,4096,3),dtype=np.float32)
    sheet[:] = badge[0,0]
    # Rear shadow and top highlight share the roundel's chart.
    v,u=np.ogrid[:2048,:4096]
    run = -abs(u/4096-.5)*4*1.105*centre['size']+centre['z']
    h = (v/2048-.5)*2*1.105*centre['size']+centre['y']-.08
    shade = h<np.interp(run,[-12.,-8.2,-7.5,-6.7,-6.26,-5.9,-5.4],[8.15,6.78,6.51,6.02,5.48,5.1,4.78])
    sheet[shade]=[.015,.279,.252]
    sheet[512:1536,1536:2560] = np.where(
        (np.abs(badge-badge[0,0]).max(2)>.001)[...,None],
        badge,sheet[512:1536,1536:2560])
    # The runner shares the badge atlas but has its own chart below it.
    # Roll the return shade into the concave heel and the long contact edge.
    v,u=np.ogrid[:474,:1152]
    run=(u/4096-.03)*8/.215-7.72
    h=(v/2048-.025)*3.6/.18
    shade=(run < -4.31+.63*np.tanh((1.70-h)*2.3)) | (h<.128)
    flare=np.abs(run+.34+(2.25-h)*.77)<.165
    sheet[:474,:1152]=np.where(shade[...,None],[.014,.288,.251],
             np.where((flare & (h>1.0) & (h<2.36))[...,None],[.047,.73,.49],badge[0,0]))
    coat(model, 'fin', sheet)
    v, u = np.mgrid[0:256,0:512] / np.array([256,512])[:,None,None]
    band = u + .21*v
    streak = ((band>.29)&(band<.305)) | ((band>.32)&(band<.39))
    sky = np.array([.70,.925,.955]) * (1.-.03*v[:,:,None])
    sky[streak] = [.90,1.,1.]
    coat(model, 'visor_glass', sky)
    for key in ('hull','belly'):
        coat(model,key,painted_cel(key))


# Keep the leading edges, stripe and window components. Thin paint islands
# flatten faster than the main skin, so give each its own collapse target.
RATIOS = {
    'hull': .345, 'belly': .37, 'rim': .38, 'ink': .39, 'door': .73,
    'nozzle': 1., 'nozzle_lip': 1., 'nozzle_bore': 1., 'nozzle_face': .5,
    'metal': .115, 'bell': .29, 'neck': .23, 'cream': .46, 'fin': .47,
    'stripe': 1., 'stripe_under': .74, 'grille': .41, 'glass': 1.,
    'visor_glass': 1., 'visor_frame': .86, 'bay': 1., 'visor_wall': .42,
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
        # Keep the extremal flats under the toe and stair stringers.
        ratio = {'hatch': .8, 'lips': .65, 'stair': 0.87,
                 'strut_aft': 1., 'strut_fore': 1.}.get(ob.name,.26)
        if ob.name not in model.made or ob == root:
            skins.append(ob)
            key = ob.data.materials[0].name
            ratio = .425 * RATIOS.get(key, .32)
            # Keep the coloured rim of the motor and the green / cream
            # saddle break. They are long, narrow closed curves at 54 m.
            keep = {'ink': 0.44, 'fin': 0.37, 'cream': .32, 'bell': .32, 'neck': .33,
                    'stripe': .78, 'hull': 0.208, 'belly': 0.208, 'stripe_under': .63, 'visor_glass': 1.,
                    'glass': .8, 'dark': 0.38,  'nozzle': .59, 'nozzle_lip': .72, 'gun': .16, 'grille': 0.45, 'rim': .33}
            ratio = keep.get(key,ratio)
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
    from mathutils import Vector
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
        # Re-seat the actual outer tip and bearing vertices after
        # simplification. These are the original far-mesh drawing datums
        # in body space. The stair and ski share the boarding hinge.
        world = model.made[name].matrix_world
        to_local = world.inverted()
        if name == 'body':
            tip = min(mesh.vertices, key=lambda v: v.co.y)
            tip.co = to_local @ Vector((0.,12.32,8.217))
            for side in (-1,1):
                pad=min((v for v in mesh.vertices if side*v.co.x>3),
                        key=lambda v:v.co.z)
                pad.co = to_local @ Vector((side*3.45,7.70,0.))
        if name in ('stair','lips'):
            # The distant stair bears at the inner stringer. The toe
            # lands on the rolled edge, separate from the sleeping hinge.
            for vertex in mesh.vertices:
                point=world @ vertex.co
                if point.z < .001:
                    point.z=.002
                    vertex.co = to_local @ point
            for side in (-1,1):
                target = Vector((side*.39,-7.22,0.) if name=='lips' else (side*.52,-7.28,0.))
                if name=='stair' and side<0:
                    continue
                pad=min(mesh.vertices,key=lambda v:((world@v.co)-target).length_squared)
                pad.co=to_local @ target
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




