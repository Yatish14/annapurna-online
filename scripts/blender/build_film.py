"""
Builds the upstairs of the shop for the film version of /story and renders its shots (docs/3d-story-film.md, F2-F3).

    npm run story:art                              (first: the banner, posters and screen pictures)
    npm run story:film -- --check                  pictures from the start, middle and end of each shot
    npm run story:film -- --shot verandah          every frame of one shot, as PNGs (then npm run story:encode)

Options: --only road (with --check: just these shots, comma-separated), --preview (with --check: render on the
processor, safe while another shot renders; never run two EEVEE renders at once), --res 1600 (picture width; height is 9/16 of it), --samples 64 (EEVEE's samples per frame),
--frames 40-60 (only these frames of the shot), --desk-straight (dad's desk along the window as first built, seen
from behind; by default it is turned a quarter so the desk shot sees his face).

Rebuilt from the video of the real shop (18 Dec): the first-floor verandah with its light stone tiles, white
ornate iron railing on a low wall, square pillars, wires and meter boxes; the shop front with its poster-covered
window, white door, green mat and slippers; the flex banner on the verandah's end wall; inside, orange walls and
dad's desk at the window, looking out over the verandah and the road: a white monitor, an Epson printer under a
brown towel, the keyboard, papers, the fingerprint scanner, his office chair. Dad (public/story/dad.glb) sits there
typing with his headphones on.

Below, the street: shops on the ground floor, the stairs up, dad's white Carens (public/story/car.glb) at the kerb.
In the drive shots a second copy of dad sits at its wheel playing Sit_Driving, and the car pulls out and drives off
down the road, its wheels, steering wheel and gear stick keyed every frame to match his hands (drive.json).

Axes (Blender's): x along the verandah (the shop is at the +x end), y from the road (-y) into the shop (+y), z up.
The verandah floor is z = 0; the road is 3.6 m below. The shop's front wall is at y = 0 to 0.2.

Writes assets/3d/build/film/film.blend, and pictures in assets/3d/build/film/ (check/ or one folder per shot).
"""
import bpy
import bmesh
import json
import math
import os
import random
import re
import sys
import time

import numpy as np
from mathutils import Matrix, Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ROOT = ARGS[0] if ARGS and not ARGS[0].startswith("--") else os.getcwd()


def arg(flag, default=None):
    return ARGS[ARGS.index(flag) + 1] if flag in ARGS else default


SRC = os.path.join(ROOT, "assets", "3d", "source")
BUILD = os.path.join(ROOT, "assets", "3d", "build")
ART = os.path.join(BUILD, "art")
OUT = os.path.join(BUILD, "film")
PUBLIC = os.path.join(ROOT, "public", "story")
CHECK = "--check" in ARGS
PREVIEW = "--preview" in ARGS  # with --check: render on the processor, so it can run beside a shot's render
DESK_TURN = "--desk-straight" not in ARGS  # dad's desk turned a quarter anticlockwise, so the desk shot sees his face
# (--desk-straight: the old layout, the desk along the window and dad seen from behind)
SHOT = arg("--shot")
RES = int(arg("--res", 1280))
SAMPLES = int(arg("--samples", 48))
FRAMES = arg("--frames")
FPS = 24

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.render.fps = FPS
rng = random.Random(18)  # the same "random" tiles, buildings and papers every run


def collection(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c


ARCH = collection("Building")
SHOP = collection("Shop")
DESK = collection("Desk")
STREET = collection("Street")
LIGHTS = collection("Lights")
CAMERAS = collection("Cameras")

# ---------------------------------------------------------------- materials (as build_shop.py)


def lin(hex_colour):
    """A CSS colour (sRGB) → Blender's linear RGBA."""
    h = hex_colour.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


def bsdf_input(bsdf, *names):
    for n in names:
        if n in bsdf.inputs:
            return bsdf.inputs[n]
    raise KeyError(names)


def new_material(name):
    m = bpy.data.materials.new(name)
    if hasattr(m, "use_nodes"):
        try:
            m.use_nodes = True
        except (AttributeError, TypeError):
            pass
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    return m, nt, bsdf


def image_node(nt, path, colour=True):
    n = nt.nodes.new("ShaderNodeTexImage")
    n.image = bpy.data.images.load(path, check_existing=True)
    if not colour:
        n.image.colorspace_settings.name = "Non-Color"
    return n


def tex(tid, short):
    return os.path.join(SRC, "polyhaven", "textures", tid, f"{tid}_{short}.jpg")


def scanned(name, tid, colour=None, roughness=None, normal=1.0):
    """A Poly Haven scan's colour, roughness and bumps; `colour` paints over the colour but keeps the bumps."""
    m, nt, bsdf = new_material(name)
    links = nt.links
    if colour is None:
        links.new(image_node(nt, tex(tid, "diff")).outputs["Color"], bsdf_input(bsdf, "Base Color"))
    else:
        bsdf_input(bsdf, "Base Color").default_value = lin(colour)
    if roughness is None and os.path.exists(tex(tid, "rough")):
        links.new(image_node(nt, tex(tid, "rough"), False).outputs["Color"], bsdf_input(bsdf, "Roughness"))
    else:
        bsdf_input(bsdf, "Roughness").default_value = roughness if roughness is not None else 0.6
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = normal
    links.new(image_node(nt, tex(tid, "nor_gl"), False).outputs["Color"], nmap.inputs["Color"])
    links.new(nmap.outputs["Normal"], bsdf_input(bsdf, "Normal"))
    return m


def plain(name, colour, roughness=0.5, metallic=0.0, emission=None, strength=0.0):
    m, nt, bsdf = new_material(name)
    bsdf_input(bsdf, "Base Color").default_value = lin(colour)
    bsdf_input(bsdf, "Roughness").default_value = roughness
    bsdf_input(bsdf, "Metallic").default_value = metallic
    if emission:
        bsdf_input(bsdf, "Emission Color", "Emission").default_value = lin(emission)
        bsdf_input(bsdf, "Emission Strength").default_value = strength
    return m


def see_through(name, colour, alpha, roughness=0.05):
    """Window glass: mostly see-through, with a faint reflection; its shadow lets light through."""
    m, nt, bsdf = new_material(name)
    bsdf_input(bsdf, "Base Color").default_value = lin(colour)
    bsdf_input(bsdf, "Roughness").default_value = roughness
    bsdf_input(bsdf, "Alpha").default_value = alpha
    if hasattr(m, "surface_render_method"):
        m.surface_render_method = "BLENDED"
    if hasattr(m, "use_transparent_shadow"):
        m.use_transparent_shadow = True
    return m


def picture_material(name, file, roughness=0.55, glow=0.0, wash=0.0):
    """A picture from assets/3d/build/art (npm run story:art). `glow`: lit from behind, like a screen. `wash`: mostly
    white paper with the print showing through faintly (a poster seen from behind)."""
    m, nt, bsdf = new_material(name)
    img = image_node(nt, os.path.join(ART, file))
    colour = img.outputs["Color"]
    if wash:
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.inputs["Factor"].default_value = wash
        nt.links.new(colour, mix.inputs["A"])
        mix.inputs["B"].default_value = lin("#f4f2ec")
        colour = mix.outputs["Result"]
    nt.links.new(colour, bsdf_input(bsdf, "Base Color"))
    bsdf_input(bsdf, "Roughness").default_value = roughness
    if glow:
        nt.links.new(img.outputs["Color"], bsdf_input(bsdf, "Emission Color", "Emission"))
        bsdf_input(bsdf, "Emission Strength").default_value = glow
    return m


def stone_material():
    """The verandah's polished stone tiles (Kota stone and marble, each slab a slightly different shade, as in the
    video): the tile's own colour (stored on the mesh) times soft marble veins, a little shine."""
    m, nt, bsdf = new_material("Verandah_Stone")
    n, links = nt.nodes, nt.links
    attr = n.new("ShaderNodeAttribute")
    attr.attribute_name = "tile"
    coord = n.new("ShaderNodeTexCoord")
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 2.2
    noise.inputs["Detail"].default_value = 8.0
    noise.inputs["Distortion"].default_value = 1.6
    links.new(coord.outputs["Object"], noise.inputs["Vector"])
    veins = n.new("ShaderNodeValToRGB")
    veins.color_ramp.elements[0].position = 0.25
    veins.color_ramp.elements[0].color = (0.8, 0.8, 0.8, 1)
    veins.color_ramp.elements[1].position = 0.75
    veins.color_ramp.elements[1].color = (1.06, 1.06, 1.06, 1)
    links.new(noise.outputs["Fac"], veins.inputs["Fac"])
    mul = n.new("ShaderNodeMix")
    mul.data_type = "RGBA"
    mul.blend_type = "MULTIPLY"
    mul.inputs["Factor"].default_value = 1.0
    links.new(attr.outputs["Color"], mul.inputs["A"])
    links.new(veins.outputs["Color"], mul.inputs["B"])
    links.new(mul.outputs["Result"], bsdf_input(bsdf, "Base Color"))
    rough = n.new("ShaderNodeMapRange")
    rough.inputs["To Min"].default_value = 0.3
    rough.inputs["To Max"].default_value = 0.6
    links.new(noise.outputs["Fac"], rough.inputs["Value"])
    links.new(rough.outputs["Result"], bsdf_input(bsdf, "Roughness"))
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.04
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf_input(bsdf, "Normal"))
    return m


def fuzzy(name, colour, scale, bump, roughness=0.95, sheen=0.6):
    """Cloth and doormat pile: a colour with a fine, fuzzy bump and a soft sheen."""
    m, nt, bsdf = new_material(name)
    n, links = nt.nodes, nt.links
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 4.0
    ramp = n.new("ShaderNodeMapRange")
    ramp.inputs["To Min"].default_value = 0.75
    ramp.inputs["To Max"].default_value = 1.1
    links.new(noise.outputs["Fac"], ramp.inputs["Value"])
    tint = n.new("ShaderNodeMix")
    tint.data_type = "RGBA"
    tint.blend_type = "MULTIPLY"
    tint.inputs["Factor"].default_value = 1.0
    tint.inputs["A"].default_value = lin(colour)
    links.new(ramp.outputs["Result"], tint.inputs["B"])
    links.new(tint.outputs["Result"], bsdf_input(bsdf, "Base Color"))
    bsdf_input(bsdf, "Roughness").default_value = roughness
    try:
        bsdf_input(bsdf, "Sheen Weight", "Sheen").default_value = sheen
    except KeyError:
        pass
    b = n.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = bump
    links.new(noise.outputs["Fac"], b.inputs["Height"])
    links.new(b.outputs["Normal"], bsdf_input(bsdf, "Normal"))
    return m


def floor_pattern():
    """The shop's brown patterned floor tiles: one 40 cm tile drawn with numpy (a lighter diamond in a brown
    square, a dark centre, dark joints), repeated by the floor's texture coordinates."""
    size = 512
    u = (np.arange(size) + 0.5) / size - 0.5
    x, y = np.meshgrid(u, u)
    d = np.abs(x) + np.abs(y)
    base = np.array([0.43, 0.29, 0.19])
    img = np.ones((size, size, 3)) * base
    img[d < 0.42] = [0.55, 0.38, 0.24]
    img[d < 0.36] = [0.47, 0.32, 0.2]
    img[d < 0.14] = [0.62, 0.45, 0.29]
    img[d < 0.07] = [0.33, 0.21, 0.13]
    edge = (np.abs(x) > 0.493) | (np.abs(y) > 0.493)
    img[edge] = [0.2, 0.15, 0.11]
    grain = np.random.default_rng(3).normal(1.0, 0.05, (size, size, 1))
    img = np.clip(img * grain, 0, 1)
    rgba = np.concatenate([img, np.ones((size, size, 1))], axis=2).astype(np.float32)
    image = bpy.data.images.new("Shop_Floor_Tile", size, size, alpha=False)
    image.pixels.foreach_set(rgba.ravel())
    image.pack()
    m, nt, bsdf = new_material("Shop_Floor")
    node = nt.nodes.new("ShaderNodeTexImage")
    node.image = image
    nt.links.new(node.outputs["Color"], bsdf_input(bsdf, "Base Color"))
    bsdf_input(bsdf, "Roughness").default_value = 0.28
    return m


M = {
    "plaster": scanned("Plaster_Outside", "painted_plaster_wall", colour="#e6dfd0", roughness=0.9, normal=0.8),
    "plaster_dark": scanned("Plaster_Below", "painted_plaster_wall", colour="#cfc6b3", roughness=0.95, normal=0.8),
    "ceiling": scanned("Ceiling_Plaster", "white_plaster_02", colour="#ebe9e3", roughness=0.9),
    "orange": scanned("Paint_Orange", "beige_wall_001", colour="#e27324", roughness=0.85, normal=0.5),
    "lavender": scanned("Paint_Lavender", "beige_wall_001", colour="#b9a7d6", roughness=0.85, normal=0.5),
    "stone": stone_material(),
    "grout": plain("Grout", "#6f6c63", roughness=0.9),
    "granite": scanned("Granite_Coping", "granite_tile"),
    "shop_floor": floor_pattern(),
    "asphalt": scanned("Road_Asphalt", "asphalt_02"),
    "pavers": scanned("Footpath_Pavers", "interlocking_concrete_pavers"),
    "wood": scanned("Desk_Wood", "wood_table_001"),
    "iron": plain("Railing_Paint", "#ebe7dc", roughness=0.45, metallic=0.2),
    "aluminium": plain("Window_Aluminium", "#c9ccd0", roughness=0.3, metallic=0.9),
    "glass": see_through("Window_Glass", "#a9b8ba", 0.14),
    "door": plain("Door_Paint", "#f2f0ea", roughness=0.35),
    "steel": plain("Steel", "#b5b9bd", roughness=0.25, metallic=1.0),
    "black": plain("Black_Plastic", "#141518", roughness=0.35),
    "white_plastic": plain("White_Plastic", "#efeeea", roughness=0.3),
    "cable": plain("Cable", "#18191b", roughness=0.55),
    "paper": plain("Paper", "#f4f2ec", roughness=0.85),
    "meter_teal": plain("Meter_Box_Teal", "#3f8f80", roughness=0.5),
    "meter_grey": plain("Meter_Box_Grey", "#b4b6b1", roughness=0.45),
    "board": scanned("Meter_Board", "wood_table_001", colour="#6b4a2e", roughness=0.8),
    "mat": fuzzy("Doormat_Grass", "#3f8a35", 900, 0.6),
    "towel": fuzzy("Towel", "#5a3a1c", 700, 0.45, sheen=0.25),
    "tank": plain("Water_Tank", "#1d1f22", roughness=0.6),
    "screen_back": plain("Monitor_Back", "#f3f2ee", roughness=0.28),
    "dark_glass": plain("Dome_Glass", "#0c0d10", roughness=0.05),
}
TILE_OF = {M["plaster"]: 2.0, M["plaster_dark"]: 2.0, M["ceiling"]: 1.0, M["orange"]: 3.0, M["lavender"]: 3.0,
           M["granite"]: 2.3, M["shop_floor"]: 0.4, M["asphalt"]: 3.0, M["pavers"]: 1.8, M["wood"]: 1.5,
           M["board"]: 1.5}

# ---------------------------------------------------------------- building blocks


def box(name, lo, hi, mat, coll, tile=None):
    """A box between two corners (Blender's axes). Its texture coordinates come from world positions (each face
    projected along its main direction), so scans keep their real size and line up across neighbouring boxes."""
    c = [(lo[i] + hi[i]) / 2 for i in range(3)]
    s = [hi[i] - lo[i] for i in range(3)]
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((c[0] + v.co.x * s[0], c[1] + v.co.y * s[1], c[2] + v.co.z * s[2]))
    bm.normal_update()
    uv = bm.loops.layers.uv.new("UVMap")
    t = tile or TILE_OF.get(mat, 1.0)
    for f in bm.faces:
        axis = max(range(3), key=lambda i: abs(f.normal[i]))
        for loop in f.loops:
            co = loop.vert.co
            u, v = (co.y, co.z) if axis == 0 else (co.x, co.z) if axis == 1 else (co.x, co.y)
            loop[uv].uv = (u / t, v / t)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def rounded(ob, width=0.012):
    """Softened edges, as on moulded plastic."""
    bev = ob.modifiers.new("Rounded", "BEVEL")
    bev.width = width
    bev.segments = 3
    return ob


