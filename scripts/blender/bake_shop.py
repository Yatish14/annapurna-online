"""
Bakes the shop's light and exports it for the page (docs/3d-story-plan.md, step R3).

    npm run story:bake                     (after npm run story:build)
    npm run story:bake -- --quick          (a fast, rough run to check everything works: few samples, small maps)
    npm run story:bake -- --samples 512    (cleaner light, slower)

Opens assets/3d/build/shop.blend and writes:
    public/story/shop.glb                  the shop: Draco-compressed meshes, WebP textures
    public/story/lightmaps/<group>.webp    the light Cycles worked out, one picture per group
    public/story/lightmaps.json            how bright each picture is meant to be (see "Saving a light map"), and
                                           the brightness of the vertex colours ("Light") of the downloaded models
    public/story/credits.json              who made each downloaded model and texture
and assets/3d/build/shop_baked.blend plus previews/lm_<group>.png to look at.

What "baking" means here: Cycles traces the light once, on this computer (sun, sky, tube lights, the desk lamp,
light bouncing off the walls, soft shadows, dark corners), and stores how much light reaches every bit of every
surface in a picture: a light map. The page then shows that light without working it out again, so a phone
gets the look of a slow, realistic render at game speed.

Each object gets a second set of UV coordinates ("Lightmap") that unfolds all of its surfaces flat, without
overlaps, into its group's picture; the objects' own textures keep their first UV set.
"""
import bpy
import bmesh
import json
import math
import os
import shutil
import sys
import time

import numpy as np
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ROOT = ARGS[0] if ARGS and not ARGS[0].startswith("--") else os.getcwd()
QUICK = "--quick" in ARGS


def arg(name, default):
    return int(ARGS[ARGS.index(name) + 1]) if name in ARGS else default


SAMPLES = arg("--samples", 12 if QUICK else 256)
BUILD = os.path.join(ROOT, "assets", "3d", "build")
PUBLIC = os.path.join(ROOT, "public", "story")
LIGHTMAPS = os.path.join(PUBLIC, "lightmaps")
started = time.time()


def log(*parts):
    print(f"[{time.time() - started:6.0f}s]", *parts, flush=True)


def B(x, y, z):  # page (three.js) coordinates to Blender's, as in build_shop.py
    return Vector((x, -z, y))


bpy.ops.wm.open_mainfile(filepath=os.path.join(BUILD, "shop.blend"))
scene = bpy.context.scene
view_layer = bpy.context.view_layer


def top(o):
    while o.parent:
        o = o.parent
    return o


def meshes_under(root):
    return [o for o in [root, *root.children_recursive] if o.type == "MESH"]


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


# ---------------------------------------------------------------- 1. slim the downloaded models

# Some downloads are far more detailed than a phone needs (the fingerprint scanner alone had 52,000 triangles).
# Each model gets a budget; Blender's Decimate merges the smallest details until it fits. Small parts and the
# plant's leaves (flat cards whose outline matters) are left alone.
BUDGET = {
    "Photocopier": 20000, "Office_Chair": 10000, "Printer": 10000, "Plant": 14000, "Laminator": 5000,
    "Desk_Lamp": 5000, "Fingerprint_Scanner": 2500, "Card_Machine": 4000, "Keyboard": 6000, "Tablet": 2000,
    "Carton_1": 800, "Carton_2": 800, "Fan": 5000, "CCTV": 2500, "AC_Outdoor": 5000, "Clipboard": 2000,
    "Stationery": 3000, "Stapler": 2500,
}
DEFAULT_BUDGET = 8000
depsgraph = bpy.context.evaluated_depsgraph_get()
before = sum(tris(o) for o in bpy.data.objects if o.type == "MESH")
for root in [o for o in bpy.data.objects if o.parent is None and o.type == "EMPTY"]:
    parts = meshes_under(root)
    total = sum(tris(o) for o in parts)
    budget = BUDGET.get(root.name, DEFAULT_BUDGET)
    if total <= budget:
        continue
    kept = [o for o in parts if tris(o) < 300 or "leaves" in o.name]
    slim = [o for o in parts if o not in kept]
    rest = sum(tris(o) for o in slim)
    ratio = max(0.02, (budget - sum(tris(o) for o in kept)) / rest)
    for o in slim:
        mod = o.modifiers.new("Slim", "DECIMATE")
        mod.ratio = ratio
    depsgraph.update()
    for o in slim:
        new = bpy.data.meshes.new_from_object(o.evaluated_get(depsgraph), preserve_all_data_layers=True,
                                              depsgraph=depsgraph)
        old = o.data
        o.modifiers.clear()
        o.data = new
        if old.users == 0:
            bpy.data.meshes.remove(old)
    log(f"slimmed {root.name}: {total} -> {sum(tris(o) for o in parts)} triangles")
