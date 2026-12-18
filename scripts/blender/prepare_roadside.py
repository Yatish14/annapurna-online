"""
Prepares the coconut palms along the road past the shops (docs/3d-story-plan.md, step 6.3).

    npm run story:roadside                 (after npm run story:assets)

Reads the Coconut Palm (by evolveduk on Sketchfab, CC-BY) from assets/3d/source/sketchfab/coconut_palm and writes
public/story/roadside.glb: one palm, "Palm", standing on the ground at its origin, 9 m tall. The page
(components/story/Roadside.tsx) draws many copies of it along the road in one go (instancing), with the street
lights, which are simple enough to make in code.
"""
import bpy
import math
import os
import sys

import numpy as np
from mathutils import Matrix, Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ROOT = ARGS[0] if ARGS and not ARGS[0].startswith("--") else os.getcwd()
SKETCHFAB = os.path.join(ROOT, "assets", "3d", "source", "sketchfab")
OUT = os.path.join(ROOT, "assets", "3d", "build", "roadside")
PUBLIC = os.path.join(ROOT, "public", "story")
PALM_TRIANGLES = 8000
PALM_HEIGHT = 9.0

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def imported(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


def flatten(objs, name):
    """One mesh object in world space, standing on z = 0, centred on its trunk or post."""
    meshes = [o for o in objs if o.type == "MESH"]
    others = [o.name for o in objs if o.type != "MESH"]  # empties: removed once the meshes are joined
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    if len(meshes) > 1:
        bpy.ops.object.join()
    one = bpy.context.view_layer.objects.active
    one.data.transform(one.matrix_world)
    one.matrix_world.identity()
    co = np.empty(len(one.data.vertices) * 3, np.float32)
    one.data.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    low = co[co[:, 2] < co[:, 2].min() + 0.3]  # the base: the bottom 30 cm
    base = Vector((low[:, 0].mean(), low[:, 1].mean(), co[:, 2].min()))
    one.data.transform(Matrix.Translation(-base))
    for name in others:
        if name in bpy.data.objects:
            bpy.data.objects.remove(bpy.data.objects[name], do_unlink=True)
    one.name = name
    return one


def decimate(o, target):
    if tris(o) <= target:
        return
    m = o.modifiers.new("Simplify", "DECIMATE")
    m.ratio = target / tris(o)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=m.name)


# ---------------------------------------------------------------- the coconut palm

palm = flatten(imported(os.path.join(SKETCHFAB, "coconut_palm", "coconut_palm.glb")), "Palm")
before = tris(palm)
decimate(palm, PALM_TRIANGLES)
# A grown coconut palm by an Andhra road: about 9 m to the top of its crown
height = max((palm.matrix_world @ v.co).z for v in palm.data.vertices)
palm.data.transform(Matrix.Scale(PALM_HEIGHT / height, 4))
print(f"PALM {before} -> {tris(palm)} triangles, scaled to {PALM_HEIGHT} m")

# ---------------------------------------------------------------- textures, a picture to check, export

for img in [i for i in bpy.data.images if i.size[0]]:
    w, h = img.size
    limit = 1024
    if max(w, h) > limit:
        k = limit / max(w, h)
        w, h = max(1, round(w * k)), max(1, round(h * k))
        img.scale(w, h)
    # Blender can't write black-and-white pictures as WebP: copy each into a fresh full-colour one (as bake_shop.py)
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    fresh = bpy.data.images.new(f"{img.name}~", w, h, alpha=bool(px[3::4].min() < 0.999))
    fresh.colorspace_settings.name = img.colorspace_settings.name
    fresh.alpha_mode = img.alpha_mode
    fresh.pixels.foreach_set(px)
    fresh.pack()
    name = img.name
    img.user_remap(fresh)
    bpy.data.images.remove(img)
    fresh.name = name

os.makedirs(OUT, exist_ok=True)
world = bpy.data.worlds.new("Sky")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.75, 0.8, 0.9, 1)
sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
sun.data.energy = 3
sun.rotation_euler = (math.radians(45), 0, math.radians(30))
scene.collection.objects.link(sun)
cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
scene.collection.objects.link(cam)
scene.camera = cam
cam.location = (0, -22, 4)
cam.rotation_euler = (Vector((0, 0, 4.5)) - cam.location).to_track_quat("-Z", "Y").to_euler()
cam.data.lens = 35
engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
scene.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in engines else "BLENDER_EEVEE_NEXT"
scene.render.resolution_x, scene.render.resolution_y = 720, 480
scene.render.filepath = os.path.join(OUT, "roadside.png")
bpy.ops.render.render(write_still=True)
bpy.data.objects.remove(cam)
bpy.data.objects.remove(sun)

bpy.ops.object.select_all(action="DESELECT")
palm.select_set(True)
glb = os.path.join(PUBLIC, "roadside.glb")
bpy.ops.export_scene.gltf(
    filepath=glb,
    export_format="GLB",
    use_selection=True,
    export_image_format="WEBP",
    export_image_quality=80,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
)
print(f"EXPORTED {glb}: {os.path.getsize(glb) / 1e6:.1f} MB")