def mesh_object(name, bm, mat, coll, smooth=False):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    if mat:
        me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def picture(name, mat, centre, right, up, width, height, coll, mirror=False):
    """A flat picture facing whoever looks at it: `right` and `up` are its directions as that viewer sees them.
    `mirror`: the picture reversed, as print seen through the back of the paper."""
    c, r, u = Vector(centre), Vector(right).normalized(), Vector(up).normalized()
    bm = bmesh.new()
    corners = [c - r * width / 2 - u * height / 2, c + r * width / 2 - u * height / 2,
               c + r * width / 2 + u * height / 2, c - r * width / 2 + u * height / 2]
    verts = [bm.verts.new(p) for p in corners]
    face = bm.faces.new(verts)
    uv = bm.loops.layers.uv.new("UVMap")
    for loop, st in zip(face.loops, ((1, 0), (0, 0), (0, 1), (1, 1)) if mirror else ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop[uv].uv = st
    return mesh_object(name, bm, mat, coll)


def curve_mesh(name, paths, radius, mat, coll, resolution=1):
    """Round bars along lines of points (the railing's scrolls, cables): a curve, turned into a mesh."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = resolution
    cu.use_fill_caps = True
    for pts in paths:
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for p, co in zip(sp.points, pts):
            p.co = (*co, 1.0)
    tmp = bpy.data.objects.new(name + "_curve", cu)
    coll.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp, do_unlink=True)
    bpy.data.curves.remove(cu)
    me.materials.clear()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def import_asset(path, coll):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    for o in [o for o in new if o.type in ("CAMERA", "LIGHT")]:
        new.remove(o)
        bpy.data.objects.remove(o, do_unlink=True)
    for o in new:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        coll.objects.link(o)
    return new


def world_bounds(objs):
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in objs if o.type == "MESH" for c in o.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def place(name, kind, file, coll, at, size, measure="height", turn=0.0, drop=()):
    """A downloaded model, scaled so its `measure` is `size` metres, turned `turn` degrees about the vertical, with
    the middle of its base at `at`. Everything ends up under one empty named `name`."""
    path = {"ph": os.path.join(SRC, "polyhaven", "models", file, f"{file}.gltf"),
            "sf": os.path.join(SRC, "sketchfab", file, f"{file}.glb"),
            "public": os.path.join(PUBLIC, file)}[kind]
    objs = import_asset(path, coll)
    for o in [o for o in objs if any(d in o.name for d in drop)]:
        objs.remove(o)
        bpy.data.objects.remove(o, do_unlink=True)
    root = bpy.data.objects.new(name, None)
    coll.objects.link(root)
    for o in objs:
        if o.parent is None:
            o.parent = root
    root.rotation_euler = (0, 0, math.radians(turn))
    lo, hi = world_bounds(objs)
    dims = hi - lo
    s = size / {"height": dims.z, "width": dims.x, "depth": dims.y, "longest": max(dims)}[measure]
    root.scale = (s, s, s)
    lo, hi = world_bounds(objs)
    root.location += Vector(at) - Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    root["parts"] = [o.name for o in objs]
    return root


def parts(root):
    return [bpy.data.objects[n] for n in root["parts"] if n in bpy.data.objects]


def repaint(root, colour, roughness=None):
    for o in parts(root):
        for slot in getattr(o, "material_slots", []):
            m = slot.material
            if not m or m.get("repainted"):
                continue
            bsdf = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if bsdf is None:
                continue
            base = bsdf_input(bsdf, "Base Color")
            for link in list(base.links):
                m.node_tree.links.remove(link)
            base.default_value = lin(colour)
            if roughness is not None:
                r = bsdf_input(bsdf, "Roughness")
                for link in list(r.links):
                    m.node_tree.links.remove(link)
                r.default_value = roughness
            m["repainted"] = True


def drape(name, centre, size, colliders, mat, cuts=(40, 34), frames=48):
    """A cloth dropped onto `colliders` (the towel over the printer): a fine grid let fall with Blender's cloth
    simulation for two seconds, then kept as it lies."""
    bm = bmesh.new()
    nx, ny = cuts
    grid = [[bm.verts.new((centre[0] + (i / nx - 0.5) * size[0], centre[1] + (j / ny - 0.5) * size[1],
                           centre[2] + 0.06 * (i / nx - 0.5) + 0.005 * math.sin(i * 1.7) * math.cos(j * 1.3)))
             for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    ob = mesh_object(name, bm, mat, DESK, smooth=True)
    for c in colliders:
        mod = c.modifiers.new("Collision", "COLLISION")
        c.collision.thickness_outer = 0.004
        c.collision.cloth_friction = 20
    cloth = ob.modifiers.new("Cloth", "CLOTH")
    s = cloth.settings
    s.quality = 8
    s.mass = 0.25
    s.tension_stiffness = s.compression_stiffness = 10
    s.shear_stiffness = 4
    s.bending_stiffness = 0.02  # a soft towel, not stiff paper
    s.air_damping = 2
    cloth.collision_settings.distance_min = 0.004
    cloth.point_cache.frame_start, cloth.point_cache.frame_end = 1, frames
    scene.frame_start = 1
    for f in range(1, frames + 1):
        scene.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear()
    old = ob.data
    ob.data = me
    bpy.data.meshes.remove(old)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    for c in colliders:
        c.modifiers.remove(c.modifiers["Collision"])
    sol = ob.modifiers.new("Thickness", "SOLIDIFY")
    sol.thickness = 0.004
    ob.modifiers.new("Smooth", "SUBSURF").levels = 1
    scene.frame_set(1)
    return ob


def area_light(name, at, size, watts, colour):
    """A rectangle of light shining down (tube lights, light bouncing off the ceiling)."""
    data = bpy.data.lights.new(name, "AREA")
    data.shape = "RECTANGLE"
    data.size, data.size_y = size
    data.energy = watts
    data.color = colour
    ob = bpy.data.objects.new(name, data)
    ob.location = at
    LIGHTS.objects.link(ob)
    return ob


# ---------------------------------------------------------------- the verandah

X_START, X_END = -15.0, 4.6  # the verandah runs from far along the building to the shop's end wall
RAIL_Y = -2.11  # the railing's line (middle of the low wall)
WALL_TOP = 0.54  # the low wall with its stone coping
RAIL_H = 0.51  # the iron railing above it (top rail at 1.05 m)
CEIL = 3.0
STREET_Z = -3.6
PILLARS = (4.43, 0.2, -3.4, -7.0, -10.6, -14.2)


def stone_floor(x0, x1, y0, y1):
    """Polished stone slabs, 60 × 60 cm with thin joints, each a slightly different shade and a hair out of level."""
    shades = ["#b3b7a8", "#9fa89b", "#c2bcaa", "#949e95", "#cbc6b6", "#aab0a0", "#b9b2a0", "#a3a596"]
    bm = bmesh.new()
    col = bm.loops.layers.float_color.new("tile")
    gap = 0.003
    nx = int(math.ceil((x1 - x0) / 0.6))
    ny = int(math.ceil((y1 - y0) / 0.6))
    for i in range(nx):
        for j in range(ny):
            a, b = x0 + i * 0.6 + gap, min(x1, x0 + (i + 1) * 0.6) - gap
            c, d = y0 + j * 0.6 + gap, min(y1, y0 + (j + 1) * 0.6) - gap
            z = rng.uniform(-0.0015, 0.0015)
            vs = [bm.verts.new((a, c, z)), bm.verts.new((b, c, z)), bm.verts.new((b, d, z)), bm.verts.new((a, d, z))]
            f = bm.faces.new(vs)
            shade = lin(rng.choice(shades))
            k = rng.uniform(0.88, 1.06)
            for loop in f.loops:
                loop[col] = (shade[0] * k, shade[1] * k, shade[2] * k, 1.0)
    ob = mesh_object("Verandah_Tiles", bm, M["stone"], ARCH)
    return ob


stone_floor(X_START, X_END, RAIL_Y + 0.09, 0.0)
box("Verandah_Slab", (X_START, -2.35, -0.25), (X_END + 0.2, 0.0, -0.002), M["grout"], ARCH)
box("Slab_Edge", (X_START, -2.36, -0.3), (X_END + 0.2, -2.25, 0.0), M["plaster"], ARCH)
box("Verandah_Ceiling", (X_START, -2.36, CEIL), (X_END + 0.2, 0.2, CEIL + 0.2), M["ceiling"], ARCH)

# The low wall with its stone coping, the pillars and the beam over them
box("Low_Wall", (X_START, RAIL_Y - 0.09, 0), (X_END, RAIL_Y + 0.09, WALL_TOP - 0.04), M["plaster"], ARCH)
box("Low_Wall_Coping", (X_START, RAIL_Y - 0.12, WALL_TOP - 0.04), (X_END, RAIL_Y + 0.12, WALL_TOP), M["granite"], ARCH)
for i, x in enumerate(PILLARS):
    box(f"Pillar_{i}", (x - 0.17, RAIL_Y - 0.17, 0), (x + 0.17, RAIL_Y + 0.17, CEIL), M["plaster"], ARCH)
box("Beam", (X_START, RAIL_Y - 0.19, CEIL - 0.3), (X_END, RAIL_Y + 0.19, CEIL), M["plaster"], ARCH)

# ---------------------------------------------------------------- the ornate iron railing


def spiral(cx, cy, r0, r1, a0, sweep, n=90):
    pts = []
    for i in range(n + 1):
        t = i / n
        a = a0 + sweep * t
        r = r0 * (r1 / r0) ** t
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def railing_module():
    """One panel's scrolls in (across 0-1, up 0-RAIL_H), like the real railing: a heart of two big scrolls that
    curl in from a point at the bottom middle, a bar up the middle, small curls in the four corners."""
    lobe = spiral(0.29, 0.27, 0.205, 0.035, math.radians(-75), math.radians(-520))
    left = [(0.5, 0.0)] + lobe
    corner_top = spiral(0.075, 0.43, 0.06, 0.014, math.radians(-90), math.radians(-450), 60)
    corner_bottom = spiral(0.07, 0.08, 0.05, 0.012, math.radians(90), math.radians(450), 60)
    paths = [left, [(0.5, 0.0), (0.5, RAIL_H)], corner_top, corner_bottom]
    return paths + [[(1 - u, v) for u, v in p] for p in (left, corner_top, corner_bottom)]


MODULE = railing_module()
spans = sorted(PILLARS)
for i in range(len(spans) - 1):
    a, b = spans[i] + 0.17, spans[i + 1] - 0.17
    count = max(1, round((b - a) / 1.0))
    w = (b - a) / count
    paths = []
    for k in range(count):
        x0 = a + k * w
        paths += [[(x0 + u * w, RAIL_Y, WALL_TOP + v) for u, v in p] for p in MODULE]
    curve_mesh(f"Railing_Scrolls_{i}", paths, 0.0055, M["iron"], ARCH)
    box(f"Railing_Top_{i}", (a, RAIL_Y - 0.025, WALL_TOP + RAIL_H - 0.012), (b, RAIL_Y + 0.025, WALL_TOP + RAIL_H),
        M["iron"], ARCH)
    box(f"Railing_Bottom_{i}", (a, RAIL_Y - 0.008, WALL_TOP), (b, RAIL_Y + 0.008, WALL_TOP + 0.016), M["iron"], ARCH)
    for k in range(count + 1):
        x = a + k * w
        box(f"Railing_Post_{i}_{k}", (x - 0.008, RAIL_Y - 0.008, WALL_TOP), (x + 0.008, RAIL_Y + 0.008, WALL_TOP + RAIL_H),
            M["iron"], ARCH)

# ---------------------------------------------------------------- the building front, with the shop

WINDOW = (0.35, 2.35, 0.85, 2.3)  # x from, x to, z from, z to: dad's window
DOOR = (2.9, 3.8, 0.0, 2.15)
SHUTTERS = [(-3.75, -0.75), (-7.75, -4.75), (-11.7, -8.7)]  # the neighbours' shops, closed


def wall_with_openings(name, y0, y1, x0, x1, openings, mat, coll, sill_drop=None):
    """A wall along x (from y0 to y1 deep, floor to ceiling) with holes for windows, doors and shutters."""
    x = x0
    for i, (a, b, c, d) in enumerate(sorted(openings)):
        if a > x:
            box(f"{name}_{i}_Side", (x, y0, 0), (a, y1, CEIL), mat, coll)
        if c > 0:
            drop = sill_drop.get((a, b, c, d), 0.0) if sill_drop else 0.0
            box(f"{name}_{i}_Below", (a, y0, 0), (b, y1, c - drop), mat, coll)
        box(f"{name}_{i}_Above", (a, y0, d), (b, y1, CEIL), mat, coll)
        x = b
    if x < x1:
        box(f"{name}_End", (x, y0, 0), (x1, y1, CEIL), mat, coll)


openings = [WINDOW, DOOR] + [(a, b, 0.0, 2.6) for a, b in SHUTTERS]
wall_with_openings("Front_Wall", 0.0, 0.17, X_START, X_END, openings, M["plaster"], ARCH, sill_drop={WINDOW: 0.042})
wall_with_openings("Front_Wall_Inside", 0.17, 0.2, 0.1, X_END, [WINDOW, DOOR], M["orange"], SHOP, sill_drop={WINDOW: 0.042})

# The verandah's end wall (the banner hangs on it), which is also the shop's right-hand wall inside
box("End_Wall", (X_END, -2.36, 0), (X_END + 0.2, 0.2, CEIL), M["plaster"], ARCH)
box("Shop_Wall_Right", (X_END - 0.02, 0.2, 0), (X_END + 0.2, 5.2, CEIL), M["orange"], SHOP)
box("Shop_Wall_Left", (-0.1, 0.2, 0), (0.1, 5.2, CEIL), M["orange"], SHOP)
box("Shop_Wall_Back", (-0.1, 5.0, 0), (X_END + 0.2, 5.2, CEIL), M["lavender"], SHOP)
box("Shop_Floor", (0.1, 0.2, -0.02), (X_END, 5.0, 0.0), M["shop_floor"], SHOP)
box("Shop_Ceiling", (-0.1, 0.2, CEIL), (X_END + 0.2, 5.2, CEIL + 0.2), M["ceiling"], SHOP)
box("Door_Step", (DOOR[0], 0.0, -0.02), (DOOR[1], 0.2, 0.012), M["granite"], SHOP)

# The neighbours' rolling shutters, pulled down (a dark wall just behind them closes their empty shops)
box("Neighbours_Inside", (X_START, 0.25, 0), (-0.1, 0.6, CEIL), M["plaster_dark"], ARCH)
for i, (a, b) in enumerate(SHUTTERS):
    s = place(f"Shutter_{i}", "ph", "rollershutter_door", ARCH, ((a + b) / 2, 0.06, 0.0), 2.6, drop=("graffiti",))
    lo, hi = world_bounds(parts(s))
    s.scale = (s.scale[0] * (b - a) / (hi.x - lo.x), s.scale[1], s.scale[2])
    repaint(s, rng.choice(["#9aa1a6", "#8d969c", "#a7a9a3"]))

# Dad's window: an aluminium frame in three panes; posters taped inside the two side panes, facing the verandah
wx0, wx1, wz0, wz1 = WINDOW
GLASS_Y = 0.1
# Proud of both wall faces (y = 0..0.2) and filling the 0.042 m recess cut above *_Below: zero coplanar z-fighting
box("Window_Sill", (wx0 - 0.05, -0.06, wz0 - 0.042), (wx1 + 0.05, 0.218, wz0 + 0.002), M["granite"], SHOP)
for i, x in enumerate((wx0, 1.0, 1.7, wx1)):
    box(f"Window_Mullion_{i}", (x - 0.025, GLASS_Y - 0.03, wz0 + 0.002), (x + 0.025, GLASS_Y + 0.03, wz1 - 0.002), M["aluminium"], SHOP)
for i, z in enumerate((wz0 + 0.002, wz1)):
    box(f"Window_Rail_{i}", (wx0, GLASS_Y - 0.03, z - 0.025 if i == 1 else z), (wx1, GLASS_Y + 0.03, z if i == 1 else z + 0.025), M["aluminium"], SHOP)
box("Window_Glass", (wx0, GLASS_Y - 0.003, wz0 + 0.002), (wx1, GLASS_Y + 0.003, wz1 - 0.002), M["glass"], SHOP)
POSTERS = [("xerox", 0.675, 1.9), ("pan", 2.025, 1.9)]
for name, x, z in POSTERS:
    picture(f"Poster_{name}", picture_material(f"Poster_{name}", f"poster_{name}.png"),
            (x, GLASS_Y + 0.006, z), (1, 0, 0), (0, 0, 1), 0.42, 0.595, SHOP)
    picture(f"Poster_{name}_Back", picture_material(f"Poster_{name}_Back", f"poster_{name}.png", 0.85, wash=0.78),
            (x, GLASS_Y + 0.008, z), (-1, 0, 0), (0, 0, 1), 0.42, 0.595, SHOP, mirror=True)

# The white door, open into the shop, in a white frame (wraps proud past y=0.20 so it never z-fights Front_Wall_Inside)
dx0, dx1, _, dz1 = DOOR
for i, (a, b) in enumerate(((dx0 - 0.06, dx0 + 0.004), (dx1 - 0.004, dx1 + 0.06))):
    box(f"Door_Frame_Side_{i}", (a, -0.035, 0), (b, 0.218, dz1), M["door"], SHOP)
box("Door_Frame_Top", (dx0 - 0.062, -0.035, dz1), (dx1 + 0.062, 0.218, dz1 + 0.062), M["door"], SHOP)
hinge = bpy.data.objects.new("Door_Hinge", None)
SHOP.objects.link(hinge)
hinge.location = (dx0 + 0.004, 0.20, 0)
leaf = box("Door_Leaf", (0, 0, 0.012), (dx1 - dx0 - 0.012, 0.04, dz1 - 0.012), M["door"], SHOP)
panel_a = box("Door_Panel_Top", (0.1, -0.01, 1.2), (0.8, 0.0, 1.95), M["door"], SHOP)
panel_b = box("Door_Panel_Bottom", (0.1, -0.01, 0.2), (0.8, 0.0, 0.95), M["door"], SHOP)
handle = box("Door_Handle", (0.7, 0.04, 1.0), (0.82, 0.07, 1.03), M["steel"], SHOP)
for o in (leaf, panel_a, panel_b, handle):
    o.parent = hinge
hinge.rotation_euler = (0, 0, math.radians(96))  # swung right in, against the inside of the front wall

# The green doormat and two pairs of slippers left outside, as at every Indian shop door
box("Doormat", (dx0 + 0.02, -0.62, 0.0), (dx1 - 0.02, -0.06, 0.012), M["mat"], SHOP)


def slipper(name, at, turn, colour):
    """A rubber slipper: a foot-shaped sole and a strap over the toes."""
    mat = plain(f"{name}_Rubber", colour, roughness=0.6)
    bm = bmesh.new()
    outline = []
    for i in range(40):
        t = i / 40 * 2 * math.pi
        width = 0.044 + 0.008 * math.cos(t)  # wider at the toes
        outline.append(bm.verts.new((0.13 * math.cos(t), width * math.sin(t), 0.0)))
    face = bm.faces.new(outline)
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    for v in [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]:
        v.co.z = 0.018
    ob = mesh_object(name, bm, mat, SHOP)
    strap = [(0.03 + 0.045 * math.cos(a), 0.05 * math.sin(a) * 0.95, 0.018 + 0.03 * math.sin(abs(a) + 0.4) * 0.5)
             for a in np.linspace(-math.pi / 2, math.pi / 2, 16)]
    s = curve_mesh(f"{name}_Strap", [strap], 0.006, mat, SHOP)
    s.parent = ob
    ob.location = at
    ob.rotation_euler = (0, 0, math.radians(turn))
    return ob


for i, (x, y, turn, colour) in enumerate(((2.55, -0.48, 74, "#2f6fd6"), (2.66, -0.5, 82, "#2f6fd6"),
                                          (2.2, -0.78, 112, "#6c6f73"), (2.32, -0.74, 104, "#6c6f73"))):
    slipper(f"Slipper_{i}", (x, y, 0.001), turn, colour)

# The flex banner on the end wall, on a white frame
BANNER_Y, BANNER_Z = -1.12, 1.32
box("Banner_Frame", (X_END - 0.03, BANNER_Y - 0.63, BANNER_Z - 1.03), (X_END, BANNER_Y + 0.63, BANNER_Z + 1.03),
    M["white_plastic"], SHOP)
picture("Banner", picture_material("Banner", "banner.png", roughness=0.6), (X_END - 0.032, BANNER_Y, BANNER_Z),
        (0, -1, 0), (0, 0, 1), 1.2, 2.0, SHOP)

# Above the door: the meter board with the electricity meters, a CCTV dome under the ceiling, and wires everywhere
box("Meter_Board", (3.0, -0.035, 2.3), (3.95, 0.0, 2.86), M["board"], SHOP)
box("Meter_Teal", (3.08, -0.15, 2.4), (3.42, -0.035, 2.76), M["meter_teal"], SHOP)
box("Meter_Grey", (3.52, -0.12, 2.45), (3.78, -0.035, 2.72), M["meter_grey"], SHOP)
box("Meter_Window", (3.18, -0.152, 2.6), (3.32, -0.15, 2.68), M["dark_glass"], SHOP)
dome = bpy.data.meshes.new("CCTV")
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=12, radius=0.075)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > 0.0001], context="VERTS")
cctv = mesh_object("CCTV_Dome", bm, M["dark_glass"], SHOP, smooth=True)
cctv.location = (4.25, -0.45, CEIL - 0.03)
box("CCTV_Base", (4.16, -0.54, CEIL - 0.035), (4.34, -0.36, CEIL), M["white_plastic"], SHOP)


def cable(start, end, sag, n=24):
    pts = []
    for i in range(n + 1):
        t = i / n
        p = Vector(start).lerp(Vector(end), t)
        p.z -= sag * 4 * t * (1 - t)
        pts.append(tuple(p))
    return pts


wires = []
hooks = [X_START + 0.5 + i * 2.3 for i in range(9)] + [X_END - 0.1]
for k, (y, z, sag) in enumerate(((-0.03, 2.82, 0.07), (-0.05, 2.76, 0.11), (-0.04, 2.9, 0.05), (-0.07, 2.7, 0.15))):
    for a, b in zip(hooks, hooks[1:]):
        wires.append(cable((a, y, z), (b, y, z), sag * rng.uniform(0.7, 1.3)))
# drops from the wires to the meters, and a loose loop by the CCTV
wires += [cable((3.2, -0.06, 2.85), (3.25, -0.1, 2.76), 0.0, 6), cable((3.6, -0.06, 2.85), (3.65, -0.09, 2.72), 0.0, 6),
          cable((3.9, -0.05, 2.88), (4.25, -0.45, 2.97), 0.12), cable((2.2, -0.04, 2.85), (2.6, -0.05, 2.9), 0.25)]
curve_mesh("Wires", wires, 0.004, M["cable"], ARCH)

# ---------------------------------------------------------------- inside: dad's desk at the window

DAD_X, DAD_Y = 1.32, 1.2  # where dad sits (his feet); he faces the window (-y)
KEYBOARD_Y = DAD_Y - 0.445  # as in the page's shop, where his typing pose was fitted
DESK_TOP = 0.76
DESK_FRONT, DESK_BACK = KEYBOARD_Y + 0.17, 0.22
DX0, DX1 = 0.45, 2.36

box("Desk_Top", (DX0, DESK_BACK, DESK_TOP - 0.03), (DX1, DESK_FRONT, DESK_TOP), M["wood"], DESK)
for i, x in enumerate((DX0, DX1 - 0.022)):
    box(f"Desk_Side_{i}", (x, DESK_BACK + 0.02, 0), (x + 0.022, DESK_FRONT - 0.03, DESK_TOP - 0.03), M["wood"], DESK)
box("Desk_Back_Panel", (DX0, DESK_BACK, 0.25), (DX1, DESK_BACK + 0.02, DESK_TOP - 0.03), M["wood"], DESK)
box("Desk_Apron", (DX0, DESK_FRONT - 0.05, DESK_TOP - 0.1), (DX1, DESK_FRONT - 0.03, DESK_TOP - 0.03), M["wood"], DESK)


def group(name, at, turn, coll):
    """An empty that a set of parts hangs from: built facing +y around (0, 0, 0), then moved to `at` and turned
    `turn` degrees about the vertical (90: facing -x, 180: facing -y, -90: facing +x)."""
    root = bpy.data.objects.new(name, None)
    coll.objects.link(root)
    root.location = at
    root.rotation_euler = (0, 0, math.radians(turn))
    return root


def monitor(name, at, turn=0, shell=None, image="screen.png", coll=DESK):
    """A 24-inch monitor, thin bezel, on a stand, facing +y before turning. The screen shows a picture from
    assets/3d/build/art, lit like a real screen. Dad's is white; the staff's are black (Dell)."""
    shell = shell or M["screen_back"]
    root = group(name, at, turn, coll)
    w, h = 0.545, 0.315
    bz = 0.11  # bottom of the panel
    parts = [
        box(f"{name}_Panel", (-w / 2 - 0.008, -0.012, bz), (w / 2 + 0.008, 0.006, bz + h + 0.02), shell, coll),
        box(f"{name}_Chin", (-w / 2 - 0.008, -0.006, bz - 0.006), (w / 2 + 0.008, 0.012, bz + 0.02), shell, coll),
        box(f"{name}_Back", (-0.12, -0.04, bz + 0.06), (0.12, -0.012, bz + 0.22), shell, coll),
        box(f"{name}_Neck", (-0.02, -0.07, 0.01), (0.02, -0.035, bz + 0.15), shell, coll),
        box(f"{name}_Foot", (-0.11, -0.16, 0), (0.11, 0.04, 0.012), shell, coll),
        picture(f"{name}_Screen", picture_material(f"{name}_Screen", image, roughness=0.18, glow=1.6),
                (0, 0.0065, bz + 0.02 + h / 2), (-1, 0, 0), (0, 0, 1), w - 0.006, h - 0.006, coll),
    ]
    for p in parts:
        p.parent = root
    return root


def epson(name, at, turn=0, towel=None, under=None, coll=DESK):
    """An Epson ink-tank printer (black, its four ink windows at the front right), facing +y before turning;
    `towel`: a cloth material dropped over it (the desk `under` it is what the cloth lands on)."""
    root = group(name, at, turn, coll)
    body = box(name, (-0.19, -0.175, 0), (0.19, 0.175, 0.18), M["black"], coll)
    body.parent = root
    for i, c in enumerate(("#101010", "#14a3d4", "#d61f7a", "#f2c81b")):
        tank = box(f"{name}_Ink_{i}", (0.12 + i * 0.014, 0.175, 0.035), (0.128 + i * 0.014, 0.178, 0.075),
                   plain(f"Ink_{i}", c, 0.2), coll)
        tank.parent = root
    if towel:
        bpy.context.view_layer.update()
        side = round(turn) % 180 == 90  # turned a quarter: the cloth's sides swap
        off = root.matrix_world.to_3x3() @ Vector((0.03, -0.005, 0))
        drape(f"{name}_Cloth", (at[0] + off.x, at[1] + off.y, at[2] + 0.26), (0.58, 0.7) if side else (0.7, 0.58),
              [body] + ([under] if under else []), towel, frames=64)
    return root


monitor("Monitor", (DAD_X - 0.05, 0.43, DESK_TOP))

# The Epson ink-tank printer on his left, with its ink tanks at the front, under a brown towel
PX = DAD_X + 0.68
desk_top = bpy.data.objects["Desk_Top"]
epson("Printer", (PX, 0.475, DESK_TOP), towel=M["towel"], under=desk_top)

# Keyboard and mouse where his hands are, the fingerprint scanner on his right, papers, his phone
place("Keyboard", "sf", "keyboard_mouse", DESK, (DAD_X, KEYBOARD_Y, DESK_TOP), 0.45, "longest", turn=180)
place("Fingerprint_Scanner", "sf", "fingerprint_scanner", DESK, (DAD_X - 0.58, 0.66, DESK_TOP), 0.165, "longest", turn=200)
for i in range(7):
    a = rng.uniform(-12, 12)
    sheet = box(f"Paper_{i}", (-0.105, -0.1485, 0), (0.105, 0.1485, 0.0012 + 0.003 * (i == 0)), M["paper"], DESK)
    sheet.location = (DAD_X - 0.62 + rng.uniform(-0.03, 0.03), 0.42 + rng.uniform(-0.03, 0.03), DESK_TOP + i * 0.004)
    sheet.rotation_euler = (0, 0, math.radians(a))
phone = box("Phone", (-0.037, -0.08, 0), (0.037, 0.08, 0.008), M["black"], DESK)
phone.location = (DAD_X + 0.36, 0.78, DESK_TOP)
phone.rotation_euler = (0, 0, math.radians(14))

# His office chair (white, as at the real desk), under him
chair = place("Office_Chair", "sf", "office_chair", DESK, (DAD_X, DAD_Y + 0.275, 0), 1.0, turn=0)
repaint(chair, "#e9e7e2", roughness=0.6)

# The rest of the room the camera sees: a white cubby shelf of files on the left wall, the clock between the window
# and the door, a tube light and a fan on the ceiling
SX = 0.1
box("Shelf_Back", (SX, 2.0, 0.0), (SX + 0.02, 3.6, 2.0), M["white_plastic"], SHOP)
for k in range(5):
    z = k * 0.48
    box(f"Shelf_Board_{k}", (SX, 2.0, z), (SX + 0.36, 3.6, z + 0.02), M["white_plastic"], SHOP)
for k in range(5):
    y = 2.0 + k * 0.4
    box(f"Shelf_Divider_{k}", (SX, y - 0.01, 0), (SX + 0.36, y + 0.01, 1.94), M["white_plastic"], SHOP)
file_colours = ["#d23a2c", "#2f5fae", "#e8b330", "#3b8a4f", "#f2efe6", "#7a3f9a"]
for row in range(4):
    for cell in range(4):
        y = 2.03 + cell * 0.4
        for f in range(rng.randint(2, 6)):
            th = rng.uniform(0.02, 0.05)
            hgt = rng.uniform(0.25, 0.38)
            box(f"File_{row}_{cell}_{f}", (SX + 0.04, y, row * 0.48 + 0.02), (SX + 0.33, y + th, row * 0.48 + 0.02 + hgt),
                plain(f"File_{row}_{cell}_{f}", rng.choice(file_colours), 0.6), SHOP)
            y += th + 0.004
            if y > 2.0 + (cell + 1) * 0.4 - 0.06:
                break
clock = place("Clock", "ph", "wall_clock", SHOP, (2.62, 0.25, 2.3), 0.3, "longest", turn=180)
fan = place("Fan", "ph", "ceiling_fan", SHOP, (2.2, 2.6, CEIL - 0.5), 1.2, "longest")
place("Tube_Light", "ph", "mounted_fluorescent_lights", SHOP, (1.4, 1.6, CEIL - 0.06), 1.2, "longest",
      drop=tuple(f"lights_{v}" for v in "bcdefg"))

# ---------------------------------------------------------------- the back of the room (chapter 03: every service)

# From the video: on the orange right-hand wall a staff desk (Dell monitor, Epson printer under a cloth, fingerprint
# scanner, card machine) with shelves above and the green Mee Seva board; against the lavender back wall another desk
# (laminator, monitor, printer, green paper boxes) with sheets taped on the wall; a wall fan in the corner; the
# copier in the back-left corner with red and blue plastic stools for people waiting. Only dad is modelled, so the
# staff's white plastic chairs are empty. (Its own random numbers, so everything built before and after is unchanged.)
rng3 = random.Random(303)
WALL_R = X_END - 0.02  # the inside face of the right-hand wall
WALL_B = 5.0  # the inside face of the back wall
M["cloth_beige"] = fuzzy("Cloth_Beige", "#c9a878", 700, 0.4, sheen=0.3)
M["dell"] = plain("Dell_Black", "#17181b", roughness=0.4)
M["paper_box"] = plain("Paper_Box_Green", "#2f8a4a", roughness=0.6)
M["stool_red"] = plain("Stool_Red", "#c4262e", roughness=0.35)
M["stool_blue"] = plain("Stool_Blue", "#2463b8", roughness=0.35)


def staff_desk(name, x0, x1, y0, y1, user):
    """A wooden work desk like the staff's in the video: the top, an end panel, a back panel, and at the far end of
    the user's side a cupboard whose door has a white frame round dark panels. `user`: "-x" or "-y", the side
    the person sits on. Returns where to put things on it: (along, in from the user's edge) → a point on the top."""
    along_y = user == "-x"

    def lbox(n, a0, a1, b0, b1, z0, z1, mat):  # in (along the desk, in from the user's side)
        if along_y:
            return box(n, (x0 + b0, y0 + a0, z0), (x0 + b1, y0 + a1, z1), mat, SHOP)
        return box(n, (x0 + a0, y0 + b0, z0), (x0 + a1, y0 + b1, z1), mat, SHOP)

    length, depth = (y1 - y0, x1 - x0) if along_y else (x1 - x0, y1 - y0)
    lbox(f"{name}_Top", 0, length, 0, depth, DESK_TOP - 0.03, DESK_TOP, M["wood"])
    lbox(f"{name}_End", 0, 0.022, 0.03, depth, 0, DESK_TOP - 0.03, M["wood"])
    lbox(f"{name}_Back", 0, length, depth - 0.02, depth, 0.2, DESK_TOP - 0.03, M["wood"])
    c0 = length - 0.5
    lbox(f"{name}_Cupboard", c0, length, 0.03, depth, 0, DESK_TOP - 0.03, M["wood"])
    lbox(f"{name}_Door_Frame", c0 + 0.04, length - 0.04, 0.02, 0.03, 0.08, DESK_TOP - 0.08, M["white_plastic"])
    for i in range(2):
        for j in range(2):
            a = c0 + 0.08 + i * 0.19
            z = 0.13 + j * 0.27
            lbox(f"{name}_Door_Panel_{i}{j}", a, a + 0.15, 0.015, 0.02, z, z + 0.22, M["dark_glass"])

    def at(a, b):
        return (x0 + b, y0 + a, DESK_TOP) if along_y else (x0 + a, y0 + b, DESK_TOP)
    return at


def stool(name, at, mat):
    """A moulded plastic stool, slightly tapered."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=28, radius1=0.17, radius2=0.14, depth=0.44)
    for v in bm.verts:
        v.co.z += 0.22
    ob = mesh_object(name, bm, mat, SHOP, smooth=True)
    rounded(ob, 0.01)
    ob.location = at
    return ob


def spin(ob, axis, turns_per_second):
    """Turns `ob` steadily about its own `axis` (0, 1, 2) for the length of the longest shot."""
    ob.rotation_mode = "XYZ"
    ob.keyframe_insert("rotation_euler", index=axis, frame=1)
    ob.rotation_euler[axis] += math.radians(360 * turns_per_second * 150 / FPS)
    ob.keyframe_insert("rotation_euler", index=axis, frame=151)
    linear(ob)


def linear(ob):
    """Steady motion between an object's keys (no easing in and out)."""
    act = ob.animation_data.action
    curves = getattr(act, "fcurves", None)
    if curves is None:  # newer Blender: keys live in the action's layers
        curves = [fc for layer in act.layers for st in layer.strips for bag in st.channelbags for fc in bag.fcurves]
    for fc in curves:
        for kp in fc.keyframe_points:
            kp.interpolation = "LINEAR"


def wall_fan(name, at, turn, tilt=15):
    """A white wall-bracket fan: bracket, motor, a wire cage and three blades that spin. Faces -y before turning."""
    root = group(name, at, turn, SHOP)
    root.rotation_euler.x = math.radians(tilt)  # tipped down towards the room
    parts = [box(f"{name}_Bracket", (-0.04, 0.0, -0.05), (0.04, 0.2, 0.05), M["white_plastic"], SHOP)]
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=0.07, radius2=0.06, depth=0.16)
    motor = mesh_object(f"{name}_Motor", bm, M["white_plastic"], SHOP, smooth=True)
    motor.rotation_euler = (math.radians(90), 0, 0)
    motor.location = (0, 0.02, 0)
    parts.append(motor)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=10, radius=0.22)
    for v in bm.verts:
        v.co.y *= 0.3
    cage = mesh_object(f"{name}_Cage", bm, M["white_plastic"], SHOP)
    cage.location = (0, -0.12, 0)
    wire = cage.modifiers.new("Wire", "WIREFRAME")
    wire.thickness = 0.003
    parts.append(cage)
    rotor = bpy.data.objects.new(f"{name}_Rotor", None)
    SHOP.objects.link(rotor)
    rotor.location = (0, -0.12, 0)
    for i in range(3):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=8, radius=1.0)
        for v in bm.verts:
            v.co.x *= 0.09
            v.co.y *= 0.008
            v.co.z *= 0.05
            v.co.x += 0.1
        blade = mesh_object(f"{name}_Blade_{i}", bm, M["white_plastic"], SHOP, smooth=True)
        blade.rotation_euler = (0, math.radians(120 * i), 0)
        blade.parent = rotor
    parts.append(rotor)
    for p in parts:
        p.parent = root
    spin(rotor, 1, 5.0)
    return root


