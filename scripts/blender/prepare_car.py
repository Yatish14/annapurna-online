"""
Prepares dad's car for the page (docs/3d-story-plan.md, step 6).

    npm run story:car                      (after npm run story:assets)

Reads assets/3d/source/sketchfab/kia_carens (the 2022 Indian Kia Carens, by geyges on Sketchfab) and writes
public/story/car.glb and public/story/car.json, with pictures in assets/3d/build/car/ to check.

What it does:
  - paints it white (dad's colour; the model came in green), with a glossy clear coat, and lightens the window
    tint so dad can be seen driving;
  - makes it a 6-speed manual like dad's: takes out the automatic's gear selector and its P-R-N-D plate, and builds
    a gear stick (leather boot, shaft, knob with the 1-6 pattern on top) and a clutch pedal;
  - turns it to face +x (the page's road runs along x), wheels on the ground, the middle between the axles at 0;
  - keeps what moves as separate parts: the four wheels (the front two also steer), the steering wheel and the gear
    stick. Everything else is merged, one piece per material, so the browser draws it in few steps;
  - measures what dad's driving pose needs (the seat, the steering wheel's rim, the gear knob, the pedals) into
    car.json, which the page and prepare_dad.py both read;
  - shrinks the textures and exports one Draco-compressed .glb.

Blender's axes here: the car faces +x, its left is +y, up is +z. The page's are x, z (up), -y.
"""
import bpy
import bmesh
import json
import math
import os
import re
import sys

import numpy as np
from mathutils import Matrix, Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ROOT = ARGS[0] if ARGS and not ARGS[0].startswith("--") else os.getcwd()
SRC = os.path.join(ROOT, "assets", "3d", "source", "sketchfab", "kia_carens", "kia_carens.glb")
OUT = os.path.join(ROOT, "assets", "3d", "build", "car")
PUBLIC = os.path.join(ROOT, "public", "story")

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def page(v):
    """A Blender point or direction in the page's (three.js) axes, rounded for car.json."""
    return [round(v.x, 4), round(v.z, 4), round(-v.y, 4)]


def tris(me):
    return sum(len(p.vertices) - 2 for p in me.polygons)


def ancestors(o):
    names = []
    while o:
        names.append(o.name)
        o = o.parent
    return names


# ---------------------------------------------------------------- import, and flatten into plain world-space meshes

bpy.ops.import_scene.gltf(filepath=SRC)
for a in list(bpy.data.actions):  # doors, mirrors, lights: not used (the page moves what it needs itself)
    bpy.data.actions.remove(a)

# Front axle at x -1.415, rear at +1.36 in the file, which faces -x: turn it round and centre between the axles
MID_X = (-1.415 + 1.36) / 2
PLACE = Matrix.Rotation(math.pi, 4, "Z") @ Matrix.Translation((-MID_X, 0, 0.01))  # also lifts the tyres onto z = 0

# The automatic's selector and its P-R-N-D plate: dad's car is a manual
AUTOMATIC = ("LEATHER-CAP_356", "LEA-FRONT-COVER_RHD_mat_0_354", "gear pad_295")
STEERING = ("str whl_366", "str whl logo_274", "str whl btn_313", "str whl hg_336", "str whl logo1_339", "str whl metal1_362")
WHEELS = {"FL": "whl L_763", "FR": "whl R_781", "REAR": "tire_745"}

parts = []  # (group, world-space mesh object)
source = {}  # each new mesh object's name -> the names of the parts it came from in the file
for o in [o for o in bpy.data.objects if o.type == "MESH"]:
    names = " | ".join(ancestors(o))
    if any(a in names for a in AUTOMATIC):
        continue
    mats = [m for m in o.data.materials if m]
    if mats and all(m.node_tree and m.node_tree.nodes.get("Principled BSDF") and
                    m.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value == 0 for m in mats):
        continue  # invisible helper shapes
    group = "body"
    if any(s in names for s in STEERING):
        group = "steering"
    elif WHEELS["FL"] in names:
        group = "FL"
    elif WHEELS["FR"] in names:
        group = "FR"
    elif WHEELS["REAR"] in names:
        group = "REAR"
    me = o.data.copy()
    me.transform(PLACE @ o.matrix_world)
    flat = bpy.data.objects.new(o.name, me)
    scene.collection.objects.link(flat)
    if group == "REAR":
        # Both rear wheels hang from one node in the file, and some of their shapes hold both sides: cut each shape
        # in two down the middle of the car (once turned round, the car's left is +y)
        for side, keep in (("RL", lambda y: y > 0), ("RR", lambda y: y < 0)):
            half = flat.copy()
            half.data = flat.data.copy()
            scene.collection.objects.link(half)
            bm = bmesh.new()
            bm.from_mesh(half.data)
            bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep(v.co.y)], context="VERTS")
            bm.to_mesh(half.data)
            bm.free()
            if half.data.polygons:
                parts.append((side, half))
                source[half.name] = names
            else:
                bpy.data.objects.remove(half)
        bpy.data.objects.remove(flat)
        continue
    parts.append((group, flat))
    source[flat.name] = names