log(f"triangles: {before} -> {sum(tris(o) for o in bpy.data.objects if o.type == 'MESH')}")

# ---------------------------------------------------------------- 2. smaller textures

# 1024 px for anything big enough to fill the screen (floor, walls, desk, copier); 512 px for small things
# (stapler, card machine). The exporter then saves them as WebP, which is much smaller than JPEG.


def longest_side(root):
    pts = [o.matrix_world @ Vector(c) for o in meshes_under(root) for c in o.bound_box]
    if not pts:
        return 0.0
    return max(max(p[i] for p in pts) - min(p[i] for p in pts) for i in range(3))


material_size = {}  # material -> size of the biggest thing that uses it, in metres
for o in [o for o in bpy.data.objects if o.type == "MESH"]:
    size = longest_side(top(o))
    for slot in o.material_slots:
        if slot.material:
            material_size[slot.material] = max(material_size.get(slot.material, 0.0), size)
image_limit = {}
for mat, size in material_size.items():
    if not mat.node_tree:
        continue
    for node in mat.node_tree.nodes:
        if node.type == "TEX_IMAGE" and node.image:
            limit = 1024 if size > 0.7 else 512
            image_limit[node.image] = max(image_limit.get(node.image, 0), limit)
shrunk = 0
for img, limit in image_limit.items():
    w, h = img.size
    if max(w, h) > limit:
        k = limit / max(w, h)
        w, h = max(1, round(w * k)), max(1, round(h * k))
        img.scale(w, h)
        shrunk += 1
    # Blender can't write black-and-white pictures (most roughness maps) as WebP, so every texture is copied
    # into a fresh full-colour picture, packed into the .blend, which takes the original's place everywhere.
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
log(f"textures: {shrunk} of {len(image_limit)} made smaller")

# ---------------------------------------------------------------- 3. where each object's light is stored

# Big, plain surfaces get light maps, four pictures: the room's shell, the furniture built here (desk, counter,
# side table), the outside of the buildings with the shutters, and the ground.
# The downloaded models (copier, printer, chair, plant, fan...) are made of thousands of small pieces; unfolded
# into a picture they would be specks with gaps between them. They keep their light in their corner points
# instead ("vertex colours", the "vertex" group), which suits such detailed shapes.
# Things that are see-through (glass) and the thin wires store no light.
ROOM = {"Floor", "Ceiling", "Wall_Back", "Wall_Left", "Wall_Right"}
GROUND = {"Ground", "Road", "Pavement", "Kerb", "Doorstep"}
MAPPED_MODELS = {"Shutter_Left", "Shutter_Right"}  # downloaded, but big and plain: light maps suit them
NO_MAP = ("Glass", "Wire_")
# How much detail each object gets, compared with others in its picture
WEIGHT = {"Ground": 0.15, "Road": 0.5, "Doorstep": 2.0, "Kerb": 1.5,
          "Left_1_Body": 0.6, "Left_2_Body": 0.5, "Right_1_Body": 0.6, "Right_2_Body": 0.5,
          "Shutter_Left": 2.0, "Shutter_Right": 2.0, "Facade_Band": 1.5, "Pillar_Left": 1.5, "Pillar_Right": 1.5,
          "Desk_Top": 2.0, "Counter_Top": 2.0, "SideTable_Top": 1.5}
SIZE = {"room": 2048, "props": 1024, "outside": 2048, "ground": 1024}
if QUICK:
    SIZE = {k: 512 for k in SIZE}


def group_of(o):
    root = top(o)
    if any(word in root.name or word in o.name for word in NO_MAP):
        return None
    if root.type == "EMPTY" and root.name not in MAPPED_MODELS:
        return "vertex"
    cols = {c.name for c in root.users_collection}
    if root.name in ROOM:
        return "room"
    if root.name in GROUND:
        return "ground"
    if cols & {"Furniture", "Equipment"}:
        return "props"
    if cols & {"Building", "Street"}:
        return "outside"
    return None