# The staff desk on the right-hand (orange) wall; they sit facing the wall
on = staff_desk("Desk_Right", 3.9, WALL_R, 2.7, 4.3, "-x")
monitor("Dell_Right", on(0.8, 0.38), 90, M["dell"], "screen_form.png", SHOP)
epson("Printer_Right", on(1.35, 0.4), 90, towel=M["cloth_beige"], under=bpy.data.objects["Desk_Right_Top"], coll=SHOP)
place("Keyboard_Right", "sf", "keyboard_mouse", SHOP, on(0.8, 0.14), 0.45, "longest", turn=-90)
place("Fingerprint_Right", "sf", "fingerprint_scanner", SHOP, on(0.32, 0.22), 0.165, "longest", turn=-100)
place("Card_Machine", "sf", "card_machine", SHOP, on(0.12, 0.3), 0.2, "longest", turn=-80)
chair_r = place("Chair_Right", "ph", "plastic_monobloc_chair_01", SHOP, (3.42, 3.45, 0), 0.86, turn=90)
repaint(chair_r, "#f1f0ec", roughness=0.35)

# Above it: white shelves, the Mee Seva board and the services notice, a power strip
cub_x0, cub_y0, cub_y1, cub_z0 = WALL_R - 0.3, 2.75, 4.45, 2.15
for k in range(3):
    box(f"Wall_Shelf_Board_{k}", (cub_x0, cub_y0, cub_z0 + k * 0.4), (WALL_R, cub_y1, cub_z0 + k * 0.4 + 0.02),
        M["white_plastic"], SHOP)