for o in [o for o in bpy.data.objects if not any(o is p for _, p in parts)]:
    bpy.data.objects.remove(o, do_unlink=True)
for m in [m for m in bpy.data.meshes if m.users == 0]:
    bpy.data.meshes.remove(m)
print(f"PARTS {len(parts)} meshes, {sum(tris(p.data) for _, p in parts)} triangles")


def points(objs):
    co = []
    for o in objs:
        a = np.empty(len(o.data.vertices) * 3, np.float32)
        o.data.vertices.foreach_get("co", a)
        co.append(a.reshape(-1, 3))
    return np.concatenate(co)


def box(objs):
    p = points(objs)
    return Vector(p.min(0)), Vector(p.max(0))


# ---------------------------------------------------------------- white paint, lighter windows


def bsdf(name):
    m = bpy.data.materials.get(name)
    return m.node_tree.nodes.get("Principled BSDF") if m and m.node_tree else None


paint = bsdf("carpaint_65371895")
paint.inputs["Base Color"].default_value = (0.86, 0.87, 0.86, 1)  # a warm pearl white
paint.inputs["Roughness"].default_value = 0.3
paint.inputs["Coat Weight"].default_value = 1.0  # the glossy lacquer over the paint
paint.inputs["Coat Roughness"].default_value = 0.04
for name in ("sidewin_65371877", "sidewin_65371877_0"):
    if bsdf(name):
        bsdf(name).inputs["Alpha"].default_value = 0.45  # was 0.8: nearly black

# ---------------------------------------------------------------- the manual gear stick and clutch pedal


def material(name, colour, roughness, metallic=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*colour, 1)
    b.inputs["Roughness"].default_value = roughness
    b.inputs["Metallic"].default_value = metallic
    return m


def mesh_object(name, bm, mat):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o