groups = {name: [] for name in [*SIZE, "vertex"]}
for o in [o for o in bpy.data.objects if o.type == "MESH"]:
    g = group_of(o)
    if g:
        groups[g].append(o)
log("groups:", {g: len(objs) for g, objs in groups.items()})

# ---------------------------------------------------------------- 4. drop faces no camera can see

# A wall's outside face, the floor's underside, the back and sides of the neighbours' buildings: nobody ever sees
# them, and in a light map they would take up as much room as the faces that matter.
ROOM_CENTRE = B(0, 1.6, -1.075)


def drop_faces(o, hidden):
    mw = o.matrix_world
    normal_mw = mw.to_3x3().inverted().transposed()
    bm = bmesh.new()
    bm.from_mesh(o.data)
    gone = [f for f in bm.faces if hidden(mw @ f.calc_center_median(), (normal_mw @ f.normal).normalized())]
    if gone and len(gone) < len(bm.faces):
        bmesh.ops.delete(bm, geom=gone, context="FACES")
        bm.to_mesh(o.data)
    bm.free()


for o in groups["room"]:
    drop_faces(o, lambda c, n: (c - ROOM_CENTRE).dot(n) > 0)  # facing away from the middle of the room
for o in [o for o in groups["outside"] if o.name.endswith("_Body")]:
    outer = {"Left_2_Body": -1, "Right_2_Body": 1}.get(o.name)  # the row's two far ends show their side

    def hidden(c, n, outer=outer):
        if n.y > 0.5 or n.z < -0.5:  # the back (away from the street) and the bottom
            return True
        return abs(n.x) > 0.5 and not (outer and n.x * outer > 0)

    drop_faces(o, hidden)

# ---------------------------------------------------------------- 5. the Lightmap UV set

# The page paints the signboard and the services list onto these two faces (canvas drawings: Blender can't join
# Telugu letters). The drawing covers the front face exactly: left to right, bottom to top.
for name in ("Signboard_Face", "ServicesBoard_Face"):
    o = bpy.data.objects[name]
    me, mw = o.data, o.matrix_world
    pts = [mw @ v.co for v in me.vertices]
    x0, x1 = min(p.x for p in pts), max(p.x for p in pts)
    z0, z1 = min(p.z for p in pts), max(p.z for p in pts)
    uv = me.uv_layers[0]
    for loop in me.loops:
        p = mw @ me.vertices[loop.vertex_index].co
        uv.data[loop.index].uv = ((p.x - x0) / (x1 - x0), (p.z - z0) / (z1 - z0))


scene.tool_settings.use_uv_select_sync = True


def uv_maps_used(o):
    used = set()
    for slot in o.material_slots:
        if slot.material and slot.material.node_tree:
            for node in slot.material.node_tree.nodes:
                if node.type in ("UVMAP", "NORMAL_MAP") and getattr(node, "uv_map", ""):
                    used.add(node.uv_map)
    return used


def add_lightmap_uv(o):
    me = o.data
    if len(me.uv_layers) == 0:
        me.uv_layers.new(name="UVMap")
    used = uv_maps_used(o)
    for name in [l.name for l in me.uv_layers][1:]:  # extra UV sets nothing reads
        if name not in used:
            me.uv_layers.remove(me.uv_layers[name])
    lm = me.uv_layers.new(name="Lightmap")
    for layer in me.uv_layers:
        layer.active_render = layer == me.uv_layers[0]  # textures keep reading the first set
    me.uv_layers.active = lm
    return len(me.uv_layers) - 1


def polygon_uv_area(me):
    uv = np.empty(len(me.loops) * 2, np.float32)
    me.attributes["Lightmap"].data.foreach_get("vector", uv)
    uv = uv.reshape(-1, 2)
    starts = np.empty(len(me.polygons), np.int32)
    counts = np.empty(len(me.polygons), np.int32)
    me.polygons.foreach_get("loop_start", starts)
    me.polygons.foreach_get("loop_total", counts)
    nxt = np.arange(len(me.loops)) + 1  # each loop's next loop in its polygon, wrapping round
    ends = starts + counts
    nxt[ends - 1] = starts
    cross = uv[:, 0] * uv[nxt, 1] - uv[nxt, 0] * uv[:, 1]
    return abs(float(cross.sum())) / 2 if len(cross) else 0.0  # islands never overlap, so the sum is fine