for k in range(5):
    y = cub_y0 + k * (cub_y1 - cub_y0) / 4
    box(f"Wall_Shelf_Divider_{k}", (cub_x0, y - 0.01, cub_z0), (WALL_R, y + 0.01, cub_z0 + 0.82), M["white_plastic"], SHOP)
stock = ["#f4f2ec", "#2f5fae", "#d23a2c", "#e8b330", "#3b8a4f", "#7a7f86", "#f2efe6"]
for row in range(2):
    for cell in range(4):
        y = cub_y0 + cell * (cub_y1 - cub_y0) / 4 + 0.03
        end = y + (cub_y1 - cub_y0) / 4 - 0.06
        while y < end:
            th = rng3.uniform(0.04, 0.12)
            hgt = rng3.uniform(0.12, 0.33)
            box(f"Stock_{row}_{cell}_{y:.2f}", (cub_x0 + 0.03, y, cub_z0 + row * 0.4 + 0.02),
                (WALL_R - 0.02, min(end, y + th), cub_z0 + row * 0.4 + 0.02 + hgt),
                plain(f"Stock_{row}_{cell}_{y:.2f}", rng3.choice(stock), 0.6), SHOP)
            y += th + rng3.uniform(0.005, 0.05)
box("MeeSeva_Frame", (WALL_R - 0.02, 2.82, 1.38), (WALL_R, 3.48, 1.86), M["white_plastic"], SHOP)
picture("MeeSeva_Board", picture_material("MeeSeva_Board", "meeseva.png", 0.4), (WALL_R - 0.022, 3.15, 1.62),
        (0, -1, 0), (0, 0, 1), 0.62, 0.434, SHOP)
picture("Notice_Board", picture_material("Notice_Board", "notice.png", 0.5), (WALL_R - 0.004, 3.86, 1.62),
        (0, -1, 0), (0, 0, 1), 0.44, 0.33, SHOP)
box("Power_Strip_Right", (WALL_R - 0.04, 3.95, 0.93), (WALL_R, 4.28, 1.0), M["white_plastic"], SHOP)

# The desk against the lavender back wall; they sit facing the wall
on = staff_desk("Desk_Back", 1.7, 3.75, 4.3, WALL_B, "-y")
place("Laminator", "sf", "laminator", SHOP, on(0.3, 0.38), 0.45, "longest", turn=0)
monitor("Dell_Back", on(0.95, 0.42), 180, M["dell"], "screen_form.png", SHOP)
place("Keyboard_Back", "sf", "keyboard_mouse", SHOP, on(0.95, 0.15), 0.45, "longest", turn=0)
epson("Printer_Back", on(1.55, 0.4), 180, coll=SHOP)
for k in range(2):
    a, b, z = on(1.9, 0.38)
    box(f"Paper_Box_{k}", (a - 0.12, b - 0.16, z + k * 0.112), (a + 0.12, b + 0.16, z + k * 0.112 + 0.11), M["paper_box"], SHOP)
chair_b = place("Chair_Back", "ph", "plastic_monobloc_chair_01", SHOP, (2.6, 3.92, 0), 0.86, turn=180)
repaint(chair_b, "#f1f0ec", roughness=0.35)
for i, (name, x, z) in enumerate((("aadhaar", 1.95, 1.58), ("upi", 2.42, 1.62), ("xerox", 3.3, 1.56))):
    sheet = picture(f"Paper_Notice_{name}", picture_material(f"Paper_Notice_{name}", f"paper_{name}.png", 0.85),
                    (x, WALL_B - 0.003, z), (1, 0, 0), (0, 0, 1), 0.21, 0.297, SHOP)
    sheet.rotation_euler = (0, 0, 0)
box("Power_Strip_Back", (2.9, WALL_B - 0.04, 0.95), (3.25, WALL_B, 1.02), M["white_plastic"], SHOP)

# Cables from the machines to the power strips, hanging as cables do
curve_mesh("Desk_Cables", [
    cable((4.45, 3.55, 0.8), (WALL_R - 0.03, 4.0, 0.96), 0.12), cable((4.45, 4.05, 0.85), (WALL_R - 0.03, 4.1, 0.96), 0.08),
    cable((WALL_R - 0.03, 4.2, 0.95), (4.4, 4.25, 0.05), 0.05), cable((2.65, 4.85, 0.8), (3.0, WALL_B - 0.03, 0.97), 0.1),
    cable((3.25, 4.9, 0.85), (3.15, WALL_B - 0.03, 0.97), 0.06), cable((3.1, WALL_B - 0.03, 0.95), (3.3, 4.9, 0.02), 0.05),
], 0.004, M["cable"], SHOP)

# The wall fan in the corner, the copier and the stools at the back left, a second tube light
wall_fan("Wall_Fan", (WALL_R - 0.25, WALL_B - 0.2, 2.62), -45)
place("Copier", "sf", "photocopier", SHOP, (0.62, 4.58, 0), 1.2, turn=0)
stool("Stool_Red", (0.36, 3.86, 0), M["stool_red"])
stool("Stool_Blue", (0.82, 3.84, 0), M["stool_blue"])
stool("Stool_Blue_Stacked", (0.82, 3.84, 0.07), M["stool_blue"])
place("Tube_Light_Back", "ph", "mounted_fluorescent_lights", SHOP, (2.8, 4.1, CEIL - 0.06), 1.2, "longest",
      drop=tuple(f"lights_{v}" for v in "bcdefg"))

# The split AC: the white indoor unit high on the left wall, its outdoor unit on the verandah wall outside


ac = rounded(box("AC_Indoor", (0.1, 0.75, 2.28), (0.33, 1.65, 2.58), M["white_plastic"], SHOP), 0.03)
box("AC_Louver", (0.25, 0.8, 2.275), (0.335, 1.6, 2.32), plain("AC_Louver", "#2a2c30", 0.4), SHOP)
box("AC_Display", (0.333, 1.32, 2.42), (0.336, 1.4, 2.45), plain("AC_Display", "#0d0e10", 0.1, emission="#7fd7ff", strength=3.0), SHOP)
outdoor = place("AC_Outdoor", "ph", "exterior_aircon_unit", ARCH, (-0.2, -0.22, 1.95), 0.8, "width", turn=180,
                drop=("rusted",))
box("AC_Bracket", (-0.55, -0.42, 1.9), (0.15, 0.0, 1.95), M["steel"], ARCH)
curve_mesh("AC_Pipe", [[(0.12, -0.12, 2.2), (0.2, -0.06, 2.5), (0.25, -0.03, 2.7), (0.26, -0.03, 2.95)]], 0.012,
           M["white_plastic"], ARCH)

# ---------------------------------------------------------------- dad

UNLIT = 0.14  # gentle fill bounce so shadows aren't crushed black, while preserving real 3D lighting on his face


def humanize(objs):
    """Natural matte skin, hair, and cloth on a photo-generated model (Tripo) without washing out facial features.
    Tripo's single material can look glossy/plastic; raise roughness (skin 0.68, cloth/hair 0.82), lower specular,
    keep only true metal (watch, buttons) metallic, soften the baked normal map so crease seams don't scar the
    eyes/ears, and preserve the texture's full original eyebrow, eye, nose, lip, and cheek detail."""
    for o in objs:
        for slot in getattr(o, "material_slots", []):
            m = slot.material
            if not m or not m.use_nodes or m.get("humanized"):
                continue
            nt = m.node_tree
            bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
            base = bsdf and bsdf_input(bsdf, "Base Color")
            if not base or not base.is_linked:
                continue
            colour = base.links[0].from_socket
            hsv = nt.nodes.new("ShaderNodeSeparateColor")
            hsv.mode = "HSV"
            nt.links.new(colour, hsv.inputs[0])

            def band(sock, lo0, lo1, hi0, hi1):
                """1 between lo1 and hi0, easing to 0 at lo0 and hi1."""
                up = nt.nodes.new("ShaderNodeMapRange")
                up.interpolation_type = "SMOOTHSTEP"
                up.inputs["From Min"].default_value, up.inputs["From Max"].default_value = lo0, lo1
                nt.links.new(sock, up.inputs["Value"])
                down = nt.nodes.new("ShaderNodeMapRange")
                down.interpolation_type = "SMOOTHSTEP"
                down.inputs["From Min"].default_value, down.inputs["From Max"].default_value = hi1, hi0
                nt.links.new(sock, down.inputs["Value"])
                mul = nt.nodes.new("ShaderNodeMath")
                mul.operation = "MULTIPLY"
                nt.links.new(up.outputs[0], mul.inputs[0])
                nt.links.new(down.outputs[0], mul.inputs[1])
                return mul.outputs[0]

            def times(a, b):
                mul = nt.nodes.new("ShaderNodeMath")
                mul.operation = "MULTIPLY"
                nt.links.new(a, mul.inputs[0])
                nt.links.new(b, mul.inputs[1])
                return mul.outputs[0]

            # Warm brown skin mask (used for subtle SSS/roughness)
            skin = times(times(band(hsv.outputs[0], 0.0, 0.025, 0.1, 0.125), band(hsv.outputs[1], 0.3, 0.42, 0.88, 0.95)),
                         band(hsv.outputs[2], 0.04, 0.08, 0.6, 0.8))
            # Even out forehead/cheek baked glare and shadows (strictly V_lin >= 0.06 so dark eyebrows, eyelids,
            # eyelashes, mustache, hair, and nostril shadows stay 100% sharp and untouched)
            skin_even_mask = times(times(band(hsv.outputs[0], 0.008, 0.025, 0.085, 0.11),
                                         band(hsv.outputs[1], 0.32, 0.45, 0.88, 0.96)),
                                   band(hsv.outputs[2], 0.055, 0.095, 0.65, 0.85))
            even_fac = nt.nodes.new("ShaderNodeMath")
            even_fac.operation = "MULTIPLY"
            even_fac.inputs[1].default_value = 0.55
            nt.links.new(skin_even_mask, even_fac.inputs[0])
            ev_s = nt.nodes.new("ShaderNodeMix")
            ev_s.data_type = "FLOAT"
            ev_s.inputs["B"].default_value = 0.64  # warm natural brown saturation (matches cabin look)
            nt.links.new(even_fac.outputs[0], ev_s.inputs["Factor"])
            nt.links.new(hsv.outputs[1], ev_s.inputs["A"])
            ev_v = nt.nodes.new("ShaderNodeMix")
            ev_v.data_type = "FLOAT"
            ev_v.inputs["B"].default_value = 0.22  # even linear mid-brown value (tames pale forehead/under-eye patches)
            nt.links.new(even_fac.outputs[0], ev_v.inputs["Factor"])
            nt.links.new(hsv.outputs[2], ev_v.inputs["A"])
            ev_col = nt.nodes.new("ShaderNodeCombineColor")
            ev_col.mode = "HSV"
            nt.links.new(hsv.outputs[0], ev_col.inputs[0])
            nt.links.new(ev_s.outputs["Result"], ev_col.inputs[1])
            nt.links.new(ev_v.outputs["Result"], ev_col.inputs[2])
            even_colour = ev_col.outputs[0]
            # Metal only where the model is clearly metallic (watch, jacket buttons)
            metal_in = bsdf_input(bsdf, "Metallic")
            metal = None
            if metal_in.is_linked:
                mr = nt.nodes.new("ShaderNodeMapRange")
                mr.interpolation_type = "SMOOTHSTEP"
                mr.inputs["From Min"].default_value, mr.inputs["From Max"].default_value = 0.55, 0.8
                nt.links.new(metal_in.links[0].from_socket, mr.inputs["Value"])
                metal = mr.outputs[0]
                nt.links.new(metal, metal_in)
            else:
                metal_in.default_value = 0.0
            # Roughness: natural matte (cloth/hair >= 0.82, skin >= 0.68), except true metal
            rough_in = bsdf_input(bsdf, "Roughness")
            rough_src = rough_in.links[0].from_socket if rough_in.is_linked else None
            floor = nt.nodes.new("ShaderNodeMix")
            floor.data_type = "FLOAT"
            floor.inputs["A"].default_value, floor.inputs["B"].default_value = 0.82, 0.68
            nt.links.new(skin, floor.inputs["Factor"])
            mx = nt.nodes.new("ShaderNodeMath")
            mx.operation = "MAXIMUM"
            if rough_src:
                nt.links.new(rough_src, mx.inputs[0])
            else:
                mx.inputs[0].default_value = rough_in.default_value
            nt.links.new(floor.outputs["Result"], mx.inputs[1])
            rough = mx.outputs[0]
            if metal is not None and rough_src:
                keep = nt.nodes.new("ShaderNodeMix")
                keep.data_type = "FLOAT"
                nt.links.new(metal, keep.inputs["Factor"])
                nt.links.new(rough, keep.inputs["A"])
                nt.links.new(rough_src, keep.inputs["B"])
                rough = keep.outputs["Result"]
            nt.links.new(rough, rough_in)
            # Soften baked normal map so retopo seams don't carve plastic edges around eyes, nose, and ears
            norm_in = bsdf_input(bsdf, "Normal")
            if norm_in.is_linked and norm_in.links[0].from_node.type == "NORMAL_MAP":
                norm_in.links[0].from_node.inputs["Strength"].default_value = 0.42
            # Very subtle skin subsurface & restrained specular to kill the plastic/wax shine
            sss = nt.nodes.new("ShaderNodeMath")
            sss.operation = "MULTIPLY"
            sss.inputs[1].default_value = 0.04
            nt.links.new(skin, sss.inputs[0])
            nt.links.new(sss.outputs[0], bsdf_input(bsdf, "Subsurface Weight", "Subsurface"))
            bsdf_input(bsdf, "Subsurface Radius").default_value = (1.0, 0.35, 0.2)
            if "Subsurface Scale" in bsdf.inputs:
                bsdf.inputs["Subsurface Scale"].default_value = 0.008
            spec = nt.nodes.new("ShaderNodeMix")
            spec.data_type = "FLOAT"
            spec.inputs["A"].default_value, spec.inputs["B"].default_value = 0.22, 0.28
            nt.links.new(skin, spec.inputs["Factor"])
            nt.links.new(spec.outputs["Result"], bsdf_input(bsdf, "Specular IOR Level", "Specular"))
            # Use gently evened Base Color (keeps eyebrows, eyes, mustache, lips, hair detail 100% crisp)
            nt.links.new(even_colour, base)
            # Gentle bounce emission (low value so natural 3D light/shadow stays crisp on his face)
            nt.links.new(even_colour, bsdf_input(bsdf, "Emission Color", "Emission"))
            bsdf_input(bsdf, "Emission Strength").default_value = UNLIT
            m["humanized"] = True


dad_objs = import_asset(os.path.join(PUBLIC, "dad.glb"), DESK)
humanize(dad_objs)
for o in [o for o in dad_objs if o.name.startswith("Icosphere")]:  # the importer's shape for drawing bones
    dad_objs.remove(o)
    bpy.data.objects.remove(o, do_unlink=True)
arm = next(o for o in dad_objs if o.type == "ARMATURE")
dad = bpy.data.objects.new("Dad_Place", None)
DESK.objects.link(dad)
for o in dad_objs:
    if o.parent is None:
        o.parent = dad
dad.location = (DAD_X, DAD_Y, 0.0)
if DESK_TURN:
    # Dad, his chair and everything on and of the desk, turned a quarter anticlockwise (seen from above) about where
    # he sits, then moved 45 cm towards the left wall: he faces into the room (+x), the window on his right, so the
    # desk shot can see his face
    desk_turn = bpy.data.objects.new("Desk_Turn", None)
    DESK.objects.link(desk_turn)
    desk_turn.location = (DAD_X, DAD_Y, 0.0)
    bpy.context.view_layer.update()
    for o in list(DESK.objects):
        if o.parent is None and o is not desk_turn:
            o.parent = desk_turn
            o.matrix_parent_inverse = desk_turn.matrix_world.inverted()
    desk_turn.rotation_euler = (0, 0, math.radians(90))
    desk_turn.location = (DAD_X - 0.45, DAD_Y, 0.0)
    bpy.context.view_layer.update()
typing = next(a for a in bpy.data.actions if "Sit_Typing" in a.name)
ad = arm.animation_data or arm.animation_data_create()
for t in list(ad.nla_tracks):
    ad.nla_tracks.remove(t)
ad.action = None
track = ad.nla_tracks.new()
strip = track.strips.new("Typing", 1, typing)
strip.repeat = 12  # the 2-second loop, over and over
scene.frame_set(1)
bpy.context.view_layer.update()


def bone_world(name):
    """A bone's joint in the world; the model's bones carry numbers (Head_08), so they're matched without them."""
    pb = next(p for p in arm.pose.bones if re.sub(r"_\d+$", "", p.name.split(":")[-1]) == name)
    return arm.matrix_world @ pb.head


DAD_HEAD = bone_world("Head") + Vector((0, 0, 0.08))

# The keyboard under his fingers: its keys centred below the middle of both hands' fingers as he types (the
# keyboard was placed for the sample man, whose arms reached differently); the mouse stays on its right
keyboard = bpy.data.objects.get("Keyboard")
kb_body = next((o for o in parts(keyboard) if o.name.startswith("Keyboard Frame_Keyboard")), None) if keyboard else None
if kb_body:
    fingers = (bone_world("LeftHandMiddle2") + bone_world("RightHandMiddle2")) / 2
    lo, hi = world_bounds([kb_body])
    keyboard.matrix_world = Matrix.Translation((fingers.x - (lo.x + hi.x) / 2, fingers.y - (lo.y + hi.y) / 2, 0)) @ keyboard.matrix_world
    bpy.context.view_layer.update()
    print(f"KEYBOARD under his fingers at ({fingers.x:.3f}, {fingers.y:.3f})")