def lathe(radii_heights, centre, segments=32, wobble=0.0):
    """A round shape turned around a vertical axis: rings of (radius, height) from the bottom up.
    `wobble` ripples the rings in and out a little (the folds of a leather boot)."""
    bm = bmesh.new()
    rings = []
    for i, (r, h) in enumerate(radii_heights):
        ring = []
        for s in range(segments):
            a = 2 * math.pi * s / segments
            rr = r * (1 + wobble * math.sin(a * 5 + i * 1.7) * (0 < i < len(radii_heights) - 1))
            ring.append(bm.verts.new(centre + Vector((rr * math.cos(a), rr * math.sin(a), h))))
        rings.append(ring)
    for lower, upper in zip(rings, rings[1:]):
        for s in range(segments):
            t = (s + 1) % segments
            bm.faces.new((lower[s], lower[t], upper[t], upper[s]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bm.normal_update()
    return bm


# Where the selector stood: the middle of the console, between the front seats
plate = PLACE @ Vector((-0.515, 0.0, 0.69))
leather = material("Gear_Leather", (0.02, 0.022, 0.026), 0.55)
chrome = material("Gear_Chrome", (0.8, 0.8, 0.82), 0.15, 1.0)
ink = material("Gear_Pattern", (0.85, 0.85, 0.85), 0.4)

# The selector's trim ring is part of bigger console shapes: clear whatever is left above the plate, in a short
# round column where the boot will stand
for g, p in parts:
    if g != "body":
        continue
    bm = bmesh.new()
    bm.from_mesh(p.data)
    gone = [v for v in bm.verts if (v.co.xy - plate.xy).length < 0.075 and plate.z + 0.02 < v.co.z < plate.z + 0.2]
    if gone:
        bmesh.ops.delete(bm, geom=gone, context="VERTS")
        bm.to_mesh(p.data)
    bm.free()

# The leather boot round the base of the stick (it stays put; the stick moves inside its opening)
boot = mesh_object(
    "Gear_Boot",
    lathe([(0.075, 0.0), (0.071, 0.015), (0.06, 0.035), (0.046, 0.055), (0.034, 0.072), (0.026, 0.085), (0.024, 0.09)],
          plate, wobble=0.07),
    leather,
)
parts.append(("body", boot))

# The stick: a shaft and the knob, turning about a pivot at the base of the boot
PIVOT = plate.copy()
stick = []
stick.append(mesh_object("Gear_Shaft", lathe([(0.009, 0.0), (0.009, 0.16), (0.012, 0.168)], plate, 16), chrome))
stick.append(mesh_object(
    "Gear_Knob",
    lathe([(0.012, 0.165), (0.02, 0.172), (0.026, 0.185), (0.028, 0.2), (0.027, 0.212), (0.0245, 0.2205), (0.0, 0.2215)],
          plate),
    leather,
))
stick.append(mesh_object("Gear_Collar", lathe([(0.0205, 0.17), (0.0215, 0.174), (0.0205, 0.178)], plate, 32), chrome))
KNOB_TOP = plate + Vector((0, 0, 0.2215))  # the knob's crown is flat, for the pattern
KNOB = plate + Vector((0, 0, 0.2))

# The shift pattern on top of the knob: the H lines and the numbers 1-6 (and R), as thin raised shapes
pattern = bmesh.new()
top_z = KNOB_TOP.z + 0.0003  # just above the flat of the knob's crown


def bar(x0, y0, x1, y1, w=0.0011):
    d = Vector((x1 - x0, y1 - y0, 0))
    n = Vector((-d.y, d.x, 0)).normalized() * w / 2
    a, b = Vector((x0, y0, top_z)), Vector((x1, y1, top_z))
    vs = [pattern.verts.new(plate.xy.to_3d() + v) for v in (a - n, b - n, b + n, a + n)]
    pattern.faces.new(vs)


s = 0.0062  # spacing of the H. The car faces +x: "up" in the pattern (1, 3, 5) is towards the front.
bar(-0.0, -s * 1.5, 0.0, s * 1.5)  # the crossbar runs left-right
for k in (-1, 0, 1):
    bar(-s * 1.4, k * s * 1.5, s * 1.4, k * s * 1.5)
for label, (fx, fy) in {"1": (1, 1), "3": (1, 0), "5": (1, -1), "2": (-1, 1), "4": (-1, 0), "6": (-1, -1), "R": (-1.95, -1)}.items():
    curve = bpy.data.curves.new(f"Gear_{label}", "FONT")
    curve.body = label
    curve.size = 0.0062
    curve.align_x, curve.align_y = "CENTER", "CENTER"
    txt = bpy.data.objects.new(f"Gear_{label}", curve)
    scene.collection.objects.link(txt)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(txt.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    # The text lies flat, reading from the driver's seat (who sits behind it, looking towards +x)
    me.transform(Matrix.Translation(plate.xy.to_3d() + Vector((fx * s * 2.1, fy * s * 1.5, top_z)))
                 @ Matrix.Rotation(-math.pi / 2, 4, "Z"))
    pattern.from_mesh(me)
    bpy.data.objects.remove(txt)
    bpy.data.meshes.remove(me)
stick.append(mesh_object("Gear_Pattern", pattern, ink))

# Clutch pedal: a copy of the brake pedal, to the driver's left of it. The automatic's wide brake pedal is made
# narrower, as a manual's is.
def from_part(name):
    return [p for g, p in parts if name in source.get(p.name, "")]


# The pedals, as they are in the file: the brake (wide, for an automatic) and the accelerator
accelerator = box(from_part("pedal ex_797"))
brake = from_part("pedal_799")
if brake:
    lo, hi = box(brake)
    mid_y = (lo.y + hi.y) / 2
    for b in brake:
        b.data.transform(Matrix.Translation((0, mid_y, 0)) @ Matrix.Diagonal((1, 0.6, 1, 1)) @ Matrix.Translation((0, -mid_y, 0)))
    clutch = []
    for b in brake:
        c = bpy.data.objects.new("Clutch_Pedal", b.data.copy())
        c.data.transform(Matrix.Translation((0, (hi.y - lo.y) * 0.95, 0)))  # the car's left is +y
        scene.collection.objects.link(c)
        parts.append(("body", c))
        clutch.append(c)
    brake_box, clutch_box = box(brake), box(clutch)
    print(f"PEDALS brake {tuple(round(v, 3) for v in lo)}..{tuple(round(v, 3) for v in hi)} narrowed; clutch added")
else:
    print("PEDALS brake pedal not found: no clutch added")

# ---------------------------------------------------------------- moving parts on their pivots


def merge(objs, name):
    """Joins meshes into one, then splits it into one piece per material."""
    objs = [o for o in objs if o.data.polygons]
    if not objs:
        return []
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    one = bpy.context.view_layer.objects.active
    one.name = name
    if len(one.data.materials) > 1:
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.mesh.separate(type="MATERIAL")
        bpy.ops.object.mode_set(mode="OBJECT")
    pieces = [o for o in bpy.context.selected_objects]
    for o in pieces:
        if o.data.materials and o.data.materials[0]:
            o.name = f"{name}_{re.sub(r'_\d+$', '', o.data.materials[0].name)}"
    return pieces


def pivot_node(name, at, parent=None):
    e = bpy.data.objects.new(name, None)
    scene.collection.objects.link(e)
    e.location = at
    if parent:
        e.parent = parent
        e.location = at - parent.matrix_world.to_translation()
    bpy.context.view_layer.update()
    return e


def hang(objs, node):
    """Puts meshes under a pivot node, keeping where they are."""
    origin = node.matrix_world.to_translation()
    for o in objs:
        o.data.transform(Matrix.Translation(-origin))
        o.parent = node
        o.location = (0, 0, 0)


car = bpy.data.objects.new("Carens", None)
scene.collection.objects.link(car)
info = {}

# Wheels: each spins about its axle; the front ones hang from a steering pivot (a vertical axis through the wheel).
# The brake calipers don't spin: they stay on the steering pivot (front) or the body (rear).
wheel_radius = 0
for side in ("FL", "FR", "RL", "RR"):
    objs = [p for g, p in parts if g == side]
    lo, hi = box(objs)
    centre = (lo + hi) / 2
    wheel_radius = max(wheel_radius, (hi.z - lo.z) / 2)
    spinning, fixed = [], []
    for o in objs:
        a, b = box([o])
        c = (a + b) / 2
        (fixed if abs(c.x - centre.x) > 0.04 or abs(c.z - centre.z) > 0.04 else spinning).append(o)
    if side.startswith("F"):
        steer = pivot_node(f"Wheel_{side}", centre, car)
        spin = pivot_node(f"Spin_{side}", centre, steer)
        hang(merge(fixed, f"Caliper_{side}"), steer)
    else:
        spin = pivot_node(f"Spin_{side}", centre, car)
        for o in fixed:
            parts.append(("body", o))
    hang(merge(spinning, f"Tyre_{side}"), spin)
    info[side] = page(centre)
print(f"WHEELS radius {wheel_radius:.3f} m; {info}")

# Steering wheel: turns about the column. Its axis is the rim's flattest direction (the least spread of its points).
rim = [p for g, p in parts if g == "steering"]
rim_main = [p for p in rim if "str whl_366" in source.get(p.name, "")] or rim
co = points(rim_main)
centre = Vector((co.min(0) + co.max(0)) / 2)
_, vecs = np.linalg.eigh(np.cov((co - np.array(centre)).T))
axis = Vector(vecs[:, 0]).normalized()
if axis.x > 0:  # point it from the wheel towards the driver (behind it)
    axis = -axis
radial = np.linalg.norm((co - np.array(centre)) - np.outer((co - np.array(centre)) @ np.array(axis), np.array(axis)), axis=1)
grip = float(np.percentile(radial, 97)) - 0.012  # the middle of the rim's thickness, where hands hold it
steering = pivot_node("Steering", centre, car)
hang(merge(rim, "Steering"), steering)
print(f"STEERING centre {tuple(round(v, 3) for v in centre)} axis {tuple(round(v, 3) for v in axis)} grip radius {grip:.3f}")

gear = pivot_node("Gear", PIVOT, car)
hang(stick, gear)

# Everything else, merged per material under the car
body = merge([p for g, p in parts if g == "body"], "Body")
for o in body:
    o.parent = car
print(f"BODY {len(body)} pieces (one per material), {sum(tris(o.data) for o in body)} triangles")

# ---------------------------------------------------------------- what dad's driving pose needs

bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()


def ray(origin, direction):
    hit, where, *_ = scene.ray_cast(dg, origin, direction.normalized())
    return where if hit else None


# The driver's seat is behind the steering wheel (dad's car is right-hand drive)
seat_y = centre.y
# (the cushion runs from about 0.05 to 0.5 m behind the wheel; the backrest leans back behind it)
cushion = ray(Vector((centre.x - 0.3, seat_y, 1.3)), Vector((0, 0, -1)))
backrest = ray(Vector((centre.x - 0.1, seat_y, cushion.z + 0.3)), Vector((-1, 0, 0)))
floor = ray(Vector((centre.x + 0.25, seat_y, 0.6)), Vector((0, 0, -1)))  # the footwell, in front of the pedals' pivots


def pad(lo_hi):
    """Where a foot presses a pedal: the middle of its upper half, facing the driver."""
    lo, hi = lo_hi
    return Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z + (hi.z - lo.z) * 0.7))

car_json = {
    "about": "Measured by scripts/blender/prepare_car.py. Page (three.js) axes: the car faces +x, up is +y.",
    "wheelRadius": round(wheel_radius, 4),
    "wheels": info,
    "steering": {"centre": page(centre), "axis": page(axis), "grip": round(grip, 4)},
    "gear": {"pivot": page(PIVOT), "knob": page(KNOB), "length": round(KNOB.z - PIVOT.z, 4)},
    "seat": {
        "cushion": page(cushion) if cushion else None,
        "backrest": page(backrest) if backrest else None,
        "floor": page(floor) if floor else None,
    },
    "pedals": {"clutch": page(pad(clutch_box)), "brake": page(pad(brake_box)), "accelerator": page(pad(accelerator))},
}
print("SEAT", car_json["seat"])

# ---------------------------------------------------------------- pictures to check

os.makedirs(OUT, exist_ok=True)
world = bpy.data.worlds.new("Sky")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.75, 0.8, 0.9, 1)
sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
sun.data.energy = 3
sun.rotation_euler = (math.radians(50), 0, math.radians(-150))
scene.collection.objects.link(sun)
lamp = bpy.data.objects.new("Cabin", bpy.data.lights.new("Cabin", "POINT"))
lamp.data.energy = 40
lamp.location = (0, 0, 1.3)
scene.collection.objects.link(lamp)
bpy.ops.mesh.primitive_plane_add(size=40)
ground = bpy.context.object
cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
scene.collection.objects.link(cam)
scene.camera = cam
engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
scene.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in engines else "BLENDER_EEVEE_NEXT"
scene.render.resolution_x, scene.render.resolution_y = 720, 480
for name, at, look, lens in (
    ("front", (6, -4.5, 1.6), (0, 0, 0.8), 40),
    ("driver_side", (0.5, -7.5, 1.2), (0, 0, 0.8), 38),
    ("cabin", (-0.65, 0.05, 1.35), (0.7, -0.2, 0.9), 20),
    ("gear_stick", (plate.x - 0.25, plate.y - 0.22, plate.z + 0.35), tuple(plate + Vector((0, 0, 0.12))), 45),
    ("knob_top", (KNOB_TOP.x - 0.06, KNOB_TOP.y, KNOB_TOP.z + 0.12), tuple(KNOB_TOP), 60),
    ("pedals", (centre.x - 0.25, centre.y + 0.25, 0.75), (centre.x + 0.45, centre.y - 0.05, 0.42), 22),
):
    cam.location = at
    cam.rotation_euler = (Vector(look) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens
    scene.render.filepath = os.path.join(OUT, f"{name}.png")
    bpy.ops.render.render(write_still=True)
for o in (cam, sun, lamp, ground):
    bpy.data.objects.remove(o)

# ---------------------------------------------------------------- smaller textures, then export

for img in [i for i in bpy.data.images if i.size[0]]:
    w, h = img.size
    if max(w, h) > 1024:
        k = 1024 / max(w, h)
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

bpy.ops.object.select_all(action="DESELECT")
for o in [car, *car.children_recursive]:
    o.select_set(True)
os.makedirs(PUBLIC, exist_ok=True)
glb = os.path.join(PUBLIC, "car.glb")
bpy.ops.export_scene.gltf(
    filepath=glb,
    export_format="GLB",
    use_selection=True,
    export_animations=False,
    export_image_format="WEBP",
    export_image_quality=80,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
    export_draco_position_quantization=14,
    export_draco_normal_quantization=10,
    export_draco_texcoord_quantization=12,
)
with open(os.path.join(PUBLIC, "car.json"), "w") as f:
    json.dump(car_json, f, indent=2)
print(f"EXPORTED {glb}: {os.path.getsize(glb) / 1e6:.1f} MB")