def world_area(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.transform(o.matrix_world)
    area = sum(f.calc_area() for f in bm.faces)
    bm.free()
    return area


def unwrap(objs, pixels):
    bpy.ops.object.mode_set(mode="OBJECT") if bpy.context.mode != "OBJECT" else None
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0, area_weight=0.0,
                             correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    # Smart project sizes each object by its own units; make every object's detail match its real size
    scaled = {}
    for o in objs:
        me = o.data
        uv_area = polygon_uv_area(me)
        if uv_area <= 0:
            continue
        k = math.sqrt(world_area(o) * WEIGHT.get(top(o).name, 1.0) / uv_area)
        uv = np.empty(len(me.loops) * 2, np.float32)
        me.attributes["Lightmap"].data.foreach_get("vector", uv)
        scaled[o] = uv * k
    # ...then shrink them all together back into the 0..1 square: the packer keeps islands in the square
    # (UDIM tile) they start in, so anything left outside would miss the picture
    top_value = max((float(uv.max()) for uv in scaled.values() if len(uv)), default=1.0)
    for o, uv in scaled.items():
        o.data.attributes["Lightmap"].data.foreach_set("vector", np.clip(uv / (top_value * 1.001), 0.0, 0.999))
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    margin = 3 / pixels  # about 3 pixels between islands, so light doesn't bleed from one to the next
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", margin=margin,
                            shape_method="CONCAVE")
    bpy.ops.object.mode_set(mode="OBJECT")


for name in SIZE:
    objs = groups[name]
    for o in objs:
        o["lightmap"] = name
        o["lightmap_uv"] = add_lightmap_uv(o)
    unwrap(objs, SIZE[name])
    log(f"unwrapped {name}: {len(objs)} objects")

# ---------------------------------------------------------------- 6. bake

scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = SAMPLES
scene.cycles.max_bounces = 6
scene.cycles.diffuse_bounces = 4
scene.cycles.glossy_bounces = 2
scene.cycles.transmission_bounces = 4
scene.cycles.transparent_max_bounces = 8
scene.render.bake.margin = 4
scene.render.bake.margin_type = "EXTEND"

shutters = [o for o in bpy.data.objects if top(o).name in ("Shutter_Left", "Shutter_Right")]
fallback = None


def merged_copy(objs):
    """Cycles sets itself up again for every object it bakes (about a second each; the shop has hundreds), so
    it bakes one merged copy of a group instead, while the originals step aside. Each copied point remembers
    which object and which point it came from (src_object, src_point), to hand vertex colours back."""
    copies = []
    for i, o in enumerate(objs):
        c = o.copy()
        c.data = o.data.copy()
        scene.collection.objects.link(c)
        c.parent = None
        c.matrix_world = o.matrix_world.copy()
        c.hide_render = False
        n = len(c.data.vertices)
        c.data.attributes.new("src_object", "INT", "POINT").data.foreach_set("value", np.full(n, i, np.int32))
        c.data.attributes.new("src_point", "INT", "POINT").data.foreach_set("value", np.arange(n, dtype=np.int32))
        copies.append(c)
        o.hide_render = True
    bpy.ops.object.select_all(action="DESELECT")
    for c in copies:
        c.select_set(True)
    view_layer.objects.active = copies[0]
    bpy.ops.object.join()
    return view_layer.objects.active


def drop_merged(merged, objs):
    mesh = merged.data
    bpy.data.objects.remove(merged)
    bpy.data.meshes.remove(mesh)
    for o in objs:
        o.hide_render = False