def points(objs):
    """Every vertex of these meshes in the world, as they bend now."""
    dg = bpy.context.evaluated_depsgraph_get()
    out = []
    for o in objs:
        if o.type != "MESH":
            continue
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        co = np.empty(len(me.vertices) * 3, np.float64)
        me.vertices.foreach_get("co", co)
        ev.to_mesh_clear()
        out.append(co.reshape(-1, 3) @ np.array(ev.matrix_world.to_3x3()).T + np.array(ev.matrix_world.to_translation()))
    return np.concatenate(out) if out else np.zeros((0, 3))


# His chair pulled in until its backrest meets his lower back (it was placed for the sample man, who sat further
# back): measured across the middle of the backrest, clear of the armrests
facing = dad.matrix_world.to_3x3() @ Vector((0, -1, 0))
facing.z = 0
facing.normalize()
side_axis = Vector((-facing.y, facing.x, 0))
hips_at = bone_world("Hips")


def behind(pts, z0, z1, half):
    """For points between heights z0 and z1 within `half` of his middle (sideways): how far behind his hips."""
    rel = pts - np.array(hips_at)
    sel = (pts[:, 2] > z0) & (pts[:, 2] < z1) & (np.abs(rel @ np.array(side_axis)) < half)
    return rel[sel] @ -np.array(facing)


chair_parts = parts(chair)
his_back = behind(points([o for o in dad_objs if o.type == "MESH"]), 0.72, 0.95, 0.15)
backrest = behind(points(chair_parts), 0.72, 0.95, 0.12)
backrest = backrest[backrest > -0.05]  # the backrest, not the seat's front edge
if len(his_back) and len(backrest):
    gap = float(backrest.min() - his_back.max())
    chair.matrix_world = Matrix.Translation(facing * (gap - 0.01)) @ chair.matrix_world
    bpy.context.view_layer.update()
    print(f"CHAIR pulled in {gap - 0.01:+.3f} m: the backrest at his lower back")

# A soft light on his face for the desk shot (as a film crew would put one): in front of him on his left, the
# camera's side, above his eyes, so the window doesn't leave half his face white and the other half black. Only
# the desk shot uses it (use_shot), so the room looks as before in the others.
face_light = bpy.data.objects.new("Face_Light", bpy.data.lights.new("Face_Light", "AREA"))
face_light.data.shape = "DISK"
face_light.data.size = 1.6
face_light.data.energy = 10  # subtle warm fill matching cabin skin tone without washing out his forehead
face_light.data.color = (1.0, 0.91, 0.82)  # warm, matching cabin skin tone
DESK.objects.link(face_light)
face_light.location = DAD_HEAD + facing * 1.15 + side_axis * 0.25 + Vector((0, 0, -0.08))
face_light.rotation_euler = (DAD_HEAD - face_light.location).to_track_quat("-Z", "Y").to_euler()
hands = (bone_world("LeftHand") + bone_world("RightHand")) / 2
print(f"DAD hands at y {hands.y:.3f} z {hands.z:.3f} (keyboard at y {KEYBOARD_Y:.3f}); head {tuple(round(c, 2) for c in DAD_HEAD)}")

# ---------------------------------------------------------------- the street below and the buildings opposite

box("Road", (-60, -18, STREET_Z - 0.05), (60, -2.2, STREET_Z), M["asphalt"], STREET)
box("Footpath_Near", (-60, -5.0, STREET_Z), (60, -2.2, STREET_Z + 0.15), M["pavers"], STREET)
box("Footpath_Far", (-60, -19.5, STREET_Z), (60, -16.5, STREET_Z + 0.15), M["pavers"], STREET)
facades = ["#e8dcc6", "#d9c9a8", "#c4d3d8", "#e6b9a0", "#f0ead8", "#b8c6a0", "#d8a7a0", "#efe3b8", "#cfd8e0"]
signs = ["#c62f2f", "#1f5fae", "#f0b323", "#1d8a4e", "#e2622b", "#7a2f9a", "#0e8a8a"]
x = -58.0
i = 0
while x < 58:
    w = rng.uniform(4.5, 9.5)
    h = rng.uniform(7.0, 15.0)
    y0 = -19.6 - rng.uniform(0, 1.2)
    colour = rng.choice(facades)
    box(f"Opposite_{i}", (x, y0 - 10, STREET_Z), (x + w - 0.15, y0, STREET_Z + h),
        scanned(f"Facade_{i}", "painted_plaster_wall", colour=colour, roughness=0.9), STREET, tile=2.0)
    box(f"Opposite_{i}_Shutter", (x + 0.4, y0 + 0.01, STREET_Z), (x + w - 0.55, y0 + 0.05, STREET_Z + 2.7),
        M["plaster_dark"], STREET)
    box(f"Opposite_{i}_Sign", (x + 0.3, y0, STREET_Z + 2.9), (x + w - 0.45, y0 + 0.12, STREET_Z + 3.8),
        plain(f"Sign_{i}", rng.choice(signs), 0.4, emission="#ffffff", strength=0.05), STREET)
    for f in range(1, int((h - 3.4) // 3.1) + 1):
        z = STREET_Z + 3.4 + (f - 1) * 3.1 + 0.9
        for k in range(max(1, int(w // 2.6))):
            wx = x + 0.7 + k * 2.6
            box(f"Opposite_{i}_Win_{f}_{k}", (wx, y0 + 0.01, z), (wx + 1.4, y0 + 0.06, z + 1.3), M["dark_glass"], STREET)
    for t in range(rng.randint(0, 2)):  # black water tanks on the roof, on every Indian skyline
        tank = bpy.data.meshes.new(f"Tank_{i}_{t}")
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=0.6, radius2=0.6, depth=1.1)
        tob = mesh_object(f"Tank_{i}_{t}", bm, M["tank"], STREET, smooth=True)
        tob.location = (x + rng.uniform(1, w - 1.5), y0 - rng.uniform(2, 6), STREET_Z + h + 0.55)
    x += w
    i += 1
# Stalls' tarpaulin roofs along the far footpath (the teal sheets in the video)
for k in range(9):
    cx = -24 + k * 6 + rng.uniform(-1, 1)
    sheet = box(f"Tarp_{k}", (-1.6, -1.8, 0), (1.6, 1.8, 0.02),
                plain(f"Tarp_{k}", rng.choice(["#2f9c9a", "#2a7fb8", "#3aa58f", "#e07b2c"]), 0.75), STREET)
    sheet.location = (cx, -14.8, STREET_Z + 2.5)
    sheet.rotation_euler = (math.radians(-10), 0, 0)
# Coconut palms along the road (public/story/roadside.glb: one palm), as instances of one copy
palm_coll = bpy.data.collections.new("Palm")
for o in import_asset(os.path.join(PUBLIC, "roadside.glb"), STREET):
    STREET.objects.unlink(o)
    palm_coll.objects.link(o)
for k, (px, py) in enumerate(((-9, -17.2), (6, -17.6), (17, -17.0), (-21, -17.4))):
    inst = bpy.data.objects.new(f"Palm_{k}", None)
    inst.instance_type = "COLLECTION"
    inst.instance_collection = palm_coll
    inst.location = (px, py, STREET_Z + 0.15)
    inst.rotation_euler = (0, 0, rng.uniform(0, 6.28))
    s = rng.uniform(0.85, 1.1)
    inst.scale = (s, s, s)
    STREET.objects.link(inst)


# ---------------------------------------------------------------- our side of the street (chapter 01: the road)

# The building is Annapurna Lodge, rebuilt from a Street View picture of it (18 Dec). Left to right:
# - Ground floor: a clothes and fancy shop, Mobile World, the open steel stairs up to the first floor, an ATM, the
#   New Pragathi shoe mart, and the lodge's open entrance hall.
# - First floor: the verandah behind its ornate railing, with banners hung on it at our shop's end.
# - Above: a pink plaster front with three tall arched windows of blue glass in moulded frames. The middle one is in
#   a tower carrying the raised Telugu sign "అన్నపూర్ణ లాడ్జి A/C".
# - Roof: a railing along the parapet, the stair room's curved roof, water tanks.
# The street around it is made up: poles, two-wheelers on the footpath, a fruit cart under a blue sheet, dad's white
# Carens at the kerb, autos and a motorbike going past. The ATM's board has no bank's name or logo on it. (Its own
# random numbers, like chapter 04's, so nothing built earlier changes.)
rng4 = random.Random(404)
FOOT = STREET_Z + 0.15  # the footpath's top, and the ground-floor shops' floors
FRONT_Y0, FRONT_Y1 = -2.36, -2.2  # the ground floor's front wall
OPEN_TOP = -0.95  # top of the shop openings; the boards go on the band above
GROUND_SHOPS = [("fancy", -14.8, -12.9), ("mobileworld", -12.6, -10.2), ("atm", -7.1, -3.3), ("shoes", -3.0, 0.6)]
STAIRS = (-9.9, -7.4)
HALL = (0.9, 4.6)  # the lodge's entrance hall, under our shop
TOWER = (-7.4, -3.0)  # the middle bay, standing out from the front, between the verandah's pillars
TOWER_Y = FRONT_Y0 - 0.32
UP0, UP1 = CEIL + 0.2, 10.0  # the floors above the verandah, behind the tall windows; the roof
M["concrete"] = plain("Concrete", "#a9a59b", roughness=0.9)
M["shutter_roll"] = plain("Shutter_Roll", "#7d848a", roughness=0.5, metallic=0.6)
M["shop_tiles"] = plain("Shop_Tiles", "#c9c2b2", roughness=0.35)
M["kerb_yellow"] = plain("Kerb_Yellow", "#e6cc3c", roughness=0.6)
M["lodge_pink"] = scanned("Lodge_Pink", "painted_plaster_wall", colour="#d2aaad", roughness=0.85, normal=0.8)
M["lodge_trim"] = scanned("Lodge_Trim", "painted_plaster_wall", colour="#ead3cf", roughness=0.8, normal=0.6)
M["lodge_glass"] = plain("Lodge_Glass", "#4f86c6", roughness=0.03, metallic=0.8)
M["mullion"] = plain("Lodge_Mullion", "#8e959c", roughness=0.35, metallic=0.7)
M["stair_steel"] = plain("Stair_Steel", "#5d4a3d", roughness=0.55, metallic=0.4)
TILE_OF[M["lodge_pink"]] = TILE_OF[M["lodge_trim"]] = 2.0
# The downloaded vehicles are built lengthwise along y, fronts towards -y (found from their wheels and handlebars),
# except the green auto, whose single front wheel is at +y: a quarter turn faces each of them +x
VEHICLE_TURN = {"auto_green": -90, "auto_black": 90, "motorbike": 90, "scooter": 90}

# The ground floor's front: piers between the openings and the band above them, for the boards
x = X_START
for i, (a, b) in enumerate(sorted([(a, b) for _, a, b in GROUND_SHOPS] + [STAIRS, HALL])):
    if a > x:
        box(f"Ground_Pier_{i}", (x, FRONT_Y0, STREET_Z), (a, FRONT_Y1, -0.3), M["lodge_pink"], ARCH)
    box(f"Ground_Band_{i}", (a, FRONT_Y0, OPEN_TOP), (b, FRONT_Y1, -0.3), M["lodge_pink"], ARCH)
    x = b
box("Ground_Pier_End", (x, FRONT_Y0, STREET_Z), (X_END + 0.2, FRONT_Y1, -0.3), M["lodge_pink"], ARCH)
box("Ground_Ceiling", (X_START, FRONT_Y1, -0.3), (X_END + 0.2, 3.2, -0.02), M["ceiling"], ARCH)

for i, (name, a, b) in enumerate(GROUND_SHOPS):
    mid = (a + b) / 2
    back = -0.2 if name == "atm" else 3.0  # the ATM is a small glass-fronted room
    box(f"Shop_{name}_Floor", (a, FRONT_Y1, STREET_Z), (b, back, FOOT), M["shop_tiles"], ARCH)
    box(f"Shop_{name}_Back", (a, back, STREET_Z), (b, back + 0.2, -0.3),
        plain(f"Shop_{name}_Paint", rng4.choice(["#e9e2cf", "#cfe0e6", "#f0d9b5", "#dfe8cf"]), 0.8), ARCH)
    for side, (p, q) in enumerate(((a - 0.15, a), (b, b + 0.15))):
        box(f"Shop_{name}_Side_{side}", (p, FRONT_Y1, STREET_Z), (q, back, -0.3), M["lodge_pink"], ARCH)
    if name == "atm":
        box("ATM_Machine", (mid - 0.38, back - 0.7, FOOT), (mid + 0.38, back, FOOT + 1.75), plain("ATM_Body", "#3b4f86", 0.4), ARCH)
        box("ATM_Screen", (mid - 0.2, back - 0.72, FOOT + 1.12), (mid + 0.2, back - 0.7, FOOT + 1.38),
            plain("ATM_Screen", "#9fd0ff", 0.2, emission="#9fd0ff", strength=2.0), ARCH)
        box("ATM_Glass", (a + 0.05, FRONT_Y1 + 0.02, FOOT), (b - 0.05, FRONT_Y1 + 0.05, OPEN_TOP - 0.02),
            see_through("ATM_Glass", "#d6e6ee", 0.22), ARCH)
        for k, px in enumerate((a + 0.05, mid, b - 0.05)):
            box(f"ATM_Frame_{k}", (px - 0.03, FRONT_Y1, FOOT), (px + 0.03, FRONT_Y1 + 0.07, OPEN_TOP), M["aluminium"], ARCH)
        area_light("ATM_Light", (mid, -1.2, -0.36), (b - a - 0.4, 1.5), 220, (0.95, 0.98, 1.0))
    else:
        # shelves of stock on the back wall and a counter near the front, lit by a tube light
        for k in range(4):
            z = FOOT + 0.45 + k * 0.5
            box(f"Shop_{name}_Shelf_{k}", (a + 0.1, 2.55, z), (b - 0.1, 3.0, z + 0.03), M["white_plastic"], ARCH)
            px = a + 0.15
            while px < b - 0.3:
                w = rng4.uniform(0.12, 0.35)
                box(f"Shop_{name}_Stock_{k}_{px:.2f}", (px, 2.62, z + 0.03), (min(b - 0.15, px + w), 2.95, z + 0.03 + rng4.uniform(0.15, 0.4)),
                    plain(f"Stock_{name}_{k}_{px:.2f}", rng4.choice(["#d23a2c", "#2f5fae", "#e8b330", "#3b8a4f", "#f4f2ec", "#7a3f9a", "#e2622b"]), 0.5), ARCH)
                px += w + rng4.uniform(0.01, 0.06)
        box(f"Shop_{name}_Counter", (a + 0.3, -0.4, FOOT), (b - 0.9, 0.15, FOOT + 0.95), M["wood"], ARCH)
        area_light(f"Shop_{name}_Light", (mid, 0.6, -0.36), (b - a - 0.6, 2.5), 160, (1.0, 0.95, 0.88) if i % 2 else (0.92, 0.96, 1.0))
    if name == "fancy":  # clothes hung across the front on a rod, as in the picture
        box("Fancy_Rod", (a + 0.15, FRONT_Y1 + 0.3, -1.32), (b - 0.15, FRONT_Y1 + 0.33, -1.29), M["steel"], ARCH)
        px = a + 0.2
        while px < b - 0.35:
            box(f"Fancy_Cloth_{px:.2f}", (px, FRONT_Y1 + 0.2, rng4.uniform(-2.7, -2.3)), (px + 0.13, FRONT_Y1 + 0.5, -1.33),
                plain(f"Cloth_{px:.2f}", rng4.choice(["#c2185b", "#2e7d32", "#f9a825", "#1565c0", "#ad1457", "#6a1b9a", "#e65100"]), 0.9), ARCH)
            px += 0.17
    # the rolled-up shutter in its box above the opening, and the shop's board on the band
    box(f"Shop_{name}_Shutter_Roll", (a, FRONT_Y0 - 0.14, OPEN_TOP - 0.02), (b, FRONT_Y0, OPEN_TOP + 0.22), M["shutter_roll"], ARCH)
    w = b - a - 0.1
    box(f"Shop_{name}_Board_Back", (a + 0.03, FRONT_Y0 - 0.2, OPEN_TOP + 0.24), (b - 0.03, FRONT_Y0 - 0.14, -0.31), M["black"], ARCH)
    picture(f"Shop_{name}_Board", picture_material(f"Shop_{name}_Board", f"shop_{name}.png", 0.45),
            (mid, FRONT_Y0 - 0.202, (OPEN_TOP + 0.24 - 0.31) / 2), (1, 0, 0), (0, 0, 1), w - 0.04, min(0.6, (w - 0.04) / 5), ARCH)

# The stairs: an open steel stair, painted brown, from the footpath up into the building to the first floor, with
# handrails on both sides
sa, sb = STAIRS
RISE, TREAD, STEPS = 0.19, 0.24, 18
stair_y = FRONT_Y0 - 1.1  # its first step stands out on the footpath
for k in range(STEPS):
    y0, z = stair_y + k * TREAD, FOOT + (k + 1) * RISE
    box(f"Stair_Tread_{k}", (sa + 0.12, y0, z - 0.04), (sb - 0.12, y0 + TREAD + 0.03, z), M["stair_steel"], ARCH)
stair_end = (stair_y + STEPS * TREAD, FOOT + STEPS * RISE)
rails, posts = [], []
for sx in (sa + 0.1, sb - 0.1):
    rails.append([(sx, stair_y, FOOT), (sx, stair_end[0], stair_end[1])])  # the stringers
    rails.append([(sx, stair_y, FOOT + 0.95), (sx, stair_end[0], stair_end[1] + 0.95)])  # the handrails
    for k in range(0, STEPS, 2):
        y0, z = stair_y + (k + 0.5) * TREAD, FOOT + (k + 1) * RISE
        posts.append([(sx, y0, z), (sx, y0, z + 0.95 - 0.5 * RISE)])
curve_mesh("Stair_Stringers", rails[0::2], 0.05, M["stair_steel"], ARCH)
curve_mesh("Stair_Handrails", rails[1::2] + posts, 0.018, M["stair_steel"], ARCH)
for side, (p, q) in enumerate(((sa - 0.15, sa), (sb, sb + 0.15))):
    box(f"Stair_Wall_{side}", (p, FRONT_Y1, STREET_Z), (q, 3.2, -0.3), M["lodge_pink"], ARCH)
area_light("Stairs_Light", ((sa + sb) / 2, 0.5, -0.4), (0.8, 1.5), 25, (1.0, 0.92, 0.8))

# The lodge's entrance hall, open to the street: a pillar, the reception desk at the back, a dim light
ha, hb = HALL
box("Hall_Floor", (ha, FRONT_Y1, STREET_Z), (hb, 3.0, FOOT), M["shop_tiles"], ARCH)
box("Hall_Back", (ha, 3.0, STREET_Z), (hb, 3.2, -0.3), plain("Hall_Paint", "#cdb8a8", 0.85), ARCH)
box("Hall_Side", (ha - 0.15, FRONT_Y1, STREET_Z), (ha, 3.0, -0.3), M["lodge_pink"], ARCH)
box("Hall_Pillar", (2.6, 0.6, FOOT), (2.9, 0.9, -0.3), M["lodge_pink"], ARCH)
box("Hall_Desk", (3.1, 2.0, FOOT), (4.4, 2.55, FOOT + 1.0), M["wood"], ARCH)
area_light("Hall_Light", ((ha + hb) / 2, 1.4, -0.36), (2.5, 1.5), 60, (1.0, 0.9, 0.75))

# The verandah's front in the lodge's pink, seen from the road (its inside stays as the video showed it)
for i, px in enumerate(PILLARS):
    box(f"Pillar_{i}_Front", (px - 0.175, RAIL_Y - 0.175, 0), (px + 0.175, RAIL_Y, CEIL - 0.3), M["lodge_pink"], ARCH)
box("Beam_Front", (X_START, RAIL_Y - 0.195, CEIL - 0.3), (X_END, RAIL_Y, CEIL), M["lodge_pink"], ARCH)
box("Low_Wall_Front", (X_START, RAIL_Y - 0.095, 0), (X_END, RAIL_Y, WALL_TOP - 0.04), M["lodge_pink"], ARCH)

# Flex banners tied to the railing at our end, as at the real building: the shop's name over the shop, and the
# services next to it
for name, file, x0, x1, z0, z1 in (("Banner_Annapurna", "rail_name.png", 0.55, 4.05, 0.08, 0.98),
                                   ("Banner_Services", "rail_services.png", -2.95, -0.35, 0.12, 0.92)):
    picture(name, picture_material(name, file, 0.6), ((x0 + x1) / 2, RAIL_Y - 0.135, (z0 + z1) / 2), (1, 0, 0), (0, 0, 1),
            x1 - x0, z1 - z0, ARCH)

# The floors above: the pink front, a ledge, pilasters at the corners, and the tower in the middle with the sign
box("Upper_Floors", (X_START, FRONT_Y0, UP0), (X_END + 0.2, 5.2, UP1), M["lodge_pink"], ARCH)
box("Floor_Ledge", (X_START, FRONT_Y0 - 0.1, UP0 - 0.06), (X_END + 0.2, FRONT_Y0, UP0 + 0.12), M["lodge_trim"], ARCH)
for side, (p, q) in enumerate(((X_START, X_START + 0.35), (X_END - 0.15, X_END + 0.2))):
    box(f"Corner_Pilaster_{side}", (p, FRONT_Y0 - 0.1, UP0), (q, FRONT_Y0, UP1), M["lodge_trim"], ARCH)
box("Tower", (TOWER[0], TOWER_Y, CEIL - 0.3), (TOWER[1], FRONT_Y0, UP1 + 0.9), M["lodge_pink"], ARCH)
box("Tower_Cornice", (TOWER[0] - 0.12, TOWER_Y - 0.12, UP1 + 0.9), (TOWER[1] + 0.12, FRONT_Y0, UP1 + 1.06), M["lodge_trim"], ARCH)
tower_x = (TOWER[0] + TOWER[1]) / 2
box("Lodge_Sign_Frame", (tower_x - 2.05, TOWER_Y - 0.06, 3.22), (tower_x + 2.05, TOWER_Y, 4.58), M["lodge_trim"], ARCH)
picture("Lodge_Sign", picture_material("Lodge_Sign", "lodge_sign.png", 0.6), (tower_x, TOWER_Y - 0.072, 3.9),
        (1, 0, 0), (0, 0, 1), 3.95, 1.25, ARCH)


def arched_window(name, cx, w, z0, z1, face_y):
    """A tall window of blue glass, square below and round on top (springing at z1), with its grid of bars, an
    arched moulding over it, pilasters down its sides and a sill."""
    r = w / 2
    bm = bmesh.new()
    outline = [(cx - r, z0), (cx + r, z0)] + [(cx + r * math.cos(a), z1 + r * math.sin(a)) for a in np.linspace(0, math.pi, 25)]
    bm.faces.new([bm.verts.new((px, face_y - 0.02, pz)) for px, pz in outline])
    mesh_object(f"{name}_Glass", bm, M["lodge_glass"], ARCH)
    bars = []
    for k in range(6):  # upright bars, the outer two along its edges
        bx = cx - r + k * w / 5
        top = z1 + math.sqrt(max(0.0, r * r - (bx - cx) ** 2))
        bars.append(((bx - 0.03, z0), (bx + 0.03, top)))
    z = z0
    while z < z1 + r - 0.15:  # cross bars, shorter as the arch narrows
        half = r if z <= z1 else math.sqrt(r * r - (z - z1) ** 2)
        bars.append(((cx - half, z - 0.03), (cx + half, z + 0.03)))
        z += 0.62
    for k, ((x0, zb0), (x1, zb1)) in enumerate(bars):
        box(f"{name}_Bar_{k}", (x0, face_y - 0.05, zb0), (x1, face_y - 0.02, zb1), M["mullion"], ARCH)
    arc = [(cx + (r + 0.14) * math.cos(a), face_y - 0.08, z1 + (r + 0.14) * math.sin(a)) for a in np.linspace(0, math.pi, 33)]
    curve_mesh(f"{name}_Arch", [arc], 0.08, M["lodge_trim"], ARCH)
    for side, px in enumerate((cx - r - 0.36, cx + r + 0.06)):
        box(f"{name}_Pilaster_{side}", (px, face_y - 0.14, z0 - 0.25), (px + 0.3, face_y, z1), M["lodge_trim"], ARCH)
    box(f"{name}_Sill", (cx - r - 0.45, face_y - 0.2, z0 - 0.4), (cx + r + 0.45, face_y, z0 - 0.25), M["lodge_trim"], ARCH)


SILL, SPRING = 4.5, 8.2  # the middle window starts higher, above the sign
for name, cx, w, face, lift in (("Left", -11.2, 2.6, FRONT_Y0, 0), ("Middle", tower_x, 2.4, TOWER_Y, 0.5), ("Right", 0.9, 2.6, FRONT_Y0, 0)):
    arched_window(f"Lodge_Window_{name}", cx, w, SILL + lift, SPRING + lift, face)

# The roof: a cornice and a railing along the parapet, the stair room with its low curved roof, water tanks
box("Roof_Cornice", (X_START, FRONT_Y0 - 0.16, UP1 - 0.18), (X_END + 0.2, FRONT_Y0, UP1), M["lodge_trim"], ARCH)
box("Roof_Parapet", (X_START, FRONT_Y0 - 0.06, UP1), (X_END + 0.2, FRONT_Y0 + 0.16, UP1 + 0.3), M["lodge_trim"], ARCH)
for k, px in enumerate(np.arange(X_START + 0.15, X_END + 0.1, 0.32)):
    if not TOWER[0] - 0.1 < px < TOWER[1] + 0.1:
        box(f"Roof_Baluster_{k}", (px - 0.035, FRONT_Y0 - 0.02, UP1 + 0.3), (px + 0.035, FRONT_Y0 + 0.05, UP1 + 0.85), M["lodge_trim"], ARCH)
box("Roof_Rail", (X_START, FRONT_Y0 - 0.04, UP1 + 0.85), (X_END + 0.2, FRONT_Y0 + 0.08, UP1 + 0.93), M["lodge_trim"], ARCH)
box("Stair_Room", (X_START + 0.5, 0.2, UP1), (X_START + 4.7, 3.6, UP1 + 2.3), M["lodge_pink"], ARCH)
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=2.1, radius2=2.1, depth=3.6)
stair_roof = mesh_object("Stair_Room_Roof", bm, M["lodge_trim"], ARCH, smooth=True)
stair_roof.location = (X_START + 2.6, 1.9, UP1 + 2.3)
stair_roof.rotation_euler = (math.radians(90), 0, 0)  # lying front to back...
stair_roof.scale = (1.0, 0.25, 1.0)  # ...and squashed into a low curve
box("Stair_Room_Door", (X_START + 3.4, 0.17, UP1), (X_START + 4.3, 0.2, UP1 + 2.0), M["black"], ARCH)
for k, (tx, ty) in enumerate(((-2.5, 2.5), (2.6, 1.0))):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=0.62, radius2=0.62, depth=1.15)
    mesh_object(f"Roof_Tank_{k}", bm, M["tank"], ARCH, smooth=True).location = (tx, ty, UP1 + 0.6)

# A fruit cart on the footpath under a blue sheet (bananas and jackfruit), as in front of the real building
cx, cy = -11.3, -4.3
box("Cart_Bed", (cx - 0.9, cy - 0.42, FOOT + 0.68), (cx + 0.9, cy + 0.42, FOOT + 0.78), plain("Cart_Blue", "#2f6fb5", 0.6), STREET)
for side in (-1, 1):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=0.33, radius2=0.33, depth=0.05)
    wheel = mesh_object(f"Cart_Wheel_{side}", bm, M["tank"], STREET)
    wheel.location = (cx, cy + side * 0.47, FOOT + 0.33)
    wheel.rotation_euler = (math.radians(90), 0, 0)
    for px in (cx - 0.85, cx + 0.85):
        box(f"Cart_Pole_{side}_{px:.1f}", (px - 0.02, cy + side * 0.4 - 0.02, FOOT + 0.78), (px + 0.02, cy + side * 0.4 + 0.02, FOOT + 2.05),
            M["steel"], STREET)
sheet = box("Cart_Sheet", (-1.1, -0.7, 0), (1.1, 0.7, 0.02), plain("Cart_Sheet", "#2a7fd0", 0.7), STREET)
sheet.location = (cx, cy, FOOT + 2.05)
sheet.rotation_euler = (math.radians(-6), 0, 0)
bananas, jackfruit = plain("Bananas", "#e8c43a", 0.6), plain("Jackfruit", "#7f9a3a", 0.8)
for k in range(14):
    bx, by = cx + rng4.uniform(-0.8, 0.75), cy + rng4.uniform(-0.38, 0.3)
    box(f"Cart_Bananas_{k}", (bx, by, FOOT + 0.78), (bx + 0.12, by + 0.07, FOOT + 0.82 + rng4.uniform(0.02, 0.08)),
        bananas, STREET)
for k in range(5):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=0.16)
    fruit = mesh_object(f"Cart_Jackfruit_{k}", bm, jackfruit, STREET, smooth=True)
    fruit.location = (cx - 0.6 + k * 0.3, cy + 0.2, FOOT + 0.92)
    fruit.scale = (1.0, 0.8, 1.25)

# The buildings either side, and taller ones further back, so the skyline isn't empty
for name, x0, x1, top, colour in (("Left", -40.0, X_START, 8.4, "#cdd9df"), ("Right", X_END + 0.2, 16.0, 7.6, "#efe0b0")):
    box(f"Neighbour_{name}", (x0, FRONT_Y0 + 0.06, STREET_Z), (x1, 9.0, top),
        scanned(f"Neighbour_{name}", "painted_plaster_wall", colour=colour, roughness=0.9), ARCH, tile=2.0)
    for wx in np.arange(x0 + 1.5, x1 - 1.0, 3.0):
        for z in (0.6, 4.2):
            box(f"Neighbour_{name}_Win_{wx:.1f}_{z}", (wx - 0.6, FRONT_Y0, z), (wx + 0.6, FRONT_Y0 + 0.07, z + 1.25), M["dark_glass"], ARCH)
        box(f"Neighbour_{name}_Shutter_{wx:.1f}", (wx - 1.1, FRONT_Y0, STREET_Z), (wx + 1.1, FRONT_Y0 + 0.07, STREET_Z + 2.6),
            M["shutter_roll"], ARCH)
# ...and the rest of the street on our side, both ways
x = 16.0
while x < 70:
    w, h = rng4.uniform(5, 10), rng4.uniform(7, 13)
    box(f"Street_Row_R_{x:.0f}", (x, FRONT_Y0 + rng4.uniform(0, 0.6), STREET_Z), (x + w - 0.1, 12, STREET_Z + h),
        scanned(f"Street_Row_R_{x:.0f}", "painted_plaster_wall", colour=rng4.choice(facades), roughness=0.9), ARCH, tile=2.0)
    x += w
x = -70.0
while x < -40:
    w, h = rng4.uniform(5, 10), rng4.uniform(7, 13)
    box(f"Street_Row_L_{x:.0f}", (x, FRONT_Y0 + rng4.uniform(0, 0.6), STREET_Z), (min(-40, x + w - 0.1), 12, STREET_Z + h),
        scanned(f"Street_Row_L_{x:.0f}", "painted_plaster_wall", colour=rng4.choice(facades), roughness=0.9), ARCH, tile=2.0)
    x += w
for k in range(10):
    bx = -30 + k * 6.5 + rng4.uniform(-1, 1)
    box(f"Skyline_{k}", (bx, 14 + rng4.uniform(0, 8), STREET_Z), (bx + rng4.uniform(4, 7), 30, STREET_Z + rng4.uniform(12, 22)),
        scanned(f"Skyline_{k}", "painted_plaster_wall", colour=rng4.choice(facades), roughness=0.9), STREET, tile=2.0)

# The kerb, painted black and yellow, and a dashed line down the middle of the road
for k in range(160):
    kx = -40 + k * 0.5
    box(f"Kerb_{k}", (kx, -5.06, STREET_Z), (kx + 0.5, -4.94, FOOT + 0.01), M["tank"] if k % 2 else M["kerb_yellow"], STREET)
for k in range(20):
    box(f"Road_Line_{k}", (-40 + k * 4.0, -10.8, STREET_Z), (-40 + k * 4.0 + 2.0, -10.65, STREET_Z + 0.004), M["paper"], STREET)