def denoise(image):
    """A bake with a few hundred samples is still speckled. Intel's Open Image Denoise (built into Blender's
    compositor) smooths the speckles and keeps the edges of shadows. It runs in a scene of its own, with nothing
    to render, so only the compositor works: the light map in, the cleaned one out to a float EXR file."""
    work = bpy.data.scenes.new("Denoise")
    work.render.engine = "BLENDER_WORKBENCH"
    work.view_settings.view_transform = "Standard"
    tree = bpy.data.node_groups.new("Denoise_Lightmap", "CompositorNodeTree")
    work.compositing_node_group = tree
    source = tree.nodes.new("CompositorNodeImage")
    source.image = image
    clean = tree.nodes.new("CompositorNodeDenoise")
    clean.inputs["HDR"].default_value = True
    tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    out = tree.nodes.new("NodeGroupOutput")
    tree.links.new(source.outputs["Image"], clean.inputs["Image"])
    tree.links.new(clean.outputs["Image"], out.inputs[0])
    r = work.render
    r.resolution_x, r.resolution_y = image.size
    r.resolution_percentage = 100
    r.image_settings.file_format = "OPEN_EXR"
    r.image_settings.color_mode = "RGBA"
    r.image_settings.color_depth = "32"
    r.filepath = os.path.join(BUILD, f"{image.name}_clean.exr")
    bpy.ops.render.render(write_still=True, scene=work.name)
    cleaned = bpy.data.images.load(r.filepath)
    cleaned.colorspace_settings.name = image.colorspace_settings.name
    bpy.data.scenes.remove(work)
    bpy.data.node_groups.remove(tree)
    bpy.data.images.remove(image)
    return cleaned


def srgb(x):
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 0.0031308), 1 / 2.4) - 0.055)


os.makedirs(LIGHTMAPS, exist_ok=True)
os.makedirs(os.path.join(BUILD, "previews"), exist_ok=True)
manifest = {}
for name, size in SIZE.items():
    objs = groups[name]
    target = bpy.data.images.new(f"Bake_{name}", size, size, alpha=False, float_buffer=True)
    # Every material of these objects gets an image node pointing at the picture; Cycles writes into it
    for o in objs:
        if not o.material_slots or any(s.material is None for s in o.material_slots):
            if fallback is None:
                fallback = bpy.data.materials.new("Plain_Grey")
            if not o.material_slots:
                o.data.materials.append(fallback)
            for s in o.material_slots:
                if s.material is None:
                    s.material = fallback
        for slot in o.material_slots:
            mat = slot.material
            if not mat.node_tree:
                mat.use_nodes = True
            nodes = mat.node_tree.nodes
            node = nodes.get("Bake_Target") or nodes.new("ShaderNodeTexImage")
            node.name = "Bake_Target"
            node.image = target
            nodes.active = node
    # The room and everything in it are baked with the shutters rolled up (open), as the film shows them
    for o in shutters:
        o.hide_render = name != "outside"
    merged = merged_copy(objs)
    t = time.time()
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, uv_layer="Lightmap", margin=4,
                        use_clear=True, target="IMAGE_TEXTURES")
    log(f"baked {name} ({size}px, {SAMPLES} samples) in {time.time() - t:.0f}s")
    drop_merged(merged, objs)
    target = denoise(target)

    # ------------------------------------------------ Saving a light map
    # The bake holds light amounts with no upper limit. A picture file holds 0..1, so every value is divided by
    # `intensity` (set so only the brightest specks clip) and stored with the same curve as photos (sRGB),
    # which keeps detail in the shadows. The page multiplies back by `intensity` (lightmaps.json).
    channels = len(target.pixels) // (size * size)
    px = np.empty(size * size * channels, np.float32)
    target.pixels.foreach_get(px)
    rgb = px.reshape(-1, channels)[:, :3]
    lum = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    lit = lum[lum > 0]
    intensity = float(np.percentile(lit, 99.7)) / 0.9 if len(lit) else 1.0
    out = np.ones((size * size, 4), np.float32)
    out[:, :3] = srgb(np.clip(rgb / intensity, 0.0, 1.0))
    picture = bpy.data.images.new(f"Lightmap_{name}", size, size, alpha=False)
    picture.colorspace_settings.name = "Non-Color"  # the numbers are already sRGB: store them as they are
    picture.pixels.foreach_set(out.ravel())
    for fmt, path, extra in (("WEBP", os.path.join(LIGHTMAPS, f"{name}.webp"), {"quality": 90}),
                             ("PNG", os.path.join(BUILD, "previews", f"lm_{name}.png"), {})):
        picture.filepath_raw = path
        picture.file_format = fmt
        try:
            picture.save(**extra)
        except TypeError:  # older Blender: no quality argument
            picture.save()
    manifest[name] = {"file": f"/story/lightmaps/{name}.webp", "intensity": round(intensity, 5)}
    log(f"saved {name}: intensity {intensity:.4f}")

# ---------------------------------------------------------------- 6b. the downloaded models: vertex colours