def pole(name, at, height=9.0):
    """A concrete electric pole with its cross-arm."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=0.15, radius2=0.08, depth=height)
    for v in bm.verts:
        v.co.z += height / 2
    ob = mesh_object(name, bm, M["concrete"], STREET)
    ob.location = at
    box(f"{name}_Arm", (at[0] - 0.05, at[1] - 0.7, at[2] + height - 0.5), (at[0] + 0.05, at[1] + 0.7, at[2] + height - 0.4), M["concrete"], STREET)
    return (at[0], at[1], at[2] + height - 0.4)


tops = [pole("Pole_0", (-9.8, -4.7, FOOT)), pole("Pole_1", (13.5, -4.7, FOOT))]
lines = []
for dy in (-0.6, -0.2, 0.2, 0.6):
    a = (tops[0][0], tops[0][1] + dy, tops[0][2])
    b = (tops[1][0], tops[1][1] + dy, tops[1][2])
    lines += [cable(a, b, 0.6, 40), cable((-40, a[1], a[2]), a, 0.7, 40)]
lines += [cable((tops[0][0], tops[0][1] + 0.6, tops[0][2]), (-8.3, -2.3, 2.85), 0.35, 30),
          cable((tops[0][0], tops[0][1] + 0.2, tops[0][2]), (-8.1, -2.3, 2.95), 0.4, 30)]
curve_mesh("Street_Wires", lines, 0.006, M["cable"], STREET)


def fleet(name, kind, file, size, measure="longest", turn=0.0):
    """One copy of a vehicle in its own collection (left out of the render), standing at the origin facing +x;
    the street gets instances of it."""
    coll = bpy.data.collections.new(name)
    scene.collection.children.link(coll)
    place(name, kind, file, coll, (0, 0, 0), size, measure, turn)
    bpy.context.view_layer.layer_collection.children[coll.name].exclude = True
    return coll


def put(coll, name, at, heading=0.0):
    inst = bpy.data.objects.new(name, None)
    inst.instance_type = "COLLECTION"
    inst.instance_collection = coll
    inst.location = at
    inst.rotation_euler = (0, 0, math.radians(heading))
    STREET.objects.link(inst)
    return inst


def drive(inst, start, end):
    """Moves an instance steadily from `start` to `end` over the longest shot."""
    inst.location = start
    inst.keyframe_insert("location", frame=1)
    inst.location = end
    inst.keyframe_insert("location", frame=145)
    linear(inst)


AUTO_GREEN = fleet("Fleet_Auto_Green", "sf", "auto_green", 2.65, turn=VEHICLE_TURN["auto_green"])
AUTO_BLACK = fleet("Fleet_Auto_Black", "sf", "auto_black", 2.65, turn=VEHICLE_TURN["auto_black"])
BIKE = fleet("Fleet_Motorbike", "sf", "motorbike", 2.0, turn=VEHICLE_TURN["motorbike"])
SCOOTER = fleet("Fleet_Scooter", "sf", "scooter", 1.8, turn=VEHICLE_TURN["scooter"])

# Dad's white Carens parked at the kerb below the shop. A full copy, not an instance: chapter 05 drives it, so its
# wheels, steering wheel and gear stick move (public/story/car.glb faces +x with its middle on the ground at its
# origin; its parts are named by prepare_car.py, its measurements are in car.json)
CAR_INFO = json.load(open(os.path.join(PUBLIC, "car.json"), encoding="utf-8"))
DRIVE_INFO = json.load(open(os.path.join(PUBLIC, "drive.json"), encoding="utf-8"))
CAR_PARK = Vector((-1.35, -6.3, STREET_Z))
car_objs = import_asset(os.path.join(PUBLIC, "car.glb"), STREET)
car_part = {re.sub(r"\.\d+$", "", o.name): o for o in car_objs}
car = car_part["Carens"]
car.location = CAR_PARK
car.rotation_mode = "XYZ"
wheels = [car_part[f"Spin_{w}"] for w in ("FL", "FR", "RL", "RR")]
steering, gear = car_part["Steering"], car_part["Gear"]
for ob in wheels + [gear]:
    ob.rotation_mode = "XYZ"
steering.rotation_mode = "AXIS_ANGLE"
ax, ay, az = CAR_INFO["steering"]["axis"]  # the page's axes (y up) to Blender's (z up)
STEER_AXIS = Vector((ax, -az, ay)).normalized()

# Dad at the wheel: a second copy of him playing Sit_Driving (prepare_dad.py posed it with the car's middle at his
# origin, facing its front), without his headphones. Only the drive shots show him; the others have him upstairs.
driver_objs = import_asset(os.path.join(PUBLIC, "dad.glb"), STREET)
humanize(driver_objs)
for o in [o for o in driver_objs if o.name.startswith("Icosphere")]:
    driver_objs.remove(o)
    bpy.data.objects.remove(o, do_unlink=True)
driver = bpy.data.objects.new("Driver_Place", None)
STREET.objects.link(driver)
driver.parent = car
driver.rotation_euler = (0, 0, math.radians(90))  # he faces -y; the car faces +x
for o in driver_objs:
    if o.parent is None:
        o.parent = driver


def in_headphones(o):
    """The headphones are a tree of parts under one empty, "Headphones" (prepare_dad.py)."""
    while o is not None:
        if o.name.startswith("Headphones"):
            return True
        o = o.parent
    return False


for o in driver_objs:
    if in_headphones(o):
        o.hide_viewport = o.hide_render = True
driver_arm = next(o for o in driver_objs if o.type == "ARMATURE")
driving = next(a for a in bpy.data.actions if "Sit_Driving" in a.name)
DRIVE_LOOP = driving.frame_range[1] - driving.frame_range[0]  # his 6-second loop, in frames
ad = driver_arm.animation_data or driver_arm.animation_data_create()
for t in list(ad.nla_tracks):
    ad.nla_tracks.remove(t)
ad.action = None
drive_track = ad.nla_tracks.new()
drive_track.strips.new("Driving", 1, driving).repeat = 4
# ...and the model's own standing loop (breathing, shifting his weight), for the finale: back from the drive, he
# stands on the footpath by the car. One track plays at a time (the other is muted).
standing = next(a for a in bpy.data.actions if "Stand_Idle" in a.name)
stand_track = ad.nla_tracks.new()
stand_track.strips.new("Standing", 1, standing).repeat = math.ceil(250 / max(1.0, standing.frame_range[1] - standing.frame_range[0]))
DAD_STANDS = Vector((0.35, -4.5, FOOT))  # on the footpath by the Carens' bonnet, between two parked bikes, facing the road


def place_driver(mode=None):
    """Dad from the car: "driving" at the wheel, "standing" on the footpath beside it, or None: not in the shot."""
    if mode == "standing":
        driver.parent = None
        driver.location, driver.rotation_euler = DAD_STANDS, (0, 0, 0)  # he faces -y: the road and the camera
    else:
        driver.parent = car
        driver.location, driver.rotation_euler = (0, 0, 0), (0, 0, math.radians(90))
    drive_track.mute = mode == "standing"
    stand_track.mute = mode != "standing"
    for o in driver_objs:
        if not in_headphones(o):
            o.hide_render = mode is None


place_driver(None)

# Two-wheelers parked nose-in on the footpath, in front of the shops
for k, x in enumerate((-13.6, -12.8, -6.7, -5.8, -2.6, -1.0, 1.6, 2.4)):
    put(rng4.choice((BIKE, SCOOTER)), f"Parked_{k}", (x, -3.7, FOOT), 90 + rng4.uniform(-14, 14))
# Traffic, keeping left: the near lane goes +x, the far lane -x
drive(put(AUTO_GREEN, "Auto_Going_Right", (0, 0, 0), 0), (-24, -8.4, STREET_Z), (-2, -8.4, STREET_Z))
drive(put(AUTO_BLACK, "Auto_Going_Left", (0, 0, 0), 180), (2, -11.9, STREET_Z), (-22, -11.9, STREET_Z))
drive(put(BIKE, "Bike_Going_Right", (0, 0, 0), 0), (-8, -9.7, STREET_Z), (18, -9.7, STREET_Z))

# ---------------------------------------------------------------- further down the road (chapter 05: the drive)

# Dad drives off along the near lane (+x), past where the other shots look, so the street carries on: road, kerb
# and footpaths, buildings with shutters and boards both sides, poles and wires, palms, autos parked at the kerb,
# oncoming traffic, and a building across a T-junction at the end, so the view down the road ends in town and not
# in sky. (Its own random numbers, so nothing built earlier changes.)
rng5 = random.Random(505)
ROAD_END = 232.0
box("Road_On", (60, -18, STREET_Z - 0.05), (ROAD_END, -2.2, STREET_Z), M["asphalt"], STREET)
box("Footpath_Near_On", (60, -5.0, STREET_Z), (ROAD_END, -2.2, FOOT), M["pavers"], STREET)
box("Footpath_Far_On", (60, -19.5, STREET_Z), (ROAD_END, -16.5, FOOT), M["pavers"], STREET)
for k in range(int(ROAD_END - 40)):
    box(f"Kerb_On_{k}", (40 + k, -5.06, STREET_Z), (41 + k, -4.94, FOOT + 0.01), M["tank"] if k % 2 else M["kerb_yellow"], STREET)
for k in range(int((ROAD_END - 40) // 4)):
    box(f"Road_Line_On_{k}", (40 + k * 4.0, -10.8, STREET_Z), (42 + k * 4.0, -10.65, STREET_Z + 0.004), M["paper"], STREET)
walls = [scanned(f"Facade_On_{k}", "painted_plaster_wall", colour=c, roughness=0.9) for k, c in enumerate(facades)]
boards = [plain(f"Board_On_{k}", c, 0.4, emission="#ffffff", strength=0.05) for k, c in enumerate(signs)]


def on_face(name, x0, x1, face_y, toward, out, z0, z1, mat):
    """A box on a building's face at `face_y`, standing `out` metres proud of it `toward` the road (-1 or +1)."""
    ya, yb = sorted((face_y, face_y + toward * out))  # box() wants its corners low to high
    return box(name, (x0, ya, z0), (x1, yb, z1), mat, STREET)


def shopfront(name, x0, x1, face_y, toward):
    """A ground-floor shop on a building's face: its shutter down, or rolled up onto a lit inside, and its
    coloured board above."""
    a, b = x0 + 0.35, x1 - 0.35
    if rng5.random() < 0.5:
        on_face(f"{name}_Shutter", a, b, face_y, toward, 0.05, STREET_Z, STREET_Z + 2.7, M["shutter_roll"])
    else:
        on_face(f"{name}_Inside", a, b, face_y, toward, 0.01, STREET_Z, STREET_Z + 2.7,
                plain(f"{name}_Inside", rng5.choice(["#e9e2cf", "#cfe0e6", "#f0d9b5"]), 0.7, emission="#fff4e0", strength=0.6))
    on_face(f"{name}_Board", a - 0.1, b + 0.1, face_y, toward, 0.12, STREET_Z + 2.85, STREET_Z + 3.7, rng5.choice(boards))


def windows(name, x0, x1, face_y, toward, top):
    for f, z in enumerate(np.arange(STREET_Z + 4.3, STREET_Z + top - 1.6, 3.1)):
        for k, wx in enumerate(np.arange(x0 + 0.8, x1 - 1.6, 2.6)):
            on_face(f"{name}_Win_{f}_{k}", wx, wx + 1.4, face_y, toward, 0.05, z, z + 1.3, M["dark_glass"])


x, i = 58.0, 0
while x < ROAD_END + 6:  # across the road
    w, h = rng5.uniform(4.5, 9.5), rng5.uniform(7.0, 15.0)
    y0 = -19.6 - rng5.uniform(0, 1.2)
    box(f"Opposite_On_{i}", (x, y0 - 10, STREET_Z), (x + w - 0.15, y0, STREET_Z + h), rng5.choice(walls), STREET, tile=2.0)
    shopfront(f"Opposite_On_{i}", x, x + w - 0.15, y0, 1)
    windows(f"Opposite_On_{i}", x, x + w - 0.15, y0, 1, h)
    x += w
    i += 1
x, i = 70.0, 0
while x < ROAD_END + 6:  # our side, carrying on from the rows built for the road chapter
    w, h = rng5.uniform(5, 10), rng5.uniform(7, 13)
    y0 = FRONT_Y0 + rng5.uniform(0, 0.6)
    box(f"Street_Row_On_{i}", (x, y0, STREET_Z), (x + w - 0.1, 12, STREET_Z + h), rng5.choice(walls), ARCH, tile=2.0)
    shopfront(f"Street_Row_On_{i}", x, x + w - 0.1, y0, -1)
    windows(f"Street_Row_On_{i}", x, x + w - 0.1, y0, -1, h)
    x += w
    i += 1
for ob in [o for o in bpy.data.objects if o.name.startswith("Street_Row_R_")]:  # the road chapter's plain rows
    lo, hi = world_bounds([ob])
    shopfront(ob.name, lo.x, hi.x, lo.y, -1)
    windows(ob.name, lo.x, hi.x, lo.y, -1, hi.z - STREET_Z)
# The T-junction at the end: a big block across the road's end, with its shops and a cross street in front of it
box("Junction_Road", (ROAD_END, -40, STREET_Z - 0.05), (ROAD_END + 9, 40, STREET_Z), M["asphalt"], STREET)
box("Junction_Block", (ROAD_END + 9, -40, STREET_Z), (ROAD_END + 21, 40, STREET_Z + 16), walls[3], STREET, tile=2.0)
for k, jy in enumerate(np.arange(-24, 20, 6.5)):
    box(f"Junction_Shutter_{k}", (ROAD_END + 8.95, jy, STREET_Z), (ROAD_END + 9, jy + 5.6, STREET_Z + 2.7), M["shutter_roll"], STREET)
    box(f"Junction_Board_{k}", (ROAD_END + 8.88, jy, STREET_Z + 2.85), (ROAD_END + 9, jy + 5.6, STREET_Z + 3.7), boards[k % len(boards)], STREET)
    for z in (STREET_Z + 5.0, STREET_Z + 8.4, STREET_Z + 11.8):
        box(f"Junction_Win_{k}_{z:.0f}", (ROAD_END + 8.95, jy + 1.0, z), (ROAD_END + 9, jy + 4.6, z + 1.4), M["dark_glass"], STREET)
# Poles every 30 m on our footpath with wires between them, palms on the far footpath
tops = [pole(f"Pole_On_{k}", (px, -4.7, FOOT)) for k, px in enumerate(np.arange(43.5, ROAD_END - 5, 30.0))]
lines = [cable((tops[0][0] - 30, tops[0][1] + dy, tops[0][2]), (tops[0][0], tops[0][1] + dy, tops[0][2]), 0.6, 40)
         for dy in (-0.6, -0.2, 0.2, 0.6)]
for a, b in zip(tops, tops[1:]):
    lines += [cable((a[0], a[1] + dy, a[2]), (b[0], b[1] + dy, b[2]), 0.6, 40) for dy in (-0.6, -0.2, 0.2, 0.6)]
curve_mesh("Street_Wires_On", lines, 0.006, M["cable"], STREET)
for k, px in enumerate(np.arange(36.0, ROAD_END - 10, 22.0)):
    inst = bpy.data.objects.new(f"Palm_On_{k}", None)
    inst.instance_type = "COLLECTION"
    inst.instance_collection = palm_coll
    inst.location = (px + rng5.uniform(-3, 3), -17.2 - rng5.uniform(0, 0.6), FOOT)
    inst.rotation_euler = (0, 0, rng5.uniform(0, 6.28))
    s = rng5.uniform(0.85, 1.1)
    inst.scale = (s, s, s)
    STREET.objects.link(inst)
# Autos waiting at the kerb (out of the Carens' lane), two-wheelers nose-in on the footpath
for k, px in enumerate((52.0, 61.0, 97.0, 141.0, 176.0)):
    put(rng5.choice((AUTO_GREEN, AUTO_BLACK)), f"Parked_Auto_{k}", (px, -5.75, STREET_Z), rng5.uniform(-4, 4))
for k, px in enumerate(rng5.uniform(30, ROAD_END - 10) for _ in range(22)):
    put(rng5.choice((BIKE, SCOOTER)), f"Parked_On_{k}", (px, -3.7, FOOT), 90 + rng5.uniform(-14, 14))


def oncoming(coll, name, lane_y, x_at_1, metres_per_second):
    """Traffic coming the other way in the far lane: at `x_at_1` on frame 1, steady after that (keys at 1 and 241)."""
    inst = put(coll, name, (x_at_1, lane_y, STREET_Z), 180)
    inst.keyframe_insert("location", frame=1)
    inst.location.x -= metres_per_second * 240 / FPS
    inst.keyframe_insert("location", frame=241)
    linear(inst)


oncoming(AUTO_BLACK, "Oncoming_Auto_0", -12.2, 125.0, 9.0)
oncoming(BIKE, "Oncoming_Bike_0", -13.4, 104.0, 12.0)
oncoming(AUTO_GREEN, "Oncoming_Auto_1", -12.4, 190.0, 8.0)
oncoming(SCOOTER, "Oncoming_Scooter_0", -13.2, 160.0, 10.0)

# ---------------------------------------------------------------- light: a hazy Indian morning

world = bpy.data.worlds.new("Sky")
scene.world = world
if hasattr(world, "use_nodes"):
    try:
        world.use_nodes = True
    except (AttributeError, TypeError):
        pass
wn, wl = world.node_tree.nodes, world.node_tree.links
wn.clear()
coord = wn.new("ShaderNodeTexCoord")
sep = wn.new("ShaderNodeSeparateXYZ")
ramp = wn.new("ShaderNodeValToRGB")
fit = wn.new("ShaderNodeMapRange")
fit.inputs["From Min"].default_value = -1.0
bg = wn.new("ShaderNodeBackground")
bg.inputs["Strength"].default_value = 0.6
out = wn.new("ShaderNodeOutputWorld")
wl.new(coord.outputs["Generated"], sep.inputs["Vector"])
wl.new(sep.outputs["Z"], fit.inputs["Value"])
wl.new(fit.outputs["Result"], ramp.inputs["Fac"])
els = ramp.color_ramp.elements
els[0].position, els[0].color = 0.0, lin("#7b7365")  # the ground's bounce
els[1].position, els[1].color = 1.0, lin("#8fb3da")  # clear blue overhead
for pos, colour in ((0.49, "#b8b1a2"), (0.5, "#eef0ee"), (0.62, "#c8d8e8")):  # the pale, hazy horizon
    e = els.new(pos)
    e.color = lin(colour)
wl.new(ramp.outputs["Color"], bg.inputs["Color"])
wl.new(bg.outputs["Background"], out.inputs["Surface"])