# Each corner point of the models gets the light that reaches it, stored in a colour attribute named "Light".
# There's no denoiser for points, so they get more samples (they are few: about 70,000 points in all).
for o in shutters:
    o.hide_render = True  # the room's things are lit with the shutters rolled up
objs = groups["vertex"]
merged = merged_copy(objs)
me = merged.data
light = me.color_attributes.new("Light", "FLOAT_COLOR", "POINT")
me.color_attributes.active_color = light
scene.cycles.samples = max(48, SAMPLES * 4)
t = time.time()
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, target="VERTEX_COLORS", use_clear=True)
log(f"baked vertex colours ({len(me.vertices)} points, {scene.cycles.samples} samples) in {time.time() - t:.0f}s")
scene.cycles.samples = SAMPLES
count = len(me.vertices)
colours = np.empty(count * 4, np.float32)
light.data.foreach_get("color", colours)
colours = colours.reshape(-1, 4)
src_object = np.empty(count, np.int32)
src_point = np.empty(count, np.int32)
me.attributes["src_object"].data.foreach_get("value", src_object)
me.attributes["src_point"].data.foreach_get("value", src_point)
lum = colours[:, :3] @ np.array([0.2126, 0.7152, 0.0722], np.float32)
lit = lum[lum > 0]
intensity = float(np.percentile(lit, 99.7)) / 0.9 if len(lit) else 1.0
# Stored as plain (linear) numbers from 0 to 1, like the light maps: divided by `intensity`
for i, o in enumerate(objs):
    mine = src_object == i
    values = np.ones((len(o.data.vertices), 4), np.float32)
    values[src_point[mine], :3] = np.clip(colours[mine, :3] / intensity, 0.0, 1.0)
    attr = o.data.color_attributes.new("Light", "FLOAT_COLOR", "POINT")
    attr.data.foreach_set("color", values.ravel())
    o["lightmap"] = "vertex"
drop_merged(merged, objs)
manifest["vertex"] = {"attribute": "Light", "intensity": round(intensity, 5)}
log(f"saved vertex colours: intensity {intensity:.4f}")

for o in shutters:
    o.hide_render = False

# The bake nodes and pictures are only for baking: take them out before exporting
for mat in bpy.data.materials:
    if mat.node_tree and "Bake_Target" in mat.node_tree.nodes:
        mat.node_tree.nodes.remove(mat.node_tree.nodes["Bake_Target"])
for img in [i for i in bpy.data.images if i.name.startswith(("Bake_", "Lightmap_"))]:
    bpy.data.images.remove(img)

# Who made the downloaded models and textures (written by npm run story:assets), for the page's credits
shutil.copyfile(os.path.join(ROOT, "assets", "3d", "source", "credits.json"), os.path.join(PUBLIC, "credits.json"))
with open(os.path.join(PUBLIC, "lightmaps.json"), "w", encoding="utf-8") as f:
    json.dump({"samples": SAMPLES, "groups": manifest}, f, indent=2)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BUILD, "shop_baked.blend"))

# ---------------------------------------------------------------- 7. export

# Cameras and lights stay behind: the page has its own camera, and the light is in the light maps now.
for o in [o for o in bpy.data.objects if o.type in ("CAMERA", "LIGHT")]:
    bpy.data.objects.remove(o, do_unlink=True)
glb = os.path.join(PUBLIC, "shop.glb")
bpy.ops.export_scene.gltf(
    filepath=glb,
    export_format="GLB",
    export_extras=True,  # each object's "lightmap" (group) and "lightmap_uv" (which UV set) travel with it
    export_texcoords=True,
    export_vertex_color="NAME",  # only the baked "Light" colours, as COLOR_0
    export_vertex_color_name="Light",
    export_all_vertex_colors=False,
    export_normals=True,
    export_tangents=False,
    export_cameras=False,
    export_lights=False,
    export_animations=False,
    export_apply=True,
    export_image_format="WEBP",
    export_image_quality=80,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
    export_draco_position_quantization=14,
    export_draco_normal_quantization=10,
    export_draco_texcoord_quantization=14,
)
sizes = {f: os.path.getsize(os.path.join(LIGHTMAPS, f)) for f in os.listdir(LIGHTMAPS)}
log(f"EXPORTED {glb}: {os.path.getsize(glb) / 1e6:.1f} MB; light maps "
    + ", ".join(f"{f} {s / 1e3:.0f} KB" for f, s in sizes.items()))