SUN_ELEVATION, SUN_AZIMUTH = 35, 30  # degrees: from over the road, a little from the far end of the verandah
el, az = math.radians(SUN_ELEVATION), math.radians(SUN_AZIMUTH)
to_sun = Vector((-math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
sun = bpy.data.lights.new("Sun", "SUN")
sun.energy = 7.0
sun.angle = math.radians(0.6)
sun.color = (1.0, 0.93, 0.84)
sun_ob = bpy.data.objects.new("Sun", sun)
sun_ob.rotation_euler = (-to_sun).to_track_quat("-Z", "Y").to_euler()
LIGHTS.objects.link(sun_ob)


area_light("Tube_Light_Glow", (1.4, 1.6, CEIL - 0.1), (1.4, 0.35), 58, (1.0, 0.96, 0.91))
area_light("Room_Fill", (2.4, 3.6, CEIL - 0.05), (2.0, 1.5), 115, (1.0, 0.95, 0.9))
area_light("Tube_Light_Back_Glow", (2.8, 4.1, CEIL - 0.1), (1.1, 0.12), 90, (0.94, 0.97, 1.0))
area_light("Verandah_Fill", (0.0, -1.1, CEIL - 0.05), (12.0, 1.6), 70, (1.0, 0.96, 0.9))  # light off the sunlit floor
# The lamp along the top of our street board, lit only in the evening (the finale)
board_light = area_light("Board_Light", ((X_END - 0.9) / 2, FRONT_Y0 - 0.8, 4.45), (5.2, 0.15), 0, (1.0, 0.9, 0.75))
board_light.rotation_euler = (math.radians(35), 0, 0)  # tipped to shine back down the board's face

# Evening, for the finale: the sun low and orange down the road (raking along the building fronts), a dusk sky,
# the board lit. Every other shot is the morning above.
MORNING_SKY = [(e, tuple(e.color)) for e in els]
EVENING_SKY = {0.0: "#3a312b", 0.49: "#7d604e", 0.5: "#f0ad78", 0.62: "#c48a78", 1.0: "#4a6496"}


def set_light(evening):
    elevation, azimuth = (math.radians(9), math.radians(68)) if evening else (math.radians(SUN_ELEVATION), math.radians(SUN_AZIMUTH))
    towards = Vector((-math.sin(azimuth) * math.cos(elevation), -math.cos(azimuth) * math.cos(elevation), math.sin(elevation)))
    sun_ob.rotation_euler = (-towards).to_track_quat("-Z", "Y").to_euler()
    sun.energy = 4.5 if evening else 7.0
    sun.color = (1.0, 0.64, 0.38) if evening else (1.0, 0.93, 0.84)
    bg.inputs["Strength"].default_value = 0.35 if evening else 0.6
    for e, colour in MORNING_SKY:
        e.color = (*lin(EVENING_SKY[round(e.position, 2)])[:3], 1.0) if evening else colour
    board_light.data.energy = 250 if evening else 0

# ---------------------------------------------------------------- the shots


def catmull(points, t):
    """A smooth curve through `points` (Catmull-Rom), t from 0 to 1."""
    pts = [Vector(points[0])] + [Vector(p) for p in points] + [Vector(points[-1])]
    n = len(points) - 1
    s = min(t * n, n - 1e-6)
    i = int(s)
    u = s - i
    p0, p1, p2, p3 = pts[i], pts[i + 1], pts[i + 2], pts[i + 3]
    return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3)


def pace(t):
    """Mostly steady speed (the page's scroll sets the real pace), easing in and out a little at the ends."""
    return 0.75 * t + 0.25 * t * t * (3 - 2 * t)


# The Carens setting off (chapter 05): still for half a second, then pulling away at 2.2 m/s² up to 8 m/s (about
# 29 km/h, a town street), easing out from the kerb into the near lane over its first dozen metres
SET_OFF, ACCEL, CRUISE = 0.5, 2.2, 8.0
LANE_SHIFT = -1.4  # from the kerb (y -6.3) to the lane (y -7.7)


def distance(s):
    """Metres driven `s` seconds after dad sets off."""
    s = max(0.0, s - SET_OFF)
    t_full = CRUISE / ACCEL
    if s < t_full:
        return 0.5 * ACCEL * s * s
    return 0.5 * ACCEL * t_full * t_full + CRUISE * (s - t_full)


def car_state(s):
    """Where the car is `s` seconds after setting off: its position, heading (radians about z) and distance."""
    d = distance(s)
    u = min(1.0, max(0.0, (d - 1.5) / 10.0))
    y = CAR_PARK.y + LANE_SHIFT * u * u * (3 - 2 * u)
    slope = LANE_SHIFT * 6 * u * (1 - u) / 10.0
    return Vector((CAR_PARK.x + d, y, STREET_Z)), math.atan(slope), d


def car_matrix(s):
    loc, heading, _ = car_state(s)
    return Matrix.Translation(loc) @ Matrix.Rotation(heading, 4, "Z")


def gear_tilt(u):
    """The gear stick's tilt (forward, side; degrees) at moment u of dad's driving loop, eased between drive.json's
    keys exactly as prepare_dad.py and the page do it."""
    keys = DRIVE_INFO["gear"]
    for a, b in zip(keys, keys[1:]):
        if a["at"] <= u <= b["at"]:
            s = (u - a["at"]) / (b["at"] - a["at"]) if b["at"] > a["at"] else 0.0
            e = s * s * (3 - 2 * s)
            return a["forward"] + (b["forward"] - a["forward"]) * e, a["side"] + (b["side"] - a["side"]) * e
    return keys[-1]["forward"], keys[-1]["side"]


def set_car(start=None, frames=0):
    """Parks the Carens (start None), or drives it from `start` seconds after setting off, a key every frame: its
    place and heading, its wheels rolling by the distance, and the steering wheel and gear stick moving with dad's
    hands (from his loop's moment, as on the page)."""
    for ob in [car] + wheels + [steering, gear]:
        ob.animation_data_clear()
    car.location, car.rotation_euler = CAR_PARK, (0, 0, 0)
    for w in wheels:
        w.rotation_euler = (0, 0, 0)
    steering.rotation_axis_angle = (0, *STEER_AXIS)
    gear.rotation_euler = (0, 0, 0)
    if start is None:
        return
    for f in range(1, frames + 2):  # one frame over, for the motion blur of the last
        loc, heading, d = car_state(start + (f - 1) / FPS)
        car.location, car.rotation_euler = loc, (0, 0, heading)
        car.keyframe_insert("location", frame=f)
        car.keyframe_insert("rotation_euler", frame=f)
        for w in wheels:  # rolling forward: about the wheel's axle (y), top towards the front
            w.rotation_euler = (0, d / CAR_INFO["wheelRadius"], 0)
            w.keyframe_insert("rotation_euler", frame=f)
        u = ((f - 1) % DRIVE_LOOP) / DRIVE_LOOP
        steering.rotation_axis_angle = (math.radians(DRIVE_INFO["steerDegrees"]) * math.sin(2 * math.pi * u), *STEER_AXIS)
        steering.keyframe_insert("rotation_axis_angle", frame=f)
        forward, side = gear_tilt(u)
        gear.rotation_euler = (-math.radians(side), math.radians(forward), 0)  # knob towards +x (the front)
        gear.keyframe_insert("rotation_euler", frame=f)
    for ob in [car] + wheels + [steering, gear]:
        linear(ob)


SHOTS = {
    # Ch. 01: the road. From the far footpath: the whole of Annapurna Lodge, roof to kerb, with all of the white
    # Carens in front of it (autos going by); then down past the shops and up the stairs' side, over the railing onto
    # the verandah: it ends exactly where the verandah shot begins
    "road": dict(frames=144, lens=24, lens_path=[17, 21, 24], fstop=5.6, exposure=0.0, hide=["Tarp_"],
                 path=[(-3.0, -18.6, STREET_Z + 4.0), (-7.9, -7.2, 0.8), (-7.6, -1.2, 1.38)],
                 look=[(-4.0, -2.4, 2.7), (0.5, -2.4, 2.6), (4.6, -1.05, 1.25)],
                 focus=[(-4.0, -2.4, 3.0), (0.5, -2.4, 2.6), (4.6, -1.1, 1.3)]),
    # Ch. 02: walking along the verandah towards the shop: railing lace on the floor, the banner ahead,
    # ending looking diagonally through the clear middle window pane at dad (turned desk, synced with desk.mp4)
    # and the open white door on the right
    "verandah": dict(frames=120, lens=22, fstop=5.6, exposure=0.0,
                     path=[(-7.6, -1.2, 1.38), (-2.8, -1.35, 1.45), (1.62, -1.55, 1.46)],
                     look=[(4.6, -1.05, 1.25), (3.4, -0.2, 1.22), (1.85, 0.55, 1.18)],
                     focus=[(4.6, -1.1, 1.3), (2.8, 0.2, 1.22), (1.0, 1.21, 1.18)]),
    # Ch. 05: inside, behind dad at his desk: from the doorway side of the room to over his shoulder, the
    # dashboard on his screen, the verandah and the road beyond the window
    # (a wide lens, so the room shows around him, and it ends a step further back than over his shoulder)
    "desk": dict(frames=120, lens=19, fstop=2.8, exposure=0.7,
                 path=[(3.15, 3.75, 1.95), (2.2, 2.6, 1.6), (1.8, 2.05, 1.45)],
                 look=[(1.0, 0.45, 1.4), (1.2, 0.2, 1.05), (1.25, 0.42, 1.0)],
                 focus=[tuple(DAD_HEAD), tuple(DAD_HEAD), (DAD_X - 0.05, 0.44, 1.05)])
    if not DESK_TURN else
    # (with the desk turned: from the doorway side of the room, coming round in front of him on his left, past the
    # monitor, to his face: three-quarters on, typing, the window's light on his right; it ends high enough, and far
    # enough round to his left, to look past the monitor's corner at his hands on the keys; it stays back and
    # closes in with a longer lens, as a wide lens up close would swell his hands, the nearest thing to it)
    dict(frames=120, lens=19, lens_path=[19, 25, 35], fstop=4.0, exposure=0.45,
         path=[(3.3, 3.45, 1.9), (2.75, 3.05, 1.82), (2.25, 2.85, 1.78)],
         look=[(1.1, 1.3, 1.05), (1.0, 1.25, 1.05), tuple(DAD_HEAD - Vector((0, 0, 0.2)))],
         focus=[tuple(DAD_HEAD), tuple(DAD_HEAD), tuple(DAD_HEAD)]),
    # Ch. 03: turning from dad's desk across the back of the room: the staff desk with the Mee Seva board, the
    # corner fan and the back desk, ending on the copier and the stools where people wait
    # (a wide lens: whole desks and corners of the room, not one machine at a time)
    "services": dict(frames=144, lens=17, fstop=2.8, exposure=0.9,
                     path=[(2.25, 2.1, 1.55), (2.5, 2.75, 1.5), (1.95, 3.0, 1.45)],
                     look=[(4.45, 3.35, 1.4), (3.3, 5.0, 1.15), (0.6, 4.55, 0.95)],
                     focus=[(WALL_R, 3.15, 1.6), (2.65, 4.75, 1.0), (0.62, 4.4, 1.0)]),
    # Ch. 05: the drive. "drive_from" makes the camera ride with the car: its path, look and focus are in the car's
    # own frame (x to its front, y to its left, z up from the road), from that many seconds after it sets off.
    # Outside: from ahead of the bonnet (dad behind the wheel, through the windscreen) round to his window as the
    # car pulls out, then behind it, looking down the road it's driving along
    "drive": dict(frames=168, lens=28, fstop=4.0, exposure=0.0, drive_from=0.0,
                  path=[(4.6, -1.7, 0.8), (2.0, -3.0, 1.15), (-1.0, -3.3, 1.45), (-4.8, -2.0, 1.85)],
                  look=[(0.6, -0.3, 0.95), (0.3, -0.4, 1.15), (0.5, -0.3, 1.05), (9.0, -0.2, 0.9)],
                  focus=[(1.5, -0.4, 1.0), (0.2, -0.6, 1.2), (0.2, -0.6, 1.2), (1.0, 0.0, 1.0)]),
    # Ch. 06: inside — Part 1 (frames 1-72) roadview from between front headrests looking over dashboard, steering
    # wheel, gear shift & windshield down the road; Part 2 (frames 73-144) passenger sideview with normal 28mm lens
    # (so hands stay naturally proportioned) showing his full face, wheel, and manual gear change
    "cabin": dict(frames=144, lens=24, fstop=5.6, exposure=0.55, drive_from=7.0, motion_blur=False,
                  segments=[
                      dict(start=1, end=72, lens=21, fstop=5.6,
                           path=[(-0.68, 0.14, 1.44), (-0.58, 0.12, 1.43), (-0.50, 0.10, 1.42)],
                           look=[(3.6, -0.05, 0.96), (4.2, -0.07, 0.94), (4.8, -0.08, 0.93)],
                           focus=[(1.0, -0.22, 1.00), (1.8, -0.18, 1.02), (2.5, -0.12, 1.04)]),
                      dict(start=73, end=144, lens=24, fstop=5.6,
                           path=[(0.12, 0.67, 1.23), (0.04, 0.66, 1.23), (0.14, 0.64, 1.24)],
                           look=[(0.26, -0.26, 1.20), (0.30, -0.24, 1.17), (0.24, -0.28, 1.20)],
                           focus=[(0.20, -0.34, 1.24), (0.24, -0.24, 1.12), (0.20, -0.34, 1.24)]),
                  ]),
    # Ch. 07: the finale, in the evening. Close on our banner on the railing, pulling back across the road and
    # rising: dad standing by the whole of the parked Carens, then all of Annapurna Lodge, roof to kerb, with its
    # shops lit and the car in front. The auto going right is left out: it would stop just in front of the Carens.
    "finale": dict(frames=144, lens=26, lens_path=[26, 20, 17], fstop=5.6, exposure=0.3, evening=True, dad="standing",
                   hide=["Auto_Going_Right", "Tarp_"],
                   path=[(2.0, -5.2, 0.75), (0.0, -12.0, -1.0), (-2.6, -18.6, STREET_Z + 4.0)],
                   look=[(2.3, -2.25, 0.55), (-0.8, -5.0, -2.2), (-3.4, -2.4, 2.7)],
                   focus=[(2.3, -2.25, 0.55), (DAD_STANDS.x, DAD_STANDS.y, STREET_Z + 1.2), (-3.6, -2.4, 2.0)]),
}
DRIVE_SHOTS = [name for name, shot in SHOTS.items() if "drive_from" in shot]
cams = {}
for name, shot in SHOTS.items():
    cam = bpy.data.cameras.new(name)
    cam.lens = shot["lens"]
    cam.sensor_width = 36
    cam.clip_start = 0.03
    cam.dof.use_dof = True
    cam.dof.aperture_fstop = shot["fstop"]
    ob = bpy.data.objects.new(f"Cam_{name}", cam)
    ob.rotation_mode = "QUATERNION"
    CAMERAS.objects.link(ob)
    last = None
    segs = shot.get("segments") or [dict(start=1, end=shot["frames"], lens=shot["lens"], fstop=shot["fstop"],
                                         path=shot["path"], look=shot["look"], focus=shot["focus"],
                                         lens_path=shot.get("lens_path"))]
    cut_frames = set()
    for si, seg in enumerate(segs):
        if si > 0:
            last = None
            cut_frames.add(seg["start"] - 1)
        s0, s1 = seg["start"], seg["end"]
        for f in range(s0, s1 + 1):
            t = pace((f - s0) / max(1, s1 - s0))
            pos, look, focus = (catmull(seg[k], t) for k in ("path", "look", "focus"))
            if "drive_from" in shot:  # riding with the car: from its frame to the world's
                m = car_matrix(shot["drive_from"] + (f - 1) / FPS)
                pos, look, focus = m @ pos, m @ look, m @ focus
            q = (look - pos).to_track_quat("-Z", "Y")
            if last is not None and q.dot(last) < 0:
                q.negate()
            last = q
            ob.location = pos
            ob.rotation_quaternion = q
            cam.dof.focus_distance = (focus - pos).length
            cam.dof.aperture_fstop = seg.get("fstop", shot["fstop"])
            if seg.get("lens_path"):  # zooming as it moves (wide to take in the whole lodge)
                cam.lens = catmull([(mm, 0, 0) for mm in seg["lens_path"]], t).x
            else:
                cam.lens = seg.get("lens", shot["lens"])
            cam.keyframe_insert("lens", frame=f)
            ob.keyframe_insert("location", frame=f)
            ob.keyframe_insert("rotation_quaternion", frame=f)
            cam.keyframe_insert("dof.focus_distance", frame=f)
            cam.keyframe_insert("dof.aperture_fstop", frame=f)
    # Razor-clean cuts between segments (no seat-clipping interpolation between roadview & sideview)
    if cut_frames:
        for datablock in (ob, cam):
            ad = datablock.animation_data
            if ad and ad.action:
                for bag in getattr(ad.action, "layers", []):
                    for st in getattr(bag, "strips", []):
                        for cb in getattr(st, "channelbags", []):
                            for fc in cb.fcurves:
                                for kp in fc.keyframe_points:
                                    if round(kp.co.x) in cut_frames:
                                        kp.interpolation = "CONSTANT"
                for fc in getattr(ad.action, "fcurves", []):
                    for kp in fc.keyframe_points:
                        if round(kp.co.x) in cut_frames:
                            kp.interpolation = "CONSTANT"
    cams[name] = ob

# The ceiling fan turns (blurred by the shutter, as on film)
spin(fan, 2, 1.2)

# ---------------------------------------------------------------- render settings

r = scene.render
engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
r.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in engines else "BLENDER_EEVEE_NEXT"
r.resolution_x, r.resolution_y = RES, RES * 9 // 16
r.resolution_percentage = 100
r.use_motion_blur = False if SHOT in ("cabin", "desk", "drive", "verandah") else True
r.motion_blur_shutter = 0.3  # a short shutter: frames stay crisp when the scroll stops on them
ee = scene.eevee
for attr, value in (("taa_render_samples", SAMPLES), ("use_raytracing", True), ("use_shadows", True),
                    ("shadow_ray_count", 1), ("shadow_step_count", 4), ("use_overscan", True), ("overscan_size", 0.08),
                    ("fast_gi_method", "GLOBAL_ILLUMINATION"), ("use_fast_gi", True)):
    if hasattr(ee, attr):
        try:
            setattr(ee, attr, value)
        except (TypeError, ValueError):
            pass
if hasattr(ee, "ray_tracing_options"):
    ee.ray_tracing_options.resolution_scale = "4"
scene.view_settings.view_transform = "AgX"
for look in ("AgX - Medium High Contrast", "Medium High Contrast"):
    try:
        scene.view_settings.look = look
        break
    except TypeError:
        pass
r.image_settings.file_format = "PNG"
r.image_settings.color_mode = "RGB"
if PREVIEW:
    # Check stills on the processor (Cycles), leaving the graphics chip alone: safe while a shot is rendering.
    # Rougher light than EEVEE's, but right for framing, poses and the time of day.
    r.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = SAMPLES
    scene.cycles.use_denoising = True
    r.use_motion_blur = False

os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "film.blend"))
print("SAVED", os.path.join(OUT, "film.blend"))


def use_shot(name):
    shot = SHOTS[name]
    scene.camera = cams[name]
    scene.view_settings.exposure = shot["exposure"]
    # The drive shots: dad at the wheel and the car moving; the near lane's traffic, which would drive into it,
    # left out. Every other shot: the car parked and empty (dad is upstairs), except the finale's dad by the car.
    driving_shot = name in DRIVE_SHOTS
    set_car(shot["drive_from"] if driving_shot else None, shot["frames"])
    place_driver("driving" if driving_shot else shot.get("dad"))
    set_light(shot.get("evening", False))
    bpy.data.objects["Face_Light"].hide_render = name != "desk"  # his face light, for the desk shot only
    # Ground-floor lights are behind the slab during indoor shop shots; hide them there for faster renders
    for lobj in bpy.data.objects:
        if lobj.type == "LIGHT" and any(lobj.name.startswith(p) for p in ("ATM_Light", "Shop_", "Stairs_Light", "Hall_Light", "Board_Light")):
            lobj.hide_render = (name == "desk")
    # A shot's "hide": names (or the start of names, e.g. "Tarp_" for every stall's tarp) it leaves out
    hide = shot.get("hide", ())
    for o in bpy.data.objects:
        moving = o.name in ("Auto_Going_Right", "Bike_Going_Right")
        if moving or o.name.startswith("Tarp_"):
            o.hide_render = (moving and driving_shot) or any(o.name.startswith(h) for h in hide)
    return shot


if CHECK:
    check = os.path.join(OUT, "check")
    os.makedirs(check, exist_ok=True)
    only = arg("--only")  # e.g. --only road,desk: check just these shots
    for name, shot in SHOTS.items():
        if only and name not in only.split(","):
            continue
        use_shot(name)
        for f in (1, shot["frames"] // 2, shot["frames"]):
            scene.frame_set(f)
            r.filepath = os.path.join(check, f"{name}_{f:03d}.png")
            started = time.time()
            bpy.ops.render.render(write_still=True)
            print(f"CHECK {r.filepath} in {time.time() - started:.1f} s")

if SHOT:
    shot = use_shot(SHOT)
    first, last = (1, shot["frames"]) if not FRAMES else map(int, FRAMES.split("-"))
    scene.frame_start, scene.frame_end = first, last
    r.filepath = os.path.join(OUT, SHOT, "f_")
    started = time.time()
    bpy.ops.render.render(animation=True)
    print(f"RENDERED {SHOT} frames {first}-{last} in {(time.time() - started) / 60:.1f} min")
